import test from 'node:test'
import {jobFor,launchJob,reportJob,projectedReceipts,releaseJob} from '../src/rig/shopExecution.js'
import assert from 'node:assert/strict'
import {defaults} from '../src/rig/simulation.js'
import {options,evaluateWeek} from '../src/rig/horizon.js'
import {conference,reportExecution,comparison,seriesLabels,counts} from '../src/rig/coordination.js'
import {dispatchAisles,makeWalkway} from '../src/rig/officeActivity.js'

function plant(p=defaults,option=options){
  const week=evaluateWeek(p,option)
  return {p,option,week,appliedWeek:week}
}
test('Conferences use unit identity and rolling production rather than a fixed uplift',()=>{
  const s=plant(),m=conference(s,0)
  assert.deepEqual(counts(m.before),[49,49,29])
  assert.deepEqual(counts(m.disrupted),[35,35,20])
  assert.deepEqual(m.choices.map(c=>counts(c.week)),[[35,35,20],[49,49,29],[60,60,40]])
  const plan=m.choices[m.best]
  const issued=plant({...s.p,...plan.patch},plan.option)
  const fail=reportExecution(issued,m,300)
  assert.equal(fail.passed,false)
  assert.deepEqual(comparison({...issued,meeting:fail}).map(counts),[[60,60,40],[35,35,20]])
  assert.equal(reportExecution(issued,m,0).passed,true)
  assert.equal(s.week.promise.received,29)
  assert.equal(s.p.frameStop,0)
  assert.equal(s.option.extra,0)
})
test('Existing constraints, resource caps and revised batch size carry into the meeting',()=>{
  const s=plant({...defaults,teams:4,frameStop:300,hold:{unit:19,index:4}}, {...options,order:48})
  const m=conference(s,0)
  assert.equal(m.choices.length,1)
  assert.equal(m.existing,true)
  assert.equal(m.choices[0].week.teams,4)
  assert.equal(m.choices[0].week.output,18)
  assert.equal(m.choices[0].week.total,48)
  assert.equal(m.impacted.length,0)
  assert.match(seriesLabels({...s,meeting:m})[0],/Unaffected/)
  for(const id of [1,2]){
    const start=plant(),event=conference(start,id)
    const choice=event.choices[event.best],issued=plant({...start.p,...choice.patch},choice.option)
    assert.ok(counts(event.disrupted)[1]<counts(start.week)[1])
    assert.equal(reportExecution(issued,event,event.value).passed,false)
    assert.equal(reportExecution(issued,event,0).resolved,true)
  }
})
test('The two delegates converge on opposite ends, pause there and leave without teleporting',()=>{
  for(const route of dispatchAisles){
    for(const summoned of [0,4.4,11.7,19.3]){
      const walk=makeWalkway(route)
      const [x,z]=route.points.at(-1)
      let prev
      for(let n=0;n<650;n++){
        const sec=n/30,now=walk(sec+summoned,sec>=1&&sec<15)
        if(prev)assert.ok(Math.hypot(now.x-prev.x,now.z-prev.z)<.08,route.id)
        if(sec>=11&&sec<15){
          assert.ok(Math.hypot(now.x-x,now.z-z)<.0001)
          assert.equal(now.amount,0)
          assert.ok(Math.cos(now.yaw-route.meetingYaw)>.999)
        }
        prev={...now}
      }
      assert.ok(Math.hypot(prev.x-x,prev.z-z)>1)
    }
  }
})


test('Shop reporting rejects stale, duplicate, out-of-sequence and draft actions',()=>{
  const base={...plant(),unit:1,day:1,version:1,floorOrders:{}}
  assert.equal(launchJob({...base,changed:true}),null)
  assert.equal(launchJob({...base,unit:61}),null)
  const linked={unit:1,cursor:0,route:[{stage:0}]}
  assert.equal(launchJob({...base,engineering:{factory:{orders:{other:linked}}}}),null)
  const s={...base,...launchJob(base),stage:0,u:.8}
  const task=s.floorTask
  assert.equal(reportJob(s,task),null)
  assert.equal(reportJob({...s,stage:1,u:1},task),null)
  assert.equal(reportJob({...s,version:2,u:1},task),null)
  const blocked=reportJob(s,task,true)
  assert.equal(launchJob({...s,floorOrders:blocked}),null)
  const resumed={...s,floorOrders:releaseJob(blocked,1)}
  const repeat={...resumed,...launchJob(resumed),u:1}
  assert.equal(reportJob(repeat,task),null)
  const posted=reportJob(repeat,repeat.floorTask)
  assert.ok(posted[1].reports[0].rechecked)
  assert.equal(reportJob({...repeat,floorOrders:posted},repeat.floorTask),null)
  assert.equal(jobFor({...repeat,floorOrders:posted}).index,1)
})
test('Later shop reports shift only that serial and preserve the original receipt target',()=>{
  const base={...plant(),unit:1,day:7,version:1,floorOrders:{}}
  const s={...base,...launchJob(base),stage:0,u:1}
  const orders=reportJob(s,s.floorTask)
  const after=projectedReceipts(s.week,orders,s.p)
  assert.equal(after.received,28)
  assert.equal(s.week.promise.received,29)
  assert.equal(after.first,1)
  assert.deepEqual(after.rows.slice(1),s.week.promise.rows.slice(1))
})
test('A drive shortage offers supply actions only and final fit waits for all kits',()=>{
  const s=plant(),m=conference(s,1)
  assert.ok(m.choices.every(c=>c.week.teams===s.week.teams&&!c.extra))
  assert.equal(m.choices[m.best].value,0)
  const partial={...s,version:1,day:7,unit:25,floorOrders:{25:{reports:Array(5).fill({day:4})}}}
  assert.ok(launchJob(partial))
  assert.equal(launchJob({...partial,meeting:{observed:m.disrupted}}),null)
})
