import {test} from 'node:test'
import assert from 'node:assert/strict'
import {automationTask,setupFor,deliverStudy,issuesFor,stations,saveStudy} from '../src/rig/automationFlow.js'
import {baseline,program,evaluate,observe,transition,atTime,studyJoints} from '../src/rig/weldStudy.js'
import {reconcile,factoryAction as act,projectAction as pm} from '../src/rig/projectBridge.js'
import {activeOrders,currentStep,orderBy,complete} from '../src/rig/factoryOrders.js'
import {processInbox} from '../src/rig/departmentTasks.js'
import {defaults} from '../src/rig/simulation.js'
import {scheduleLoad} from '../src/rig/sharedLoad.js'
import {projectOf,changeProject,chooseJob,returnProject} from '../src/rig/engineeringProjects.js'

test('All three products preview the selected drawing. A preview cannot send a report',()=>{
  const e={},inbox=processInbox(e,defaults,3)
  assert.equal(inbox.records.size,8)
  for(const r of inbox.records.values()){
    const a=automationTask(e,{model:r.model,job:r.p.job})
    assert.equal(a.doc,r.part.id)
    assert.ok(a.block)
    const draft=setupFor(a)
    assert.equal(draft.thick,r.thick)
    const {span,joints}=studyJoints(r),k=Math.min(1.6/r.L,.79/r.W)
    assert.ok(span>0)
    for(const joint of joints)for(const dz of [0,.04,-.022])for(let i=0;i<=20;i++){
      const x=r.L/2+(joint.x+span*(i/20-.5))/k
      const y=r.W/2-(joint.z+Math.sign(joint.z)*dz)/k
      const inside=r.outline.reduce((hit,[a,b],j)=>{
        const [c,d]=r.outline[(j+1)%r.outline.length]
        return (b>y)!==(d>y)&&x<a+(y-b)*(c-a)/(d-b)?!hit:hit
      },false)
      assert.ok(inside,r.part.id+' outside the profile')
      assert.ok(r.holes.every(([u,v,h])=>Math.hypot(x-u,y-v)>h),r.part.id+' crossed a hole')
    }
    assert.equal(deliverStudy(e,a,draft),e)
    for(const side of [0,1]){
      const [x,y]=program(draft).paths.filter(p=>p.side===side)
      assert.equal(x.to,y.from)
      assert.equal(Math.abs(y.to-x.from),draft.span)
    }
  }
  for(const station of Object.keys(stations)){
    const t=automationTask(e,{station})
    assert.equal(deliverStudy(e,t,setupFor(t)),e)
  }
})

test('Pilot evidence reflects the verified thicker boom and expires on return to tooling',()=>{
  let e=pm({},2,'assign')
  for(const id of [0,1,2])e=pm(e,2,'check',{id})
  const task=automationTask(e,{model:2,job:1}),cfg=setupFor(task)
  assert.equal(cfg.thick,50)
  assert.equal(task.doc,'EX-M-BM07')
  assert.equal(deliverStudy(e,task,{...cfg,clearance:40}),e)
  const focus=chooseJob(e,2,1)
  const changed=changeProject(focus,{paired:true})
  assert.equal(deliverStudy(changed,task,cfg),changed)
  assert.equal(deliverStudy(returnProject(focus,1,3),task,cfg).pilots[task.r.key].checked,1)
  const draft={...cfg,share:30,overlap:true}
  e=saveStudy(e,task,draft)
  assert.equal(e.robotDrafts[task.key],draft)
  e=reconcile(e,deliverStudy(e,task,draft))
  assert.ok(e.programs[2].results[3].includes(String(program(draft).total)))
  assert.equal(deliverStudy(e,task,draft),e)
  assert.equal(e.weldCase,undefined)
  const rework=reconcile(e,returnProject(e,1,3))
  assert.ok(!rework.programs[2].evidence.includes(3))
  assert.equal(projectOf(rework).robotReport,null)
  for(const action of ['check','send','accept'])e=pm(e,2,action)
  assert.equal(activeOrders(e)[0].route.find(a=>a.code==='WELD').seconds,program(draft).total)
})

test('No infeasible motion can enter the ranking. The engineering target is never shop evidence',()=>{
  const samples=observe(program())
  for(const cfg of [{clearance:40},{interlock:false},{shift:250}])assert.deepEqual(evaluate(samples,{...baseline,...cfg}),[])
  const e=pm(pm({},0,'assign'),0,'check')
  assert.doesNotMatch(e.programs[0].results[3],/525/)
  assert.equal(e.factory?.weld,undefined)
})

test('Trial acceptance requires a matching revision, valid measurements and explicit review for a missed target',()=>{
  for(const share of [30,45]){
    const cfg={...baseline,share,overlap:true},packet=transition({},'send',cfg)
    const w=transition(transition(packet,'dispatch'),'report',{elapsed:600})
    const e={weldCase:w}
    assert.equal(w.report,share===30?531:516)
    assert.equal(act(e,'','adopt',{revision:2}),e)
    const forged={weldCase:{...w,report:511}}
    assert.equal(act(forged,'','adopt',{revision:1}),forged)
    let adopted=act(e,'','adopt',{revision:1})
    if(share===30){
      assert.equal(adopted,e)
      assert.equal(act(e,'','waiver',{revision:1}),e)
      adopted=act(e,'','waiver',{revision:1,reason:'capacityReviewed'})
    }
    assert.equal(adopted.factory.weld.seconds,w.report)
    assert.equal(adopted.factory.weld.exception,share===30)
    assert.equal(act(adopted,'','adopt',{revision:1}),adopted)
    assert.equal(transition(w,'revise').history[0].report,w.report)
  }
})

test('All six production steps hold the same order until automation validates and the original station reinspects',()=>{
  let e=act({},'','seed')
  const id='EM-S01',get=()=>orderBy(e,id),seen=[]
  e=act(e,id,'dispatch')
  const serials=get().pieces.map(p=>p.serial)
  for(let i=0;i<25&&!complete(get());i++){
    const {code}=currentStep(get())
    if(stations[code]){
      e=act(e,id,'equipmentHold',{cursor:get().cursor})
      assert.equal(issuesFor(e).length,1)
      assert.equal(act(e,id,'fast'),e)
      assert.equal(act(e,id,'resolve',{owner:3}),e)
      const task=automationTask(e,{order:id}),bad=setupFor(task)
      assert.equal(task.code,code)
      const plan=program(bad)
      assert.ok(plan.issues.length)
      if(code!=='WELD')assert.equal(atTime(plan,plan.total).slide,0)
      assert.equal(deliverStudy(e,task,bad),e)
      e=deliverStudy(e,task,{...bad,interlock:true,clearance:140})
      assert.equal(get().recheck,code)
      assert.equal(scheduleLoad(e.factory).results[id].paused,true)
      assert.equal(act(e,id,'fast'),e)
      assert.equal(issuesFor(e).length,0)
      assert.equal(deliverStudy(e,task,bad),e)
      seen.push(code)
    }
    e=act(e,id,'advance')
    assert.equal(get().recheck,null)
  }
  assert.deepEqual(seen,Object.keys(stations))
  assert.equal(get().robotReports.length,6)
  assert.deepEqual(get().pieces.map(p=>p.serial),serials)
  assert.ok(complete(get()))
})

test('Sequential pilot waits for nesting while parallel robot drafts survive its sign-off',()=>{
  const ref={model:2,job:1}
  for(const strategy of [0,1]){
    let e=pm(pm({},2,'strategy',{id:strategy}),2,'assign')
    for(const id of [0,1])e=pm(e,2,'check',{id})
    const study=automationTask(e,ref),draft={...setupFor(study),share:15}
    assert.equal(!!study.block,strategy===0)
    if(!strategy)assert.equal(deliverStudy(e,study,draft),e)
    e=pm(saveStudy(e,study,draft),2,'check',{id:2})
    const ready=automationTask(e,ref)
    assert.equal(ready.block,null)
    assert.equal(e.robotDrafts[ready.key],draft)
  }
})

test('A cutting interlock retains the automation owner through reinspection and clears after transfer',async t=>{
  const {createServer}=await import('vite')
  const {createElement}=await import('react')
  const {renderToStaticMarkup}=await import('react-dom/server')
  const server=await createServer({configFile:false,server:{middlewareMode:true,ws:false,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
  t.after(()=>server.close())
  const {FlowCenter}=await server.ssrLoadModule('/src/rig/FactoryLink.jsx')
  const id='EM-S01',s={track:{id,mode:'route',cell:true},p:defaults}
  let e=act(act({},'','seed'),id,'dispatch')
  const render=()=>renderToStaticMarkup(createElement(FlowCenter,{ctx:{s,engineering:e,tr:v=>v.split('|')[0]}}))
  e=act(e,id,'advance')
  assert.equal(currentStep(orderBy(e,id)).code,'CUT')
  e=act(e,id,'equipmentHold',{cursor:orderBy(e,id).cursor})
  assert.match(render(),/异常复核 *自动化工程部/)
  const task=automationTask(e,{order:id})
  e=deliverStudy(e,task,{...setupFor(task),interlock:true})
  assert.match(render(),/整改部门 *自动化工程部/)
  e=act(e,id,'advance')
  assert.doesNotMatch(render(),/整改部门|异常复核/)
})
