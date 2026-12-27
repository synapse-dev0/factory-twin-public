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
    name:'test-overview-engineer-hooks',enforce:'pre',
    transform(source,id){
      if(id.endsWith('/rig/App.jsx'))return source.replace(
        "import React,{useEffect,useState,useRef,useMemo,useLayoutEffect} from 'react'",
        `import React from 'react'\nconst {useEffect,useState,useRef,useMemo,useLayoutEffect}=globalThis.testEngineerHooks`
      )
      if(id.endsWith('/rig/Control.jsx'))return source.replace(
        "import React,{useState} from 'react'",
        `import React from 'react'\nconst {useState}=globalThis.testEngineerHooks`
      )
    }
  }]
})

let slots=[],idx=0,markup='',tree=null
globalThis.testEngineerHooks={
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
    if(o.type.name==='Engineer')idx=200
    collectButtons(o.type(o.props),items)
    idx=k
    return items
  }
  if(o.type==='button')items.push([renderToStaticMarkup(o).replace(/<[^>]+>/g,'').trim(),o.props])
  collectButtons(o.props.children,items)
  return items
}

test('campus.css offsets overview engineer panel below the transparent header across breakpoints',()=>{
  const css=readFileSync(new URL('../src/rig/campus.css',import.meta.url),'utf8')
  assert.match(css,/\.rigapp\.overview \.engineer\{top:calc\(var\(--overview-header-height,64px\) \+ 10px\);max-height:calc\(100% - var\(--overview-header-height,64px\) - clamp\(84px,3\.6vh \+ 66px,118px\)\)\}/)
  assert.match(css,/@media\(max-width:789px\)\{[\s\S]*?\.rigapp\.overview\{--overview-header-height:53px\}/)
  assert.match(css,/@media\(max-height:580px\)\{[\s\S]*?\.rigapp\.overview\{--overview-header-height:44px\}[\s\S]*?\.rigapp\.overview \.engineer\{max-height:calc\(100% - var\(--overview-header-height,44px\) - 66px\)\}/)
})

test('overview Digital Engineer button opens and closes the engineer panel',()=>{
  slots=[]
  render()
  assert.equal(state().page,0)
  assert.equal(state().engineer,false)

  const openBtn=collectButtons(tree).find(([,p])=>p.className==='ask'&&p.title==='数字工程师')
  assert.ok(openBtn,'Overview digital engineer button not found')
  openBtn[1].onClick({stopPropagation(){}})
  render()
  assert.equal(state().engineer,true)
  assert.match(markup,/class="rigapp[^"]*overview[^"]*"/)
  assert.match(markup,/class="engineer"/)

  const closeBtn=collectButtons(tree).find(([,p])=>p['aria-label']==='关闭'||p.title==='关闭')
  assert.ok(closeBtn,'Engineer close button not found')
  closeBtn[1].onClick({stopPropagation(){}})
  render()
  assert.equal(state().engineer,false)
  assert.doesNotMatch(markup,/class="engineer"/)
  server.close()
})
