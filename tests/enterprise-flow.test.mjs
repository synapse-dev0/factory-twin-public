import {test} from 'node:test'
import assert from 'node:assert/strict'
import {projectAction,factoryAction,reconcile} from '../src/rig/projectBridge.js'
import {recordOf,schedule} from '../src/rig/projectPlan.js'
import {acceptProject,chooseJob,changeProject} from '../src/rig/engineeringProjects.js'
import {currentStep,orderBy,pilotId,complete} from '../src/rig/factoryOrders.js'
import {kitFor,travellerStock} from '../src/rig/supplyLedger.js'
import {lineage} from '../src/rig/productionLink.js'
import {reportJob,requestReview,confirmReview,releaseJob} from '../src/rig/shopExecution.js'
import {productionRequest,submitCut,reportCut,cutConflict} from '../src/rig/cutFlow.js'
import {selectCutOrders,mixedLayout,dispatchCut} from '../src/rig/mixedCut.js'
import {defaults} from '../src/rig/simulation.js'

function scenario(i=2){
  let e={}
  const go=(fn,...args)=>e=reconcile(e,fn(e,...args))
  const r=()=>recordOf(e,i)
  const p=(a,d={})=>go(projectAction,i,a,{revision:r().revision,...d})
  const o=(id=pilotId(i,r()))=>orderBy(e,id)
  const shop=(id,a,d)=>go(factoryAction,id,a,d)
  const start=()=>['send','accept','start'].forEach(a=>p(a))
  return {r,p,o,go,shop,start,state:()=>e}
}
const old='EX-M-2/R1'
function guided(batch=0){
  const s=scenario(),{p}=s
  p('guide');p('strategy',{id:2});p('batch',{id:batch})
  if(batch===2)p('serial',{n:18})
  p('assign');p('check')
  return s
}
function finish(s){
  const {p,start,r}=s
  p('supply',{mode:'receive'});p('check',{id:4,manual:true})
  p('window',{choice:1});start();p('report',{progress:1,day:13});p('close')
  assert.equal(r().phase,'closed')
}
test('Guided project protects the old lot, accounts for plate and tooling and traces the new serials',()=>{
  const s=guided(),{p,r,shop,o,go,state}=s
  assert.equal(o(old).quarantine,'EX-M-12')
  const held=state();assert.equal(shop(old,'dispatch'),held)
  assert.equal(o(old).dispatched,false)
  assert.deepEqual(r().evidence,[0,1,2,3])
  assert.equal(kitFor(state(),2).short,1)
  p('supply',{mode:'receive'})
  p('supply',{mode:'tool'});p('check')
  assert.equal(r().phase,'assigned')
  p('supply',{mode:'tool'});p('check',{id:4,manual:true})
  assert.equal(schedule(2,r()).finish,15)
  p('window',{choice:2})
  assert.equal(r().window,null)
  finish(s)
  assert.equal(r().approved,13)
  assert.equal(r().receipts[4].simulated,false)
  assert.equal(r().window.affected.length,2)
  p('disposition',{id:1});p('introduce')
  assert.ok(!r().rollout)
  p('disposition',{id:2});p('introduce',{revision:1})
  assert.ok(!r().rollout)
  p('introduce')
  const {orderId,key}=r().rollout
  assert.equal(o(old).thick,45)
  assert.equal(o(old).replaced,orderId)
  assert.equal(o(orderId),undefined)
  go(acceptProject,key)
  assert.equal(o(orderId).thick,50)
  assert.equal(travellerStock(state(),o(orderId)).short,1)
  shop(orderId,'dispatch');assert.equal(o(orderId).dispatched,false)
  shop(orderId,'restock');shop(orderId,'dispatch')
  const stages=new Set()
  while(!complete(o(orderId))){
    const start=o(orderId).cursor
    stages.add(currentStep(o(orderId)).stage)
    shop(orderId,'advance')
    assert.ok(o(orderId).cursor>start)
  }
  assert.equal(stages.size,6)
  const trace=lineage(state(),o(orderId))
  assert.ok(trace.installed)
  assert.equal(trace.origin,o().id)
  assert.equal(trace.machine,'EM-0001')
  assert.equal(new Set(trace.parts.map(a=>a.serial)).size,2)
})
test('Next lot and explicit effectivity preserve prior units and nesting rights',()=>{
  for(const batch of [1,2]){
    const s=guided(batch),{o,p,r,go,state}=s
    assert.ok(!o(old).quarantine)
    finish(s);p('introduce')
    assert.equal(r().rollout.serial,batch===1?'EM-0002':'EM-0018')
    go(acceptProject,r().rollout.key)
    assert.ok(!o(old).cancelled)
    const request=productionRequest(state(),defaults,null)
    for(const id of [old,r().rollout.orderId]){
      const line=request.lines.find(l=>l.releaseId===id)
      assert.ok(line)
      assert.equal(cutConflict(state(),{lines:[line]}),null)
    }
  }
})
test('Missing plate reopens nesting only, rejects stale callbacks and retains robot validation',()=>{
  const {p,r,state}=guided()
  p('renest');assert.deepEqual(r().evidence,[0,1,3])
  assert.equal(state().pilots['EX-M-2'].ncReport,null)
  p('check',{revision:1,id:2});assert.deepEqual(r().evidence,[0,1,3])
  p('check');assert.deepEqual(r().evidence,[0,1,2,3])
})
test('Capacity changes invalidate the confirmed slot until reapproved',()=>{
  const {p,r,shop}=scenario()
  p('assign');p('check');p('window',{choice:0})
  shop('','seed');assert.equal(r().stale,true)
  p('send');assert.equal(r().phase,'review')
  p('window',{choice:1});p('send');assert.equal(r().phase,'sent')
})
test('Outsourced boom uses supplier checks, outsourced weld cannot validate in-house cycle',()=>{
  for(const i of [2,0]){
    const {p,r,go,o,start}=scenario(i)
    go(chooseJob,i,i===2?1:0);go(changeProject,{source:1})
    p('assign');p('check');start()
    if(i===0){assert.equal(r().phase,'review');continue}
    assert.deepEqual(o().route.map(a=>a.code),['GATE','KIT','FIT'])
    p('report',{progress:1,fault:'incoming'})
    assert.equal(r().phase,'failed')
    assert.equal(r().inspection.owner,1)
    p('correct');p('check');start();p('report',{progress:1});p('close')
    assert.equal(r().phase,'closed')
  }
})
test('A scrapped pilot blank is cut again and returns without skipping the other serial',()=>{
  const {p,o,start,shop,state,go}=scenario()
  p('assign');p('check');start()
  const id=o().id
  shop(id,'advance');shop(id,'recut',{cursor:1,piece:0})
  assert.ok(o().hold.recut)
  const b=selectCutOrders(productionRequest(state(),defaults,null)).batch
  assert.equal(b.lines[0].repair.id,id)
  go(submitCut,mixedLayout(b))
  go(e=>({...e,cutting:dispatchCut(e.cutting)}))
  go(e=>({...e,cutting:reportCut(e.cutting,e.cutting.layout.boards[0],1)}))
  assert.ok(o().pieces[0].repairs[0].packet)
  assert.equal(o().pieces[1].repairs,undefined)
  assert.equal(o().recheck,'CUT')
  shop(id,'advance')
  assert.deepEqual(o().pieces.map(a=>a.cursor),[2,2])
  assert.equal(currentStep(o()).code,'SORT')
})
test('All six floor stages require matching department disposition and local reinspection',()=>{
  for(let stage=0;stage<6;stage++){
    const task={stage,version:2,unit:1}
    const s={...task,u:1,floorTask:task,floorOrders:{1:{reports:Array(stage).fill({}),task}}}
    const orders=requestReview(reportJob(s,task,true),1)
    const ref=orders[1].review
    assert.equal(ref.owner,[2,1,3,1,1,0][stage])
    assert.equal(confirmReview(orders,ref,9),orders)
    assert.equal(confirmReview(orders,{...ref,id:'stale'},ref.owner),orders)
    assert.equal(releaseJob(orders,1),orders)
    const cleared=releaseJob(confirmReview(orders,ref,ref.owner),1)
    const passed=reportJob({...s,floorOrders:cleared},task)
    assert.ok(passed[1].reports.at(-1).review.confirmed)
    assert.ok(passed[1].reports.at(-1).rechecked)
  }
})
