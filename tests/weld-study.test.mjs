import {test} from 'node:test'
import assert from 'node:assert/strict'
import {program,baseline,suggested,atTime,observe,evaluate,transition} from '../src/rig/weldStudy.js'
test('Reassignment preserves both seams and prevents motion during welding',()=>{
  for(const share of [0,15,30,45])for(const overlap of [false,true])for(const reverse of [false,true]){
    const p=program({...baseline,share,overlap,reverse})
    assert.equal(p.total,600-share-(overlap?45:0))
    assert.equal(p.waits[1],150-2*share)
    for(const i of [0,1]){
      const [a,b]=p.paths.filter(x=>x.side===i)
      assert.equal(a.to,b.from)
      assert.equal(Math.abs(b.to-a.from),1.46)
      assert.equal((a.end-a.start)+(b.end-b.start),305)
    }
    for(let t=0;t<=p.total;t+=.25){
      const {active,angle,grip,pallet,signals}=atTime(p,t)
      if(signals[4]){
        assert.equal(grip,1);assert.equal(pallet,0);assert.equal(signals[0],true)
      }
      if(angle>0&&angle<1){
        assert.equal(signals[3],true)
        assert.equal(active[2].key,'index')
        assert.equal(signals[4],false)
      }
      for(const row of p.rows)assert.ok(row.filter(e=>e.start<=t&&e.end>t).length<=1)
    }
  }
})
test('Virtual samples rank valid policies and the shop reports only the completed revision',()=>{
  const ranks=evaluate(observe(program()),baseline)
  assert.equal(ranks.length,8)
  assert.equal(ranks[0].score,510)
  assert.equal(ranks[0].wait,60)
  const request=transition({},'request')
  for(const c of [baseline,{...suggested,interlock:false},{...suggested,clearance:40}])assert.equal(transition(request,'send',c),request)
  const locked=transition(request,'send',ranks[0].cfg)
  assert.equal(transition(locked,'report'),locked)
  assert.equal(transition(locked,'send',baseline),locked)
  const trial=transition(locked,'dispatch')
  assert.equal(transition(trial,'revise'),trial)
  assert.equal(transition(trial,'report',{elapsed:515}),trial)
  const blocked=program({...suggested,interlock:false})
  const stalled=atTime(blocked,blocked.total)
  assert.equal(stalled.angle,0)
  assert.equal(stalled.active[2].key,'wait')
  assert.ok(stalled.locked&&stalled.parked&&!stalled.signals[4])
  const result=transition(trial,'report',{elapsed:516})
  assert.equal(result.report,516)
  assert.equal(transition(result,'report'),result)
  const again=transition(transition(result,'revise'),'send',suggested)
  assert.equal(again.previous,516)
  assert.equal(again.revision,2)
  assert.ok(!again.dispatched)
})
