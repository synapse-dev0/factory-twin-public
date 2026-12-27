import {test} from 'node:test'
import assert from 'node:assert/strict'
import {orderSheets,assignedSheets,pilotDrawing} from '../src/rig/batchOrders.js'
import {orders,dispatch,nextOperation,recordOperation,programFor,locked} from '../src/rig/batchOrders.js'
import {publishPlan,applyQueue,changePlan,rowsFor,isSent,handoff} from '../src/rig/engineeringFlow.js'
import {startNesting,sheetYield,validate,layoutKey,stockOf,areaM2,netM2,shortStock,form} from '../src/rig/plateNesting.js'
import {solve} from '../src/rig/engineeringBatch.js'
import {selectCutOrders,plantRequest,shopUnits,mixedLayout} from '../src/rig/mixedCut.js'
import {searchNest,compareNests} from '../src/rig/nestSearch.js'
import {problem} from '../src/rig/blankPlan.js'
import {defaults} from '../src/rig/simulation.js'

test('The design BOM and cut sheets retain the same 24 anonymous part serials and geometry',()=>{
  const parts=orders.flatMap(o=>o.kits.flat())
  assert.equal(new Set(parts.map(p=>p.id)).size,24)
  for(const rows of [solve().base,solve().best]){
    const allocated=orderSheets(rows).flatMap(s=>s.kits.flatMap(k=>k.parts))
    assert.deepEqual(allocated.map(p=>p.id).sort(),parts.map(p=>p.id).sort())
    for(const p of allocated){
      assert.equal(p,orders[p.model].kits[p.side][p.k])
      assert.match(p.id,/^MX-03-[ABC]-[LR]-[1234]$/)
      assert.ok(p.poly.flat().every(Number.isFinite))
    }
  }
})

test('Published revision follows stock, cut sequence and priority all the way to three final serials',()=>{
  for(const width of [560,600])for(const dedicated of [0,1,7])for(const separate of [true,false]){
    const signed=publishPlan({width,approved:4,dedicated,separate,coversFirst:true,firstCheck:true})
    assert.equal(dispatch(signed),signed)
    let e=dispatch(applyQueue(signed,true))
    const {queue,sheets}=e.mxRun
    assert.ok(sheets[queue[0]].kits.some(k=>k.i===2))
    const ids=new Set()
    for(const n of queue){
      const program=programFor(e.mxRun,n)
      const priority=[2,3,0,1]
      const path=program.board.items.map(p=>priority.indexOf(p.k))
      assert.deepEqual(path,[...path].sort((a,b)=>a-b))
      for(const p of sheets[n].items){
        const item=program.board.items.find(i=>i.id===p.id)
        assert.ok(assignedSheets(e.mxRun,p.i,p.side).includes('NC-'+String(n+1).padStart(2,'0')))
        const drawing=pilotDrawing(p.i,p.side,p.k)
        const locate=([x,y,...r])=>[6*p.x+(p.angle?drawing.dims[0]-x:x),6*p.y+(p.angle?drawing.dims[1]-y:y),...r]
        const rounded=points=>points.map(pt=>pt.map(v=>Number(v.toFixed(5))))
        assert.deepEqual(rounded(item.poly),rounded(drawing.outline.map(locate)))
        assert.deepEqual(rounded(item.holes),rounded(drawing.holes.map(locate)))
      }
      for(const item of program.board.items){
        ids.add(item.id)
        assert.ok(item.poly.every(([a,b])=>a>=0&&a<=program.layout.w&&b>=0&&b<=program.layout.h))
      }
    }
    assert.equal(ids.size,24)
    assert.equal(applyQueue(e,false),e)
    assert.equal(recordOperation(e,{stage:5,index:0,revision:1},1),e)
    for(let n=0;n<queue.length+9;n++){
      assert.ok(locked(e))
      const job={...nextOperation(e.mxRun),revision:1}
      assert.equal(recordOperation(e,job,.9),e)
      assert.equal(recordOperation(e,{...job,revision:2},1),e)
      e=recordOperation(e,job,1)
      assert.equal(recordOperation(e,job,1),e)
    }
    assert.equal(nextOperation(e.mxRun),null)
    assert.equal(new Set(e.mxRun.frames).size,6)
    assert.deepEqual([...e.mxRun.machines].sort(),orders.map(o=>o.id))
  }
})

test('Actual order search shows only complete, feasible candidates and does not apply the demonstration',()=>{
  const batch=selectCutOrders(plantRequest({},defaults,null,shopUnits)).batch
  const layout=mixedLayout(batch),before=JSON.stringify(layout)
  const data=searchNest(layout)
  assert.ok(data.trials.length>1&&data.trials.length<90)
  for(const t of data.trials){
    assert.equal(t.pages.flat().length,layout.qty)
    assert.equal(new Set(t.pages.flat().map(a=>a.i)).size,layout.qty)
    assert.ok(Math.abs(t.qty*t.yield-layout.boards.length*layout.yield)<.001)
    for(const sheet of t.pages)for(const a of sheet)assert.ok(!problem(a,sheet,layout.w,layout.h,layout.edge,layout.gap))
  }
  assert.equal(JSON.stringify(layout),before)
  const expected=mixedLayout(batch,data.settings).boards.map(b=>b.items)
  assert.deepEqual(data.history[data.winner].pages,expected)
})

test('The 3D study uses the operator’s stock and locks to their sheet when selected',async()=>{
  const {batchDisplay}=await import('../src/rig/batchDisplay.js')
  const draw=batchDisplay()
  const labels=[]
  const g=new Proxy({fillText:t=>labels.push(t)},{get:(o,k)=>o[k]||(()=>{})})
  const map={image:{getContext:()=>g}}
  for(const width of [600,560]){
    const study=solve(width,0,true)
    const state={study,rows:study.best,motion:true,row:0}
    labels.length=0
    const nestTrial=startNesting(width).next()
    draw(map,{...state,study:nestTrial,nestTrial},0)
    assert.ok(labels.includes('已比较 '+nestTrial.alternatives))
    assert.ok(labels.some(t=>t.includes(nestTrial.rate(nestTrial.rows)+'%')))
    draw(map,state,3)
    labels.length=0
    draw(map,{...state,row:1},3.2)
    assert.ok(labels.includes(width*6+' × 1080'))
    assert.ok(labels.some(t=>t.includes(study.rate(study.best)+'%')))
    labels.length=0
    draw(map,{...state,rows:study.base},4)
    assert.ok(labels.some(t=>t.includes('按订单分排')))
    draw(map,{},5)
  }
})

test('All trial contours and displayed poses maintain the stock margin and 12 mm clearance',()=>{
  // Independent segment-distance check, without the solver's vertical bands.
  const cross=([a,b],[c,d],[x,y])=>(c-a)*(y-b)-(d-b)*(x-a)
  const dist=([x,y],[a,b],[c,d])=>{
    const t=Math.min(1,Math.max(0,((x-a)*(c-a)+(y-b)*(d-b))/((c-a)**2+(d-b)**2)))
    return Math.hypot(x-a-(c-a)*t,y-b-(d-b)*t)
  }
  const inside=([x,y],poly)=>poly.reduce((odd,[a,b],i)=>{
    const [c,d]=poly[(i+1)%poly.length]
    return (b>y)!==(d>y)&&x<a+(y-b)*(c-a)/(d-b)?!odd:odd
  },false)
  const checked=new Set()
  function verify(row,width){
    for(const [i,a] of row.entries()){
      const p=a.poly
      assert.ok(p.every(([x,y])=>x>=5&&x<=width-5&&y>=5&&y<=175))
      for(const b of row.slice(i+1)){
        const q=b.poly
        const pair=[a.i,a.side,a.k,a.angle,b.i,b.side,b.k,b.angle,a.x-b.x,a.y-b.y].join('/')
        if(checked.has(pair))continue
        checked.add(pair)
        assert.ok(!inside(p[0],q)&&!inside(q[0],p))
        for(let j=0;j<p.length;j++)for(let k=0;k<q.length;k++){
          const u=p[j],v=p[(j+1)%p.length],s=q[k],t=q[(k+1)%q.length]
          assert.ok(cross(u,v,s)*cross(u,v,t)>=0||cross(s,t,u)*cross(s,t,v)>=0)
          assert.ok(Math.min(dist(u,s,t),dist(s,u,v))>=2-1e-7,pair)
        }
      }
    }
  }
  for(const width of [560,600]){
    const s=startNesting(width,0,seeded(21),7)
    do{
      const {rows,best}=s.next()
      for(const plan of [rows,best])for(const sh of orderSheets(plan))verify(sh.items,stockOf(sh.row,width))
    }while(!s.read().done)
  }
  for(const width of [560,600])for(let mask=0;mask<8;mask++){
    const {trials}=solve(width,mask,true)
    for(const rows of trials)for(const sh of orderSheets(rows))verify(sh.items,width)
    const session=startNesting(width,mask,seeded(99+mask))
    while(!session.read().done){
      const {rows,best}=session.next()
      assert.ok(validate(rows,{width,dedicated:mask}).ok)
      for(const sh of orderSheets(rows))verify(sh.items,width)
      for(const sh of orderSheets(best))verify(sh.items,width)
    }
  }
})

function seeded(seed){
  return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
}
test('Online search rearranges complete sheets, preserves the record and converges without a playback cursor',()=>{
  function explore(seed){
    const session=startNesting(600,0,seeded(seed))
    const frames=[],turns=new Map(),rates=new Set()
    let last=session.read()
    assert.equal(last.alternatives,1)
    assert.equal(last.rows,last.base)
    while(!last.done){
      assert.equal(session.read().alternatives,last.alternatives)
      const step=session.next()
      assert.ok(step.alternatives>=last.alternatives)
      assert.ok(step.best.length<=last.best.length&&step.best.length<=step.rows.length)
      const rows=step.rows
      assert.equal(rows.flat().length,24)
      assert.ok(Math.abs(rows.reduce((s,row)=>s+Number(sheetYield(row,600)),0)/rows.length-Number(step.rate(rows)))<.11)
      for(const p of rows.flat()){
        const old=last.rows.flat().find(q=>q.i===p.i&&q.k===p.k&&q.side===p.side)
        if(old.angle!==p.angle)turns.set(p.i,(turns.get(p.i)||0)+1)
      }
      frames.push(layoutKey(rows))
      rates.add(step.rate(rows))
      last=step
      assert.ok(frames.length<120)
    }
    assert.ok([...turns.values()].filter(n=>n>2).length>=2)
    assert.ok(new Set(frames).size>10&&rates.size>=2)
    assert.equal(last.rows,last.best)
    assert.equal(last.rate(last.best),'79.1')
    assert.ok(last.best[2].every(p=>p.i===2))
    assert.equal(layoutKey(startNesting(600,0,seeded(seed)).finish().best),layoutKey(last.best))
    return frames
  }
  assert.notDeepEqual(explore(77),explore(43))
})

test('A confirmed live nest survives review, revision and dispatch with its exact plate transforms',()=>{
  const study=startNesting(560,0,seeded(13)).finish()
  const nestRows=study.best
  assert.notEqual(layoutKey(nestRows),layoutKey(solve(560).best))
  let e=changePlan({width:560,approved:2},{nestRows})
  e=publishPlan(handoff(handoff(e,2),3))
  assert.ok(isSent(e))
  assert.deepEqual(e.release.rows,nestRows)
  const back=changePlan(changePlan(e,{width:600},'stock'),{width:560})
  assert.ok(isSent(back))
  assert.deepEqual(rowsFor(back),nestRows)
  const draft=changePlan(e,{nestRows:solve(560).best})
  assert.equal(isSent(draft),false)
  assert.equal(draft.approved,2)
  assert.deepEqual(draft.release.rows,nestRows)
  const run=dispatch(applyQueue(e,true)).mxRun
  for(const sheet of run.sheets){
    assert.deepEqual(sheet.row,nestRows[sheet.n])
    for(const part of programFor(run,sheet.n).board.items){
      const original=sheet.items.find(p=>p.key===part.key)
      assert.equal(part.angle,original.angle)
      assert.deepEqual(part.poly,original.poly.map(pt=>pt.map(v=>v*6)))
    }
  }
})

test('Stable sheet numbering is independent of which policy found the solution first',()=>{
  for(const seed of [2,3,4,5,6,7,8,9]){
    const {best}=startNesting(600,0,seeded(seed)).finish()
    const sheets=orderSheets(best)
    assert.ok(sheets[2].items.every(p=>p.model===2))
    const {board}=programFor({sheets,release:{width:600}},2)
    assert.equal(board.blocks[0].item.key,'C-L-1')
    assert.equal(board.blocks.at(-1).item.key,'C-R-4')
  }
})

test('Additional drawing types, finite offcuts, yield and NC extents agree in every live layout',()=>{
  for(const width of [560,600]){
    const session=startNesting(width,0,seeded(71),7)
    const rates=new Set(),diversity=new Set()
    let previous=0,hasQuarter=false,mixed=false
    do{
      const {rows,best,rate}=session.next()
      assert.ok(validate(rows,{width,fill:7}).ok)
      assert.equal(rows.flat().length,48)
      assert.ok(!validate(rows,{width,fill:6}).ok)
      assert.ok(+rate(best)>=previous)
      previous=+rate(best)
      const cuts=rows.map(row=>stockOf(row,width)).filter(w=>w!==width)
      assert.equal(cuts.length,new Set(cuts).size)
      assert.ok(cuts.every(w=>shortStock.includes(w)))
      const sheets=orderSheets(rows)
      let net=0,stock=0
      const ids=new Set()
      for(const sheet of sheets){
        const {board,layout}=programFor({sheets,release:{width}},sheet.n)
        assert.equal(layout.w,stockOf(sheet.row,width)*6)
        stock+=layout.w*layout.h
        if(sheet.items.some(p=>p.i<3)&&sheet.items.some(p=>p.i>=3))mixed=true
        for(const item of board.items){
          ids.add(item.id)
          if(item.model>=3)diversity.add(form({...item,i:item.model,angle:0}).id)
          if(item.angle%180)hasQuarter=true
          const poly=item.poly
          net+=Math.abs(poly.reduce((sum,[x,y],i)=>{
            const [a,b]=poly[(i+1)%poly.length]
            assert.ok(x>=30&&x<=layout.w-30&&y>=30&&y<=layout.h-30)
            return sum+x*b-y*a
          },0))/2
          for(const [x,y,r] of item.holes){
            assert.ok(x-r>=30&&x+r<=layout.w-30&&y-r>=30&&y+r<=layout.h-30)
            net-=Math.PI*r*r
          }
        }
      }
      assert.equal(ids.size,48)
      assert.equal(rate(rows),(100*net/stock).toFixed(1))
      assert.equal(areaM2(rows,width),stock/1e6)
      rates.add(rate(rows))
    }while(!session.read().done)
    assert.ok(mixed&&hasQuarter)
    assert.equal(diversity.size,6)
    assert.ok(rates.size>=4)
  }
})

test('A mixed 48-piece run can replace the last full plate with a shorter available remnant without changing the order',()=>{
  const width=600,fill=7
  const search=startNesting(width,0,seeded(91),fill)
  const before=search.read()
  while(search.prepare())assert.equal(search.read().alternatives,1)
  assert.equal(layoutKey(search.read().rows),layoutKey(before.base))
  const result=search.finish(),staticPlan=solve(width,0,false,fill)
  for(const rows of [staticPlan.best,result.best]){
    assert.ok(validate(rows,{width,fill}).ok)
    assert.ok(Math.abs(netM2(rows)-netM2(before.base))<1e-9)
    assert.ok(Math.abs(netM2(rows)-13.623836232)<1e-6)
    assert.ok(areaM2(rows,width)<=17.496)
    assert.ok(+result.rate(rows)>=77.9)
    assert.deepEqual(orderSheets(rows).flatMap(s=>s.items.map(p=>p.id)).sort(),
      orderSheets(before.base).flatMap(s=>s.items.map(p=>p.id)).sort())
  }
})

test('MX-03 compares identical stock demand, counts the issued area once and respects process opt-outs',async()=>{
  const {processSummary,toolOrder,commonEdge,inHole,multiStock}=await import('../src/rig/plateNesting.js')
  const rules=commonEdge|inHole|multiStock
  const baseline=solve(600,0,false,7,0), pilot=solve(600,0,false,7,rules)
  const extended=solve(600,0,false,7|toolOrder,rules)
  assert.equal(baseline.rate(baseline.best),'77.9')
  assert.equal(areaM2(baseline.best,600),17.496)
  assert.deepEqual(baseline.best.map(r=>r[0].stock).sort((a,b)=>a-b),[460,500,540,600,600])
  assert.ok(baseline.best.flat().every(p=>!p.stockH&&p.share==null&&p.host==null))
  assert.equal(areaM2(pilot.best,600),16.956)
  assert.ok(Math.abs(netM2(pilot.best)-netM2(baseline.best))<1e-9)
  assert.equal(pilot.rate(pilot.best),'80.3')
  assert.equal(extended.rate(extended.best),'80.9')
  assert.equal(areaM2(extended.best,600),areaM2(pilot.best,600))
  assert.ok(Math.abs(netM2(extended.best)-netM2(pilot.best)-4*Math.PI*(72**2+48**2)/1e6)<1e-9)
  assert.deepEqual(processSummary(extended.best,600),{narrow:3,required:999,offcuts:2,inside:8,pairs:6,savedPath:10440})
  for(const bit of [commonEdge,inHole,multiStock]){
    const opts={width:600,fill:15,rules:rules^bit}
    assert.equal(validate(extended.best,opts).ok,false)
    const fallback=solve(600,0,false,15,opts.rules)
    assert.ok(validate(fallback.best,opts).ok)
    assert.equal(fallback.best.flat().length,56)
    const stats=processSummary(fallback.best,600)
    assert.equal(bit===commonEdge?stats.pairs:bit===inHole?stats.inside:stats.narrow,0)
  }
  const moved=structuredClone(extended.best)
  moved.flat().find(p=>p.host!=null).x+=7
  assert.equal(validate(moved,extended).ok,false)
  const exchanged=structuredClone(extended.best)
  const left=exchanged.flat().find(p=>p.share!=null&&!p.side)
  const right=exchanged.flat().find(p=>p.i===left.i&&p.k===left.k&&p.side)
  const y=left.y;left.y=right.y;right.y=y
  assert.equal(validate(exchanged,extended).ok,false)
})

test('MX-03 shared seams are cut once and nested blanks stop for pickup before any host bore',async()=>{
  const {ncAt,blockTime}=await import('../src/rig/ncPlan.js')
  const options={width:600,rules:7,fill:15}
  const live=startNesting(600,0,seeded(20),15,7)
  let last=Infinity,value
  do{
    value=live.next()
    assert.ok(validate(value.rows,options).ok)
    assert.ok(areaM2(value.best,600)<=last+1e-9)
    last=areaM2(value.best,600)
  }while(!value.done)
  assert.ok(last<=16.956+1e-9)
  for(const coversFirst of [false,true]){
    const sheets=orderSheets(value.best)
    let cuts=0,pickups=0
    for(const sheet of sheets){
      const {board,layout}=programFor({release:{...options,coversFirst},sheets},sheet.n)
      assert.equal(board.items.length,board.blocks.filter(b=>!b.hole&&!b.auxiliary).length)
      for(const b of board.blocks){
        assert.ok(b.points.every(([x,y])=>x>=0&&x<=layout.w&&y>=0&&y<=layout.h))
        if(b.shared){
          cuts++
          assert.equal(b.points.length,2)
          const pair=board.blocks.filter(c=>!c.auxiliary&&[b.item.i,b.mate].includes(c.item.i))
          assert.equal(pair.length,2)
          assert.ok(pair.every(c=>c.index>b.index&&c.open&&c.points.length===4))
          assert.equal(b.points[0][1],b.item.poly[2][1]+1.5)
          assert.equal(b.points[0][1],pair[1].item.poly[0][1]-1.5)
        }
        if(b.pickup){
          pickups++
          const parent=board.blocks.find(c=>c.item.i===b.item.host)
          assert.ok(parent.hole&&parent.begin>=b.end)
          assert.ok(parent.hole[2]-b.radius>=12)
          assert.equal(ncAt(board,blockTime(board,b)).phase,'cut')
          const hold=ncAt(board,(b.cutEnd+b.end)/2/board.seconds)
          assert.equal(hold.phase,'pickup')
          assert.equal(hold.fraction,1)
        }
      }
    }
    assert.equal(cuts,6);assert.equal(pickups,8)
  }
})

test('MX-03 only returns a trimmed remnant on completed cutting, then records one inspection',async()=>{
  const {receiveRemnant}=await import('../src/rig/batchOrders.js')
  let e=dispatch(applyQueue(publishPlan({width:600,fill:15,rules:7,separate:true,approved:4}),true))
  const area=areaM2(e.release.rows,600)
  let count=0
  while(nextOperation(e.mxRun).stage===0){
    const job={...nextOperation(e.mxRun),revision:e.release.number}
    const {board}=programFor(e.mxRun,job.index)
    assert.equal(recordOperation(e,job,.99),e)
    e=recordOperation(e,job,1)
    assert.equal(recordOperation(e,job,1),e)
    if(board.tail){
      assert.equal(board.blocks.at(-1).releaseTail,true)
      const receipt=e.mxReturns.at(-1)
      assert.ok(!receipt.verified&&receipt.w===board.tail.w&&receipt.h===board.tail.h)
      e=receiveRemnant(e,receipt.id)
      assert.equal(receiveRemnant(e,receipt.id),e)
      count++
    }
    assert.equal(e.mxReturns?.length||0,count)
  }
  assert.ok(count>0&&e.mxReturns.every(r=>r.verified))
  assert.equal(areaM2(e.release.rows,600),area)
})

test('MX-03 yield analysis holds the order set fixed and splits out the incremental G job',async()=>{
  const {compareYield,serial}=await import('../src/rig/plateNesting.js')
  const plan=solve(600,0,false,15,7)
  const before=layoutKey(plan.best)
  const [pilot,tools]=compareYield(plan)
  assert.deepEqual([pilot.count,tools.count],[48,56])
  assert.deepEqual(pilot.items.map(s=>s.rate.toFixed(1)),['60.4','76.5','77.9','77.9','77.9','80.3'])
  assert.deepEqual(tools.items.map(s=>s.rate.toFixed(1)),['57.5','74.5','76.5','74.5','78.9','80.9'])
  const conventional=pilot.items.find(s=>s.baseline)
  const deep=pilot.items.find(s=>!s.separate&&!s.baseline&&!s.rules)
  assert.equal(conventional.area,17.82)
  assert.equal((conventional.area-deep.area).toFixed(4),'0.3240')
  assert.equal((deep.area-pilot.target).toFixed(3),'0.466')
  assert.equal(pilot.target.toFixed(3),'17.030')
  assert.equal((pilot.items[1].area-pilot.target).toFixed(3),'0.790')
  for(const g of [pilot,tools]){
    const expected=g.items[0].rows.flat().map(serial).sort()
    for(const a of g.items){
      assert.deepEqual(a.rows.flat().map(serial).sort(),expected)
      assert.ok(Math.abs(netM2(a.rows)-g.net)<1e-9)
      assert.equal(a.area,areaM2(a.rows,plan.width))
    }
  }
  assert.equal(layoutKey(plan.best),before)
  assert.equal(tools.items[tools.current].rows,plan.best)
  for(const rules of [0,4,5,6,7]){
    const [small,expanded]=compareYield(solve(560,1,false,10,rules),1)
    assert.deepEqual([small.count,expanded.count],[32,40])
    assert.equal(expanded.items[expanded.current].rules,rules)
    for(const g of [small,expanded])for(const a of g.items)
      assert.ok(validate(a.rows,{...a,width:560,fill:g.fill,dedicated:1}).ok)
  }
})

test('Order comparisons collapse duplicates and keep the exact selection, including manual moves',()=>{
  const batch=selectCutOrders(plantRequest({},defaults,null,shopUnits)).batch
  for(const compact of [false,true]){
    const original=mixedLayout(batch,{compact})
    const {choices,winner}=compareNests(original)
    assert.equal(choices.length,2)
    assert.equal(choices.filter(c=>c.current).length,1)
    assert.equal(choices.find(c=>c.current).qty,original.boards.length)
    assert.equal(choices.find(c=>c.mode===winner).qty,1)
    for(const choice of choices){
      assert.deepEqual(mixedLayout(batch,choice.settings).boards.map(b=>b.items),choice.pages)
      assert.equal(choice.pages.flat().length,original.qty)
    }
  }
  const one={...batch,lines:[{...batch.lines[0],qty:1}]}
  const {choices}=compareNests(mixedLayout(one))
  assert.equal(choices.length,1)
  const moved=mixedLayout(one,{moves:{0:{x:110,y:120,angle:0}}})
  const result=compareNests(moved)
  assert.ok(moved.valid)
  assert.deepEqual(result.choices.find(c=>c.current).settings.moves,moved.cfg.moves)
})

test('Pilot sample cut uses one true drawing on a virtual sheet for every order and part type',async()=>{
  const {trialCoupon}=await import('../src/rig/nestStudy.js')
  for(let model=0;model<7;model++)for(let variant=0;variant<(model<3?4:2);variant++){
    const row=trialCoupon(model,variant)
    const sheets=orderSheets([row])
    const {board}=programFor({release:{width:600},sheets},0)
    assert.equal(sheets[0].items.length,1)
    assert.ok(!board.tail)
    assert.ok(board.blocks.length>0&&board.seconds>0)
    assert.ok(board.blocks.every(b=>b.item.model===model))
    const part=sheets[0].items[0]
    assert.equal(model<3?part.k:part.side,variant)
    assert.ok(part.poly.every(([x,y])=>x>0&&y>0&&x<row[0].stock&&y<row[0].stockH))
  }
})
