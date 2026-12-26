import {test} from 'node:test'
import assert from 'node:assert/strict'
import {programInfo,recordOf,pmChange,schedule,comparePM,batchOf} from '../src/rig/projectPlan.js'

test('Medium upgrade uses the existing drawing and ranks achievable project dates',()=>{
  const e={},info=programInfo(2,e)
  assert.equal(info.file.part.id,info.doc)
  assert.deepEqual([info.base,info.thick],[45,50])
  const r=recordOf(e,2)
  assert.deepEqual(comparePM(2,r).map(p=>[p.finish,p.cost]),[[12,3600],[13,1200],[15,0]])
  for(let i=0;i<3;i++){
    const def=programInfo(i,e)
    assert.equal(def.file.part.id,def.doc)
    for(const p of comparePM(i,r)){
      for(const row of p.rows){
        for(const parent of row.deps)assert.ok(row.start>=p.rows.find(a=>a.id===parent).end)
        assert.ok(row.slack>=0)
      }
    }
  }
  assert.equal(comparePM(0,r)[0].cost,0)
  assert.equal(comparePM(1,r)[0].cost,1200)
})
test('Gantt moves preserve slack, shift dependents, retain user holds in recommendations and isolate projects',()=>{
  let e=pmChange({},2,'lag',{id:4,days:2})
  const plan=()=>schedule(2,recordOf(e,2))
  assert.equal(plan().finish,15)
  e=pmChange(e,2,'lag',{id:1,days:3})
  assert.equal(plan().finish,18)
  assert.equal(comparePM(2,recordOf(e,2))[0].late,3)
  e=pmChange(e,2,'batch',{id:1})
  assert.equal(plan().finish,20)
  assert.equal(batchOf(2,recordOf(e,2)),'EM-T01-B')
  assert.equal(e.programs[0],undefined)
  e=pmChange(e,2,'reset')
  assert.equal(plan().finish,15)
})
test('Pilot gates cannot skip signoffs, dispatch or inspection. Rework invalidates related evidence only.',()=>{
  const inbox={},original={inbox}
  let e=original
  const act=(a,d)=>{e=pmChange(e,2,a,d);return e}
  const state=()=>recordOf(e,2)
  for(const a of ['send','accept','start','close','report'])assert.equal(act(a,{progress:1}),original)
  act('strategy',{id:2})
  const assigned=act('assign',{input:{from:'45 mm',to:'50 mm'}})
  assert.equal(act('strategy',{id:0}),assigned)
  assert.equal(act('lag',{id:1,days:3}),assigned)
  act('check',{id:1})
  assert.equal(state().phase,'assigned')
  act('check')
  assert.equal(state().phase,'review')
  act('return',{id:1})
  assert.deepEqual(state().evidence,[0,4])
  act('check')
  const sent=act('send')
  assert.equal(act('start'),sent)
  act('accept')
  const running=act('start')
  assert.equal(act('report',{progress:.9}),running)
  const failed=act('report',{progress:1,failed:true})
  assert.equal(act('close'),failed)
  act('correct')
  assert.equal(state().revision,3)
  assert.equal(schedule(2,state()).finish,13)
  assert.deepEqual(state().evidence,[0,4])
  for(const a of ['check','send','accept','start'])act(a)
  act('report',{progress:1})
  assert.equal(state().deviation,.4)
  act('close')
  assert.equal(state().phase,'closed')
  assert.equal(e.inbox,inbox)
})
test('Budget ceiling alters ranking and next-lot waiting does not inflate assembly duration',()=>{
  assert.equal(programInfo(2,{}).massChange,60.5)
  let e=pmChange({},2,'strategy',{id:2})
  e=pmChange(e,2,'budget',{cap:1200})
  assert.equal(recordOf(e,2).strategy,1)
  assert.equal(comparePM(2,recordOf(e,2))[0].late,1)
  assert.equal(pmChange(e,2,'strategy',{id:2}),e)
  e=pmChange(e,2,'batch',{id:1})
  const p=schedule(2,recordOf(e,2))
  assert.equal(p.rows[6].start,p.handoff+2)
  assert.equal(p.rows[6].duration,3)
})
