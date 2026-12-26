import assert from 'node:assert/strict'
import {test} from 'node:test'
import {ledger,useStrip} from '../src/rig/ledger.js'
import {passport,acknowledge} from '../src/rig/materials.js'
import {week,lotInfo,options} from '../src/rig/horizon.js'
import {defaults} from '../src/rig/simulation.js'
import {decisionStudy} from '../src/rig/decisions.js'
const trial=()=>({selected:4,drawing:'MM-SP',occurrence:1,unit:37,material:{first:37},p:defaults,option:options,journal:{}})
function report(s,n=1){
  for(let k=0;k<Math.abs(n);k++)s.journal=acknowledge(s.journal,passport(s),n<0)
  return ledger(s.journal)
}
test('Reported stock balances survive undo without counting the same plate twice',()=>{
  const s=trial(),a=report(s,2)
  assert.equal(a.sheets,1)
  assert.ok(a.strip>0)
  assert.ok(Math.abs(a.raw-a.net-a.waste-a.strip)<.001)
  s.journal=useStrip(s.journal,passport(s))
  assert.equal(ledger(s.journal).issued,a.strip)
  assert.equal(passport(s).undoable,false)
  s.journal=useStrip(s.journal,passport(s))
  report(s,-1)
  assert.equal(ledger(s.journal).strip,0)
  report(s,2);s.occurrence=0
  assert.equal(report(s).unpicked,a.unpicked-2)
  assert.equal(ledger(s.journal).sheets,1)
  assert.equal(ledger(s.journal,2).sheets,0)
})
test('Dispatch and line receipts update the exact order, including non-FIFO assembly and reversal',()=>{
  const s=trial(),scheduled=()=>week({...defaults,tickets:ledger(s.journal).pending})
  const jobs=report(s,4).pending
  assert.equal(jobs[0].serial,'RD-037/MM-SP-02')
  assert.equal(scheduled().output,36)
  const w=week({...defaults,skip:true,tickets:jobs})
  assert.equal(w.firstRisk,37)
  assert.equal(w.output,48)
  assert.equal(lotInfo(w,37,4,7).ready,8)
  assert.ok(lotInfo(w,38,4,7).finish<8)
  assert.equal(decisionStudy({...defaults,skip:true,tickets:jobs},options).code,'RD-037')
  assert.equal(report(s).line,1)
  assert.equal(scheduled().output,49)
  report(s,-1)
  assert.equal(scheduled().output,36)
  s.occurrence=0
  report(s,2)
  assert.deepEqual(ledger(s.journal).pending.map(j=>j.vehicle),[1,2])
  const q=ledger(s.journal,1).pending
  assert.equal(q.length,2)
  assert.equal(ledger(s.journal,1,1).pending[1].queued,true)
  assert.equal(ledger(s.journal,1,1).pending[1].start,q[0].end+160)
})
test('Weld loss and added rework cannot increase output',()=>{
  const p={...defaults,repairs:90,rework:15}
  assert.ok(week(p).output<week(defaults).output)
  assert.equal(decisionStudy(p,options).cases.find(x=>x.key==='recover').w.output,week(defaults).output)
})
import {ticketPoint} from '../src/rig/ledger.js'
test('The displayed vehicle follows the logged transfer and stops at the correct buffer',()=>{
  for(const step of ['PREP','PICK']){
    const j={start:42,end:350,unit:12,step}
    const a=ticketPoint(j,0),b=ticketPoint(j,350)
    assert.equal(a.id,12)
    assert.deepEqual([b.x,b.z],step==='PICK'?[51,19]:[13,-13])
    assert.deepEqual(ticketPoint(j,999),b)
    for(let n=43;n<=350;n++){
      const u=ticketPoint(j,n-1),v=ticketPoint(j,n)
      assert.ok(Math.hypot(u.x-v.x,u.z-v.z)<1)
    }
  }
})
test('Optional rolling loss scenario deducts daily failures and weighted rework with reversible effects',()=>{
  const trial=decisionStudy({...defaults,lossModel:true},options)
  assert.ok(trial.base.output<week(defaults).output)
  assert.ok(trial.base.days.every(d=>d.downtime>=0&&d.rework>0))
  assert.equal(trial.cases.find(c=>c.key==='recover').w.output,49)
})
test('A pending pallet still opens its original plate after an uncommitted engineering change',()=>{
  const s=trial()
  const ticket=report(s,4).pending[0]
  s.p={...defaults,length:5200}
  assert.equal(passport(s).done,0)
  s.material.snapshot=ticket.snapshot
  assert.equal(passport(s).done,4)
  assert.equal(report(s).pending.length,0)
})
