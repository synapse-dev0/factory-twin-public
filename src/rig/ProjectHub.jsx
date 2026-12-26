import {OrderTask} from './DepartmentDesk'
import {WorkbenchLink} from './DepartmentControls'
import React from 'react'
import {IconArrowRight,IconChevronRight,IconListCheck,IconHistory,IconChartBar,IconCalendarTime,IconChevronDown,IconCheck} from '@tabler/icons-react'
import {programs,programOrder,recordOf,schedule,life,batchOf,projectTab} from './projectPlan'
import {DepartmentRole} from './EngineeringOverview'
import {teamQueue,jobName} from './departmentTasks'
import {supplyMeasure} from './supplyMeasure'
import {studyProject,projectOf} from './engineeringProjects'
import {models} from './engineeringBatch'
import './projectPilot.css'

export function ProgramCards({ctx,selected,select}){
  const {engineering,tr}=ctx
  return <div className="pmCards">{programOrder.map(i=>{
    const r=recordOf(engineering,i),p=schedule(i,r),pending=r.phase==='failed'||r.blocked
    return <button key={i} aria-pressed={i===selected} onClick={()=>select(i)}>
      <span>{tr(programs[i].name)}<small>{tr(life[r.phase])}　·　{pending&&tr('原计划 |Plan ')}D+{p.finish}</small></span>
      <b data-late={p.late>0||pending}>{pending?tr('待复验|Recheck'):p.late>0?'+'+p.late+tr(' 天| d'):tr('按期|On time')}</b>
    </button>
  })}</div>
}
export function ProjectHome({ctx,visit,navigate,openHistory,study}){
  const {s,tr,set,engineering:e}=ctx
  const selected=s.lab.pmModel??2
  const files=programOrder.flatMap(m=>teamQueue(e,m,4).ready.filter(p=>!p.pilot))
  const select=i=>set(d=>({lab:{...d.lab,pmModel:i}}))
  const phase=recordOf(e,selected).phase
  const openTask=!['closed','sent','received','trial'].includes(phase)
  const go=()=>ctx.openPM(selected,projectTab(phase))
  return <>
    <div className="rdDepartment processEntry"><div className="prTools">
      <WorkbenchLink icon={IconCalendarTime} onClick={()=>go()} name={tr('项目管理工作台|Project management workbench')}
        description={tr('项目计划 · 工程变更 · 联合评审 · 试制跟踪|Schedules · Changes · Reviews · Pilot builds')}/>
    </div></div>
    <div className="prScroll rdOverviewBody processHome pmHome" id="department-controls">
      <h3>{tr('整机项目|Machine projects')}</h3>
      <ProgramCards {...{ctx,selected,select}}/>
      <OrderTask ctx={ctx} k={4}/>
      <section className="rdTaskList">
        <button className="rdPickTask" aria-expanded={!s.lab.tasksClosed} onClick={()=>set(d=>({lab:{...d.lab,tasksClosed:!d.lab.tasksClosed}}))}>
          <IconListCheck/>{tr('部门任务|Department tasks')}<small>{files.length+Number(openTask)}</small><IconChevronDown/></button>
        {!s.lab.tasksClosed&&<>
          <h4>{tr(openTask?'待本部门处理|Ready for this team':phase==='closed'?'项目复盘|Project history':'工厂试制跟踪|Plant pilot tracking')}</h4>
          <button className="pmMatter" onClick={go}>
            <span>{tr(programs[selected].subject)}<small>{programs[selected].doc} · {tr(life[phase])}</small></span><IconChevronRight/></button>
          {!openTask&&files.length>0&&<h4>{tr('待本部门处理|Ready for this team')}</h4>}
          {files.map(p=><button className="pmMatter" key={p.model+'-'+p.job} onClick={()=>visit(4,'review',false,null,{model:p.model,job:p.job})}>
            <span>{jobName(studyProject(p,s.p),tr)}<small>{tr(models[p.model])} · {tr('待联合评审|Review due')}</small></span><IconChevronRight/></button>)}
        </>}
      </section>
      <div className="rdDepartment"><DepartmentRole tr={tr} k={4} navigate={navigate}/></div>
      <div className="pmLinks">
        <button onClick={()=>visit(4,'portfolio',false,null,{model:selected,job:programs[selected].job})}><IconListCheck/>{tr('工程文件与签收|Files and receipts')}</button>
        {openHistory&&<button onClick={openHistory}><IconHistory/>{tr('交接记录|Handoffs')}</button>}
        {study&&<button onClick={()=>visit(4,'forecast',false,null,{model:0,job:0})}><IconChartBar/>{tr('产能与交期预评估 · 钻机|Capacity forecast · Rig')}</button>}
      </div>
    </div>
  </>
}
import {canCheck} from './projectBridge'
import {pilotId,orderBy} from './factoryOrders'
import {ExceptionTasks} from './FactoryLink'
export function ProjectTasks({ctx,k}){
  return <><ExceptionTasks ctx={ctx} k={k}/><PendingChecks ctx={ctx} k={k}/></>
}
function PendingChecks({ctx,k}){
  const {engineering:e,tr,pmAct}=ctx
  if(!e?.programs)return null
  return programOrder.map(i=>{
    const r=recordOf(e,i)
    if(r.phase!=='assigned'||!schedule(i,r).missing.includes(k))return null
    const row=schedule(i,r).rows.find(t=>t.id===k)
    if(k===1&&r.source===2&&canCheck(r,i,k)&&ctx.s.lab.fitCheck===i){
      const fit=supplyMeasure(studyProject(projectOf(e,i,programs[i].job),ctx.s.p),e)
      return <div key={i} className="pmTask"><b>{tr('回转马达 · 试装基准确认|Swing motor · Test fit')}</b>
        <small>{fit.id} / R{r.revision}　{tr('供货规格 A|Offer A')}</small>
        <small>{tr(fit.label)}　{tr('设计 |Design ')}{fit.design}　{tr('供货 |Offer ')}{fit.offer}</small>
        <small>{tr('以安装法兰端面定位，试装后检查贴合与回转干涉。|Locate from the flange face and check fit and rotational clearance.')}</small>
        <button disabled={!!fit.delta} onClick={()=>{pmAct(i,'check',{id:k});ctx.openPM(i,'review')}}>{tr('确认试装要求并回传|Confirm test fit and return')}</button>
      </div>
    }
    return <div key={i} className="pmTask">
      <b>{tr(programs[i].name)} · {tr(row.label)}</b>
      <small>{programs[i].doc} / R{r.revision}　{r.input?.from} → {r.input?.to}</small>
      <small>{tr(row.output)} · D+{row.end}</small>
      {canCheck(r,i,k)?<button onClick={()=>ctx.visitTeam(i,k)}>{tr('进入项目任务|Open project task')}<IconArrowRight/></button>:<small>{tr('等待前置验证|Waiting for prerequisites')}</small>}
      <button disabled={!canCheck(r,i,k)} onClick={()=>pmAct(i,'check',{id:k})}><IconCheck/>{tr('模拟完成并回传项目管理部|Simulate result and return')}</button>
    </div>
  })
}
export function PilotInbox({ctx,compact=false,shop=false}){
  const {engineering:e,tr,s,pmAct,openDesk,openPM,toPM}=ctx
  if(!e?.programs||s.lab||s.pmDesk)return null
  return programOrder.map(i=>{
    const r=recordOf(e,i),p=schedule(i,r),item=programs[i]
    const request=r.phase==='assigned'&&p.missing.includes(4)
    const checked=['assigned','review'].includes(r.phase)&&r.evidence.includes(4)
    if(!request&&!checked&&!['sent','received','trial','reported','failed','closed'].includes(r.phase))return null
    if(shop)return r.phase==='trial'?<button key={i} className="glass" onClick={()=>openPM(i,'pilot',true)}><IconCalendarTime/>{tr('样机试制|Pilot build')} · {item.id}</button>:null
    if(compact)return <button key={i} className="coordEntry active" onClick={()=>openDesk(2)}>
      <IconCalendarTime/><span><b>{tr('样机试制|Pilot build')} · {tr(models[i])}</b><small>{batchOf(i,r)}　{tr(request?'待核对齐套|Check kit':life[r.phase])}</small></span><IconChevronRight/></button>
    return <section key={i} className="mixOffice pmInbox">
      <div className="mixCaption"><strong>{tr('样机试制|Pilot build')} · {tr(models[i])}</strong><span>{tr(life[r.phase])}</span></div>
      <div className="mixMeta">{batchOf(i,r)} / R{r.revision}　{item.doc}　{r.input?.from} → {r.input?.to}</div>
      <p>{tr('试制数量 1 台 · 计划完成|One pilot · Planned finish')} D+{p.finish}　{tr('目标|Target')} D+{p.due}</p>
      <p>{tr(r.batch?'从下一批切换，当前在制品按已批准旧版执行。|Apply next lot. Retain approved current work.':'首件切换新版，隔离旧版件，按评审意见处理。|Use the new pilot revision. Segregate old stock for review.')}</p>
      {orderBy(e,pilotId(i,r))&&<button className="pmText" onClick={()=>ctx.followOrder(pilotId(i,r))}>{tr('查看工单与逐工序派工|Track and dispatch by operation')}<IconArrowRight/></button>}
      {checked?<p>{tr('齐套确认已反馈 · 等待联合评审放行|Kit confirmed · Pending release')}</p>:request?<button disabled={!canCheck(r,i,4)} className="pmPrimary"  onClick={()=>pmAct(i,'check',{id:4})}>{tr('模拟齐套核对并反馈|Simulate kit check')}</button>:
        r.phase==='sent'?<button className="pmPrimary" onClick={()=>pmAct(i,'accept')}>{tr('签收试制放行单|Accept pilot authorization')}</button>:
        ['received','trial'].includes(r.phase)?<button className="pmPrimary" onClick={()=>{pmAct(i,'start');openPM(i,'pilot',true)}}>{tr(r.phase==='trial'?'继续样机试制|Resume pilot':'派工并进入样机试制|Dispatch and run pilot')}<IconArrowRight/></button>:
        <p>{tr('装配偏差|Fit deviation')} {r.deviation} mm　·　{tr(r.phase==='failed'?'超限，已反馈项目管理部|Failed, sent for review':'合格，已回报|Passed and reported')}</p>}
      <button className="pmText" onClick={()=>toPM(i,true)}>{tr('返回项目管理工作台|Return to project')}<IconArrowRight/></button>
    </section>
  })
}
