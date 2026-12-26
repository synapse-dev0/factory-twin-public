import {test} from 'node:test'
import assert from 'node:assert/strict'
import {defaults} from '../src/rig/simulation.js'
import {signals,week,options} from '../src/rig/horizon.js'
import {signalImpact} from '../src/rig/decisions.js'
import {parallelPlan,parallelAt,lineSchedule} from '../src/rig/productionRoutes.js'
test('Branch clocks join after the final parent, with a reversible outage and scrub',()=>{
  for(const k of ['SF','BX','BL','MM']){
    const live=parallelPlan(k,defaults)
    assert.equal(live.minutes,lineSchedule(k,defaults).minutes)
    const a=parallelAt(live,.61)
    assert.ok(parallelAt(live,1).every(v=>v.status==='done'&&v.progress===1))
    assert.deepEqual(parallelAt(live,.61),a)
    for(let i=0;i<live.sections.length;i++){
      const lane=live.sections[i]
      assert.ok(lane.after.every(n=>live.sections[n].end<=lane.start))
    }
  }
  const fixed=parallelPlan('SF',defaults),delay=parallelPlan('SF',{...defaults,frameStop:300})
  assert.equal(delay.minutes,fixed.minutes+300)
  assert.deepEqual(parallelAt(delay,0).map(v=>v.status),['active','offline','active','blocked'])
  assert.deepEqual(parallelAt(delay,.4).map(v=>v.status),['waiting','offline','waiting','blocked'])
  assert.equal(parallelAt(delay,.96)[3].status,'active')
})
test('Each signal changes only its own inputs, with consistent receipt and finish totals',()=>{
  const base=week(defaults)
  for(const k of Object.keys(signals)){
    const result=signalImpact(defaults,options,k)
    assert.equal(result.cases.at(-1).received,base.promise.received)
    if(!result.used)assert.equal(result.change,undefined)
  }
  assert.deepEqual(signalImpact(defaults,options,'weld').cases.map(c=>[c.output,c.received]),[[60,40],[54,33],[49,29]])
})

import {pixelBudget} from '../src/rig/frames.js'
test('Slow moving work scales the canvas, not the HUD, and recovers after sustained headroom',()=>{
  const b=pixelBudget(),ratio=()=>b.ratio(1,1280,800)
  for(let n=0;n<=26;n++)b.draw('weld',n*100)
  assert.equal(ratio(),.85)
  b.draw(null,8000)
  for(let n=0;n<=82;n++)b.draw('cut',9000+n*34)
  assert.equal(ratio(),.85)
  for(let n=83;n<=230;n++)b.draw('cut',9000+n*34)
  assert.equal(ratio(),1)
})

import {allocateTrips} from '../src/rig/ledger.js'
test('Changing travel time moves the forecast and shift trips together',()=>{
  const orders=[{step:'PREP',unit:1},{step:'PICK',unit:3}]
  const trips=allocateTrips(orders,1,1)
  assert.equal(trips[1].start,420)
  assert.equal(allocateTrips(trips,2,1)[1].start,0)
  assert.equal(week({...defaults,trips,travel:2}).days[0].reserved,1660)
})
