import {OrderTask} from './DepartmentDesk'
import {WorkbenchLink} from './DepartmentControls'
import {ProjectHome,ProjectTasks} from './ProjectHub'
import {TrialAction,TrialList} from './TrialHandoff'
import React from 'react'
import {IconListCheck,IconChevronDown,IconChevronRight,IconBox} from '@tabler/icons-react'
import {models} from './engineeringBatch'
import {chooseJob,jobList,studyProject,taskGroups,fromWorkbench,signProject,waiting,dependencies,sources,acceptProject} from './engineeringProjects'
import {parameters} from './partParameters'
import {DesignCheck} from './DesignCheck'
import {DepartmentRole} from './EngineeringOverview'
import {workspaces as nextModes} from './projectGuidance'
import {teamBooks} from './departmentTasks'
import {TeamDesk} from './TeamDesk'
import {Choices} from './TeamStudies'

const number=i=>String(i+1).padStart(2,'0')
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
  return edits.length?edits[0]+(edits.length>1?'  +'+(edits.length-1):''):tr('已恢复原设计|Original restored')
}
function TaskList({ctx,r,visit,following,checking,backPanel}){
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
    const detail=changed?changeSummary(item,tr):tr(sources[p.source])
    return <div key={item.key} className={selected?'rdInspectOpen':'rdTaskRow'}>
      <button onClick={selected?backPanel:ev=>start(p,at,ev)} aria-current={current?'step':undefined}
        aria-expanded={at===0||selected?selected:undefined} aria-controls={selected?'rdActiveCheck':undefined}
        className={'rdTaskButton'+(changed?' rdChanged':'')}
        title={tr(models[p.model])+' · '+(item.part?.id||item.key)+' · '+tr(action)}>
        <span><strong>{title}</strong><small>{current&&<em>{tr('当前任务|Current task')} · {item.key}　</em>}{item.part?.id||item.key}　·　{detail}</small></span>
        <b className={complete?'released':''}>{tr(action)}</b>{at===0||selected?<IconChevronDown/>:<IconChevronRight/>}
      </button>
      {selected&&<><DesignCheck {...{ctx,r}} issue={()=>issue(p)} goNext={()=>start(p,4)}/>
        <TrialAction ctx={ctx} from={0} r={r} visit={visit}/></>}
    </div>
  }
  return <section className="rdTaskList">
    <button className="rdPickTask" aria-expanded={expanded} aria-controls="rdTaskRows"
      onClick={()=>{if(checking)backPanel();display({tasksClosed:expanded})}}>
      <IconListCheck/>{tr('工程任务|Engineering tasks')}<small>{total}</small><IconChevronDown/>
    </button>
    <div id="rdTaskRows" hidden={!expanded}>
        <section>
          <h4>{tr('已确认的设计变更|Confirmed design changes')}<small>{changes.length}</small></h4>
          {changes.length?<div className="rdTasks">{changes.map(entry)}</div>:
            <p>{tr('在产品设计工作台确认变更后，相关零部件会出现在这里。|Parts appear here after you confirm changes in the design workbench.')}</p>}
        </section>
        {!!examples.length&&<section>
          <h4>{tr('演示任务|Sample tasks')}<small>{examples.length}</small></h4>
          <p>{tr('选择预设零部件，演示从设计签发到联合评审的流程。|Choose a sample component to try design sign-off through joint review.')}</p>
          <div className="rdTasks">{examples.map(entry)}</div>
        </section>}
    </div>
  </section>
}

export function ProjectDesk(props){
  if(props.k===4&&!props.tool)return <ProjectHome {...props}/>
  if(props.k!==0)return <TeamDesk {...props}/>
  const {ctx,r,tool,backPanel,visit,navigate,following}=props
  const {tr,updateEngineering}=ctx
  const checking=tool==='design'
  function select(i){
    updateEngineering(old=>chooseJob(old,i))
    if(checking)visit(0,'overview')
  }
  return <div className="prScroll rdOverviewBody" id="department-controls">
    <div className="rdDepartment">
      <h3>{tr('产品系列|Product family')}</h3>
      <Choices tr={tr} label="产品系列|Product family" values={models} value={r.model} select={select}/>
      <div className="prTools">
        <WorkbenchLink icon={IconBox} onClick={()=>ctx.openProduct(r.model)}
          name={tr('产品设计工作台|Product design workbench')}
          description={tr('整机拆解 · 设计物料清单 · 设计变更|Exploded view · BOM · Changes')}/>
      </div>
      <DepartmentRole {...{tr,navigate}} k={0} model={r.model}/>
    </div>
    {!tool&&<ProjectTasks ctx={ctx} k={0}/>}
    {!checking&&<TrialList ctx={ctx} from={0} visit={visit}/>}
    {!tool&&<OrderTask ctx={ctx} k={0}/>}
    <TaskList {...{ctx,r,visit,following,checking,backPanel}}/>
  </div>
}
export function ProjectReceipts({ctx}){
  const {engineering:e,updateEngineering,tr}=ctx
  return Object.entries(e?.inbox||{}).map(([key,p])=><div key={key} className="prReceipt">
    <strong>{tr(models[p.model])} · {tr(p.extraDrawing?.label||jobList(p.model)[p.job].name)}</strong>
    <small>{key} / R{number(p.version-1)}　{tr(sources[p.source])}　{p.doc} {p.size?p.size+' mm':p.thick?p.thick+' mm':''}</small>
    <small>{tr('工程放行包 · 签收后由制造办公室组织齐套与排产|Engineering release · plant plans kits and dispatch')}</small>
    {p.ack&&e.factory?.orders?.[key+'/R'+p.version]&&<button onClick={()=>ctx.followOrder(e.factory.orders[key+'/R'+p.version].replaced||key+'/R'+p.version)}>{tr('追踪生产工单|Track work order')}</button>}
    <button disabled={p.ack} onClick={()=>updateEngineering(old=>acceptProject(old,key))}>{tr(p.ack?'工程文件已签收|Release accepted':'签收工程文件|Accept release')}</button>
  </div>)
}
