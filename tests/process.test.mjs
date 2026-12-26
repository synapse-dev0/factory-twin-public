import {test} from 'node:test'
import assert from 'node:assert/strict'
import {evaluate,recipes,vehicleAt,weldAt,phaseAt,fractionAt,previewPhase,fields} from '../src/process.js'
import {defaults,pathLengths} from '../src/nesting.js'
const calc=(i,params={},part=defaults.compact.parts[4])=>evaluate(i,{...recipes[i],...params},part)

test('both strategies have consistent timing with reversible playback for each slider endpoint',()=>{
  for(let i=1;i<6;i++)for(const choice of [0,1])for(const [key,,,min,max] of fields[i])for(const value of [min,max]){
    const m=calc(i,{choice,[key]:value})
    assert.ok(m.total>0&&Number.isFinite(m.total))
    assert.ok(m.variants.every(v=>v.i===i))
    for(const u of [0,.105,.126,.27,.39,.72,.845,.93,1,previewPhase(m)]){
      assert.ok(Math.abs(phaseAt(m,fractionAt(m,u))-u)<1e-8)
    }
  }
})
test('cut time follows actual selected profiles, feed and rapid travel',()=>{
  for(const p of defaults.compact.parts){
    const m=calc(1,{},p)
    assert.equal(m.total,Math.min(...m.variants.map(v=>v.total)))
    assert.ok(Math.abs(m.total-(m.rapid/.6+pathLengths[p.type]*60/m.feed+28))<1e-8)
    const fast=calc(1,{feed:3.6},p)
    assert.ok(fast.total<m.total&&fast.ratio<m.ratio)
  }
})
test('AGV reroutes for a busy crossing, brakes at the stop and reaches the dock',()=>{
  const busy=calc(2),free=calc(2,{wait:0})
  assert.equal(busy.k,1);assert.equal(free.k,0)
  const [direct,bypass]=busy.variants
  assert.equal(direct.length,9.5);assert.equal(bypass.length,16.3)
  const stop=direct.legs.find(l=>l.action==='wait')
  for(const t of [stop.start+1,stop.end-1]){
    const pose=vehicleAt(direct,t/direct.travel)
    assert.equal(pose.x,-2.8);assert.equal(pose.speed,0)
  }
  assert.ok(vehicleAt(bypass,.5).z>4.5)
  for(const route of [free,direct,bypass]){
    for(let i=0;i<=100;i++){
      const v=vehicleAt(route,i/100)
      assert.ok(v.speed<=route.speed+.00001&&v.speed>=-.00001)
    }
    assert.equal(vehicleAt(route,1).x,4.75)
    assert.equal(vehicleAt(route,1).z,1.21)
  }
})
test('skip welding is conditional on dwell; all sectors completed in both strategies',()=>{
  const m=calc(3),short=calc(3,{pause:0})
  assert.ok(m.peak<m.variants[0].peak&&short.peak>m.peak)
  for(const p of m.variants){
    assert.deepEqual(weldAt(p,1).completed,[1,1,1,1])
    for(const j of p.jobs){
      const state=weldAt(p,(j.start+j.end)/2/p.arcTime)
      assert.equal(state.job.n,j.n)
      assert.ok(Math.abs(state.pos-j.n-.5)<1e-6)
    }
  }
  assert.ok(calc(3,{speed:12}).total<m.total)
  assert.ok(calc(3,{current:328}).energy>m.energy)
})
test('spray, dwell, point checks and rework influence separate output measures',()=>{
  const p=calc(4),q=calc(4,{choice:1})
  assert.equal(q.ratio,2*p.ratio)
  assert.equal(calc(4,{flow:50,choice:1}).ratio,p.ratio)
  assert.ok(q.total>p.total)
  assert.equal(calc(4,{dwell:60}).total,p.total-90)
  assert.equal(calc(5,{offset:4,choice:0}).hold,true)
  assert.equal(calc(5,{offset:4}).correction,102)
  assert.equal(calc(5,{offset:4}).total,calc(5).total+102)
})
