import {WeeklyReview} from './ShopDispatch'
import {OrderTask} from './DepartmentDesk'
import {CutImpacts} from './ProjectHub'
import React from 'react'
import {IconListCheck,IconRobot,IconChevronDown,IconArrowUpRight} from '@tabler/icons-react'
import {WorkbenchLink} from './DepartmentControls'
import {DepartmentRole} from './EngineeringOverview'
import {models} from './engineeringBatch'
import {revisionTag,adviceFor} from './designPolicy'
import {jobName} from './departmentTasks'
import {taskKey,done,fromWorkbench} from './engineeringProjects'
import {stations,issuesFor,waitingForNC} from './automationFlow'
import {program,goal,caseLabel} from './weldStudy'

export function AutomationHome({ctx,teamData,navigate}){
  const {s,tr,set,engineering:e,openWeld}=ctx,{records,queue}=teamData
  const w=e.weldCase||{},lab=s.lab,alerts=issuesFor(e)
  const issues=alerts.map(o=>({id:o.id,ref:{order:o.id},title:tr(stations[o.hold.code][1])+' · '+tr('现场复核|Shop review'),
    detail:o.id+' · '+o.doc+' · R'+o.version,state:'暂停待复核|On hold',reason:tr(o.hold.code==='WELD'?'复现焊枪干涉，验证后回原工位复验。|Review the torch and return for recheck.':stations[o.hold.code][3])}))
  const improvement={id:'WA-01',ref:{},title:tr('缩短滑轮架焊接耗时|Sheave frame cycle'),detail:'WA-01 · SF-W02 · '+tr('制造办公室|Plant office'),
    state:caseLabel(w),reason:tr('机器人 B 等待|Robot B wait')+' '+program(w.packet||w.draft).waits[1]+' s · '+tr('目标|Goal')+' ≤ '+goal+' s'}
  const drawings=queue.rows.map(p=>{
    const key=taskKey(p.model,p.job),r=records.get(key)
    const nc=waitingForNC(e,p),waiting=queue.pending.includes(p)||nc,checked=done(p,3)
    return {id:key,ref:{model:p.model,job:p.job},title:jobName(r,tr),detail:tr(models[p.model])+' · '+r.part.id+' · '+revisionTag(p),
      state:checked?'已反馈|Returned':adviceFor(e,p)?'待研发答复|Design review':nc?'待套料验证|Awaiting nesting':waiting?'待工艺确认|Pending tooling':p.returned===3?'退回修订|Revise':'待验证|Verify',
      reason:tr(p.pilot?'项目管理部 · 试制验证|Project · Pilot':fromWorkbench(p)?'产品研发部 · 设计变更|R&D · Change':'工艺工装部 · 工装验证|Tooling · Fixture')+' · '+r.thick+' mm · '+tr('交项目评审|For project review'),
      checked,waiting,example:waiting&&!p.pilot&&!fromWorkbench(p)&&!done(p,0)}
  })
  const ready=drawings.filter(x=>!x.waiting&&!x.checked),expanded=!lab.tasksClosed
  const all=[...issues,improvement,...drawings],selected=all.find(x=>x.id===(lab.review?.brief??lab.issue))||issues[0]||(!w.requested&&drawings.find(x=>!x.waiting&&!x.checked))||improvement
  function select(x){
    set(d=>({lab:{...d.lab,issue:null,review:{brief:x.id,auto:x.ref,collapsed:x===selected&&!lab.review?.collapsed,top:teamData.panel.current?.querySelector('.rdOverviewBody')?.scrollTop||0}}}))
  }
  function row(x){
    const on=x===selected&&!lab.review?.collapsed
    return <div className={on?'rdInspectOpen':'rdTaskRow'} key={x.id}>
      <button className="rdTaskButton" aria-expanded={on} onClick={()=>select(x)}>
        <span><strong>{x.title}</strong><small>{x.detail}</small></span><b className={x.checked?'released':''}>{tr(x.state)}</b><IconChevronDown/>
      </button>
      {on&&<div className="rdInspect processBrief"><p>{x.reason}</p>
        {x.checked&&records.get(x.id)?.p.robotReport&&<p>{records.get(x.id).p.robotReport.seconds} s · {records.get(x.id).p.robotReport.station}</p>}
        <button className="rdIssue" onClick={()=>openWeld('study',x.ref)}>{tr(x.waiting?'预演工位|Preview cell':x.checked?'回看报告|View report':'进入工作台|Open workbench')}<IconArrowUpRight/></button>
      </div>}
    </div>
  }
  const group=(name,items)=>items.length?<section className="rdTaskList"><h4>{tr(name)}<small>{items.length}</small></h4><div className="rdTasks">{items.map(row)}</div></section>:null
  return <>
    <div className="rdDepartment processEntry"><div className="prTools"><WorkbenchLink icon={IconRobot} name={tr('自动化工程工作台|Automation workbench')}
      description={selected.title+' · '+tr(selected.state)} onClick={()=>openWeld('study',selected.ref)}/></div></div>
    <div className="prScroll rdOverviewBody processHome" id="department-controls">
      {lab.linked!=null&&<button className="rdIssue" onClick={()=>ctx.openPM(lab.linked,'review')}>{tr('回到项目 · 联合评审|Return to project review')}<IconArrowUpRight/></button>}
      <WeeklyReview ctx={ctx} k={3}/>
        <CutImpacts ctx={ctx} k={3}/>
      {group('现场异常|Shop issues',issues)}
      {group('制造办公室 · 缩短焊接耗时|Plant · Cycle study',[improvement])}
      <details className="mpDrafts"><summary>{tr('仿真验证与交付|Validation and delivery')}</summary><DepartmentRole {...{tr,navigate}} k={3} model={selected.ref.model||0}/></details>
      <section className="rdTaskList">
        <button className="rdPickTask" aria-expanded={expanded} aria-controls="rdTaskRows" onClick={()=>set(d=>({lab:{...d.lab,tasksClosed:expanded}}))}>
          <IconListCheck/>{tr('图纸验证 · 工程任务|Drawing studies · Engineering tasks')}<small>{ready.length}</small><IconChevronDown/>
        </button>
        <div id="rdTaskRows" hidden={!expanded}>
        <h4>{tr('待本部门处理|Ready for this team')}<small>{ready.length}</small></h4>
        <div className="rdTasks">{ready.map(row)}</div>
        <OrderTask ctx={ctx} k={3}/>
        {group('等待上游|Waiting for inputs',drawings.filter(x=>x.waiting&&!x.example))}
        {group('工艺示例 · 待签发|Sample tasks',drawings.filter(x=>x.example))}
        {group('已交付|Delivered',drawings.filter(x=>x.checked))}
        </div>
      </section>
      <details className="mpDrafts"><summary>{tr('工作站与程序|Cells and programs')}</summary>
        {Object.entries(stations).map(([code,[id,name]])=><button className="rdTaskButton" key={code} onClick={()=>openWeld('study',code==='WELD'?{}:{station:code})}>
          <span>{tr(name)}<small>{id} · {tr(code==='WELD'?caseLabel(w):'联锁预演|Interlock study')}</small></span><IconArrowUpRight/></button>)}
      </details>
      {!!w.history?.length&&<details className="mpDrafts"><summary>{tr('试运行记录|Trial history')}</summary>{w.history.map(x=><p key={x.revision}>R{x.revision} · {program(x.packet).total} s → {x.report?x.report+' s':tr('未试运行|No trial')}</p>)}</details>}
    </div>
  </>
}
