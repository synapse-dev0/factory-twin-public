import {test} from 'node:test'
import assert from 'node:assert/strict'
import React from 'react'
import * as T from 'three'
import {renderToStaticMarkup} from 'react-dom/server'
import {createServer} from 'vite'

const server=await createServer({
  configFile:false,
  server:{middlewareMode:true,ws:false,hmr:false,watch:null},
  optimizeDeps:{noDiscovery:true}
})

const {defaults}=await server.ssrLoadModule('/src/rig/simulation.js')
const {options,evaluateWeek}=await server.ssrLoadModule('/src/rig/horizon.js')
const {conference,incidentOverview}=await server.ssrLoadModule('/src/rig/coordination.js')
const {briefingTable}=await server.ssrLoadModule('/src/rig/briefingTable.js')
const {OfficeWorkspace}=await server.ssrLoadModule('/src/rig/Coordination.jsx')

function makeState(extra={}){
  const week=evaluateWeek(defaults,options)
  return {
    p:defaults,option:options,week,appliedWeek:week,
    office:true,officeDesk:3,officeTask:null,meeting:null,
    floorOrders:{},en:false,changed:false,version:1,
    engineering:{weldCase:{},factory:{}},
    ...extra
  }
}

function makeCanvasStub(){
  const calls=[]
  const ctx={
    fillStyle:'',font:'',textAlign:'left',
    fillRect(...args){calls.push(['rect',...args])},
    fillText(text,...args){calls.push(['text',String(text),...args])}
  }
  return {
    calls,
    canvas:{width:0,height:0,getContext:()=>ctx}
  }
}

test('incidentOverview computes real scenario losses, shop holds and weld improvement status',()=>{
  const base=makeState()
  const ov=incidentOverview(base)
  assert.equal(ov.cases.length,3)
  assert.equal(ov.holds,0)
  assert.equal(ov.blocked,0)
  assert.equal(ov.recheck,0)
  assert.equal(ov.weldPending,true)
  assert.equal(ov.cases[0].builtLoss,14)
  assert.equal(ov.cases[0].receiptLoss,9)
  assert.equal(ov.cases[0].impactedCount,9)
  for(const c of ov.cases){
    assert.ok(c.builtLoss>0||c.receiptLoss>0,`Expected real loss for case ${c.id}`)
    assert.equal(c.active,false)
  }

  const withHolds=makeState({
    floorOrders:{
      2:{blocked:true,recheck:false,reports:[]},
      5:{blocked:false,recheck:true,reports:[{day:1}]}
    },
    engineering:{weldCase:{report:500,revision:2},factory:{weld:{revision:2}}}
  })
  const ov2=incidentOverview(withHolds)
  assert.equal(ov2.holds,2)
  assert.equal(ov2.blocked,1)
  assert.equal(ov2.recheck,1)
  assert.equal(ov2.weldPending,false)
})

test('briefingTable hides 14 daily bars in standby tactical mode and raises them during meeting',()=>{
  const prevDoc=globalThis.document
  const created=[]
  globalThis.document={createElement(){const stub=makeCanvasStub();created.push(stub);return stub.canvas}}
  try{
    const root=new T.Group()
    const update=briefingTable(root,new T.MeshBasicMaterial())
    const table=root.getObjectByName('Production briefing table')
    const bars=table.getObjectByName('Paired daily outputs')
    const hud=table.getObjectByName('Coordination comparison')
    assert.equal(bars.count,14)

    const standby=makeState()
    update(standby,0,10)
    assert.equal(hud.visible,true)
    assert.equal(bars.visible,false)
    const deckText=created[0].calls.filter(c=>c[0]==='text').map(c=>c[1]).join(' ')
    const hudText=created[1].calls.filter(c=>c[0]==='text').map(c=>c[1]).join(' ')
    assert.match(deckText,/设备停机/)
    assert.match(deckText,/来料延迟/)
    assert.match(deckText,/质量返工/)
    assert.match(deckText,/-14/)
    assert.match(hudText,/生产异常协调/)
    assert.match(hudText,/异常态势总览/)
    assert.doesNotMatch(hudText,/49 → 49|七日生产协调/)

    // Entering active meeting raises paired daily bars and shows real diff
    created[0].calls.length=0;created[1].calls.length=0
    const active={...standby,meeting:conference(standby,0)}
    update(active,1,10)
    assert.equal(bars.visible,true)
    assert.equal(hud.visible,true)
    assert.match(created[1].calls.filter(c=>c[0]==='text').map(c=>c[1]).join(' '),/49 → 35/)

    // Cancelling meeting returns cleanly to standby tactical tabletop
    update(standby,2,10)
    assert.equal(bars.visible,false)
    assert.equal(hud.visible,true)
  }finally{
    globalThis.document=prevDoc
  }
})

test('Briefing standby panel deduplicates planning KPIs and renders cleanly in English',()=>{
  for(const en of [false,true]){
    const tr=word=>word.split('|')[en?1:0]
    const s=makeState({en})
    const html=renderToStaticMarkup(React.createElement(OfficeWorkspace,{
      ctx:{s,tr,set(){},openDesk(){},engineering:s.engineering}
    }))
    assert.ok(html.includes(tr('现场拦截|Shop holds')))
    assert.ok(html.includes(tr('演练预案|Scenarios')))
    assert.ok(html.includes(tr('工程改善|Engineering')))
    assert.ok(html.includes(tr('完工 -14 · 签收 -9|Built -14 · On time -9')))
    assert.ok(!html.includes(tr('核对计划交付风险|Plan receipt risk')))
    if(en)assert.doesNotMatch(html,/[一-鿿]/)
  }
  server.close()
})
