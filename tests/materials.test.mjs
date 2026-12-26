import {test} from 'node:test'
import assert from 'node:assert/strict'
import {passport,acknowledge,activeLoad,shipment} from '../src/rig/materials.js'
import {defaults,run} from '../src/rig/simulation.js'
import {assemblies} from '../src/rig/partBook.js'
import {nestDefaults,family} from '../src/rig/blankPlan.js'
const origin={selected:4,p:defaults,drawing:'MM-SP',occurrence:1,unit:50,material:{first:50},option:{order:60},journal:{}}
test('Sheet issue is shared. Picking, fitting and undo respect the physical piece and revision',()=>{
  let s={...origin}
  const advance=()=>s.journal=acknowledge(s.journal,passport(s))
  const other=()=>passport({...s,occurrence:0})
  assert.deepEqual(passport(s).events.slice(0,2).map(a=>a.where),['STOCK','CUT'])
  for(let i=0;i<3;i++)advance()
  assert.equal(other().done,2)
  assert.equal(other().undoable,false)
  assert.equal(other().unpicked,11)
  assert.equal(passport({...s,version:2}).done,0)
  for(let i=0;i<11;i++)advance()
  const b=passport(s)
  assert.equal(b.done,b.events.length)
  assert.equal(b.serial,'RD-050/MM-SP-02')
  assert.equal(b.lot,'MM-050')
  assert.equal(other().done,2)
  assert.ok(Math.abs(b.gross-b.loss-b.remnant-b.board.kg)<1e-6)
  assert.equal(passport({...s,journal:acknowledge(s.journal,b,true)}).done,b.done-1)
})
test('Trace all numbered occurrences. Four sets get distinct rig identities, invalid stock blocks booking',()=>{
  for(const [selected,rows] of assemblies(defaults).entries())for(const row of rows){
    const b=passport({...origin,selected,drawing:row.id,occurrence:row.qty-1})
    assert.ok(b.valid&&b.events.length)
    assert.equal(!!b.board,!!row.outline)
  }
  const cfg=family(passport(origin).row)
  const s={...origin,occurrence:7,layouts:{[cfg]:{...nestDefaults,sets:4}}}
  assert.equal(passport(s).serial,'RD-053/MM-SP-02')
  assert.ok(!passport({...s,layouts:{[cfg]:{...nestDefaults,stock:3}}}).valid)
})
test('Loaded AGV links match the simulated vehicle, leg and job on the shared clock',()=>{
  const sim=run(defaults),e=shipment(sim,0,true),load=activeLoad(sim,(e.start+1)/3600)
  assert.equal(load.id,e.id);assert.equal(load.vehicle,e.unit+1);assert.equal(load.op,e.op)
})
import {lineSchedule} from '../src/rig/productionRoutes.js'
import {evaluateWeek,options} from '../src/rig/horizon.js'
test('Frame branches wait for one another. A base outage limits finished orders and restoring it clears only that constraint',()=>{
  const p={...defaults,frameStop:300},sf=lineSchedule('SF',p)
  assert.equal(sf.sections[3].start,Math.max(...sf.sections.slice(0,3).map(x=>x.end)))
  assert.equal(sf.capacity,5)
  assert.equal(evaluateWeek(p,options).output,35)
  assert.equal(evaluateWeek(p,options).issue,6)
  assert.equal(evaluateWeek(defaults,options).output,49)
  assert.equal(lineSchedule('MM',p).sections.flatMap(s=>s.operations).length,10)
  for(const key of ['UM','LM','XM'])assert.equal(lineSchedule(key,p).sections.flatMap(s=>s.operations).length,9)
})
import {linkPattern,removePattern} from '../src/rig/loadPlan.js'
import {assemblyBook} from '../src/rig/partBook.js'
test('Nesting drives each kit release and shift queues. The week can remain weld-limited',()=>{
  const row=assemblyBook(4,defaults)[0]
  const p=linkPattern(defaults,row,nestDefaults)
  const q=linkPattern(p,row,{...nestDefaults,sets:4})
  const a=run(p),b=run(q)
  assert.equal(b.work.entries.length,1)
  assert.equal(b.work.entries[0].qty,48)
  assert.equal(b.work.entries[0].sheets,3)
  assert.equal(Math.round(b.jobs[3].ops[0].end),6965)
  assert.equal(Math.round(a.jobs[0].ops[0].end),1735)
  assert.ok(b.jobs[0].ops[1].start>a.jobs[0].ops[1].start)
  assert.ok(a.output>b.output)
  assert.equal(evaluateWeek(q,options).output,49)
  const more=linkPattern(q,assemblyBook(3,defaults)[0],nestDefaults)
  assert.equal(run(more).work.entries.length,2)
  assert.ok(evaluateWeek(more,options).output<49)
  assert.equal(run(removePattern(more,family(row))).work.entries.length,1)
  assert.equal(run({...q,feed:1.6}).work.average>b.work.average,true)
  assert.ok(run({...q,hole:220}).work.average!==b.work.average)
  assert.ok(!run(linkPattern(q,row,{...nestDefaults,stock:3})).work.valid)
})
import {decisionStudy} from '../src/rig/decisions.js'
import {signals} from '../src/rig/horizon.js'
import {investigation} from '../src/rig/delivery.js'
test('Each signal uses 70 prior days, seven predictions and a finite backtest; real constraints enter the schedule',()=>{
  for(const a of Object.values(signals)){
    assert.equal(a.past.length,70);assert.equal(a.values.length,7)
    assert.ok(a.values.every(v=>v>0&&Number.isFinite(v)))
    assert.ok(Number.isFinite(a.mae)&&Number.isFinite(a.weekly))
  }
  const a=decisionStudy({...defaults,frameStop:300},options)
  assert.equal(a.base.output,35)
  assert.equal(a.cases.find(v=>v.key==='repair').w.output,49)
  assert.equal(a.best.w.output,60)
  const b=decisionStudy({...defaults,travel:6,fleet:1},options)
  assert.ok(b.cases.find(v=>v.key==='fleet').gain>0)
  assert.ok(b.base.days.every(d=>d.loadPct.length===6&&d.loadPct.every(x=>x>=0&&x<=100)))
  const p=linkPattern(linkPattern(defaults,assemblyBook(4,defaults)[0],nestDefaults),assemblyBook(3,defaults)[0],nestDefaults)
  const c=decisionStudy(p,options)
  assert.ok(c.cases.find(v=>v.key==='cut').gain>0)
})
test('FIFO exception, first at-risk serial, controlled trials and validation use one unchanged order',()=>{
  const p={...defaults,hold:{index:4,unit:37,serial:'RD-037/MM-SP-02'}}
  const w=evaluateWeek(p,options),audit=decisionStudy(p,options,w)
  assert.equal(w.output,36)
  assert.equal(audit.code,'RD-037')
  assert.equal(investigation(w,options,p).welding,false)
  assert.equal(audit.before.missing[0].lot,'MM-037')
  assert.equal(audit.cases.find(t=>t.key==='team').gain,0)
  assert.equal(audit.cases.find(t=>t.key==='release').w.output,49)
  assert.equal(audit.best.key,'release-team')
  assert.equal(audit.best.w.output,60)
  assert.ok(audit.best.after.fitted<=7)
  for(const t of audit.cases)assert.equal(t.w.total,w.total)
  assert.equal(p.hold.unit,37)
})
