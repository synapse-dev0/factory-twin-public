// The six shop visits are the middle-mast route and final fit of one RD serial.
// They confirm operations already budgeted in the weekly plan, never add a
// second order or book a second cutting sheet against the shared machines.
import {milestones} from './fulfilment.js'

export const defects=[
  '切割轮廓偏差|Cut profile deviation','坡口尺寸超差|Bevel out of tolerance',
  '焊缝待返修|Seam repair required','孔位偏差|Bore location error',
  '漆膜厚度不足|Thin coating','装调检测未通过|Commissioning failed'
]
export const remedies=[
  '复核刀路并补切|Check path and recut','修整坡口并复测|Rework and gauge bevel',
  '补焊并复检|Repair and inspect weld','复核基准并返修|Check datum and remachine',
  '补涂并复测|Recoat and recheck','重新装调并测试|Adjust and retest'
]
export function routeDates(week,unit){
  const by=key=>week.days.find(d=>d[key]>=unit)?.d
  const cut=by('cut'),finish=by('finished')
  return [cut,cut,by('welded'),finish,finish,week.promise.rows[unit-1]?.finish]
}
export function jobFor(s,unit=s.unit){
  const job=s.floorOrders?.[unit]
  const index=job?.reports.length??0
  const dates=routeDates(s.meeting?.observed??s.appliedWeek,unit)
  const linked=Object.values(s.engineering?.factory?.orders||{}).find(o=>o.unit===unit&&!o.cancelled&&o.cursor<o.route.length)
  const hold=s.appliedWeek.holds.find(h=>h.unit===unit&&(h.index===4||index===5))
  const planned=dates[index]
  const day=Math.max(s.day||1,job?.reports.at(-1)?.day||1,planned||1)
  const ready=unit>=1&&!!planned&&!linked&&!hold&&!s.changed&&!job?.blocked&&unit<=s.appliedWeek.total
  return {job,index,planned,dates,day,linked,hold,ready}
}
export function launchJob(s){
  const {index,day,ready}=jobFor(s)
  if(!ready)return null
  const task={unit:s.unit,version:s.version,stage:index,day}
  const existing=s.floorOrders[s.unit]||{unit:s.unit,reports:[]}
  return {floorTask:task,day,floorOrders:{...s.floorOrders,[s.unit]:{...existing,task}}}
}
// Reject stale callbacks after an order, plan or operation switch.
export function reportJob(s,task,failed=false){
  if(!task||task!==s.floorTask||task.version!==s.version||task.stage!==s.stage||
    task.unit!==s.unit||(!failed&&s.u<1))return null
  const job=s.floorOrders[task.unit]
  if(job?.task!==task||job.blocked||job.reports.length!==task.stage)return null
  const next=failed?{...job,review:null,blocked:true,recheck:false,failures:(job.failures||0)+1}:
    {...job,review:null,recheck:false,reports:[...job.reports,{...task,rechecked:!!job.recheck,review:job.review}]}
  return {...s.floorOrders,[task.unit]:next}
}
export function releaseJob(orders,unit){
  const job=orders[unit]
  return !job?.blocked||job.review&&!job.review.confirmed?orders:{...orders,[unit]:{...job,blocked:false,recheck:true}}
}
// Retain the issued targets. A hold removes only the affected serial from
// projected receipts until reinspection. Do not count a report as extra output.
export function projectedReceipts(week,orders,p){
  const changes=Object.values(orders).filter(j=>j.unit<=week.total&&
    (j.blocked||j.recheck||j.reports.length))
  if(!changes.length)return week.promise
  const days=week.days.map(d=>({...d,fitted:[...d.fitted]}))
  for(const j of changes){
    const end=j.reports.at(-1)?.day
    for(const day of days){
      if(j.blocked||j.recheck||day.d<end)day.fitted=day.fitted.filter(n=>n!==j.unit)
      else if(j.reports.length===6&&!day.fitted.includes(j.unit))day.fitted.push(j.unit)
      day.assembled=day.fitted.length
    }
  }
  return milestones(days,week.total,p,week.teams)
}

// Same owner map as CUT / PREP / WELD / MILL / PAINT / FIT. A weekly
// dispatch already consumes capacity, so escalation never adds a second order.
export const shopOwners=[2,1,3,1,1,0]
export function requestReview(orders,unit){
  const job=orders[unit]
  if(!job?.blocked||job.review||!job.task)return orders
  const {version,stage}=job.task
  if(stage!==job.reports.length)return orders
  const review={id:'RD-'+String(unit).padStart(3,'0')+'/R'+version+'-S'+(stage+1)+'-'+job.failures,unit,
    version,stage,owner:shopOwners[stage],remedy:remedies[stage]}
  return {...orders,[unit]:{...job,review}}
}
export function confirmReview(orders,ref,owner){
  const j=orders[ref.unit]
  if(!j?.blocked||j.review?.id!==ref.id||j.review.owner!==owner||j.review.confirmed)return orders
  return {...orders,[ref.unit]:{...j,review:{...j.review,confirmed:true}}}
}
