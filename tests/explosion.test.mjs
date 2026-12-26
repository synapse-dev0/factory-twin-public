import {test} from 'node:test'
import assert from 'node:assert/strict'
import {offsetAt,axes,stepReveal,beginRewind,scrubReveal,toggleReveal,detailsOpen,travelTime} from '../src/rig/explosion.js'

test('All ten groups separate on their own tracks and rejoin in exact reverse order',()=>{
  assert.equal(axes.length,10)
  for(const [i,[x,y,z,start,end]] of axes.entries()){
    assert.deepEqual(offsetAt(i,end),[x,y,z])
    assert.equal(Math.hypot(...offsetAt(i,start)),0)
    assert.ok(Math.hypot(x,y,z)>0)
    const midpoint=offsetAt(i,(start+end)/2)
    for(const [j,n] of midpoint.entries())assert.ok(Math.abs(n-axes[i][j]/2)<1e-8)
  }
  assert.ok(axes[0][3]<axes[4][3]&&axes[4][3]<axes[8][3])
  const s={explode:0,selected:-1,drill:false,u:.39}
  const apply=p=>Object.assign(s,p)
  apply(toggleReveal(s))
  apply(stepReveal(s,1))
  assert.equal(s.explode,.4)
  apply(toggleReveal(s))
  apply(stepReveal(s,20))
  assert.equal(s.explode,.4)
  apply(toggleReveal(s))
  apply(stepReveal(s,1.5))
  assert.equal(travelTime,2.5)
  assert.equal(s.explode,1)
  assert.equal(s.sequence,0)
  apply(beginRewind(s))
  apply(stepReveal(s,1.5))
  assert.equal(s.explode,.4)
  apply(scrubReveal(s,1.1))
  assert.equal(s.explode,1)
  assert.equal(s.pausedDir,0)
  assert.equal(s.u,.39)
})
test('Nested inspection closes into its original exploded pose or all the way into the rig',()=>{
  for(const back of [true,false]){
    const s={explode:.78,selected:4,drill:true,dive:0,spread:0,sequence:1,unit:30,u:.11}
    const play=()=>{for(let i=0;s.sequence&&i<800;i++)Object.assign(s,stepReveal(s,1/60))}
    play()
    assert.equal(s.spread,detailsOpen)
    assert.equal(s.dive,1)
    Object.assign(s,beginRewind(s,back))
    play()
    assert.equal(s.drill,false)
    assert.equal(s.selected,-1)
    assert.equal(s.sequence,0)
    assert.equal(s.explode,back?.78:0)
    assert.equal(s.unit,30)
    assert.equal(s.u,.11)
  }
})
test('Reduced motion allows separate, seek and reassemble without autoplay',()=>{
  const s={explode:0,sequence:0,reducedMotion:true}
  for(const [step,expected] of [[toggleReveal,1],[s=>scrubReveal(s,.53),.53],[beginRewind,0]]){
    Object.assign(s,step(s))
    assert.equal(s.explode,expected)
    assert.equal(s.sequence,0)
  }
})
