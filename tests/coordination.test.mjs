import test from 'node:test'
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
