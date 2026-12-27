import React from 'react'
import {IconArrowRight,IconAlertTriangle,IconChevronRight,IconCheck} from '@tabler/icons-react'
import {dateOf,codeOf} from './horizon'
import {stages} from './simulation'
import {departmentsPM} from './projectPlan'
import {jobFor,defects,remedies,releaseJob,requestReview,confirmReview,shopOwners} from './shopExecution'

const rev=n=>'R'+String(n).padStart(2,'0')
const label=(job,tr)=>job.blocked?tr(defects[job.reports.length]):job.reports.length===6?tr('已装调|Fitted'):
  tr(stages[job.reports.length])+' · '+tr(job.recheck?'待复验|Retest':'待报工|Open')
export function FloorStatus({ctx,meeting=false}){
  const {s,tr,set,openDesk}=ctx
  if(!s.reported||(!s.meeting?.observed&&!Object.keys(s.floorOrders||{}).length))return null
  const jobs=Object.values(s.floorOrders||{}).filter(j=>j.unit<=s.appliedWeek.total)
  const held=jobs.filter(j=>j.blocked||j.recheck)
  const m=s.meeting,baseline=m?.observed?m.choices[m.choice].week:s.appliedWeek
  const diff=s.reported.received-baseline.promise.received
  if(meeting)return held.map(j=>{
    const i=j.reports.length
    return <div className="jobAlert" key={j.unit}>
      <b>{codeOf(j.unit)} · {tr(defects[i])}</b>
      <p>{tr(stages[i])} · {tr(remedies[i])}</p>
      <p>{tr('批次按期签收 · 目标 / 回报后预测|On time · target / forecast')}　{baseline.promise.received} / {s.reported.received}</p>
      {j.blocked&&!j.review?.confirmed&&<button onClick={()=>{
        set(d=>({floorOrders:requestReview(d.floorOrders,j.unit)}))
        ctx.reviewTrip(j.unit,shopOwners[i])
      }}>{tr(j.review?'继续工程复核|Resume review':'申请工程复核|Request review')} · {tr(departmentsPM[shopOwners[i]])} ↗</button>}
      {j.review?.confirmed&&<p>✓ {j.review.id}　{tr(j.review.remedy)}</p>}
      <button disabled={j.review&&!j.review.confirmed} onClick={()=>{
        set(d=>({unit:j.unit,day:j.task.day,floorOrders:releaseJob(d.floorOrders,j.unit)}))
        openDesk(2)
      }}>{tr(j.blocked?'安排返修并转调度|Assign rework':'前往调度复验|Go to retest')}<IconChevronRight/></button>
    </div>
  })
  const focus=held[0]??jobs.find(j=>j.unit===s.unit)??jobs.at(-1)
  const row=focus&&s.reported.rows[focus.unit-1]
  return <div className={'jobAlert'+(held.length||diff<0?'':' stable')}>
    <b>{tr('按期签收 · 目标 / 回报后预测|On time · target / forecast')}　{baseline.promise.received} / {s.reported.received}</b>
    {m?.observed&&<button onClick={()=>openDesk(3)}>{m.revision} · {tr(m.passed&&m.resolved?'会商已达标|Target met':'查看会商偏差|Review variance')}<IconChevronRight/></button>}
    {focus&&<button onClick={()=>{set({unit:focus.unit,day:focus.task.day});openDesk(focus.blocked?3:2)}}>
      {codeOf(focus.unit)} · {label(focus,tr)}　{focus.reports.length}/6<IconChevronRight/></button>}
    {row&&focus.reports.length===6&&<p>{tr('装调报工 / 预计发运 / 预计签收|Fitted / ship / receipt')}　{[focus.reports.at(-1).day,row.ship,row.receipt].map(d=>d?dateOf(d):'—').join(' / ')}</p>}
  </div>
}
export function OrderDispatch({ctx}){
  const {s,tr,set,runFloorJob,openDesk,followOrder}=ctx
  const {job,index,dates,day,ready,linked,hold}=jobFor(s)
  const select=unit=>set({unit,trialUnit:null})
  return <div className="jobSheet">
    <div className="coordCaption">{tr('工单派工与报工|Dispatch & reports')}<span>{tr('中桅杆 → 主机装调|Mast → final fit')}</span></div>
    <div className="coordPicker">
      <select aria-label={tr('选择派工工单|Dispatch order')} value={s.unit} onChange={e=>select(+e.target.value)}>
        {s.week.promise.rows.map(({unit})=><option key={unit} value={unit}>{codeOf(unit)}{s.floorOrders[unit]?' · '+label(s.floorOrders[unit],tr):''}</option>)}
      </select>
      <button onClick={()=>openDesk(0)}>{tr('核对备料|Check parts')}</button>
    </div>
    <div className="jobStages">{stages.map((name,i)=><span key={name} className={i<index?'ok':i===index?'now':''}>
      <small>{tr(name)}</small>
      <code>{i<index?'✓ '+dateOf(job.reports[i].day):dates[i]?dateOf(dates[i]):'—'}</code>
    </span>)}</div>
    {job&&<details><summary>{tr('报工记录|Report history')} · {index}/6</summary>
      <p>{tr('✓ 为报工日期，其他为预计日期。|Checked dates are reports. Others are forecasts.')}</p>
      {job.reports.map(r=><div className="lineText" key={r.stage}>{tr(stages[r.stage])}<span>{rev(r.version)} · {dateOf(r.day)} · {tr(r.rechecked?'复验合格|Rechecked':'合格|Passed')} {r.review?.id}</span></div>)}
      {!!job.failures&&<p>{tr('累计异常|Holds')} · {job.failures}</p>}</details>}
    {ready&&day>dates[index]&&<p className="coordNote">{tr('晚于原计划，按所选日期模拟补工并更新签收预测。|Late work · reporting on the selected date updates receipts.')}</p>}
    {ready&&day!==s.day&&<p className="coordNote">{tr('受上道工序或备料约束，最早可派工日|Earliest date after preceding work and kits')} · {dateOf(day)}</p>}
    {index===6?<button className="coordLink" onClick={()=>openDesk(1)}><IconCheck/>{tr('装调已报工 · 查看交付|Fitted · review delivery')}<IconArrowRight/></button>:
    s.changed?<p className="coordWarning">{tr('模拟状态下不派工。请先应用或撤销调整。|Apply or revert the trial before dispatch.')}</p>:
    linked?<button className="coordLink" onClick={()=>followOrder(linked.id,'route',true)}>{tr('继续关联工单|Resume linked order')} · {linked.id}<IconChevronRight/></button>:
    job?.blocked?<button className="coordLink" onClick={()=>openDesk(3)}>{tr(defects[index])} · {tr('去会商|Review hold')}<IconChevronRight/></button>:
    !ready?<button className="coordLink" onClick={()=>openDesk(hold||index===5?0:1)}>{tr(hold||index===5?'缺件等待 · 核对缺件|Review missing items':'本周未排入此工序 · 调整计划|Unscheduled · review plan')}<IconChevronRight/></button>:
    <button className="jobLaunch" onClick={runFloorJob}>{tr(job?.recheck?'返修复验|Retest':job?.task?.stage===index?'继续执行|Resume':'派工至|Dispatch to')}{' '}{tr(stages[index])} · {dateOf(day)}<IconArrowRight/></button>}
  </div>
}
export function JobHud({ctx}){
  const {s,tr,runFloorJob,backToDesk,reportFloorJob}=ctx
  const {job,index,ready,day}=jobFor(s)
  const done=index>s.stage
  return <div className="glass jobHud">
    <div><b>{tr(stages[s.stage])} · {s.stage+1} / 6</b><span>{tr(done?'已报工|Reported':job.recheck?'返修复验|Retest':'模拟执行|Simulation')}</span></div>
    {done?<>
      <p>{codeOf(s.unit)} · {dateOf(s.day)} · {tr('合格记录已回传制造办公室|Passed · reported to plant office')}</p>
      {ready?<button className="jobLaunch" onClick={runFloorJob}>{tr('转入|Next')} {tr(stages[index])} · {dateOf(day)}<IconArrowRight/></button>:
        <button className="jobLaunch" onClick={()=>backToDesk(index===6?1:2)}>{tr(index===6?'返回计划核对交付|Review delivery':'返回调度核对条件|Check constraints')}<IconArrowRight/></button>}
    </>:<>
      <p>{tr(job.recheck?remedies[index]:'完成本工序模拟后确认合格，或上报异常暂停流转。|Finish the simulation to report a pass, or flag a hold.')}</p>
      <button className="jobLaunch" disabled={s.u<1} onClick={()=>reportFloorJob()}>{tr(job.recheck?'复验合格并报工|Pass recheck':'合格报工|Report pass')} · {Math.floor(s.u*100)}%</button>
      <button className="jobFail" onClick={()=>reportFloorJob(true)}><IconAlertTriangle/>{tr('上报异常|Report hold')} · {tr(defects[index])}</button>
    </>}
  </div>
}
export function ShopInbox({ctx}){
  const {s,tr,set,backToDesk}=ctx
  const job=Object.values(s.floorOrders||{}).find(j=>j.reports.length===s.stage&&j.unit<=s.appliedWeek.total)
  if(!job)return null
  return <button className="glass" onClick={()=>{set({unit:job.unit,day:job.task.day});backToDesk(job.blocked?3:2)}}>
    {codeOf(job.unit)} · {tr(job.blocked?'待协调|Held':'查看派工|Dispatch')}<IconChevronRight/></button>
}

export function WeeklyReview({ctx,k}){
  const {s,tr,set}=ctx
  return Object.values(s.floorOrders||{}).filter(j=>j.blocked&&j.review?.owner===k).map(({review:r})=>
    <div className="pmTask" key={r.id}>
      <b>{tr('制造办公室 · 工序复核|Plant · Process review')} · {r.id}</b>
      <small>{tr(stages[r.stage])} · {tr(defects[r.stage])}</small>
      <p>{tr(r.remedy)}</p>
      {!r.confirmed?<button onClick={()=>set(d=>({floorOrders:confirmReview(d.floorOrders,r,k)}))}>{tr('确认整改要求并回传|Send corrective instruction')}</button>:
      <button onClick={()=>ctx.reviewTrip(r.unit,null)}>{tr('返回中央会议桌安排复验|Return to reinspection')} ↗</button>}
    </div>)
}
