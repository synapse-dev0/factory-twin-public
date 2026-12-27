import {compareNests} from './nestSearch'
import {trialCoupon,studyGroups,addRecord} from './nestStudy'
import {startNesting,layoutKey,partCount,sheetSize,processSummary,toolOrder,inHole,serial} from './plateNesting'
import {KitWorkbench,orderBrief,Sheet,cutterPose} from './OrderGraphics'
import {locked,nextOperation,receiveRemnant,orders,jobsFor,sheetId,complete,orderSheets,programFor} from './batchOrders'
import {ProjectFollow} from './FactoryLink'
import {schedule,portfolioPM} from './projectPlan'
import {canCheck} from './projectBridge'
import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {IconArrowRight,IconArrowUpRight,IconChevronLeft,IconChevronRight,IconFocus2,IconPlayerPlayFilled,IconPlayerPauseFilled,IconBuildingFactory2,IconCheck,IconX,IconRoute,IconFileDescription} from '@tabler/icons-react'
import {codes,models,colours,solve,trial,stamp,slots,boardNo,labelFor} from './engineeringBatch'
import {weeklyStudy} from './engineeringExchange'
import {floorTransfers,packetCode,stops} from './floorTransfers'

import {departments as names,sequenceOf,layoutOf,changePlan,signed,revision,rowsFor,releasedRows,inspectLayout,handoff,publishPlan,requestRevision,applyQueue} from './engineeringFlow'
import {DepartmentDesk,DelayNote} from './DepartmentDesk'
// The same role appears on the floor pin and in the fixed panel heading.
import {ProjectDesk,ProjectReceipts,modeOf,toolTitle} from './ProjectDesk'
import {projectOf,studyProject,chooseJob} from './engineeringProjects'
import './projectDesk.css'
import {teamStudy,teamQueue,teamJob,portfolio,processInbox,processPreview} from './departmentTasks'
import {processCatalog,referenceStudy} from './processCatalog'
import {trialStudy} from './trialRequests'
import {rankProduction} from './cutDecision'
import {mixedLayout,selectCutOrders} from './mixedCut'
import {FloorLink} from './DepartmentControls'
import {ncLayout,ncAt,blockTime} from './ncPlan'
import {saveStudy} from './manufacturing'
import {processPlan} from './processPlan'
import {positionRoute} from './processPlayback'
import {TeamMarker} from './TeamMarker'
import {projectGuide} from './projectGuidance'
import {PlateAnnotations} from './PlateAnnotations'
import {supplyMeasure} from './supplyMeasure'
import {DepartmentPin,TaskStatus} from './EngineeringGuide'
import {RdExplorer} from './RdExplorer'
import {links,playPhases,overviewSteps} from './floorOrientation'
import {BusinessRoute} from './EngineeringOverview'

const tasks=[
  '整机设计与部件拆解|Design & breakdown',
  '工艺路线与工装设计|Routing & tooling',
  '板件排样与切割程序校验|Plate layouts and toolpath checks',
  '机器人仿真与生产耗时分析|Robot simulation and line cycle analysis',
  '项目计划与试制跟踪|Project planning & pilots'
]
const code=n=>'MX-03 / R'+boardNo(n-1)

function Player({active}){
  return active?<IconPlayerPauseFilled/>:<IconPlayerPlayFilled/>
}
function Metric({label,value}){
  return <div className="engMetric"><span>{label}</span><strong>{value}</strong></div>
}
function ModelKey({tr}){
  return <div className="engLegend">{models.map((m,i)=><span key={m}><b style={{color:colours[i]}}>{codes[i]}</b>{tr(m)}</span>)}</div>
}
export function OfficeLink({ctx}){
  const {tr,engineering:{release,applied,inbox}={},set}=ctx
  if(!release&&!Object.keys(inbox||{}).length)return null
  return <div className="engOffice">
    <ProjectReceipts ctx={ctx}/>
    {release&&<button className="engReceived" onClick={()=>set({dispatchBatch:true})}>
      <span>{code(release.number)}　{tr(complete(ctx.engineering)?'已完工|Complete':applied?'已排产|Scheduled':'已接收 · 待排产|Received')}</span>{tr('查看|Open')}<IconChevronRight/>
    </button>}
  </div>
}
export function EngineeringFloor({ctx}){
  const {s,set,tr,go,engineering,updateEngineering}=ctx
  const {model}=engineering
  const update=patch=>updateEngineering(old=>({...old,...patch}))
  const panel=useRef(null)
  const [weldSide,setSide]=useState(0)
  const [section,change]=useState(s.lab.section)
  const pmModel=useMemo(()=>s.lab.pmModel??(section===4?portfolioPM(engineering)[0].i:2),[section,s.lab.pmModel,engineering.programs])
  const tool=section<0?'':s.lab.tool||'',legacy=tool==='batch'
  const checking=section===0&&tool==='design'
  // Opening a drawing or a requirement is a preview, not a new assignment.
  const team=section>0&&!legacy
  const previewJob=checking||team&&tool?s.lab.review:null
  const processBench=section===1&&!!tool&&!legacy
  const programming=section===2&&tool==='program'
  const sharedDesk=section===1||section===2||section===3
  const brief=sharedDesk&&!tool?s.lab.review?.brief:null
  const trialList=section===2&&!tool&&!!s.lab.review?.drawings
  const inline=team&&!processBench&&!programming&&!!tool&&!!previewJob?.inline
  const trialTicket=section===2&&s.lab.review?.trialId?engineering.trials?.find(t=>t.id===s.lab.review.trialId):null
  const inbox=useMemo(()=>sharedDesk&&!tool?processInbox(engineering,s.p,section):null,
    [section,tool,engineering.projects,engineering.pilots,s.p])
  const project=useMemo(()=>{
    if(trialTicket)return trialStudy(trialTicket,previewJob?.draft)
    if(inbox)return processPreview(inbox,engineering,s.lab.browse??engineering.focus,brief)??studyProject(projectOf(engineering),s.p)
    if(processBench&&previewJob?.reference)return referenceStudy(previewJob,s.p)
    if(team&&tool)return teamStudy(engineering,s.p,section,previewJob??{model:engineering.focus||0,job:projectOf(engineering).job})
    return studyProject(projectOf(engineering,team?s.lab.browse??undefined:previewJob?.model,previewJob?.job),s.p)
  },[trialTicket,inbox,brief,engineering.pilots,engineering.assignment,engineering.projects,engineering.jobs,engineering.focus,s.p,team,tool,section,s.lab.browse,previewJob?.model,previewJob?.job,previewJob?.draft,previewJob?.reference])
  const process=useMemo(()=>processBench?processPlan(project,previewJob,tool):null,
    [processBench,project,previewJob?.op,previewJob?.dimension,tool])
  // Only the engineer changes the selected operation. Fractional positions
  // feed the renderer during scrubbing, without updating React every frame.
  const routeId=process?.steps.map(step=>step.id).join('/')
  const playback=useMemo(()=>{
    if(!process)return null
    const index=process.steps.indexOf(process.op)
    return {last:process.steps.length-1,index,position:index,mix:1,slider:null}
  },[routeId,project.key,project.model,project.part?.id,project.source])
  function seekProcess(value,scrubbing=false,tab=null){
    playback.scrubbing=scrubbing
    const changed=positionRoute(playback,value)
    const op=process.steps[playback.index].id
    if(changed||previewJob?.treeOpen||previewJob?.tab||!scrubbing){
      set(d=>({lab:{...d.lab,tool:op==='fixture'?'fixture':'route',
        review:{...d.lab.review,op,tab,card:false,dimension:null,treeOpen:false}}}))
    }
  }
  // A click reveals only the selected cut or setup. Never advance to a
  // subsequent operation, or compete with the user's pointer on the rail.
  useLayoutEffect(()=>{
    if(!playback||playback.scrubbing||s.reducedMotion||!s.autoMotion)return
    let frame,start
    const animate=now=>{
      if(playback.scrubbing)return
      start??=now
      playback.mix=Math.min(1,(now-start)/540)
      if(playback.legend)playback.legend.hidden=playback.mix===1
      if(playback.mix<1)frame=requestAnimationFrame(animate)
    }
    frame=requestAnimationFrame(animate)
    return ()=>{
      cancelAnimationFrame(frame)
      if(!playback.scrubbing)playback.mix=1
      if(playback.legend)playback.legend.hidden=playback.mix===1
    }
  },[playback,process?.op.id,s.reducedMotion,s.autoMotion])
  const teamData=useMemo(()=>{
    if(!team)return null
    if(inbox)return {...inbox,panel}
    if(programming)return {...processInbox(engineering,s.p,2),panel}
    const queue=teamQueue(engineering,project.model,section)
    const records=new Map(queue.rows.map(p=>[p.job,studyProject(p,s.p)]))
    const catalog=processBench?processCatalog(project.model,s.p,records):null
    return {queue,records,panel,catalog}
  },[inbox,engineering.projects,engineering.pilots,section,team,project.model,s.p,processBench,programming])
  const toolingProject=inbox&&section===1?project:null
  const tally=useMemo(()=>tool==='portfolio'?portfolio(engineering,project.model):null,
    [engineering.projects,engineering.inbox,tool,project.model])
  const measurement=useRef(null),marker=useRef(null)
  const measure=useMemo(()=>checking?supplyMeasure(project,engineering,previewJob?.option):null,
    [checking,project,engineering.projects,previewJob?.option])
  const reviewDrawing=useMemo(()=>{
    if(tool!=='review'&&tool!=='route'&&tool!=='fixture')return null
    if(project.part)return project.part
    const spec=supplyMeasure(project,engineering)
    return spec?.book?.find(row=>row.id===spec.id)
  },[tool,project,engineering.projects])
  const task=useMemo(()=>projectGuide(project,engineering.inbox),[project,engineering.inbox])
  const motion=s.autoMotion,mode=programming?'nc':process?.mode||modeOf(tool,project)
  const [adjusted,setAdjusted]=useState(false)
  const [split,splitModel]=useState(!!s.lab.orderExploded&&legacy),[open,fixture]=useState(false),[preview,separate]=useState(null)
  const [row,pick]=useState(0),[u,scrub]=useState(0),[playing,roll]=useState(!programming&&section!==2&&!s.reducedMotion)
  // A single clock drives the cutter, selected block, time readout and scrubber.
  // Render the mechanics every frame, without rebuilding React panels every frame.
  const demand=ctx.cutRequest
  const selectionForCut=useMemo(()=>section===2?selectCutOrders(demand,s.cutChoice,!!engineering.cutting?.layout):null,
    [section,demand,s.cutChoice,engineering.cutting?.layout])
  const pilotInbox=section===2&&!tool&&!!s.lab.review?.pilot
  const pilotFill=(!locked(engineering)&&pilotInbox?s.lab.review.fill:null)??engineering.fill??(engineering.release?0:7)
  const batch=selectionForCut?.batch
  const mixed=programming&&!!batch&&!!previewJob?.mixed
  const mixedCfg=previewJob?.batchCfg??engineering.cutting?.layout?.cfg
  // No sheet solver runs for the order inbox. The floor shows source geometry.
  const ncPlan=useMemo(()=>!programming?null:mixed?mixedLayout(batch,mixedCfg):ncLayout(project),
    [programming,mixed,batch,mixedCfg,project])
  // Step through complete layouts recorded by the plant solver. No fabricated
  // interpolation or timer-based yield. The released layout stays untouched.
  const comparingOrders=mixed&&!!previewJob?.search
  const candidates=useMemo(()=>comparingOrders?compareNests(ncPlan):null,[comparingOrders,ncPlan])
  const proposals=useMemo(()=>candidates?rankProduction(ncPlan,candidates,previewJob?.goal,previewJob?.horizon):null,
    [ncPlan,candidates,previewJob?.goal,previewJob?.horizon])
  const attempt=previewJob?.attempt??0
  useEffect(()=>{
    if(!proposals?.trials?.[attempt]||previewJob.paused||s.info||s.region||typeof window==='undefined')return
    const timer=setTimeout(()=>set(d=>{
      const lab=d.lab
      if(lab?.tool!=='program'||!lab.review?.search||lab.review.paused)return {}
      return {lab:{...lab,review:{...lab.review,attempt:attempt+1}}}
    }),850)
    return ()=>clearTimeout(timer)
  },[proposals,attempt,previewJob?.paused,s.info,s.region])
  const intake=useMemo(()=>{
    if(section!==2||tool)return null
    if(pilotInbox)return orderBrief(s.en)
    if(brief!=null&&project.row)return {lines:[{part:project.part,row:project.row,order:project.part.id,qty:project.part.qty,unit:0}],units:[0],en:s.en}
    if(trialList||!demand)return {lines:[],units:[],en:s.en}
    return {id:demand.id,lines:selectionForCut.group?.lines||[],units:selectionForCut.selected.map(l=>l.unit),en:s.en}
  },[section,tool,brief,project,trialList,demand,selectionForCut,s.en,pilotInbox])
  const ncPage=ncPlan?.boards[Math.min(previewJob?.sheet||0,ncPlan.boards.length-1)]
  const ncTime=useRef({u:0}).current
  const ncTab=previewJob?.tab||(s.lab.taskOrigin?'code':'nest')
  const ncPose=programming?ncAt(ncPage,u):null
  const ncSelect=ncTab==='nest'?ncPage?.items.find(a=>a.i===previewJob?.slot)||ncPage?.items[0]:ncPose?.block.item
  function seekNc(value,play=false){
    ncTime.u=Math.max(0,Math.min(1,value))
    scrub(ncTime.u);roll(play)
  }
  function goNc(id){
    const b=ncPage.blocks[id]
    if(!b)return
    if(ncTab!=='nest'&&!nc.blocked)seekNc(blockTime(ncPage,b))
    if(ncTab==='nest')set(d=>({lab:{...d.lab,review:{...d.lab.review,slot:b.item.i}}}))
  }
  const nc=programming?{layout:ncPlan,board:ncPage,clock:ncTime,tab:ncTab,pose:ncPose,item:ncSelect,playing,u,seek:seekNc,
    select:goNc,blocked:!ncPlan.valid||!mixed&&!!project.block[2],follow:!!previewJob?.follow&&ncTab!=='nest'&&u<1&&ncPlan.valid&&(mixed||!project.block[2]),paths:previewJob?.paths!==false}:null
  useEffect(()=>{
    if(!programming||!playing||s.info||s.region||nc.blocked||!ncPage.seconds||typeof requestAnimationFrame==='undefined')return
    let frame,last,stamp=0
    const duration=Math.max(5000,Math.min(45000,ncPage.seconds*1000/36))
    const step=now=>{
      const dt=last==null||document.hidden?0:Math.min(500,now-last)
      last=now
      ncTime.u=Math.min(1,ncTime.u+dt/duration)
      if(now-stamp>48||ncTime.u===1){scrub(ncTime.u);stamp=now}
      if(ncTime.u===1)roll(false)
      else frame=requestAnimationFrame(step)
    }
    frame=requestAnimationFrame(step)
    return ()=>cancelAnimationFrame(frame)
  },[programming,ncPage,playing,s.info,s.region])
  const heading=useRef(null),anchor=useRef(null),canvas=useRef(null),pins=useRef([]),controller=useRef(null),state=useRef({})
  const [flowVisible,showFlow]=useState(false)
  const [cursor,selectPacket]=useState(null),[flowPause,freezeFlow]=useState(true)
  const steps=useMemo(()=>floorTransfers(engineering),[engineering.log])
  const index=Math.min(cursor??steps.length-1,steps.length-1)
  const packet=steps[index]
  const activeFlow=section<0&&flowVisible&&!!packet
  // No project is active merely because the modelling tools have defaults.
  const assignment=engineering.assignment
  const following=!!assignment&&!s.businessOverview&&assignment.model===project.model&&assignment.job===project.p.job
  const overview=section<0&&!following&&!activeFlow
  const [hover,setHover]=useState(-1),[tour,setTour]=useState(null)
  const [exploring,expandGuide]=useState(false)
  const explorer=useRef(null)
  function toggleGuide(value){
    setHover(-1)
    expandGuide(value)
  }
  useEffect(()=>{
    if(!exploring)return
    function escape(event){
      if(event.key!=='Escape')return
      event.preventDefault();event.stopPropagation()
      toggleGuide(false)
      explorer.current?.querySelector('.rxToggle')?.focus()
    }
    function outside(event){if(!explorer.current?.contains(event.target))toggleGuide(false)}
    document.addEventListener('keydown',escape,true)
    document.addEventListener('pointerdown',outside,true)
    return ()=>{
      document.removeEventListener('keydown',escape,true)
      document.removeEventListener('pointerdown',outside,true)
    }
  },[exploring])
  const phase=useRef({index:0,elapsed:0}),progress=useRef(null),tourGate=useRef(null)
  const step=overview&&tour?overviewSteps[tour.index]:null
  const linked=s.lab.linked
  const linkedRecord=engineering.programs?.[linked]
  const linkedReady=linkedRecord?schedule(linked,linkedRecord).missing.filter(k=>k<4&&canCheck(linkedRecord,linked,k)):[]
  const lit=step?step.desks:hover>=0&&hover<5?[hover]:[]
  const trial=useMemo(()=>{
    if(!step||step.production||!step.desks.includes(2))return null
    const part=project.source===0&&project.row?project:studyProject(projectOf({},0,0),s.p)
    return {project:part,layout:ncLayout(part)}
  },[step,project,s.p])
  const tourOrder=useMemo(()=>step?.production?selectCutOrders(demand)?.batch:null,[step?.production,demand])
  const tourPlan=useMemo(()=>tourOrder?(engineering.cutting?.layout||mixedLayout(tourOrder)):null,[tourOrder,engineering.cutting?.layout])
  const gateText=step?.gate==='orders'?'发出下料工单|Issue plate orders':
    step?.gate==='return'?'接收切割程序|Receive cutting programs':'接收工程文件|Receive engineering release'
  const orderAlert=tourPlan&&!tourPlan.valid
  const narration=orderAlert?tourPlan.issues[0].error:step?.screen==='nest'&&(tourPlan?.cfg.separate||tourPlan?.batch.lines.length===1)?
    '按下料工单核对板件数量、材料和排版，利用率按当前钢板计算。|Check the part count, material and utilisation on this sheet.':step?.line
  function stopOverview(){
    setTour(null)
  }
  // During a tour the camera and the highlighted desks share one clock.
  // Passing over a shortcut must not change either, even while paused.
  const inspect=tour?null:setHover
  function navigate(i,cut=false){
    if(i===5){
      stopOverview();setHover(-1)
      if(section===3)ctx.visitWeld(false)
      else if(cut)ctx.visitCut(false)
      else ctx.openRegion(-1,true)
    }else if(i!==section)visit(i)
  }
  function switchContext(){
    expandGuide(false)
    stopOverview();setHover(-1)
    if(!following)updateEngineering(e=>chooseJob(e,assignment.model,assignment.job))
    set(d=>({businessOverview:following,lab:{...d.lab,taskOrigin:null}}))
  }
  function playOverview(){
    expandGuide(false)
    setHover(-1)
    if(!tour)phase.current={index:0,elapsed:0}
    setTour(t=>t?{...t,playing:!t.playing}:{index:0,playing:true})
  }
  const clearFloor=overview&&!s.info&&!s.region
  useEffect(()=>{
    if(!clearFloor||!tour?.playing)return
    return playPhases(phase.current,overviewSteps.length,index=>setTour(t=>t&&index!=null?{index,playing:true}:null))
  },[clearFloor,tour?.playing])
  useEffect(()=>{
    if(!clearFloor||!tour)return
    const interrupt=e=>{
      // Let the button finish the click before moving its desk or hiding it.
      if(e.key==='Tab'||e.key==='Shift')return
      if(e.target?.closest?.('.rdRoute button,.deptTitle,header .language')&&(e.type==='pointerdown'||['Enter',' '].includes(e.key)))return
      if(e.key==='Escape')e.stopPropagation()
      stopOverview()
    }
    const types=['pointerdown','wheel','keydown']
    types.forEach(type=>window.addEventListener(type,interrupt,{capture:true,passive:true}))
    return ()=>types.forEach(type=>window.removeEventListener(type,interrupt,true))
  },[clearFloor,!!tour])
  const clock=useRef({key:'',progress:0})
  const flowButton=useRef(null)
  function stepFlow(dir){
    clock.current.key=''
    selectPacket((index+dir+steps.length)%steps.length)
  }
  function togglePlayback(){
    if(flowPause&&clock.current.progress>=1){
      clock.current.key=''
      selectPacket(0)
    }
    freezeFlow(!flowPause)
  }
  const flow=activeFlow?{packet,clock:clock.current,paused:flowPause||s.info||s.region,
    next:()=>index===steps.length-1?freezeFlow(true):stepFlow(1),meter:flowButton}:null
  const showPlant=activeFlow&&(packet.from===5||packet.to===5)
  function flipFlow(){
    if(!activeFlow)move(-1)
    clock.current.key=''
    selectPacket(null)
    freezeFlow(true)
    showFlow(!activeFlow)
  }
  const kitIntake=legacy&&section===2
  const caseTable=kitIntake&&!!s.lab.mxBench
  const simTable=caseTable&&s.lab.mxBench==='sim'
  const incoming=useMemo(()=>kitIntake&&!caseTable?orderBrief(s.en):intake,[kitIntake,caseTable,s.en,intake])
  // Trial layouts are local. Leaving the bench cannot alter a signed program.
  const [kitDraft,draftKit]=useState(null)
  const input=caseTable&&kitDraft?{...engineering,...kitDraft}:engineering
  const {width,fill=0,rules=0}=input
  const [studyRun,setStudyRun]=useState(null)
  const [runningSearch,search]=useState(false)
  const live=caseTable&&studyRun?.value.fill===fill&&(studyRun.value.rules||0)===rules&&studyRun.value.width===width&&studyRun.value.dedicated===(input.dedicated||0)?studyRun:null
  // A submitted layout is still available if review sends it back unchanged.
  // A new stock requirement, on the other hand, needs a fresh manual run.
  const existing=signed(engineering,2)||engineering.feedback===2
  const preparing=caseTable&&!live&&(!existing||width!==engineering.width||
    fill!==(engineering.fill||0)||rules!==(engineering.rules||0)||input.dedicated!==engineering.dedicated)
  const plan=useMemo(()=>{
    if(live)return live.value
    if(preparing||section===2&&!caseTable)return {width,fill,base:[],best:[]}
    const fallback=solve(width,input.dedicated,false,fill,rules)
    if(input.nestRows&&rules===(engineering.rules||0)&&fill===(engineering.fill||0)&&width===engineering.width&&(input.dedicated||0)===(engineering.dedicated||0))
      fallback.best=input.nestRows
    return fallback
  },[preparing,section,caseTable,live,width,fill,rules,engineering.rules,engineering.fill,input.dedicated,input.nestRows,engineering.width,engineering.dedicated])
  const study=useMemo(()=>section===4?weeklyStudy(s,engineering):null,[section,s.applied,s.appliedOption,engineering.studyOrder,engineering.studyCase])
  const solo=section===2&&preview!=null?preview:!!engineering.separate
  const candidate=live?.visible&&!simTable&&!solo?live.value:null
  const rows=candidate?candidate.rows:solo?plan.base:plan.best
  const advancing=!!candidate&&!candidate.done&&runningSearch
  const [reviewYield,setYield]=useState(null)
  const analysis=caseTable&&!simTable&&(!candidate||candidate.done)?reviewYield:null
  const [detail,setDetail]=useState(null)
  function pauseSearch(){
    search(false)
    if(live?.fast)setStudyRun({...live,fast:false})
  }
  function inspectDetail(next){
    if(next){cancelStudy();pauseSearch()}
    setDetail(next)
  }
  const [pendingStudy,setPending]=useState('')
  const analyst=useRef(null)
  // Do not run a cold comparison search on the UI thread. Changing the input
  // cancels any pending preview, including on return to the floor.
  function cancelStudy(){
    analyst.current?.terminate()
    analyst.current=null
    setPending('')
  }
  useEffect(()=>()=>analyst.current?.terminate(),[])
  function analyse(){
    const ready=groups=>{
      const group=groups.length-1
      setPending('');setDetail(null)
      setYield({groups,group,index:solo?0:groups[group].current})
    }
    const snapshot={width,fill,rules,dedicated:input.dedicated||0,base:plan.base,best:plan.best,alternatives:plan.alternatives}
    if(typeof Worker==='undefined')return ready(studyGroups(snapshot,input.dedicated))
    cancelStudy()
    const task=new Worker(new URL('./nestAnalysis.worker.js',import.meta.url),{type:'module'})
    analyst.current=task
    setPending('computing')
    const fail=()=>{if(analyst.current===task){cancelStudy();setPending('failed')}}
    task.onerror=fail
    task.onmessage=({data})=>{
      if(analyst.current!==task)return
      if(data.failed)return fail()
      cancelStudy();ready(data.groups)
    }
    task.postMessage({plan:snapshot,dedicated:input.dedicated||0})
  }
  function applySample(item,data,n){
    const mask=input.dedicated||0
    const opts={fill:data.fill,rules:item.rules,width,dedicated:mask,separate:false}
    if(locked(engineering)||!item.base||!inspectLayout(item.rows,opts).ok)return
    draftKit(d=>({...d,...opts}))
    separate(false);search(false);pick(n??0)
    setStudyRun({visible:false,value:{...opts,rows:item.rows,best:item.rows,base:item.base,
      alternatives:item.alternatives,rate:plan.rate,done:true}})
    workbench('sim')
  }
  function inspectCut({n,part}){
    if(candidate&&!candidate.done)return
    if(live)setStudyRun({...live,visible:false})
    const {board}=programFor({release:input,sheets:orderSheets(rows)},n)
    const block=board.blocks.find(b=>b.item.i===serial(part)&&(b.shared||b.pickup))
    pick(n);workbench('sim')
    if(block)seekKit(block.pickup?(block.cutEnd+block.end)/2/board.seconds:blockTime(board,block))
  }
  function optimise(patch={}){
    ctx.learn?.('done',2)
    cancelStudy();setDetail(null)
    setYield(null)
    const session=startNesting(patch.width??width,patch.dedicated??input.dedicated,Math.random,patch.fill??fill,patch.rules??rules)
    separate(false);pick(0)
    setStudyRun(addRecord({session,visible:true},session.read()))
    search(true)
  }
  function compareLayouts(){
    cancelStudy();setDetail(null)
    if(!live?.session)return
    if(!live.value.done&&typeof window!=='undefined'){
      setStudyRun({...live,fast:true})
      search(true);pick(0)
      return
    }
    const value=live.session.finish()
    search(false);pick(0)
    setStudyRun({session:live.session,value,visible:false})
  }
  useEffect(()=>{
    if(!advancing||s.info||s.region||typeof window==='undefined')return
    const session=live.session
    if(live.fast){
      // An early comparison uses the same solver. Yield between chunks so the
      // operator can still change the order set or leave the workbench.
      let pending
      const finish=()=>{
        if(document.hidden){pending=setTimeout(finish,100);return}
        const until=performance.now()+13
        while(session.prepare()){
          if(performance.now()>=until){pending=setTimeout(finish,0);return}
        }
        const value=session.next()
        setStudyRun(run=>run?.session===session?addRecord({...run,visible:!value.done,fast:!value.done},value):run)
        if(!value.done)pending=setTimeout(finish,0)
      }
      pending=setTimeout(finish,0)
      return ()=>clearTimeout(pending)
    }
    let warm
    const prepare=()=>{
      if(document.hidden||session.prepare())warm=setTimeout(prepare,24)
    }
    warm=setTimeout(prepare,24)
    const timer=setInterval(()=>{
      if(document.hidden)return
      const value=session.next()
      setStudyRun(run=>run?.session===session&&run.visible?addRecord(run,value):run)
      if(value.done)clearInterval(timer)
    },710)
    return ()=>{clearInterval(timer);clearTimeout(warm)}
  },[advancing,live?.session,live?.fast,s.info,s.region])
  const layoutChanged=caseTable&&!candidate&&!solo&&!!live&&
    layoutKey(plan.best)!==layoutKey(rowsFor(engineering))
  const comparing=caseTable&&(layoutChanged||rules!==(engineering.rules||0)||fill!==(engineering.fill||0)||solo!==!!engineering.separate||width!==engineering.width||
    !!input.coversFirst!==!!engineering.coversFirst||(input.dedicated||0)!==(engineering.dedicated||0))
  const selection=preparing?0:Math.min(rows.length-1,row)
  const coupon=simTable&&preparing
  const inProgress=simTable&&live&&!live.value.done
  const trialOrder=coupon?(jobsFor(fill).find(o=>o.model===s.lab.kitHighlight)??orders[0]):null
  const variant=s.lab.kitVariant??0
  const cutRows=useMemo(()=>coupon?[trialCoupon(trialOrder.model,variant)]:rows,
    [coupon,trialOrder?.model,variant,rows])
  const machine=useMemo(()=>simTable?
    programFor({release:input,sheets:orderSheets(cutRows)},selection):null,
    [simTable,cutRows,selection,input.coversFirst,width])
  const program=machine?.board
  function seekKit(value,play=false){
    ncTime.u=value
    roll(play);scrub(value)
  }
  const kitPose=simTable&&program?ncAt(program,u):null
  const kitNC=kitPose?{...machine,clock:ncTime,pose:kitPose,item:kitPose.block.item,playing,u,
    seek:seekKit,paths:true,tab:'sim',follow:!!s.lab.follow&&u<1,blocked:false,
    select:id=>{if(program.blocks[id])seekKit(blockTime(program,program.blocks[id]))}}:null
  useEffect(()=>{
    if(!simTable||!program||!playing||s.info||s.region)return
    const timer=setInterval(()=>{
      if(document.hidden)return
      const next=Math.min(1,ncTime.u+0.05/Math.max(6,program.seconds/36))
      seekKit(next,next<1)
    },50)
    return ()=>clearInterval(timer)
  },[simTable,program,playing,s.info,s.region])
  function selectTrial(model,kitVariant=0){
    seekKit(0)
    set(d=>({lab:{...d.lab,kitHighlight:model,kitVariant,treeOpen:false}}))
  }
  function workbench(view){
    if(view==='sim'&&candidate&&!analysis){
      // Freeze a running search at its best valid layout, without accepting it.
      // A completed search can go straight to its winning layout.
      search(false)
      setStudyRun({...live,fast:false,visible:!candidate.done})
    }
    cancelStudy();setDetail(null);setYield(null)
    seekKit(0)
    if(!view){setStudyRun(null);search(false);draftKit(null);separate(null);pick(0)}
    if(view&&!caseTable&&!kitDraft){
      draftKit({fill:pilotFill,rules:engineering.rules??0})
      setStudyRun(null)
      search(false)
    }
    set(d=>{
      const lab=d.lab
      if(!view&&lab.mxHome){
        return {lab:{...lab,tool:'',mxBench:null,mxHome:false,ncReview:null,review:{pilot:true},
          treeOpen:false,kitHighlight:null,follow:false,taskOrigin:null,listTop:0}}
      }
      // A scene pin can change the camera's department before lab.section
      // updates. The workbench shell must enter Nesting on both entry paths.
      const fromDesk=view&&!legacy
      return {lab:{...lab,section:2,current:2,...(fromDesk?{tool:'batch',mxHome:true,
        ncReview:programming?lab.review:null,review:null,manual:true}:{}),
        mxBench:view,follow:false,treeOpen:false,kitVariant:0,
        kitHighlight:view&&preparing?lab.kitHighlight:null}}
    })
  }
  // Share one source switcher without mixing draft NC settings or sign-offs.
  // Pausing a pilot run keeps its search session, including the current best.
  function switchSource(source){
    if(source==='pilot'){workbench('nest');return}
    const orders=source==='orders'
    if(orders&&!batch)return
    cancelStudy();setDetail(null);setYield(null);seekNc(0)
    if(caseTable)pauseSearch()
    set(d=>{
      const lab=d.lab,prior=(caseTable?lab.ncReview:lab.review)??{}
      const review={...prior,model:prior.model??project.model,job:prior.job??project.p.job,
        mixed:orders,treeOpen:false,search:false,follow:false}
      if(!!prior.mixed!==orders)Object.assign(review,{tab:'nest',sheet:0,slot:null,check:null})
      return {lab:{...lab,tool:'program',mxBench:null,mxHome:false,ncReview:null,
        kitHighlight:null,treeOpen:false,review}}
    })
  }
  const sources={selection:selectionForCut,pilotFill:kitDraft?.fill??pilotFill,switchSource}
  useEffect(()=>{
    if(pilotInbox&&s.lab.review.openPilot)workbench('nest')
  },[pilotInbox,s.lab.review?.openPilot])
  function pickLayout(single,n){
    separate(single);pick(n);seekKit(0)
  }
  const version=revision(engineering)
  // Keep the launching department on the navigation state, separate from
  // the active engineering assignment. A task can open at a different desk.
  const origin=s.lab.taskOrigin
  function visit(k,nextTool='',track=false,top=null,review=null){
    if(k===3&&['robot','line'].includes(nextTool))return ctx.openWeld('study',{model:review?.model??project.model,job:review?.job??project.p.job,linked:!!track})
    const home=nextTool==='overview',batch=nextTool==='batch'
    const taskOrigin=top!=null?(checking&&origin?origin:{section,model:project.model,top,allTasks:s.lab.allTasks}):
      home||batch||checking&&!track?null:origin
    move(k)
    set(d=>({...(processBench&&k===1&&review?.draft&&review.model===project.model&&review.job===project.p.job&&review.reference===previewJob?.reference?
      {processHolds:saveStudy(d,project,review)}:{}),lab:{...d.lab,section:k,current:k,tool:home?'':nextTool,mxBench:null,mxHome:false,ncReview:null,orderExploded:false,part:null,review,taskOrigin,
      tasksClosed:false,allTasks:false,browse:k>0&&section>0&&!track?project.model:undefined,listTop:0},businessOverview:home||batch?true:track?false:d.businessOverview}))
  }
  const listBack=!!origin
  const showBack=section>=0&&(tool||listBack)
  const backLabel=tr(legacy?'返回部门概览|Department overview':listBack?'返回任务列表|Back to task list':programming?'返回套料编程部|Back to Nesting & Cutting':processBench?'返回工艺工装部|Back to Process & Tooling':'返回部门概览|Back to department')
  function backPanel(){
    if(brief!=null){
      set(d=>({lab:{...d.lab,review:section===2?{drawings:true}:null,listTop:d.lab.review?.top||0}}))
      return
    }
    if(trialList){
      set(d=>({lab:{...d.lab,review:null,listTop:0}}))
      return
    }
    if(caseTable&&s.lab.treeOpen){set(d=>({lab:{...d.lab,treeOpen:false}}));return}
    if(caseTable){workbench(null);return}
    if(legacy){visit(section,'overview');return}
    const k=listBack?origin.section:section
    if(listBack&&origin.section===0&&(engineering.focus||0)!==origin.model)updateEngineering(e=>chooseJob(e,origin.model))
    move(k)
    set(d=>({businessOverview:team&&!listBack?d.businessOverview:true,lab:{...d.lab,section:k,current:k,tool:'',
      browse:k>0?(origin?.model??project.model):null,
      review:programming&&!mixed&&!listBack?{brief:project.key,trialId:trialTicket?.id,top:previewJob?.top||0}:null,part:null,taskOrigin:null,tasksClosed:false,
      allTasks:!!origin?.allTasks,listTop:origin?.top??previewJob?.top??0}}))
  }
  useLayoutEffect(()=>{
    if(!processBench)return
    const list=panel.current?.querySelector('.pwParts')
    if(!list)return
    const item=list.querySelector('.pwPart[aria-pressed=true]')
    const head=item?.closest('.pwBranch')?.querySelector('.pwAssembly')||list.querySelector('.pwAssembly[aria-expanded=true]')
    if(!head)return
    const frame=list.getBoundingClientRect()
    if(!previewJob?.filter?.trim()&&!previewJob?.tasksOnly){
      const start=head.parentElement.getBoundingClientRect().top
      if(previewJob?.expandedAssembly!=null||start<frame.top||start>frame.bottom-head.offsetHeight*2)
        list.scrollTop+=start-frame.top
    }
    if(!item)return
    const bounds=item.getBoundingClientRect(),top=frame.top+head.offsetHeight
    if(bounds.top<top)list.scrollTop+=bounds.top-top
    else if(bounds.bottom>frame.bottom)list.scrollTop+=bounds.bottom-frame.bottom
  },[processBench,project.key,previewJob?.filter,previewJob?.tasksOnly,previewJob?.expandedAssembly,previewJob?.locate,previewJob?.treeOpen,s.en])
  useLayoutEffect(()=>{
    const list=panel.current?.querySelector('.rdOverviewBody')
    if(!list)return
    const open=list.querySelector('.rdInspectOpen')
    if(!open){
      if(!tool)list.scrollTop=s.lab.listTop||0
      return
    }
    function reveal(){
      const bounds=open.getBoundingClientRect(),frame=list.getBoundingClientRect()
      // Move only the panel, and only far enough to reveal the complete check.
      const start=bounds.top-frame.top-9,end=bounds.bottom-frame.bottom+9
      list.scrollTop+=Math.min(start,Math.max(0,end))
    }
    reveal()
    const observer=new ResizeObserver(reveal)
    observer.observe(list)
    observer.observe(open)
    return ()=>observer.disconnect()
  },[section,tool,project.key,brief,s.lab.listTop,s.en])
  useEffect(()=>{
    if(!(showBack||brief!=null||trialList||section<0&&following&&listBack)||s.info||s.region||activeFlow)return
    const back=e=>{
      if(e.key!=='Escape'||document.querySelector('#rdSettings:popover-open'))return
      // Let the native search input clear itself before leaving a workbench.
      if((processBench||programming)&&e.target.type==='search'&&e.target.value){
        e.stopPropagation()
        return
      }
      e.stopPropagation()
      if(programming&&previewJob?.search){
        set(d=>({lab:{...d.lab,review:{...d.lab.review,search:false}}}))
        return
      }
      if((processBench||programming)&&previewJob?.treeOpen){
        set(d=>({lab:{...d.lab,review:{...d.lab.review,treeOpen:false}}}))
        return
      }
      if(caseTable&&pendingStudy){cancelStudy();return}
      if(caseTable&&analysis){setYield(null);return}
      if(caseTable&&detail){setDetail(null);return}
      backPanel()
    }
    window.addEventListener('keydown',back,true)
    return ()=>window.removeEventListener('keydown',back,true)
  },[section,tool,caseTable,s.lab.treeOpen,pendingStudy,analysis,detail,origin,following,s.info,s.region,activeFlow,project.key,project.model,mixed,previewJob?.top,previewJob?.treeOpen,previewJob?.search,brief,trialList])
  function move(k){
    expandGuide(false)
    cancelStudy();setDetail(null);setYield(null)
    setSide(0);draftKit(null);setStudyRun(null);search(false)
    stopOverview();setHover(-1);setAdjusted(false)
    splitModel(false)
    if(k<0)set(d=>({lab:{...d.lab,section:-1,current:-1,tool:'',mxBench:null,mxHome:false,ncReview:null,review:null,taskOrigin:null,tasksClosed:false,allTasks:false,browse:undefined,listTop:0}}))
    change(k)
    showFlow(false);freezeFlow(true)
    pick(0);fixture(false)
    separate(null);ncTime.u=0;scrub(0);roll(k!==2&&!s.reducedMotion)
    if(k<0){
      selectPacket(null);clock.current.key=''
    }
  }
  function pickTeam(id){
    const review={...previewJob,model:project.model,job:project.p.job}
    if(programming)return goNc(id)
    if(mode==='robot')return desk.seek(.5)
    if(mode==='portfolio'){
      const p=teamJob(engineering,id,4)
      review.model=id;review.job=p.job
    }else if(mode==='forecast')review.day=id
    else if(mode==='line'||mode==='route')review.station=mode==='route'&&review.station===id?null:id
    else if(mode==='fixture'){
      if(previewJob?.tab==='fixture')review.selectedJaw=id
      else review.draft={...review.draft,clamped:!project.p.clamped}
    }
    else return
    set(d=>({lab:{...d.lab,review},...(processBench&&review.draft?{processHolds:saveStudy(d,project,review)}:{})}))
  }
  function jump(k){if(k!==section)visit(k,k<0?'':'batch')}
  function selectSheet(i,model=null){
    pick(i)
    if(simTable&&model!=null){
      const {board}=programFor({release:input,sheets:orderSheets(rows)},i)
      const first=board.blocks.find(b=>b.item.model===model)
      if(first)return seekKit(blockTime(board,first))
    }
    seekKit(0)
  }
  function editPlan(patch,show=null,run=false){
    if(locked(engineering))return
    cancelStudy()
    if(!((patch.fill??fill)&toolOrder)&&((patch.rules??rules)&inHole))patch={...patch,rules:(patch.rules??rules)&~inHole}
    setYield(null)
    if('width' in patch||'dedicated' in patch||'fill' in patch||'rules' in patch){
      selectSheet(0);separate(false)
      if(caseTable&&run)optimise(patch)
      else {search(false);setStudyRun(null)}
    }
    setDetail(run?null:show)
    if('coversFirst' in patch)seekKit(0)
    if(caseTable)draftKit(d=>({...d,...patch}))
    else updateEngineering(e=>changePlan(e,patch))
  }
  function recall(i){
    updateEngineering(e=>requestRevision(e,i))
    jump(i)
  }
  function advance(){
    if(section===4){updateEngineering(publishPlan);return}
    if(section===2&&(!caseTable||preparing||inProgress||candidate||!simTable||!inspectLayout(rows,{...input,separate:solo}).ok))return
    const patch={...kitDraft,fill,rules,separate:solo,nestRows:solo?null:rows}
    updateEngineering(e=>handoff(comparing?changePlan(e,patch):section===2?{...e,fill,rules}:e,section))
    if(section===2){separate(null);workbench(null)}
  }
  function orderPick(n){
    if(section===0)splitModel(value=>!value)
    if(section===1)fixture(value=>!value)
    if(section===2)workbench('nest')
    if(section===3){if(u>=1)scrub(0);roll(!playing||u>=1)}
    if(section===4&&n>=0&&n<3)update({model:n})
  }
  const desk={ctx,tr,sources,preparing,trialOrder,variant,selectTrial,cutRows,inProgress,e:input,version,workbench,analysis,analyse,pendingStudy,cancelStudy,setYield,detail,setDetail:inspectDetail,applySample,inspectCut,trace:live?.trace,finishing:live?.fast,kitNC,optimise,compareLayouts,toggle:()=>search(!advancing),advance,jump,split,open,orderPick,weldSide,setSide,playing,section,candidate,advancing,program,pickLayout,comparing,model,selection,selectSheet,plan,solo,rows,change:editPlan,recall,
    selectModel:i=>update({model:i}),u,seek:value=>{roll(false);scrub(value)}}
  useEffect(()=>{if(s.lab.section!==section)move(s.lab.section)},[s.lab.section,s.lab.reset])
  useEffect(()=>{set(d=>({lab:{...d.lab,current:section}}))},[section])
  useLayoutEffect(()=>{
    state.current={section,autoPreview:section===3&&!tool?{ref:s.lab.review?.auto,project,w:engineering.weldCase,issue:engineering.factory?.orders?.[s.lab.review?.auto?.order??s.lab.issue]}:null,nestTrial:candidate,orderPick:legacy&&!caseTable?orderPick:null,orderPlan:legacy?engineering:null,weldSide,orderRevision:version,pmModel,pmPrograms:engineering.programs,
      projectOpen:section===4&&!tool?()=>ctx.openPM(pmModel):null,
      projectSelect:i=>set(d=>({lab:{...d.lab,pmModel:i}})),toolingProject,intake:incoming,ncDrawing:trial,en:s.en,flow,heading:heading.current,move,setAdjusted,stopOverview,tourPaused:!!tour&&!tour.playing,
      nearby:overview&&hover>=0?links[hover]:null,tourPlan,tourProgress:progress.current,tourGate:tourGate.current,
      overviewClock:step&&!s.region&&!s.info?phase.current:null,anchor:anchor.current,orientation:overview,ready:linked!=null&&section<0?(linkedReady.length?linkedReady:[4]):overview?lit:following&&!activeFlow&&!legacy?task.ready:null,batch:legacy,study:caseTable&&!preparing?plan:null,coversFirst:!!engineering.coversFirst,travel:s.region,motion:motion&&!s.info&&!s.region,
      model:legacy?model:project.model,split:split&&!mode,open,rows,width,row:selection,u,reduced:s.reducedMotion,
      inspection:checking?{project,option:previewJob?.option||0,measure,tag:measurement.current}:null,
      workspace:kitNC?{mode:'nc',nc:kitNC,topView:false,r:project,pick:kitNC.select,reduced:s.reducedMotion,motion:motion&&!s.info&&!s.region}:mode?{mode,nc,setup:process?.op.id==='fixture'&&['fixture','verify'].includes(previewJob?.tab),selectedJaw:previewJob?.selectedJaw??0,lockStep:previewJob?.lockStep,ncLabels:nc?measurement.current:null,process,playback,topView:!!previewJob?.topView,motion:motion&&!s.info&&!s.region,reduced:s.reducedMotion,r:project,drawing:process?.machined||reviewDrawing,pick:pickTeam,part:s.lab.part,split,u,tag:process||nc?null:marker.current,marks:process?measurement.current:null,station:previewJob?.station,day:previewJob?.day??0,output:study?.forecast.days.map(d=>d.done)||[]}:null}
  })
  useLayoutEffect(()=>{
    if(!ctx.surfaceReady||!ctx.floor)return
    const view=ctx.floor.attach(canvas.current,state,pins.current,k=>state.current.move(k),()=>state.current.stopOverview(),s.p,s.sim.plan)
    controller.current=view
    return ()=>{view.suspend();controller.current=null}
  },[ctx.surfaceReady,ctx.floor])
  useEffect(()=>{
    if(!(section===3&&legacy||mode==='robot')||!playing||s.info||s.region)return
    const timer=setInterval(()=>{if(!document.hidden)scrub(x=>x>=1?0:Math.min(1,x+.0125))},45)
    return ()=>clearInterval(timer)
  },[section,playing,s.info,s.region,mode,legacy,project.p.rapid])
  if(process||nc)return <div className={'engRoom processWorld'+(nc?' ncWorld':'')+(mixed&&ncTab!=='sim'?' mixPlan':'')}>
    <div className="engCanvas" ref={canvas}/>
    <ProjectDesk ctx={ctx} r={project} k={section} {...{tool,visit,backPanel}}
      teamData={{...teamData,nc,trialTicket,proposals,...sources,plan:process,playback,seekProcess,backLabel,anchor:measurement,reset:()=>controller.current?.reset()}}/>
  </div>
  if(caseTable)return <div className={'engRoom processWorld ncWorld'+(kitNC?'':' mixPlan')}>
    <div className="engCanvas" ref={canvas}/>
    <KitWorkbench {...desk}/>
  </div>
  return <div className={'engRoom'+(section<0?' all':' detail')+(checking?' rdInspecting':'')+(motion&&!s.reducedMotion?'':' holdTasks')+(overview?' rdOverview':'')+(step?' rdTour':'')+(step?.desks.length?' rdFocusing':'')}>
    <div className="engCanvas" ref={canvas}/>
    <div className="engTint"/>
    <ProjectFollow ctx={ctx}/>
    <div className="engHeading" ref={heading}>
      <h1><FloorLink ctx={ctx} showBack={!overview||!!tour||adjusted} onClick={()=>{
        if(section<0&&!tour)controller.current?.reset()
        move(-1)
        set({businessOverview:true,lab:{section:-1,current:-1,tool:'',manual:true}})
      }}/></h1>
    </div>
    {step&&<span className="rdTourNarration" role="status" aria-atomic="true">
      {tour.index+1} / {overviewSteps.length}　{tr(narration)}
    </span>}
    {checking&&project.row&&<PlateAnnotations project={project} bores={previewJob?.option===1}
      tr={tr} anchor={measurement} key={project.key}/>}
    {measure&&<div ref={measurement} className={'rdMeasure'+(measure.delta?' conflict':'')} key={project.key}>
      <svg aria-hidden="true"><path/><circle r="4"/></svg>
      <div className="rdMeasureCard" role="status" aria-live="polite">
        <div><b>{tr(measure.label)}</b>
          <strong>{measure.delta?'+'+measure.delta+' mm':tr('一致|Match')}</strong></div>
        <div><span>{tr('设计尺寸|Design')}</span><b>{measure.design}</b></div>
        <div><span>{tr('供货尺寸|Offered')}</span><b>{measure.offer}</b></div>
      </div>
    </div>}
    {checking&&<div className="rdFocusReadout">
      <span>{project.part?.id||project.key}　·　{tr(project.source===2?'核对外购要求|Purchasing check':project.row?'核对图纸|Drawing check':'核对加工尺寸|Dimension check')}</span>
      <b>{tr(project.name)}{!project.model&&project.row&&!project.p.extraDrawing?' · '+tr(project.row.label):''}</b>
    </div>}
    {team&&mode&&<TeamMarker {...{tr,mode,tool,u,study,tally}} tag={marker} r={project} drawing={reviewDrawing} review={previewJob}/>}
    {!legacy&&!checking&&!activeFlow&&following&&!mode&&<TaskStatus {...{tr,project,section,mode,switchContext}} guide={task} backToList={listBack?backPanel:null}/>}
    {section<0&&<>
      {activeFlow&&<div className={'transferHud '+packet.kind} ref={flowButton}>
        <div className="transferMeta">
          <span className="transferMode"><IconRoute/>{tr('交接记录|History')}</span>
          <code>{packetCode(packet)}　{boardNo(index)} / {boardNo(steps.length-1)}</code>
          <button disabled={steps.length<2} aria-label={tr('上一条流转|Previous transfer')} onClick={()=>stepFlow(-1)}><IconChevronLeft/></button>
          <button aria-label={tr(flow.paused?'播放流转|Play transfers':'暂停流转|Pause transfers')} onClick={togglePlayback}><Player active={!flow.paused}/></button>
          <button disabled={steps.length<2} aria-label={tr('下一条流转|Next transfer')} onClick={()=>stepFlow(1)}><IconChevronRight/></button>
          <button aria-label={tr('关闭记录|Close history')} onClick={flipFlow}><IconX/></button>
        </div>
        <div className="transferNames"><b>{tr(stops[packet.from])}</b><IconArrowRight/><b>{tr(stops[packet.to])}</b></div>
        <div className="transferInfo">{tr(packet.label)}　·　{tr(packet.detail)}</div>
        <i/>
      </div>}
      {names.map((n,i)=><DepartmentPin key={n} {...{tr,i,project,move,visit,overview,lit,inspect}} hidden={!!step?.desks.length&&!lit.includes(i)} guide={task} pinRef={el=>pins.current[i]=el}
        task={tasks[i]} packet={activeFlow?packet:null}/>)}
      {activeFlow&&<span ref={el=>pins.current[5]=el} className={'transferFile '+packet.kind}><IconFileDescription/>{tr(packet.label)}</span>}
      {showPlant&&<span className="transferOffice" ref={el=>pins.current[6]=el}><IconBuildingFactory2/>{tr('厂区 · 制造办公室|Plant office')}</span>}
    </>}
    {section>=0&&<aside ref={panel} className="engPanel projectPanel" aria-label={tr(names[section])}>
      <div className="engPanelHead">
        <div className="dpIdentity">
          <h2>{tr(names[section])}</h2>
          <span>{tr(tasks[section])}</span>
        </div>
        <button aria-label={tr('楼层全景|Floor')} title={tr('楼层全景|Floor')} onClick={()=>jump(-1)}><IconX/></button>
      </div>
      {showBack&&!checking&&!inline&&<div className="rdPanelNav">
        <button aria-label={backLabel} onClick={backPanel}><IconChevronLeft/>{backLabel}</button>
        <span>{tr(toolTitle(section,tool))}</span>
      </div>}
      {!legacy?<ProjectDesk openHistory={steps.length?flipFlow:null} following={following} ctx={ctx} r={project} k={section} task={task} navigate={navigate} {...{tool,visit,study,backPanel}} teamData={section===2?{...teamData,trialTicket,...sources,pilotInbox}:teamData} player={{playing,u,seek:desk.seek,toggle:()=>roll(!playing)}}/>:<DepartmentDesk key={section} {...desk}/>}
    </aside>}
    {step?.gate&&<div className="rdGate" ref={tourGate}>
      <IconBuildingFactory2/><div><b>{tr('制造办公室|Plant office')}</b>
        <span>{tr(orderAlert?'工单待复核|Check orders':gateText)}</span>
        {tourPlan&&<code>{tourPlan.batch.id} · {step.gate==='orders'||orderAlert?
          tourPlan.batch.lines.length+' '+tr('单|orders')+' / '+tourPlan.qty+' '+tr('件|pcs'):
          tourPlan.boards.length+' '+tr('张|sheets')+' / '+Math.ceil(tourPlan.seconds/60)+' min'}</code>}
      </div>
    </div>}
    {overview&&<BusinessRoute {...{tr,lit,tour,playOverview,stopOverview,navigate,progress,inspect}}
      plant={hover===5||!!step?.gate}/>}
    {overview&&<div className="rdFloorActions" ref={explorer}>
      {!tour&&ctx.learning&&<RdExplorer ctx={ctx} open={exploring} toggle={toggleGuide} inspect={inspect} navigate={navigate}/>}
      {assignment&&<button className="rdResume" onClick={switchContext}><IconRoute/>{tr('继续任务|Resume task')}<IconArrowRight/></button>}
    </div>}
    {adjusted&&<button className="rdReset" onClick={()=>controller.current?.reset()} title={tr('重置视角|Reset view')} aria-label={tr('重置视角|Reset view')}><IconFocus2/></button>}
  </div>
}

export function ShiftStudy({ctx}){
  const {tr,set,engineering:{release,applied,mxReturns=[]},updateEngineering,enterLab}=ctx
  const [priority,reorder]=useState(applied?.priority??release.priority??false)
  const [minute,time]=useState(0),[running,play]=useState(false),[visible,preview]=useState(false)
  const rows=useMemo(()=>releasedRows(release),[release])
  const plantBoards=useMemo(()=>{
    const sheets=orderSheets(rows)
    return sheets.map(sheet=>({sheet,board:programFor({release,sheets},sheet.n).board}))
  },[release,rows])
  const nesting=processSummary(rows,release.width)
  const base=trial(rows,false,release.firstCheck),result=trial(rows,priority,release.firstCheck)
  const order=result.queue.map(b=>boardNo(b.id)).join(' → ')
  const current=applied?.priority===priority
  const run=ctx.engineering.mxRun?.release.number===release.number?ctx.engineering.mxRun:null
  const next=nextOperation(run)
  const active=result.queue.find(b=>b.end>minute)
  useEffect(()=>{
    if(!running)return
    if(minute>=result.end){play(false);return}
    const id=setTimeout(()=>time(minute+1),185)
    return ()=>clearTimeout(id)
  },[running,minute,result.end])
  function feed(i){
    if(result.weld[i].end<=minute)return tr('已焊接|Welded')
    if(result.weld[i].start<=minute)return tr('焊接中|Welding')
    if(result.ready[i]<=minute)return tr('已备齐|Ready')
    const delivered=result.queue.filter(b=>b.arrival<=minute).flatMap(b=>b.row).filter(p=>p.i===i).length
    return delivered+' / 8'
  }
  return <div className="engShift">
    <button className="engText" onClick={()=>set({dispatchBatch:false})}><IconChevronLeft/>{tr('制造办公室|Office')}</button>
    <div className="engStatus"><IconCheck/>{tr('已接收工程方案|Received')}　{code(release.number)}</div>
    <ModelKey tr={tr}/>
    <Metric label={tr(layoutOf(release))+' · '+release.width*6+' mm'} value={tr(sequenceOf(release))}/>
    {current&&(!run||next)&&<button className="engMain mxDispatch" onClick={()=>ctx.runOrderJob()}>
      {tr(!run?'派工至下料工位|Dispatch to cutting':next.stage===0?'继续切割下料|Resume cutting':next.stage===2?'继续结构件焊接|Resume welding':'继续整机总装|Resume assembly')}<IconArrowRight/></button>}
    {run&&<div className="mxCounts">{tr('已切钢板|Sheets')} {run.cut.length}/{run.sheets.length} · {tr('履带梁|Frames')} {run.frames.length}/6 · {tr('总装|Built')} {run.machines.length}/3</div>}
    {run&&!next&&<div className="mxReceipt">
      <b>{tr(release.fill?'试制与补库完成 · 查看板件来源|Pilot and stock orders complete':'三笔订单已完工 · 查看板件来源|All three orders reported · Trace plates')}</b>
      {jobsFor(release.fill).map(part=>{
        const id=part.id
        return <details key={id}><summary style={{color:part.color}}>{id}　{tr(part.name)}</summary>
          {run.sheets.map(sh=>sh.kits.filter(k=>k.i===part.model).map(k=>
            <div key={k.id}><b>{sheetId(sh.n)} → {k.id}</b><br/>{k.parts.map(p=>p.key).join('　')}</div>))}
        </details>
      })}
    </div>}
    <Metric label={tr('放行节点|Release gate')} value={tr(release.firstCheck?'首件确认 · 4 分钟|First-piece hold · 4 min':'常规检验|Standard')}/>
    <Metric label={tr('工程建议|Engineering proposal')} value={tr(release.priority?'优先保障 C|C first':'原始顺序|Original')}/>
    <div className="engChoices">{[false,true].map(b=><button key={+b} className={priority===b?'sel':''} disabled={!!run} onClick={()=>{reorder(b);play(false);time(0);preview(false)}}>{tr(b?'优先保障 C|C first':'原始顺序|Original')}</button>)}</div>
    <Metric label={tr('切割顺序|Sequence')} value={order}/>
    {!!release.fill&&<small>{tr('下料后分流 · 试制 24 件送焊接，补库 |After cutting · 24 to welding, ')}{partCount(release.fill)-24}{tr(' 件送备件库。| to stores.')}</small>}
    {applied&&!current&&<small>{tr('模拟排产中 · 尚未应用到本批|Trial · not applied')}</small>}
    <div className="engQueue">{result.queue.map(b=><div key={b.id} className={visible&&active?.id===b.id?'cutting':''}>
      <Sheet sheet={plantBoards[b.id].sheet} className="engPlate" width={release.width}
        pose={visible?cutterPose(plantBoards[b.id].board,Math.max(0,Math.min(1,(minute-b.start)/(b.cutEnd-b.start)))):null}/>
      <code>{boardNo(b.id)} · {labelFor(b.row)} · {sheetSize(b.row,release.width)} mm</code></div>)}</div>
    {!!release.rules&&<div className="mxReceipt">
      <b>{tr('工艺复核|Process review')}　{tr('共边|Shared')} {nesting.pairs} · {tr('孔内|In holes')} {nesting.inside}</b>
      {!!nesting.required&&<p>{tr('窄板实测可用宽度需 ≥ |Verify usable stock width ≥ ')}{nesting.required} mm</p>}
      {!!nesting.pairs&&<p>{tr('复核共边首件尺寸与热变形。|Check first shared cut dimensions and distortion.')}</p>}
      {!!nesting.inside&&<p>{tr('确认孔内圆坯已取出，再放行母件切割。|Verify disc pickup before cutting the host.')}</p>}
    </div>}
    {!!mxReturns.length&&<div className="mxReceipt"><b>{tr('余料台账 · Q355B / 16 mm|Offcut ledger · Q355B / 16 mm')}</b>
      {mxReturns.map(t=><div key={t.id}>{t.id} · {t.sheet} · {t.w} × {t.h} mm
        {t.verified?<small>　{tr('已复测入库|Received')}</small>:<button className="engText" onClick={()=>updateEngineering(e=>receiveRemnant(e,t.id))}>{tr('模拟复测入库|Simulate inspection and receipt')}</button>}</div>)}
    </div>}
    <div className="engCompare">
      {[tr('订单|Job'),tr('需料|Need'),tr('原到料|Before'),tr('预计到料|Arrival')].map(x=><small key={x}>{x}</small>)}
      {codes.map((c,i)=><React.Fragment key={c}><b style={{color:colours[i]}}>{c}</b><code>{stamp(slots[i])}</code><code>{stamp(base.ready[i])}</code>
        <code className={result.delay[i]?'warn':'ok'}>{stamp(result.ready[i])}</code></React.Fragment>)}
    </div>
    <DelayNote tr={tr} result={result}/>
    <button className="engMain" disabled={current||!!run} onClick={()=>updateEngineering(e=>applyQueue(e,priority))}>{tr(current?'当前顺序已应用|Schedule applied':'应用本批排产|Apply schedule')}<IconCheck/></button>
    <button className="engText" onClick={()=>{if(minute>=result.end)time(0);preview(true);play(!running)}}><Player active={running}/>{tr(running?'暂停推演|Pause':'推演切割、配送与焊接|Simulate cutting to weld')}</button>
    {visible&&<>
      <div className="engScrub"><code>{stamp(minute)}</code><input type="range" min="0" max={result.end} step="1" value={minute} aria-label={tr('班次推演时间|Shift clock')} onChange={e=>{play(false);time(+e.target.value)}}/></div>
      <Metric label={tr('切割设备|Cutter')} value={active?minute>=active.cutEnd?tr('首件确认|First-piece hold'):'NC-'+boardNo(active.id):tr('完成|Done')}/>
      <Metric label="AGV" value={result.queue.filter(b=>b.depart<=minute&&b.arrival>minute).map(b=>tr('配送中|Moving')+' · '+boardNo(b.id))[0]||tr('空闲 / 回程|Idle / return')}/>
      {models.map((n,i)=><Metric key={n} label={tr(n)} value={feed(i)}/>)}
    </>}
    <p>{tr('模拟单机 08:00 开工。每张备料 3 分钟，每件切割 1 分钟。配送 4 分钟，返程 3 分钟，每单组焊 6 分钟。|Start 08:00. Setup 3 min/sheet, cutting 1 min/part. AGV 4 min out, 3 back. Welding 6 min/order.')}</p>
    <button className="engText" disabled={!!run&&!!next} onClick={()=>{updateEngineering(e=>changePlan(e,{width:e.release.width===600?560:600},'stock'));enterLab(2)}}>{tr(release.width===600?'模拟宽板缺货 · 发回异地重新套料|Narrow stock · request revision':'恢复宽板供应 · 重新套料|Wide stock restored · re-nest')}<IconArrowUpRight/></button>
    <button className="engText" onClick={()=>enterLab(4)}><IconBuildingFactory2/>{tr('返回项目管理部 · 联合评审|Project Management · Review')}</button>
  </div>
}
