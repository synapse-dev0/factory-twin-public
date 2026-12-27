import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {renderToStaticMarkup} from 'react-dom/server'

const server=await createServer({
  configFile:false,
  server:{middlewareMode:true,ws:false,hmr:false,watch:null},
  optimizeDeps:{noDiscovery:true},
  plugins:[{
    name:'test-daily-plan-back-hooks',enforce:'pre',
    transform(source,id){
      if(id.endsWith('/rig/App.jsx'))return source.replace(
        "import React,{useEffect,useState,useRef,useMemo,useLayoutEffect} from 'react'",
        `import React from 'react'\nconst {useEffect,useState,useRef,useMemo,useLayoutEffect}=globalThis.testDailyPlanHooks`
      )
    }
  }]
})

let slots=[],idx=0,markup='',tree=null
globalThis.testDailyPlanHooks={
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
  assert.equal(typeof match[1].onClick,'function',`Button missing onClick: ${text}`)
  match[1].onClick({stopPropagation(){}})
  return render()
}

function setState(patch){
  slots[0].v={...slots[0].v,...patch}
  return render()
}

test('daily plan view entered from overview load layer exposes single top-left return-to-overview button',()=>{
  slots=[]
  render()
  assert.equal(state().page,0)

  click('工序负荷')
  assert.equal(state().layer,1)

  click('单班负荷 · 8 小时')
  assert.equal(state().page,2)
  assert.equal(state().tab,1)
  assert.match(markup,/class="sceneBack"[^>]*>.*?返回厂区总览/)
  assert.doesNotMatch(markup,/class="glass planBack"/)
  assert.doesNotMatch(markup,/class="planTag"[^>]*>.*?返回总览/)
  assert.doesNotMatch(markup,/class="planTag"[^>]*>.*?返回设计/)
  assert.match(markup,/class="planTag"[^>]*>.*?04:00:00/)

  // Top-left back button returns cleanly to overview.
  click('返回厂区总览')
  assert.equal(state().page,0)
  assert.equal(state().layer,0)
  assert.equal(state().top,false)
  assert.equal(state().flow,false)
})

test('daily plan back controls render cleanly in English with zero Chinese leak',()=>{
  setState({en:true,page:0,layer:0,top:false,flow:false})
  click('Load')
  click('Shift load · 8 h')
  assert.equal(state().page,2)
  assert.equal(state().tab,1)
  assert.match(markup,/class="sceneBack"[^>]*>.*?Back to overview/)
  assert.doesNotMatch(markup,/class="glass planBack"/)
  assert.doesNotMatch(markup,/class="planTag"[^>]*>.*?Design/)
  assert.match(markup,/class="planTag"[^>]*>.*?04:00:00/)
  assert.doesNotMatch(markup.replace('中文','').replace('>中<','><'),/[一-鿿]/)
})

test('manufacturing office and work-cell close-up both show sceneBack returning to overview',()=>{
  setState({en:false,page:2,tab:2,stage:-1,top:false,flow:true})
  assert.match(markup,/class="sceneBack"[^>]*>.*?返回厂区总览/)
  click('返回厂区总览')
  assert.equal(state().page,0)

  setState({en:false,page:3,stage:2,top:false,flow:false})
  assert.match(markup,/class="sceneBack"[^>]*>.*?返回厂区总览/)
  click('返回厂区总览')
  assert.equal(state().page,0)

  server.close()
})
