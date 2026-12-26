import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {evaluate,recipes,titles} from '../src/process.js'
import {simulate,resources,readLine} from '../src/line.js'
import {defaults} from '../src/nesting.js'

test('render both strategies for every study in Chinese and English, including sector buttons',async t=>{
  const server=await createServer({cacheDir:'node_modules/.vite-study-test',server:{middlewareMode:true,ws:false,hmr:false,watch:null},optimizeDeps:{noDiscovery:true,include:[]},appType:'custom'})
  t.after(()=>server.close())
  const {LanguageProvider}=await server.ssrLoadModule('/src/language.jsx')
  const {ProcessStudy}=await server.ssrLoadModule('/src/ProcessStudy.jsx')
  const {LineStudy,LinePin}=await server.ssrLoadModule('/src/LineStudy.jsx')
  const base=simulate(defaults.compact,recipes)
  const storage=Object.getOwnPropertyDescriptor(globalThis,"localStorage")
  t.after(()=>storage?Object.defineProperty(globalThis,"localStorage",storage):delete globalThis.localStorage)
  for(const en of [0,1]){
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>en?'en':'zh'}})
    for(let tab=0;tab<6;tab++){
      const schedule={state:{tab,slot:4,rate:120,config:resources,plans:recipes,sheet:{kind:'compact',options:defaults}},line:base,base,now:7200,max:36000,snapshot:readLine(base,7200),reference:readLine(base,7200)}
      const html=renderToStaticMarkup(createElement(LanguageProvider,null,createElement(LineStudy,{schedule}),createElement(LinePin,{schedule,n:tab})))
      assert.ok(html.includes(en?'Line study':'整线试算'))
      assert.doesNotMatch(html,/undefined|NaN|Infinity/)
    }
    for(let i=1;i<6;i++){
      const calc=params=>evaluate(i,{...recipes[i],...params},defaults.compact.parts[4])
      for(const choice of [0,1]){
        const m=calc({choice}),base=calc({})
        const html=renderToStaticMarkup(createElement(LanguageProvider,null,createElement(ProcessStudy,{m,base,progress:.52})))
        assert.ok(html.includes(titles[i][en]))
        assert.ok(html.includes(en?'Model assumptions':'计算依据与边界'))
        assert.doesNotMatch(html,/undefined|NaN|Infinity/)
        if(i===3)for(const j of m.jobs)assert.ok(html.includes((j.n+1)+' + '+(j.n+5)))
      }
    }
  }
})
