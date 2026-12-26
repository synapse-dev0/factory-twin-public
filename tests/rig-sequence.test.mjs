import {test} from 'node:test'
import assert from 'node:assert/strict'
import {play,cursor,seek,advanceRig,selectedEntry,focusAssembly,retract,joint,goLevel,detailMix,overviewRig,assemblyOrder} from '../src/rig/rigSequence.js'
import {axes,offsetAt,easeAt} from '../src/rig/explosion.js'
import {defaults} from '../src/rig/simulation.js'
const base=()=>({page:1,selected:-1,drill:false,explode:0,spread:0,sequence:0,unit:33,u:.619,p:defaults})
const finish=(s,dir)=>{
  for(let i=0;s.sequence&&i<3600;i++){
    const prev=cursor(s),before=s.spread
    Object.assign(s,advanceRig(s,.01667))
    const diff=cursor(s)-prev
    assert.ok(Math.abs(diff)<.011)
    if(dir)assert.ok(dir*diff>=-1e-8)
    if(dir)assert.ok((s.spread-before)*dir>=0)
  }
  assert.equal(s.sequence,0)
  assert.equal(s.u,.619)
  assert.equal(s.unit,33)
}
test('The whole rig shares one monotone clock without a preselected module',()=>{
  const s=base()
  Object.assign(s,play(s))
  finish(s,1)
  assert.equal(cursor(s),1)
  assert.equal(s.selected,-1)
  assert.equal(s.spread,1)
  Object.assign(s,retract(s,true))
  finish(s,-1)
  assert.equal(cursor(s),joint)
  assert.equal(s.explode,1)
  Object.assign(s,retract(s));finish(s,-1)
  assert.equal(cursor(s),0)
})
test('The inspector never changes global placement, even when picking a different group or copy',()=>{
  const s=base()
  for(const n of [0,.2,.4,.6,.71,.76,.88,1,.9,.4,.2,1]){
    Object.assign(s,seek(s,n))
    const pose=[s.explode,s.spread]
    for(let i=0;i<10;i++){
      Object.assign(s,focusAssembly(s,selectedEntry(s,i,null,i===4?1:0)))
      assert.equal(s.selected,i)
      assert.equal(s.occurrence,i===4?1:0)
      assert.ok(Math.abs(cursor(s)-n)<1e-9)
      assert.deepEqual([s.explode,s.spread],pose)
      assert.equal(s.sequence,0)
    }
    Object.assign(s,overviewRig())
    assert.ok(Math.abs(cursor(s)-n)<1e-9)
  }
  Object.assign(s,retract(s))
  Object.assign(s,advanceRig(s,.65))
  const stopped=cursor(s)
  assert.ok(stopped<1&&stopped>joint)
  Object.assign(s,play(s))
  Object.assign(s,advanceRig(s,.9))
  assert.equal(cursor(s),stopped)
  Object.assign(s,play(s));finish(s,-1)
})
test('Step controls and reduced motion land on the same complete assembly and part positions',()=>{
  for(const reducedMotion of [false,true]){
    const s={...base(),reducedMotion}
    Object.assign(s,goLevel(s,1))
    finish(s,1)
    assert.equal(cursor(s),joint)
    Object.assign(s,goLevel(s,2))
    finish(s,1)
    assert.equal(s.spread,1)
    Object.assign(s,retract(s,true))
    finish(s,-1)
    assert.equal(cursor(s),joint)
    assert.equal(s.sequence,0)
  }
})

test('The ten modules move together and their shells crossfade on the same frame',()=>{
  assert.deepEqual([...assemblyOrder].sort((a,b)=>a-b),Array.from({length:10},(_,i)=>i))
  for(const t of [.12,.35,.6,.88]){
    for(const [i,axis] of axes.entries()){
      assert.deepEqual(offsetAt(i,t,true),axis.slice(0,3).map(x=>x*easeAt(t,.04,.96)))
    }
  }
  const s=base()
  Object.assign(s,play(s))
  Object.assign(s,advanceRig(s,2.5))
  assert.equal(cursor(s),joint)
  assert.equal(detailMix(s.spread),0)
  Object.assign(s,advanceRig(s,1.875))
  assert.ok(Math.abs(s.spread-.5)<1e-9)
  assert.equal(detailMix(s.spread),1)
  Object.assign(s,advanceRig(s,1.875))
  assert.equal(cursor(s),1)
  assert.equal(s.sequence,0)
})

test('Fixed double speed reaches the end in 6.25 seconds and replays at the same speed',()=>{
  for(const fps of [24,30,60]){
    const s=base()
    Object.assign(s,play(s))
    let frames=0
    while(s.sequence&&frames<7*fps){
      Object.assign(s,advanceRig(s,1/fps))
      frames++
      assert.ok(Math.abs(cursor(s)-Math.min(1,frames/(6.25*fps)))<1e-8)
    }
    assert.equal(frames,Math.ceil(6.25*fps))
    assert.equal(cursor(s),1)
    assert.equal(s.sequence,0)
    Object.assign(s,play(s))
    assert.equal(s.sequence,1)
    assert.equal(cursor(s),0)
    Object.assign(s,advanceRig(s,2.5))
    assert.equal(cursor(s),joint)
  }
})
test('Seeking, pausing and reversing preserve slider positions at the fixed rate',()=>{
  for(const pos of [.23,.398,.4,.55,.683,.884,.949,.97]){
    const s={...base(),...seek(base(),pos),sequence:1}
    Object.assign(s,advanceRig(s,.14))
    const next=pos+.14/6.25
    assert.ok(Math.abs(cursor(s)-next)<1e-8)
    Object.assign(s,play(s))
    Object.assign(s,advanceRig(s,1))
    assert.ok(Math.abs(cursor(s)-next)<1e-8)
    Object.assign(s,play(s))
    assert.equal(s.sequence,1)
    Object.assign(s,retract(s))
    Object.assign(s,advanceRig(s,.14/1.8))
    assert.ok(Math.abs(cursor(s)-pos)<1e-8)
  }
})

test('Automatic playback always stays wide until an explicit inspection at rest',()=>{
  const s=base()
  Object.assign(s,seek(s,.73),{sequence:1})
  const select=()=>Object.assign(s,focusAssembly(s,selectedEntry(s,3)))
  select()
  assert.equal(s.unitFocus,false)
  assert.equal(s.sequence,1)
  Object.assign(s,play(s))
  select()
  assert.equal(s.unitFocus,true)
  assert.equal(s.pausedDir,1)
  Object.assign(s,play(s))
  assert.equal(s.unitFocus,false)
  finish(s,1)
  assert.equal(s.unitFocus,false)
  select()
  assert.equal(s.unitFocus,true)
  Object.assign(s,retract(s))
  assert.equal(s.unitFocus,false)
  assert.equal(s.sequence,-1)
})
