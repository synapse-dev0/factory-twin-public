import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {renderToStaticMarkup} from 'react-dom/server'

const server=await createServer({
  configFile:false,
  server:{middlewareMode:true,ws:false,hmr:false,watch:null},
  optimizeDeps:{noDiscovery:true},
  plugins:[{
    name:'test-unified-dock-hooks',enforce:'pre',
    transform(source,id){
      if(id.endsWith('/rig/App.jsx'))return source.replace(
        "import React,{useEffect,useState,useRef,useMemo,useLayoutEffect} from 'react'",
        `import React from 'react'\nconst {useEffect,useState,useRef,useMemo,useLayoutEffect}=globalThis.testDockHooks`
      )
    }
  }]
})

let slots=[],idx=0,markup='',tree=null
globalThis.testDockHooks={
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

function assertUnifiedDock(){
  assert.match(markup,/class="campusRoute"/)
  assert.doesNotMatch(markup,/class="siteRail"|class="flowNav"/)
  assert.match(markup,/data-tool="6"[^>]*>.*?制造办公室/)
  for(let n=0;n<6;n++)assert.match(markup,new RegExp(`data-tool="${n}"`))
}

test('overview, site plan, shop floor, and work-cell close-up all share CampusRoute',()=>{
  slots=[]
  render()
  // Overview
  assertUnifiedDock()

  // Site plan
  click('厂区鸟瞰')
  click('总平面')
  assert.equal(state().page,0)
  assert.equal(state().top,true)
  assertUnifiedDock()
  assert.match(markup,/class="campusExtraBtn"[^>]*>.*?产量时间轴/)
  click('产量时间轴')
  assert.equal(state().rail,true)
  click('关闭时间轴')
  assert.equal(state().rail,false)

  // Work-cell close-up (stage 2: 结构件焊接)
  click('结构件焊接')
  assert.equal(state().page,3)
  assert.equal(state().stage,2)
  assertUnifiedDock()
  assert.match(markup,/data-tool="2"[^>]*aria-current="step"[^>]*class="active/)
  assert.match(markup,/aria-label="演示路线"/)

  // Playback bar removed; stepRail embeds compact play/pause toggle
  assert.doesNotMatch(markup,/class="playback"|精简视图/)
  const prevRunning=state().running
  clickLabel(prevRunning?'暂停':'播放')
  assert.equal(state().running,!prevRunning)
  clickLabel(!prevRunning?'暂停':'播放')
  assert.equal(state().running,prevRunning)

  // Manufacturing office node inside close-up dock navigates directly to office
  const officeBtn=collectButtons(tree).find(([,p])=>p['data-tool']===6)
  assert.ok(officeBtn,'Office node missing in close-up CampusRoute')
  officeBtn[1].onClick({stopPropagation(){}})
  render()
  assert.equal(state().page,2)
  assert.equal(state().tab,2)
})

test('shop floor tour menu renders four options cleanly in Chinese and English',()=>{
  slots=[]
  render()
  click('结构件焊接')
  clickLabel('切换场景')
  click('生产车间')
  assert.equal(state().page,3)
  assert.equal(state().stage,-1)
  assertUnifiedDock()
  assert.doesNotMatch(markup,/class="viewHint"/)

  clickLabel('演示路线')
  assert.match(markup,/class="tourMenu"/)
  for(const label of ['六道工序巡览','结构件焊接','生产决策仿真','整机制造全程']){
    assert.ok(markup.includes(label),label)
  }

  clickLabel('English')
  assert.match(markup,/class="campusRoute"/)
  assert.match(markup,/aria-label="Tours"/)
  assert.doesNotMatch(markup.replace('中文','').replace('>中<','><'),/[一-鿿]/)
  server.close()
})
