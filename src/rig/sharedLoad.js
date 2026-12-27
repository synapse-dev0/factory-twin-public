// A slot is one simulated working minute. These are the minutes available
// for linked orders inside each 480 min shift shared with the rolling plan.
export const strategyLabels=['按接单顺序|First received','交期优先|Due date first','交期优先 + 加班|Due date + overtime']
export const availableMinutes=[75,60,42,64,52,80,55]
export const lanes=['切割机|Cutter','坡口工位|Prep','焊接工位|Welding','机加工位|Machining','涂装线|Paint','装调台|Assembly','物流与检验|Logistics & QC']
const lane=step=>['STOCK','SORT','PICK','BUF','GATE','QC','KIT','FIRST','IPQC','OUT'].includes(step.code)?6:step.stage
const days=m=>Math.max(1,Math.ceil(m/480))
function reserve(calendar,at,minutes,limit){
  let cursor=at,rest=minutes,start=null
  const slots=[]
  while(rest>0){
    const d=Math.floor(cursor/480)
    const begin=d*480,end=begin+limit
    const blocked=(calendar[d]??=[]).sort((a,b)=>a[0]-b[0])
    let left=Math.max(cursor,begin)
    for(const [a,b] of [...blocked,[end,end]]){
      if(left>=end)break
      const n=Math.min(rest,Math.max(0,a-left))
      if(n>0){
        start??=left
        slots.push({d,minutes:n})
        blocked.push([left,left+n])
        rest-=n;cursor=left+n
        if(!rest)break
      }
      left=Math.max(left,b)
    }
    if(rest)cursor=begin+480
  }
  return {from:start,to:cursor,slots}
}
export function scheduleLoad(factory={},mode=factory.policy||0){
  const orders=Object.values(factory.orders||{}).filter(o=>!o.cancelled&&o.cursor<o.route.length)
  const caps=availableMinutes.map((v,k)=>v+(mode===2?(k===5?70:32):0))
  const calendars=caps.map(()=>[]),usage=Array.from({length:7},()=>caps.map(()=>0))
  const results={},holds=[],ready={}
  if(mode)orders.sort((a,b)=>a.due-b.due)
  if(orders.some(o=>o.priority))orders.sort((a,b)=>Number(!!b.priority)-Number(!!a.priority))
  for(const order of orders){
    let time=(order.defer||0)*480,wait=0,peak=0,bottleneck=null
    const tasks=[]
    if(order.quarantine||order.hold||order.recheck){
      if(order.unit)holds.push({index:order.part.index,unit:order.unit})
      results[order.id]={tasks,paused:true,late:null,finish:null}
      continue
    }
    for(const step of order.route.slice(order.cursor)){
      const k=lane(step)
      const corrected=step.code==='WELD'&&order.robotReports?.filter(a=>a.code==='WELD').at(-1)
      const minutes=corrected?Math.ceil(corrected.seconds*Math.ceil(order.qty/(corrected.cfg.parallel?2:1))/60):step.code==='WELD'&&order.doc==='SF-SG'&&factory.weld&&!order.card?Math.ceil(factory.weld.seconds*order.qty/60):step.minutes
      const t=reserve(calendars[k],time,minutes,caps[k])
      // Only count waiting inside a work window, not the remainder of a shift
      // already reserved for the standard production plan.
      const free=reserve([],time,minutes,caps[k])
      const elapsed=v=>Math.floor(v/480)*caps[k]+Math.min(v%480,caps[k])
      const delay=Math.max(0,elapsed(t.to)-elapsed(free.to))
      if(delay>peak){peak=delay;bottleneck=k}
      wait+=delay
      for(const slot of t.slots)if(usage[slot.d])usage[slot.d][k]+=slot.minutes
      time=t.to
      tasks.push({code:step.code,k,minutes,day:days(time),from:t.from,to:t.to,delay})
    }
    const finish=days(time),late=Math.max(0,finish-order.due)
    results[order.id]={tasks,wait,bottleneck,finish,late}
    if(order.unit)ready[order.unit]=Math.max(ready[order.unit]||0,finish)
  }
  const values=Object.values(results)
  const cost=usage.reduce((v,row)=>v+row.reduce((sum,m,k)=>sum+Math.max(0,m-availableMinutes[k])*6,0),0)
  return {mode,orders,usage,caps,results,cost,ready,holds,weld:factory.weld,
    blocked:values.filter(v=>v.paused).length,late:values.filter(v=>v.late>0).length,
    wait:values.reduce((n,v)=>n+(v.wait||0),0),delay:values.reduce((n,v)=>n+(v.late||0),0)}
}
export function attachLoad(p,load){
  if(!load)return p
  return {...p,joint:load,tickets:[...(p.tickets||[]),...load.holds]}
}
