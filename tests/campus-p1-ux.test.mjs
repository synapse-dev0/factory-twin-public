import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {renderToStaticMarkup} from 'react-dom/server'

const server=await createServer({
  configFile:false,
  server:{middlewareMode:true,ws:false,hmr:false,watch:null},
  optimizeDeps:{noDiscovery:true},
  plugins:[{
    name:'test-campus-p1-hooks',enforce:'pre',
    transform(source,id){
      if(id.endsWith('/rig/App.jsx'))return source.replace(
        "import React,{useEffect,useState,useRef,useMemo,useLayoutEffect} from 'react'",
        `import React from 'react'\nconst {useEffect,useState,useRef,useMemo,useLayoutEffect}=globalThis.testP1Hooks`
      )
    }
  }]
})

let slots=[],idx=0,markup='',tree=null
globalThis.testP1Hooks={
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

test('work-cell close-up provides single top-left back-to-overview control and SceneAccess link to shop floor',()=>{
  slots=[]
  render()
  click('结构件焊接')
  assert.equal(state().page,3)
  assert.equal(state().stage,2)
  assert.match(markup,/class="sceneBack"[^>]*>.*?返回厂区总览/)
  assert.doesNotMatch(markup,/title="返回车间"/)

  clickLabel('English')
  assert.match(markup,/class="sceneBack"[^>]*>.*?Back to overview/)
  assert.doesNotMatch(markup,/title="Back to plant"/)
  assert.doesNotMatch(markup.replace('中文','').replace('>中<','><'),/[一-鿿]/)

  click('Back to overview')
  assert.equal(state().page,0)
  assert.equal(state().stage,-1)
})

test('output timeline exposes labeled close button and top-left back-to-overview heading',()=>{
  slots=[]
  render()
  click('制造办公室')
  click('生产计划与交付')
  click('产量时间轴 · 全厂按日演进')
  assert.equal(state().page,0)
  assert.equal(state().rail,true)
  assert.match(markup,/class="sceneBack"[^>]*>.*?返回厂区总览/)
  assert.ok(markup.includes('产量时间轴'))
  assert.match(markup,/class="timelineBack"[^>]*aria-label="关闭时间轴并返回厂区总览"[^>]*>.*?关闭时间轴/)
  assert.doesNotMatch(markup,/返回工序导航/)

  click('关闭时间轴')
  assert.equal(state().rail,false)

  // Top-left back button also closes the timeline.
  click('制造办公室')
  click('生产计划与交付')
  click('产量时间轴 · 全厂按日演进')
  assert.equal(state().rail,true)
  clickLabel('English')
  assert.match(markup,/class="sceneBack"[^>]*>.*?Back to overview/)
  assert.match(markup,/class="timelineBack"[^>]*>.*?Close/)
  assert.doesNotMatch(markup.replace('中文','').replace('>中<','><'),/[一-鿿]/)
  click('Back to overview')
  assert.equal(state().rail,false)
})

test('site plan keeps ViewDock in place and hides duplicate bottom-left SceneAccess',()=>{
  slots=[]
  render()
  click('厂区鸟瞰')
  click('总平面')
  assert.equal(state().page,0)
  assert.equal(state().top,true)
  assert.doesNotMatch(markup,/sceneAccess/)
  assert.match(markup,/class="viewDock"[^>]*>.*?aria-pressed="true"[^>]*>.*?总平面/)

  const dockBtn=collectButtons(tree).find(([,p])=>p.title==='切换厂区视图')
  assert.ok(dockBtn,'ViewDock toggle missing')
  dockBtn[1].onClick({stopPropagation(){}})
  render()
  click('厂区鸟瞰')
  assert.equal(state().top,false)
  assert.equal(state().flow,false)
  server.close()
})
