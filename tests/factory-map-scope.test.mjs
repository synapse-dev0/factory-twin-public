import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {renderToStaticMarkup} from 'react-dom/server'

const server=await createServer({
  configFile:false,
  server:{middlewareMode:true,ws:false,hmr:false,watch:null},
  optimizeDeps:{noDiscovery:true},
  plugins:[{
    name:'test-factory-map-scope-hooks',enforce:'pre',
    transform(source,id){
      if(id.endsWith('/rig/App.jsx'))return source.replace(
        "import React,{useEffect,useState,useRef,useMemo,useLayoutEffect} from 'react'",
        `import React from 'react'\nconst {useEffect,useState,useRef,useMemo,useLayoutEffect}=globalThis.testMapScopeHooks`
      )
    }
  }]
})

let slots=[],idx=0,markup='',tree=null
globalThis.testMapScopeHooks={
  useState(init){const i=idx++;if(!slots[i])slots[i]={v:typeof init==='function'?init():init};return [slots[i].v,a=>slots[i].v=typeof a==='function'?a(slots[i].v):a]},
  useRef:v=>slots[idx++]??={current:v},
  useEffect(){},
  useLayoutEffect(){},
  useMemo:f=>f()
}

const {App}=await server.ssrLoadModule('/src/rig/App.jsx')
const state=()=>slots[0].v

function render(){
  idx=0
  tree=App()
  markup=renderToStaticMarkup(tree)
  return markup
}

function collectButtons(o,items=[]){
  if(!o||typeof o!=='object')return items
  if(Array.isArray(o)){for(const a of o)collectButtons(a,items);return items}
  if(!o.props||o.props.hidden)return items
  if(typeof o.type==='function'){
    const k=idx
    collectButtons(o.type(o.props),items)
    idx=k
    return items
  }
  if(o.type==='button')items.push([renderToStaticMarkup(o).replace(/<[^>]+>/g,'').trim(),o.props])
  collectButtons(o.props.children,items)
  return items
}

function click(text){
  const match=collectButtons(tree).find(([t])=>t===text||t.includes(text))
  assert.ok(match,`Button not found: ${text}`)
  match[1].onClick({stopPropagation(){}})
  return render()
}

function clickLabel(label){
  const match=collectButtons(tree).find(([,p])=>p['aria-label']===label)
  assert.ok(match,`Button aria-label not found: ${label}`)
  match[1].onClick({stopPropagation(){}})
  return render()
}

function atlasHtml(){
  const part=markup.split('class="factoryAtlas"')[1]
  assert.ok(part,'factoryAtlas dialog not rendered')
  return part.split('</dialog>')[0]
}

test('FactoryMap removes R&D center functions and keeps plant navigation intact in ZH and EN',()=>{
  slots=[]
  render()
  // Top header keeps independent portal to R&D center
  assert.match(markup,/class="regionSwitch"[^>]*aria-label="前往研发中心"/)

  // Open factory map in Chinese
  clickLabel('全厂导航')
  let atlas=atlasHtml()
  for(const label of ['计划排产','备料配送','车间生产','整机装调','交付验证','制造办公室','单日排产','进度追踪与登记','AGV 配送','并行产线','套料切割','下料件加工','结构件焊接','机械加工','涂装','工单与备料','主机装调','整机检查','七日预测','交付签收检查','方案效果对比','从计划排产到客户签收']){
    assert.ok(atlas.includes(label),`Missing plant item: ${label}`)
  }
  for(const jargon of ['生产执行','产线执行','让步采纳','物料在线','签收核验','方案核验','原节拍','现行节拍']){
    assert.ok(!atlas.includes(jargon),`Unexpected jargon in atlas: ${jargon}`)
  }
  for(const forbidden of ['研发','R&amp;D','R&D','产品与拆解','Design &amp; parts','套料编程','Nesting','图纸与排版','From design','Engineering','制造准备']){
    assert.ok(!atlas.includes(forbidden),`Unexpected R&D item in atlas: ${forbidden}`)
  }

  // Explore next from overview goes to 制造办公室, then next goes to 单日排产
  click('接着看')
  assert.equal(state().page,2)
  assert.equal(state().tab,2)
  clickLabel('全厂导航')
  atlas=atlasHtml()
  assert.match(atlas,/接着看.*?单日排产/)
  click('接着看')
  assert.equal(state().page,2)
  assert.equal(state().tab,1)

  // English mode: zero Chinese leaks and zero R&D terms
  clickLabel('English')
  clickLabel('Factory map')
  atlas=atlasHtml()
  for(const label of ['Planning','Materials','Shop floor','Assembly','Verification','Office','Shift plan','From planning to receipt']){
    assert.ok(atlas.includes(label),`Missing EN plant item: ${label}`)
  }
  for(const forbidden of ['R&amp;D','R&D','Design &amp; parts','Nesting','From design','Engineering']){
    assert.ok(!atlas.includes(forbidden),`Unexpected EN R&D item in atlas: ${forbidden}`)
  }
  assert.doesNotMatch(atlas,/[一-鿿]/)
  server.close()
})
