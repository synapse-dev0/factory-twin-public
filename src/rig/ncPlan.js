// One sheet datum (lower left, mm) is shared by the layout, program and cutter.
// Nominal contours only. The kerf is reserved in the spacing, not compensated
// in machine code. These illustrative blocks cannot be sent to a controller.
import {findSpace,place,problem,profileStats,sheets} from './blankPlan.js'
import {mm} from './processPlan.js'

const dist=([x,y],[a,b])=>Math.hypot(x-a,y-b)
export const ncCode=n=>'N'+String((n+1)*10).padStart(3,'0')
export const tag=n=>String(n+1).padStart(2,'0')
export const stockOptions=[...sheets,[12000,4000],[12000,5400],[1780,1000]]
export function pilotLabel(row){
  const totals=new Map()
  for(const [,,radius] of row.holes){
    const diameter=mm(radius*2)
    totals.set(diameter,(totals.get(diameter)||0)+1)
  }
  return [...totals].map(([size,n])=>'Ø'+size+' mm'+(n>1?' × '+n:'')).join(' · ')
}
export function ncDefaults(r){
  const stock=[3,2,1,0,4,5].find(i=>stockOptions[i][0]>=r.L+40&&stockOptions[i][1]>=r.W+40)??5
  const [w,h]=stockOptions[stock]
  const count=Math.floor((w-25)/(r.L+12))*Math.floor((h-25)/(r.W+12))
  return {stock,qty:Math.max(1,Math.min(8,count)),kerf:3,gap:9,edge:16,compact:false,lock:true,order:0,moves:{}}
}
export function compileSheet(items,feed,reverse,order,shape,first){
  const left=items.slice(),blocks=[]
  if(order===1)left.reverse()
  let prev=[0,0],travel=0,cut=0,seconds=0
  const start=a=>{
    if(shape)return shape(a,reverse?a.holes.at(-1):a.holes[0]).points[0]
    const h=reverse?a.holes.at(-1):a.holes[0]
    return h?[h[0]+h[2],h[1]]:a.poly[0]
  }
  function emit(item,hole,bore,geometry){
    const points=geometry?geometry.points:hole?Array.from({length:65},(_,n)=>[hole[0]+hole[2]*Math.cos(n*Math.PI/32),hole[1]-hole[2]*Math.sin(n*Math.PI/32)]):[...item.poly,item.poly[0]]
    if(!geometry?.open)points[points.length-1]=points[0]
    const lengths=[0]
    for(let j=1;j<points.length;j++)lengths.push(lengths[j-1]+dist(points[j-1],points[j]))
    const length=hole&&!geometry?2*Math.PI*hole[2]:lengths.at(-1)
    const rapid=dist(prev,points[0])
    const begin=seconds,enter=begin+rapid/220,start=enter+1.5
    const cutEnd=start+length*60/feed
    // A simulated stop to lift the torch and remove the blank. No machine I/O.
    seconds=cutEnd+(geometry?.pickup?8:0)
    blocks.push({...geometry,item,index:blocks.length,code:ncCode(blocks.length),hole,bore,points,lengths,from:prev,
      begin,enter,start,cutEnd,end:seconds,length,rapid})
    prev=points.at(-1);travel+=rapid;cut+=length
  }
  while(left.length){
    if(order===2)left.sort((a,b)=>dist(prev,start(a))-dist(prev,start(b)))
    const priority=blocks.length? -1:left.findIndex(a=>a.i===first)
    const a=priority<0?left.shift():left.splice(priority,1)[0]
    const holes=a.holes.map((hole,i)=>({hole,i}))
    if(reverse)holes.reverse()
    for(const {hole,i} of [...holes,{i:-1}]){
      const geometry=shape?.(a,hole,i)
      for(const segment of geometry?.before||[])emit(a,null,-1,segment)
      emit(a,hole,i,geometry)
      for(const segment of geometry?.after||[])emit(a,null,-1,segment)
    }
  }
  return {blocks,travel,cut,seconds,feed}
}
export function ncLayout(r){
  const cfg={...ncDefaults(r),...r.p.nc}
  const {kerf,stock,lock,qty,compact,moves}=cfg
  const [w,h]=stockOptions[stock],edge=cfg.edge+Math.ceil(kerf/2),gap=cfg.gap+kerf
  const pages=[],issues=[]
  const row=r.row
  for(let i=0;i<qty;i++){
    let found=false
    for(let n=0;n<=pages.length;n++){
      const items=pages[n]||[]
      const a=findSpace(row,i,items,w,h,edge,gap,{lock,compact})
      if(!a)continue
      items.push(a);pages[n]=items;found=true;break
    }
    if(!found)break
  }
  if(!pages.length){
    issues.push({page:0,error:'当前板幅放不下该零件，请增大板幅或减小边距。|Part does not fit. Choose larger stock or reduce margins.'})
    pages.push([])
  }
  const netArea=profileStats(row).net
  const boards=pages.map((page,n)=>{
    const items=page.map(a=>{
      const m=moves[a.i]
      return m?place(row,a.i,m.x,m.y,m.angle):a
    })
    for(const a of items){
      const error=lock&&a.angle%180?'轧向冲突|Grain conflict':problem(a,items,w,h,edge,gap)
      if(error)issues.push({page:n,id:a.i,error})
    }
    const right=Math.max(0,...items.map(a=>a.x+a.w))
    const top=Math.max(0,...items.map(a=>a.y+a.h))
    const strip=Math.max(0,Math.floor(w-right-gap)),tail=Math.max(0,Math.floor(h-top-gap))
    const remnant=strip*h>=tail*w?[strip,h]:[w,tail]
    const invalid=issues.some(a=>a.page===n)
    const path=compileSheet(invalid?[]:items,r.feed,r.p.reverse,cfg.order)
    return {items,remnant,invalid,n,yield:netArea*items.length/(w*h)*100,...path}
  })
  const total=key=>boards.reduce((n,b)=>n+b[key],0)
  const batchYield=total('yield')/boards.length
  return {cfg,w,h,edge,gap,boards,issues,valid:!issues.length,seconds:total('seconds'),travel:total('travel'),
    cut:total('cut'),yield:batchYield,thick:r.thick}
}
export function ncAt(board,u){
  if(!board?.blocks.length)return null
  const t=board.seconds*Math.max(0,Math.min(1,u))
  const b=board.blocks.find(b=>b.end>t)||board.blocks.at(-1)
  const phase=t>=board.seconds?'end':t<b.enter?'travel':t<b.start?'pierce':b.pickup&&t>=b.cutEnd?'pickup':'cut'
  const fraction=Math.max(0,Math.min(1,(t-b.start)/((b.cutEnd??b.end)-b.start)))
  const along=fraction*b.lengths.at(-1)
  let i=1
  while(i<b.points.length-1&&along>b.lengths[i])i++
  const move=phase==='travel',from=move?b.from:b.points[i-1],to=move?b.points[0]:b.points[i]
  const p=move?(t-b.begin)/(b.enter-b.begin):(along-b.lengths[i-1])/(b.lengths[i]-b.lengths[i-1]||1)
  const [x,y]=to.map((v,k)=>from[k]+(v-from[k])*p)
  return {block:b,phase,t,x,y,fraction,vertex:i,done:b.index+Number(phase==='end')}
}
export const blockTime=(board,b,portion=.35)=>(b.start+((b.cutEnd??b.end)-b.start)*portion)/board.seconds
export const ncPhase={pickup:'停弧取件|Arc off · pickup',travel:'空移|Traverse',pierce:'穿孔|Piercing',cut:'切割|Cutting',end:'本板完成|Sheet complete'}
export function ncPoint(pt){return 'X'+mm(pt[0])+'  Y'+mm(pt[1])}
export function ncName(b,tr){
  if(b.shared)return tr('共边切割|Common edge')
  if(b.releaseTail)return tr('余料分离|Offcut cut')
  if(b.item.host!=null)return tr('孔内圆坯|Nested disc')
  if(b.item.share!=null)return tr('其余三边|Other edges')
  return b.hole?tr('预孔|Pilot')+' '+(b.bore+1)+' · Ø'+mm(b.hole[2]*2):tr('外轮廓|Profile')
}
