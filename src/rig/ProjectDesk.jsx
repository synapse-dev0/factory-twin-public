import {DesignFeedback} from './DesignFeedback'
import {designBrief,revisionTag,techText,motives} from './designPolicy'
import {departments} from './engineeringFlow'
import {programs,recordOf} from './projectPlan'
import {complete} from './factoryOrders'
import './designReview.css'
import {OrderTask} from './DepartmentDesk'
import {WorkbenchLink} from './DepartmentControls'
import {ProjectHome,ProjectTasks} from './ProjectHub'
import {TrialAction,TrialList} from './TrialHandoff'
import React from 'react'
import {IconListCheck,IconChevronDown,IconChevronRight,IconBox} from '@tabler/icons-react'
import {models} from './engineeringBatch'
import {chooseJob,jobList,studyProject,taskGroups,fromWorkbench,signProject,waiting,dependencies,sources,acceptProject,needed,done,projectOf} from './engineeringProjects'
import {parameters} from './partParameters'
import {DesignCheck} from './DesignCheck'
import {DepartmentRole} from './EngineeringOverview'
import {workspaces as nextModes} from './projectGuidance'
import {teamBooks} from './departmentTasks'
import {TeamDesk} from './TeamDesk'
import {Choices} from './TeamStudies'

function Coordination({ctx,visit,model}){
  const {engineering:e,tr}=ctx
  const signed=jobList(model,e).map((_,j)=>projectOf(e,model,j)).filter(p=>p.checked||p.returned!=null)
  const notes=e.designNotes?.filter(a=>a.model===model&&a.resolved)||[]
  const trials=e.trials?.some(t=>t.from===0&&t.study.model===model)
  const pilot=recordOf(e,model)
  const orders=Object.values(e.factory?.orders||{}).filter(o=>o.i===model&&o.corrections?.at(-1)?.owner===0&&!o.cancelled)
  if(!notes.length&&!trials&&!signed.length&&!orders.length&&pilot.phase==='draft')return null
  return <section className="rdProgress">
    <h3>{tr('协同进展|Coordination')}</h3>
    {pilot.phase!=='draft'&&<button className="prJump" onClick={()=>ctx.openPM(model)}>{programs[model].id} · {tr(programs[model].name)}<IconChevronRight/></button>}
    {signed.map(p=>{
      const r=studyProject(p,ctx.s.p),file=e.inbox?.[r.key],o=e.factory?.orders?.[r.key+'/R'+p.version]
      const status=done(p,4)?(p.pilot?'试制跟踪|Pilot status':file?.ack?(complete(o)?'已装机|Installed':'追踪生产工单|Track work order'):'待制造办公室签收|Awaiting plant'):'查看进度|Progress'
      return <div key={r.key}>
        <button className="prJump" onClick={()=>p.pilot?ctx.openPM(model):o?ctx.followOrder(o.id):visit(4,'review',false,null,{model,job:p.job})}>
          <span>{r.part?.id||r.key} · {revisionTag(p)}</span>{tr(status)}<IconChevronRight/></button>
        <div className="rdGates">{needed(p).map(i=><button key={i} data-state={done(p,i)?'ok':dependencies(p,i).length?'wait':'now'}
          onClick={()=>visit(i,nextModes[i],false,0,{model,job:p.job,mixed:false})}>{done(p,i)?'✓ ':''}{tr(departments[i]).replace(/部$/,'')}</button>)}</div>
      </div>
    })}
    {orders.map(o=><div className="rdAudit" key={o.id}><button className="prJump" onClick={()=>ctx.followOrder(o.id)}>{o.id} · {tr(o.recheck?'待现场复验|Recheck pending':o.closedByDesign?'研发已关闭|Closed':'复验结果已反馈|Recheck returned')}<IconChevronRight/></button>
      {!o.recheck&&!o.hold&&!o.closedByDesign&&<button className="prJump" onClick={()=>ctx.orderAct(o.id,'closeDesign')}>{tr('确认复验结果并关闭|Accept recheck and close')}</button>}</div>)}
    {notes.map(a=><p key={a.id}>{a.id} · {tr(departments[a.from])} · {a.tag} · {tr(a.resolved==='retain'?'维持原图|Retained':'已改版|Revised')}</p>)}
    {trials&&<TrialList ctx={ctx} from={0} visit={visit} model={model}/>}
  </section>
}
export function toolTitle(k,tool){
  if(tool==='batch')return '履带梁试制|Track frame pilot'
  return teamBooks[k]?.[0]||'设计签发|Design sign-off'
}
export function modeOf(tool,r){
  if(!tool||tool==='batch'||tool==='design')return ''
  return r.source&&['route','fixture','program','robot','line'].includes(tool)?'supply':tool
}
// A row opens the work it describes. It never approves a drawing.
function taskDestination(p,k){
  const open=waiting(p).filter(n=>!dependencies(p,n).length)
  if(!open.length)return {at:4,action:'查看评审结果|Review results',complete:true}
  if(open.length>1&&!open.includes(k))return {at:-1,action:'选择验证环节|Choose a check'}
  const at=open.includes(k)?k:open[0]
  const actions=[
    p.source===2?'核对外购要求|Check purchasing spec':p.source===3?'核对加工尺寸|Check dimensions':'核对图纸|Check drawing',
    p.source===3?'确认加工要求|Check machining':p.source===1?'确认外协要求|Check subcontract':'确认工艺路线|Check routing',
    '校验数控程序|Check NC code','验证机器人路径|Check robot path','联合评审|Joint review'
  ]
  return {at,action:p.returned===at?'修改退回项|Revise returned item':actions[at]}
}
function changeSummary(item,tr){
  const before=parameters(item.base),after=parameters(item.part)
  const edits=after.fields.flatMap(({name,unit},i)=>before.original[i]===after.original[i]?[]:
    [tr(name)+' '+before.original[i]+' → '+after.original[i]+(unit?' '+unit:'')])
  if(item.p.tech?.some(Boolean))edits.push(techText(item.base,item.p.tech,tr))
  return edits.length?edits[0]+(edits.length>1?'  +'+(edits.length-1):''):tr('已恢复原设计|Original restored')
}
function TaskList({ctx,r,visit,following,checking,backPanel,tool}){
  const {tr,s,engineering:e,updateEngineering,set}=ctx
  const {changes,examples}=taskGroups(e,r.model)
  const expanded=!s.lab.tasksClosed,total=examples.length+changes.length
  const display=patch=>set(d=>({lab:{...d.lab,...patch}}))
  function start(p,at,event){
    const top=event?.currentTarget?.closest('.prScroll')?.scrollTop||0
    if(at===0)return visit(0,'design',false,top,{model:p.model,job:p.job})
    updateEngineering(old=>({...chooseJob(old,p.model,p.job),assignment:{model:p.model,job:p.job}}))
    visit(at,at<0?'':nextModes[at],true,top)
  }
  function issue(p){
    updateEngineering(old=>({...signProject(chooseJob(old,p.model,p.job),0,s.p),assignment:{model:p.model,job:p.job}}))
    visit(-1,'',true)
  }
  function entry(p){
    const selected=checking&&r.p.job===p.job
    const item=selected?r:studyProject(p,s.p)
    const {at,action,complete}=taskDestination(p,0)
    const title=item.row&&!r.model&&!p.extraDrawing?tr(item.name)+' · '+tr(item.row.label):tr(item.name)
    const changed=fromWorkbench(p),current=following&&r.key===item.key
    const brief=designBrief(p)
    const program=programs[p.model],lead=program.job===p.job&&!p.extraDrawing
    const detail=changed?changeSummary(item,tr):tr(sources[p.source])
    return <div key={item.key} className={selected?'rdInspectOpen':'rdTaskRow'}>
      <button onClick={selected?backPanel:ev=>start(p,at,ev)} aria-current={current?'step':undefined}
        aria-expanded={at===0||selected?selected:undefined} aria-controls={selected?'rdActiveCheck':undefined}
        className={'rdTaskButton'+(changed?' rdChanged':'')}
        title={tr(models[p.model])+' · '+(item.part?.id||item.key)+' · '+tr(action)}>
        <span><strong>{tr(brief.name)}</strong><small className="rdSource">{tr(brief.origin)} · {title}</small><small>{current&&<em>{tr('当前任务|Current task')} · {item.key}　</em>}{item.part?.id||item.key}　·　{detail}</small></span>
        <b className={complete?'released':''}>{tr(action)}</b>{at===0||selected?<IconChevronDown/>:<IconChevronRight/>}
      </button>
      {selected&&<><div className="rdAssignment">
        <p>{tr(brief.prompt)}</p>
        <button className="prJump" onClick={()=>ctx.openProduct(p.model,false,item)}>{tr('在工作台定位零件|Locate in workbench')}<IconChevronRight/></button>
        {lead&&<button className="prJump" onClick={()=>ctx.openPM(p.model)}>{program.id} · {tr(program.name)}<IconChevronRight/></button>}
        {p.workbenchChange&&<small>{tr(motives[brief.reason])} · {revisionTag(p)}</small>}
      </div><DesignCheck {...{ctx,r}} issue={()=>issue(p)} goNext={()=>start(p,4)}/>
        <TrialAction ctx={ctx} from={0} r={r} visit={visit}/></>}
    </div>
  }
  return <section className="rdTaskList">
    <button className="rdPickTask" aria-expanded={expanded} aria-controls="rdTaskRows"
      onClick={()=>{if(checking)backPanel();display({tasksClosed:expanded})}}>
      <IconListCheck/>{tr('工程任务|Engineering tasks')}<small>{total+1}</small><IconChevronDown/>
    </button>
    <div id="rdTaskRows" hidden={!expanded}>
        <DesignFeedback ctx={ctx} model={r.model} {...{visit,checking,r}}/>
        {!tool&&<ProjectTasks ctx={ctx} k={0}/>}
        {!!changes.length&&<section>
          <h4>{tr('已确认的设计变更|Confirmed design changes')}<small>{changes.length}</small></h4>
          <div className="rdTasks">{changes.map(entry)}</div>
        </section>}
        {!!examples.length&&<section>
          {!!changes.length&&<h4>{tr('专项任务|Design requests')}<small>{examples.length}</small></h4>}
          <div className="rdTasks">{examples.map(entry)}</div>
        </section>}
        <OrderTask ctx={ctx} k={0}/>
    </div>
  </section>
}

export function ProjectDesk(props){
  if(props.k===4&&!props.tool)return <ProjectHome {...props}/>
  if(props.k!==0)return <TeamDesk {...props}/>
  const {ctx,r,tool,backPanel,visit,navigate,following}=props
  const {tr,updateEngineering}=ctx
  const checking=tool==='design'
  const records=Object.values(ctx.engineering.projects||{}).filter(p=>p.model===r.model)
  const drafts=Object.keys(ctx.s.designHolds||{}).filter(key=>key.startsWith(r.model+'/')).length
  function select(i){
    updateEngineering(old=>chooseJob(old,i))
    if(checking)visit(0,'overview')
  }
  return <div className="prScroll rdOverviewBody rdEngineering" id="department-controls">
    <div className="rdDepartment">
      <h3>{tr('产品系列|Product family')}<small className="rdVersion">{checking?<>{r.part?.id||r.key} · {revisionTag(r.p)}</>:
        <>{tr('草稿|Drafts')} {drafts}　{tr('已签发|Issued')} {records.filter(p=>done(p,0)).length}　{tr('已放行|Released')} {records.filter(p=>done(p,4)).length}</>}</small></h3>
      <Choices tr={tr} label="产品系列|Product family" values={models} value={r.model} select={select}/>
      <div className="prTools">
        <WorkbenchLink icon={IconBox} onClick={()=>ctx.openProduct(r.model,false,checking?r:null)}
          name={tr('产品设计工作台|Product design workbench')}
          description={tr('整机拆解 · 设计物料清单 · 设计变更|Exploded view · BOM · Changes')}/>
      </div>
      <details className="rdRoleInfo"><summary>{tr('设计依据与交付对象|Design inputs and recipients')}</summary><DepartmentRole {...{tr,navigate}} k={0} model={r.model}/></details>
    </div>
    <TaskList {...{ctx,r,visit,following,checking,backPanel,tool}}/>
    {!checking&&<Coordination ctx={ctx} visit={visit} model={r.model}/>}
  </div>
}
import {processCard} from './processReview'
import {processPlan} from './processPlan'

function ReceiptCard({ctx,p}){
  const {tr}=ctx
  const r=studyProject(p,ctx.s.p),card=processCard(r,processPlan(r),tr)
  return <details className="mpDrafts">
    <summary>{tr('签发工艺卡|Issued routing')} · {card.seconds} s/{tr('件|piece')}　{p.first&&tr('首件暂停送检|First article')}</summary>
    {card.rows.map(a=><small key={a.code}>OP {a.code} · {tr(a.name)}　{a.detail}</small>)}
    {p.holdRef&&<small>{tr('改版复验|Reinspection')} · {p.holdRef}</small>}
  </details>
}

export function ProjectReceipts({ctx}){
  const {engineering:e,updateEngineering,tr}=ctx
  return Object.entries(e?.inbox||{}).map(([key,p])=><div key={key} className="prReceipt">
    <strong>{tr(models[p.model])} · {tr(p.extraDrawing?.label||jobList(p.model)[p.job].name)}</strong>
    <small>{key} / {revisionTag(p)}　{tr(sources[p.source])}　{p.doc} {p.size?p.size+' mm':p.thick?p.thick+' mm':''}</small>
    <small>{tr('工程放行包 · 制造办公室签收后安排备料和排产|Engineering release · plant plans kits and dispatch')}</small>
    {p.source!==2&&<ReceiptCard ctx={ctx} p={p}/>}
    {p.issueId&&<small>{tr('对应现场问题|Shop issue')} · {p.issueId}</small>}
    {p.ack&&e.factory?.orders?.[key+'/R'+p.version]&&<button onClick={()=>ctx.followOrder(e.factory.orders[key+'/R'+p.version].replaced||key+'/R'+p.version)}>{tr('追踪生产工单|Track work order')}</button>}
    <button disabled={p.ack} onClick={()=>updateEngineering(old=>acceptProject(old,key))}>{tr(p.ack?'工程文件已签收|Release accepted':'签收工程文件|Accept release')}</button>
  </div>)
}
