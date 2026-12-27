import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {renderToStaticMarkup} from 'react-dom/server'

const server=await createServer({
  configFile:false,
  server:{middlewareMode:true,ws:false,hmr:false,watch:null},
  optimizeDeps:{noDiscovery:true},
  plugins:[{
    name:'test-office-scene-access-hooks',enforce:'pre',
    transform(source,id){
      if(id.endsWith('/rig/App.jsx'))return source.replace(
        "import React,{useEffect,useState,useRef,useMemo,useLayoutEffect} from 'react'",
        `import React from 'react'\nconst {useEffect,useState,useRef,useMemo,useLayoutEffect}=globalThis.testOfficeSceneHooks`
      )
    }
  }]
})

let slots=[],idx=0,markup='',tree=null
globalThis.testOfficeSceneHooks={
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

function menuHtml(){
  const part=markup.split('class="viewList"')[1]
  assert.ok(part,'SceneAccess viewList not rendered')
  return part.split('</div></div>')[0]
}

test('office SceneAccess lists five office areas and only Overview + Shop floor links',()=>{
  slots=[]
  render()
  click('制造办公室')
  clickLabel('切换场景')
  const menu=menuHtml()
  assert.match(menu,/办公室区域/)
  assert.match(menu,/aria-pressed="true"[^>]*>.*?办公室全景/)
  for(const label of ['物料准备','生产计划与交付','班组与设备调度','生产异常协调','工厂总览','生产车间']){
    assert.ok(menu.includes(label),label)
  }
  assert.match(menu,/class="homeLink"[^>]*>.*?工厂总览/)
  for(const forbidden of ['研发中心','套料编程','产品与工艺设计','单日试算','七日预测','工单追踪']){
    assert.ok(!menu.includes(forbidden),`Unexpected item in office menu: ${forbidden}`)
  }

  // Switching office area updates officeDesk and the bottom-left trigger label
  const areaBtn=collectButtons(tree).find(([t,p])=>t==='生产计划与交付'&&p['aria-pressed']===false)
  assert.ok(areaBtn,'Office area button not found in SceneAccess')
  areaBtn[1].onClick({stopPropagation(){}})
  render()
  assert.equal(state().officeDesk,1)
  assert.match(markup,/class="sceneSwitchText"[^>]*>.*?生产计划与交付<\/span>/)

  // Returning to office panorama from SceneAccess restores officeDesk === -1
  clickLabel('切换场景')
  assert.match(menuHtml(),/aria-pressed="true"[^>]*>.*?生产计划与交付/)
  const panoBtn=collectButtons(tree).find(([t,p])=>t==='办公室全景'&&p['aria-pressed']===false)
  assert.ok(panoBtn,'Office overview button not found in SceneAccess')
  panoBtn[1].onClick({stopPropagation(){}})
  render()
  assert.equal(state().officeDesk,-1)
  assert.match(markup,/class="sceneSwitchText"[^>]*>.*?制造办公室<\/span>/)

  // Core factory links navigate cleanly
  clickLabel('切换场景')
  click('生产车间')
  assert.equal(state().page,3)
  click('制造办公室')
  clickLabel('切换场景')
  click('工厂总览')
  assert.equal(state().page,0)
})

test('office SceneAccess renders cleanly in English with zero Chinese leaks',()=>{
  slots=[]
  render()
  click('制造办公室')
  clickLabel('English')
  clickLabel('Switch scene')
  const menu=menuHtml()
  for(const label of ['Office areas','Office overview','Materials','Planning &amp; delivery','Teams &amp; dispatch','Exception response','Switch workspace','Overview','Shop floor']){
    assert.ok(menu.includes(label),label)
  }
  assert.doesNotMatch(menu,/[一-鿿]/)
  server.close()
})
