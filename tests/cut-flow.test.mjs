import {test} from 'node:test'
import assert from 'node:assert/strict'
import {signProject,acceptProject,studyProject,projectOf,chooseJob,needed} from '../src/rig/engineeringProjects.js'
import {submitTeam} from '../src/rig/departmentTasks.js'
import {activeOrders,currentStep,orderBy,linkedJournal} from '../src/rig/factoryOrders.js'
import {factoryAction,reconcile} from '../src/rig/projectBridge.js'
import {mixedLayout,selectCutOrders,dispatchCut,counted,availablePlates} from '../src/rig/mixedCut.js'
import {productionRequest,cutConflict,refreshDemand,submitCut,nextDemand,reportCut,traceId,cutStamp} from '../src/rig/cutFlow.js'
import {rankProduction} from '../src/rig/cutDecision.js'
import {compareNests} from '../src/rig/nestSearch.js'
import {defaults} from '../src/rig/simulation.js'
import {scheduleLoad} from '../src/rig/sharedLoad.js'

function issue(e={},model=0,job=0,draft={}){
  e=signProject(chooseJob(e,model,job),0)
  e=submitTeam(e,{model,job,draft},1)
  for(const k of needed(projectOf(e)).slice(2))e=signProject(e,k)
  return reconcile(e,acceptProject(e,studyProject(projectOf(e)).key))
}
const demand=e=>productionRequest(e,defaults,null)
const batch=e=>selectCutOrders(demand(e)).batch
const send=e=>submitCut(e,mixedLayout(batch(e)))
const dispatch=e=>reconcile(e,{...e,cutting:dispatchCut(e.cutting)})
const report=(e,bad=[],n=0)=>reconcile(e,{...e,cutting:reportCut(e.cutting,e.cutting.layout.boards[n],1,bad)})

test('Plant receives non-preset drawing, reserves it once and retains released controls',()=>{
  const e=issue({},1,1,{first:true})
  const original=activeOrders(e)[0]
  assert.equal(original.doc,'EX-S-BK01')
  assert.equal(demand(e).lines.filter(l=>l.part.id===original.doc).length,1)
  const sent=send(e)
  assert.equal(sent.cutting.request.lines[0].releaseId,original.id)
  assert.equal(factoryAction(sent,original.id,'dispatch'),sent)
  const next=dispatch(sent)
  const related=activeOrders(next).filter(o=>o.doc===original.doc)
  assert.equal(related.length,1)
  assert.equal(related[0].origin,'sheet')
  assert.deepEqual(related[0].route.map(s=>s.code),original.route.map(s=>s.code))
  assert.ok(related[0].route.find(s=>s.code==='FIRST').control)
})

test('Dispatched orders leave the pool and obsolete versions cannot start',()=>{
  let e=issue()
  const order=activeOrders(e)[0],plan=mixedLayout(batch(e))
  const assigned=factoryAction(e,order.id,'dispatch')
  assert.ok(!demand(assigned).lines.some(l=>l.part.id===order.doc))
  assert.equal(submitCut(assigned,plan),assigned)
  e=issue(send(e),0,0,{allowance:2})
  assert.ok(cutConflict(e,e.cutting.request))
  assert.equal(dispatch(e).cutting.started,false)
  const refreshed=send(refreshDemand(e))
  assert.equal(refreshed.cutting.request.lines[0].version,2)
  assert.equal(refreshed.cutting.rev,2)
  assert.notEqual(cutStamp(plan),cutStamp(refreshed.cutting.layout))
  assert.ok(dispatch(refreshed).cutting.started)
})

test('Reject one piece, report a replacement twice, recover the same serial without growing demand',()=>{
  let e=dispatch(send({}))
  const c=e.cutting,item=c.layout.boards[0].items.find(a=>a.i===7)
  const id=traceId(c,item.line),original=orderBy(e,id).pieces[0].serial
  e=report(e,[item.i])
  assert.equal(counted(e.cutting,item.line.unit),0)
  assert.equal(scheduleLoad(e.factory).results[id].paused,true)
  assert.equal(factoryAction(e,id,'resolve',{owner:4}),e)
  assert.equal(e.cutting.remaining.filter(l=>l.repair).length,1)
  assert.equal(report(e).cutting,e.cutting)
  e=nextDemand(e,defaults,null)
  const replacement=mixedLayout(batch(e))
  assert.equal(replacement.qty,1)
  assert.ok(replacement.stock.offcut)
  assert.equal(availablePlates(batch(e)).find(p=>p.stock===3).qty,5)
  e=report(dispatch(send(e)))
  assert.equal(activeOrders(e).length,5)
  assert.equal(orderBy(e,id).pieces[0].serial,original)
  assert.equal(currentStep(orderBy(e,id)).code,'SORT')
  assert.ok(!orderBy(e,id).hold)
  assert.equal(Object.values(linkedJournal(e.factory.orders,1)).filter(s=>s.step==='CUT').length,2)
  assert.equal(report(e).cutting,e.cutting)
  let o=orderBy(e,id)
  const stages=new Set(o.route.slice(0,o.cursor).map(s=>s.stage))
  while(currentStep(o)){
    stages.add(currentStep(o).stage)
    const old=o.cursor
    e=factoryAction(e,id,'advance',{cursor:old})
    o=orderBy(e,id)
    assert.equal(o.cursor,old+1)
  }
  assert.deepEqual([...stages].sort(),[0,1,2,3,4,5])
})

test('Compare checked placements without changing stock or inventing yield. Bridges and feed affect paths',()=>{
  const b=batch({}),l=mixedLayout(b),comparison=compareNests(l)
  for(let goal=0;goal<4;goal++){
    const r=rankProduction(l,comparison,goal,15)
    for(const v of r.choices){
      const p=mixedLayout(b,v.settings)
      assert.equal(p.stock.id,l.stock.id)
      assert.equal(p.yield,v.yield)
      assert.equal(p.seconds+90*(p.boards.length-1),v.stats.seconds)
      assert.equal(p.qty,l.qty)
    }
  }
  const p=mixedLayout(b,{tabs:{0:2}})
  assert.ok(p.valid)
  assert.ok(p.boards[0].blocks.some(a=>a.open&&a.bridge===2))
  assert.ok(p.cut<l.cut)
  const req=demand({})
  const thick=selectCutOrders(req,{id:req.id,units:[7,8]}).batch
  assert.equal(mixedLayout(thick,{rapid:true}).valid,false)
})

test('A lost blank before welding returns to sorting with its own serial and reuses a compatible offcut',()=>{
  let e=report(dispatch(send({})))
  const o=activeOrders(e).find(a=>a.qty===2)
  const step=()=>currentStep(orderBy(e,o.id)).code
  for(let i=0;i<9&&step()!=='WELD';i++)e=factoryAction(e,o.id,'advance')
  assert.equal(step(),'WELD')
  const cursor=orderBy(e,o.id).cursor
  e=factoryAction(e,o.id,'recut',{cursor,piece:1})
  assert.ok(orderBy(e,o.id).hold.recut)
  assert.equal(factoryAction(e,o.id,'recut',{cursor,piece:1}),e)
  e=report(dispatch(send(nextDemand(e,defaults,null))))
  assert.equal(step(),'SORT')
  assert.equal(orderBy(e,o.id).pieces[0].cursor,cursor)
  assert.equal(orderBy(e,o.id).pieces[1].serial,o.pieces[1].serial)
  const next=nextDemand(e,defaults,null)
  const b=batch(next)
  assert.equal(availablePlates({...b,material:'Q355B',thick:16}).find(p=>p.stock===6).qty,0)
  const recovered=availablePlates({...b,material:'Q355B',thick:16}).find(p=>p.dims&&p.dims[0]>500)
  assert.ok(recovered)
  const base=batch({})
  const plan=mixedLayout({...base,lines:base.lines.slice(-1),inventory:b.inventory},{stock:recovered.stock})
  assert.ok(plan.valid)
  assert.deepEqual([plan.w,plan.h],recovered.dims)
})

test('A failed re-cut is carried once, old material is not returned twice, and a new attempt closes the hold',()=>{
  let e=report(dispatch(send({})),[7])
  const id=e.cutting.remaining[0].repair.id
  e=report(dispatch(send(nextDemand(e,defaults,null))),[0])
  assert.equal(e.cutting.remaining.filter(l=>l.repair).length,1)
  assert.ok(orderBy(e,id).pieces[0].scrap)
  e=nextDemand(e,defaults,null)
  const proposal=mixedLayout(batch(e))
  assert.ok(proposal.stock.dims)
  assert.equal(proposal.stock.qty,1)
  assert.ok(proposal.valid)
  e=report(dispatch(submitCut(e,proposal)))
  assert.equal(orderBy(e,id).pieces[0].repairs.length,2)
  assert.ok(!orderBy(e,id).hold)
  assert.equal(activeOrders(e).length,5)
})

test('Trial feedback belongs to the requester and cannot dispatch a production task',async()=>{
  const {requestTrial,returnTrial,acknowledgeTrial}=await import('../src/rig/trialRequests.js')
  const r=studyProject(projectOf({},0,0),defaults)
  const requested=requestTrial({},r,0,defaults)
  const id=requested.trials[0].id
  const returned=returnTrial(requested,id,{},defaults)
  assert.equal(acknowledgeTrial(returned,id,1,defaults),returned)
  const reviewed=acknowledgeTrial(returned,id,0,defaults)
  assert.ok(reviewed.trials[0].reviewed)
  assert.equal(reviewed.cutting,undefined)
  assert.equal(activeOrders(reviewed).length,0)
})

test('All eight released engineering drawings can be selected and checked across the three products',async()=>{
  const {processInbox}=await import('../src/rig/departmentTasks.js')
  let e={}
  const drawings=processInbox(e,defaults,2).queue.rows
  for(const {model,job} of drawings)e=issue(e,model,job)
  const r=demand(e)
  assert.equal(r.lines.filter(l=>l.releaseId).length,drawings.length)
  for(const g of selectCutOrders(r).groups){
    const picked=selectCutOrders(r,{id:r.id,units:g.lines.map(l=>l.unit)}).batch
    const l=mixedLayout(picked)
    assert.ok(l.valid,g.key)
    assert.equal(cutConflict(e,picked),null)
    if(g.lines.some(line=>line.part.id==='EX-S-BM06'))assert.equal(l.stock.id,'PL-67L')
  }
})
