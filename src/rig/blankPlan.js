import {assemblyBook,instanceId} from './partBook.js'
export const sheets=[[7400,3640],[6000,2500],[3000,1500],[2000,1000]]
export const nestDefaults={stock:0,sets:1,kerf:3,lock:true,compact:true,nearest:false,solo:false,moves:{},counts:{}}
export const separation=(p,cfg)=>p.gap+cfg.kerf
export const family=row=>row.index+'/'+row.material+'/'+row.dims[2]
export const compatible=(book,part)=>book.filter(r=>r.outline&&family(r)===family(part))
const dist=([x,y],[a,b])=>Math.hypot(x-a,y-b)
const area=poly=>Math.abs(poly.reduce((n,[a,b],i)=>{const [x,y]=poly[(i+1)%poly.length];return n+a*y-b*x},0)/2)
const perimeter=poly=>poly.reduce((n,p,i)=>n+dist(p,poly[(i+1)%poly.length]),0)
export function profileStats(row){
  const net=area(row.outline)-row.holes.reduce((n,[,,r])=>n+Math.PI*r*r,0)
  const cut=perimeter(row.outline)+row.holes.reduce((n,[,,r])=>n+2*Math.PI*r,0)
  return {net,cut,kg:net*row.dims[2]*.00000785}
}
export function place(row,i,x,y,angle=0){
  const [l,b]=row.dims
  const rotate=([u,v])=>angle===90?[b-v,u]:angle===180?[l-u,b-v]:angle===270?[v,l-u]:[u,v]
  const map=a=>{const [u,v]=rotate(a);return [x+u,y+v]}
  return {row,i,id:instanceId(row,i),x,y,angle,w:angle%180?b:l,h:angle%180?l:b,
    poly:row.outline.map(map),holes:row.holes.map(a=>[...map(a),a[2]])}
}
// All current blanks are convex. Project both contours on each edge
// normal. Requiring a full gap on one axis is conservative at corners.
export function clash(a,b,gap){
  if(a.x+a.w+gap<=b.x||b.x+b.w+gap<=a.x||a.y+a.h+gap<=b.y||b.y+b.h+gap<=a.y)return false
  for(const pts of [a.poly,b.poly])for(let j=0;j<pts.length;j++){
    const [u,v]=pts[j],[x,y]=pts[(j+1)%pts.length],d=dist([x,y],[u,v])
    const project=([r,t])=>((r-u)*(y-v)-(t-v)*(x-u))/d
    const A=a.poly.map(project),B=b.poly.map(project)
    if(Math.max(...A)+gap<=Math.min(...B)+1e-6||Math.max(...B)+gap<=Math.min(...A)+1e-6)return false
  }
  return true
}
export function problem(a,items,w,h,edge,gap){
  if(a.x<edge||a.y<edge||a.x+a.w>w-edge||a.y+a.h>h-edge)return '超出板边余量|Inside edge margin'
  if(items.some(b=>a.id!==b.id&&clash(a,b,gap)))return '轮廓相交或间距不足|Overlap or insufficient clearance'
  return ''
}
export function findSpace(row,i,items,w,h,edge,gap,cfg,trace){
  const X=new Set([edge]),Y=new Set([edge])
  for(const b of items){X.add(b.x+b.w+gap);Y.add(b.y+b.h+gap)}
  const choices=cfg.lock?[0]:[0,90]
  let best,score=Infinity
  const attempt=(x,y,angle)=>{
    const val=(cfg.compact?(x+(angle%180?row.dims[1]:row.dims[0]))*10000+y:y*10000+x)
    if(val>=score&&!trace)return
    const a=place(row,i,x,y,angle)
    const issue=problem(a,items,w,h,edge,gap)
    trace?.(a,issue)
    if(!issue&&val<score){best=a;score=val}
  }
  for(const x of X)for(const y of Y)for(const ang of choices)attempt(x,y,ang)
  if(cfg.compact){
    for(const b of items){
      const taper=b.row.dims[0]-b.row.outline[2][0]
      if(taper&&b.angle===0&&b.row.id===row.id){
        attempt(b.x+b.w-taper+Math.ceil(gap*Math.hypot(1,taper/b.h)),b.y,180)
      }
    }
  }
  return best
}
export function layoutBatch(p,row,cfg=nestDefaults){
  const [w,h]=sheets[cfg.stock],gap=separation(p,cfg),edge=p.edge+Math.ceil(cfg.kerf/2)
  const rows=compatible(assemblyBook(row.index,p),row).filter(r=>!cfg.solo||r.id===row.id),pages=[],missing=[]
  const order=cfg.compact?[...rows].sort((a,b)=>b.dims[0]-a.dims[0]):rows
  for(const r of order){
    const qty=cfg.counts[r.id]??r.qty*cfg.sets
    for(let i=0;i<qty;i++){
      let placed=false
      for(let j=0;j<=pages.length;j++){
        const page=pages[j]||[]
        const a=findSpace(r,i,page,w,h,edge,gap,cfg)
        if(!a)continue
        if(!pages[j])pages.push(page)
        page.push(a);placed=true;break
      }
      if(!placed)missing.push(instanceId(r,i))
    }
  }
  const issues=[]
  const boards=pages.map((sheet,n)=>{
    const items=sheet.map(a=>{
      const m=cfg.moves[a.id]
      return m?place(a.row,a.i,m.x,m.y,m.angle):a
    })
    let net=0,kg=0,cut=0,right=0,bottom=0
    for(const a of items){
      const error=problem(a,items,w,h,edge,gap)
      if(error)issues.push({id:a.id,error})
      if(cfg.lock&&a.angle%180)issues.push({id:a.id,error:'轧向冲突|Grain conflict'})
      const spec=profileStats(a.row)
      net+=spec.net;kg+=spec.kg;cut+=spec.cut
      right=Math.max(right,a.x+a.w);bottom=Math.max(bottom,a.y+a.h)
    }
    const strip=Math.max(0,Math.floor(w-right-gap)),tail=Math.max(0,Math.floor(h-bottom-gap))
    const path=program(items,cfg.nearest,p.feed)
    return {n,items,net,kg,cut,strip,tail,path,yield:100*net/(w*h)}
  })
  const total=key=>boards.reduce((v,b)=>v+b[key],0)
  return {rows,boards,w,h,gap,edge,missing,issues,valid:!!boards.length&&!issues.length&&!missing.length,
    qty:boards.reduce((v,b)=>v+b.items.length,0),kg:total('kg'),cut:total('cut'),
    yield:100*total('net')/(w*h*Math.max(1,boards.length))}
}
// Nominal contours, not compensated NC. Each plate keeps its two holes
// before its perimeter, even when the travel order is optimised.
export function program(items,nearest,feed){
  let cursor=[0,0],travel=0,seconds=0
  const left=[...items],steps=[],ordered=[]
  const first=a=>[a.holes[0][0]+a.holes[0][2],a.holes[0][1]]
  while(left.length){
    if(nearest)left.sort((a,b)=>dist(cursor,first(a))-dist(cursor,first(b)))
    const a=left.shift()
    ordered.push(a.id)
    const contours=a.holes.map(([x,y,r])=>({start:[x+r,y],d:'M'+(x+r)+' '+y+'a'+r+' '+r+' 0 1 1 '+(-2*r)+' 0a'+r+' '+r+' 0 1 1 '+2*r+' 0',length:2*Math.PI*r}))
    contours.push({vertices:a.poly,start:a.poly[0],d:'M'+a.poly.join('L')+'Z',length:perimeter(a.poly)})
    for(const [idx,c] of contours.entries()){
      const rapid=dist(cursor,c.start)
      travel+=rapid
      const begin=seconds
      seconds+=rapid/600+2+c.length/(feed*1000/60)
      steps.push({...c,id:a.id,idx,from:cursor,rapid,begin,end:seconds})
      cursor=c.start
    }
  }
  return {steps,travel,seconds,ordered}
}
// Same millimetre contours and holes, already rotated into sheet coordinates.
// CNC playback needs metres about the centre of the cutting bed.
export function toMachine(batch,board,selected){
  const local=(a,[x,y])=>[(x-a.x-a.w/2)/1000,(y-a.y-a.h/2)/1000]
  const parts=board.items.map((a,type)=>({id:a.id,type,x:(a.x+a.w/2-batch.w/2)/1000,z:(a.y+a.h/2-batch.h/2)/1000,angle:0}))
  return {custom:true,parts,slot:parts.findIndex(a=>a.id===selected),length:batch.w,width:batch.h,thickness:board.items[0].row.dims[2],
    outlines:board.items.map(a=>a.poly.map(t=>local(a,t))),
    bores:board.items.map(a=>a.holes.map(t=>[...local(a,t),t[2]/1000]))}
}
