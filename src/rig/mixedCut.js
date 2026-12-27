// Issued examples are separate from unsaved design studies. All lengths in mm.
// Rebuild and check the entire sheet before sending its frozen toolpath to CT-01.
import {blankForNC} from './processPlan.js'
import {excavatorBook} from './excavatorBook.js'
import {drawingTask,studyProject,projectOf,taskKey} from './engineeringProjects.js'
import {place,problem,profileStats,findSpace} from './blankPlan.js'
import {compileSheet,tag,stockOptions} from './ncPlan.js'
import {lotInfo,codeOf,dateOf} from './horizon.js'

export const sheetStock=[
  {id:'PL-16A',stock:3,qty:6},{id:'PL-16B',stock:2,qty:2},
  {id:'RM-16C',stock:6,qty:1,offcut:true},
  {id:'PL-16L',stock:1,qty:2}
]
export const availablePlates=batch=>batch.inventory?.[batch.material+'/'+batch.thick]||sheetStock
export const plateDims=s=>s.dims||stockOptions[s.stock]
export const baseSettings={stock:3,edge:16,gap:9,kerf:3,lock:true,compact:true,order:2,
  moves:{},lead:5,reverse:false,rapid:false,ccw:false,edges:{},first:null,separate:false}
// Use the same model families as MX-03. Shades distinguish orders on a sheet.
export const colors=['#ffb73e','#ffda87','#f38a58','#f9a8b5','#58d7c4','#79acff','#58d7c4','#79acff','#58d7c4','#79acff']
export const requestId=n=>'CT-'+String(n).padStart(3,'0')
// The plant queue can contain several stock specifications. A cutting
// program is always for just one. Slot 4 is the optional rush rig order.
export const shopUnits=[1,2,3,5,6,7,8,9,10]
const rigJobs=[0,2,3,0]
// Supplemental sample drawings are local to the order book, never edits to
// released BOMs. For the 45 mm parts use the actual engineering profiles.
function samplePlate(model,index,code,label,material,dims,qty,outline,holes=[]){
  const id=(model===1?'EX-S-':'EX-M-')+code
  return {id,index,code,label,shape:'sheet',axis:'z',material,dims,qty,outline,holes,
    size:dims.join(' × '),section:'下料示例|Sample plate',process:'板材下料|Plate cutting'}
}
const extraOrders={
  5:[1,'EX-S-001',2,samplePlate(1,3,'BG','动臂筋板|Boom gusset','Q355B',[180,350,16],1,
    [[0,0],[180,0],[180,95],[65,350],[0,350]],[[64,96,24]])],
  6:[2,'EX-M-001',3,samplePlate(2,4,'SG','斗杆筋板|Stick gusset','Q355B',[190,420,16],1,
    [[0,0],[190,0],[190,280],[95,420],[0,420]],[[96,88,32],[84,260,26]])],
  7:[1,'EX-S-002',3,'EX-S-BM07',{replenish:true,qty:1}],
  8:[2,'EX-M-002',4,'EX-M-ST04'],
  9:[1,'EX-S-003',4,samplePlate(1,5,'BW','铲斗耐磨条|Bucket wear strip','NM400',[530,110,16],3,
    [[0,20],[20,0],[510,0],[530,20],[530,90],[510,110],[20,110],[0,90]])],
  10:[2,'EX-M-003',5,samplePlate(2,5,'BP','铲斗耐磨板|Bucket wear plate','NM400',[820,285,16],4,
    [[0,0],[820,0],[820,230],[710,285],[65,285],[0,220]])]
}
function orderSource(eng,unit){
  const demo=extraOrders[unit]
  if(!demo){
    const job=rigJobs[unit-1],ack=eng.inbox?.[taskKey(0,job)]
    return [codeOf(unit),null,ack?.ack?ack:projectOf({},0,job)]
  }
  const [model,order,day,ref,demand]=demo
  const base=typeof ref==='string'?excavatorBook(model).groups.flat().find(p=>p.id===ref):ref
  const file=model===2&&base.id==='EX-M-ST04'?projectOf({},2,0):drawingTask(model,1000+unit,base)
  const ack=Object.values(eng.inbox||{}).find(p=>p.ack&&p.model===model&&
    (p.extraDrawing?p.extraDrawing.id===base.id:p.job===file.job))
  return [order,day,ack||file,demand]
}
export function plantRequest(eng,params,week,units=[1,2,3],seq=1){
  const lines=units.map(unit=>{
    const [order,due,source,demand]=orderSource(eng,unit)
    const r=blankForNC(studyProject(source,params))
    const day=due??(week?lotInfo(week,unit,r.part.index,7).ready:1)
    return {unit,file:source,order,qty:r.part.qty,...demand,...(unit===4?{replenish:true}:{}),row:r.row,part:r.part,version:r.p.version,
      source:r.source,accepted:!!source.ack,due:day,need:day>7?'7+':dateOf(Math.max(1,day)),color:colors[unit-1]}
  })
  return {seq,id:requestId(seq),lines,material:lines[0]?.part.material||'Q355B',thick:lines[0]?.row?.dims[2]||16}
}
// Preserve each group's checkbox choices while browsing other specifications.
// Only the active group can be passed to the solver.
export function chooseStock(id,previous,group,units){
  const saved=previous?.id===id?previous.saved:{}
  const available=group.lines.map(l=>l.unit)
  const selected=units??saved?.[group.key]?.filter(u=>available.includes(u))??available
  return {id,group:group.key,units:selected,saved:{...saved,[group.key]:selected}}
}
// The office owns the request. Checkboxes only select a subset of its original
// lines for this run. Keep each line (including the issued revision) by identity.
export function selectCutOrders(request,choice,locked=false){
  if(!request)return null
  const {lines,id}=request
  const groups=[]
  for(const l of lines){
    const material=l.part.material,thick=l.row?.dims[2],key=material+'/'+thick
    let g=groups.find(g=>g.key===key)
    if(!g){g={key,material,thick,lines:[]};groups.push(g)}
    g.lines.push(l)
  }
  const picked=!locked&&choice?.id===id?lines.filter(l=>choice.units.includes(l.unit)):null
  const group=groups.find(g=>picked?.length?g.lines.includes(picked[0]):g.key===choice?.group)||groups[0]
  const selected=locked?lines:picked??group?.lines??[]
  const first=selected[0],material=first?.part.material,thick=first?.row?.dims[2]
  const incompatible=selected.some(l=>l.source!==0||!l.row?.outline||l.part.material!==material||l.row.dims[2]!==thick)
  const issue=!first?'请至少选择一张工单|Select at least one order':incompatible?
    '请选择材质、板厚相同的自制板件|Select in-house plates of the same material and thickness':null
  const batch=issue?null:selected.length===lines.length?request:
    {...request,lines:selected,material,thick,sourceRequest:request}
  return {groups,group,batch,issue,selected,qty:selected.reduce((n,l)=>n+l.qty,0)}
}

// When one package is being cut, its unselected orders wait for the next batch.
export function continueCut(state){
  if(!state?.closed||!state.remaining?.length)return state
  const lines=state.remaining,seq=state.request.seq+1
  return {request:{seq,id:requestId(seq),lines,material:lines[0].part.material,
    thick:lines[0].row.dims[2],carriedFrom:state.request.id}}
}
const length=([x,y])=>Math.hypot(x,y)
const unit=vec=>vec.map(n=>n/length(vec))
const sub=([x,y],[a,b])=>[x-a,y-b]
const add=([x,y],[a,b],n=1)=>[x+a*n,y+b*n]
const right=([x,y])=>[y,-x]
const dot=([x,y],[a,b])=>x*a+y*b
// Convex profiles can arrive from CAD with either winding. Intersect the
// offset sides at each vertex. The pilot offset goes into the waste disc.
function paths(cfg){
  return (a,hole,idx)=>{
    const k=cfg.kerf/2
    if(hole){
      const [cx,cy,r]=hole,radius=r-k
      const side=cfg.reverse?-1:1
      const arc=Array.from({length:65},(_,i)=>[cx+side*radius*Math.cos(i*Math.PI/32),cy-side*radius*Math.sin(i*Math.PI/32)])
      arc[64]=arc[0]
      const entry=[cx+side*(radius-cfg.lead),cy]
      return {points:[entry,...arc,entry],lead:cfg.lead,radius,offset:-k}
    }
    const p=a.poly,n=p.length,j=(cfg.edges[a.i]||0)%n
    const winding=Math.sign(p.reduce((sum,[x,y],i)=>sum+x*p[(i+1)%n][1]-y*p[(i+1)%n][0],0))
    const normals=p.map((p0,i)=>right(unit(sub(p[(i+1)%n],p0))).map(v=>v*winding))
    const contour=p.map((p0,i)=>{
      const bisect=add(normals[(i+n-1)%n],normals[i])
      return add(p0,bisect,k/dot(bisect,normals[i]))
    })
    const start=add(contour[j],sub(contour[(j+1)%n],contour[j]),.5)
    const entry=add(start,normals[j],cfg.lead)
    const profile=[...contour.slice(j+1),...contour.slice(0,j+1)]
    if(cfg.ccw!==(winding>0))profile.reverse()
    if(cfg.tabs?.[a.i]){
      // Retain a bridge on the entry edge and lift before closing the profile.
      const width=cfg.tabs[a.i]+cfg.kerf
      const end=add(start,unit(sub(profile.at(-1),start)),width)
      return {points:[entry,start,...profile,end],open:true,bridge:cfg.tabs[a.i],lead:cfg.lead,offset:k}
    }
    return {points:[entry,start,...profile,start,entry],lead:cfg.lead,offset:k}
  }
}
function pack(batch,cfg,onCandidate){
  const [w,h]=plateDims(availablePlates(batch).find(p=>p.stock===cfg.stock)||sheetStock[0]),edge=cfg.edge+Math.ceil(cfg.kerf/2),gap=cfg.gap+cfg.kerf
  const rows=batch.lines.flatMap(line=>Array.from({length:line.qty},(_,copy)=>({line,copy})))
  const parts=rows.map(({line,copy},i)=>({i,line,copy,row:line.row}))
  const issues=[]
  for(const {part,source,order,row} of batch.lines){
    if(source!==0||part.material!==batch.material||row.dims[2]!==batch.thick)
      issues.push({page:0,error:order+' · 工艺或材质板厚不匹配|'+order+' · Incompatible route or stock'})
  }
  // Try alternative orders without changing part identities or work orders.
  const permutations=[parts]
  if(cfg.compact&&!cfg.separate){
    for(const axis of [0,1])for(const direction of [1,-1])
      permutations.push([...parts].sort((a,b)=>direction*(a.row.dims[axis]-b.row.dims[axis])))
    permutations.push([...parts].sort((a,b)=>a.copy-b.copy))
  }
  let best,score=Infinity
  for(const trial of permutations){
    const pages=[]
    let missed=0
    for(const {line,copy,row,i} of trial){
      let placed=false
      for(let j=0;j<=pages.length;j++){
        const page=pages[j]||[]
        if(cfg.separate&&page.length&&page[0].line.unit!==line.unit)continue
        const a=findSpace(row,i,page,w,h,edge,gap,cfg)
        if(!a)continue
        page.push({...a,line,copy});pages[j]=page;placed=true;break
      }
      if(!placed)missed++
    }
    const used=pages.reduce((sum,items)=>sum+Math.max(...items.map(a=>a.x+a.w))*Math.max(...items.map(a=>a.y+a.h)),0)
    if(!missed&&pages.length&&onCandidate&&!Object.values(cfg.pins||{}).some(Boolean))onCandidate(pages)
    const cost=missed*100+pages.length+used/(w*h*100)
    if(cost<score){best={pages,missed};score=cost}
  }
  if(best.missed||!parts.length)issues.push({page:0,error:'板幅不足，无法排入全部需求|Not all parts fit the stock'})
  if(!best.pages.length)best.pages.push([])
  return {pages:best.pages,edge,gap,w,h,issues}
}
export function mixedLayout(batch,settings={},onCandidate){
  const cfg={...baseSettings,...settings}
  if(!('stock' in settings)&&batch.lines.some(l=>l.row.dims.slice(0,2).some((d,i)=>d+40>stockOptions[cfg.stock][i])))cfg.stock=2
  const plates=availablePlates(batch)
  if(!('stock' in settings)){
    const fits=p=>p.qty>0&&batch.lines.every(l=>l.row.dims.slice(0,2).every((d,i)=>d+2*(cfg.edge+Math.ceil(cfg.kerf/2))<=plateDims(p)[i]))
    const spare=batch.lines.every(l=>l.repair)&&plates.filter(p=>p.offcut&&fits(p)).sort((a,b)=>Number(!a.dims)-Number(!b.dims))[0]
    cfg.stock=(spare||plates.find(p=>p.stock===cfg.stock&&fits(p))||plates.find(fits))?.stock??cfg.stock
  }
  const rush=batch.lines.findIndex(l=>l.unit===4)
  if(!('first' in settings)&&rush>=0)cfg.first=batch.lines.slice(0,rush).reduce((n,l)=>n+l.qty,0)
  const {pages,edge,gap,w,h,issues}=pack(batch,cfg,onCandidate)
  const plate=plates.find(s=>s.stock===cfg.stock)
  const stock=!plate?{id:'—',qty:0}:plate.dims?plate:{...plate,id:(batch.material==='Q355B'?'':batch.material+'-')+plate.id.replace('16',String(batch.thick))}
  if(!stock||pages.length>stock.qty)issues.push({page:0,error:'可用库存不足，请改用整板或优化排版|Not enough stock. Choose full sheets or re-nest.'})
  if(cfg.rapid&&batch.thick>16)issues.push({page:0,error:'厚板请使用标准进给|Use standard feed for heavy plate',tab:'code'})
  const feed=(cfg.rapid?1800:1200)*(batch.thick>22?.6:1)
  const kitSize=new Map()
  for(const l of batch.lines)kitSize.set(l.file.model,(kitSize.get(l.file.model)||0)+l.qty)
  const boards=pages.map((page,n)=>{
    const items=page.map(a=>{
      const m=cfg.pins?.[a.i]||cfg.moves[a.i]
      if(m?.page!=null&&m.page!==n)issues.push({id:a.i,page:n,error:'锁定件发生跨板移动，请解除锁定|Pinned part would change sheets'})
      return m?{...a,...place(a.row,a.i,m.x,m.y,m.angle)}:a
    })
    for(const a of items){
      const error=a.holes.some(h=>h[2]<=cfg.kerf/2+cfg.lead)?'引线超过孔内空间，请缩短引线|Shorten lead to fit bore':cfg.lock&&a.angle%180?'轧向冲突|Grain conflict':problem(a,items,w,h,edge,gap)
      if(error)issues.push({id:a.i,page:n,error,tab:error.includes('Shorten lead')?'code':'nest'})
    }
    if(cfg.lead>Math.min(cfg.gap,cfg.edge))
      issues.push({page:n,tab:'code',error:'引线超出净间距或边距，请缩短引线|Shorten leads to fit spacing and margins'})
    const right=Math.max(0,...items.map(a=>a.x+a.w)),top=Math.max(0,...items.map(a=>a.y+a.h))
    const strip=Math.max(0,Math.floor(w-right-gap)),tail=Math.max(0,Math.floor(h-top-gap))
    const remnant=strip*h>=tail*w?[strip,h]:[w,tail]
    const invalid=issues.some(i=>i.page===n)
    const sorted=items.slice().sort((a,b)=>{
      if(cfg.priority==='due')return Number(!!b.line.repair)-Number(!!a.line.repair)||a.line.due-b.line.due||a.i-b.i
      if(cfg.priority==='kit')return kitSize.get(a.line.file.model)-kitSize.get(b.line.file.model)||a.line.file.model-b.line.file.model||a.i-b.i
      return a.i-b.i
    })
    const path=compileSheet(invalid?[]:sorted,feed,cfg.reverse,cfg.priority?0:cfg.order,paths(cfg),cfg.first)
    const net=items.reduce((v,a)=>v+profileStats(a.row).net,0)
    const signatures=new Set(path.blocks.map(b=>b.item.id+'/'+b.bore))
    const count=items.reduce((v,a)=>v+a.holes.length+1,0)
    if(!invalid&&(signatures.size!==count||path.blocks.length!==count||path.blocks.some(b=>b.points.some(([x,y])=>!(x>=0&&y>=0&&x<=w&&y<=h)))))
      issues.push({page:n,error:'路径越界、重复或漏切|Path limit, duplicate or missing cut'})
    return {n,...path,invalid,items,remnant,yield:net*100/(w*h)}
  })
  const total=key=>boards.reduce((n,b)=>n+b[key],0)
  const qty=batch.lines.reduce((n,l)=>n+l.qty,0)
  const valid=!issues.length
  return {batch,cfg,w,h,edge,gap,boards,issues,valid,cut:total('cut'),travel:total('travel'),seconds:total('seconds'),
    yield:total('yield')/boards.length,thick:batch.thick,stock,qty,feed,
    individual:pack(batch,{...cfg,separate:true}).pages.length}
}
export function packageCut(state,layout){
  const batch=layout.batch
  if(!layout.valid||!batch?.lines.length||state?.started||state?.closed)return state
  const source=state?.request||batch.sourceRequest||batch
  if(source!==batch&&(state?.layout||source!==batch.sourceRequest||
    batch.id!==source.id||batch.lines.some(l=>!source.lines.includes(l))))return state
  const remaining=state?.layout?state.remaining:source.lines.filter(l=>!batch.lines.includes(l))
  return {request:batch,remaining,layout,rev:(state?.rev||0)+1,booked:[],started:false,closed:false}
}
export function dispatchCut(state){
  return state?.layout?.valid&&!state.started?{...state,started:true}:state
}
export function recordSheet(state,board,u){
  if(!state?.started||u!==1||state.layout.boards[board.n]!==board||state.booked.includes(board.n))return state
  const booked=[...state.booked,board.n]
  return {...state,booked,closed:booked.length===state.layout.boards.length}
}
export function counted(state,unit){
  return state?.booked?.reduce((n,i)=>n+state.layout.boards[i].items.filter(a=>a.line.unit===unit&&!state.rejects?.includes(a.i)).length,0)||0
}
export const packetName=state=>state.request.id+' / R'+tag(state.rev-1)
