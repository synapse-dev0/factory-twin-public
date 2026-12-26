import {test} from 'node:test'
import assert from 'node:assert/strict'
import {ncLayout,ncDefaults,blockTime,ncAt} from '../src/rig/ncPlan.js'
import {processInbox,teamStudy,submitTeam} from '../src/rig/departmentTasks.js'
import {projectOf,signProject,done} from '../src/rig/engineeringProjects.js'
import {defaults} from '../src/rig/simulation.js'
import {problem} from '../src/rig/blankPlan.js'

test('All NC jobs use the process card, sheet datum and a continuous clock on every board',()=>{
  const {records}=processInbox({},defaults,2)
  assert.equal(records.size,8)
  for(const r of records.values())for(const order of [0,1,2]){
    const cfg={...ncDefaults(r),qty:9,compact:order===2,order}
    const l=ncLayout({...r,p:{...r.p,nc:cfg}})
    assert.ok(l.valid)
    assert.equal(l.boards.flatMap(b=>b.items).length,9)
    assert.ok(Math.abs(l.yield-l.boards.reduce((n,b)=>n+b.yield,0)/l.boards.length)<1e-8)
    for(const b of l.boards){
      assert.ok(Math.abs(b.yield/l.yield-b.items.length*l.boards.length/9)<1e-8)
      assert.equal(b.blocks.length,b.items.length*(r.row.holes.length+1))
      for(const a of b.items)assert.equal(problem(a,b.items,l.w,l.h,l.edge,l.gap),'')
      for(const [i,s] of b.blocks.entries()){
        assert.equal(s.begin,i?b.blocks[i-1].end:0)
        assert.deepEqual(s.points[0],s.points.at(-1))
        assert.equal(ncAt(b,blockTime(b,s)).block,s)
        assert.equal(ncAt(b,(s.enter+.1)/b.seconds).phase,'pierce')
        if(s.rapid>0)assert.equal(ncAt(b,(s.begin+s.enter)/2/b.seconds).phase,'travel')
        if(s.hole){
          assert.equal(s.hole[2],r.row.holes[s.bore][2])
          assert.deepEqual(s.points[0],[s.hole[0]+s.hole[2],s.hole[1]])
          assert.ok(b.blocks.slice(i+1).some(q=>q.item===s.item&&!q.hole))
        }
      }
      for(let j=0;j<=100;j++){
        const {x,y}=ncAt(b,j/100)
        assert.ok(Number.isFinite(x+y)&&x>=0&&y>=0&&x<=l.w&&y<=l.h)
      }
      assert.equal(ncAt(b,1).done,b.blocks.length)
    }
  }
})
test('Sheet moves, kerf, prioritization and rotation regenerate NC before report submission',()=>{
  const e=signProject(signProject({},0),1)
  const review={model:0,job:0},r=teamStudy(e,defaults,2,review)
  const layout=ncLayout(r),cfg=layout.cfg
  const trial=values=>({...review,draft:{nc:{...cfg,...values},reverse:true}})
  const invalid=trial({moves:{0:{x:0,y:0,angle:0}}})
  assert.equal(submitTeam(e,invalid,2,defaults),e)
  const valid=trial({order:1,kerf:4,qty:2,moves:{1:{x:680,y:40,angle:180}}})
  const plan=ncLayout(teamStudy(e,defaults,2,valid))
  const head=plan.boards[0].blocks[0]
  assert.equal(head.bore,1)
  assert.deepEqual(head.hole,[680+r.L-370,40+r.W-220,31])
  const signed=submitTeam(e,valid,2,defaults),p=projectOf(signed)
  assert.ok(done(p,2))
  assert.equal(p.ncReport.blocks,6)
  assert.equal(p.ncReport.seconds,plan.seconds)
  assert.equal(p.nc.moves[1].angle,180)
  assert.ok(!done(projectOf(e),2))
})

test('Mixed demand covers every issued order exactly once and supports safe revision, dispatch and per-sheet receipts',async()=>{
  const {mixedLayout,plantRequest,packageCut,dispatchCut,counted,recordSheet,packetName}=await import('../src/rig/mixedCut.js')
  const request=plantRequest({},defaults,null)
  const layout=mixedLayout(request)
  assert.equal(layout.individual,3)
  assert.equal(layout.boards.length,1)
  assert.equal(layout.yield.toFixed(1),'64.3')
  assert.equal(layout.boards[0].items.length,6)
  assert.equal(new Set(layout.boards[0].items.map(a=>a.line.order)).size,3)
  assert.equal(mixedLayout(request,{stock:6}).valid,false)
  assert.ok(mixedLayout(plantRequest({},defaults,null,[1,2]),{stock:6}).valid)
  assert.ok(!mixedLayout(request,{gap:3,lead:5}).valid)
  assert.ok(!mixedLayout(request,{moves:{0:{x:-1,y:0,angle:180}}}).valid)
  const wrong=plantRequest({},defaults,null);wrong.lines[0].source=1
  assert.ok(!mixedLayout(wrong).valid)
  const urgent=plantRequest({},defaults,null,[1,2,3,4],2)
  const trial=mixedLayout(urgent)
  assert.equal(trial.boards[0].blocks[0].item.line.unit,4)
  const first=packageCut(null,trial)
  assert.equal(packetName(first),'CT-002 / R01')
  const next=mixedLayout(urgent,{edges:{6:2},lead:8,ccw:true})
  assert.notDeepEqual(next.boards[0].blocks[2].points,trial.boards[0].blocks[2].points)
  assert.equal(next.boards[0].blocks[0].radius,29.5)
  const job=dispatchCut(packageCut(first,next))
  assert.equal(packetName(job),'CT-002 / R02')
  assert.equal(packageCut(job,trial),job)
  assert.equal(recordSheet(job,trial.boards[0],1),job)
  assert.equal(recordSheet(job,next.boards[0],.8),job)
  const half=recordSheet(job,next.boards[0],1)
  assert.equal(recordSheet(half,next.boards[0],1),half)
  assert.equal(half.closed,false)
  const complete=recordSheet(half,next.boards[1],1)
  for(const line of urgent.lines)assert.equal(counted(complete,line.unit),line.qty)
  assert.equal(complete.closed,true)
})

test('Nesting a subset cannot silently issue unrelated orders, drop deferred work or bypass stock checks',async()=>{
  const {mixedLayout,plantRequest,selectCutOrders,packageCut,dispatchCut,recordSheet,continueCut}=await import('../src/rig/mixedCut.js')
  const request=plantRequest({},defaults,null)
  const choice=units=>selectCutOrders(request,{id:request.id,units})
  assert.equal(choice([]).batch,null)
  assert.equal(choice([1,3]).qty,4)
  assert.equal(choice([2]).batch.lines[0],request.lines[1])
  const full=choice([1,2,3]).batch
  assert.equal(full,request)
  const partial=mixedLayout(choice([1,3]).batch)
  const other={request:plantRequest({},defaults,null)}
  assert.equal(packageCut(other,partial),other)
  const sent=packageCut({request},partial)
  assert.equal(sent.remaining[0],request.lines[1])
  assert.equal(continueCut(sent),sent)
  const revised=packageCut(sent,mixedLayout(sent.request,{gap:14}))
  assert.deepEqual(revised.remaining,sent.remaining)
  const cut=dispatchCut(revised)
  const done=cut.layout.boards.reduce((c,b)=>recordSheet(c,b,1),cut)
  const next=continueCut(done)
  assert.equal(next.request.id,'CT-002')
  assert.deepEqual(next.request.lines,[request.lines[1]])
  request.lines[1].part={...request.lines[1].part,material:'Q235B'}
  assert.equal(choice([1,2]).batch,null)
  assert.equal(choice([2]).batch.material,'Q235B')
  request.lines[1].source=1
  assert.equal(choice([2]).batch,null)
})

test('Production orders mix across products, isolate grades and thicknesses, and retain each drawing through reporting',async()=>{
  const {plantRequest,shopUnits,selectCutOrders,mixedLayout,packageCut,dispatchCut,recordSheet,continueCut,counted}=await import('../src/rig/mixedCut.js')
  const {recordBatch,linkedJournal,sheetId}=await import('../src/rig/factoryOrders.js')
  const request=plantRequest({},defaults,null,shopUnits)
  assert.equal(new Set(request.lines.map(l=>l.order)).size,9)
  assert.deepEqual(selectCutOrders(request).groups.map(g=>[g.key,g.lines.length]),[['Q355B/16',5],['Q355B/45',2],['NM400/16',2]])
  for(const units of [[1,7],[1,9],[8,10]])assert.equal(selectCutOrders(request,{id:request.id,units}).batch,null)
  let e={cutting:{request}},sheets=0
  for(const [key,qty] of [['Q355B/16',8],['Q355B/45',3],['NM400/16',7]]){
    const {batch,group}=selectCutOrders(e.cutting.request)
    assert.equal(group.key,key)
    const layout=mixedLayout(batch)
    assert.ok(layout.valid)
    assert.equal(layout.qty,qty)
    assert.equal(layout.boards.length,1)
    assert.equal(new Set(layout.boards[0].items.map(a=>a.line.file.model)).size,key==='Q355B/16'?3:2)
    if(key==='Q355B/45'){
      assert.equal(batch.lines[0].part.qty,2)
      assert.equal(batch.lines[0].qty,1)
      assert.ok(batch.lines[0].replenish)
    }
    for(const b of layout.boards){
      assert.ok(b.items.every(a=>a.line.part.material===batch.material&&a.row.dims[2]===batch.thick))
      // The first outer lead must start in waste even for clockwise CAD profiles.
      for(const block of b.blocks.filter(b=>!b.hole)){
        const [x,y]=block.points[0],poly=block.item.poly
        const sides=poly.map(([u,v],i)=>{
          const [p,q]=poly[(i+1)%poly.length]
          return Math.sign((p-u)*(y-v)-(q-v)*(x-u))
        })
        assert.ok(sides.includes(1)&&sides.includes(-1))
      }
    }
    const dispatched=dispatchCut(packageCut(e.cutting,layout))
    const cutting=layout.boards.reduce((s,b)=>recordSheet(s,b,1),dispatched)
    e=recordBatch({...e,cutting},e.cutting,defaults)
    for(const l of batch.lines){
      const order=e.factory.orders[sheetId(cutting,l)]
      assert.equal(order.i,l.file.model)
      assert.equal(order.doc,l.part.id)
      assert.equal(order.version,l.version)
      assert.equal(order.qty,counted(cutting,l.unit))
      assert.equal(order.due,l.due)
      if(order.i)assert.equal(order.unit,null)
    }
    sheets+=layout.boards.length
    e={...e,cutting:continueCut(cutting)}
  }
  assert.equal(e.cutting.remaining.length,0)
  assert.equal(Object.keys(e.factory.orders).length,9)
  assert.equal(Object.values(linkedJournal(e.factory.orders,1)).filter(s=>s.step==='STOCK').length,sheets)
})

test('Trial records separate the nominal drawing, process draft and released NC, and reject stale feedback',async()=>{
  const {requestTrial,outdated,returnTrial,trialStudy}=await import('../src/rig/trialRequests.js')
  const {chooseJob,studyProject,changeProject}=await import('../src/rig/engineeringProjects.js')
  const e=chooseJob({},0,0)
  const r=studyProject(projectOf(e),defaults)
  const a=requestTrial(e,r,0,defaults)
  assert.equal(requestTrial(a,r,0,defaults),a)
  const draft=teamStudy(a,defaults,1,{model:0,job:0,draft:{allowance:2}})
  const b=requestTrial(a,draft,1,defaults)
  const [process,design]=b.trials
  assert.equal(trialStudy(process).row.holes[0][2],30)
  assert.equal(trialStudy(design).row.holes[0][2],32)
  assert.equal(returnTrial(b,process.id,{nc:{stock:3,moves:{0:{x:-4,y:16,angle:0}}}},defaults),b)
  const reported=returnTrial(b,process.id,{nc:{qty:7,compact:true}},defaults)
  assert.equal(reported.trials[0].report.qty,7)
  assert.equal(reported.trials[1].report,undefined)
  assert.equal(reported.projects,e.projects)
  assert.equal(returnTrial(reported,process.id,{},defaults),reported)
  const revised=changeProject(reported,{reinforced:true})
  assert.equal(outdated(design,revised,defaults),true)
  assert.equal(returnTrial(revised,design.id,{},defaults),revised)
  assert.equal(trialStudy(reported.trials[0],{nc:{qty:3}}).p.nc.qty,7)
})

test('Auto nesting motion ends at exactly the recommended solver coordinates for all eight drawings and each order group',async()=>{
  const {searchNest,nestMoment}=await import('../src/rig/nestSearch.js')
  const {plantRequest,shopUnits,mixedLayout,selectCutOrders}=await import('../src/rig/mixedCut.js')
  const req=plantRequest({},defaults,null,shopUnits)
  const check=(layout,r)=>{
    const before=JSON.stringify(layout.cfg)
    const data=searchNest(layout,r)
    assert.equal(JSON.stringify(layout.cfg),before)
    const final=layout.batch?mixedLayout(layout.batch,data.settings):ncLayout({...r,p:{...r.p,nc:data.settings}})
    assert.ok(final.valid)
    assert.equal(data.count,final.boards.flatMap(b=>b.items).length)
    assert.equal(nestMoment(data,1).count,data.count)
    assert.ok(final.boards.length<=layout.boards.length)
    assert.equal(data.settings.lock,layout.cfg.lock)
    for(const [i,f] of data.frames.entries()){
      const p=nestMoment(data,(i+.91)/data.frames.length)
      assert.ok(Number.isFinite(p.x+p.y+p.angle))
      assert.equal(!!problem(f.pose,f.fixed,layout.w,layout.h,layout.edge,layout.gap),!!f.error)
      if(!f.settled)continue
      const item=final.boards[f.board].items.find(a=>a.i===f.part.i)
      assert.deepEqual(item.poly,f.pose.poly)
      assert.deepEqual(item.holes,f.pose.holes)
    }
  }
  for(const r of processInbox({},defaults,2).records.values())check(ncLayout(r),r)
  for(const g of selectCutOrders(req).groups){
    const {batch}=selectCutOrders(req,{id:req.id,units:g.lines.map(l=>l.unit)})
    check(mixedLayout(batch))
    check(mixedLayout(batch,{compact:false}))
  }
})
