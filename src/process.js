import {bores,outlines} from './profiles.js'
import {pathLengths} from './nesting.js'

export const recipes=[null,
  {choice:-1,feed:2.4,power:100},
  {choice:-1,speed:1.2,accel:.6,wait:12},
  {choice:1,current:268,speed:8,pause:16},
  {choice:0,speed:.4,flow:100,dwell:150},
  {choice:1,lift:1.5,check:12,offset:1}
]
export const fields=[[],
  [['feed','切割速度','Feed',1.6,3.6,.1,'m/min'],['power','相对功率','Power',70,130,5,'%']],
  [['wait','直道等候','Crossing wait',0,35,1,'s'],['speed','最高车速','Speed limit',.6,2,.1,'m/s'],['accel','加减速度','Acceleration',.3,1.2,.1,'m/s²']],
  [['current','焊接电流','Current',208,328,5,'A'],['speed','焊接速度','Travel speed',5,12,.5,'mm/s'],['pause','跳焊间歇','Index dwell',0,30,2,'s']],
  [['speed','走枪速度','Gun speed',.25,.8,.05,'m/s'],['flow','相对流量','Flow',40,140,5,'%'],['dwell','炉内停留','Oven dwell',60,240,10,'s']],
  [['lift','吊装速度','Hoist speed',.8,2.4,.1,'m/min'],['check','单点检测','Check per point',6,24,2,'s'],['offset','P4 模拟偏差','P4 test offset',0,5,.5,'mm']]
]
export const choices=[[],
  [['孔 1 → 孔 2','孔 2 → 孔 1'],['Bore 1 → 2','Bore 2 → 1']],
  [['直行通道','外侧绕行'],['Direct lane','Bypass']],
  [['双枪连续焊','对称跳焊'],['Continuous','Skip sequence']],
  [['单程喷涂','往返双程'],['One pass','Two passes']],
  [['三点抽检','六点全检'],['3-point sample','All 6 points']]
]
export const titles=[[],['切割试算','Cut study'],['路线试算','Route study'],['焊接试算','Weld study'],['喷涂试算','Coating study'],['总装试算','Assembly study']]
const clamp=x=>Math.max(0,Math.min(1,x))
const lerp=(x,y,t)=>x+(y-x)*t
// Animation knots preserve contact, transfer and release events when cycle times change.
function timeMap(endpoints,durations){
  let total=0
  const knots=[[0,0],...endpoints.map((u,i)=>[u,total+=durations[i]])]
  return {total,knots}
}
function interp(knots,value,col){
  for(let i=1;i<knots.length;i++){
    const a=knots[i-1],b=knots[i]
    if(value<=b[col])return lerp(a[1-col],b[1-col],clamp((value-a[col])/(b[col]-a[col])||0))
  }
  return knots.at(-1)[1-col]
}
export const phaseAt=(p,f)=>p?interp(p.knots,p.total*f,1):f
export const fractionAt=(p,u)=>p?interp(p.knots,u,0)/p.total:u
export const playMap=m=>m?.playback||m
export const riskBand=ratio=>ratio<.85?-1:ratio>1.15?1:0

function cutting(p,part,k){
  const {angle,x,z,type}=part,s=angle?-1:1
  const order=[k,1-k,2]
  const lengths=bores[type].map(e=>2*Math.PI*e[2])
  lengths.push(pathLengths[type]-lengths[0]-lengths[1])
  const points=[[-3.52,-1.63],...order.map(j=>{
    const [a,b,r=0]=j===2?outlines[type][0]:bores[type][j]
    return [x+s*(a+r),z+s*b]
  })]
  const rapid=points.slice(1).map(([a,b],i)=>Math.hypot(points[i][0]-a,points[i][1]-b))
  const durations=order.flatMap((j,i)=>[2+rapid[i]/.6,lengths[j]*60/p.feed])
  const ratio=p.power/100*2.4/p.feed
  return {order,points,rapid:rapid.reduce((a,b)=>a+b),length:pathLengths[type],part,ratio,
    ...timeMap([.126,.27,.308,.407,.463,.813,1],[...durations,22])}
}

export const lanes=[[[-4.75,1.21],[4.75,1.21]],[[-4.75,1.21],[-4.75,4.61],[4.75,4.61],[4.75,1.21]]]
function route(p,part,k){
  const points=k?lanes[1]:p.wait?[lanes[0][0],[-2.8,1.21],lanes[0][1]]:lanes[0]
  const legs=[]
  let clock=0,length=0
  const add=(step,duration)=>legs.push({...step,start:clock,end:clock+=duration})
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],d=Math.hypot(b[0]-a[0],b[1]-a[1])
    const v=Math.min(p.speed,Math.sqrt(p.accel*d)),rise=v/p.accel
    const heading=Math.atan2(a[1]-b[1],b[0]-a[0])
    if(k)add({a,from:legs.at(-1)?.heading||0,heading,action:'turn'},.8)
    if(!k&&i===2)add({a,heading,action:'wait'},p.wait)
    add({a,b,heading,v,rise,d,length,action:'move'},rise+d/v)
    length+=d
  }
  if(k)add({a:points.at(-1),from:legs.at(-1).heading,heading:0,action:'turn'},.8)
  return {legs,length,travel:clock,ratio:p.accel/.6,...timeMap([.105,.272,.698,.74,1],[3,6,clock,1,8])}
}
export function vehicleAt(p,f){
  const t=clamp(f)*p.travel
  const l=p.legs.find(v=>v.end>=t)||p.legs.at(-1)
  const {a,b,heading,action,d,rise,v}=l,dt=t-l.start,remain=l.end-t
  if(!b)return {x:a[0],z:a[1],heading:action==='turn'?lerp(l.from,heading,dt/(l.end-l.start)):heading,
    distance:p.legs.filter(v=>v.end<=l.start&&v.d).reduce((s,v)=>s+v.d,0),speed:0,action,remain}
  const dist=dt<rise?.5*p.accel*dt*dt:remain<rise?d-.5*p.accel*remain*remain:v*(dt-rise/2)
  return {x:lerp(a[0],b[0],dist/d),z:lerp(a[1],b[1],dist/d),distance:l.length+dist,heading,
    speed:Math.min(v,dt*p.accel,remain*p.accel),action,remain}
}

// Each pair spans two opposing eighths of the ring. A cooling index compares
// residual exposure at adjacent segments. It is not a temperature prediction.
function welding(p,part,k){
  const order=k?[0,2,1,3]:[0,1,2,3],weldTime=974*Math.PI/4/p.speed
  const voltage=28,energy=p.current*voltage/p.speed/1000,ratio=energy/(268*voltage/8000)
  const jobs=[]
  let clock=0,peak=0
  for(const n of order){
    const prev=jobs.at(-1)
    const index=prev?Math.abs(n-prev.n-1)*2:0
    const gap=prev&&k?index+p.pause:0
    const start=clock+gap
    const residual=jobs.reduce((sum,j)=>sum+(Math.abs(j.n-n)%2?Math.exp(-(start-j.end)/90):0),0)
    peak=Math.max(peak,residual*ratio)
    jobs.push({n,residual:residual*ratio,start,end:start+weldTime,from:prev?prev.n+1:0,turn:clock,index})
    clock=start+weldTime
  }
  return {jobs,energy,ratio,peak,arcTime:clock,...timeMap([.121,.27,.81,1],[21,12,clock,25])}
}
export function weldAt(p,f){
  const t=clamp(f)*p.arcTime
  const job=p.jobs.find(j=>t<=j.end)||p.jobs.at(-1)
  const progress=clamp((t-job.start)/(job.end-job.start))
  const turning=t<job.start
  const turn=job.index?clamp((t-job.turn)/job.index):1
  const pos=turning?lerp(job.from,job.n,turn*turn*(3-2*turn)):job.n+progress
  return {job,progress,turning,t,pos,completed:p.jobs.map(j=>clamp((t-j.start)/(j.end-j.start)))}
}
function coating(p,part,k){
  const passes=k+1,ratio=passes*p.flow/100*.4/p.speed
  // Editorial compression keeps the spray pass visible while shortening oven dwell.
  const playback=timeMap([.168,.61,.896,1],[2.856,7.514*passes*.4/p.speed,4.862,1.768*p.dwell/150])
  return {passes,ratio,playback,...timeMap([.168,.61,.896,1],[12,passes*3.96/p.speed,16,p.dwell])}
}
function assembly(p,part,k){
  const sites=k?[1,2,3,4,5,6]:[1,3,5],fault=p.offset>2,hold=fault&&!sites.includes(4)
  const correction=fault&&!hold?90+p.check:0
  const inspect=sites.length*p.check+24
  return {sites,hold,correction,inspect,ratio:sites.length/6,
    ...timeMap([.245,.492,.675,.732,.845,.93,1],[150,2.125*60/p.lift,2.669*60/p.lift,40,inspect,correction+5,hold?1:20])}
}
const calculate=[null,cutting,route,welding,coating,assembly]
export function evaluate(i,p,part){
  if(!i)return null
  const variants=[0,1].map(k=>({...p,...calculate[i](p,part,k),k,i}))
  const fastest=variants[0].total<=variants[1].total?0:1
  const picked=variants[p.choice<0?fastest:p.choice]
  return {...picked,variants,fastest,i}
}
export function previewPhase(p){
  if(p.i===1)return .205
  if(p.i===2){
    const wait=p.legs.find(l=>l.action==='wait')
    return .272+.426*(wait?(wait.start+wait.end)/2/p.travel:.5)
  }
  if(p.i===3)return .27+.54*(p.jobs[1].start+(p.jobs[1].end-p.jobs[1].start)*.58)/p.arcTime
  return p.i===4?.57:.846
}
