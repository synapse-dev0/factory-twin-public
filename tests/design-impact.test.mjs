import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {projectOf,studyProject,signProject,needed,acceptProject} from '../src/rig/engineeringProjects.js'
import {draftKey,adviceFor,flagDrawing,revisionTag} from '../src/rig/designPolicy.js'
import {commitPart,productBook} from '../src/rig/workbench.js'
import {defaults} from '../src/rig/simulation.js'
import {excavatorBook} from '../src/rig/excavatorBook.js'
import {excavatorView} from '../src/rig/excavatorView.js'
import {partView} from '../src/rig/partView.js'
import {assemblyPalette} from '../src/rig/productFinish.js'
import {factoryAction,reconcile} from '../src/rig/projectBridge.js'
import {requestTrial,returnTrial,outdated} from '../src/rig/trialRequests.js'

function edit(e,id,field,value,more={}){
  const current=productBook(null,defaults,e).changes.get(id)
  const values=current.saved.slice()
  if(field!=null)values[field]=value
  const draft={id,values,...more}
  const change=productBook(null,defaults,e,draft).changes.get(id)
  assert.ok(change.changed)
  return commitPart(e,0,change)
}
function release(e){
  for(const k of needed(projectOf(e)))e=signProject(e,k,defaults)
  const {key}=studyProject(projectOf(e))
  assert.ok(e.inbox?.[key])
  return reconcile(e,acceptProject(e,key))
}
test('Design iteration invalidates trial snapshots and only queues affected controls',()=>{
  let e=edit({},'LM-EP',3,productBook(null,defaults,{}).changes.get('LM-EP').saved[3]+1)
  assert.deepEqual(needed(projectOf(e)),[0,1,2,4])
  assert.equal(revisionTag(projectOf(e)),'R01 · D01')
  e=requestTrial(e,studyProject(projectOf(e)),0,defaults)
  const ticket=e.trials[0]
  e=signProject(signProject(e,0),1)
  assert.deepEqual(e.log.slice(0,2).map(a=>a.to),[2,1])
  const drawing=studyProject(projectOf(e))
  e=edit(e,'LM-EP',2,drawing.thick+1,{tech:[1,1]})
  assert.deepEqual(needed(projectOf(e)),[0,1,2,3,4])
  assert.ok(outdated(ticket,e,defaults))
  assert.equal(returnTrial(e,ticket.id,{},defaults),e)
  assert.equal(revisionTag(projectOf(e)),'R01 · D02')
  assert.notEqual(studyProject(projectOf(e)).row.material,drawing.row.material)
  assert.equal(projectOf(e).checked,0)
})
test('Tooling can request a design revision but cannot sign it or silently release it',()=>{
  let e=signProject({},0)
  e=flagDrawing(e,projectOf(e),1)
  assert.ok(adviceFor(e,projectOf(e)))
  assert.equal(signProject(e,1),e)
  assert.equal(flagDrawing(e,projectOf(e),1),e)
  e=edit(e,'SF-SG',2,18)
  assert.equal(e.designNotes[0].resolved,'revised')
  assert.equal(adviceFor(e,projectOf(e)),null)
  assert.equal(projectOf(e).checked,0)
})
test('A held assembly gets an isolated successor, fit recheck and explicit engineering closure',()=>{
  let e=release({})
  const old='RD-1/R1',next='RD-1/R2'
  const act=(id,op,data)=>{e=factoryAction(e,id,op,data)}
  const order=id=>e.factory.orders[id]
  act(old,'dispatch');act(old,'fast');act(old,'hold')
  assert.equal(order(old).hold.code,'FIT')
  e=edit(e,'SF-SG',2,18,{reason:4,issueId:old})
  e=release(e)
  assert.equal(order(old).thick,16)
  assert.equal(order(next).thick,18)
  act(next,'dispatch')
  assert.ok(!order(next).dispatched)
  act(old,'isolate',{replacement:next})
  assert.ok(order(old).cancelled)
  act(next,'dispatch');act(next,'fast')
  assert.equal(order(next).recheck,'FIT')
  act(next,'closeDesign')
  assert.ok(!order(next).closedByDesign)
  act(next,'advance');act(next,'closeDesign')
  assert.ok(order(next).closedByDesign)
})
for(const [model,id] of [[0,'SF-SG'],[1,'EX-S-UP07'],[2,'EX-M-BM07']])test('Drawing overlay follows its model and clears on exit '+id,()=>{
  const scene=new T.Scene(),palette=assemblyPalette()
  const machine=model?excavatorBook(model):null
  const b=productBook(machine,defaults,{}),item=b.changes.get(id),row=item.base
  const values=item.saved.slice()
  values[item.stock?2:0]+=1
  const draft=productBook(machine,defaults,{},{id,values,view:'overlay'})
  const view=model?excavatorView(scene,machine,palette):partView(scene,palette)
  const sync=designBook=>{
    const state={p:defaults,designBook,drill:true,scope:2,explode:1,spread:1,selected:row.index,drawing:id,piece:row,occurrence:0}
    if(model)view.sync(state,null,new T.OrthographicCamera())
    else view.sync(state,true)
  }
  sync(draft)
  const mesh=view.root.getObjectByName(id)
  assert.ok(mesh.userData.compareLines.matrix.elements.every(Number.isFinite))
  assert.ok(mesh.userData.compareLines.geometry.attributes.position.count)
  sync(b)
  assert.equal(mesh.userData.compareLines,undefined)
  assert.notEqual(draftKey(model,id),draftKey(model+1,id))
})
