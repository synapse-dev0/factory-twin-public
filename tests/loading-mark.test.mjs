import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {createServer} from 'vite'

test('The loading mark keeps the original geometry and opts in to motion only while loading', async t=>{
  const server=await createServer({configFile:false,server:{middlewareMode:true,ws:false,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
  t.after(()=>server.close())
  const {TwinMark}=await server.ssrLoadModule('/src/TwinMark.jsx')
  const render=props=>renderToStaticMarkup(React.createElement(TwinMark,props))
  const header=render({})
  assert.match(header,/<img class="twinMark"/)
  assert.equal(render({animated:false}),header)
  const mark=render({animated:true})
  assert.match(mark,/<svg class="twinMark".*aria-hidden="true"/)
  assert.equal(mark.match(/class="tmTrace"/g)?.length,2)
  const svg=readFileSync('src/twin-mark.svg','utf8')
  const paths=[...svg.matchAll(/ d="([^"]+)"/g)].map(m=>m[1])
  assert.equal(paths.length,2)
  for(const path of paths)assert.ok(mark.includes('d="'+path+'"'))
  assert.ok(mark.includes('rotate(180 144 90)'))
  const app=readFileSync('src/rig/App.jsx','utf8')
  assert.match(app,/status!=='ok'&&<div className="loading"><TwinMark animated=\{status==='load'\}/)
})

test('Loading effects respect reduced motion and stay inside the overlay',()=>{
  const css=readFileSync('src/rig/campus.css','utf8')
  const rule=/@media\s*\(prefers-reduced-motion:\s*no-preference\)\s*\{(?:[^{}]|\{[^{}]*\})*\}/g
  const effects=(css.match(rule)??[]).join('\n').split('\n').filter(line=>/animation:\s*twin/.test(line))
  assert.equal(effects.length,5)
  for(const line of effects){
    assert.match(line,/^\s*\.rigapp \.loading \.twinMark\[data-anim\]/)
    assert.match(line,/\.95s\s/)
  }
  assert.doesNotMatch(css.replace(rule,''),/animation:\s*twin/)
})
