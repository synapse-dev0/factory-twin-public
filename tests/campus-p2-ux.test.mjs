import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {renderToStaticMarkup} from 'react-dom/server'

const server=await createServer({
  configFile:false,
  server:{middlewareMode:true,ws:false,hmr:false,watch:null},
  optimizeDeps:{noDiscovery:true},
  plugins:[{
    name:'test-campus-p2-hooks',enforce:'pre',
    transform(source,id){
      if(id.endsWith('/rig/App.jsx')||id.endsWith('/rig/FactoryLink.jsx'))return source.replace(
        "import React,{useEffect,useState,useRef,useMemo,useLayoutEffect} from 'react'",
        `import React from 'react'\nconst {useEffect,useState,useRef,useMemo,useLayoutEffect}=globalThis.testP2Hooks`
      )
    }
  }]
})

let slots=[],idx=0,markup='',tree=null
globalThis.testP2Hooks={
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
    if(o.type.name==='FlowCenter')idx=300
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

test('FlowCenter preserves originating office view on return',()=>{
  // From desk 1: 生产计划与交付
  slots=[]
  render()
  click('制造办公室')
  click('生产计划与交付')
  assert.equal(state().officeDesk,1)
  click('多订单合并排产与追踪')
  assert.ok(state().track)
  assert.equal(state().track.fromDesk,1)
  click('返回制造办公室')
  assert.equal(state().page,2)
  assert.equal(state().tab,2)
  assert.equal(state().officeDesk,1)

  // From outside the office (e.g. ?preview=coordination with no fromDesk) returns to office overview (-1)
  const saved=globalThis.window
  try{
    globalThis.window={location:{search:'?preview=coordination'}}
    slots=[]
    render()
    assert.ok(state().track)
    assert.equal(state().track.fromDesk,undefined)
    click('返回制造办公室')
    assert.equal(state().page,2)
    assert.equal(state().tab,2)
    assert.equal(state().officeDesk,-1)
  }finally{
    globalThis.window=saved
  }
})

test('brand mark stays static across views while SceneAccess exposes bilingual navigation cues',()=>{
  slots=[]
  render()
  // Aerial overview brand is a non-clickable span with no home tooltip
  assert.match(markup,/<span class="brand">/)
  assert.doesNotMatch(markup,/<button[^>]*class="brand"|class="brand"[^>]*data-home=/)

  // Enter planning simulation (日计划推演) via 工序负荷 -> 单班负荷 · 8 小时
  click('工序负荷')
  click('单班负荷 · 8 小时')
  assert.equal(state().page,2)
  assert.equal(state().tab,1)
  assert.match(markup,/<span class="brand">/)
  assert.doesNotMatch(markup,/<button[^>]*class="brand"|class="brand"[^>]*data-home=|返回工厂总览/)
  assert.match(markup,/class="sceneSwitchCue"[^>]*>切换视图<\/em>/)

  // Open SceneAccess popup and verify heading + highlighted home link
  clickLabel('切换场景')
  assert.match(markup,/class="workLinksHead"[^>]*>切换厂区场景<\/div>/)
  assert.match(markup,/class="homeLink"[^>]*>.*?工厂总览/)

  // Switch to English and check zero Chinese leaks
  clickLabel('English')
  assert.doesNotMatch(markup,/<button[^>]*class="brand"|Factory overview/)
  assert.match(markup,/class="sceneSwitchCue"[^>]*>View<\/em>/)
  assert.match(markup,/class="workLinksHead"[^>]*>Switch workspace<\/div>/)
  assert.match(markup,/class="homeLink"[^>]*>.*?Overview/)
  assert.doesNotMatch(markup.replace('中文','').replace('>中<','><'),/[一-鿿]/)

  // R&D center header brand is also a static non-clickable span
  clickLabel('Go to R&D')
  assert.match(markup,/<span class="brand">/)
  assert.doesNotMatch(markup,/<button[^>]*class="brand"|class="brand"[^>]*data-home=/)
  server.close()
})
