// A conference works on a private scenario until the user issues a revision.
// Use the plant's own rolling schedule, outstanding receipts and transport
// reservations for every alternative, including the shift feedback run.
import {evaluateWeek} from './horizon.js'

export const desks=[
  '物料准备|Materials','生产计划与交付|Planning & delivery',
  '班组与设备调度|Teams & dispatch','生产异常协调|Exception response'
]
export const issues=[
  {name:'滑轮架底座停机|Sheave base outage',short:'设备停机|Outage',team:'设备保障组|Maintenance',partner:'焊接班长|Weld lead',
    cause:'底座支线停机，另外两条支线需等待合流。|Two branches must wait for the base line.',
    action:'检修并确认复机|Repair and restart',verify:'确认设备复机及首件检查结果|Check restart and first-off inspection',
    field:'每班停机|Downtime per shift',unit:'分钟|min',max:450,step:30,value:300,
    read:s=>s.p.frameStop,change:n=>({p:{frameStop:n}})},
  {name:'动力头来料延迟|Rotary drive delay',short:'来料延迟|Supply delay',team:'物料计划组|Material planning',partner:'仓储配送组|Warehouse',
    cause:'动力头到货推迟，整机等待零件备齐。|Missing drives delay final assembly.',
    action:'协调供应商按期到货|Restore supply dates',verify:'核实到货日期与工位收料|Check delivery and line receipt',
    field:'到货延迟|Inbound delay',unit:'天|d',max:7,step:1,value:5,
    read:s=>s.option.late,change:n=>({option:{late:n}})},
  {name:'焊接返工增加|Extra weld rework',short:'质量返工|Rework',team:'质量工程组|Quality',partner:'焊接班长|Weld lead',
    cause:'返工占用焊接工时，压缩新工单产能。|Rework consumes welding hours needed for new orders.',
    action:'调整工艺并复检|Correct and inspect',verify:'核对返工工时与质量放行记录|Check rework hours and quality release',
    field:'每套返工增加工时|Extra weld effort',unit:'%|%',max:50,step:5,value:35,
    read:s=>s.p.lossModel?0:s.p.rework,change:n=>({p:{lossModel:false,rework:n}})}
]
export const phases=['研判影响|Review','方案比选|Compare','执行回报|Report','结果核验|Verify']
export const counts=w=>[w.days.at(-1).kits,w.output,w.promise.received]
export const metrics=['备齐|Ready','完工|Built','按期签收|On time']
export const delta=n=>n>0?'+'+n:String(n)

function scenario(s,id,value,extra=false){
  const patch=issues[id].change(value)
  const p={...s.p,...patch.p}
  const option={...s.option,...patch.option}
  if(extra)option.extra++
  return {value,extra,patch:patch.p||{},option,week:evaluateWeek(p,option)}
}

export function conference(s,id,value=issues[id].read(s)||issues[id].value){
  const event=issues[id]
  // If the shop has already recorded this interruption, compare with an
  // otherwise identical unaffected batch, not the interrupted plan twice.
  const existing=event.read(s)>0
  const before=existing?scenario(s,id,0).week:s.week
  const disrupted=scenario(s,id,value).week
  const choices=[{...scenario(s,id,0),label:event.action}]
  if(id===1){
    // Procurement can expedite shipments but cannot assign welders.
    if(value>1)choices.unshift({...scenario(s,id,value-1),label:'加急首批到货 · 缩短一天|Expedite by one day'})
    if(value>2)choices.unshift({...scenario(s,id,value-2),label:'分批调货 · 缩短两天|Split shipment · save two days'})
  }else if(before.teams<4){
    choices.unshift({...scenario(s,id,value,true),label:'仅增派焊接班组|Add weld team only'})
    choices.push({...scenario(s,id,0,true),label:id===0?'复机并增派班组|Restart + team':'复检放行并增派班组|Inspect + team'})
  }
  // Prefer fewer interventions on equal output. Never prescribe extra
  // staff when there are already four teams.
  const score=c=>c.week.promise.received*1000+c.week.output*5-Number(c.extra)-Number(c.value>0)
  const best=choices.reduce((a,c,i)=>score(c)>score(choices[a])?i:a,0)
  const impacted=before.promise.rows.filter((r,i)=>r.onTime&&!disrupted.promise.rows[i].onTime).map(r=>r.unit)
  return {id,value,existing,version:s.version,phase:0,choice:best,best,before,disrupted,choices,impacted,owner:0}
}

export function reportExecution(s,m,value){
  const target=m.choices[m.choice]
  const observed=scenario(m.issuedInputs||s,m.id,value).week
  const matched=counts(observed).every((n,i)=>n>=counts(target.week)[i])&&
    target.week.promise.rows.every((r,i)=>!r.onTime||observed.promise.rows[i].onTime)
  return {...m,phase:3,actual:value,observed,passed:matched&&value<=target.value,resolved:value===0}
}

// The table and its caption always describe the same two series. The wall
// displays continue to represent the working plan until dispatch.
export function comparison(s){
  const m=s.meeting
  if(!m)return [s.appliedWeek||s.week,s.week]
  if(m.phase===0)return [m.before,m.disrupted]
  const plan=m.choices[m.choice].week
  return m.phase===3?[plan,m.observed]:[m.disrupted,plan]
}

export const legends=[
  ['原计划|Original','异常后|Incident'],['异常后|Incident','试算|Scenario'],
  ['异常后|Incident','已下达|Issued'],['下达目标|Target','模拟回报|Reported']
]
export function seriesLabels(s){
  if(s.meeting?.phase===0&&s.meeting.existing)return ['无此异常|Unaffected','异常后|Incident']
  return s.meeting?legends[s.meeting.phase]:['正式排产|Active','当前预测|Forecast']
}

export function incidentOverview(s){
  const heldJobs=Object.values(s?.floorOrders||{}).filter(j=>j.blocked||j.recheck)
  const blocked=heldJobs.filter(j=>j.blocked).length
  const recheck=heldJobs.filter(j=>j.recheck).length
  const weldCase=s?.engineering?.weldCase||null
  const weldApplied=!!(weldCase?.report&&s?.engineering?.factory?.weld?.revision===weldCase.revision)
  const cases=s?.week?issues.map((event,id)=>{
    const value=event.read(s)||event.value
    const sim=conference(s,id,value)
    return {
      id,event,value,active:event.read(s)>0,
      beforeOutput:sim.before.output,afterOutput:sim.disrupted.output,
      builtLoss:Math.max(0,sim.before.output-sim.disrupted.output),
      beforeReceived:sim.before.promise.received,afterReceived:sim.disrupted.promise.received,
      receiptLoss:Math.max(0,sim.before.promise.received-sim.disrupted.promise.received),
      impactedCount:sim.impacted.length
    }
  }):[]
  return {cases,heldJobs,blocked,recheck,holds:heldJobs.length,weldCase,weldApplied,weldPending:!weldApplied}
}
