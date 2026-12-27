import {taskKey} from './engineeringProjects'
import {dispatch,nextOperation as nextOrderOperation,programFor,recordOperation,orderId,frameId,sheetId} from './batchOrders'
import {OrderShop} from './OrderGraphics'
import {FloorLink} from './DepartmentControls'
import {projectAction,factoryAction,reconcile} from './projectBridge'
import {linkedJournal,currentStep,activeOrders,orderBy,complete} from './factoryOrders'
import {scheduleLoad,attachLoad} from './sharedLoad'
import {FlowCenter,FlowEntry} from './FactoryLink'
import {ProjectPilot} from './ProjectPilot'
import {PilotInbox} from './ProjectHub'
import {programs,projectTab} from './projectPlan'
import {TwinMark} from '../TwinMark'
import {FactoryMap,MapControl} from './FactoryMap'
import {packetName} from './mixedCut'
import {productionRequest} from './cutFlow'
import {AutomationBench} from './AutomationBench'
import {WeldEntry} from './PlantWeld'
import {transition} from './weldStudy'
import {ShopCut,OpenShopCut} from './ShopCut'
import {linkPattern,cutPattern} from './loadPlan'
import {nextOperation,routeOperation} from './routeCell'
import {lineOf,routesByLine,parallelPlan,parallelAt} from './productionRoutes'
import {ledger} from './ledger'
import {passport} from './materials'
import {FleetPick} from './MaterialHud'
import {places} from './sitePlan'
import {BusinessDesk,DateNote,DayRail,Engineer} from './Control'
import {loadLearning,saveLearning,learn as changeLearning,cueFor} from './rdLearning'
import {RdCue,anchorCue} from './RdExplorer'
import {WorkTrace} from './ProductionTrace'
import {launchJob,reportJob,projectedReceipts} from './shopExecution'
import {JobHud,ShopInbox} from './ShopDispatch'
import {options,paths,lotInfo,evaluateWeek,dateOf,ops,codeOf,assemblyStep} from './horizon'
import {IconSparkles} from '@tabler/icons-react'
import React,{useEffect,useState,useRef,useMemo,useLayoutEffect} from 'react'
import {IconBuildingFactory2,IconAssembly,IconTimeline,IconInfoCircle,IconMaximize,IconRoute,IconChevronRight,IconChevronLeft,IconPlayerPlayFilled,IconPlayerPauseFilled,IconX,IconArrowRight,IconAdjustmentsHorizontal,IconCube} from '@tabler/icons-react'
import {defaults,run,shiftLoads,duration,parts,stages,operators,clock,operation,stationPart,partStation,WHOLE,fittingPart} from './simulation'
import {Desk,Knob} from './Desk'
import {createWorld,showsProjection} from './view'
import './rig.css'
import './horizon.css'
import './estate.css'
import {HudOpen,WeldHud} from './Hud'
import './hud.css'
import {Briefing} from './Briefing'
import {investigation,reviewScene,segmentBounds} from './delivery'
import {CampusHud,CampusAnchors,CampusSettings,campusTourSteps,MotionControl,SceneAccess,OfficeTargets,ViewDock,CampusRoute} from './CampusHud'
import './briefing.css'
import './campus.css'
import './management.css'
import {draftKey,designBrief} from './designPolicy'
import {productBook,commitPart,issueDesign} from './workbench.js'
import {excavatorBook} from './excavatorBook.js'
import {PartsPanel,PartCaption} from './PartsPanel'
import {BlankBoard,BlankDesk} from './NestStudio'
import {limits} from './priority'
import {receiptStudy,recoveryStudy} from './decisions'
import {withShiftResources} from './fulfilment'
import {assemblyBook,plateBook,instanceId,machined} from './partBook'
import {nestDefaults,layoutBatch,family,toMachine} from './blankPlan'
import './preparation.css'
import {AssemblyTags,ExplodeHud,RigCard} from './ExplodeHud'
import {stepReveal,toggleReveal} from './explosion'
import {play,seek as seekRig,focusAssembly,focusDrawing,selectedEntry,advanceRig,overviewRig} from './rigSequence'
import {createFloorCache} from './floorCache'
import {EngineeringFloor} from './EngineeringFloor'
import {SceneSettings} from './EngineeringOverview'
import './engineeringFloor.css'
import './engineeringGuide.css'
import './engineeringOverview.css'
import {CloudTransit,SiteControl} from './RegionalMap'
import {runFlight,atSite} from './cloudFlight'
import {loadOnboarding,detectOnboarding,clearOnboarding,dismissTip} from './campusOnboarding'
import {CampusGuide,CampusGuideToggle,ContextualTip,CausalToast} from './CampusGuide'
import './campusGuide.css'
import './regional.css'
import './operationsWorkbench.css'
import './industrialUI.css'
const systemName='工程装备制造数字孪生|Construction Equipment Manufacturing Digital Twin'
const leaveDetail={floorTask:null,shiftFocus:false,campusTour:null,campusAdjusted:false,mxJob:null,track:null,pmDesk:null,weldView:null,autoTask:null,designModel:0,ncDesk:null,productDesk:null,designDraft:null,bomFilter:'',bomChangedOnly:false,bomOpen:false,officeDesk:-1,officeTask:null,region:null,lab:false,dispatchBatch:false,unitFocus:false,partFocus:false,stopAtJoint:false,orbitActive:false,spread:0,scope:0,sequence:0,pausedDir:0,freeze:false,backOnly:false,spotlight:-1,openBudget:false,previewFloor:false,dispatchView:false,traveler:null,partMode:0,parallel:false,consignment:false,ticketId:null,routePlay:false,routeU:0,audit:null,routing:null,material:null,reference:false,drill:false,cutJob:null,cutReject:null,nestPlay:false,scrub:0,nestError:'',boardZoom:1}
const initial={floorOrders:{},limits,stockRev:1,journal:{},...leaveDetail,drawing:'',occurrence:0,query:'',layouts:{},layer:0,sceneMenu:false,compactHud:false,fold:false,shot:"auto",inspect:0,page:0,en:false,stage:-1,u:0,running:false,chain:0,speed:1,selected:WHOLE,over:-1,
  explode:0,autoMotion:true,autoOrbit:true,top:false,flow:false,hours:4,linePlay:false,tab:0,study:5,info:false,menu:false,pop:false,guideOpen:false,causalToast:null,onboarding:{done:{},dismissed:{}},
  option:options,appliedOption:options,day:0,unit:1,node:0,journey:false,engineer:false,walk:-1,applied:defaults,p:defaults,version:1}
export const lang=(label,en)=>label?.split('|')[+en]||label?.split('|')[0]
const pad=n=>String(n).padStart(2,'0')
const tours=['六道工序巡览|Shop tour','结构件焊接|Structural welding','生产决策仿真|Plan comparison','整机制造全程|Full production']
const tourStops=[[0,'receive'],[6,2],[7,'test']]
export function PlaybackStats({stats={},tr}){
  const views=[['aerial','动态鸟瞰|Aerial'],['flow','工艺流向|Process flow'],['entry','进入工位|Approach'],['weld','焊接演示|Welding']]
  for(const [key,label] of [['cut',stages[0]],['prep',stages[1]],['mill',stages[3]],['paint',stages[4]],['assembly',stages[5]],['line','工位分解|Stations'],['parallel','多线同屏|Parallel'],['dispatch','主机出厂|Dispatch']]){
    if(stats[key])views.push([key,label])
  }
  return <section className="playbackStats">
    <h3>{tr('本机渲染帧率|Local rendering rate')}</h3>
    <dl>{views.map(([key,label])=>{
      const sample=stats[key]
      return <div key={key}><dt>{tr(label)}</dt>
        <dd>{sample?<><b>{sample.fps.toFixed(1)} FPS</b><small>{sample.width} × {sample.height} px</small>{Number.isFinite(sample.maxGapMs)&&<small>{tr('最长间隔|Max gap')} {sample.maxGapMs} ms</small>}</>:tr('未采样|No sample')}</dd>
      </div>
    })}</dl>
    <p>{tr('显示各阶段最近采样的平均帧率、画布分辨率和最长绘制间隔。连续低帧率时会自动降低三维分辨率。暂停和后台时间不计入，刷新后清空。|Average draw rate, canvas size and longest draw interval in each latest sample. Sustained slow frames lower 3D resolution. Pauses and background time are excluded. Reload to clear.')}</p>
  </section>
}
function devPreview(){
  return import.meta.env.DEV&&typeof window!=='undefined'?new URLSearchParams(window.location?.search).get('preview'):null
}
export function App(){
  const [data,write]=useState(()=>{
    const autoMotion=typeof matchMedia==='undefined'||!matchMedia('(prefers-reduced-motion: reduce)').matches
    // A direct local review link opens the same workbench as the R&D floor.
    const preview=devPreview()
    const start=preview==='coordination'?{...initial,track:{id:'EM-S01',mode:'plan',cell:false}}:
      preview==='rd-home'?{...initial,page:2,tab:2,flow:true,businessOverview:true,lab:{section:-1,current:-1,tool:''}}:
      preview==='orders'?{...initial,page:2,tab:2,flow:true,businessOverview:true,lab:{section:2,current:2,tool:'program',manual:true,review:{mixed:true,tab:'nest'}}}:
      preview==='nesting'?{...initial,page:2,tab:2,flow:true,businessOverview:true,lab:{section:2,current:2,tool:'',manual:true,review:{pilot:true,openPilot:true}}}:
      preview==='automation-home'?{...initial,page:2,tab:2,flow:true,lab:{section:3,current:3,tool:''}}:
      preview==='automation'?{...initial,page:2,tab:2,flow:true,lab:{section:3,current:3,tool:''},weldView:'study'}:
      preview==='project-home'?{...initial,page:2,tab:2,flow:true,lab:{section:4,current:4,tool:''}}:
      preview==='project'?{...initial,page:2,tab:2,flow:true,lab:{section:4,current:4,tool:'',pmModel:2},pmDesk:{model:2,tab:'impact',shop:false}}:
      preview==='process'?{...initial,page:2,tab:2,flow:true,lab:{section:1,current:1,tool:'route',review:{model:0,job:0}}}:initial
    try{return {...start,autoMotion,autoOrbit:autoMotion,en:localStorage.getItem('rig-language')==='en',onboarding:loadOnboarding()}}catch{return {...start,autoMotion,autoOrbit:autoMotion}}
  })
  const [raw,commitEngineering]=useState(()=>{
    const engineering={width:600,release:null,applied:null,model:0}
    if(devPreview()==='automation')return reconcile(engineering,{...engineering,weldCase:transition(undefined,'request')},initial.p)
    return devPreview()==='coordination'?factoryAction(engineering,'','seed'):engineering
  })
  const [learning,updateLearning]=useState(loadLearning)
  const learn=(type,id)=>updateLearning(old=>changeLearning(old,type,id))
  useEffect(()=>{saveLearning(learning)},[learning.done,learning.hidden,learning.muted])
  const updateEngineering=fn=>commitEngineering(old=>reconcile(old,typeof fn==='function'?fn(old):fn,data.p))
  const engineering=useMemo(()=>raw.pilots?{...raw,projects:{...raw.projects,...raw.pilots}}:raw,[raw])
  const joint=useMemo(()=>raw.factory?scheduleLoad(raw.factory):null,[raw.factory])
  const journal=useMemo(()=>raw.factory?.orders?{...data.journal,...linkedJournal(raw.factory.orders,data.stockRev)}:data.journal,[raw.factory?.orders,data.journal,data.stockRev])
  const guided=data.chapter!=null
  const savedDesk=useRef(null)
  function visit(chapter,choice=0){
    if(!guided)savedDesk.current={...data,over:-1,engineer:false,sceneMenu:false,menu:false,pop:false,rail:false,walk:-1,journey:false,running:false,linePlay:false}
    const origin=savedDesk.current
    const review=data.review??investigation(week,data.option,p)
    write({...initial,limits:origin.limits,journal:origin.journal,stockRev:origin.stockRev,autoMotion:origin.autoMotion,p:origin.p,applied:origin.applied,version:origin.version,option:origin.option,
      appliedOption:origin.appliedOption,review,...reviewScene(chapter,review,choice),en:data.en})
  }
  const closeReview=()=>write({...savedDesk.current,en:data.en})
  function preview(){
    closeReview()
    go(0)
    set({option:data.option,previousOption:savedDesk.current.option})
  }
  function navigate(next,tab){
    if(guided){
      closeReview()
      // Keep the inspected order, while leaving the review trial unapplied.
      if(next!==0)set({unit:data.unit,selected:data.selected})
    }
    go(next,tab)
  }
  function traceRisk(){
    const {week,unit,due}=data.review
    navigate(2,4)
    set({unit,day:due,selected:week.issue<0?WHOLE:week.issue,node:0})
  }
  const set=patch=>write(d=>{
    const result=typeof patch==='function'?patch(d):patch
    // A preview is scoped to one drawing. Leaving it never approves a change.
    const leavePreview=d.designDraft&&!('designDraft' in result)&&(
      ('drawing' in result&&result.drawing!==d.drawing)||('selected' in result&&result.selected!==d.selected)
      ||result.drill===false||result.page!=null||result.sequence||('scope' in result&&result.scope!==2))
    // Scenarios refer to a specific production plan and stock journal.
    // Navigation leaves them intact, changing those inputs invalidates them.
    const newInputs=['option','p','applied','appliedOption','journal'].some(k=>k in result&&result[k]!==d[k])
    // A manual plan edit supersedes the reversible resource preview.
    let held=d.designHolds
    if(d.productDesk&&d.designDraft&&(leavePreview||result.designDraft===null)){
      const draft=d.designDraft,key=draftKey(d.designModel,draft.id)
      held={...held}
      if(result.discardDraft||!draft.dirty)delete held[key]
      else held[key]=draft
    }
    const {discardDraft,...next}=result
    const updated={...d,designHolds:held,...(leavePreview?{designDraft:null}:{}),...(newInputs&&d.meeting?.phase<2?{meeting:null}:{}),...(result.version&&result.version!==d.version?{meeting:null}:{}),...(('p' in result||'option' in result||'journal' in result||'applied' in result)?{confirmation:null,offer:null}:{}),...(('p' in result||'option' in result||'journal' in result)&&!('lastCheck' in result)?{lastCheck:null}:{}),...(result.page!=null?{sceneMenu:false,guideOpen:false}:{}),...(result.option?{previousOption:null}:{}),...next}
    if('onboarding' in result)return updated
    const onboarding=detectOnboarding(updated)
    return onboarding===updated.onboarding?updated:{...updated,onboarding}
  })
  const {en,page,stage:i,u,running,version,selected}=data
  const stock=useMemo(()=>ledger(journal,data.stockRev,Math.min(4,data.p.fleet+data.option.vehicle),data.p.travel),
    [journal,data.stockRev,data.p.fleet,data.option.vehicle,data.p.travel])
  const p=useMemo(()=>attachLoad({...data.p,trips:stock.trips,tickets:stock.pending},joint),[data.p,stock,joint])
  const applied=useMemo(()=>{
    const a=data.applied,book=ledger(journal,data.stockRev,Math.min(4,a.fleet+data.appliedOption.vehicle),a.travel)
    return attachLoad({...a,trips:book.trips,tickets:book.pending},joint)
  },[data.applied,data.appliedOption.vehicle,journal,data.stockRev,joint])
  const tr=label=>lang(label,en),zoom=i>=0,design=page===1,planning=page===2
  const sim=useMemo(()=>run(withShiftResources(p,data.option)),[p,data.option])
  const base=useMemo(()=>run(withShiftResources(applied,data.appliedOption)),[applied,data.appliedOption])
  const loads=useMemo(()=>shiftLoads(sim),[sim])
  const week=useMemo(()=>evaluateWeek(p,data.option),[p,data.option])
  const appliedWeek=useMemo(()=>evaluateWeek(applied,data.appliedOption),[applied,data.appliedOption])
  const reportedWeek=data.meeting?.observed??appliedWeek
  const reported=useMemo(()=>projectedReceipts(reportedWeek,data.floorOrders,applied),[reportedWeek,data.floorOrders,applied])
  const cutRequest=useMemo(()=>productionRequest(engineering,applied,appliedWeek),
    [engineering.cutting,engineering.inbox,engineering.factory?.orders,engineering.cutHistory,engineering.programs,engineering.stockMoves,engineering.issuedStock,applied,appliedWeek])
  const lots=useMemo(()=>parts.map((_,i)=>lotInfo(week,data.unit,i,Math.max(0,data.day))),[week,data.unit,data.day])
  const tracking=planning&&data.tab===4,route=tracking&&selected!==WHOLE,office=planning&&data.tab===2,forecast=planning&&data.tab===3

  const drill=design&&data.drill&&!data.inspect&&selected!==WHOLE
  const studio=planning&&data.tab===0&&!data.reference
  const excavator=design&&data.designModel?excavatorBook(data.designModel):null
  const unified=design&&!guided&&!data.inspect
  // Only the R&D desk owns this route. Factory order views reuse the 3D
  // inspector but keep their separate production controls.
  const rdWorkbench=design&&!!data.productDesk
  const ncWorkbench=data.lab?.section===2&&(data.lab.tool==='program'||data.lab.tool==='batch'&&data.lab.mxBench)
  const processWorkbench=ncWorkbench||data.lab?.section===1&&['route','fixture'].includes(data.lab.tool)
  const automationWorkbench=data.weldView==='study'
  const projectWorkbench=!!data.pmDesk&&!data.pmDesk.shop
  const operationsWorkbench=automationWorkbench||projectWorkbench
  const engineeringBench=rdWorkbench||processWorkbench||operationsWorkbench
  const benchName=automationWorkbench?'自动化工程工作台|Automation workbench':projectWorkbench?'项目管理工作台|Project management workbench':
    ncWorkbench?'套料编程工作台|Nesting & cutting workbench':processWorkbench?'工艺与工装工作台|Process & tooling workbench':'产品设计工作台|Design workbench'
  const benchDept=automationWorkbench?'自动化工程部|Automation':projectWorkbench?'项目管理部|Project Management':
    ncWorkbench?'套料编程部|Nesting & Cutting':processWorkbench?'工艺工装部|Process & Tooling':'产品研发部|Product R&D'
  const designBook=useMemo(()=>unified?productBook(excavator,p,engineering,data.designDraft):null,
    [unified,excavator,p,engineering,data.designDraft])
  const rows=useMemo(()=>drill?designBook?.groups[selected]??assemblyBook(selected,p):[],[drill,selected,p,designBook])
  const ncReview=studio||!!data.lab
  const plates=useMemo(()=>ncReview?plateBook(p):[],[ncReview,p])
  const piece=rows.find(r=>r.id===data.drawing)||rows[0]
  const blank=plates.find(r=>r.id===data.drawing&&r.index===selected)||plates.find(r=>r.index===selected)||plates.find(r=>r.id==='MM-SP')
  const groupKey=blank&&family(blank)
  const nest=data.layouts[groupKey]||nestDefaults
  const batch=useMemo(()=>blank?layoutBatch(p,blank,nest):null,[p,blank,nest])
  const otherBatch=useMemo(()=>studio?layoutBatch(p,blank,{...nest,compact:!nest.compact,moves:{}}):null,[p,blank,nest,studio])
  const requested=blank&&instanceId(blank,data.occurrence)
  const board=batch?.boards.find(v=>v.items.some(a=>a.id===requested))||batch?.boards.find(v=>v.items.some(a=>a.row.id===blank.id))||batch?.boards[0]
  const active=board?.items.find(a=>a.id===requested)||board?.items.find(a=>a.row.id===blank.id)||board?.items[0]
  const pattern=useMemo(()=>studio?cutPattern(batch):null,[studio,batch])
  const scheduleLinked=studio&&p.programs?.[groupKey]?.cfg===nest&&(!nest.solo||p.programs[groupKey].id===blank.id)
  const trial=useMemo(()=>{
    if(!pattern?.valid)return null
    const scheduled=linkPattern(p,blank,nest)
    return {scheduled,shift:run(withShiftResources(scheduled,data.option)),week:evaluateWeek(scheduled,data.option)}
  },[pattern,p,blank,nest,data.option])
  const baselineNest=data.applied.programs?.[groupKey]?.cfg||nestDefaults
  const changed=studio?nest!==baselineNest:Object.keys(options).some(k=>data.option[k]!==data.appliedOption[k])||Object.keys(defaults).some(k=>applied[k]!==p[k])
  const revision='R'+pad(version)+(changed?'*':'')
  const record=route&&data.material?passport({...data,revision,engineering}):null
  const viewed=record&&(record.events[data.material.event]||record.current)
  const node=viewed?.step??paths[selected]?.[data.node]
  const spot=typeof node==='number'?node:['ready','out','fit','test','gear'].includes(node)?5:-1
  const sheetRun=data.cutJob?.machine?.batchRun&&i===0
  const {names,times,op}=zoom?operation(i,selected,u):{}
  const projection=!data.mxJob&&showsProjection(page)&&(!guided||design),whole=selected===WHOLE
  const partName=tr(parts[selected]||'整机|Whole rig')
  const destination=whole?5:partStation[selected]
  const enterStation=()=>whole?start(5):openStep(destination,selected)
  const fit=i===5&&whole?fittingPart(u):WHOLE
  const tourClock=useRef({index:0,elapsed:0}),tourProgress=useRef(null)
  function stopCampusTour(){
    tourClock.current={index:0,elapsed:0}
    tourProgress.current?.style.setProperty('--elapsed','0%')
    set({campusTour:null})
  }
  function playCampusTour(){
    set(d=>{
      if(!d.campusTour){
        tourClock.current={index:0,elapsed:0}
        return {campusTour:{index:0,playing:true},over:-1,menu:false,rail:false}
      }
      return {campusTour:{...d.campusTour,playing:!d.campusTour.playing},over:-1,menu:false}
    })
  }
  const site=page===0,planView=site&&data.top,hero=site&&!data.top
  const overview=hero&&!guided
  const tourZone=overview&&data.campusTour?campusTourSteps[data.campusTour.index]?.zone:null
  const work=useMemo(()=>{
    if(!route||!data.routing)return null
    const op=routeOperation(data.routing,data.branch,data.operationNo)
    if(!data.parallel)return op
    const timeline=parallelPlan(data.routing,p)
    return {...op,parallel:true,label:'并行作业|Parallel work',minutes:timeline.minutes,timeline}
  },[route,data.routing,data.branch,data.operationNo,data.parallel,p])
  const ticket=site&&data.layer===2&&stock.pending.find(j=>j.piece===data.ticketId)
  const outboundStudy=useMemo(()=>data.consignment&&week.promise.gap&&!p.priority&&data.openBudget?receiptStudy(p,data.option,week):null,[data.consignment,p,data.option,week,data.openBudget])
  const recovery=useMemo(()=>data.consignment&&week.promise.gap&&!p.priority&&!data.openBudget?recoveryStudy(p,data.option,week,data.limits):null,[data.consignment,p,week,data.option,data.limits,data.openBudget])
  const choice=recovery&&(recovery.cases.find(c=>c.key===data.offer&&!c.reason)||recovery.best)
  const proposal=choice||outboundStudy?.options.find(a=>a.key===data.offer)||outboundStudy?.best||outboundStudy?.ranked[0]
  const compare=data.consignment&&(data.confirmation?{before:data.confirmation.before,after:week}:proposal?{before:week,after:proposal.w}:null)
  const sceneWeek=compare?(data.previewFloor?compare.after:compare.before):week
  const dispatchView=data.consignment&&data.dispatchView&&!!sceneWeek.promise.rows[data.unit-1]?.finish
  const reducedMotion=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches
  const s={...data,reported,receiptSignal:changed?week.promise:reported,joint,excavator,designBook,engineering,reducedMotion,recovery,choice:guided?data.choice:choice,proposal,compare,sceneWeek,dispatchView,outboundStudy,ticket,work,stock,p,applied,drill,studio,trial,pattern,scheduleLinked,rows,plates,piece,blank,batch,otherBatch,board,active,nest,loads,week,appliedWeek,lots,route,office,forecast,spot,nodeKey:node,sim,changed,revision,panel:(design||planning)&&!data.fold,over:tourZone!=null?tourZone:data.over,focus:tourZone!=null?(tourZone<6?tourZone:-1):zoom||office||data.over===6?-1:route?spot:planning&&data.tab===1?data.study:data.over}
  if(data.track){
    const order=orderBy(engineering,data.track.id)
    s.focus=data.track.stage??currentStep(order)?.stage??5
  }
  if(record){s.passport=record;s.viewed=viewed}
  const weldLink=useRef(),canvas=useRef(),zone=useRef(),pin=useRef(),pins=useRef([]),world=useRef(null),floor=useRef(null),live=useRef(s),act=useRef(),[status,ready]=useState('load')
  const edit=patch=>set(d=>({previousOption:null,nestPlay:false,scrub:0,nestError:'',
    layouts:['edge','gap','length'].some(k=>k in patch)?Object.fromEntries(Object.entries(d.layouts).map(([id,v])=>[id,{...v,moves:{}}])):d.layouts,p:{...d.p,...patch},running:false,linePlay:false,chain:0}))
  const apply=(silent)=>set(d=>{
    if(studio||d.lab)return {}
    const quiet=silent===true
    const next=d.p
    const stockChanges=next.length!==d.applied.length||next.hole!==d.applied.hole||next.programs!==d.applied.programs
    const rev='R'+pad(d.version+1)
    const toast=!quiet&&d.page===2?{
      text:`已应用排产 ${rev} · 七日完工 ${appliedWeek.output} → ${week.output} 台，按期签收 ${appliedWeek.promise.received} → ${week.promise.received} 台|Applied ${rev} · Built ${appliedWeek.output} → ${week.output}, on-time ${appliedWeek.promise.received} → ${week.promise.received}`,
      cta:'前往 03 焊接工位看耗时|Inspect 03 Welding',
      action:'weldCell'
    }:d.causalToast
    return {trialUnit:null,previousOption:null,appliedOption:d.option,applied:next,stockRev:stockChanges?d.version+1:d.stockRev,version:d.version+1,...(!quiet&&d.page===2?{causalToast:toast}:{})}
  })
  const restore=()=>set(d=>studio?
    {nestPlay:false,scrub:0,nestError:'',layouts:{...d.layouts,[groupKey]:baselineNest}}:
    {previousOption:null,option:d.appliedOption,unit:Math.min(d.trialUnit??d.unit,d.appliedOption.order),trialUnit:null,p:d.applied,running:false,linePlay:false})
  function inspectPart(j,row,occurrence=0){
    if(j===WHOLE){choose(j);return}
    const entry=selectedEntry(s,j,row??excavator?.groups[j][0],row?occurrence:undefined)
    if(design&&!s.inspect){
      set({...focusAssembly(s,entry),walk:-1,sceneMenu:false,designDraft:null,bomFilter:'',bomChangedOnly:false,bomOpen:false,
        ...(rdWorkbench?{fold:false}:{})})
      return
    }
    choose(j)
    set({...seekRig(s,1),...focusAssembly(s,entry)})
  }
  function pickPiece(drawing,occurrence=0,index=selected){
    if(data.traveler){
      inspectPart(selected,assemblyBook(selected,p).find(r=>r.id===drawing),occurrence)
      return
    }
    const change=design&&(!drill||index!==selected||(!s.scope&&!s.unitFocus&&s.explode===1&&!s.sequence))
    const sameDrawing=rdWorkbench&&drill&&drawing===data.drawing
    const entry={selected:index,drawing,occurrence}
    const target=rdWorkbench&&!s.scope&&(s.spread===1||sameDrawing)
      ?focusDrawing(s,entry):change?focusAssembly(s,entry):{drawing,occurrence,inspect:0,query:''}
    set({...target,
      ...(!sameDrawing?{bomFilter:'',bomChangedOnly:false}:{}),...(rdWorkbench?{fold:false,bomOpen:false}:{})})
    if(!rdWorkbench&&drawing==='MM-SP')edit({slot:occurrence?3:0})
  }
  function stationForPiece(){
    const row=s.piece
    if(!row)return
    const record=passport({...s,material:{first:s.unit}})
    if(row.outline){
      if(record.valid&&record.part)followPlate(record)
      else prepare(row,s.occurrence)
      return
    }
    playPiece({row,first:s.unit,unit:s.unit,i:s.occurrence,serial:record.serial,
      snapshot:{settings:{length:p.length,hole:p.hole}}},row.process===machined?3:5,0)
  }
  function openNesting(row){
    prepare(row)
    set({ncDesk:{...s.lab,section:2,current:2}})
  }
  function returnToNC(desk){
    enterLab(2,false)
    set({lab:desk})
  }
  function prepare(row,occurrence=0){
    if(studio&&nest.solo&&row.id!==blank.id&&family(row)===groupKey)configure({moves:{}})
    go(2,0)
    set({selected:row.index,drawing:row.id,occurrence,...(studio&&s.ncDesk?{ncDesk:s.ncDesk}:{})})
  }
  function pickBlank(a){
    if(a.row.id==='MM-SP')edit({slot:a.i%2?3:0})
    set({drawing:a.row.id,occurrence:a.i,nestError:'',nestPlay:false,scrub:0})
  }
  function configure(patch){
    set(d=>({layouts:{...d.layouts,[groupKey]:{...nest,...patch}},nestError:'',scrub:0,nestPlay:false}))
  }
  function fromNest(){
    const a=active?.row.id===blank.id?active:null
    inspectPart(blank.index,blank,a?.i??data.occurrence)
  }
  function cutBlank(){
    if(!batch?.valid||!active)return
    const row=active.row,first=data.unit
    if(first+Math.floor(active.i/row.qty)>data.option.order){
      set({nestError:'该件对应的工单超出本批数量，请切换零件或首台工单。|This part falls outside the order. Select a different part or first order.'})
      return
    }
    followPlate(passport({...data,selected:row.index,drawing:row.id,occurrence:active.i,material:{first}}))
  }
  function followPlate(b){
    if(!b.valid||!b.part)return
    const {batch,board,part:active}=b
    const machine=toMachine(batch,board,active.id)
    const steps=board.path.steps.filter(v=>v.id===active.id)
    const length=steps.reduce((n,v)=>n+v.length,0)
    const overhead=steps.reduce((n,v)=>n+2+v.rapid/600,0)
    const cutJob={id:active.id,machine,label:active.row.label,size:active.row.size,length,overhead,entryFeed:p.feed}
    playPiece({first:b.first,unit:b.unit,serial:b.serial,snapshot:b.snapshot,row:b.row,i:b.occurrence,cutJob},0)
  }
  function playPiece(traveler,n,chain=1){
    const {row,i,unit,cutJob}=traveler
    start(n,n===5?assemblyStep[row.index]:0,true,row.index,chain,true,false)
    set({unit,traveler,drawing:row.id,occurrence:i%row.qty,scope:0,cutJob:n===0?cutJob:null})
  }
  function pieceTrace(){
    const a=data.traveler
    material(a.row.index,a.row.id,a.i,a.first,null,a)
  }
  function designTarget(){
    if(data.traveler){inspectPart(selected,data.traveler.row,data.occurrence);set({scope:3})}
    else choose(selected)
  }
  function go(next,tab=next===2?2:0,walk=-1){
    set(d=>({...leaveDetail,rail:false,layer:0,fold:false,engineer:false,page:next,walk,node:0,journey:false,day:next===2&&tab===3&&d.day<=0?7:d.day,inspect:0,stage:-1,top:false,flow:next===2||next===3,tab,menu:false,info:false,pop:false,running:false,chain:0,u:0,over:-1,linePlay:false,
      ...(next===2&&tab===0&&d.selected===4&&!d.drawing.startsWith('MM-')?{drawing:'MM-SP',occurrence:d.p.slot===3?1:0}:{}),
      selected:d.designModel?(next===2&&tab===0?4:WHOLE):next===2&&tab===0?(d.selected>=3&&d.selected<=6?d.selected:4):d.selected,explode:next===1&&!d.designModel&&d.selected!==WHOLE?.39:0}))
  }
  function start(n,k=0,play=true,part=stationPart[n],chain=0,linked=part!==WHOLE&&chain!==1,autoSheet=true){
    if(n===0&&!guided&&!chain&&!k&&engineering.cutting?.started&&!engineering.cutting.closed&&autoSheet&&!s.route){
      const task=engineering.cutting
      runCut(task,task.layout.boards.findIndex(b=>!task.booked.includes(b.n)))
      return
    }
    // The two annex stops belong specifically to the mast route.
    if(n===2&&k>=8)part=4
    const {times}=operation(n,part,0)
    set({...leaveDetail,page:3,compactHud:false,shot:"auto",walk:-1,tab:0,node:0,journey:false,inspect:0,stage:n,study:n,linked,selected:part,u:times[k]??0,running:play,chain,top:false,flow:false,over:-1,menu:false,pop:false,linePlay:false,explode:0})
  }
  function openProduct(model,orderExploded=false,task=null,issueId=null){
    const row=task?.part||task?.book?.find(r=>r.id===(task.index===7?'DH-03':'KB-01'))
    const focus=row?{...focusDrawing({...s,productDesk:true},selectedEntry(s,row.index,row,0)),partFocus:true}:null
    const subject=row?{id:row.id,brief:designBrief({...task.p,issueId:issueId||task.p.issueId}),key:task.key,issueId}:null
    choose(WHOLE)
    set({designModel:model,productDesk:{...s.lab,section:0,current:0,...(subject?{subject}:{}),...(orderExploded?{tool:'batch',orderExploded:true}:{})},query:'',drawing:'',occurrence:0,
      ...(focus||(s.reducedMotion?seekRig(s,1):{sequence:1}))})
  }
  function locateDrawing(row,assemblyOnly=false){
    if(rdWorkbench&&!assemblyOnly)learn('done',0)
    // The BOM can address a part even while its parent is still assembled.
    set({...focusDrawing(s,selectedEntry(s,row.index,row,0)),...(assemblyOnly?{partFocus:false}:{}),
      designDraft:null,fold:false,bomOpen:false,bomFilter:rdWorkbench?s.bomFilter:''})
  }
  function confirmDesign(){
    const change=designBook.changes.get(s.drawing)
    if(!change?.changed||change.error)return
    updateEngineering(e=>commitPart(e,designBook.model,change))
    const restored=change.values.every((v,i)=>v===change.original[i])
    set({designDraft:null,discardDraft:true,businessOverview:false,...(restored?{bomChangedOnly:false}:{}),
      ...(rdWorkbench&&s.partFocus?{scope:s.designDraft.scope}:{})})
  }
  function issueDrawing(study){
    if(s.designDraft||!study||study.p.checked&1)return
    // Workbench navigation opens the matching check without issuing it.
    if(rdWorkbench||study.source===2){
      const desk=s.productDesk||{}
      return returnToProductDesk({...desk,section:0,current:0,tool:'design',tasksClosed:false,
        taskOrigin:desk.taskOrigin||{section:0,model:study.model,top:0},
        review:{model:study.model,job:study.p.job,option:0}})
    }
    updateEngineering(e=>issueDesign(e,study.model,study.p.job,s.p))
    enterLab(-1,false)
    set({businessOverview:false})
  }
  function returnToProductDesk(desk){
    enterLab(0,false)
    if(desk){const {subject,...lab}=desk;set({lab})}
  }
  function choose(j){
    if(j===WHOLE&&design&&!s.inspect){set(overviewRig());return}
    set(d=>({...leaveDetail,selected:j,fold:false,page:1,tab:0,journey:false,node:0,walk:-1,inspect:0,stage:-1,over:-1,menu:false,flow:false,pop:false,linePlay:false,running:false,chain:0,explode:j===WHOLE?0:d.page===1?d.explode:.39}))
  }
  function receipts(unit=week.promise.first||week.total){
    if(guided)closeReview()
    // Review an intervention against the original team count so the
    // incremental labour remains in the cost of the combined option.
    const source=guided?savedDesk.current:data
    go(2,3);set({consignment:true,unit,day:7,offer:null,previewFloor:!!source.confirmation})
  }
  const flightHost=useRef(null)
  function arrive(r,keepFlying=false){
    if(r.to||r.office)go(2,2)
    else go(0)
    set({lab:r.to?r.cut?{section:2,current:2,tool:'program',review:{model:0,job:0,mixed:true}}:{section:r.section,tool:r.batch?'batch':''}:false,
      ...(r.weekly?{unit:r.weekly,...(!r.to?{officeDesk:3,fold:false}:{})}:{}),
      ...(r.mxOffice?{dispatchBatch:true,fold:false,officeDesk:-1}:{}),
      ...(r.cut&&!r.to?{officeDesk:1,officeTask:'cut',fold:false}:{}),
      ...(r.follow?{track:r.follow,page:0,lab:false,over:-1,flow:false}:{}),
      ...(r.issue?{lab:{section:r.issue.owner,current:r.issue.owner,tool:'',issue:r.issue.id}}:{}),
      ...(r.pm!=null?r.to?{lab:{section:4,current:4,pmModel:r.pm,tool:''},pmDesk:{model:r.pm,tab:projectTab(engineering.programs?.[r.pm]?.phase||'draft'),shop:false}}:{officeDesk:r.desk??2,fold:false}:{}),
      ...(r.weld?r.to?{lab:{section:3,current:3,tool:''},weldView:'study'}:{officeDesk:3,officeTask:'weld',fold:false}:{}),region:keepFlying?r:null,atlas:false,origin:null,
      ...(r.to?{selected:WHOLE,drawing:'',occurrence:0}:{})})
  }
  function pmAct(i,action,data){
    updateEngineering(e=>projectAction(e,i,action,data,s.p))
  }
  function orderAct(id,action,payload){
    updateEngineering(e=>factoryAction(e,id,action,payload,s.p))
    set({...(s.meeting?.phase<2?{meeting:null}:{}),confirmation:null,offer:null})
  }
  function followOrder(id,mode='route',cell=false,index=null){
    const first=activeOrders(engineering).find(o=>!complete(o))||activeOrders(engineering)[0]
    const track={id:id||first?.id||'',mode,cell,index,fromDesk:s.page===2&&s.tab===2?s.officeDesk:-1}
    if(s.lab){
      const r={...atSite(1,-1),follow:track,pilotTransfer:!!s.pmDesk}
      if(s.reducedMotion)return arrive(r)
      return set({region:r,info:false,engineer:false,atlas:false,sceneMenu:false,menu:false})
    }
    go(0);set({track})
  }
  function reviewTrip(unit,owner){
    if(s.region)return
    const r={...atSite(owner==null?1:0,owner??-1),weekly:unit,office:owner==null}
    if(s.reducedMotion)return arrive(r)
    set({region:r,info:false,sceneMenu:false,menu:false})
  }
  function visitIssue(o){
    const owner=o.hold.owner
    if(owner===4){go(2,2);openDesk(2);return}
    const r={...atSite(0,owner),issue:{id:o.id,owner}}
    if(s.reducedMotion)return arrive(r)
    set({region:r,info:false,atlas:false,menu:false})
  }
  function visitTeam(i,k){
    if(k===4)return toPM(i,false,0)
    if(k===3)return openWeld('study',{model:i,job:programs[i].job,pilot:i})
    const {job}=programs[i]
    const fit=k===1&&engineering.programs[i]?.source===2
    const tool=fit?'':['design','route','program','robot'][k]
    updateEngineering(e=>({...e,focus:i,jobs:{...e.jobs,[i]:job},assignment:{model:i,job}}))
    set({pmDesk:null,lab:{section:k,current:k,tool,linked:i,browse:i,fitCheck:fit?i:null,review:tool?{model:i,job,mixed:false}:null},businessOverview:false})
  }
  function openPM(model=2,tab=projectTab(engineering.programs?.[model]?.phase||'draft'),shop=false){
    if(shop){
      if(!['received','trial'].includes(engineering.programs?.[model]?.phase))return
      start(5,0,false,WHOLE,0,false,false)
    }else set(d=>({lab:{...d.lab,section:4,current:4,pmModel:model,tool:'',review:null,linked:null}}))
    set({pmDesk:{model,tab,shop},engineer:false,info:false,running:false,linePlay:false,atlas:false,menu:false,sceneMenu:false})
  }
  function toPM(model,to,desk=2){
    if(s.region)return
    if(!to&&!s.lab){go(2,2);set({officeDesk:desk,fold:false});return}
    const r={...atSite(to?0:1,to?4:-1),pm:model,office:!to,desk}
    if(s.reducedMotion)return arrive(r)
    set({region:r,info:false,engineer:false,atlas:false,sceneMenu:false,menu:false,pop:false})
  }
  function weldAction(action,cfg){
    updateEngineering(e=>({...e,weldCase:transition(e.weldCase,action,cfg)}))
  }
  function openWeld(view='study',ref={}){
    if(view==='trial'){
      if(!engineering.weldCase?.packet)return
      start(2,0,false,6,0,false,false)
    }else{
      set(d=>({pmDesk:null,autoTask:ref,lab:{...d.lab,section:3,current:3,tool:'',linked:ref.pilot??null,review:{brief:ref.order??(ref.model!=null?taskKey(ref.model,ref.job):'WA-01'),auto:ref}}}))
    }
    set({weldView:view,engineer:false,info:false,running:false,linePlay:false,atlas:false,menu:false,sceneMenu:false})
  }
  function visitWeld(to){
    if(s.region)return
    if(!to&&!s.lab){go(2,2);set({officeDesk:3,officeTask:'weld',fold:false});return}
    const r={...atSite(to?0:1,to?3:-1),weld:true,office:!to}
    if(s.reducedMotion)return arrive(r)
    set({region:r,info:false,engineer:false,atlas:false,sceneMenu:false,menu:false,pop:false})
  }
  function visitCut(to){
    if(s.region)return
    if(!to&&!s.lab){go(2,2);openDesk(1,'cut');return}
    if(to&&s.lab){
      set({lab:{section:2,current:2,tool:'program',review:{model:0,job:0,mixed:true}},atlas:false})
      return
    }
    const r={...atSite(to?0:1,to?2:-1),cut:true,office:!to}
    if(s.reducedMotion)return arrive(r)
    set({region:r,info:false,engineer:false,atlas:false,sceneMenu:false,menu:false,pop:false})
  }
  function runCut(state,n=0){
    if(!state?.started||!state.layout.boards[n])return
    const {layout}=state,board=layout.boards[n]
    start(0,0,false,stationPart[0],0,false,false)
    set({cutJob:{id:packetName(state)+' · '+pad(n+1),machine:{layout,board,batchRun:true}},speed:1,
      u:state.booked.includes(n)?1:0})
  }
  function openOrders(section,model){
    if(model!=null||section===0)updateEngineering(e=>({...e,model:model??e.focus??0}))
    go(2,2)
    set({businessOverview:true,lab:{section,current:section,tool:'batch',manual:true,orderExploded:model!=null},atlas:false})
  }
  function backOrders(){
    go(2,2);set({dispatchBatch:true,fold:false,officeDesk:-1})
  }
  function loadOrderJob(run){
    const next=nextOrderOperation(run)
    if(!next){backOrders();return}
    const {stage,index,side}=next,revision=run.release.number
    const id=stage===0?sheetId(index):stage===2?frameId(index,side):orderId(index)
    start(stage,0,!s.reducedMotion,stage===2?6:WHOLE,0,false,false)
    set({mxJob:{...next,revision,id},speed:1,compactHud:false,
      cutJob:stage===0?{id:'MX-03 / R'+revision+' / '+id,machine:programFor(run,index)}:null})
  }
  function runOrderJob(){
    const e=dispatch(engineering)
    if(!e.mxRun)return
    if(e!==engineering)updateEngineering(dispatch)
    loadOrderJob(e.mxRun)
  }
  function reportOrderJob(){
    const updated=recordOperation(engineering,s.mxJob,s.u)
    if(updated===engineering)return
    updateEngineering(e=>recordOperation(e,s.mxJob,s.u))
    loadOrderJob(updated.mxRun)
  }
  function openRegion(section=-1,office=false,mxOffice=false){
    if(s.region)return
    const r=atSite((s.lab||s.productDesk||s.ncDesk)?1:0,section)
    if(office&&!r.to)r.office=true
    if(mxOffice)r.mxOffice=true
    if(section>=0)r.batch=true
    if(s.reducedMotion)return arrive(r)
    set({region:r,info:false,engineer:false,atlas:false,sceneMenu:false,menu:false,pop:false})
  }
  function skipTravel(){
    if(s.region.switched)set({region:null})
    else arrive(s.region)
  }
  function cancelTravel(){set({region:null})}
  useLayoutEffect(()=>{
    const r=s.region
    if(!r||!flightHost.current)return
    return runFlight(flightHost.current,r,()=>arrive(r,true),()=>{
      if(r.switched)set({region:null})
      else arrive(r)
    })
  },[s.region])
  function showEngineeringFloor(){
    go(2,2)
    set({lab:{section:-1,current:-1,tool:'',manual:true},businessOverview:true,atlas:false,origin:null})
  }
  function enterLab(section=-1,transfer=true){
    if(transfer)openRegion(section)
    else arrive(atSite(0,section))
  }
  function openDesk(i,officeTask=null){
    set(d=>({officeDesk:i,officeTask,day:d.day>0?d.day:1,fold:false,dispatchBatch:false,sceneMenu:false,engineer:false}))
  }
  function backToDesk(i=2){
    go(2,2)
    openDesk(i)
  }
  function runFloorJob(){
    const launch=launchJob(s)
    if(!launch)return
    const n=launch.floorTask.stage
    start(n,0,!s.reducedMotion,n===5?WHOLE:4,0,false,false)
    set({...launch,speed:2,compactHud:false})
  }
  function reportFloorJob(failed=false){
    const orders=reportJob(s,s.floorTask,failed)
    if(!orders)return
    set(d=>({floorOrders:reportJob(d,s.floorTask,failed)??d.floorOrders,running:false}))
    if(failed)backToDesk(3)
  }
  function openLine(key=lineOf(selected)){
    const spec=routesByLine[key],j=spec.index
    go(2,4)
    set({selected:j,node:paths[j].indexOf(spec.stage||2),routing:key,branch:0,operationNo:0,routePlay:data.autoMotion,routeU:0,day:7})
  }
  function material(index=4,drawing='',occurrence=0,first=data.unit,load=null,job=null){
    const rows=assemblyBook(index,p)
    const r=rows.find(v=>v.id===drawing)||rows[0]
    if(r.id!==drawing)occurrence=0
    if(!job&&route&&!s.passport&&first===data.unit)first=Math.max(1,first-Math.floor(occurrence/r.qty))
    const unit=Math.min(data.option.order,first+Math.floor(occurrence/r.qty))
    const node=load?Math.max(0,paths[index].indexOf(load.op===6?2:3)):r.outline?paths[index].indexOf(0):Math.max(0,paths[index].indexOf('receive'))
    go(2,4)
    set({selected:index,drawing:r.id,occurrence,material:{first,load,snapshot:job?.snapshot,event:load?(load.op===6?4:6):undefined},unit,day:7,node,linePlay:false})
  }
  function trace(j=selected,idx=0){
    go(2,4);set(d=>({selected:j,node:idx,day:j===WHOLE&&d.day<=0?7:Math.max(0,d.day)}))
  }
  function openStep(step,j){
    if(step==='draw')inspectPart(j)
    else if(step==='plan')go(2,2)
    else if(step==='sheet'){go(2,0);set({selected:j})}
    else if(typeof step==='number')start(step,step===5?assemblyStep[j]:0,true,j)
    else if(step==='out'||step==='ready'||step==='fit'||step==='test'||step==='gear')start(5,step==='out'?4:assemblyStep[j],false,j)
    else set({top:false,flow:true,locate:!s.locate,journey:false})
  }
  function tour(k){
    if(k===3){choose(WHOLE);set({walk:0,day:0,explode:.52});return}
    if(k===2){go(2,1);set(d=>({p:{...d.applied,teams:d.applied.teams===1?2:1},hours:0,linePlay:true,study:2}));return}
    start(k?2:0,0,true,stationPart[k?2:0],k?2:1)
  }
  function advance(a){
    // A selected component follows its own route. The generic shop tour
    // rotates through representative cells before the complete rig.
    const linked=a.linked&&a.selected!==WHOLE
    const next=linked?paths[a.selected].find(step=>typeof step==='number'&&step>a.stage):a.stage+1
    if(next==null||next>5){set({running:false,chain:0,u:1});return}
    if(a.traveler){playPiece(a.traveler,next,a.chain);return}
    start(next,linked&&next===5?assemblyStep[a.selected]:0,true,linked?a.selected:stationPart[next],1,linked)
  }
  const toggle=()=>set(d=>{
    const [from,to]=segmentBounds(d)
    return {u:d.u>=to?from:d.u,running:!d.running,pop:false}
  })
  const seek=value=>set({shot:"auto",u:value,running:false,pop:false})
  const current=sim.plan.parts[p.slot].id
  const frameSample=i===2&&selected===6
  useLayoutEffect(()=>{
    live.current=s
    act.current={onCameraAdjusted:adjusted=>set(d=>d.campusAdjusted===adjusted?{}:{campusAdjusted:adjusted}),spotlight:i=>set({spotlight:i}),pauseReveal:()=>set(d=>d.orbitActive?{orbitActive:false,freeze:true}:d.sequence?(d.page===1?play(d):toggleReveal(d)):{}),cargo:v=>v.ticket?material(v.ticket.index,v.ticket.drawing,v.ticket.i,v.ticket.first,null,v.ticket):material(4,'MM-SP',0,v.id,v),desk:openDesk,part:design||page===3&&s.explode>.1?inspectPart:choose,piece:({drawing,occurrence,index})=>pickPiece(drawing,occurrence,index),office:()=>go(2,2),receive:()=>go(2,0),station:(n,k)=>planning&&s.tab===1?set({study:n}):start(n,k,true,route&&n===spot?selected:stationPart[n])}
    world.current?.redraw()
  })
  useLayoutEffect(()=>{
    const host=canvas.current?.parentElement
    if(drill){
      host?.querySelector('.pieceDesk .scroll')?.scrollTo(0,0)
      host?.querySelector('.bomRow[aria-pressed="true"]')?.scrollIntoView({block:'nearest',inline:'nearest'})
    }
  },[drill,data.drawing,!!data.designDraft,data.bomOpen,data.bomChangedOnly,data.fold])
  useEffect(()=>{
    let ended=false
    const commands=Object.fromEntries(Object.keys(act.current).map(key=>[key,(...a)=>act.current[key](...a)]))
    commands.onPlantPaint=()=>{if(!ended)ready('ok')}
    createWorld(canvas.current,zone.current,pin.current,pins.current,()=>live.current,commands,undefined,weldLink.current).then(ctrl=>{
      if(ended){ctrl.dispose();return}
      world.current=ctrl
      floor.current=createFloorCache(ctrl,()=>live.current)
      // A direct engineering preview skips the plant render loop entirely.
      if(!ctrl.signalsFirstPaint||live.current.lab)ready('ok')
    }).catch(e=>{console.error(e);ready('error')})
    const key=e=>{
      if(live.current.track&&!live.current.region&&e.key==='Escape'&&!e.repeat){
        if(live.current.track.cell)set(d=>({track:{...d.track,cell:false}}))
        else go(0)
        return
      }
      if(live.current.track||live.current.pmDesk||live.current.weldView||live.current.region||e.key==='Escape'&&e.repeat)return
      if(e.key==='Escape'){
        const a=live.current
        if(a.campusTour){stopCampusTour();return}
        if(document.querySelector('#campusSettings:popover-open'))return
        if(a.lab&&!a.info){
          if(document.querySelector('#rdSettings:popover-open'))return
          if(a.lab.tool)set({lab:{...a.lab,tool:'',part:null}})
          else if(a.lab.current>=0)set({lab:{section:-1,transfer:false,reset:Date.now()}})
          else set({lab:false})
          return
        }
        if(a.dispatchBatch&&!a.info&&!a.atlas){set({dispatchBatch:false});return}
        if(a.atlas){set({atlas:false});return}
        if(a.sceneMenu){
          set({sceneMenu:false})
          canvas.current?.parentElement?.querySelector('.sceneAccess button')?.focus()
          return
        }
        if(a.chapter!=null){
          if(a.info)set({info:false})
          else write({...savedDesk.current,en:a.en})
          return
        }
        if(a.dispatchView&&!a.info&&!a.engineer){set({dispatchView:false,routePlay:false,routeU:0});return}
        if(a.walk>=0||a.journey||a.engineer||a.info||a.pop||a.menu||a.guideOpen||a.causalToast)set({walk:-1,journey:false,engineer:false,info:false,pop:false,menu:false,guideOpen:false,causalToast:null})
        else if(a.floorTask||a.shiftFocus)backToDesk()
        else if(a.mxJob)backOrders()
        else if(a.ncDesk)returnToNC(a.ncDesk)
        else if(a.page===1&&a.bomOpen)set({bomOpen:false})
        else if(a.productDesk&&a.designDraft)set({designDraft:null,scope:a.designDraft.scope,fold:false})
        else if(a.page===1&&!a.inspect)(a.productDesk?returnToProductDesk(a.productDesk):go(0))
        else if(a.drill)set(overviewRig())
        else if(a.stage>=0&&a.compactHud)set({compactHud:false})
        else if(a.office&&a.officeDesk>=0)openDesk(a.officeTask==='impact'?3:a.officeTask?a.officeDesk:-1)
        else if(a.panel)set({fold:true})
        else go(a.stage>=0?3:0)
      }
      const a=live.current
      if(e.code==='Space'&&a.page===1&&!a.inspect&&a.chapter==null&&!a.atlas&&!a.info&&!a.engineer&&!['INPUT','BUTTON','SELECT','TEXTAREA'].includes(e.target.tagName)){
        e.preventDefault()
        if(!e.repeat)set(play(a))
      }
      if(!live.current.atlas&&e.code==='Space'&&live.current.stage>=0&&!['INPUT','BUTTON','SELECT'].includes(e.target.tagName)){e.preventDefault();toggle()}
    }
    window.addEventListener('keydown',key)
    return ()=>{ended=true;window.removeEventListener('keydown',key);floor.current?.dispose();world.current?.dispose()}
  },[])
  useEffect(()=>{
    if(!overview||!data.campusTour?.playing||data.info||data.atlas||data.region||data.rail||typeof window==='undefined')return
    const phaseMs=5200
    let last=performance.now()
    const reset=()=>{last=performance.now()}
    const tick=()=>{
      const now=performance.now()
      if(!document.hidden){
        tourClock.current.elapsed+=now-last
        tourProgress.current?.style.setProperty('--elapsed',Math.min(100,100*tourClock.current.elapsed/phaseMs).toFixed(2)+'%')
        if(tourClock.current.elapsed>=phaseMs){
          tourClock.current.elapsed=0
          tourClock.current.index++
          if(tourClock.current.index<campusTourSteps.length){
            set({campusTour:{index:tourClock.current.index,playing:true}})
          }else{
            tourClock.current={index:0,elapsed:0}
            tourProgress.current?.style.setProperty('--elapsed','0%')
            set({campusTour:null})
          }
        }
      }
      last=now
    }
    document.addEventListener('visibilitychange',reset)
    const id=setInterval(tick,40)
    return ()=>{clearInterval(id);document.removeEventListener('visibilitychange',reset)}
  },[overview,data.campusTour?.playing,data.info,data.atlas,data.region,data.rail])
  useEffect(()=>{
    if(!overview||!data.campusTour||typeof window==='undefined')return
    const stopOnInput=e=>{
      if(e.target?.closest?.('.campusRoute,.campusTourNote,.campusGuide,.contextualTip,.causalToast,header,#campusSettings,.mapLayers'))return
      stopCampusTour()
    }
    window.addEventListener('wheel',stopOnInput,{capture:true,passive:true})
    window.addEventListener('pointerdown',stopOnInput,{capture:true,passive:true})
    return ()=>{
      window.removeEventListener('wheel',stopOnInput,true)
      window.removeEventListener('pointerdown',stopOnInput,true)
    }
  },[overview,!!data.campusTour])
  useEffect(()=>{
    document.documentElement.lang=en?'en':'zh-CN';document.title=tr(systemName)
    try{localStorage.setItem('rig-language',en?'en':'zh')}catch{}
  },[en])
  useEffect(()=>{
    if(!running&&!s.linePlay&&!s.nestPlay&&!s.routePlay&&!s.sequence)return
    let timer,t=performance.now()
    function tick(now){
      const a=live.current,dt=Math.min(.28,(now-t)*.001)
      if(dt<(a.sequence?.014:.033)){timer=requestAnimationFrame(tick);return}
      t=now
      if(world.current&&!world.current.moving()&&!document.hidden&&!a.info&&!a.atlas&&!a.region&&!a.lab&&!a.pmDesk&&!a.weldView){
        if(a.sequence&&a.page===3&&!a.sceneMenu&&!a.engineer)set(d=>stepReveal(d,dt))
        if(a.sequence&&a.page===1&&!a.info&&!a.sceneMenu&&!a.engineer&&!a.inspect){
          set(d=>advanceRig(d,dt))
        }else if(a.routePlay&&a.dispatchView){
          const routeU=Math.min(1,a.routeU+dt/18)
          set({routeU,routePlay:routeU<1})
        }else if(a.routePlay&&a.work){
          const routeU=Math.min(1,a.routeU+dt/(a.parallel?34:Math.max(4,Math.min(12,a.work.minutes*.36))))
          const next=routeU>=1&&!a.parallel&&a.routeChain&&nextOperation(a.routing,a.branch,a.operationNo)
          if(next)set({branch:next[0],operationNo:next[1],routeU:0})
          else set({routeU,routePlay:routeU<1})
        }else if(a.nestPlay&&a.studio){
          const scrub=Math.min(1,a.scrub+dt/Math.max(8,Math.min(42,(a.board?.path.steps.length||1)*.6)))
          set({scrub,nestPlay:scrub<1})
        }else if(a.stage>=0&&a.running){
          let pos=a.u+dt*a.speed/(a.mxJob?(a.stage===0?7:a.stage===2?4.4:6):a.cutJob?.machine?.batchRun?Math.max(8,Math.min(42,a.cutJob.machine.board.seconds/36)):a.cutJob?22*Math.sqrt(defaults.feed/a.p.feed):duration(a.stage,a.p,a.sim,a.selected))
          const [,limit]=segmentBounds(a)
          if(pos>=limit){
            if(a.chain===1&&a.stage<5)advance(a)
            else set({running:false,chain:0,u:limit})
          }else set({u:pos})
        }else if(a.linePlay){
          const limit=a.ticket?a.ticket.end/3600:8
          let h=Math.min(limit,a.hours+dt*(a.ticket?.009:a.page===0?.022:.4))
          set({hours:h,linePlay:h<limit})
        }
      }
      timer=requestAnimationFrame(tick)
    }
    timer=requestAnimationFrame(tick);return ()=>cancelAnimationFrame(timer)
  },[running,s.linePlay,s.nestPlay,s.routePlay,s.sequence])
  useLayoutEffect(()=>{
    if(zoom&&!guided)canvas.current?.parentElement?.querySelector('.stepRail .active')?.scrollIntoView({block:'nearest',inline:'nearest'})
  },[op,i,s.compactHud])
  useEffect(()=>{
    if((!s.journey&&s.walk<0)||s.engineer||s.info||s.sceneMenu||s.atlas||s.region)return
    const timer=setTimeout(()=>{
      if(s.walk>=0){
        if(s.walk===0)go(2,2,1)
        else if(s.walk===1)go(2,3,2)
        else if(s.walk===2){trace(WHOLE);set({walk:3})}
        else if(s.walk-3<tourStops.length){
          const [part,step]=tourStops[s.walk-3]
          trace(part,paths[part].indexOf(step));set({walk:s.walk+1})
        }else start(5)
      }else if(s.node===paths[selected].length-1)set({journey:false})
      else set({node:s.node+1,locate:false})
    },s.walk<0?1650:3600)
    return ()=>clearTimeout(timer)
  },[s.node,s.journey,s.walk,s.engineer,s.info,s.sceneMenu,s.atlas,s.region])
  function showTrip(job){
    go(0)
    set({layer:2,ticketId:job.piece,unit:job.unit,hours:job.start/3600,linePlay:data.autoMotion})
  }
  const resetOnboarding=()=>set({onboarding:clearOnboarding(),guideOpen:false,causalToast:null})
  const dismissOnboardingTip=id=>set(d=>({onboarding:dismissTip(d.onboarding,id)}))
  function runCausalAction(action){
    if(action==='siteLoad'){go(0);set({layer:1,causalToast:null})}
    else if(action==='weldCell'){start(2,0,true,4);set({causalToast:null})}
    else{go(0);set({causalToast:null})}
  }
  const ctx={s,base,tr,backToDesk,runFloorJob,reportFloorJob,openOrders,backOrders,runOrderJob,reportOrderJob,showEngineeringFloor,followOrder,orderAct,visitIssue,visitTeam,pmSnapshot:()=>world.current?.designSnapshot(s.p,sim.plan),pmAct,openPM,toPM,openWeld,visitWeld,weldAction,visitCut,cutRequest,runCut,openProduct,openNesting,locateDrawing,confirmDesign,issueDrawing,openRegion,skipTravel,cancelTravel,surfaceReady:status==='ok',floor:floor.current,engineering,updateEngineering,enterLab,angle:k=>world.current?.productView(k),stationForPiece,receipts,showTrip,openLine,followPlate,playPiece,material,edit,set,start,go,apply,restore,choose,trace,openStep,visit,openDesk,inspectPart,pickPiece,prepare,configure,pickBlank,cutBlank,fromNest,playCampusTour,stopCampusTour,tourProgress,resetOnboarding,dismissOnboardingTip,runCausalAction}
  const snapshot=sim.at(s.hours*3600)
  ctx.reviewTrip=reviewTrip
  ctx.learning=learning
  ctx.learn=learn
  const deskId=rdWorkbench?0:automationWorkbench?3:projectWorkbench?4:ncWorkbench?2:processWorkbench?1:null
  const learnerId=deskId??(s.lab&&!s.lab.tool&&s.lab.review?.brief==null?(s.lab.current??s.lab.section):-1)
  const cue=(!s.region&&!s.track&&!s.info&&!s.ncDesk&&status==='ok'&&s.lab?.linked==null&&!guided)
    ?cueFor(learning,learnerId,engineeringBench):null
  const choosePart=learnerId===0&&cue==='hint'&&!!(s.drill||s.bomFilter?.trim()||s.bomChangedOnly)
  const tip=useRef(null)
  useLayoutEffect(()=>{
    if(cue)return anchorCue(tip.current,learnerId,cue,choosePart)
  },[cue,learnerId,choosePart,s.selected,s.bomOpen,s.bomFilter,s.designModel,s.fold,s.lab?.tool,s.lab?.review?.tab,s.lab?.review?.search,s.en])
  useEffect(()=>{
    if(!learning.receipt)return
    if(deskId!==learning.receipt.id){learn('clear');return}
    const timer=setTimeout(()=>learn('clear'),5500)
    return ()=>clearTimeout(timer)
  },[learning.receipt,deskId])
  return <main data-motion={s.autoMotion?'active':'paused'} onPointerDownCapture={e=>{
    if(s.sceneMenu&&!e.target.closest('.sceneAccess'))set({sceneMenu:false})
    if((overview||planView||page===3)&&s.menu&&!e.target.closest('.viewDock,.campusTourControls'))set({menu:false})
  }}
    className={'rigapp '+(s.mxJob?'mxWorking ':'')+(s.track?'trackingOrder ':'')+(s.region?'inFlight ':'')+(guided?'presenting act'+data.chapter+' ':'')+['home','design','plan','shop'][page]+(zoom?' closeup':'')+(en?' en':'')+(studio?' nestingStudio':'')+(unified||engineeringBench?' unified workbench':'')+(processWorkbench||operationsWorkbench?' processBench':'')+(operationsWorkbench?' operationsBench':'')+(engineeringBench?' rdWorkbench':'')+(unified&&s.designDraft?' changingDesign':'')+(drill?' partStudio':'')+(hero?' aerial':'')+(overview?' overview':'')+(planView?' sitePlan':'')+((design||planning)&&!s.panel?' folded':'')+(i===2?' welding':'')+(zoom&&s.compactHud?' compactHud':'')}>
    <header inert={!!s.region||!!s.track||!!s.info||(!operationsWorkbench&&!!(s.pmDesk||s.weldView))}>
      {s.ncDesk?<div className="ncPath">
        <button className="engBack" onClick={()=>returnToNC(s.ncDesk)}><IconChevronLeft/>{tr('返回套料编程部|Back to Nesting & Cutting')}</button>
        <span><FloorLink ctx={ctx}/></span><b>{tr('精细套料与余料管理|Sheet nesting and remnants')}</b>
      </div>:engineeringBench?<div className="workbenchPath">
        <span className="brand"><TwinMark/><b>{tr(systemName)}</b></span>
        <span className="pathSite"><FloorLink ctx={ctx}/></span>
        <span className="pathDept">{tr(benchDept)}</span>
        <strong>{tr(benchName)}</strong>
      </div>:<>
      <span className="brand"><TwinMark/><b>{tr(systemName)}</b></span>
      {!guided&&<SiteControl ctx={ctx}/>}
      {!s.lab&&<>
      {(studio||design&&!!s.inspect)&&!guided&&<button className="engBack" onClick={()=>go(0)}><IconChevronLeft/>{tr('返回厂区总览|Back to overview')}</button>}
      <MapControl ctx={ctx}/></>}
      </>}
      <div className="tools">
        {!guided&&!s.lab&&!rdWorkbench&&!s.ncDesk&&<button className="ask" title={tr('数字工程师|Digital engineer')} onClick={()=>set({engineer:!s.engineer,menu:false,guideOpen:false,running:false,linePlay:false})}><IconSparkles/><b>{tr('数字工程师|Engineer')}</b></button>}
        <button onClick={()=>set({info:true,stats:engineeringBench?null:world.current?.frameStats()})} title={tr(engineeringBench?'工作台说明|Workbench help':'模拟范围与本机帧率|Simulation and frame rate')}><em/><span>{tr(engineeringBench?'工作台说明|Workbench help':'模拟数据|Simulation')}</span><IconInfoCircle/></button>
        {!overview&&!s.lab&&!guided&&!rdWorkbench&&!s.ncDesk&&<CampusGuideToggle s={s} tr={tr} set={set}/>}
        {!s.lab&&!guided&&!rdWorkbench&&!s.ncDesk&&<CampusSettings {...{s,tr,set,onResetOnboarding:resetOnboarding}}/>}
        {s.lab&&!processWorkbench&&!operationsWorkbench&&<SceneSettings {...{s,tr,set,learn,learning}}/>}
        <button onClick={()=>set({en:!en})} className="language" aria-label={en?'中文':'English'}>{en?'中':'EN'}</button>
        <button title={tr('全屏|Full screen')} onClick={()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen().catch(()=>set({info:true}))}><IconMaximize/></button>
      </div>
    </header>
    <section hidden={operationsWorkbench} inert={!!s.region||!!s.pmDesk||!!s.weldView} className={'world'+(s.lab?' labOpen':'')}>
      {s.lab&&!s.pmDesk&&!s.weldView&&<EngineeringFloor ctx={ctx}/>}
      {s.consignment&&!s.dispatchView&&s.compare&&<div className="decisionLens">
        <button className="swapPlan" onClick={()=>set({previewFloor:!s.previewFloor})}><IconTimeline/>{tr(s.previewFloor?'模拟结果 · 切回原方案|Trial · Show current':'原方案 · 看模拟|Baseline · Show trial')}</button>
        {(()=>{const d=sceneWeek.days[(s.day||7)-1]
          return <><code>{dateOf(d.d)}</code><span>{tr('班组|Teams')} <b>{sceneWeek.teams}</b></span><span>{tr('待焊|In queue')} <b>{d.waiting}</b></span><span>{tr('待发运|At gate')} <b>{d.assembled-d.shipped}</b></span><span>{tr('累计签收|Received')} <b>{d.received}</b></span></>})()}
      </div>}
      {work?.parallel&&parallelAt(work.timeline,s.routeU).map(({status,j,progress,op},branch)=>{
        const title=tr(work.timeline.sections[branch].name)
        const state=tr(({offline:'停机|Down',blocked:'缺件等待|Blocked',waiting:'待合流|Waiting',done:'已完成|Done'})[status]||op.label)
        return <button key={branch} ref={el=>pins.current[22+branch]=el} className={'branchPin '+status}
          style={{'--pct':progress*100+'%'}} aria-label={title+' · '+state}
          onClick={()=>set({parallel:false,routeU:progress,routePlay:false,branch,operationNo:j,fold:false})}>
          <code>0{branch+1}</code><span>{title}<b>{state}</b></span><IconChevronRight/>
        </button>
      })}
      <div ref={canvas} className="viewport"/>
      <div className={projection?'productZone':undefined} ref={zone} hidden={!projection} aria-label={projection?tr(excavator?.name||'旋挖钻机交互模型|Interactive rig'):undefined}/>
      <div className="edgeFade"/>
      <svg className="weldLink" aria-hidden="true" ref={weldLink} style={{visibility:'hidden'}}>
        <path/><circle r="4"/><circle r="3"/>
      </svg>
      <div className={projection?'leader':undefined} ref={pin} hidden={design||guided||!projection||whole||zoom&&i===5&&u<.62}>
        {rdWorkbench?null:drill?<button onClick={()=>set({scope:2,sequence:0,pausedDir:0})}><span>{instanceId(piece,s.occurrence)}<small>{tr('单件查看|Isolate')}</small></span><IconChevronRight/></button>:
        !guided&&projection&&!whole&&<button onClick={design?enterStation:designTarget}>
          <span>{s.traveler&&i<5&&s.partMode!==2?tr(s.traveler.row.label):partName}<small>{tr(design?stages[destination]:'产品设计|Product design')}</small></span><IconChevronRight/>
        </button>}
      </div>
      {!overview&&!planView&&!rdWorkbench&&!s.ncDesk&&<SceneAccess s={s} tr={tr} set={set} navigate={navigate} visitCut={visitCut} start={start} openDesk={openDesk}
        reset={()=>{set({sceneMenu:false,boardZoom:1,top:false,shot:'auto'});world.current?.reset()}}/>}
      {guided?<Briefing receipts={receipts} s={s} tr={tr} set={set} visit={visit} close={closeReview} preview={preview}
        openPlan={()=>navigate(2,3)} traceRisk={traceRisk}/>:<>
      {!guided&&<FleetPick {...ctx} pins={pins}/>}
      {studio&&<BlankBoard {...ctx}/>}
      {!design&&(!overview||s.rail)&&!studio&&<div className="sceneTop">
        <div className="eyebrow"><button className="sceneBack" onClick={()=>overview&&s.rail?set({rail:false}):go(0)}><IconChevronLeft/>{tr('返回厂区总览|Back to overview')}</button><i/>{tr(overview&&s.rail?'产量时间轴|OUTPUT TIMELINE':zoom?'工位演示|WORK CELL':office?'制造办公室|PLANT OFFICE':tracking?codeOf(s.unit):forecast?'生产预测|OUTLOOK':planning?'日计划推演|DAILY SIMULATION':page===3?'生产车间|SHOP FLOOR':planView?'模拟 GIS · 米制坐标|SIMULATED GIS · METRES':'车间剖视|PLANT CUTAWAY')}</div>
        <h1>{overview&&s.rail?tr('全厂按日演进|Daily plant output'):zoom?<>{(s.floorTask||s.mxJob)&&<button onClick={()=>s.floorTask?backToDesk():backOrders()} title={tr(s.floorTask?'返回现场调度|Back to dispatch':'返回排产|Back to schedule')} aria-label={tr(s.floorTask?'返回现场调度|Back to dispatch':'返回排产|Back to schedule')}><IconChevronLeft/></button>}{tr(stages[i])}</>:record?tr(record.row.label)+' · '+tr(viewed.label):s.routing?tr(routesByLine[s.routing].name)+' · '+tr('加工步骤|Process steps'):route?tr(parts[selected])+' · '+tr(ops[node]||stages[node]):tracking?tr('零件备齐|Parts ready'):office?tr(s.officeDesk===3?'中央会议桌|Briefing table':'生产协调中心|Production control'):forecast?tr('七日生产推演|Seven-day outlook'):page===3?tr('生产车间|Shop floor'):planView?tr('厂区总平面|Site plan'):tr('车间工艺流向|Process flow')}</h1>

        {s.floorTask?<div className="crumb"><code>{codeOf(s.unit)} · {revision} · {dateOf(s.day)}</code>{tr(i===5?'主机装调|Rig assembly':'中桅杆 · 模拟执行|Middle mast · simulation')}</div>:s.mxJob?<div className="crumb"><code>MX-03 · R{pad(s.mxJob.revision)}　{ s.mxJob.id }</code>{tr('模拟执行|Simulated production')}</div>:sheetRun?<div className="crumb"><code>{s.cutJob.id}</code>{tr('整板加工 · 模拟执行|Full sheet · simulation')}</div>:zoom&&s.traveler?<div className="crumb">
          <button onClick={()=>trace(selected)}><code>{codeOf(s.unit)} · {revision}</code>{s.traveler.serial}</button>
          <IconChevronRight/> {i===2&&selected!==6&&tr(operators[op])+' · '}{tr(names[op])}</div>:record?<div className="crumb"><code>{record.serial}　/　{viewed.where}</code><button className="glass" onClick={()=>set({fold:false})}>{tr('零件追踪|Part trace')} <IconChevronRight/></button></div>:s.routing?<div className="crumb"><button className="glass" onClick={()=>set({fold:false})}>{tr(s.parallel?routesByLine[s.routing].name:routesByLine[s.routing].sections[s.branch].name)} · {tr(work.label)} <IconChevronRight/></button></div>:route?<div className="crumb"><code>{lots[selected].lot}</code>{s.node+1} / {paths[selected].length}<button className="glass" onClick={()=>set({journey:!s.journey,node:s.node===paths[selected].length-1?0:s.node,walk:-1})}>{tr(s.journey?'暂停|Pause':'路线回放|Play route')}</button><button className="glass" onClick={()=>openStep(node,selected)}>{tr('查看|View')} <IconChevronRight/></button></div>:null}
      </div>}
      {design&&!s.inspect&&<><AssemblyTags {...ctx} pins={pins} returnToProductDesk={()=>returnToProductDesk(s.productDesk)}/><ExplodeHud {...ctx} resetView={()=>world.current?.reset()}/></>}
      {office&&<OfficeTargets {...ctx} pins={pins}/>}
      {overview&&!s.track&&<CampusHud {...ctx} reset={()=>world.current?.reset()}/>}
      {!s.lab&&!guided&&!rdWorkbench&&!s.ncDesk&&!s.rail&&!s.track&&<><CampusGuide ctx={ctx} floating={overview}/><ContextualTip ctx={ctx}/><CausalToast ctx={ctx}/></>}
      {hero&&!s.track&&<CampusAnchors {...ctx} pins={pins}/>}
      {planView&&<>
        <div className="mapLegend">
          <strong>↑ N</strong><span ref={el=>pins.current[15]=el}>50 m</span>
          <i/>{tr('模拟厂界|Site boundary')}<i/>{tr('来料|Inbound')}<i/>{tr('转运与发运|Transfer & dispatch')}
        </div>
        <div className="mapLabels">{places.map(([label],n)=>{
          const link=[()=>go(2,0),()=>start(2,8),null,()=>receipts(),()=>go(2,2),()=>start(5,4),null][n]
          const Tag=link?'button':'span'
          return <Tag className={'parcelTag tag'+n} key={label} ref={el=>pins.current[8+n]=el} onClick={link||undefined}>
            {tr(label)}{link&&<IconChevronRight/>}
          </Tag>
        })}</div>
        <ViewDock s={s} tr={tr} set={set} reset={()=>{set({menu:false,campusAdjusted:false});world.current?.reset()}}/>
        {!guided&&!s.rail&&<div className="campusStrip sharedDock"><CampusRoute {...ctx} mode="plan" tour={tour}/></div>}
      </>}
      {!rdWorkbench&&!overview&&!studio&&!s.dispatchView&&<div className="pins" hidden={zoom||design||office||!!work||route&&s.spot<0}>{stages.map((stage,n)=>
        <button hidden={route&&spot!==n} data-stage={n} className={'pin '+(s.focus===n?'bright':'')} ref={el=>pins.current[n]=el} key={stage} onPointerEnter={()=>set({over:n})} onPointerLeave={()=>set({over:-1})}
          onClick={()=>record?set({fold:false}):planning&&s.tab===1?set({study:n}):start(n,route&&n===5?assemblyStep[selected]:0,true,route?selected:stationPart[n])}>
          <span><code>{record?viewed.where:pad(n+1)}</code>{tr(viewed?.label||stage)}<IconChevronRight/></span>
           {forecast&&s.day>0&&n===2&&<small className="caution">{tr('待焊|Queue')} {sceneWeek.days[s.day-1].waiting}</small>}
          {(site&&s.rail||forecast)&&s.day>0&&n===5&&<small>{tr('预计完工|Output')} {sceneWeek.days[s.day-1].done}</small>}
          {planning&&s.tab===1&&<small>{tr('作业|Busy')} {snapshot[n].busy}　{tr('排队|Queue')} {snapshot[n].waiting}</small>}
        </button>)}</div>}
       {!s.dispatchView&&!studio&&!zoom&&!design&&!office&&!route&&!site&&<button className="pin offices" ref={el=>pins.current[6]=el} onClick={()=>go(2,2)}><span><IconBuildingFactory2/>{tr('制造办公室|Office')}<IconChevronRight/></span></button>}
      {s.dispatchView&&<div className="dispatchReadout">
        <button onClick={()=>set({routePlay:!s.routePlay,routeU:s.routeU===1?0:s.routeU})} title={tr(s.routePlay?'暂停出厂演示|Pause dispatch':'播放出厂演示|Play dispatch')}>{s.routePlay?<IconPlayerPauseFilled/>:<IconPlayerPlayFilled/>}</button>
        <div><b>{codeOf(s.unit)} · {tr('主机出厂模拟|Rig dispatch')} · {dateOf(sceneWeek.promise.rows[s.unit-1].ship)}</b>
          <input aria-label={tr('出厂进度|Dispatch progress')} type="range" min="0" max="1" step=".001" value={s.routeU} onChange={e=>set({routePlay:false,routeU:+e.target.value})}/></div>
        <button onClick={()=>set({dispatchView:false,routePlay:false,routeU:0})} title={tr('退出出厂演示|Close dispatch')}><IconX/></button>
      </div>}
      {site&&s.rail&&<DateNote {...ctx}/>}
      {route&&spot<0&&<button className="pin offices" ref={el=>pins.current[7]=el} onClick={()=>record?set({fold:false}):openStep(node,selected)}><span>{tr(viewed?.label||ops[node])}<IconChevronRight/></span></button>}
      {projection&&(!design||!!s.inspect)&&<div className="modelTitle">
        <div className="eyebrow"><i/>{tr(s.traveler&&i<5&&s.partMode!==2?'装配位置 · 示例|ASSEMBLY · SAMPLE':design?'设计模型|DESIGN MODEL':'整机投影 · 产品设计|RIG PROJECTION · DESIGN')}</div>
        {!s.inspect&&<MotionControl s={s} tr={tr} set={set}/>}
        <button onClick={()=>drill?set({fold:false}):designTarget()} title={tr(design?'展开设计面板|Show design controls':'查看产品设计|Open product design')}>{s.traveler?s.traveler.serial:drill?tr(piece.label):tr(s.inspect?'中桅杆侧板|Mast side plate':'旋挖钻机|Rotary drilling rig')}<IconChevronRight/></button>
        {drill&&<div className="pieceName">{partName}　/　<code>{instanceId(piece,s.occurrence)}</code>　{tr('示例|Sample')}</div>}
        {s.inspect>0&&<div className="dimLabel">{current}　{p.length} × 500 × 16 mm　·　{tr('孔心距|Offset')} {p.hole} mm</div>}
      </div>}
      {drill&&s.fold&&<PartCaption {...ctx}/>}
      {s.mxJob&&<OrderShop ctx={ctx} toggle={toggle} seek={seek}/>}
      {!s.mxJob&&sheetRun&&<ShopCut ctx={ctx} toggle={toggle} seek={seek}/>}
      {zoom&&!s.mxJob&&!sheetRun&&<>
        {i===2&&selected===4&&<WeldHud {...ctx} op={op}/>}
        {s.floorTask?<JobHud ctx={ctx}/>:<div className="workOptions">
          {!s.traveler&&!guided&&<ShopInbox ctx={ctx}/>}
          {i===0&&!s.traveler&&!guided&&<OpenShopCut ctx={ctx}/>}
          {!s.traveler&&!guided&&engineering.applied&&nextOrderOperation(engineering.mxRun)?.stage===i&&<button className="glass" onClick={runOrderJob}>MX-03 · {tr('继续本批|Resume order')}</button>}
          {!s.traveler&&!guided&&<FlowEntry ctx={ctx} station={i}/>}
          {i===5&&!s.traveler&&!guided&&<PilotInbox ctx={ctx} shop/>}
          {i===2&&!s.traveler&&!guided&&<WeldEntry ctx={ctx}/>}
          {(i===1||i===2)&&<button className="glass" onClick={()=>openLine(i===1?'BL':lineOf(selected))}><IconRoute/>{tr('加工步骤|Process steps')}</button>}
          {s.traveler&&i<5&&<button className="glass followNext" onClick={()=>advance(s)}>{tr('下一工序|Next process')} <IconChevronRight/></button>}
          {s.traveler&&<button className="glass" onClick={pieceTrace}><IconRoute/>{tr('物料追溯|Trace piece')}</button>}
          {s.traveler&&<button className="glass" onClick={()=>{go(2,0);set({occurrence:s.traveler.i,unit:s.traveler.first})}}><IconChevronLeft/>{tr('返回套料|Back to nest')}</button>}
          <button className="glass" onClick={()=>set({pop:!s.pop,running:false})}><IconAdjustmentsHorizontal/>{tr('参数模拟|Trial')}</button>
        </div>}
        {s.pop&&<div className="popover" role="dialog" aria-label={tr('参数模拟|Process trial')}>
          <div className="lineText"><b>{tr(stages[i])} · {tr('参数模拟|Trial')}</b><button onClick={()=>set({pop:false})}><IconX/></button></div>
          {frameSample&&<p className="footnote">{tr('本次模拟按单日参考线估算班产。滑轮架演示只联动焊速，不计入独立产能。|Shift output uses the reference line. Travel speed affects the frame demo without adding a separate capacity.')}</p>}
          <Knob i={i} p={p} edit={edit} tr={tr}/>
          {s.cutJob?<><div className="lineText"><b>{tr(s.cutJob.label)}</b><code>{s.cutJob.id}</code></div>
            <div className="lineText">{tr('零件尺寸|Part size')}<code>{s.cutJob.size} mm</code></div>
            <div className="lineText">{tr('切割长度|Cut length')}<code>{(s.cutJob.length/1000).toFixed(2)} m</code></div>
            <div className="lineText">{tr('单件预计用时|Part time')}<code>{(s.cutJob.length*60/(p.feed*1000)+s.cutJob.overhead).toFixed(1)} s</code></div>
            <p className="footnote">{tr('按整板刀路计入空移和穿孔。演示已加速，切速与套料设计同步。|Includes rapid moves and piercing in sheet sequence. Playback is accelerated. Feed is shared with nesting.')}</p>
            <div className="choices"><button onClick={()=>edit({feed:s.cutJob.entryFeed})}>{tr('还原切速|Reset feed')}</button><button onClick={()=>set({running:true,pop:false,u:0})}>{tr('按此切速重播|Replay at feed')}</button></div>
          </>:<>
          <div className="lineText">{tr(frameSample?'参考线单套工时|Reference cycle':'单套工时|Kit cycle')} <code>{clock(sim.seconds[i])}</code></div>
          <div className="lineText">{tr('当班完成|Shift output')} <code>{base.output} → {sim.output}</code></div>
          <div className="choices"><button onClick={restore}>{tr('撤销试改|Revert')}</button><button onClick={()=>{
            let toast=null
            if(changed){
              apply(true)
              toast={
                text:`已应用${stages[i].split('|')[0]}参数模拟 · 单套 ${clock(base.seconds[i])} → ${clock(sim.seconds[i])}，当班 ${base.output} → ${sim.output} 台|Applied ${stages[i].split('|')[1]} · Cycle ${clock(base.seconds[i])} → ${clock(sim.seconds[i])}, shift ${base.output} → ${sim.output}`,
                cta:'回厂区总览看负荷变化|Check site load',
                action:'siteLoad'
              }
            }
            set({running:true,pop:false,u:u>=1?0:u,...(toast?{causalToast:toast}:{})})
          }}>{tr('应用并演示|Apply & play')}</button></div>
          </>}
        </div>}
        <div className="stepRail">{!s.floorTask&&<button className="stepPlay" onClick={toggle} title={tr(running?'暂停演示|Pause demo':'播放演示|Play demo')} aria-label={tr(running?'暂停|Pause':'播放|Play')}>{running?<IconPlayerPauseFilled/>:<IconPlayerPlayFilled/>}</button>}{names.map((name,k)=><button className={op===k?'active':''} key={name} onClick={()=>seek(times[k])}><code>{pad(k+1)}</code>{tr(name)}</button>)}</div>
        {s.floorTask&&<div className="playback">
          <button className="amber" onClick={toggle} aria-label={tr(running?'暂停|Pause':'播放|Play')}>{running?<IconPlayerPauseFilled/>:<IconPlayerPlayFilled/>}</button>
          <input aria-label={tr('演示进度|Playback position')} type="range" step=".001" min="0" max="1" value={u} onChange={e=>seek(+e.target.value)} style={{'--value':100*u+'%'}}/>
          <code>{Math.floor(100*u)}%</code>
          <button onClick={()=>set({speed:s.speed===4?.5:s.speed*2})}>{s.speed}×</button>
        </div>}
      </>}
      {!operationsWorkbench&&(design||planning)&&<>
        {!s.panel&&<HudOpen {...ctx}/>}
        {drill?<PartsPanel {...ctx}/>:design&&whole&&!s.inspect?<RigCard {...ctx}/>:studio?<BlankDesk {...ctx}/>:planning&&s.tab>=2?<BusinessDesk {...ctx}/>:<Desk {...ctx}/>}
      </>}
      {!studio&&planning&&s.tab<2&&<div className="planTag">
        {s.tab===0&&<button className="glass" onClick={()=>go(1)}><IconAssembly/>{tr('返回设计|Design')}</button>}
        {s.reference&&<button className="glass" onClick={()=>go(2,0)}>{tr('套料设计|Nesting')}</button>}
        {s.tab===1?<button className="glass" onClick={()=>set({linePlay:!s.linePlay,hours:s.hours===8?0:s.hours})}>{s.linePlay?<IconPlayerPauseFilled/>:<IconPlayerPlayFilled/>}{clock(s.hours*3600)}</button>:<button className="glass" onClick={()=>go(2,1)}><IconTimeline/>{tr('对比整线|Line trial')}</button>}
      </div>}
       {s.walk>=0&&<button className="tourStop" onClick={()=>set({walk:-1,journey:false})}>{tr('全程导览 · 结束自动切换|Tour · stop auto advance')} <IconX/></button>}
      {!rdWorkbench&&s.engineer&&<Engineer ctx={ctx} close={()=>set({engineer:false})}/>}
      </>}
    {!guided&&!s.mxJob&&!s.floorTask&&page===3&&!s.pmDesk&&!s.weldView&&<div className="campusStrip sharedDock"><CampusRoute {...ctx} mode="shop" tour={tour} tours={tours} canVisitStage={n=>!s.traveler||paths[selected].includes(n)} onStage={n=>s.traveler?playPiece(s.traveler,n,s.chain):start(n)}/></div>}
      {status!=='ok'&&<div className="loading"><TwinMark animated={status==='load'}/><p>{tr(status==='load'?'正在加载|Loading':'加载失败，请使用支持 WebGL 2 的浏览器打开完整文件。|Loading failed. Use a WebGL 2 browser and the complete file.')}</p>{status==='error'&&<button type="button" className="loadingRetry" onClick={()=>window.location.reload()}>{tr('重新加载|Reload')}</button>}</div>}
    </section>
    {!guided&&site&&s.rail&&<DayRail {...ctx} tour={tour}/>}
    {cue&&<RdCue tr={tr} kind={cue} id={learnerId} learn={learn} anchor={tip} choosePart={choosePart} pilot={!!s.lab?.mxBench} single={s.lab?.tool==='program'&&!s.lab.review?.mixed}/>}
    {s.lab?.linked!=null&&<WorkTrace ctx={ctx}/>}
    {s.track&&<FlowCenter ctx={ctx} pins={pins}/>}
    {s.pmDesk&&<ProjectPilot ctx={ctx}/>}
    {s.weldView&&<AutomationBench ctx={ctx}/>}
    {s.region&&<CloudTransit ctx={ctx} host={flightHost}/>}
    {!rdWorkbench&&s.atlas&&<FactoryMap ctx={ctx} closeReview={closeReview}/>}
    {s.info&&<div className="dimmer" onClick={()=>set({info:false})}><article onClick={e=>e.stopPropagation()}>
      <button aria-label={tr('关闭|Close')} onClick={()=>set({info:false})}><IconX/></button>
      {automationWorkbench?<>
        <h2>{tr(benchName)}</h2>
        <p>{tr('在左侧选择设备可拉近镜头。点选或拖动底部时间轴，逐段检查两台焊接机器人的配合。|Choose equipment or select an action on the timeline. Scrub through the cycle to inspect the two robots together.')}</p>
        <p>{tr('在右侧调整分工、焊接顺序和焊枪撤回信号，比较单件耗时和等待时间。验证通过后可将方案发给制造办公室。仿真数据仅用于演示。|Adjust work sharing, path order and retraction signals. Compare cycle and wait times, then verify before sending to the plant office. Simulation only.')}</p>
      </>:projectWorkbench?<>
        <h2>{tr(benchName)}</h2>
        <p>{tr('左侧切换整机项目。点选甘特图中的任务，查看对应部件与部门工作。草案阶段可拖动任务条，观察后续任务和交期怎样变化。|Select a project and a task in the Gantt chart to inspect the part and team. Drag draft tasks to see how later work and delivery dates shift.')}</p>
        <p>{tr('在右侧对比变更前后的板件，查看 AI 协调方案。联合评审和试制跟踪沿用当前项目的版本。排期与成本均为模拟值。|Compare parts and scheduling options. Review and pilot tracking use the same project revision. Dates and costs are simulated.')}</p>
      </>:ncWorkbench?<>
        <h2>{tr('套料编程工作台|Nesting & cutting workbench')}</h2>
        <p>{tr('选择左侧自制板件。精细套料沿用工艺卡的外形和预孔尺寸，可调整板幅、数量、间距和零件位置。每张板以左下角为坐标原点。|Choose a plate on the left. Nest the process profile and pilot bores, change the sheet, quantity and spacing or move parts. The lower left is the sheet datum.')}</p>
        <p>{tr('选择同材同厚的制造工单，在整板图拖动板件。点孔或外形查看刀路，点边上圆点更换切入位置。校验后将任务包发回制造办公室，安排下料并按钢板登记进度。|Drag compatible parts, select a bore or edge, verify toolpaths, return the package to the office and report cutting by sheet.')}</p>
        <p>{tr('混排按半割缝做刀路偏置，单图排样仅预留间隔。程序与工时均为模拟，未进行机床后处理或实机校验。|Mixed orders use half-kerf offsets. Single drawings reserve spacing only. Simulated blocks and times have no machine postprocessing or physical verification.')}</p>
      </>:processWorkbench?<>
        <h2>{tr('工艺与工装工作台|Process & tooling workbench')}</h2>
        <p>{tr('左侧选择零件，底部点选或拖动切换工序。右侧的「路线编制」可以增减半精加工与中间检验，调整检验时点。「工序参数」联动三维模型。「方案验证」可对比工时和尺寸，定位冲突并预览工艺卡。|Select a part on the left and click or scrub the bottom rail. In Routing, add or remove semi-finishing and move an intermediate check. Parameters update the model. Validation compares times and sizes, locates conflicts and previews the process card.')}</p>
        <p>{tr('成品图纸由产品研发部签发，展开后可只读对照。这里确定工序尺寸、定位夹紧与检验方式。工艺确认后，套料编程部依据外形与预孔尺寸安排刀路并校验程序，自动化工程部验证组焊方案。|Expand the read-only drawing from Product R&D. Set intermediate dimensions, fixturing and inspection here. After approval, Nesting & Cutting plans and verifies toolpaths and Automation validates the welding setup.')}</p>
        <p>{tr('公差、余量和路线均为教学示例，不作生产依据。未关联工程任务的零件仅供预览。切换零件或退出工作台会清除未提交的调整。|All tolerances, stock and routes are illustrative only. Parts without tasks are preview-only. Switching parts or exiting discards unsubmitted edits.')}</p>
      </>:rdWorkbench?<>
        <h2>{tr('产品设计工作台|Design workbench')}</h2>
        <p>{tr('拖动底部进度条查看整机拆解。在设计物料清单中点击总成可查看整组，点击零件可拉近并突出显示该件。点击模型旁的空白处回到整机。|Drag the bottom slider to explore the assembly. Select an assembly in the design BOM for the group view or a part to zoom in on that occurrence. Click empty space to see the whole machine.')}</p>
        <p>{tr('确认变更后，设计物料清单会同步更新。回到产品研发部核对图纸、加工尺寸或外购要求，再决定是否签发。|A confirmed change updates the design BOM. Review the drawing, dimensions or purchase requirements in Product R&D before releasing.')}</p>
        <p>{tr('模型尺寸和材料均为演示数据。刷新页面后，本次变更将清空。|Dimensions and materials are illustrative. Reloading the page clears changes.')}</p>
      </>:<>
      <h2>{tr('模拟范围与数据来源|About the simulation')}</h2>
      <p>{tr('本原型用模拟订单演示工程装备制造流程。厂区布局、工位编号、物料记录和交付计划均为示例，未接入企业生产系统。|This prototype uses simulated orders to illustrate equipment manufacturing. The layout, station codes, material records and delivery plans are examples. No production system is connected.')}</p>
      <p>{tr('人形机器人负责组对、补焊、打磨和设备操作，工业机械臂执行预设焊接轨迹。焊接班组代表一组协同作业的机器人与配套设备。动作和产能均为模拟设定，未接入实体机器人。|Humanoids handle fit-up, touch-up welds, grinding and machine controls. Industrial arms follow preset weld paths. A welding team represents robots and their equipment. Motion and throughput are illustrative. No physical robot is connected.')}</p>
      <p>{tr('完成移交后，可在楼层全景中打开交接记录。刷新页面后记录清空。工艺卡可设置首板切割后暂停 4 分钟进行首件确认，时长为演示假设。收到预估结果和刀路后，制造办公室先模拟排产，确认后再应用。|Transfer history is available on demand after a handoff and resets on reload. The optional first-piece check uses a simulated four-minute hold after the first sheet. The plant office loads and applies proposals.')}</p>
      <p>{tr('工厂与研发中心的空间布局及转场路线均为模拟。MX-03 采用简化履带梁自制方案，将材质和厚度相同的板件组合排样。套料尺寸为演示单位，载荷和编程为示意。该批独立于原旋挖钻机外购履带梁的周计划。|The site layouts and route are simulated. MX-03 is a separate illustrative make-in-house batch with simplified frames and matching steel. The original weekly rig schedule assumes bought-in frames. Layout sizes, load studies and programming are schematic.')}</p>
      <p>{tr('本例采用三段桅杆与滑轮架，加长节、箱体仅作工艺对照。机械加工指零件机加，主机装调含整机装配与检查。默认按整机顺序等待缺件，也可优先装配零件已备齐的整机。七日交付以客户签收为准，厂内完工单独核算。|Three mast sections and sheave frame. Housing and extension are optional studies. Machining covers parts. Rig assembly includes final inspection. FIFO or ready-first. Delivery is measured at customer receipt, separately from completion.')}</p>
      <PlaybackStats stats={s.stats} tr={tr}/>
      <p>{tr('七日预测基于 70 天模拟有效工时和十条示意供应路线。预测日期固定在 2026 年 12 月 22 日收班，次日起算。数字工程师采用本地规则。|Forecast uses 70 simulated days and ten illustrative supply routes with a fixed cut-off on Dec 22, 2026. The assistant uses local rules.')}</p>
      <p>{tr('鸟瞰中的物流车辆、行车和设备动作是循环演示，与排产时钟独立。拖动或缩放会暂时停止自动旋转。点击暂停键可停止自动旋转与厂区动态。|Yard traffic, cranes and machinery in the aerial view are illustrative loops independent of the schedule. Interaction suspends rotation. Pause stops ambient motion.')}</p>
      <p>{tr('总平面使用模拟 GIS，正北朝上。地块、周边道路、建筑尺寸和出入口按示例物流关系布置，未使用实测坐标。蓝线表示钢板入库，薄荷绿线表示跨厂转运和整机发运。|North is up in site plan mode. Parcels, roads, dimensions and gates use an illustrative local grid without survey coordinates. Blue shows steel arrivals. Mint shows transfers and dispatch.')}</p>
      <p>{tr('整机包含十类部件，配套供应与厂内制造路线均为示意。七条路线含 70 个可回放工步。相同作业共用工位模型，时间条展示首件先后关系，动画按工步压缩。|Ten supply routes. Seven studies with 70 playable steps share representative cells. Timelines show first-piece precedence. Playback is compressed.')}</p>
      <p>{tr('拆解展示 122 个示例图号和 754 个装配位置，尺寸和材料未经实机校核。22 种板件可按图号或按相同材质和板厚模拟排样。切割按名义轮廓估算，每次穿孔 2 秒，空移 600 mm/s。刀路不能用于机床。|122 sample part numbers and 754 placements. Dimensions and materials are unverified. Nest 22 plate types individually or by grade and gauge. Nominal paths use 2 s per pierce and 600 mm/s rapid. No machine code.')}</p>
      <p>{tr('未关联排版时采用六件参考工时。制造办公室载入套料方案并模拟排产后，按整板刀路、各图号数量和切割顺序计算单日放行和七日预计产量。|Default cutting uses a six-piece reference. Linked patterns drive shift releases and weekly output from plate quantities and actual path order.')}</p>
      <p>{tr('单日工位模拟采用当天计划，单班 8 小时，空线开工。每台对应一套中桅杆示例件，其他总成按零件已备齐处理。两次转运共享车辆，转运耗时 260 / 410 秒，空返 160 秒。等料按焊接班组相邻任务间空闲累计。|Daily plan, one 8 h shift from empty. One example mast kit per rig. Other assemblies assumed available. Two shared fleet trips at 260 / 410 s plus 160 s return. Weld idle sums gaps between jobs per team.')}</p>
      <p>{tr('工艺连线表示交接关系。设备动作按压缩时间播放，工时、瓶颈和产量均为模拟结果。星号表示未应用的本地试改，刷新即还原。|Flow lines show handoffs. Animations are compressed. All timings and outputs are estimates. * means local draft. Reload to reset.')}</p>
      </>}
    </article></div>}
  </main>
}
