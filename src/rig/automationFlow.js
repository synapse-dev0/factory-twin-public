// Local simulation. Only the source order / engineering revision can receive a report.
import {currentStep,orderBy,replaceOrder,resolveOrder,stopOrder,activeOrders} from './factoryOrders.js'
import {chooseJob,projectOf,studyProject,done,dependencies,needed,taskKey} from './engineeringProjects.js'
import {adviceFor} from './designPolicy.js'
import {submitTeam} from './departmentTasks.js'
import {baseline,program,studyJoints} from './weldStudy.js'
import {recordOf,schedule} from './projectPlan.js'
import {defaults} from './simulation.js'

export const stations={
  CUT:['CT-L01','钢板自动上料|Plate loading','真空吸附确认|Vacuum confirmed','上料许可|Loading permit'],
  PREP:['PR-L02','下料件分拣与转运|Blank handling','抓取到位|Gripper closed','托盘就绪|Pallet ready'],
  WELD:['SF-W02','双机器人焊接|Dual robot welding','夹紧到位|Clamped','双枪退回|Both torches parked'],
  MILL:['MC-L01','机床上下料|Machine tending','主轴停止|Spindle stopped','机门开启确认|Door open'],
  PAINT:['PT-R01','喷涂与输送|Coating conveyor','输送定位|Carrier located','喷涂许可|Spray enabled'],
  FIT:['AS-L01','装调辅助搬运|Assembly handling','工装到位|Fixture ready','装配位空闲|Bay clear']
}
export function holdEquipment(e,id){
  const o=orderBy(e,id),step=currentStep(o)
  if(!o||!stations[step?.code]||o.recheck||o.hold||o.origin==='sheet'&&o.cursor<2)return e
  const next=stopOrder(e,id)
  if(next===e)return e
  const held=orderBy(next,id)
  return replaceOrder(next,{...held,hold:{...held.hold,owner:3,equipment:true,seq:held.history.length}})
}
export const issuesFor=e=>activeOrders(e).filter(o=>o.hold?.owner===3&&!(o.origin==='pilot'&&e.programs?.[o.i]?.phase==='failed'))
export function waitingForNC(e,p){
  if(!p.pilot||done(p,3))return false
  const record=recordOf(e,p.model)
  return record.phase==='assigned'&&!done(p,2)&&schedule(p.model,record).rows.find(r=>r.id===3)?.deps.includes(2)
}
export function automationTask(e,ref={},params=defaults){
  const o=ref.order&&orderBy(e,ref.order)
  if(ref.order&&(!o||!issuesFor(e).includes(o)))return null
  if(!o&&ref.model==null&&!ref.station)return null
  const p=o?.file||projectOf(ref.station?{}:e,ref.model??0,ref.job??0)
  if(!o&&!needed(p).includes(3))return null
  const r=studyProject(p,params),code=o?.hold.code||ref.station||'WELD',doc=o?.doc||r.part?.id
  const [station,label]=stations[code]
  const id=code==='WELD'&&doc!=='SF-SG'?doc+'-W01':station
  const offsets=currentStep(o)?.offsets||Array.from({length:4},(_,i)=>p.jaws?.[i]||0)
  const version=o?.version??p.version
  const key=JSON.stringify([code,o?.id,o?.history.length,r.key,doc,p.pilot,version,p.iteration,p.checked&~4,r.thick,r.L,r.W,offsets,p.paired,p.edgeDatum,p.spec,p.tech,p.afterWeld,p.support,p.diagonal])
  const locked=!o&&!ref.station&&done(p,3)
  const block=o||ref.station?null:adviceFor(e,p)?'等待产品研发部答复|Awaiting design response':
    dependencies(p,3).length?'等待工艺确认 · 仅可预演|Preview only · awaiting tooling':
    waitingForNC(e,p)?'顺序验证 · 等待套料编程部签发|Sequential · awaiting nesting':null
  return {key,id,r,doc,o,label,code,version,offsets,locked,block,ref,handling:code!=='WELD'}
}
export function setupFor(task){
  if(!task)return baseline
  const {r,offsets,o,handling}=task
  return {...baseline,clearance:o&&!handling?40:90,interlock:!o||!handling,parallel:!!r.p.parallel,
    span:handling?undefined:studyJoints(r).span,thick:r.thick,offsets,paired:r.p.paired,
    work:r.weld,handling:handling?task.code:null}
}
export function saveStudy(e,task,draft){
  return {...e,robotDrafts:{...e.robotDrafts,[task.key]:draft}}
}
export function deliverStudy(e,task,draft,params=defaults){
  const current=automationTask(e,task.ref,params)
  if(task.ref.station||!current||current.key!==task.key||current.block||current.locked)return e
  const {r,o,id,code}=current
  const cfg={...setupFor(current),...Object.fromEntries(['share','overlap','clearance','reverse','parallel','interlock','shift','delay'].filter(k=>k in draft).map(k=>[k,draft[k]]))}
  const plan=program(cfg)
  if(plan.issues.length)return e
  const report={station:id,code,version:current.version,cfg,seconds:plan.total,gap:plan.gap,waits:plan.waits}
  if(o){
    const cleared=resolveOrder(e,o.id,3)
    if(cleared===e)return e
    const next=orderBy(cleared,o.id)
    return replaceOrder(cleared,{...next,robotReports:[...o.robotReports||[],report],
      corrections:next.corrections.map((c,j)=>j!==next.corrections.length-1?c:{...c,report})})
  }
  const focus=chooseJob(e,r.model,r.p.job)
  const next=submitTeam(focus,{model:r.model,job:r.p.job,draft:{safe:true,parallel:!!cfg.parallel}},3,params)
  const signed=projectOf(next)
  if(!done(signed,3))return e
  const store=signed.pilot?'pilots':'projects',key=taskKey(r.model,r.p.job)
  return {...next,[store]:{...next[store],[key]:{...signed,robotReport:report}}}
}
