import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
import {renderToStaticMarkup} from 'react-dom/server'

const server=await createServer({
  configFile:false,
  server:{middlewareMode:true,ws:false,hmr:false,watch:null},
  optimizeDeps:{noDiscovery:true},
  plugins:[{
    name:'test-campus-p0-hooks',enforce:'pre',
    transform(source,id){
      if(id.endsWith('/rig/EngineeringFloor.jsx'))return source.replace(
        "import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'",
        `import React from 'react'\nconst {useEffect,useState,useRef,useMemo,useLayoutEffect}=globalThis.testP0Hooks`
      )
      if(id.endsWith('/rig/App.jsx'))return source.replace(
        "import React,{useEffect,useState,useRef,useMemo,useLayoutEffect} from 'react'",
        `import React from 'react'\nconst {useEffect,useState,useRef,useMemo,useLayoutEffect}=globalThis.testP0Hooks`
      )
    }
  }]
})

let slots=[],idx=0,markup='',tree=null
globalThis.testP0Hooks={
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
  if(!state().lab)slots.fill(undefined,100,200)
  idx=100
  markup=renderToStaticMarkup(tree)
  return markup
}

function collectButtons(o,items=[]){
  if(!o||typeof o!=='object')return items
  if(Array.isArray(o)){for(const a of o)collectButtons(a,items);return items}
  if(!o.props||o.props.hidden)return items
  if(typeof o.type==='function'){
    const k=idx
    if(o.type.name==='EngineeringFloor')idx=100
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

test('factory-entered product design returns directly to overview and keeps SiteControl pointing to R&D',()=>{
  slots=[]
  render()
  clickLabel('全厂导航')
  click('工单与备料')
  click('查看产品设计')
  assert.equal(state().page,1)
  assert.ok(!state().productDesk)
  assert.match(markup,/aria-label="返回厂区总览"/)
  assert.doesNotMatch(markup,/返回产品研发部/)
  assert.match(markup,/class="regionSwitch"[^>]*aria-label="前往研发中心"/)

  clickLabel('English')
  assert.match(markup,/aria-label="Back to overview"/)
  assert.match(markup,/class="regionSwitch"[^>]*aria-label="Go to R&amp;D"/)
  assert.doesNotMatch(markup.replace('中文','').replace('>中<','><'),/[一-鿿]/)

  clickLabel('Back to overview')
  assert.equal(state().page,0)
  assert.ok(!state().region&&!state().lab)
})

test('factory-entered nesting from site plan exposes back-to-overview and no cross-city flight',()=>{
  slots=[]
  render()
  click('厂区鸟瞰')
  click('总平面')
  assert.equal(state().page,0)
  assert.equal(state().top,true)

  click('钢板库')
  assert.equal(state().page,2)
  assert.equal(state().tab,0)
  assert.ok(!state().ncDesk)
  assert.match(markup,/class="engBack"[^>]*>.*?返回厂区总览/)
  assert.doesNotMatch(markup,/class="engBack"[^>]*>.*?套料编程部/)
  assert.match(markup,/class="regionSwitch"[^>]*aria-label="前往研发中心"/)

  clickLabel('English')
  assert.match(markup,/class="engBack"[^>]*>.*?Back to overview/)
  assert.doesNotMatch(markup.replace('中文','').replace('>中<','><'),/[一-鿿]/)

  click('Back to overview')
  assert.equal(state().page,0)
  assert.ok(!state().region&&!state().lab)
})

test('R&D-entered product design still returns to Product R&D desk',()=>{
  slots=[]
  render()
  clickLabel('前往研发中心')
  click('跳过')
  click('产品研发部')
  click('产品设计工作台')
  assert.ok(state().productDesk)
  assert.match(markup,/aria-label="返回产品研发部"/)
  clickLabel('返回产品研发部')
  assert.equal(state().lab.section,0)
  server.close()
})

test('trace.css and priority.css prevent header and SceneAccess overlap',()=>{
  const traceCss=readFileSync('src/rig/trace.css','utf8')
  const priorityCss=readFileSync('src/rig/priority.css','utf8')
  assert.match(traceCss,/\.overview\s+\.fleetSelect\{[^}]*--overview-header-height/)
  assert.match(priorityCss,/\.decisionLens\{[^}]*left:\s*calc\(var\(--pad\)\s*\+\s*179px\)/)
})

test('material flow hides gestureCue and stabilizes AGV payloadPin projection',()=>{
  const managementCss=readFileSync('src/rig/management.css','utf8')
  const traceCss=readFileSync('src/rig/trace.css','utf8')
  const materialHud=readFileSync('src/rig/MaterialHud.jsx','utf8')
  const viewJs=readFileSync('src/rig/view.js','utf8')

  assert.match(managementCss,/\.overview\s+\.world:has\(\.fleetSelect\)\s+\.campusStrip\s+\.gestureCue\{opacity:0!important\}/)
  assert.doesNotMatch(materialHud,/payloadPin[^>]*visibility/)
  assert.match(traceCss,/\.rigapp\s+\.payloadPin\{[^}]*visibility:hidden/)

  const renderIdx=viewJs.indexOf('render.render(factory,camera)')
  const pinIdx=viewJs.indexOf('projectPin(pins[21]')
  assert.ok(renderIdx>0&&pinIdx>renderIdx,'expected pins[21] to project after render updates camera matrices')
})
