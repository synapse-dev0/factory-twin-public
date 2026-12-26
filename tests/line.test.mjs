import {test} from 'node:test'
import assert from 'node:assert/strict'
import {recipes} from '../src/process.js'
import {defaults,solve} from '../src/nesting.js'
import {simulate,resources,shift,readLine,carrierAt,origin,destination} from '../src/line.js'
import {lineView} from '../src/lineView.js'
import * as T from 'three'

const run=(changes={},config={},sheet=defaults.compact)=>simulate(sheet,
  recipes.map((p,i)=>i?{...p,...changes[i]}:null),{...resources,...config})
const baseline=run(),fast=run({1:{feed:3.6}}),fleet=run({1:{feed:3.6}},{fleet:2})
test('cutting speed changes both queues, truck release times and output. Extra AGV moves the queue downstream',()=>{
  const result=[baseline,fast,fleet].map(l=>[l.output,l.queues[2].peak,l.queues[3].peak])
  assert.deepEqual(result,[[48,1,2],[52,24,4],[53,0,15]])
  assert.ok(fast.first<baseline.first&&fast.last<baseline.last)
  assert.equal(baseline.limit,1);assert.equal(fast.limit,5)
  assert.ok(baseline.starved>0&&fast.starved===0)
  assert.ok(run({1:{feed:1.6}}).output<baseline.output)
  assert.ok(run({2:{speed:.6}}).output<baseline.output)
})
test('each job waits for both pallets, preserves FIFO and reserves the truck through its empty return',()=>{
  for(const l of [baseline,fast,fleet,run({2:{choice:0,wait:35}},{cnc:6,fleet:3})]){
    for(const job of l.jobs){
      const [plan,cut,,weld,paint,assembly]=job.steps
      const [one,two]=job.pallets
      assert.ok(plan.end<=cut.start&&one.ready>cut.start&&one.ready<cut.end&&two.ready===cut.end)
      for(const p of job.pallets){
        assert.equal(p.id,job.id)
        assert.ok(p.start>=p.ready&&p.done<p.end)
        assert.ok(weld.start>=p.done)
      }
      assert.equal(weld.ready,two.done)
      assert.ok(weld.end<=paint.start&&paint.end<=assembly.start)
      assert.equal(assembly.end,job.release)
    }
    for(const lane of l.lanes){
      const free=[]
      let lastReady=0
      for(const e of lane){
        assert.ok(e.ready>=lastReady&&e.start>=e.ready)
        assert.ok(e.start>=(free[e.machine]||0))
        free[e.machine]=e.end
        lastReady=e.ready
      }
    }
  }
})
test('stage controls change only the affected operations and their successors',()=>{
  const weld=run({3:{speed:5}}),paint=run({4:{dwell:240}}),check=run({5:{offset:5}})
  assert.equal(weld.limit,3);assert.ok(weld.output<baseline.output)
  assert.equal(weld.jobs[0].pallets[1].done,baseline.jobs[0].pallets[1].done)
  assert.equal(paint.first,baseline.first+90)
  assert.equal(check.first,baseline.first+102)
  assert.notEqual(run({},{},defaults.straight).first,baseline.first)
  assert.ok(run({},{prep:600}).output<baseline.output)
  assert.throws(()=>run({},{},solve(25,360).straight),/overflow/)
})
test('snapshots count exact event boundaries, reverse seeking and batch peaks at the same instant',()=>{
  for(const l of [baseline,fast,fleet,run({3:{speed:5}},{cnc:6})]){
    assert.equal(readLine(l,l.first-.001).released,0)
    assert.equal(readLine(l,l.first).released,1)
    assert.equal(readLine(l,l.last).released,resources.orders)
    assert.equal(readLine(l,shift).released,l.output)
    for(const i of [2,3,4,5]){
      const {peak,at}=l.queues[i]
      const snapshot=readLine(l,at)
      assert.equal(snapshot.cells[i].waiting.length,peak)
      assert.ok(l.lanes[i].every(e=>readLine(l,e.ready).cells[i].waiting.length<=peak))
      assert.deepEqual(readLine(l,at),snapshot)
    }
  }
})
test('quarantined trucks never count as released even after line drains',()=>{
  const held=run({5:{offset:5,choice:0}})
  assert.equal(held.output,0);assert.equal(held.last,undefined)
  assert.equal(readLine(held,held.end).held,resources.orders)
  assert.equal(readLine(held,held.end).released,0)
  assert.equal(held.jobs[0].release,null)
})
test('loaded and return positions agree with AGV reservations including a blocked crossing',()=>{
  for(const l of [baseline,run({2:{choice:0,wait:35}})]){
    const p=l.lanes[2][0]
    assert.deepEqual(carrierAt(l,p,p.start),origin)
    assert.deepEqual(carrierAt(l,p,p.done),destination)
    assert.deepEqual(carrierAt(l,p,p.end),origin)
    let last=origin
    for(let t=p.start;t<=p.end;t+=.125){
      const pt=carrierAt(l,p,t)
      assert.ok(Math.hypot(pt[0]-last[0],pt[1]-last[1])<=.125*l.models[2].speed+.00001)
      last=pt
    }
  }
})
test('3D inventory and active carrier overlays follow the same reversible snapshots',()=>{
  const scene=new T.Group(),show=lineView(scene,[[-74,-14],origin,[-5,24.6],destination,[51,-18],[57,25]])
  for(const l of [fast,fleet,baseline]){
    for(const t of [l.queues[2].at,l.queues[3].at,l.end,shift,0]){
      const s=readLine(l,t)
      show(l,s,1)
      const items=scene.children[0].children
      const blocks=items.filter(v=>v.isInstancedMesh)
      for(const i of [2,3,4,5])assert.equal(blocks[i].count,s.cells[i].waiting.length)
      assert.equal(items.filter(o=>o.isGroup&&o.visible).length,s.cells[2].active.length)
    }
  }
  show(null);assert.equal(scene.children[0].visible,false)
})
