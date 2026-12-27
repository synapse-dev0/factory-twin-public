import {test} from 'node:test'
import assert from 'node:assert/strict'
import {signProject,acceptProject,studyProject,projectOf,chooseJob,needed,done,returnProject} from '../src/rig/engineeringProjects.js'
import {submitTeam,teamStudy,processInbox} from '../src/rig/departmentTasks.js'
import {processPlan} from '../src/rig/processPlan.js'
import {createOrder,currentStep,orderBy,activeOrders} from '../src/rig/factoryOrders.js'
import {processKey,saveStudy,clearance} from '../src/rig/manufacturing.js'
import {scheduleLoad} from '../src/rig/sharedLoad.js'
import {requestTrial,trialStudy,returnTrial} from '../src/rig/trialRequests.js'
import {factoryAction as act,reconcile} from '../src/rig/projectBridge.js'

function issue(e={},draft={},model=0,job=0){
  e=signProject(chooseJob(e,model,job),0)
  e=submitTeam(e,{model,job,draft},1)
  for(const k of needed(projectOf(e)).slice(2))e=signProject(e,k)
  return reconcile(e,acceptProject(e,studyProject(projectOf(e)).key))
}
test('Manufacturing studies stay isolated by drawing and release, and a bad clamp cannot be signed',()=>{
  const released=issue()
  const review={model:0,job:0,draft:{jaws:[-25,0,0,0]}}
  const draft=teamStudy(released,undefined,1,review)
  const key=processKey(studyProject(projectOf(released)))
  assert.equal(processKey(draft),key)
  assert.equal(saveStudy({},draft,review)[key].doc,'SF-SG')
  assert.equal(clearance(draft.p,0),7)
  assert.match(draft.block[1],/压块 1/)
  assert.equal(submitTeam(released,review,1),released)
  const next=submitTeam(released,{...review,draft:{jaws:[10,0,0,0]}},1)
  assert.notEqual(processKey(studyProject(projectOf(next))),key)
  assert.equal(done(projectOf(next),2),false)
  assert.equal(done(projectOf(next),3),false)
  assert.equal(done(projectOf(next),4),false)
  assert.equal(activeOrders(next)[0].file.jaws,undefined)
})
test('Manufacturing inspection duration and station order are identical in preview and production',()=>{
  const base=createOrder(projectOf({}))
  for(const [draft,seconds,minutes] of [[{},590,135],[{gateAfter:'rough'},626,137],[{gateAfter:'rough',inspection:1,gateMethod:1},742,141]]){
    const e=issue({},draft)
    const o=activeOrders(e)[0]
    assert.equal(o.card.seconds,seconds)
    assert.equal(o.card.minutes,minutes)
    assert.equal(scheduleLoad(e.factory).results[o.id].tasks.reduce((v,t)=>v+t.minutes,0),minutes)
    assert.deepEqual(o.route,createOrder({...base.file,...draft}).route)
  }
  const p=projectOf({})
  assert.match(studyProject({...p,afterWeld:true}).block[1],/焊前孔/)
  const e=issue({},{afterWeld:true,edgeDatum:true,semi:true,prepOp:1,coating:1,fitCheck:1},2,1)
  const [o]=activeOrders(e)
  assert.equal(o.doc,'EX-M-BM07')
  assert.deepEqual(o.route.filter(a=>['CUT','PREP','WELD','MILL','PAINT','FIT'].includes(a.code)).map(a=>a.stage),[0,1,2,3,4,5])
  assert.match(o.route.find(a=>a.code==='PAINT').instruction,/孔口遮蔽/)
  assert.match(o.route.at(-1).instruction,/首台配合/)
  const r=studyProject(o.file)
  assert.deepEqual(processPlan(r,{},'fixture').drawing.holes,processPlan(r).pilot)
})
test('Manufacturing first article and interim inspection stop fast reporting and hold for recheck',()=>{
  let e=issue({},{first:true,gateAfter:'rough'})
  const id=activeOrders(e)[0].id
  const step=(action,opts)=>e=act(e,id,action,opts)
  step('dispatch')
  for(const code of ['FIRST','IPQC']){
    step('fast')
    assert.equal(currentStep(orderBy(e,id)).code,code)
    assert.equal(act(e,id,'advance',{piece:0}),e)
    assert.equal(act(e,id,'fast'),e)
    step('hold')
    assert.equal(act(e,id,'resolve',{owner:0}),e)
    step('resolve',{owner:1})
    assert.equal(act(e,id,'fast'),e)
    step('advance')
  }
  step('fast')
  assert.equal(currentStep(orderBy(e,id)).code,'FIT')
  assert.deepEqual(orderBy(e,id).checks.map(a=>a.qty),[1,2])
})
test('Manufacturing revision isolates prior WIP and requires a station-specific recheck',()=>{
  let e=issue()
  const id=activeOrders(e)[0].id
  e=act(e,id,'dispatch')
  for(let j=0;j<10&&currentStep(orderBy(e,id)).code!=='MILL';j++)e=act(e,id,'advance')
  e=act(e,id,'hold')
  e=issue(e,{finishMethod:1,holdRef:id})
  const next=activeOrders(e).find(o=>o.id!==id).id
  assert.equal(act(e,next,'dispatch'),e)
  e=act(e,id,'isolate',{replacement:next})
  assert.ok(orderBy(e,id).cancelled)
  e=act(act(e,next,'dispatch'),next,'fast')
  assert.equal(orderBy(e,next).recheck,'MILL')
  assert.equal(act(e,next,'fast'),e)
  e=act(e,next,'advance')
  assert.match(orderBy(e,next).history[0].message,/复验合格/)
  assert.equal(orderBy(e,id).file.finishMethod,0)
})
test('Manufacturing trial returns the bucket drawing, never a dispatch, and each peer may return a process card',()=>{
  const e=signProject(chooseJob({},1,1),0)
  const review={model:1,job:1,draft:{allowance:2}}
  const r=teamStudy(e,undefined,1,review)
  const t=requestTrial(e,r,1)
  assert.equal(r.part.id,'EX-S-BK01')
  assert.deepEqual(trialStudy(t.trials[0]).holes,processPlan(r).pilot)
  const result=returnTrial(t,t.trials[0].id,{})
  assert.ok(result.trials[0].report)
  assert.equal(result.inbox,undefined)
  const signed=submitTeam(result,review,1)
  for(const k of [2,3]){
    const returned=returnProject(signed,1,k)
    assert.equal(processInbox(returned).queue.returned.length,1)
    assert.ok(projectOf(returned).processFeedback)
    assert.ok(done(projectOf(returned),0))
    assert.ok(!done(projectOf(returned),1))
  }
})
test('All six production operations can refer to the process team without reassigning normal shop issues',()=>{
  for(const code of ['CUT','PREP','WELD','MILL','PAINT','FIT']){
    let e=issue()
    const id=activeOrders(e)[0].id
    e=act(e,id,'dispatch')
    for(let i=0;i<15&&currentStep(orderBy(e,id))?.code!==code;i++)e=act(e,id,'advance')
    const step=currentStep(orderBy(e,id))
    assert.equal(step.code,code)
    e=act(e,id,step.owner===1?'hold':'processHold')
    assert.equal(orderBy(e,id).hold.owner,1)
    e=act(e,id,'resolve',{owner:1})
    assert.equal(orderBy(e,id).recheck,code)
    assert.equal(act(e,id,'advance',{piece:0}),e)
    e=act(e,id,'advance')
    assert.match(orderBy(e,id).history[0].message,/复验合格/)
  }
})
