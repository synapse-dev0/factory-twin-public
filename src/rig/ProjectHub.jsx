import {WeeklyReview} from './ShopDispatch'
import {KitReview,ReleaseGate} from './ProductionTrace'
import {kitFor} from './supplyLedger'
import {OfficeWindow} from './ProjectEvidence'
import {OrderTask} from './DepartmentDesk'
import {WorkbenchLink} from './DepartmentControls'
import React from 'react'
import {IconArrowRight,IconChevronRight,IconListCheck,IconHistory,IconChartBar,IconCalendarTime,IconChevronDown,IconCheck} from '@tabler/icons-react'
import {programs,programOrder,recordOf,schedule,life,batchOf,projectTab,portfolioPM,departmentsPM} from './projectPlan'
import {DepartmentRole} from './EngineeringOverview'
import {teamQueue,jobName} from './departmentTasks'
import {supplyMeasure} from './supplyMeasure'
import {studyProject,projectOf} from './engineeringProjects'
import {models} from './engineeringBatch'
import './projectPilot.css'

export function ProgramCards({ctx,selected,select,items}){
  const {engineering,tr}=ctx
  const list=items||portfolioPM(engineering).sort((a,b)=>programOrder.indexOf(a.i)-programOrder.indexOf(b.i))
  return <div className="pmCards">{list.map(({i,r,p,issue,risk,closed})=>
    <button key={i} aria-pressed={i===selected} onClick={()=>select(i)}>
      <span>{tr(programs[i].name)}<small>{tr(life[r.phase])} · {tr('目标|Due')} D+{p.due} / {tr('预计|Est.')} D+{p.finish}</small>
        {items&&i===selected&&<small>{programs[i].id}　{tr(programs[i].subject)}</small>}</span>
      <b data-late={risk}>{r.stale?tr('待重排|Replan'):closed?'✓':issue?tr('待复验|Recheck'):r.cycleRisk?tr('耗时超标风险|Cycle risk'):p.late>0?'+'+p.late+tr(' 天| d'):tr('按期|On time')}</b>
    </button>)}</div>
}
export function ProjectHome({ctx,visit,navigate,openHistory,study}){
  const {s,tr,set,engineering:e}=ctx
  const items=portfolioPM(e),selected=s.lab.pmModel??items[0].i
  const files=programOrder.flatMap(m=>teamQueue(e,m,4).ready.filter(p=>!p.pilot))
  const select=i=>set(d=>({lab:{...d.lab,pmModel:i}}))
  const current=items.find(a=>a.i===selected)
  const {r,owner,next}=current
  const go=()=>ctx.openPM(selected,projectTab(r.phase))
  const stats=[['在研|Active',a=>!a.closed],['风险|Risks',a=>a.risk],['待评审|Reviews',a=>a.review],['试制中|Pilots',a=>a.r.phase==='trial']]
  return <>
    <div className="rdDepartment processEntry"><div className="prTools">
      <WorkbenchLink icon={IconCalendarTime} onClick={go} name={tr('项目管理工作台|Project management workbench')}
        description={tr(programs[selected].subject)+' · '+tr(next)}/>
    </div></div>
    <div className="prScroll rdOverviewBody processHome pmHome" id="department-controls">
      <div className="pmStats">{stats.map(([title,test],j)=><span key={title}>{tr(title)}<b data-risk={j===1&&items.some(test)}>{items.filter(test).length}</b></span>)}</div>
      <h3>{tr('整机项目 · 风险优先|Projects · Risks first')}</h3>
      <ProgramCards {...{ctx,selected,select,items}}/>
      <section className="rdTaskList">
        <button className="rdPickTask" aria-expanded={!s.lab.tasksClosed} onClick={()=>set(d=>({lab:{...d.lab,tasksClosed:!d.lab.tasksClosed}}))}>
          <IconListCheck/>{tr('部门任务|Department tasks')}<small>{programs[selected].id}</small><IconChevronDown/></button>
        {!s.lab.tasksClosed&&<>
        <h4>{tr(current.closed?'项目复盘|Project review':r.phase==='draft'||current.review?'待本部门处理|Ready for this team':'当前项目 · 下一步|Next action')}</h4>
        <button className="pmMatter" onClick={go}><span>{tr(next)}
        <small>{tr(departmentsPM[owner??(['trial','received','sent'].includes(r.phase)?4:5)])} · {tr(r.problem||current.p.rows.find(a=>a.id===owner)?.label||life[r.phase])}　R{r.revision}</small></span><IconChevronRight/></button>
        {selected===2&&r.phase==='draft'&&<button className="pmMatter" onClick={()=>{ctx.pmAct(2,'guide');ctx.openPM(2,'impact')}}><span>{tr('全流程演示 · 动臂加强板升级|Guided run · Boom upgrade')}<small>{tr('缺料调拨、插单会商、试制和量产切换|Shortage, coordination, pilot and rollout')}</small></span><IconArrowRight/></button>}
        <CutImpacts ctx={ctx} k={4} model={selected}/>
        </>}
      </section>
      <details className="pmArchive" open={files.length>0}>
        <summary>{tr('跨项目协同与工程评审|Other work & reviews')} · {tr('待审文件|Files')} {files.length}</summary>
        {files.map(p=><button className="pmMatter" key={p.model+'-'+p.job} onClick={()=>visit(4,'review',false,null,{model:p.model,job:p.job})}>
          <span>{jobName(studyProject(p,s.p),tr)}<small>{tr(models[p.model])} · {tr('待联合评审|Review due')}</small></span><IconChevronRight/></button>)}
        <OrderTask ctx={ctx} k={4}/>
        <div className="rdDepartment"><DepartmentRole tr={tr} k={4} navigate={navigate}/></div>
      </details>
      <details className="pmArchive"><summary>{tr('项目档案与交接|Records and handoffs')}</summary>
        <div className="pmLinks">
          <button onClick={()=>visit(4,'portfolio',false,null,{model:selected,job:programs[selected].job})}><IconListCheck/>{tr('工程文件与签收|Files and receipts')}</button>
          {openHistory&&<button onClick={openHistory}><IconHistory/>{tr('交接记录|Handoffs')}</button>}
          {study&&<button onClick={()=>visit(4,'forecast',false,null,{model:0,job:0})}><IconChartBar/>{tr('产能与交期预评估 · 钻机|Capacity forecast · Rig')}</button>}
        </div>
      </details>
    </div>
  </>
}
import {canCheck} from './projectBridge'
import {pilotId,orderBy,activeOrders,currentStep} from './factoryOrders'
import {ExceptionTasks} from './FactoryLink'
export function ProjectTasks({ctx,k}){
  return <><WeeklyReview ctx={ctx} k={k}/><CutImpacts ctx={ctx} k={k}/><ExceptionTasks ctx={ctx} k={k}/><PendingChecks ctx={ctx} k={k}/></>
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
        <button disabled={!!fit.delta} onClick={()=>{pmAct(i,'check',{id:k,manual:true});ctx.openPM(i,'review')}}>{tr('确认试装要求并反馈|Confirm test fit and return')}</button>
      </div>
    }
    return <div key={i} className="pmTask">
      <b>{tr(programs[i].name)} · {tr(row.label)}</b>
      <small>{programs[i].doc} / R{r.revision}　{r.input?.from} → {r.input?.to}</small>
      <small>{tr(row.output)} · D+{row.end}</small>
      {canCheck(r,i,k)?<button onClick={()=>ctx.visitTeam(i,k)}>{tr('进入项目任务|Open project task')}<IconArrowRight/></button>:<small>{tr('等待前置验证|Waiting for prerequisites')}</small>}
      <button disabled={!canCheck(r,i,k)} onClick={()=>pmAct(i,'check',{id:k})}><IconCheck/>{tr('模拟完成并反馈给项目管理部|Simulate result and return')}</button>
    </div>
  })
}
export function PilotInbox({ctx,compact=false,shop=false,desk=2}){
  const {engineering:e,tr,s,pmAct,openDesk,openPM,toPM}=ctx
  if(!e?.programs||s.lab||s.pmDesk)return null
  return programOrder.map(i=>{
    const r=recordOf(e,i),p=schedule(i,r),item=programs[i]
    const request=r.phase==='assigned'&&p.missing.includes(4)
    const checked=['assigned','review'].includes(r.phase)&&r.evidence.includes(4)
    const kit=desk===0&&(request||checked)?kitFor(e,i,s.p):null
    if(!request&&!checked&&!['sent','received','trial','reported','failed','closed'].includes(r.phase))return null
    if(shop)return r.phase==='trial'?<button key={i} className="glass" onClick={()=>openPM(i,'pilot',true)}><IconCalendarTime/>{tr('样机试制|Pilot build')} · {item.id}</button>:null
    if(!compact&&desk!==2){
      if(!['assigned','review','sent','received'].includes(r.phase)||desk===0&&!request&&!checked)return null
      const ready=r.evidence.includes(0)
      return <section key={i+'-'+r.revision} className="mixOffice pmInbox">
        <div className="mixCaption"><strong>{tr(item.focus)} · {tr(desk===0?'试制备料|Pilot kit':desk===1?'试制时间|Pilot window':'试制资源会商|Pilot coordination')}</strong><span>{item.id}</span></div>
        <p>{batchOf(i,r)} / R{r.revision} · {item.doc} · {r.input?.to}</p>
        {!ready?<p>{tr('等待设计确认|Waiting for design')}</p>:desk===0?<>
          <p>{tr(i===1?'核对供货规格、到货批次和安装接口|Check offer, delivery and interface':r.batch===2?'按整机起始序号核对新旧版物料|Check revision by unit serial':r.batch?'本批留用旧件，下批核对新版物料|Retain current lot. Check revised stock for next lot.':'隔离旧版件，核对新版材料与工装|Separate old stock. Verify material and tooling.')}</p>
          <KitReview ctx={ctx} i={i} kit={kit}/>
          {checked?<p>✓ {tr(r.results[4])}</p>:<button className="pmPrimary" disabled={!canCheck(r,i,4)||!!kit?.short||r.toolBusy} onClick={()=>pmAct(i,'check',{id:4,manual:true})}>{tr(canCheck(r,i,4)?'模拟备料检查并反馈|Confirm kit in simulation':'等待试装方案|Waiting for fit plan')}</button>}
          <button className="pmText" onClick={()=>openDesk(1)}>{tr('前往计划与交付|Check schedule')} ↗</button></>:<OfficeWindow ctx={ctx} i={i} meeting={desk===3}/>}
        <button className="pmText" onClick={()=>toPM(i,true)}>{tr('返回项目管理工作台|Return to project')} ↗</button>
      </section>
    }
    if(compact)return <button key={i} className="coordEntry active" onClick={()=>openDesk(2)}>
      <IconCalendarTime/><span><b>{tr('样机试制|Pilot build')} · {tr(models[i])}</b><small>{batchOf(i,r)}　{tr(request?'待核对备料|Check kit':life[r.phase])}</small></span><IconChevronRight/></button>
    return <section key={i} className="mixOffice pmInbox">
      <div className="mixCaption"><strong>{tr('样机试制|Pilot build')} · {tr(models[i])}</strong><span>{tr(life[r.phase])}</span></div>
      <div className="mixMeta">{batchOf(i,r)} / R{r.revision}　{item.doc}　{r.input?.from} → {r.input?.to}</div>
      <p>{tr('试制数量 1 台 · 计划完成|One pilot · Planned finish')} D+{p.finish}　{tr('目标|Target')} D+{p.due}</p>
      <p>{tr(r.batch===2?'按指定序列号切换新版。|Switch at the specified serial.':r.batch?'从下一批切换，当前在制品按已批准旧版执行。|Apply next lot. Retain approved current work.':'首件切换新版，隔离旧版件，按评审意见处理。|Use the new pilot revision. Segregate old stock for review.')}</p>
      {orderBy(e,pilotId(i,r))&&<button className="pmText" onClick={()=>ctx.followOrder(pilotId(i,r))}>{tr('查看工单与逐工序派工|Track and dispatch by operation')}<IconArrowRight/></button>}
      {r.phase==='closed'?<ReleaseGate ctx={ctx} i={i} office/>:r.stale?<button className="pmPrimary" onClick={()=>openDesk(3)}>{tr('排产已变化 · 返回会商|Schedule changed · Reconfirm')}</button>:checked?<p>{tr('已反馈备料情况 · 等待联合评审|Kit confirmed · Pending release')}</p>:request?<button className="pmPrimary" onClick={()=>openDesk(0)}>{tr('前往物料准备|Review materials')}</button>:
        r.phase==='sent'?<button className="pmPrimary" onClick={()=>pmAct(i,'accept')}>{tr('签收试制放行单|Accept pilot authorization')}</button>:
        ['received','trial'].includes(r.phase)?<button className="pmPrimary" onClick={()=>{pmAct(i,'start');openPM(i,'pilot',true)}}>{tr(r.phase==='trial'?'继续样机试制|Resume pilot':'派工并进入样机试制|Dispatch and run pilot')}<IconArrowRight/></button>:
        <p>{tr(r.problem||'首件检验合格|First article passed')}　{r.inspection?.seconds&&r.inspection.seconds+' s'} · {tr('已回报|Reported')}</p>}
      <button className="pmText" onClick={()=>toPM(i,true)}>{tr('返回项目管理工作台|Return to project')}<IconArrowRight/></button>
    </section>
  })
}

// Let each desk see relevant exceptions and the original serial history.
// Production decisions stay with the office. A re-cut cannot approve a project.
export function CutImpacts({ctx,k,model}){
  const {engineering:e,tr,s,followOrder}=ctx
  if(!e?.factory||k===2)return null
  const affected=activeOrders(e).filter(o=>['sheet','release','pilot'].includes(o.origin)&&
    (model==null||o.i===model)&&(o.hold?.recut||o.pieces.some(p=>p.repairs?.length))&&
    (k===4||k===3&&o.file.cellReview!==false&&o.route.some(step=>step.code==='WELD')||k<2&&o.card))
  if(!affected.length)return null
  return <details className="ncArchive" open={affected.some(o=>o.hold?.recut)}>
    <summary>{tr(k===3?'焊接备料影响|Welding supply':k===4?'下料异常与交期影响|Cutting and delivery risks':'生产版本反馈|Production feedback')} · {affected.length}</summary>
    {affected.map(o=>{
      const f=s.joint?.results?.[o.id]
      return <button key={o.id} onClick={()=>followOrder(o.id)}>{o.order||o.id} · {o.doc} R{o.version}　{tr(o.hold?.recut?'缺件等待 · 需补切|Re-cut pending · Kit held':currentStep(o)?.label||'已装机|Installed')}
        {f?.finish?' · '+tr('预计装机|Finish')+' D'+f.finish+' / D'+o.due:''} ↗</button>
    })}
  </details>
}
