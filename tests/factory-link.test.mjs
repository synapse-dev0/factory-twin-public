import {test} from 'node:test'
import assert from 'node:assert/strict'
import {projectAction as pm,factoryAction as act,reconcile,canCheck} from '../src/rig/projectBridge.js'
import {defaults,run} from '../src/rig/simulation.js'
import {week} from '../src/rig/horizon.js'
import {scheduleLoad,attachLoad} from '../src/rig/sharedLoad.js'
import {currentStep,activeOrders,orderBy,complete,linkedJournal,createOrder} from '../src/rig/factoryOrders.js'
import {changeProject,signProject,chooseJob,acceptProject,projectOf,taskKey} from '../src/rig/engineeringProjects.js'
import {submitTeam} from '../src/rig/departmentTasks.js'
import {mixedLayout,plantRequest,dispatchCut,packageCut,recordSheet} from '../src/rig/mixedCut.js'
import {passport} from '../src/rig/materials.js'
import {ledger} from '../src/rig/ledger.js'
const pilot=(i,e={})=>['assign','check','send','accept','start'].reduce((x,a)=>reconcile(x,pm(x,i,a)),e)
const stock=e=>ledger(linkedJournal(e.factory.orders,1))
test('Three pilot routes honour approval dependencies and isolate the pilot version',()=>{
  let e={}
  for(const i of [0,1,2]){
    const v=pm(e,i,'assign')
    assert.equal(canCheck(v.programs[i],i,1),false)
    assert.equal(pm(v,i,'check',{id:1}),v)
    e=pilot(i,e)
    const o=activeOrders(e).at(-1)
    assert.equal(o.i,i)
    assert.equal(o.doc,['SF-SG','EX-S-UP07','EX-M-BM07'][i])
    assert.equal(o.thick,[16,0,50][i])
    assert.equal(o.route.some(s=>s.code==='CUT'),i!==1)
    assert.equal(o.route.some(s=>s.code==='MILL'),i!==1)
    assert.equal(o.route.some(s=>s.code==='GATE'),i===1)
    assert.equal(o.route.at(-1).code,'FIT')
    assert.equal(e.programs[i].phase,'trial')
    assert.equal(e.inbox,undefined)
  }
  assert.equal(activeOrders(e).length,3)
  for(const i of [0,1,2])e=pm(e,i,'report',{progress:1})
  assert.ok(activeOrders(e).every(complete))
  assert.equal(stock(e).fitted,5)
  assert.equal(stock(e).trips.length,0)
  assert.ok(Number.isFinite(stock(e).raw))
})
test('Manual signature and simulation agree. Revision quarantines the old WIP and reopens only affected gates',()=>{
  let e=pm({},2,'assign')
  e=reconcile(e,signProject(chooseJob(e,2,1),0,defaults))
  for(const k of [1,2,3])e=reconcile(e,submitTeam(e,{model:2,job:1},k,defaults))
  e=pm(e,2,'check',{id:4})
  const fast=pm(pm({},2,'assign'),2,'check')
  assert.deepEqual(e.programs[2].results,fast.programs[2].results)
  for(const a of ['send','accept','start'])e=pm(e,2,a)
  const {id}=activeOrders(e)[0]
  e=act(e,id,'advance')
  e=reconcile(e,changeProject(e,{allowance:2}))
  assert.equal(orderBy(e,id).cancelled,true)
  assert.equal(act(e,id,'advance'),e)
  assert.equal(e.programs[2].revision,2)
  assert.deepEqual(e.programs[2].evidence,[0,4])
  assert.equal(e.programs[2].phase,'assigned')
  assert.equal(pm(e,2,'send'),e)
  assert.equal(stock(e).sheets,1)
})
test('Holds stop both accelerated and per-piece reporting until the owner responds and the cell rechecks',()=>{
  let e=pilot(2)
  const {id}=activeOrders(e)[0]
  e=act(e,id,'advance');e=act(e,id,'hold')
  for(const a of ['advance','fast'])assert.equal(act(e,id,a),e)
  assert.equal(act(e,id,'resolve',{owner:3}),e)
  assert.equal(scheduleLoad(e.factory).blocked,1)
  e=act(e,id,'resolve',{owner:2})
  assert.equal(scheduleLoad(e.factory).blocked,1)
  assert.equal(act(e,id,'policy',{mode:2}),e)
  assert.equal(pm(e,2,'report',{progress:1}),e)
  e=act(e,id,'advance')
  assert.equal(currentStep(orderBy(e,id)).code,'SORT')
  assert.match(orderBy(e,id).history[0].message,/复验合格/)
  assert.equal(scheduleLoad(e.factory).blocked,0)
  e=act(e,id,'fast')
  assert.equal(currentStep(orderBy(e,id)).code,'FIT')
  assert.equal(act(e,id,'advance'),e)
  const done=pm(e,2,'report',{progress:1})
  assert.ok(complete(orderBy(done,id)))
  assert.equal(pm(done,2,'report',{progress:1}),done)
})
test('A real mixed sheet shares issue and cut events and uses the same individual CT passport',()=>{
  const layout=mixedLayout(plantRequest({},defaults,null,[1,2,3,4]))
  let cutting=dispatchCut(packageCut(null,layout)),e=reconcile({},{cutting})
  assert.equal(stock(e).sheets,layout.boards.length)
  for(const o of activeOrders(e))assert.equal(act(e,o.id,'fast'),e)
  for(const b of layout.boards){
    cutting=recordSheet(cutting,b,1)
    e=reconcile(e,{...e,cutting})
  }
  const [o]=activeOrders(e),{id,doc}=o
  const get=()=>passport({engineering:e,p:defaults,unit:o.unit,selected:o.part.index,drawing:doc,version:1,option:{order:60}})
  assert.equal(stock(e).cut,layout.boards.length)
  assert.equal(stock(e).unpicked,layout.qty)
  assert.equal(get().done,2)
  assert.equal(get().linked,id)
  assert.equal(get().serial,o.pieces[0].serial)
  const command={cursor:2,piece:0,code:'SORT'}
  e=act(e,id,'advance',command)
  assert.equal(stock(e).unpicked,layout.qty-1)
  assert.equal(act(e,id,'advance',command),e)
  assert.equal(get().done,3)
  e=act(e,id,'advance')
  e=act(e,id,'advance')
  assert.equal(stock(e).pending.length,o.qty)
  assert.equal(stock(e).pending[0].piece,get().piece)
  assert.equal(get().current.where,'BUF')
  e=act(e,id,'advance')
  assert.equal(stock(e).pending.length,0)
  assert.equal(get().current.where,'WELD')
  assert.equal(stock(e).cut,layout.boards.length)
})
test('Production release flows to the office exactly once, then merges with a compatible CT batch',()=>{
  let e=chooseJob({},0,0)
  for(let k=0;k<=4;k++)e=signProject(e,k,defaults)
  const key=taskKey(0,0)
  e=reconcile(e,acceptProject(e,key))
  const o=activeOrders(e)[0]
  assert.equal(o.doc,'SF-SG')
  assert.equal(o.id,createOrder(projectOf(e)).id)
  const request=plantRequest(e,defaults,null,[1,2])
  assert.ok(request.lines[0].accepted)
  const cut=dispatchCut(packageCut(null,mixedLayout(request)))
  e=reconcile(e,{...e,cutting:cut})
  assert.ok(orderBy(e,o.id).replaced)
  assert.equal(activeOrders(e).length,2)
})
test('Shared station slots never overlap. Policy changes and the accepted weld trial feed the rolling model',()=>{
  let e=act({},'','seed')
  assert.equal(activeOrders(act(e,'','seed')).length,3)
  const loads=[0,1,2].map(i=>scheduleLoad(e.factory,i))
  assert.equal(loads[0].late,2)
  assert.equal(loads[2].late,0)
  assert.ok(loads[2].cost>0)
  for(const load of loads){
    assert.ok(load.usage.every(row=>row.every((v,k)=>v>=0&&v<=load.caps[k])))
    for(const r of Object.values(load.results)){
      assert.ok(r.tasks.every((t,i)=>!i||t.from>=r.tasks[i-1].to))
    }
  }
  assert.equal(act(e,'','adopt'),e)
  e=act({...e,weldCase:{report:516,revision:2,dispatched:true,packet:{share:45,overlap:true,clearance:90,interlock:true}}},'','adopt',{revision:2})
  const withTrial=attachLoad(defaults,scheduleLoad(e.factory))
  assert.equal(run(defaults).seconds[2]-run(withTrial).seconds[2],84)
  assert.ok(week(withTrial).days.every(d=>Number.isFinite(d.assembled)))
})
test('Every workshop preview builds finite geometry and follows the released path through repeated mounts',async t=>{
  const {createServer}=await import('vite')
  const server=await createServer({configFile:false,server:{middlewareMode:true,ws:false,hmr:false,watch:null},optimizeDeps:{noDiscovery:true},plugins:[{
    name:'test-station-scene',enforce:'pre',transform(source,id){
      if(id.endsWith('/rig/linkedCell.js'))return source.replace('new T.WebGLRenderer(', 'new globalThis.RecordStation(')
    }
  }]})
  let rendered=0,disposed=0
  t.after(()=>{delete globalThis.RecordStation;delete globalThis.ResizeObserver;delete globalThis.window;return server.close()})
  globalThis.window={devicePixelRatio:1}
  globalThis.ResizeObserver=class{observe(){} disconnect(){}}
  globalThis.RecordStation=class{
    constructor(){
      this.shadowMap={}
      this.domElement=Object.assign(new EventTarget(),{style:{},ownerDocument:new EventTarget(),getRootNode(){return this.ownerDocument},remove(){}})
    }
    dispose(){disposed++}
    setPixelRatio(){} setSize(){}
    render(scene,camera){
      scene.updateMatrixWorld(true)
      assert.ok(camera.position.toArray().every(Number.isFinite))
      let meshes=0
      scene.traverse(a=>{
        if(!a.geometry)return
        meshes++
        assert.ok(a.matrixWorld.elements.every(Number.isFinite))
        if(!a.geometry.boundingSphere)a.geometry.computeBoundingSphere()
        assert.ok(Number.isFinite(a.geometry.boundingSphere.radius))
      })
      assert.ok(meshes>60)
      rendered++
    }
  }
  const {mountLinkedCell}=await server.ssrLoadModule('/src/rig/linkedCell.js')
  const host={clientWidth:960,clientHeight:720,appendChild(){}}
  const [o]=activeOrders(pilot(2))
  const steps=o.route.filter(v=>v.stage!==5)
  for(const step of steps){
    const scene=mountLinkedCell(host,o,step)
    for(const progress of [0,.36,.84,1])scene.update({progress})
    scene.reset()
    scene.dispose()
  }
  assert.equal(disposed,steps.length)
  assert.ok(rendered>=steps.length*4)
})
