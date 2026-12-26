import {outlines,bores} from './profiles.js'

export const stock={length:7400,width:3640,thickness:16}
const {length:L,width:W}=stock
const types=[0,1,2]
const area=points=>Math.abs(points.reduce((s,[x,y],i)=>{
  const [u,v]=points[(i+1)%points.length]
  return s+x*v-y*u
},0))/2
export const netArea=2*types.reduce((s,i)=>s+area(outlines[i])-bores[i].reduce((n,[,,r])=>n+Math.PI*r*r,0),0)
export const netYield=100*netArea/(L*W/1e6)
const profiles=[0,1,2,3,4,5].map(k=>{
  const type=k%3,angle=k>=3?180:0,scale=angle?-1000:1000
  const points=outlines[type].map(p=>p.map(v=>Math.round(scale*v)))
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
  const ox=-Math.min(...xs),oy=-Math.min(...ys)
  return {type,angle,ox,oy,width:Math.max(...xs)+ox,height:Math.max(...ys)+oy,
    points:points.map(([x,y])=>[x+ox,y+oy])}
})
// Conservative square clearance. Extremes of xLeft-xRight in the band
// |yLeft-yRight| <= gap occur at an endpoint of at least one segment.
function extent(vertices,edges,gap,sign){
  let max=-Infinity
  for(const [x,y] of vertices)for(let i=0;i<edges.length;i++){
    const [a,b]=edges[i],[c,d]=edges[(i+1)%edges.length]
    if(Math.max(b,d)<y-gap||Math.min(b,d)>y+gap)continue
    const lo=b===d?0:Math.max(0,(y-b)/(d-b)-gap/Math.abs(d-b))
    const hi=b===d?1:Math.min(1,(y-b)/(d-b)+gap/Math.abs(d-b))
    max=Math.max(max,sign*(x-a-(c-a)*lo),sign*(x-a-(c-a)*hi))
  }
  return max
}
const orders=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]]
export function solve(gap=25,margin=40){
  if(![gap,margin].every(x=>Number.isInteger(x)&&x>0&&x<=500))throw RangeError('Expected 1–500 mm')
  const offsets=profiles.map(a=>profiles.map(b=>gap+Math.ceil(Math.max(
    extent(a.points,b.points,gap,1),extent(b.points,a.points,gap,-1))-1e-7)))
  const height=Math.max(...profiles.map(p=>p.height))
  function layout(order,mask){
    const row=[]
    let end=margin
    for(const type of order){
      const k=type+((mask>>type)&1)*3
      const p=profiles[k]
      const left=mask===null?end+(row.length?gap:0):Math.max(margin,...row.map(v=>v.left+offsets[v.k][k]))
      row.push({...p,k,left,gain:end+(row.length?gap:0)-left})
      end=Math.max(end,left+p.width)
    }
    const parts=[]
    for(let r=0;r<2;r++)for(const p of row){
      const i=p.type+3*r,top=margin+r*(height+gap)
      parts[i]={...p,i,id:'ABC'[p.type]+(r+1),top,
        x:(p.left+p.ox-L/2)/1000,z:(top+p.oy-W/2)/1000}
    }
    const overflowX=Math.max(0,end+margin-L),overflowY=Math.max(0,2*(height+margin)+gap-W)
    const strip=Math.max(0,L-end-gap)
    return {gap,margin,kind:mask===null?'straight':'compact',parts,row,end,strip,
      overflowX,overflowY,valid:!overflowX&&!overflowY,turns:row.filter(p=>p.angle).length}
  }
  const straight=layout(orders[0],null)
  let compact
  for(const order of orders)for(let mask=0;mask<8;mask++){
    const v=layout(order,mask)
    if(!compact||v.end<compact.end||v.end===compact.end&&v.turns<compact.turns)compact=v
  }
  return {straight,compact}
}
export const defaults=solve()
export function reserve(plan,value){
  const n=Number(value)
  return plan.valid&&Number.isInteger(n)&&n>0&&n<=L?plan.strip-n:null
}
export const pathLengths=outlines.map((points,i)=>points.reduce((sum,[x,y],j)=>{
  const [a,b]=points[(j+1)%points.length]
  return sum+Math.hypot(x-a,y-b)
},0)+bores[i].reduce((sum,[,,r])=>sum+2*Math.PI*r,0))
export function csv(plan,zh,need){
  if(!plan.valid)throw RangeError('Layout outside sheet')
  return [
    [zh?'仿真排版复核表（非机床程序）':'Layout simulation for review only - not machine code'],
    ['Q690',L,W,stock.thickness,zh?'单位 mm / 板左上角为原点 / 外包框左上坐标':'mm / sheet top left origin / bounding box top left'],
    zh?['轮廓间距','边距','右侧整幅余料宽','净利用率']:['Gap','Margin','Right strip','Net yield'],
    [plan.gap,plan.margin,plan.strip,netYield.toFixed(2)+'%'],
    ...(reserve(plan,need)==null?[]:[zh?['下单所需整幅宽度 mm','宽度差 mm']:['Next strip requirement mm','Available minus required mm'],[Number(need),reserve(plan,need)]]),
    zh?['板件','X','Y','宽','高','转角 °','孔数','含孔轮廓长 m']:['Part','X','Y','Width','Height','Rotation deg','Holes','Contour incl bores m'],
    ...plan.parts.map(p=>[p.id,p.left,p.top,p.width,p.height,p.angle,bores[p.type].length,pathLengths[p.type].toFixed(3)])
  ].map(row=>row.join(',')).join('\r\n')
}
