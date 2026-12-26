import {sheetSearch} from './sheetSearch.js'
import {contourBands} from './contourBands.js'
// Mixed sheet study. All dimensions use six millimetres per unit.
export const stockHeight=180,edge=5,gap=2,unit=6
export const widths=[396,204,300]
export function profiles(i){
  const w=widths[i]
  const wall=[[5,5],[w-18,5],[w-5,18],[w-5,36],[.68*w,36],[.32*w,74],[17,74],[5,62]]
  const flange=[[5,118],[w-5,118],[w-5,143],[5,143]]
  return [wall,wall.map(([x,y])=>[w-x,115-y]),flange,flange.map(([x,y])=>[x,y+31])]
}
const shapes=widths.flatMap((width,i)=>{
  const w=width-10
  const wall=profiles(i)[0].map(([x,y])=>[x-5,y-5])
  const bores=[[17,18,6],[w-18,16,6]]
  const cover=[[0,0],[w,0],[w,25],[0,25]]
  return [wall,wall.map(([x,y])=>[w-x,69-y]),cover].map((poly,j)=>({
    id:3*i+j,w,h:j===2?25:69,poly,holes:j===2?[]:j?bores.map(([x,y,r])=>[w-x,69-y,r]):bores
  }))
})
// Released 16 mm replenishment blanks. Each drawing has four serialized copies.
// Drawing units and cut-program transforms are identical to the frame plates.
export const topUps=[
  {i:3,name:'旋挖 · 桅杆备件|Rig · mast spares',parts:['销轴耳板|Pin lug','三角筋板|Gusset']},
  {i:4,name:'小挖 · 动臂备件|Mini · boom spares',parts:['过渡连接板|Transition plate','铰接连板|Pivot link']},
  {i:5,name:'中挖 · 底架备件|Medium · base spares',parts:['支座底板|Foot plate','回转法兰|Flange']},
  {i:6,name:'工装 · 圆坯补库|Tooling · round stock',parts:['压盘坯 Ø144|Pad Ø144','挡块坯 Ø96|Stop Ø96']}
]
export const supplements=mask=>topUps.filter(o=>mask&(1<<(o.i-3)))
export const partCount=mask=>24+8*supplements(mask).length
export const shortStock=[200,260,320,370,410,460,500,540]
export const stockOf=(row,width)=>row[0]?.stock??width
export const stockLength=(rows,width)=>rows.reduce((total,row)=>total+stockOf(row,width),0)

const arc=(cx,cy,r,start,end,n)=>Array.from({length:n+1},(_,i)=>{
  const a=start+(end-start)*i/n
  return [cx+Math.round(Math.cos(a)*r*100)/100,cy+Math.round(Math.sin(a)*r*100)/100]
})
const half=Math.PI/2
const blanks=[
  {w:98,h:68,poly:[[0,0],...arc(64,34,34,-half,half,12),[0,68]],holes:[[64,34,13]],turn:true},
  {w:112,h:70,poly:[[0,0],[112,0],[112,9],[10,70],[0,70]],holes:[],turn:true},
  {w:142,h:56,poly:[[0,10],[10,0],[103,0],[142,31],[142,48],[134,56],[48,56],[0,34]],holes:[[17,18,5],[119,37,5]]},
  {w:128,h:48,poly:[...arc(104,24,24,-half,half,10),...arc(24,24,24,half,3*half,10)],holes:[[24,24,9],[104,24,9]],turn:true,halfTurn:true},
  {w:94,h:56,poly:[[0,8],[8,0],[86,0],[94,8],[94,48],[86,56],[8,56],[0,48]],holes:[[13,12,4],[81,12,4],[81,44,4],[13,44,4]],turn:true,halfTurn:true},
  {w:78,h:78,poly:arc(39,39,39,0,4*half,24).slice(0,-1),holes:[[39,39,18],...arc(39,39,29,0,4*half,6).slice(0,-1).map(([x,y])=>[x,y,3])],symmetric:true}
]
// Optional MX-03 process policies. Dimensions are layout units unless tagged mm.
export const multiStock=1, commonEdge=2, inHole=4, toolOrder=8, kerfMm=3
export const heightOf=row=>row[0]?.stockH??stockHeight
export const sheetSize=(row,width)=>Math.round(stockOf(row,width)*unit)+' × '+Math.round(heightOf(row)*unit)
export const isOffcut=(row,width)=>stockOf(row,width)<width
export function extraStock(width){
  return [
    {w:width,h:1000/unit,qty:3,id:'S'},
    {w:500,h:1000/unit,qty:1,id:'R30'},
    {w:400,h:1000/unit,qty:1,id:'R24'},
    {w:150,h:80,qty:1,id:'R09'}
  ].filter(b=>b.w<=width)
}
const issuedArea=(rows,width)=>rows.reduce((sum,row)=>sum+stockOf(row,width)*heightOf(row),0)
export const roundBlanks=[24,16].map((w,j)=>({
  id:70+j,w,h:w,poly:arc(w/2,w/2,w/2,0,4*half,64).slice(0,-1),holes:[],radius:w/2
}))
const discs=Array.from({length:8},(_,n)=>({i:6,side:n>>2,k:n%4,angle:0}))
export const pairMate=(a,b)=>a.share===serial(b)&&b.share===serial(a)&&a.i<3&&a.i===b.i&&a.k>=2&&a.k===b.k&&a.side!==b.side&&
  a.x===b.x&&(a.side?a.y-b.y:b.y-a.y)===form(a).h+kerfMm/unit
const fitsBore=(p,q)=>p.i===6&&p.host===serial(q)&&((q.i===3&&q.side===0)||(q.i===5&&q.side===1))&&
  geometry(q).holes.some(([x,y,r])=>Math.hypot(p.x+form(p).radius-x,p.y+form(p).radius-y)+form(p).radius+gap<=r)
export const placementOk=(a,b)=>pairMate(a,b)||fitsBore(a,b)||fitsBore(b,a)||!overlaps(a,b)
// Refit only approved identical rectangular covers, keeping both nominal
// lengths, a single compensated kerf, ordinary clearance to all other parts.
function pairCovers(row,width){
  const plates=row.filter(p=>p.i<3&&p.k>=2)
  if(!plates.length||plates.length%2||row.some(p=>p.i>=3))return row
  const out=row.filter(p=>p.k<2)
  const y=Math.max(edge,...out.map(p=>p.y+form(p).h+gap))
  let x=edge
  for(const a of plates.filter(p=>!p.side)){
    const b=plates.find(p=>p.i===a.i&&p.k===a.k&&p.side===1)
    if(!b||x+form(a).w+edge>width)return row
    const lower=y+form(a).h+kerfMm/unit
    if(lower+form(b).h+edge>stockHeight)return row
    out.push({...a,x,y,share:serial(b)},{...b,x,y:lower,share:serial(a)})
    x+=form(a).w+gap
  }
  return out.length===row.length?out:row
}
function insertDiscs(rows,width,dedicated,separate,rules){
  const hosts=[]
  if(!separate&&(rules&inHole))for(const row of rows)for(const p of row){
    if(p.i===3&&p.side===0||p.i===5&&p.side===1){
      const [x,y,r]=geometry(p).holes[0]
      hosts.push({x,y,r,parent:serial(p),row})
    }
  }
  hosts.sort((a,b)=>a.r-b.r||a.parent-b.parent)
  const rest=[]
  for(const p of discs){
    const d=form(p).radius
    const n=hosts.findIndex(h=>h.r>=d+gap)
    if(n>=0){
      const {row,x,y,parent}=hosts.splice(n,1)[0]
      row.push({...p,x:x-d,y:y-d,host:parent})
    }else rest.push(p)
  }
  // Missing parent orders never cancel demand. Try normal contour placement
  // within the issued stock, then a dedicated offcut for the remainder.
  const loose=[]
  for(const p of rest){
    let placed=false
    if(!separate)for(const row of rows){
      if(row.some(q=>dedicated&(1<<q.i)))continue
      const choice=choose(p,row,stockOf(row,width),0)
      if(choice&&Number.isInteger(choice.y)&&row.every(q=>!overlaps(q,choice))){
        row.push(choice);placed=true;break
      }
    }
    if(!placed)loose.push(p)
  }
  if(loose.length){
    const available=rules&multiStock?150:width
    const shelf=pack(loose,available,0,1)
    rows.push(...shelf)
  }
}
function processStock(raw,width,fill,rules,dedicated,separate=false){
  const rows=raw.map(row=>rules&commonEdge?pairCovers(row,width).slice():row.slice())
  if(fill&toolOrder)insertDiscs(rows,width,dedicated,separate,rules)
  const spans=rows.map(spanOf)
  const heights=rows.map(row=>Math.max(...row.map(p=>p.y+form(p).h))+edge)
  const options=[]
  if(fill)for(const w of shortStock)if(w<width)options.push({w,h:stockHeight,qty:1})
  if(rules&multiStock)options.push(...extraStock(width))
  options.push({w:width,h:stockHeight,qty:Infinity})
  options.sort((a,b)=>a.w*a.h-b.w*b.h)
  // Give the most constrained rows first choice of single-use plates.
  const demand=spans.map((w,n)=>({n,w,h:heights[n],choices:options.filter(o=>o.w>=w&&o.h>=heights[n])}))
  demand.sort((a,b)=>a.choices.length-b.choices.length||b.w*b.h-a.w*a.h)
  for(const {n,choices} of demand){
    const item=choices.find(v=>v.qty>0)
    if(!item)return null
    item.qty--
    rows[n]=rows[n].map(p=>({...p,stock:item.w,stockH:item.h}))
  }
  return rows
}
const requiredWidth=row=>Math.ceil((Math.max(...row.map(p=>p.y+form(p).h))+edge)*unit)
export function processSummary(rows,width){
  const all=rows.flat()
  const shared=all.filter(p=>p.share!=null&&!p.side)
  const narrow=rows.filter(r=>heightOf(r)*unit===1000)
  return {pairs:shared.length,inside:all.filter(p=>p.host!=null).length,
    savedPath:shared.reduce((s,p)=>s+form(p).w*unit,0),narrow:narrow.length,
    required:Math.max(0,...narrow.map(requiredWidth)),
    offcuts:rows.filter(r=>isOffcut(r,width)).length}
}
// One rectangular offcut per sheet, outside every contour and its margin.
// A recoverable strip is still charged to the batch until actually re-issued.
export function recoverable(row,width){
  const w=Math.round(stockOf(row,width)*unit),h=Math.round(heightOf(row)*unit)
  const x=Math.ceil(spanOf(row)*unit),y=requiredWidth(row)
  const dx=w-x-kerfMm,dy=h-y-kerfMm
  const strips=[{w:dx,h,points:[[x+kerfMm/2,0],[x+kerfMm/2,h]]},{w,h:dy,points:[[0,y+kerfMm/2],[w,y+kerfMm/2]]}]
  return strips.filter(r=>Math.min(r.w,r.h)>=200&&Math.max(r.w,r.h)>=300).sort((a,b)=>b.w*b.h-a.w*a.h)[0]||null
}

const rotations=blanks.map((blank,j)=>{
  const poses=[{...blank,id:9+4*j}]
  for(let t=1;t<4;t++){
    const {w,h,poly,holes}=poses.at(-1)
    const rotate=([x,y,...rest])=>[h-y,x,...rest]
    poses.push({id:9+4*j+t,w:h,h:w,poly:poly.map(rotate),holes:holes.map(rotate)})
  }
  return poses
})
const kind=p=>(p.i-3)*2+p.side
const angles=p=>{
  if(p.i<3)return p.k<2?[0,180]:[0]
  if(p.i===6)return [0]
  const b=blanks[kind(p)]
  return b.symmetric?[0]:b.turn?[0,90,180,270]:[0,180]
}
export const form=p=>p.i===6?roundBlanks[p.side]:p.i<3?shapes[3*p.i+(p.k>=2?2:p.angle===180?1:0)]:rotations[kind(p)][(p.angle||0)/90]

export function geometry(p){
  const s=form(p)
  return {poly:s.poly.map(([a,b])=>[a+p.x,b+p.y]),holes:s.holes.map(([a,b,r])=>[a+p.x,b+p.y,r])}
}
export const serial=p=>p.i*8+p.side*4+p.k
const pieces=Array.from({length:48},(_,n)=>({i:n>>3,side:(n>>2)&1,k:n%4}))
const selected=(i,fill)=>i<3||!!(fill&(1<<(i-3)))
const area=poly=>Math.abs(poly.reduce((a,[x,y],i)=>{
  const [u,v]=poly[(i+1)%poly.length]
  return a+x*v-y*u
},0))/2
const netByPart=pieces.map(p=>area(form(p).poly)-form(p).holes.reduce((sum,[,,r])=>sum+Math.PI*r*r,0))
netByPart.push(...discs.map(p=>Math.PI*form(p).radius**2))
const netArea=row=>row.reduce((a,p)=>a+netByPart[serial(p)],0)
export const sheetYield=(row,width)=>(100*netArea(row)/(stockOf(row,width)*heightOf(row))).toFixed(1)
export const netM2=rows=>netArea(rows.flat())*unit*unit/1e6
export const areaM2=(rows,width)=>issuedArea(rows,width)*unit*unit/1e6
const rateFor=width=>rows=>(100*netArea(rows.flat())/(issuedArea(rows,width))).toFixed(1)
// Allocate a single physical offcut per available length, longest needs first.
// Full sheets are available for the remaining demand. No deductions for scrap.
function allocate(rows,width,fill){
  if(!fill)return rows
  const stock=stockFor(rows.map(spanOf),width)
  return rows.map((row,n)=>row.map(p=>({...p,stock:stock[n]})))
}
// The simulated outlines have a single vertical interval at every x. Compute
// the minimum vertical translation keeping the clearance envelope disjoint.
const drops=new Map()
function drop(a,b,dx){
  if(dx>=a.w+gap||dx+b.w+gap<=0)return -Infinity
  const key=(a.id*128+b.id)*2048+dx
  if(drops.has(key))return drops.get(key)
  let top=-Infinity
  function scan(points,edges,offset,sign){
    for(let j=0;j<points.length;j++){
      const x=points[j][0],y=points[j][1]
      const left=x+offset-gap,right=left+gap*2
      let prev=edges[edges.length-1]
      for(let k=0;k<edges.length;k++){
        const next=edges[k],u=prev[0],v=prev[1],r=next[0],t=next[1]
        prev=next
        const lo=Math.max(left,Math.min(u,r)),hi=Math.min(right,Math.max(u,r))
        if(lo>hi)continue
        if(r===u)top=Math.max(top,sign*(y-v),sign*(y-t))
        else{
          const slope=(t-v)/(r-u)
          top=Math.max(top,sign*(y-v-slope*(lo-u)),sign*(y-v-slope*(hi-u)))
        }
      }
    }
  }
  scan(a.poly,b.poly,-dx,1)
  scan(b.poly,a.poly,dx,-1)
  const lift=Math.ceil(top+gap-1e-7)
  drops.set(key,lift)
  return lift
}
export function overlaps(p,q){
  return q.y<p.y+drop(form(p),form(q),q.x-p.x)&&p.y<q.y+drop(form(q),form(p),p.x-q.x)
}
export function validate(rows,{width,dedicated=0,separate=false,fill=0,rules=0}){
  if(!Array.isArray(rows)||!Number.isInteger(width)||width<396||width>1000||!Number.isInteger(fill)||fill<0||fill>15||!Number.isInteger(rules)||rules<0||rules>7)return {checks:[],ok:false}
  const used=new Set(),remnants=new Set(),extra=extraStock(width)
  const checks=rows.map(row=>{
    let ok=!!row.length,span=0
    const stock=stockOf(row,width)
    const h=heightOf(row)
    if(h!==stockHeight){
      const item=extra.find(o=>o.w===stock&&o.h===h)
      if(!(rules&multiStock)||!item||item.qty--<=0)ok=false
    }else if(stock!==width){
      if(!fill||!shortStock.includes(stock)||stock>width||remnants.has(stock))ok=false
      remnants.add(stock)
    }
    const mixed=row.some(p=>p.i!==row[0].i)
    const placed=[]
    for(const p of row){
      if(!Number.isInteger(p.i)||p.i<0||p.i>6||!selected(p.i,fill)||![0,1].includes(p.side)||![0,1,2,3].includes(p.k)||
        !angles(p).includes(p.angle)||!Number.isInteger(p.x)||!Number.isInteger(p.share==null?p.y:p.y*2))return {ok:false,span:0}
      const s=form(p)
      if(p.share!=null&&(!(rules&commonEdge)||!row.some(q=>pairMate(p,q))))ok=false
      if(p.host!=null&&(!(rules&inHole)||!row.some(q=>fitsBore(p,q))))ok=false
      if((p.stockH??stockHeight)!==h||(p.stock??width)!==stock||used.has(serial(p))||mixed&&(separate||dedicated&(1<<p.i))||
        p.x<edge||p.y<edge||p.x+s.w>stock-edge||p.y+s.h>h-edge||
        placed.some(q=>!placementOk(q,p)))ok=false
      used.add(serial(p));placed.push(p)
      span=Math.max(span,p.x+s.w)
    }
    return {ok,span}
  })
  return {checks,ok:used.size===partCount(fill)&&checks.every(a=>a.ok)}
}


// Try both ends of the stock, edge contacts and aligned profile breaks.
// Drop each candidate into the lowest open interval, even under an overhang.
function choose(part,row,width,mode){
  const poses=angles(part),rotated=poses.length>2
  const straight=fitPose(part,row,width,mode,rotated?[0,180]:poses)
  if(!rotated)return straight?.p
  const quarter=fitPose(part,row,width,mode,[90,270])
  return straight&&(!quarter||straight.score<=quarter.score)?straight.p:quarter?.p
}
function fitPose(part,row,width,mode,poses){
  const {w,h}=form({...part,angle:poses[0]})
  const end=width-edge-w
  const xs=new Set([edge,end])
  function add(x){if(x>=edge&&x<=end)xs.add(Math.round(x))}
  let maxX=edge,maxY=edge
  for(const q of row){
    const s=form(q)
    maxX=Math.max(maxX,q.x+s.w);maxY=Math.max(maxY,q.y+s.h)
    add(q.x);add(q.x+s.w-w);add(q.x+s.w+gap);add(q.x-w-gap)
    if(s.h>25&&q.i<3){
      for(const [u] of s.poly.slice(4,6)){
        add(q.x+u+gap);add(q.x+u-w-gap)
        if(part.i<3&&part.k<2)for(const [v] of form(part).poly.slice(4,6))add(q.x+u-v)
      }
    }
  }
  let winner,score=Infinity
  for(const x of xs)for(const angle of poses){
    const p={...part,x,y:edge,angle},s=form(p)
    const ranges=[]
    for(const q of row){
      const f=form(q)
      if(x>=q.x+f.w+gap||x+w+gap<=q.x)continue
      const rise=drop(f,s,x-q.x)
      if(rise===-Infinity)continue
      ranges.push([q.y-drop(s,f,q.x-x),q.y+rise])
    }
    ranges.sort((a,b)=>a[0]-b[0])
    for(const [lo,hi] of ranges)if(p.y>lo&&p.y<hi)p.y=hi
    if(p.y+h>stockHeight-edge)continue
    // Two policies reserve two cover strips when packing deep side walls.
    if(mode>=5&&part.i<3&&part.k<2&&p.y+h>stockHeight-edge-2*(25+gap))continue
    const right=Math.max(maxX,x+w),top=Math.max(maxY,p.y+h)
    const rank=[right*500+p.y,top*1000+x,right*top+p.y,x*200+p.y,p.y*1000+x,right*500+p.y,
      part.k<2?right*500+p.y:Math.floor(p.y/10)*1000+(p.y<130?-x:x)][mode]
    if(rank<score){score=rank;winner=p}
  }
  return winner&&{p:winner,score}
}
function pack(sequence,width,mask,mode,rows=[]){
  for(const part of sequence){
    for(let n=0;n<=rows.length;n++){
      const row=rows[n]||[]
      if(row.length&&row[0].i!==part.i&&(mask&((1<<row[0].i)|(1<<part.i))))continue
      const p=choose(part,row,width,mode)
      if(!p)continue
      if(!rows[n])rows.push(row)
      row.push(p)
      break
    }
  }
  return rows
}
function remnant(rows,width){
  return rows.reduce((sum,row)=>{
    const x=Math.max(...row.map(p=>p.x+form(p).w)),y=Math.max(...row.map(p=>p.y+form(p).h))
    return sum+Math.max((stockOf(row,width)-edge-x)*(heightOf(row)-2*edge),(heightOf(row)-edge-y)*(stockOf(row,width)-2*edge))
  },0)
}
// These are search policies, not layouts. Each proposal is constructed from
// the current constraints and ranked only after all selected pieces have been fitted.
function policies(mask,fill){
  const result=[]
  const pool=pieces.filter(p=>selected(p.i,fill))
  for(const order of [[0,2,1],[0,1,2],[2,0,1],[1,2,0],[2,1,0],[1,0,2]]){
    for(let mode=0;mode<7;mode++){
      const weight=p=>{
        if(p.i>=3)return (mode===3?12:mode===4?5:180)+order.indexOf(p.i-3)*2+p.side
        const group=order.indexOf(p.i),kind=p.k>>1
        return [kind*10+group,group*10+kind,kind*10+group,p.k*10+group,kind*10+p.side*3+group,
          kind?100+group*10:p.k*10+group,kind?100+group*10:(group===2?50:0)+p.k*10+group][mode]
      }
      const isolated=mask===63||(!fill&&(mask&(mask-1))!==0)
      const sequence=[...pool].sort((a,b)=>(isolated?a.i-b.i:0)||weight(a)-weight(b)||a.k-b.k||a.side-b.side)
      result.push({sequence,mode})
    }
  }
  return result
}

export const layoutKey=rows=>rows.map(row=>row.map(p=>[serial(p),p.x,p.y,p.angle,p.stock,p.stockH,p.share,p.host].join(',')).sort().join(';')).join('/')
// Interchanging whole sheets is not a new geometric solution. Signed NC
// programs, however, must keep a repeatable sheet order for the plant queue.
const geometryKey=rows=>layoutKey(rows).split('/').sort().join('/')
function numberSheets(rows){
  const first=row=>Math.min(...row.map(serial))
  return [...rows].sort((a,b)=>first(a)-first(b))
}
const copy=rows=>rows.map(row=>row.map(p=>({...p})))
function quality(rows,width){
  const allocations=rows.reduce((sum,row)=>sum+new Set(row.map(p=>p.i)).size,0)
  return {rows,length:issuedArea(rows,width),allocations,remnant:remnant(rows,width)}
}
const rank=(a,b)=>a.length-b.length||a.rows.length-b.rows.length||a.allocations-b.allocations||b.remnant-a.remnant
function checkStock(width,mask,fill){
  if(!Number.isInteger(fill)||fill<0||fill>7)throw new RangeError("Invalid supplementary orders")
  if(!Number.isInteger(width)||width<396||width>1000)throw new RangeError('Unsupported stock width')
  if(!Number.isInteger(mask)||mask<0||mask>7)throw new RangeError('Invalid order mask')
}
// Only shape contacts are cached. The actual stock decision is made for
// the selected orders, sheet width and isolation rules of each search.
const bandCache=new Map()
const weights=blanks.map((_,j)=>5**j)
function* bandsFor(fill){
  if(bandCache.has(fill))return bandCache.get(fill)
  const views=[],list=[]
  for(const [j,poses] of rotations.entries()){
    const p=pieces[24+4*j]
    if(!selected(p.i,fill))continue
    list.push(weights[j])
    for(const angle of angles(p)){
      if(angle>=180&&blanks[j].halfTurn)continue
      const s=poses[angle/90]
      const cross={id:s.id+32,w:s.h,h:s.w,poly:s.poly.map(([x,y])=>[y,x])}
      views.push({j,angle,cross,weight:weights[j],w:s.w,h:s.h,gross:area(s.poly)+gap*(s.w+s.h)+gap*gap})
    }
  }
  const map=yield* contourBands(views,stockHeight-2*edge,gap,drop,list)
  const value={map,all:list.reduce((sum,v)=>sum+4*v,0)}
  bandCache.set(fill,value)
  return value
}
const spanOf=row=>Math.max(...row.map(p=>p.x+form(p).w))+edge
function stockFor(spans,width){
  const inventory=shortStock.filter(w=>w<width),stock=[]
  for(const n of spans.map((_,i)=>i).sort((a,b)=>spans[b]-spans[a])){
    const i=inventory.findIndex(w=>w>=spans[n])
    stock[n]=i<0?width:inventory.splice(i,1)[0]
  }
  return stock
}
// Keep each order and serial unassigned until the sheet search has selected
// one placement per copy. Only the drawing shape is shared between copies.
export function sheetInputs(width=600){
  const drawings=Array.from({length:12},()=>[])
  for(const p of pieces)drawings[2*p.i+(p.i<3?+(p.k>=2):p.side)].push(p)
  const views=[]
  for(const [type,[p]] of drawings.entries()){
    for(const angle of angles(p)){
      if(p.i>=3&&angle>=180&&blanks[kind(p)].halfTurn)continue
      const s=form({...p,angle})
      views.push({...s,type,angle,area:area(s.poly)})
    }
  }
  return {views,drawings,gap,edge,height:stockHeight-2*edge+gap,limit:width-2*edge+gap,
    clearance:drop,accept:rows=>validate(rows,{width,fill:7}).ok}
}
// Rank complete allocations on the same physical inventory as the other
// policies. A released frame can share its free end unless isolated.
function* refine(width,mask,fill){
  const {map,all}=yield* bandsFor(fill)
  const pilots=layouts(width,mask,0).trials.map(t=>{
    const spans=t.rows.map(spanOf)
    return {rows:t.rows,spans,total:spans.reduce((a,b)=>a+b),sort:t.allocations}
  }).sort((a,b)=>a.total-b.total||a.sort-b.sort)
  const layoutsSeen=new Set()
  const splits=new Map()
  function split(key){
    if(splits.has(key))return splits.get(key)
    const parts=[]
    const visit=(j,id)=>{
      if(j===weights.length){
        if(id>key-id)return
        const a=map.get(id),b=map.get(key-id)
        if(a&&b&&Math.max(a.w,b.w)+2*edge<=width)parts.push([a,b])
        return
      }
      const step=weights[j],copies=Math.floor(key/step)%5
      for(let n=0;n<=copies;n++)visit(j+1,id+n*step)
    }
    visit(0,0)
    // Shorter is always as good as longer on identical stock.
    const byWidth=parts.map(([a,b])=>a.w>b.w?[a,b]:[b,a]).sort(([a,b],[c,d])=>a.w-c.w||b.w-d.w)
    let least=Infinity
    const choices=byWidth.filter(([,b])=>{
      if(b.w>=least)return false
      least=b.w
      return true
    })
    splits.set(key,choices)
    return choices
  }
  let best=Infinity
  for(const pilot of pilots){
    const {rows,spans}=pilot
    const slots=spans.map((v,n)=>mask&(1<<rows[n][0].i)?0:width-v-gap)
    const key=spans.map((v,n)=>v+':'+slots[n]).sort().join(',')
    if(layoutsSeen.has(key))continue
    layoutsSeen.add(key)
    if(layoutsSeen.size>3)break
    const options=[{remaining:all,used:[],spans}]
    // Try filling spare ends of the frame sheets before issuing more stock.
    for(let n=0;n<slots.length;n++){
      if(slots[n]<=0)continue
      const fit=[...map.entries()].filter(([code,r])=>code&&r.w<=slots[n])
      const added=[]
      for(const prev of options)for(const [code,r] of fit){
        if(weights.some(s=>Math.floor(code/s)%5>Math.floor(prev.remaining/s)%5))continue
        const next=prev.spans.slice()
        next[n]+=gap+r.w
        added.push({remaining:prev.remaining-code,spans:next,used:[...prev.used,[n,r]]})
      }
      // Bound the number of end-fill combinations by their unfilled area.
      const wasted=entry=>entry.used.reduce((a,[i,r])=>a+slots[i]-r.w,0)
      added.sort((a,b)=>wasted(a)-wasted(b))
      options.push(...added.slice(0,10))
    }
    for(const [index,option] of options.entries()){
      if(index%5===0)yield null
      for(const bands of split(option.remaining)){
        const tail=bands.filter(b=>b.w)
        const sizes=option.spans.concat(tail.map(b=>b.w+edge*2))
        const total=stockFor(sizes,width).reduce((a,b)=>a+b)
        if(total>=best)continue
        const count=blanks.map(()=>0)
        function place(b,x0){
          return b.parts.map(({x,y,v})=>({
            ...pieces[24+4*v.j+count[v.j]++],x:x+x0,y:y+edge,angle:v.angle
          }))
        }
        const batch=rows.map(row=>[...row])
        for(const [n,r] of option.used)batch[n].push(...place(r,spans[n]+gap-edge))
        for(const r of tail)batch.push(place(r,edge))
        const issued=allocate(batch,width,fill)
        if(!validate(issued,{width,dedicated:mask,fill}).ok)continue
        best=total
        yield issued
      }
    }
    yield null
  }
}

// The pricing pool describes the twelve original drawings and poses. Other
// mixes and isolated jobs retain the unrestricted packing / band fallback.
const canRecombine=(width,mask,fill)=>width===600&&!mask&&fill===7

// Static fallback for non-animated desks and separate-order baseline.
const cache=new Map()
function layouts(width,mask,fill){
  const key=[width,mask,fill].join(':')
  if(!cache.has(key)){
    const seen=new Set(),trials=[]
    for(const {sequence,mode} of policies(mask,fill)){
      if(mask===63&&mode!==5)continue
      if(mask===63&&trials.length)break
      const rows=allocate(pack(sequence,width,mask,mode),width,fill)
      const id=geometryKey(rows)
      if(seen.has(id))continue
      seen.add(id)
      trials.push(quality(rows,width))
    }
    if(fill&&mask!==63)for(const rows of refine(width,mask,fill)){
      if(!rows||seen.has(geometryKey(rows)))continue
      seen.add(geometryKey(rows))
      trials.push(quality(rows,width))
    }
    // The per-order baseline is also valid with any set of order locks.
    if(fill&&mask!==63){
      const separate=layouts(width,63,fill).best
      if(!seen.has(geometryKey(separate.rows)))trials.push(separate)
    }
    const conventional=trials.reduce((a,b)=>rank(a,b)<=0?a:b)
    if(canRecombine(width,mask,fill)){
      for(const rows of sheetSearch(sheetInputs(width),shortStock,stockLength(conventional.rows,width))){
        if(rows&&!seen.has(geometryKey(rows)))trials.push(quality(rows,width))
      }
    }
    const best=trials.reduce((a,b)=>rank(a,b)<=0?a:b)
    cache.set(key,{best,trials,conventional})
  }
  return cache.get(key)
}
export function solve(width=600,dedicated=0,withTrials=false,fill=0,rules=0){
  if(rules||fill&toolOrder){
    const opts=productionOptions(width,dedicated,fill,rules)
    const src=solve(width,dedicated,true,fill&7),trials=[]
    const base=processStock(src.base,width,fill,rules,dedicated,true)
    let best=quality(base,width)
    for(const raw of [src.base,...src.trials]){
      const rows=processStock(raw,width,fill,rules,dedicated)
      if(!rows||!validate(rows,opts).ok)continue
      const trial=quality(rows,width)
      if(rank(trial,best)<0)best=trial
      trials.push(rows)
    }
    return {...opts,base,best:numberSheets(best.rows),rate:src.rate,alternatives:trials.length,trials:withTrials?trials:undefined}
  }
  checkStock(width,dedicated,fill)
  const {best,trials}=layouts(width,dedicated,fill)
  return {width,fill,base:copy(layouts(width,fill?63:7,fill).best.rows),best:copy(best.rows),rate:rateFor(width),
    alternatives:trials.length,trials:withTrials?trials.map(t=>copy(t.rows)):undefined}
}

function shuffle(values,random){
  for(let i=values.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1))
    ;[values[i],values[j]]=[values[j],values[i]]
  }
  return values
}

// Remove several pieces, sometimes an entire underfilled sheet. Repack the
// released contours into the gaps of the remaining layout, including half turns.
function rearrange(parent,width,mask,random,local=false){
  const pool=local?parent[Math.floor(random()*parent.length)]:parent.flat()
  const ids=shuffle(pool.map(serial),random).slice(0,local?2+Math.floor(random()*4):3+Math.floor(random()*8))
  const take=new Set(ids)
  if(!local&&random()<.5){
    const sparse=parent.reduce((a,b)=>+sheetYield(a,width)<+sheetYield(b,width)?a:b)
    for(const p of sparse)take.add(serial(p))
  }
  const keep=parent.map(row=>row.filter(p=>!take.has(serial(p)))).filter(row=>row.length)
  const removed=shuffle([...take].map(i=>pieces[i]),random)
  return pack(removed,width,mask,Math.floor(random()*7),keep)
}

export function movement(from,to){
  const old=new Map()
  from.forEach((row,n)=>row.forEach(p=>old.set(serial(p),{...p,n})))
  let moved=0,turned=0,transferred=0
  to.forEach((row,n)=>row.forEach(p=>{
    const q=old.get(serial(p))
    if(q.n!==n||p.x!==q.x||p.y!==q.y||p.angle!==q.angle)moved++
    if(q.n!==n)transferred++
    if(p.angle!==q.angle)turned++
  }))
  return {moved,turned,transferred}
}

// No timeline or precomputed winner. A call evaluates a new neighborhood of
// the current solution and two fresh priority policies. Pausing stops work.
function productionOptions(width,dedicated,fill,rules){
  if(!Number.isInteger(fill)||fill<0||fill>15||!Number.isInteger(rules)||rules<0||rules>7)throw new RangeError('Invalid mixed-stock settings')
  return {width,dedicated,fill,rules}
}
export function startNesting(width=600,dedicated=0,random=Math.random,fill=0,rules=0){
  if(!rules&&!(fill&toolOrder))return standardSearch(width,dedicated,random,fill)
  const opts=productionOptions(width,dedicated,fill,rules)
  const seen=new Set(),rate=rateFor(width)
  let best,current,latest,done=false
  function check(raw){
    const rows=processStock(raw,width,fill,rules,dedicated)
    if(!rows||!validate(rows,opts).ok)return
    const key=geometryKey(rows)
    if(seen.has(key))return
    seen.add(key)
    const value=quality(rows,width)
    if(rank(value,best)<0)best=value
    latest=rows
  }
  const engine=standardSearch(width,dedicated,random,fill&7,check)
  const base=processStock(engine.read().base,width,fill,rules,dedicated,true)
  seen.add(geometryKey(base))
  best=quality(base,width);current=base
  let moves=movement(base,base)
  function read(){return {...opts,base,rate,best:best.rows,rows:current,alternatives:seen.size,done,moves}}
  function next(){
    if(done)return read()
    const prior=best
    latest=null
    const trial=engine.next()
    done=trial.done
    if(done)best={...best,rows:numberSheets(best.rows)}
    const view=processStock(trial.rows,width,fill,rules,dedicated)
    const rows=done||best!==prior?best.rows:view&&validate(view,opts).ok?view:latest||best.rows
    moves=movement(current,rows);current=rows
    return read()
  }
  return {next,read,prepare:engine.prepare,finish(){while(!done)next();return read()}}
}
function standardSearch(width,dedicated,random,fill,onTrial){
  checkStock(width,dedicated,fill)
  const base=copy(layouts(width,fill?63:7,fill).best.rows),rate=rateFor(width)
  const remaining=shuffle(policies(dedicated,fill),random)
  const seen=new Set([geometryKey(base)])
  let best=quality(base,width),current=base,stale=0,done=false
  let moves=movement(base,base)
  const contacts=fill?bandsFor(fill):null
  let refining=fill?refine(width,dedicated,fill):null
  let deep=canRecombine(width,dedicated,fill)?sheetSearch(sheetInputs(width),shortStock,stockLength(base,width)):null
  const proposals=[]
  // Between frames prepare contacts and independent, validated proposals.
  // Only next() can change the visible rows, incumbent or trial count.
  function prepare(){
    if(done)return false
    if(contacts&&!bandCache.has(fill)&&!contacts.next().done)return true
    if(!deep)return false
    const step=deep.next()
    if(step.done)deep=null
    else if(step.value)proposals.push(step.value)
    return !!deep
  }
  function read(){
    return {width,dedicated,fill,base,rate,best:best.rows,rows:current,alternatives:seen.size,done,moves}
  }
  function next(){
    if(done)return read()
    const prior=best,options=[]
    function consider(raw){
      const rows=allocate(raw,width,fill)
      const key=geometryKey(rows)
      if(seen.has(key)||!validate(rows,{width,dedicated,fill}).ok)return
      seen.add(key)
      onTrial?.(rows)
      const item=quality(rows,width)
      if(rank(item,best)<0)best=item
      if(rows.length<=base.length)options.push(item)
    }
    for(let i=0;i<2&&remaining.length;i++){
      const {sequence,mode}=remaining.pop()
      consider(pack(sequence,width,dedicated,mode))
    }
    for(let i=0;i<(fill?3:5);i++)consider(rearrange(i<(fill?2:3)?best.rows:current,width,dedicated,random,i===0))
    // Once the initial policies have run, test the smaller stock combinations
    // against the incumbent and keep the same acceptance checks.
    if(refining&&!remaining.length){
      let step
      do{step=refining.next()}while(!step.done&&!step.value)
      if(step.done)refining=null
      else consider(step.value)
    }
    if(!remaining.length&&!refining){
      // Synchronous callers can also advance without background preparation.
      const deadline=performance.now()+12
      while(deep&&!proposals.length&&performance.now()<deadline)prepare()
      if(proposals.length)consider(proposals.shift())
    }
    stale=best===prior?stale+1:0
    done=!remaining.length&&!refining&&!deep&&!proposals.length&&stale>=5
    if(done)best={...best,rows:numberSheets(best.rows)}
    // Whenever the record improves, show it. Otherwise prefer a nearby trial
    // with visible orientation changes so individual serials stay trackable.
    let rows=best.rows
    if(!done&&prior===best&&options.length){
      let score=Infinity
      for(const item of options){
        const diff=movement(current,item.rows)
        const cost=Math.abs(diff.moved-9)+Math.max(0,2-diff.turned)*3+diff.transferred*.25+
          (item.rows.length-best.rows.length)*5
        if(cost<score){rows=item.rows;score=cost}
      }
    }
    moves=movement(current,rows)
    current=rows
    return read()
  }
  function finish(){
    while(!done)next()
    return read()
  }
  return {read,next,finish,prepare}
}

// A comparison always holds order lines, isolation, geometry and plate length
// fixed within one group. Adding the tooling job creates a different group.
// Reference layouts never become a signed drawing or a cutting instruction.
export function compareYield(plan,dedicated=0){
  const {width,fill=0,rules=0}=plan
  const selected=fill&toolOrder?[fill&~toolOrder,fill]:[fill]
  return selected.map(mask=>{
    const settings=[0,multiStock,commonEdge,multiStock|commonEdge]
    if(mask&toolOrder)settings.push(multiStock|commonEdge|inHole)
    const active=mask&toolOrder?rules:rules&~inHole
    if(!settings.includes(active))settings.push(active)
    const items=[]
    for(const policy of settings){
      const same=mask===fill&&policy===active
      const result=same?plan:solve(width,dedicated,false,mask,policy)
      const record=(rows,separate,baseline=false)=>{
        if(!validate(rows,{width,fill:mask,rules:policy,dedicated,separate}).ok)throw new Error('Invalid reference layout')
        const area=areaM2(rows,width)
        items.push({rows,area,rules:policy,separate,baseline,rate:100*netM2(rows)/area})
      }
      if(policy===0){
        record(result.base,true)
        if(canRecombine(width,dedicated,mask))record(copy(layouts(width,dedicated,mask).conventional.rows),false,true)
      }
      record(result.best,false)
    }
    const net=netM2(items[0].rows)
    return {fill:mask,count:partCount(mask),items,net,target:net/.8,
      current:items.findIndex(item=>!item.separate&&!item.baseline&&item.rules===active)}
  })
}
