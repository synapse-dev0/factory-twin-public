import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {handoff,changePlan,requestRevision,publishPlan,applyQueue,isSent,rowsFor} from '../src/rig/engineeringFlow.js'
import {trial} from '../src/rig/engineeringBatch.js'
import {floorTransfers,packetCode} from '../src/rig/floorTransfers.js'
import {terminals,buildTransferPaths,transferCurve} from '../src/rig/transferPaths.js'
import {weeklyStudy,offerWeek,offerCut,loadOffer,receiveOffer} from '../src/rig/engineeringExchange.js'
import {defaults} from '../src/rig/simulation.js'
import {options,week} from '../src/rig/horizon.js'
import {nestDefaults,layoutBatch} from '../src/rig/blankPlan.js'
import {plateBook} from '../src/rig/partBook.js'
import {cutPattern} from '../src/rig/loadPlan.js'

const route=e=>floorTransfers(e).map(p=>[p.from,p.to])
const signed=[0,1,2,3].reduce(handoff,{width:600})
test('Floor history stays empty before real handoffs and records rework and factory feedback',()=>{
  const e={width:600}
  assert.deepEqual(route(e),[])
  assert.deepEqual(route(signed),[[0,1],[1,2],[1,3],[2,4],[3,4]])
  assert.deepEqual(e,{width:600})
  assert.deepEqual(floorTransfers(changePlan(e,{dedicated:1})),[])
  assert.deepEqual(floorTransfers({log:[{action:'request'}]}),[])
  const redo=requestRevision(signed,2)
  assert.deepEqual(route(redo),[[0,1],[1,2],[1,3],[2,4],[3,4],[4,2]])
  assert.equal(floorTransfers(redo).at(-1).kind,'back')
  const released=publishPlan(handoff(handoff(redo,2),3))
  const logged=applyQueue(released,true)
  const next=changePlan(logged,{width:560},'stock')
  const trace=floorTransfers(next)
  assert.ok(trace.every(p=>p.label&&p.detail))
  assert.deepEqual(route(next).slice(-3),[[4,5],[5,4],[5,2]])
  assert.equal(packetCode(trace.at(-1)),'MX-03 / R02')
  assert.deepEqual(released.release,next.release)
  assert.equal(next.release.width,600)
  assert.equal(trace.length,10)
})
test('First-piece hold enters the routing, cutter and arrival simulation once and needs a new sign-off',()=>{
  const base=publishPlan(signed),edit=changePlan(base,{firstCheck:true})
  assert.equal(edit.approved,1)
  assert.equal(isSent(edit),false)
  assert.equal(publishPlan(edit).release,base.release)
  const r=publishPlan([1,2,3].reduce(handoff,edit)).release
  assert.equal(r.number,2)
  assert.equal(r.firstCheck,true)
  for(const priority of [false,true]){
    const regular=trial(rowsFor(r),priority)
    const held=trial(r.rows,priority,r.firstCheck)
    assert.equal(held.queue[0].cutEnd,regular.queue[0].end)
    assert.equal(held.queue.reduce((a,b)=>a+b.check,0),4)
    assert.deepEqual(held.ready,regular.ready.map(t=>t+4))
  }
})
test('Weekly forecast uses applied inputs and stale NC programs cannot overwrite changed plant inputs',()=>{
  const s={applied:defaults,p:{...defaults,teams:4},appliedOption:options,option:options,unit:50}
  const study=weeklyStudy(s,{studyCase:1,studyOrder:42})
  assert.deepEqual(study.forecast,week(defaults,{...options,order:42,vehicle:1}))
  const w=offerWeek({},study)
  study.option.order=53
  const change=loadOffer(s,w,'weekOffer')
  assert.equal(change.option.order,42)
  assert.equal(change.unit,42)
  assert.equal(s.option.vehicle,0)
  const blank=plateBook(s.p).find(row=>row.id==='MM-SP')
  const batch=layoutBatch(s.p,blank,nestDefaults)
  const ticket=offerCut(receiveOffer(w,'weekOffer'),{...s,blank,batch,nest:nestDefaults,pattern:cutPattern(batch)})
  assert.deepEqual(loadOffer({...s,p:{...s.p,gap:33}},ticket,'ncOffer'),{})
  const draft=loadOffer(s,ticket,'ncOffer')
  assert.equal(draft.p.programs[ticket.ncOffer.family].id,blank.id)
  assert.equal(s.p.programs,null)
  assert.deepEqual(route(receiveOffer(ticket,'ncOffer')),[[4,5],[5,4],[2,5],[5,2]])
})
test('3D transfers attach to department coordinates, animate, reuse geometry, and disappear during close-ups',()=>{
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(43,1.72,.3,210)
  cam.position.set(4,37,31);cam.lookAt(0,0,0);cam.updateMatrixWorld()
  const view=buildTransferPaths(scene)
  const root=scene.getObjectByName('Engineering transfers')
  const line=root.getObjectByName('Handoff path'),arrow=root.getObjectByName('Transfer arrow')
  const tag={offsetWidth:103,style:{}},gate={offsetWidth:113,style:{}}
  const history=floorTransfers(changePlan(applyQueue(publishPlan(signed),true),{width:560},'stock'))
  for(const packet of [...history,...floorTransfers(requestRevision(signed,0))]){
    const path=transferCurve(packet.from,packet.to)
    assert.ok(path.getPointAt(0).distanceTo(terminals[packet.from])<.001)
    assert.ok(path.getPointAt(1).distanceTo(terminals[packet.to])<.001)
    view.update({packet,progress:.2},cam)
    const geometry=line.geometry,start=arrow.position.clone()
    view.update({packet,progress:.78},cam)
    assert.equal(root.visible,true)
    assert.equal(line.geometry,geometry)
    assert.ok(start.distanceTo(arrow.position)>1)
    assert.ok(geometry.attributes.position.array.every(Number.isFinite))
    assert.equal(line.material.color.getHex(),packet.kind==='back'?0xffb15c:packet.kind==='remote'?0x7acbff:0x5fffd5)
    view.project(tag,gate,cam,1440,835,[])
    assert.equal(tag.style.visibility,'visible')
    assert.ok(Number.isFinite(parseFloat(gate.style.left)))
  }
  view.update(null,cam)
  assert.equal(root.visible,false)
})
