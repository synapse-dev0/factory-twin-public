import {test} from 'node:test'
import assert from 'node:assert/strict'
import {defaults,run,deliveries} from '../src/rig/simulation.js'
import {week,options} from '../src/rig/horizon.js'
import {receiptStudy} from '../src/rig/decisions.js'
import {ledger} from '../src/rig/ledger.js'
test('Customer deadline tracks 60 serials through finish, dispatch and receipt',()=>{
  const b=week(defaults),r=b.promise
  assert.deepEqual([b.output,r.shipped,r.received,r.first,b.firstRisk],[49,43,29,30,50])
  const trial=receiptStudy(defaults,options,b)
  assert.equal(trial.options.find(c=>c.key==='team').w.promise.gap,20)
  assert.equal(trial.best.key,'team-direct')
  assert.equal(trial.best.w.promise.received,60)
  assert.equal(trial.best.w.promise.last,7)
  assert.equal(r.rows[49].receipt,null)
  for(const {w} of trial.options)for(const d of w.days){
    assert.ok(d.received<=d.shipped&&d.shipped<=d.assembled)
    assert.equal(w.promise.shop+w.promise.road+w.promise.yard,w.promise.gap)
  }
})
test('Skipped orders cannot inherit another serial’s receipt, even in express mode',()=>{
  const hold={index:4,unit:2}
  for(const transit of [1,2,7]){
    const p={...defaults,skip:true,transit,hold}
    assert.equal(week(p).promise.rows[1].receipt,null)
    assert.equal(run(p).output,11)
    assert.equal(run({...p,skip:false}).output,1)
    if(transit===7)assert.equal(week(p).promise.received,0)
  }
})
test('Logged trips reserve the shared fleet across the floor, shift and week',()=>{
  const log=ledger({'R01:x':{id:'plate',unit:3,piece:'part',index:4,step:'PREP'}})
  const p={...defaults,trips:log.trips,tickets:log.pending}
  const sim=run(p)
  assert.equal(deliveries(sim,120)[0].ticket.piece,'part')
  assert.ok(sim.lines[6].filter(e=>e.unit===0&&!e.ticket).every(e=>e.start>=420))
  assert.equal(week(p).days[0].reserved,420)
  assert.equal(week(p).promise.rows[2].receipt,null)
  assert.equal(sim.output,2)
})
