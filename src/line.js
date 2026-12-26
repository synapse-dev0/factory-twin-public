import {evaluate,vehicleAt} from './process.js'

// Open-loop, deterministic line. A sheet is a truck kit, released as two
// pallets. Each resource is reserved until the corresponding event completes.
export const shift=8*3600
export const resources={cnc:3,fleet:1,prep:150,orders:60}
export const origin=[-80,25.9],dock=[-5,24.6],destination=[-16.77,-18.6]
const entry=[dock[0]-4.75,dock[1]+1.21],exit=[dock[0]+4.75,dock[1]+1.21]
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
export const returnPath=[destination,[-42,-18.6],[-42,25.9],origin]
function leg(a,b,agv){
  const d=distance(a,b),v=Math.min(agv.speed,Math.sqrt(agv.accel*d)),rise=v/agv.accel
  return {a,b,d,rise,v,duration:rise+d/v}
}
function transit(agv){
  const inbound=leg(origin,entry,agv),outbound=leg(exit,destination,agv)
  const empty=returnPath.slice(1).map((b,i)=>leg(returnPath[i],b,agv))
  const loaded=inbound.duration+agv.total+outbound.duration
  return {inbound,outbound,empty,loaded,total:loaded+empty.reduce((n,l)=>n+l.duration,0)}
}
function position(l,t){
  const r=l.duration-t
  const d=t<l.rise?t*t*l.v/(2*l.rise):r<l.rise?l.d-r*r*l.v/(2*l.rise):l.v*(t-l.rise/2)
  return l.a.map((a,i)=>a+(l.b[i]-a)*d/l.d)
}
export function carrierAt(line,trip,now){
  const {inbound,outbound,empty}=line.road,m=line.models[2]
  let t=now-trip.start
  if(t<0||now>=trip.end)return origin
  if(t<9)return origin
  t-=9
  if(t<inbound.duration)return position(inbound,t)
  t-=inbound.duration
  if(t<m.travel){
    const p=vehicleAt(m,t/m.travel)
    return [dock[0]+p.x,dock[1]+p.z]
  }
  t-=m.travel
  if(t<outbound.duration)return position(outbound,t)
  if(now<trip.done)return destination
  t=now-trip.done
  for(const l of empty){
    if(t<l.duration)return position(l,t)
    t-=l.duration
  }
  return origin
}

function pool(count){
  const available=Array(count).fill(0)
  return (ready,seconds,id)=>{
    const free=Math.min(...available),machine=available.indexOf(free)
    const start=Math.max(free,ready),end=start+seconds
    available[machine]=end
    return {id,ready,start,end,machine}
  }
}
function queueStats(events){
  let peak=0,at=0,maxWait=0,id=0
  const changes=[]
  for(const e of events){
    const wait=e.start-e.ready
    if(wait<=1e-7)continue
    if(wait>maxWait){maxWait=wait;id=e.id}
    changes.push([e.ready,1],[e.start,-1])
  }
  const series=[[0,0]]
  let q=0
  for(const [time,delta] of changes.sort((a,b)=>a[0]-b[0]||a[1]-b[1])){
    q+=delta
    series.push([time,q])
    if(q>peak){peak=q;at=time}
  }
  return {peak,at,maxWait,id,series}
}
export function simulate(plan,plans,config=resources){
  if(!plan.valid)throw RangeError('Sheet overflow')
  const {cnc,fleet,prep,orders}=config
  const pieces=plan.parts.map(part=>evaluate(1,plans[1],part))
  const models=plans.map((p,i)=>i>1?evaluate(i,p):null)
  const road=transit(models[2])
  const firstRow=pieces.slice(0,3).reduce((s,m)=>s+m.total,0)
  const cutTime=pieces.reduce((s,m)=>s+m.total,0)
  const pace=[prep,cutTime/cnc,2*road.total/fleet,...models.slice(3).map(m=>m.total)]
  const cells=pace.map((_,i)=>pool(i===1?cnc:i===2?fleet:1))
  const lanes=pace.map(()=>[])
  const jobs=Array.from({length:orders},(_,j)=>{
    const id=j+1,nest=cells[0](0,prep,id),cut=cells[1](nest.end,cutTime,id)
    lanes[0].push(nest);lanes[1].push(cut)
    return {id,steps:[nest,cut,null],pallets:[]}
  })
  const requests=jobs.flatMap(job=>[job.steps[1].start+firstRow,job.steps[1].end].map((ready,row)=>({job,ready,row})))
  for(const {job,ready,row} of requests.sort((a,b)=>a.ready-b.ready||a.job.id-b.job.id)){
    const trip=cells[2](ready,road.total,job.id)
    trip.done=trip.start+road.loaded
    trip.row=row
    job.pallets.push(trip)
    lanes[2].push(trip)
  }
  const byKit=jobs.slice().sort((a,b)=>a.pallets[1].done-b.pallets[1].done)
  for(const job of byKit){
    let ready=job.pallets[1].done
    for(const i of [3,4,5]){
      const e=cells[i](ready,models[i].total,job.id)
      lanes[i].push(e)
      job.steps[i]=e
      ready=e.end
    }
    job.release=models[5].hold?null:ready
  }
  const releases=byKit.map(j=>j.release).filter(t=>t!=null)
  const end=lanes[5].at(-1).end
  const queues=lanes.map(queueStats)
  const starved=lanes[3].slice(1).reduce((s,e,i)=>s+Math.max(0,e.start-lanes[3][i].end),0)
  return {jobs,config,plan,road,models,pieces,pace,lanes,queues,releases,end,starved,
    output:releases.filter(t=>t<=shift).length,first:releases[0],last:releases.at(-1),
    limit:pace.indexOf(Math.max(...pace))}
}
export function readLine(line,now){
  const cells=line.lanes.map((lane,i)=>{
    const active=[],waiting=[]
    let done=0
    for(const e of lane){
      if(e.end<=now)done++
      else if(e.start<=now)active.push(e)
      else if(i&&e.ready<=now)waiting.push(e)
    }
    return {active,waiting,done}
  })
  const partial=line.jobs.filter(job=>job.pallets[0].done<=now&&job.pallets[1].done>now).length
  const released=line.releases.filter(t=>t<=now).length
  return {now,cells,released,partial,held:cells[5].done-released}
}
export function duration(s){
  if(s==null)return '—'
  const t=Math.round(Math.abs(s))
  return [Math.floor(t/3600),Math.floor(t/60)%60,t%60].map(v=>String(v).padStart(2,'0')).join(':')
}
