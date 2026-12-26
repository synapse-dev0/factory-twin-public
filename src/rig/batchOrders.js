// The drawing dimensions are illustrative layout units. One unit is scaled
// to 6 mm in the virtual cutter. These programs never address real equipment.
import {batchCodes,codes,colours,models,widths,profiles,trial,boardNo} from './engineeringBatch.js'
import {geometry,serial,validate,edge,unit,heightOf,stockOf,kerfMm,recoverable,topUps,supplements} from './plateNesting.js'
import {compileSheet} from './ncPlan.js'
export const batchId='MX-03'
export const orderId=i=>batchId+'-'+batchCodes[i]
export const orderNames=['外侧板|Outer wall','内侧板|Inner wall','上盖板|Upper cover','下盖板|Lower cover']
export const sideId=(i,j)=>codes[i]+'-'+['L','R'][j]
export const frameId=(i,j)=>batchId+'-'+sideId(i,j)
export const sheetId=i=>'NC-'+boardNo(i)
export function kit(i,side){
  const w=widths[i]
  return profiles(i).map((poly,k)=>({
    key:sideId(i,side)+'-'+(k+1),id:frameId(i,side)+'-'+(k+1),model:i,side,k,poly,
    holes:k<2?[[22,23],[w-23,21]].map(([x,y])=>k?[w-x,115-y,6]:[x,y,6]):[]
  }))
}
export const orders=codes.map((code,i)=>({
  id:orderId(i),model:i,code,name:models[i],color:colours[i],kits:[kit(i,0),kit(i,1)]
}))
export const restockOrders=topUps.map(o=>({...o,id:orderId(o.i),model:o.i,code:batchCodes[o.i],color:colours[o.i]}))
export const jobsFor=fill=>[...orders,...supplements(fill).map(o=>restockOrders[o.i-3])]
export const partKey=p=>p.i<3?sideId(p.i,p.side)+'-'+(p.k+1):batchCodes[p.i]+(p.side*4+p.k+1)
const binPart=p=>({
  key:partKey(p),id:batchId+'-'+partKey(p),model:p.i,side:p.side,k:p.k,
  label:restockOrders[p.i-3].parts[p.side],destination:'备件库|Parts store'
})
// The pilot covers the welded section, not the complete purchased travel frame.
// Undo sheet rotation before showing a part in the drawing inspector.
export function pilotDrawing(i,side,k){
  const part=orders[i].kits[side][k],w=widths[i]
  const map=([x,y])=>[(k===1?w-x-5:x-5)*6,(k===1?110-y:y-[5,5,118,149][k])*6]
  const L=(w-10)*6,W=k<2?414:150,thick=16
  const outline=part.poly.map(map),holes=part.holes.map(p=>[...map(p),6*p[2]])
  return {id:part.id,label:orderNames[k],material:'Q355B',dims:[L,W,thick],outline,holes}
}
// A frame can span multiple sheets. Regroup only for sorting after cutting.
export function orderSheets(rows){
  return rows.map((row,n)=>{
    const frames=new Map()
    const items=row.map(p=>{
      const {i,side,k}=p,id=i<3?frameId(i,side):orderId(i),part=i<3?orders[i].kits[side][k]:binPart(p)
      if(!frames.has(id))frames.set(id,{i,side,id,parts:[]})
      frames.get(id).parts.push(part)
      return {...part,...p,...geometry(p)}
    })
    return {n,row,items,kits:[...frames.values()]}
  })
}
export function makeExecution(release,priority){
  const sheets=orderSheets(release.rows)
  const schedule=trial(release.rows,priority,release.firstCheck)
  const queue=schedule.queue.map(step=>step.id)
  const weld=[0,1,2].sort((a,b)=>schedule.weld[a].start-schedule.weld[b].start)
  return {release,priority,sheets,queue,weld,cut:[],frames:[],machines:[]}
}
export function programFor(run,n){
  const {release,sheets}=run
  const layout={w:stockOf(sheets[n].row,release.width)*unit,h:heightOf(sheets[n].row)*unit,thick:16,cfg:{kerf:kerfMm},edge:edge*unit}
  const route=release.coversFirst?[2,3,0,1]:[0,1,2,3]
  const priority=p=>p.i<3?route.indexOf(p.k):4
  const nominal=[...sheets[n].items]
    .sort((a,b)=>priority(a)-priority(b)||serial(a)-serial(b))
    .map(p=>({...p,i:serial(p),line:{order:orderId(p.i),color:colours[p.i]},
      poly:p.poly.map(([a,b])=>[a*unit,b*unit]),
      holes:p.holes.map(([a,b,r])=>[a*unit,b*unit,r*unit])}))
  // A nested disc must be released and collected before cutting its host bore.
  // Pair members are kept consecutive even when the operator changes priority.
  const items=[],added=new Set()
  const add=a=>{if(a&&!added.has(a.i)){items.push(a);added.add(a.i)}}
  for(const a of nominal){
    if(a.host!=null)continue
    for(const child of nominal)if(child.host===a.i)add(child)
    add(a)
    if(a.share!=null)add(nominal.find(b=>b.i===a.share))
  }
  const tail=recoverable(sheets[n].row,release.width)
  function shape(a,hole){
    if(hole)return
    const path={points:[...a.poly,a.poly[0]]}
    if(a.share!=null){
      // Cut along the centre of one kerf. Two U-shaped paths finish the pair.
      const [x,y]=a.poly[0],half=kerfMm/2
      const lo=x-half,hi=a.poly[1][0]+half
      const seam=a.side?y-half:a.poly[2][1]+half
      const far=a.side?a.poly[2][1]+half:y-half
      if(!a.side)path.before=[{open:true,auxiliary:true,shared:true,mate:a.share,points:[[lo,seam],[hi,seam]]}]
      path.open=true
      path.points=[[hi,seam],[hi,far],[lo,far],[lo,seam]]
      if(a.side)path.points.reverse()
    }
    if(a.model===6)path.radius=(a.poly[0][0]-a.poly[a.poly.length/2][0])/2
    if(a.host!=null)path.pickup=true
    if(tail&&a===items.at(-1))path.after=[{open:true,auxiliary:true,releaseTail:true,points:tail.points}]
    return path
  }
  const board={n,items,tail,...compileSheet(items,1650,false,0,shape)}
  return {layout,board,batchRun:true,mx:true}
}
export function nextOperation(run){
  if(!run)return null
  const sheet=run.queue.find(n=>!run.cut.includes(n))
  if(sheet!=null)return {stage:0,index:sheet}
  for(const i of run.weld)for(const side of [0,1]){
    if(!run.frames.includes(frameId(i,side)))return {stage:2,index:i,side}
  }
  const machine=run.weld.find(i=>!run.machines.includes(orderId(i)))
  return machine==null?null:{stage:5,index:machine}
}
export const complete=e=>!!e.release&&e.mxRun?.release.number===e.release.number&&!nextOperation(e.mxRun)
export const locked=e=>!!e.mxRun&&!!nextOperation(e.mxRun)
export function dispatch(e){
  if(!e.release||!e.applied||e.mxRun?.release.number===e.release.number)return e
  if(!validate(e.release.rows,e.release).ok)return e
  return {...e,mxRun:makeExecution(e.release,e.applied.priority)}
}
export function recordOperation(e,job,u){
  const run=e.mxRun,expected=nextOperation(run)
  if(!expected||u!==1||!job||job.revision!==run.release.number||
      expected.stage!==job.stage||expected.index!==job.index||expected.side!==job.side)return e
  const {stage,index,side}=job
  const patch=stage===0?{cut:[...run.cut,index]}:stage===2?
    {frames:[...run.frames,frameId(index,side)]}:{machines:[...run.machines,orderId(index)]}
  let stock=e.mxReturns
  if(stage===0){
    const row=run.sheets[index].row,tail=recoverable(row,run.release.width)
    if(tail){
      const id='RT-'+boardNo(job.revision-1)+'-'+boardNo(index)
      stock=[...(stock||[]),{id,w:tail.w,h:tail.h,revision:job.revision,sheet:sheetId(index),verified:false}]
    }
  }
  return {...e,...(stock?{mxReturns:stock}:{}),mxRun:{...run,...patch}}
}
export function assignedSheets(run,i,side=null){
  return run.sheets.filter(s=>s.items.some(k=>k.i===i&&(side==null||k.side===side))).map(s=>sheetId(s.n))
}

export function receiveRemnant(e,id){
  if(!e.mxReturns?.some(p=>p.id===id&&!p.verified))return e
  return {...e,mxReturns:e.mxReturns.map(p=>p.id===id?{...p,verified:true}:p)}
}
