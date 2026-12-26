import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {productBook,commitDesign,designSize} from '../src/rig/workbench.js'
import {partView} from '../src/rig/partView.js'
import {excavatorBook} from '../src/rig/excavatorBook.js'
import {excavatorView} from '../src/rig/excavatorView.js'
import {assemblyPalette} from '../src/rig/productFinish.js'
import {defaults} from '../src/rig/simulation.js'

for(const model of [0,1,2])test('Drawing thickness follows preview and commit for model '+model,()=>{
  const machine=model?excavatorBook(model):null
  const scene=new T.Scene(),palette=assemblyPalette(),camera=new T.OrthographicCamera(-6,6,6,-6,.1,300)
  const view=machine?excavatorView(scene,machine,palette):partView(scene,palette)
  const book=productBook(machine,defaults,{})
  for(const {row,thick,p} of book.studies){
    if(!row)continue
    const draft=productBook(machine,defaults,{},{id:row.id,reinforced:true})
    const confirmed=productBook(machine,defaults,commitDesign({},model,p.job,true))
    assert.equal(designSize(row,draft),designSize(row,book))
    assert.equal(designSize(row,draft,true),designSize(row,confirmed))
    const measure=designBook=>{
      const s={p:defaults,designBook,drill:true,scope:2,explode:1,spread:1,selected:row.index,drawing:row.id,piece:row,occurrence:0}
      if(machine)view.sync(s,null,camera)
      else view.sync(s,true)
      const mesh=view.root.getObjectByName(row.id)
      assert.ok(mesh.visible)
      const matrix=new T.Matrix4()
      mesh.getMatrixAt(0,matrix)
      return Math.abs(matrix.determinant())
    }
    const original=measure(book)
    assert.ok(original>0)
    assert.ok(Math.abs(measure(draft)/original-(thick+2)/thick)<1e-5)
    assert.equal(measure(book),original)
    assert.equal(measure(confirmed),measure(draft))
  }
  view.dispose?.()
})

import {commitPart,issueDesign} from '../src/rig/workbench.js'
import {validateSpec} from '../src/rig/partParameters.js'
import {projectOf,studyProject,signProject,needed,jobList} from '../src/rig/engineeringProjects.js'

for(const model of [0,1,2])test('Every drawing has type-aware editable geometry, a reversible trial and an independent release, model '+model,()=>{
  const machine=model?excavatorBook(model):null
  const book=(e={},draft)=>productBook(machine,defaults,e,draft)
  const initial=book()
  assert.equal(initial.changes.size,[122,113,110][model])
  for(const [id,item] of initial.changes){
    const {original,fields,base}=item
    assert.ok(fields.length>=2&&fields.every(f=>f.name?.includes('|')),id)
    assert.equal(validateSpec(base,fields,original),'',id)
    for(const [j,f] of fields.entries()){
      const patch=direction=>original.map((v,i)=>i===j?v+direction:v)
      assert.ok(!validateSpec(base,fields,patch(1))||!validateSpec(base,fields,patch(-1)),id+': '+f.name)
    }
    const values=original.map((v,i)=>i===0?v+1:v)
    const trial=book({},{id,values}).changes.get(id)
    assert.equal(trial.error,'',id)
    assert.deepEqual(trial.saved,original)
    assert.notDeepEqual(trial.preview.dims,base.dims)
    const e=commitPart({},model,trial)
    const confirmed=book(e).changes.get(id)
    assert.equal(confirmed.modified,true,id)
    assert.deepEqual(confirmed.saved,values)
    assert.equal(confirmed.study.part.id,id)
    assert.equal(confirmed.study.part.qty,base.qty)
    assert.equal(confirmed.study.p.checked,0)
    assert.equal(confirmed.study.part.size,trial.preview.size)
    const handed=issueDesign(e,model,e.assignment.job,defaults)
    assert.equal(handed.log[0].to,confirmed.study.source===2?4:1)
    const accepted=needed(projectOf(handed)).slice(1).reduce((old,k)=>signProject(old,k),handed)
    const task=studyProject(projectOf(accepted))
    assert.equal(accepted.inbox[task.key].doc,id)
    const restore=book(accepted,{id,values:original}).changes.get(id)
    const rolled=commitPart(accepted,model,restore)
    assert.equal(projectOf(rolled).checked,0)
    assert.equal(projectOf(rolled).version,2)
    assert.equal(jobList(model,rolled).length,jobList(model,e).length)
    assert.equal(book(rolled).changes.get(id).modified,false)
    assert.equal(rolled.inbox[task.key].size,trial.preview.size)
  }
})
test('Bad input and intersecting bores cannot mutate the project or preview mesh',()=>{
  const machine=excavatorBook(1),state={}
  const items=[...productBook(machine,defaults,state).changes.values()]
  const ring=items.find(c=>c.base.shape==='ring'&&c.fields[0].min<c.fields[2].max)
  for(const values of [['',80,100],[ring.fields[0].min,ring.original[1],ring.fields[2].max],[NaN,10,1]]){
    const id=ring.base.id,book=productBook(machine,defaults,state,{id,values})
    const trial=book.changes.get(id)
    assert.ok(trial.error)
    assert.equal(commitPart(state,1,trial),state)
    assert.equal(book.geometry.size,0)
  }
})
test('A bore, a pin and a hose can be changed together without crossing models',()=>{
  let e={}
  const machine=excavatorBook(1)
  for(const [name,j] of [['动臂侧板',3],['铰接销',0],['液压软管',1]]){
    const {base,original}=Array.from(productBook(machine,defaults,e).changes.values()).find(i=>i.base.label.startsWith(name))
    const values=original.map((n,i)=>i===j?n+1:n)
    const draft=productBook(machine,defaults,e,{id:base.id,values})
    const change=draft.changes.get(base.id)
    e=commitPart(e,1,change)
    if(j===3)assert.equal(change.preview.bores[0][2]*2,values[3])
    if(base.path)assert.notDeepEqual(change.preview.path,base.path)
  }
  assert.equal(productBook(machine,defaults,e).geometry.size,3)
  assert.equal(productBook(excavatorBook(2),defaults,e).geometry.size,0)
  assert.equal(productBook(null,defaults,e).geometry.size,0)
})

test('Gear count, hose routing and bushing revisions replace only the affected mesh and restore its original vertices on cancel',()=>{
  const camera=new T.OrthographicCamera(-6,6,6,-6,.1,300)
  for(const [model,part,field] of [[0,'TR-04',3],[1,'EX-S-HY01',1],[2,'EX-M-PJ02',2]]){
    const machine=model?excavatorBook(model):null,scene=new T.Scene(),palette=assemblyPalette()
    const view=machine?excavatorView(scene,machine,palette):partView(scene,palette)
    const book=productBook(machine,defaults,{}),{original,base}=book.changes.get(part)
    const values=original.map((n,i)=>i===field?n+1:n)
    const draft=productBook(machine,defaults,{},{id:part,values})
    const sync=designBook=>{
      const s={p:defaults,designBook,drill:true,scope:2,explode:1,spread:1,selected:base.index,drawing:part,piece:base,occurrence:0}
      if(machine)view.sync(s,null,camera)
      else view.sync(s,true)
      const mesh=view.root.getObjectByName(part)
      assert.ok(mesh.visible)
      const positions=mesh.geometry.attributes.position.array
      assert.ok(positions.every(Number.isFinite))
      return positions
    }
    const old=sync(book)
    const revised=sync(draft)
    assert.notDeepEqual(revised,old)
    assert.deepEqual(sync(book),old)
    const final=productBook(machine,defaults,commitPart({},model,draft.changes.get(part)))
    assert.deepEqual(sync(final),revised)
    view.dispose?.()
  }
})

test('Supplied assembly checks follow the latest confirmed interface and preserve issued specifications',async()=>{
  const {supplyDrawings,chooseJob,returnProject}=await import('../src/rig/engineeringProjects.js')
  const id='DH-03'
  const change=(e,bore)=>{
    const draft=productBook(null,defaults,e,{id,values:[690,1760,bore]}).changes.get(id)
    assert.ok(draft.changed)
    return commitPart(e,0,draft)
  }
  const bore=e=>supplyDrawings(studyProject(projectOf(e,0,4)),e).find(p=>p.id===id).dims[2]
  const first=change({},451)
  assert.equal(bore(first),451)
  const signed=issueDesign(first,0,4,defaults)
  const revised=change(signed,454)
  assert.equal(bore(revised),451)
  assert.equal(bore(returnProject(chooseJob(revised,0,4),0)),454)
})
