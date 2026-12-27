import {FeedbackButton} from './DesignFeedback'
import {adviceFor,assignedChecks,revisionTag,techText,motives} from './designPolicy'
import {OrderTask} from './DepartmentDesk'
import {WorkbenchLink} from './DepartmentControls'
import {ProjectTasks} from './ProjectHub'
import React from 'react'
import {IconArrowRight,IconArrowUpRight,IconListCheck,IconChevronDown,IconCheck,IconHistory,IconChartBar} from '@tabler/icons-react'
import {AutomationHome} from './AutomationHome'
import {TrialAction,TrialList,TrialReply} from './TrialHandoff'
import {NestingIntake} from './NestingIntake'
import {NcWorkbench} from './NcWorkbench'
import {ProcessWorkbench} from './ProcessWorkbench'
import {pilotLabel} from './ncPlan'
import {processRoute} from './processPlan'
import {models} from './engineeringBatch'
import {departments} from './engineeringFlow'
import {symbols,DepartmentRole} from './EngineeringOverview'
import {done,waiting,dependencies,projectOf,taskKey,fromWorkbench,sources,gates,returnProject,chooseJob} from './engineeringProjects'
import {teamJob,submitTeam,teamModes,teamTitles,teamVerb,teamBooks,jobName} from './departmentTasks'
import {workspaces} from './projectGuidance'
import {Choices,TeamStudy} from './TeamStudies'
import './teamDesk.css'
import {ProcessStatus,ProcessLink} from './ProcessInbox'
import {processRequest,saveStudy} from './manufacturing'
import './manufacturing.css'

const incoming=[
  null,
  '产品研发部签发图纸后，在这里确定自制、外协或机加工要求。|Issued drawings appear here for routing, subcontracting or machining.',
  '图纸可直接模拟排样，工艺确认后可提交校验结果。|Trial a drawing now. Submit results after process approval.',
  '工艺工装部确认路线后，可以与套料编程部并行验证。|Once routing is approved, robot and NC checks can run in parallel.',
  '各部门确认资料后即可发布。外购要求由产品研发部直接提交。|Release after all signatures. Purchase requirements come directly from Product R&D.'
]
const signLabels=[null,'确认工艺并分派验证|Approve and assign NC and automation checks','提交程序校验结果至项目管理部|Submit NC report to Project Management','提交仿真结果至项目管理部|Submit cell report to Project Management','发送至制造办公室|Send to plant office']
function SignOff({ctx,k,r,review,visit,inspect,edit,nc}){
  const {tr,engineering:e,s,updateEngineering}=ctx
  const p=r.p,original=projectOf(e,r.model,p.job)
  const deps=dependencies(p,k).length?waiting(p).filter(i=>!dependencies(p,i).length):[]
  const blocked=(adviceFor(e,original)?'等待产品研发部回复|Awaiting R&D reply':null)||r.block[k]||nc?.layout.issues[0]?.error,passed=done(p,k)
  const dirty=Object.keys(review.draft||{}).some(key=>p[key]!==original[key])
  const send=()=>{
    updateEngineering(old=>{
      const issue=k===1&&dirty&&!p.pilot&&old.factory?.orders?.[review.issue]
      const link=issue?.hold?.owner===1&&issue.doc===r.part.id&&issue.i===r.model&&issue.version===original.version
      return submitTeam(old,link?{...review,draft:{...review.draft,holdRef:issue.id}}:review,k,s.p)
    })
    if(k===1)ctx.set(d=>({processHolds:saveStudy(d,r,null)}))
    if(k===4)ctx.set({businessOverview:false})
    else visit(-1,'',true)
  }
  if(k===4&&p.pilot)return <button className="engText" onClick={()=>ctx.openPM(p.model,'review')}>{tr('返回试制项目联合评审|Return to pilot review')}<IconArrowRight/></button>
  const caption=k===1&&p.source?(p.source===3?'提交加工要求至项目管理部|Submit machining requirements':'提交外协要求至项目管理部|Submit subcontract requirements'):signLabels[k]
  return <>
    {(k===2||k===3)&&!review.mixed&&done(original,1)&&!done(original,4)&&!adviceFor(e,original)&&
      <button className="mpResume" onClick={()=>{
        updateEngineering(old=>({...returnProject(chooseJob(old,r.model,p.job),1,k),assignment:{model:r.model,job:p.job}}))
        visit(1,k===3?'fixture':'route',false,0,{model:r.model,job:p.job,op:k===3?'fixture':'rough',tab:k===3?'fixture':'params'})
      }}>{tr(k===3?'退回工艺工装部复核压块|Return for clamp review':'退回工艺工装部复核预孔|Return for pilot review')} ↗</button>}
    {k>0&&k<4&&<FeedbackButton {...{ctx,r,k,visit}}/>}
    {dirty&&<div className="teamDraft"><span>{tr(done(original,4)?'提交将生成新版本，工厂仍保留旧版。|Submit as a revision. The plant retains its copy.':
      done(original,k)?'重新提交后，受影响的结果需重新确认。|Affected results will need reapproval.':k===1?'已自动暂存 · 尚未签发|Draft saved · Not issued':'参数尚未提交，切换图纸或退出后恢复。|Switching drawings or leaving discards unsaved edits.')}</span>
      <button onClick={()=>{nc?.seek(0);edit({draft:{},lockStep:null,station:null,...(nc?{sheet:0,slot:0,tab:'nest'}:{})})}}>{tr('恢复原设置|Reset')}</button></div>}
    {blocked&&!nc&&(k!==1||review.tab!=='verify')&&(k!==3||ctx.s.lab.tool!=='robot')&&<p role="status" className="prAlert">{tr(blocked)}</p>}
    {deps.length?<div className="teamNeeds">
      <p>{tr('仅预览，需先完成|Preview only. Pending')}　{deps.map(i=>tr(gates[i])).join(' / ')}</p>
      {k!==4&&<div>{deps.map(i=><button key={i} onClick={()=>inspect(i)}>{tr('前往|Go to')} {tr(departments[i])}<IconArrowUpRight/></button>)}</div>}
    </div>:passed?<div className="teamSent" role="status"><IconCheck/>{tr(k===4?e.inbox?.[r.key]?.ack?'制造办公室已签收|Accepted by plant':'已发送至制造办公室 · 返回工厂厂区办理签收|Sent to the plant · Return to factory to accept':'本部门已确认|Signed by this team')}</div>:
      <button className="rdIssue" disabled={!!blocked||review.returnTo!=null} onClick={send}>{tr(caption)}<IconArrowRight/></button>}
  </>
}

// Preview the drawing on the review screen without assigning or signing it.
function NcBrief({item,tr}){
  const {p,part,row,feed}=item
  return <div id="rdActiveCheck" className="rdInspect processBrief">
    <div className="prRow"><span>{tr(done(p,1)?'已确认工艺卡|Approved process card':done(p,0)?'图纸已签发 · 待确认工艺|Issued · Process pending':'模拟排样 · 参考参数|Trial · Reference settings')}</span><b>{revisionTag(p)} · {part.material} · {part.size} mm</b></div>
    <div className="prRow"><span>{tr('预孔要求|Pilot bores')}</span><b>{row.holes.length?pilotLabel(row):tr('无预孔|No bores')}</b></div>
    <div className="prRow"><span>{tr('编程要求|Program')}</span><b>{tr(row.holes.length?'先预孔，后外形|Bores before profile':'闭合外轮廓|Closed profile')} · {feed} mm/min</b></div>

  </div>
}
function ProcessBrief({item,tr}){
  const {part,p}=item
  const route=processRoute(item).map(a=>a.name)
  const check=p.source===3?'复核加工基准、配合尺寸与表面质量|Check datum, fit and finish':
    p.source===1?'核对材料证明、图纸版本与尺寸报告|Review material certificate, revision and dimensions':
    '确定工序尺寸、加工余量与装夹方案|Specify operation sizes, stock and fixturing'
  return <div id="rdActiveCheck" className="rdInspect processBrief">
    <div className="prRow"><span>{tr('图纸规格|Drawing')}</span><b>{revisionTag(p)} · {part.material} · {part.size} mm</b></div>
    <div className="prRow"><span>{tr('工艺要求|Requirements')}</span><b>{tr(check)}</b></div>
    <div className="prRow"><span>{tr('工序顺序|Sequence')}</span><b>{route.map(tr).join(' → ')}</b></div>
    <div className="prRow"><span>{tr('交付部门|Recipients')}</span><b>{(assignedChecks(p)).map(i=>tr(departments[i])).join(' · ')}</b></div>
  </div>
}

export function TeamDesk({ctx,r,k,tool,visit,navigate,backPanel,study,player,openHistory,teamData}){
  const {s,tr,engineering:e,set,updateEngineering}=ctx
  const {lab}=s,model=r.model,job=r.p.job
  const review={...lab.review,model,job}
  const automation=k===3&&!tool,nc=k===2,process=k===1||nc||automation,inline=!!tool&&!process&&review.inline,expanded=!lab.tasksClosed
  const brief=process&&!tool?lab.review?.brief:null
  const {queue,records,panel,trialTicket}=teamData
  if(automation)return <AutomationHome {...{ctx,teamData,navigate}}/>
  const [name,description]=teamBooks[k],Symbol=symbols[k]
  const overview=!tool||inline
  const isTask=tool!=='portfolio'&&tool!=='forecast'
  const available=teamModes[k].filter(id=>!(id==='fixture'&&r.source)&&!(id==='forecast'&&(model!==0||!study)))
  const defaultTool=workspaces[k]
  const update=patch=>set(d=>({lab:{...d.lab,...patch}}))
  const edit=patch=>set(d=>{
    const next={...d.lab.review,model,job,...patch}
    return {lab:{...d.lab,review:next},...(k===1&&tool&&'draft' in patch?{processHolds:saveStudy(d,r,next)}:{})}
  })
  const patch=values=>edit({...('clamped' in values?{lockStep:null}:{}),draft:{...review.draft,...values}})
  function open(m,j,id,inside=false){
    if(nc&&trialTicket)return visit(2,'program',false,null,{trialId:trialTicket.id,model,job,tab:'nest'})
    const p=teamJob(e,m,k,j??(m===model&&tool?job:null))
    if(!p&&id!=='portfolio'&&id!=='forecast')return
    const mode=id==='fixture'&&p.source?'route':id
    const list=panel.current?.querySelector('.rdOverviewBody')
    const top=inline?review.top:list?.scrollTop||0
    const same=m===model&&p?.job===job&&mode===tool
    visit(k,mode,false,null,{...(same?review:{}),...(nc&&brief==null?{mixed:true}:{}),model:m,job:p?.job,inline:inside&&!process&&!lab.taskOrigin,top})
  }
  function select(m){
    if(m===model)return
    if(overview){
      if(inline)backPanel()
      update({browse:m,review:null,listTop:0,tasksClosed:false})
    }else open(m,null,tool==='forecast'?'portfolio':tool)
  }
  function inspect(i){
    const top=inline?review.top:0
    visit(i,workspaces[i],false,top,{model,job})
  }
  function sendBack(i){
    updateEngineering(old=>({...returnProject(chooseJob(old,model,job),i),assignment:{model,job}}))
    edit({returnTo:null})
    set({businessOverview:false})
  }
  function switchMode(id){
    if(id===tool)return
    visit(k,id,false,null,{...review,returnTo:null,station:null})
  }
  const controls={ctx,k,tr,tool,r,player,review,edit,patch,open,study,inspect,sendBack,openHistory}
  const target=process||tool==='forecast'||tool==='portfolio'?null:records.get(job)
  if(nc&&tool)return <NcWorkbench {...{ctx,r,review,edit,visit,teamData,backPanel}}>
    {trialTicket?<TrialReply ctx={ctx} ticket={trialTicket} review={review} visit={visit} nc={teamData.nc}/>:
      <SignOff {...{ctx,k,r,review,visit,inspect,edit}} nc={teamData.nc}/>}
  </NcWorkbench>
  if(k===1&&tool)return <ProcessWorkbench {...{ctx,r,review,edit,patch,visit,teamData,backPanel}}>
    <SignOff {...{ctx,k,r,review,visit,inspect,edit}}/>
  </ProcessWorkbench>
  const body=tool&&<div className="rdInspect teamStudy" id="rdActiveCheck">
    {available.length>1&&!(inline&&k===4)&&<div className="rdInspectOptions">
      {available.map(id=><button key={id} aria-pressed={tool===id} onClick={()=>switchMode(id)}>{tr(teamTitles[id])}</button>)}
    </div>}
    {target&&!process&&<p className="rdTaskFrom">{tr(k===3?'工艺工装部提供工装方案，验证结果交项目管理部。|Check the tooling plan and submit results to Project Management.':
      r.source===2?'产品研发部提交外购要求，评审通过后发至制造办公室。|Review purchasing requirements from R&D for plant release.':
      r.source?'工艺工装部提交加工与检验要求，评审通过后发至制造办公室。|Review process and inspection requirements for plant release.':
      '汇总各部门的设计、工艺和验证结果，评审通过后发至制造办公室。|Review drawings, process and validation results for plant release.')}</p>}
    {target&&!process&&<div className="rdInspectMeta">
      <span>{target.part?.id||target.key}　·　{revisionTag(r.p)}　·　{tr(fromWorkbench(target.p)?'已确认的设计变更|Confirmed design change':done(target.p,1)?'已签发工艺卡|Issued process card':'演示任务|Sample task')}</span>
      <small>{tr(r.p.returned===k?'退回修订|Returned':done(r.p,k)?'已签|Signed':dependencies(r.p,k).length?'预览|Preview':'待处理|Ready')}</small>
    </div>}
    {target?.part&&r.p.tech&&<div className="diContext">
      <b>{tr(motives[r.p.reason??0])} · {revisionTag(r.p)}</b>
      <span>{techText(target.base||target.part,r.p.tech,tr)}</span>
      {r.p.issueId&&<span>{tr('工厂反馈|Shop issue')} · {r.p.issueId}</span>}
    </div>}
    <TeamStudy {...controls}/>
    {isTask&&<SignOff {...{ctx,k,r,review,visit,inspect,edit}}/>}
    <small className="teamNote">{tr('模拟工程数据 · 仅本次会话有效|Simulation · session only')}</small>
  </div>
  const picker=!process&&<Choices tr={tr} label="产品系列|Product family" values={models} value={model} select={select}/>
  if(!overview)return <div className="prScroll teamWorkspace" id="department-controls" key={k+tool}>
    {isTask&&<>
      {picker}
      <label className="teamDrawing"><span>{tr('工程任务|Engineering task')}</span>
        <select value={job} onChange={ev=>open(model,+ev.target.value,tool)}>
          {Array.from(records.values()).map(item=><option key={item.key} value={item.p.job}>{jobName(item,tr)} · {item.part?.id||item.key}</option>)}
        </select><IconChevronDown/>
      </label>
    </>}
    {body}
  </div>
  function entry(p){
    const item=records.get(process?taskKey(p.model,p.job):p.job)
    const selected=process?brief===item.key:inline&&p.job===job
    const toggle=()=>{
      if(selected)return backPanel()
      if(process){
        const top=panel.current?.querySelector('.rdOverviewBody')?.scrollTop||0
        update({review:{brief:item.key,top:lab.review?.top??top}})
      }else open(model,p.job,defaultTool,true)
    }
    const current=e.assignment?.model===p.model&&e.assignment?.job===p.job
    const changed=fromWorkbench(p)
    const action=nc?(p.returned===k?'退回修订|Returned':done(p,k)?'已校验|Verified':'查看下料要求|Cutting brief'):process?
      p.returned===k?'退回修订|Returned':done(p,k)?'已确认|Approved':
        p.source===3?'查看加工要求|Machining details':p.source?'查看外协要求|Subcontract details':'查看工艺要求|Process details':
      p.returned===k?'修改退回项|Revise':done(p,k)&&k!==4?'复核结果|Inspect result':teamVerb(p,k)
    const subtitle=changed?tr('设计变更|Design change')+' · '+revisionTag(p):tr(sources[p.source])
    return <div key={item.key} className={selected?'rdInspectOpen':'rdTaskRow'}>
      <button aria-expanded={!!selected} aria-controls={selected?'rdActiveCheck':undefined}
        className={'rdTaskButton'+(changed?' rdChanged':'')} aria-current={current?'step':undefined}
        onClick={toggle}>
        <span><strong>{jobName(item,tr)}</strong>{k===1&&<small className="mpOrigin">
          {tr(processRequest(item)[0])} · {tr(p.returned===1?(p.processFeedback||'项目退回|Review return'):p.pilot?'项目试制|Pilot':done(p,0)?'研发签发|R&D issued':processRequest(item)[1])}</small>}<small>{current&&<em>{tr('当前任务|Current task')} · </em>}
          {process&&<>{tr(models[p.model])} · </>}{item.part?.id||tr(models[p.model])} · {subtitle}</small></span>
        <b className={done(p,k)?'released':''}>{tr(action)}</b>
        <IconChevronDown/>
      </button>
      {selected&&(nc?<NcBrief item={item} tr={tr}/>:process?<><ProcessLink ctx={ctx} item={item} visit={visit}/><ProcessBrief item={item} tr={tr}/><TrialAction ctx={ctx} from={1} r={item} visit={visit}/></>:body)}
    </div>
  }
  function group(title,rows,hint){
    return <section><h4>{tr(title)}<small>{rows.length}</small></h4>
      {hint&&<p>{tr(hint)}</p>}
      {rows.length>0&&<div className="rdTasks">{rows.map(entry)}</div>}
    </section>
  }
  const changes=queue.pending.filter(fromWorkbench),samples=queue.pending.filter(p=>!fromWorkbench(p))
  const pilot=nc&&teamData.pilotInbox
  const trials=nc&&!pilot&&(!!lab.review?.drawings||brief!=null||!ctx.cutRequest)
  const disabled=nc?!pilot&&(trials?brief==null:!teamData.selection?.batch):!queue.rows.length
  const summary=pilot?tr('MX-03 · 组合寻优 · 库存与工艺对比|MX-03 · Search · Stock and process options'):
    trialTicket?trialTicket.id+' · '+tr(departments[trialTicket.from])+' · '+r.part.id:
    trials?brief==null?tr('请先选择一张图纸|Choose a drawing first'):tr('单图排样|Drawing trial')+' · '+r.part.id:
    nc&&teamData.selection?.issue?tr(teamData.selection.issue):
    nc&&teamData.selection?.selected.some(l=>l.repair)?tr('补切缺件 · 校验后回传制造办公室|Re-cut missing parts · Return to plant'):
    nc&&e.cutting?.layout?tr('查看已提交的切割程序|Review submitted cutting program'):
    nc&&teamData.selection?.selected.length===1?tr('单独排样 · 切割编程 · 仿真校验|Nest one order · Program · Simulate'):
    nc?tr('组合寻优 · 切割编程 · 仿真校验|Optimize layouts · Program · Simulate'):
    process&&brief?tr(models[model])+' · '+r.part.id:tr(description)
  const workbench=<WorkbenchLink icon={Symbol} name={tr(name)}
    description={summary} disabled={disabled}
    onClick={()=>pilot?teamData.switchSource('pilot'):open(model,process||inline?job:null,tool||teamModes[k][0])}/>
  if(nc)return <>
    <div className="rdDepartment processEntry"><div className="prTools">{workbench}</div></div>
    <div className="prScroll rdOverviewBody processHome niHome" id="department-controls">
      <ProjectTasks ctx={ctx} k={k}/>
      <NestingIntake {...{ctx,teamData,trials,update,navigate,group,changes,samples}}/>
    </div>
  </>
  return <>
    {process&&<div className="rdDepartment processEntry"><div className="prTools">{workbench}</div></div>}
    <div className={process?'prScroll rdOverviewBody processHome':'prScroll rdOverviewBody teamHome'} id="department-controls">
      {k===1&&!tool&&<ProcessStatus {...{ctx,queue,visit}}/>}
      {!tool&&k<4&&<ProjectTasks ctx={ctx} k={k}/>}
      <div className="rdDepartment">
        {!process&&<>
          <h3>{tr('产品系列|Product family')}</h3>{picker}
          <div className="prTools">
            {workbench}
            {k===4&&!model&&study&&<button className="teamUtility" onClick={()=>open(model,null,'forecast')}>
              <IconChartBar/>{tr('产能与交期预评估 · 钻机七日计划|Capacity forecast · 7 days')}<IconArrowUpRight/></button>}
            {k===4&&openHistory&&<button className="teamUtility" onClick={openHistory}><IconHistory/>{tr('回看交接记录|Replay handoffs')}<IconArrowUpRight/></button>}
          </div>
        </>}

        {k===1?<details className="mpDrafts"><summary>{tr('工艺依据与交付对象|Inputs and recipients')}</summary><DepartmentRole {...{tr,k,navigate,model}} trial={brief!=null}/></details>:
          <DepartmentRole {...{tr,k,navigate,model}} trial={brief!=null}/>}
      </div>
      {process&&brief==null&&<TrialList ctx={ctx} from={1} visit={visit}/>}
      {!tool&&k!==1&&<OrderTask ctx={ctx} k={k}/>}
      <section className="rdTaskList">
        <button className="rdPickTask" aria-expanded={expanded} aria-controls="rdTaskRows" onClick={()=>{
          if(inline||brief!=null)backPanel()
          update({tasksClosed:expanded})
        }}><IconListCheck/>{tr(process?'工程任务|Engineering tasks':'部门任务|Department tasks')}<small>{k===1?queue.ready.length+queue.returned.length:queue.rows.length}</small><IconChevronDown/></button>
        <div id="rdTaskRows" hidden={!expanded}>
          {!!queue.returned?.length&&group('退回修订|Returned for revision',queue.returned)}
          {group('待本部门处理|Ready for this team',queue.ready,!queue.ready.length&&incoming[k])}
          {!!changes.length&&group('设计变更 · 待上游确认|Design changes · awaiting approval',changes)}
          {k===1&&<><h4>{tr('联合试制|Joint pilot')}</h4><OrderTask ctx={ctx} k={k}/></>}
          {!!samples.length&&group(k===1?'工艺示例 · 待设计签发|Studies · Awaiting design': '演示任务|Sample tasks',samples,process?'可先模拟加工和排样，图纸签发后才能提交工艺。|Explore and nest before issue. Approval requires a signed drawing.':'可先模拟，待上游确认后再提交。|Preview now. Submit after upstream approval.')}
          {!!queue.signed.length&&group(k===4?'已发布|Released':'本部门已确认|Signed by this team',queue.signed)}
        </div>
      </section>
    </div>
  </>
}
