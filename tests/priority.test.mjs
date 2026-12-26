import {test} from 'node:test'
import assert from 'node:assert/strict'
import {limits,serialRanges} from '../src/rig/priority.js'
import {week,options} from '../src/rig/horizon.js'
import {defaults,run} from '../src/rig/simulation.js'
import {plantActivity} from '../src/rig/floorState.js'
import {recoveryStudy} from '../src/rig/decisions.js'
const baseline=week(defaults)
const study=(l={},p=defaults)=>recoveryStudy(p,options,week(p),{...limits,...l})
test('Targeted transport recovers 60 with 20 same-day bookings and an unchanged due date',()=>{
 const {best,cases}=study(),a=best.w.promise.allocation
 assert.deepEqual(cases.map(x=>x.w.promise.received),[29,43,40,60])
 assert.equal(a.spend,68000)
 assert.equal(serialRanges(a.units),'RD-041 – RD-060')
 assert.deepEqual(a.counts,[0,0,0,0,10,10,0])
 assert.equal(best.w.promise.last,7)
 assert.equal(best.w.promise.rows[39].express,undefined)
 assert.equal(best.w.promise.rows[40].standard.receipt,8)
 assert.deepEqual(week(best.input,best.option).promise,best.w.promise)
 assert.equal(baseline.promise.received,29)
})
test('Availability, departure caps and limited budgets leave specific serials unserved',()=>{
 assert.equal(study({budget:0}).best.gain,0)
 assert.equal(study({slots:5}).best.w.promise.received,50)
 assert.equal(study({available:0}).best.w.promise.received,43)
 assert.equal(study({budget:48000}).best.w.promise.received,50)
 assert.equal(study({budget:48000}).best.w.promise.first,51)
 const hold={unit:42,index:4}
 for(const {w} of study({},{...defaults,skip:true,hold}).cases){
   assert.equal(w.promise.rows[41].receipt,null)
   assert.ok(!w.promise.allocation.units.includes(42))
   assert.ok(w.promise.allocation.spend<=limits.budget)
 }
})
test('Floor activity follows shift time, production preview and the schedule at the gate',()=>{
 const s={forecast:true,p:defaults,day:7,week:baseline,choice:study().best,sim:run(defaults),hours:0}
 const a=plantActivity(s,1)
 assert.deepEqual([a.held,a.ready],[11,6])
 const b=plantActivity({...s,previewFloor:true},1)
 assert.deepEqual([b.held,b.ready],[0,0])
 assert.equal(plantActivity(s,1,true).busy[2],0)
 assert.deepEqual(plantActivity(s,1,true),plantActivity(s,40,true))
 assert.equal(plantActivity({...s,hours:3,p:{...defaults,frameStop:300}},1,true).frameOn,false)
})

test('Customer dates, departures, prices and daily limits reconcile across order sizes',()=>{
  for(const order of [28,60,79,98])for(const budget of [0,27999,48000,100000]){
    const o={...options,order},w=week(defaults,o)
    const study=recoveryStudy(defaults,o,w,{...limits,budget,slots:6})
    for(const c of study.cases.filter(c=>c.w)){
      const b=c.w.promise,a=b.allocation
      assert.ok(c.spend<=budget)
      assert.equal(c.spend,(c.add?limits.teamFee:0)+a.units.length*limits.freight)
      assert.equal(b.shop+b.yard+b.road+b.received,order)
      assert.equal(c.w.days.at(-1).received,b.received)
      for(const d of c.w.days){
        const bookings=b.rows.filter(row=>row.express&&row.ship===d.d)
        assert.equal(d.express,bookings.length)
        assert.ok(d.express<=6)
        assert.equal(d.shipped,b.rows.filter(row=>row.ship&&row.ship<=d.d).length)
        assert.equal(d.received,b.rows.filter(row=>row.receipt&&row.receipt<=d.d).length)
        for(const r of bookings){
          assert.ok(r.standard.receipt>b.due)
          assert.equal(r.finish,r.ship)
          assert.equal(r.receipt,r.ship+1)
        }
      }
    }
  }
})
