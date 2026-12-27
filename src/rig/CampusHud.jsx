import React from 'react'
import {IconChevronLeft,IconBuildingSkyscraper,IconAdjustmentsHorizontal,IconCheck,IconX,IconCut,IconFlame,IconSettings,IconSpray,IconTools,IconStack2,IconBuildingFactory2,IconAssembly,IconClock,IconBuilding,IconPuzzle,IconChartBar,IconHandMove,IconMouse,IconPointer,IconPlayerPauseFilled,IconPlayerPlayFilled,IconChevronRight,IconCube,IconChevronUp,IconChevronDown,IconMap2,IconRoute,IconFocus2,IconAlertTriangle,IconCircleCheck,IconArrowUpRight,IconRotateClockwise,IconTimeline} from '@tabler/icons-react'
import {desks,phases} from './coordination'
import {shipment} from './materials'
import {parts,stages,WHOLE} from './simulation'
import {dateOf} from './horizon'
import {onboardingSummary} from './campusOnboarding'

const views=[
  [IconCube,'厂区鸟瞰|Aerial'],
  [IconRoute,'车间剖视|Cutaway flow'],[IconMap2,'总平面|Site plan']
]
export const campusTourSteps=[
  {zone:6,title:'制造办公室|Plant office',line:'统筹整批交付计划、部件齐套与生产排程，签收风险可在此直接联动研产核验。|Coordinates the batch plan, kit readiness and delivery schedule across the plant.'},
  {zone:0,title:'01 套料切割|01 Nesting & cutting',line:'按同材同厚排样与数控切割，兼顾钢板利用率、共边质量与余料回收。|Nests compatible plates and runs NC cutting while balancing yield and usable offcuts.'},
  {zone:1,title:'02 下料件加工|02 Cut-part prep',line:'完成坡口、折弯与分拣，由 AGV 按工单顺序转运至结构件产线。|Handles beveling, forming and sorting before AGVs transfer blanks to welding.'},
  {zone:2,title:'03 结构件焊接|03 Structural welding',line:'人形机器人与工业机械臂协同组焊中桅杆与滑轮架，是七日交付的关键产能瓶颈。|Humanoids and industrial arms weld mast and frame assemblies—the main weekly bottleneck.'},
  {zone:3,title:'04 机械加工|04 Machining',line:'对关键结构件进行装夹、精铣与销孔复核，确保总装配合精度。|Clamps, mills and inspects critical bores and datums for final assembly fit.'},
  {zone:4,title:'05 涂装|05 Coating',line:'执行表面处理、底面漆喷涂与烘干固化，满足工程装备防腐标准。|Applies surface prep, primer, topcoat and curing for outdoor durability.'},
  {zone:5,title:'06 主机装调|06 Rig assembly',line:'十大总成齐套合装并完成整机调试检验，合格后经东门发运交付客户。|Fits all ten assembly groups and runs commissioning checks before east-gate dispatch.'}
]
export function CampusSettings({s,tr,set,onResetOnboarding}){
  const label=tr('场景设置|Scene settings')
  const orbit=tr('镜头自动环绕|Auto-orbit camera')
  const motion=tr('厂区车辆与行车动态|Site traffic & cranes')
  const summary=onResetOnboarding?onboardingSummary(s.onboarding):null
  return <>
    <button popoverTarget="campusSettings" title={label} aria-label={label}><IconAdjustmentsHorizontal/></button>
    <div id="campusSettings" popover="auto" className="rdSettings">
      <b>{label}</b>
      <button disabled={s.reducedMotion} aria-pressed={!s.reducedMotion&&s.autoOrbit!==false}
        onClick={()=>set({autoOrbit:s.autoOrbit===false})}>{orbit}<IconCheck/></button>
      <button disabled={s.reducedMotion} aria-pressed={!s.reducedMotion&&s.autoMotion!==false}
        onClick={()=>set({autoMotion:s.autoMotion===false,freeze:false})}>{motion}<IconCheck/></button>
      {onResetOnboarding&&<button className="resetOnboarding" onClick={onResetOnboarding}>
        <span>{tr('重置新手引导|Reset onboarding')}</span>
        <code>{summary.completed}/{summary.total}</code>
        <IconRotateClockwise/>
      </button>}
      {s.reducedMotion&&<small>{tr('系统已开启减少动态效果|Reduced motion is enabled')}</small>}
    </div>
  </>
}
export function MotionControl({s,tr,set}){
  const Icon=s.autoMotion?IconPlayerPauseFilled:IconPlayerPlayFilled
  const label=tr(s.autoMotion?'暂停自动旋转与厂区动态|Pause rotation and site motion':'开启自动旋转与厂区动态|Enable rotation and site motion')
  return <button className="motionToggle" title={label} aria-label={label}
    onClick={()=>set({autoMotion:!s.autoMotion,freeze:false,menu:false})}><Icon/></button>
}

const workspaces=[
  [IconCube,'工厂总览|Overview',0,undefined],
  [IconBuilding,'制造办公室|Plant office',2,2],
  [IconBuildingFactory2,'生产车间|Shop floor',3,undefined]
]
const planningViews=[
  [IconPuzzle,'套料编程|Nesting & NC'],
  [IconClock,'单日模拟|Shift simulation'],
  [IconBuilding,'制造办公室|Office'],
  [IconChartBar,'七日预测|Outlook'],
  [IconRoute,'工单追踪|Order trace']
]
const officeIcons=[IconStack2,IconChartBar,IconClock,IconAlertTriangle]
function WorkspaceLinks({tr,go,only}){
  return <div className="workLinks">
    <div className="workLinksHead">{tr('切换厂区场景|Switch workspace')}</div>
    {workspaces.filter(([, , page])=>only.includes(page)).map(([Icon,name,page,tab])=>
      <button key={page} className={page===0?'homeLink':undefined} onClick={()=>go(page,tab)}><Icon/>{tr(name)}</button>)}
  </div>
}

const detailViews=['整机|Whole rig','侧板特写|Plate detail','近端孔|Near hole']
function currentScene(s){
  if(s.chapter!=null)return [IconRoute,'交付分析|Delivery']
  if(s.page===0)return views[s.top?2:1]
  if(s.page===1)return [IconAssembly,s.drill?'零件拆解|Breakdown':s.inspect?detailViews[s.inspect]:'整机设计|Rig design']
  if(s.page===2){
    if(s.tab===2&&s.officeDesk>=0&&desks[s.officeDesk])return [officeIcons[s.officeDesk]||IconBuilding,desks[s.officeDesk]]
    return planningViews[s.tab]
  }
  if(s.stage===2&&parts[s.selected])return [IconBuildingFactory2,parts[s.selected]]
  return [IconBuildingFactory2,s.stage<0?'生产车间|Shop floor':'生产工位|Work cell']
}

export function SceneAccess({s,tr,set,navigate,start,reset,openDesk}){
  const review=s.chapter!=null,planning=s.page===2&&!review,office=planning&&s.tab===2
  const map=!review&&s.stage<0&&(s.page===3||planning&&!s.route&&!s.office&&s.tab!==0)
  const [Icon,name]=currentScene(s)
  const view=patch=>set({...patch,sceneMenu:false,over:-1})
  const pickDesk=desk=>openDesk?openDesk(desk):set?.({officeDesk:desk,sceneMenu:false})
  const switchLabel=tr('切换场景|Switch scene')
  const links=office?[0,3]:planning?[0,2,3]:!review&&s.page===3&&s.stage<0?[0]:[0,3]
  return <div className="sceneAccess resetView viewDock" role="group" aria-label={tr('场景操作|Scene controls')}
    onBlur={e=>{if(s.sceneMenu&&e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget))set({sceneMenu:false})}}>
    <button aria-label={switchLabel} title={switchLabel} aria-expanded={s.sceneMenu}
      onClick={()=>set({sceneMenu:!s.sceneMenu,menu:false,pop:false,engineer:false})}>
      <Icon/><span className="sceneSwitchText"><em className="sceneSwitchCue">{tr('切换视图|View')}</em><span>{tr(name)}</span></span><IconChevronUp/>
    </button>
    {!review&&<button className="resetCampus" title={tr('重置视角|Reset cameras')} onClick={reset}><IconFocus2/></button>}
    {s.sceneMenu&&<div className="viewList">
      {!review&&s.page===0&&<button onClick={()=>view({top:!s.top,flow:s.top})}>
        {s.top?<IconRoute/>:<IconMap2/>}{tr(views[s.top?1:2][1])}
      </button>}
      {!review&&s.page===1&&!s.excavator&&s.selected===4&&detailViews.map((title,inspect)=>s.inspect!==inspect&&
        <button key={inspect} onClick={()=>view({inspect,drill:false,sequence:0,pausedDir:0,scope:0})}><IconFocus2/>{tr(title)}</button>)}
      {!review&&s.stage===2&&[6,4].map(part=>part!==s.selected&&
        <button key={part} onClick={()=>start(2,0,true,part)}><IconBuildingFactory2/>{tr(parts[part])} · {tr('焊接|Weld')}</button>)}
      {map&&<>
        <button aria-pressed={s.flow} onClick={()=>view({flow:!s.flow})}><IconRoute/>{tr(s.flow?'隐藏工艺流向|Hide flow':'显示工艺流向|Show flow')}</button>
        <button onClick={()=>view({top:!s.top})}><IconMap2/>{tr(s.top?'返回立体视角|3D view':'俯视|Top view')}</button>
      </>}
      {office&&<div className="officeAreas">
        <div className="workLinksHead">{tr('办公室区域|Office areas')}</div>
        <button aria-pressed={!(s.officeDesk>=0)} onClick={()=>pickDesk(-1)}><IconBuilding/>{tr('办公室全景|Office overview')}</button>
        {desks.map((title,i)=>{
          const Mark=officeIcons[i]||IconBuilding
          return <button key={i} aria-pressed={s.officeDesk===i} onClick={()=>pickDesk(i)}><Mark/>{tr(title)}</button>
        })}
      </div>}
      <WorkspaceLinks tr={tr} go={navigate} only={links}/>
    </div>}
  </div>
}

export function OfficeTargets({tr,pins,openDesk,s}){
  const m=s.meeting
  const pending=Object.values(s.floorOrders||{}).filter(j=>j.blocked||j.recheck).length
  if(s.officeDesk>=0)return <div className={'officeSwitch glass'+(s.fold?' wide':'')} role="group" aria-label={tr('切换办公室区域|Switch office area')}>
    {s.fold&&<button onClick={()=>openDesk(-1)}><IconChevronLeft/>{tr('办公室全景|Office overview')}</button>}
    {desks.map((name,i)=><button key={i} aria-pressed={s.officeDesk===i} onClick={()=>openDesk(i)}>{tr(name)}</button>)}
  </div>
  return <div className="officeTargets">
    {desks.slice(0,3).map((name,i)=>
      <button className="pin" key={i} ref={el=>pins.current[16+i]=el} onClick={()=>openDesk(i)}>
        <span>{tr(name)}<IconArrowUpRight/></span>
      </button>)}
    <button className={'pin tablePin'+(!pending&&m?.resolved&&m.passed?' clear':'')} ref={el=>pins.current[27]=el} onClick={()=>openDesk(3)}>
      <span>{!pending&&m?.resolved&&m.passed?<IconCircleCheck/>:<IconAlertTriangle/>}{tr(desks[3])}<IconArrowUpRight/></span>
      {pending?<small>{pending} {tr('单待处置|held')}</small>:m&&<small>{tr(phases[m.phase])}</small>}
    </button>
  </div>
}

export function RigTargets({tr,pins,trace,start}){
  return <div className="anchors rigTargets">
    {['零件备齐|Parts ready',stages[5]].map((name,i)=>
      <button key={name} className="anchor" ref={el=>pins.current[19+i]=el}
        onClick={()=>i===0?trace(WHOLE):start(5)}>
        <i/><b className="sight"/><span className="anchorTag">
          <span>{tr(name)}<IconArrowUpRight/></span>
        </span>
      </button>)}
  </div>
}

export function ViewDock({s,tr,set,reset}){
  const activeView=s.top?2:s.flow?1:0
  const [Current,title]=views[activeView]
  return <div className="viewDock" role="group" aria-label={tr('厂区视图|Factory views')}
    onBlur={e=>{if(s.menu&&e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget))set({menu:false})}}>
    <button aria-expanded={s.menu} aria-pressed={activeView>0} title={tr('切换厂区视图|Switch factory view')} onClick={()=>set({menu:!s.menu})}>
      <Current/>{tr(title)}<IconChevronUp/>
    </button>
    {s.campusAdjusted&&<button className="resetCampus" aria-label={tr('重置视角|Reset view')} title={tr('重置视角|Reset view')} onClick={()=>{set({menu:false});reset()}}><IconFocus2/></button>}
    {s.menu&&<div className="viewList">
      {views.map(([Icon,name],k)=><button key={k} aria-pressed={k===activeView} onClick={()=>{
        set({top:k===2,flow:k===1,over:-1,menu:false,linePlay:false,...(k===2?{campusTour:null}:{})})
      }}><Icon/>{tr(name)}</button>)}
    </div>}
  </div>
}

const icons=[IconCut,IconAssembly,IconFlame,IconSettings,IconSpray,IconTools]
const verbs=['切割|Cut','下料加工|Prep','焊接|Weld','机加|Mill','涂装|Paint','装调|Fit']
const actions=['钢板排版与数控切割|Plate layout and CNC cutting','切好板件的修边折弯与转运|Edge prep, bending and transfer','人形机器人与机械臂协同组焊|Humanoid and industrial arm welding','装夹、铣削与复核|Clamp, mill and inspect','喷涂与烘干固化|Spray and cure','整机装配与检验|Fit and inspect']
const nameOf=n=>n===6?'制造办公室|Plant office':stages[n]
const num=n=>String(n+1).padStart(2,'0')
function enterZone(n,{go,start}){
  if(n===6)go(2,2)
  else start(n)
}
function hoverZone(n,set){
  const engage=()=>set({over:n}),leave=()=>set(s=>s.over===n?{over:-1}:{})
  return {onPointerEnter:engage,onPointerLeave:leave,onFocus:engage,onBlur:leave}
}
function officeSubtitle(s,tr){
  const week=s.week,gap=(s.receiptSignal||week.promise).gap,risk=gap>0
  if(s.confirmation)return tr('签收模拟|Trial')+' '+s.confirmation.count+' → '+week.promise.received+' / '+week.total
  if(risk)return tr(`${week.total} 台 · ${gap} 台风险|${week.total} rigs · ${gap} at risk`)
  return tr(`${week.total} 台 · 预计按期签收|${week.total} rigs · On time`)
}
export function CampusAnchors(ctx){
  const {s,tr,set,pins}=ctx
  const end=s.week.days.at(-1),warn=s.week.gap>0&&s.week.issue===4&&end.waiting>0
  const risk=(s.receiptSignal||s.week.promise).gap>0
  const load=s.layer===1&&!s.rail
  const touring=!!s.campusTour
  const tourZone=touring?campusTourSteps[s.campusTour.index]?.zone:null
  const batch=officeSubtitle(s,tr)
  const hover=touring?()=>({}):n=>hoverZone(n,set)
  const done=s.onboarding?.done||{},dismissed=s.onboarding?.dismissed||{}
  const showOfficePill=!touring&&!load&&risk&&!done.office&&!dismissed.officeBeacon
  const showWeldPill=!touring&&!load&&warn&&!done.cell&&!dismissed.weldBeacon
  return <div className={'anchors campusTargets'+(touring?' touring':'')}>
    {[6,0,1,2,3,4,5].map(n=>{
      const office=n===6,highlight=touring?tourZone===n:s.over===n,bay=tr(nameOf(n))
      const dim=touring&&tourZone!==n
      const detail=office?(showOfficePill?batch+' · '+tr('点此协调排产|Coordinate'):batch):load?tr(`单班负荷 ${s.loads[n]}%|Shift load ${s.loads[n]}%`):
        n===2&&warn?(showWeldPill?tr(`第 7 天积压待焊 ${end.waiting} 套 · 点此调参模拟|${end.waiting} waiting · Try tuning`):tr(`第 7 天积压待焊 ${end.waiting} 套|${end.waiting} waiting on day 7`)):tr(actions[n])
      const actionPill=office?(showOfficePill?tr('点此协调排产|Coordinate plan'):null):n===2?(showWeldPill?tr('点此调参模拟|Try tuning'):null):null
      return <button key={n} ref={el=>pins.current[n]=el} data-zone={n}
        className={'anchor '+(office?'officeBeacon':'stageBeacon')+(highlight?' targeted':'')+(dim?' tourDim':'')+(office&&risk?' hasRisk':'')+(n===2&&warn&&!load?' attention':'')}
        aria-label={bay+' · '+detail} {...hover(n)} onClick={()=>enterZone(n,ctx)}>
        <i/><b className="sight"/>
        {office?<span className="anchorTag">
          <IconBuildingSkyscraper/><span className="officeText"><strong>{bay}</strong><small>{batch}</small></span>
          <IconArrowUpRight/>
        </span>:<span className="anchorTag">
          <code>{num(n)}</code>
          {load?<span className="percent">{s.loads[n]}%</span>:<>
            <span className="bayName">{bay}</span><span className="shortName">{tr(verbs[n])}</span>
          </>}
          <small>{(load?bay+' · ':'')+detail}</small>
        </span>}
        {actionPill&&<em className="beaconActionPill" aria-hidden="true">{actionPill}</em>}
      </button>
    })}
  </div>
}

// Unified bottom dock mirroring the R&D floor's BusinessRoute capsule:
// tour control on the left, plant office hub, and six shop processes.
export function CampusRoute(ctx){
  const {tr,set,s,playCampusTour,stopCampusTour,tourProgress,mode='overview',tour:runTour,tours,onStage,canVisitStage}=ctx
  const isOverview=mode==='overview',isPlan=mode==='plan',isShop=mode==='shop'
  const tour=isOverview?s.campusTour:null,tourZone=tour?campusTourSteps[tour.index]?.zone:null
  const risk=(s.receiptSignal||s.week.promise).gap>0
  const action=tr(isOverview?tour?.playing?'暂停导览|Pause tour':tour?'继续导览|Resume tour':'厂区导览|Site tour':isPlan?'全程导览|Full tour':'工序巡览|Shop tour')
  const exit=tr('退出导览|End tour')
  const hover=tour?()=>({}):n=>hoverZone(n,set)
  return <div className="campusRoute" role="group" aria-label={tr('厂区导览、制造办公室与六道工序|Site tour, plant office and six processes')}>
    <div className="campusTourControls">
      <button className="campusPlay" ref={isOverview?tourProgress:undefined} aria-label={action} title={action}
        onClick={isOverview?playCampusTour:()=>runTour?.(isPlan?3:0)}>
        <span className="campusPlayRing">{tour?.playing?<IconPlayerPauseFilled/>:<IconPlayerPlayFilled/>}</span>
        <b>{action}</b>
      </button>
      {tour&&<button className="campusTourEnd" aria-label={exit} title={exit} onClick={stopCampusTour}><IconX/></button>}
      {isShop&&tours&&<>
        <button className="campusTourMenuBtn" aria-label={tr('演示路线|Tours')} title={tr('演示路线|Tours')} aria-expanded={!!s.menu}
          onClick={()=>set({menu:!s.menu})}><IconChevronDown/></button>
        {s.menu&&<div className="tourMenu">{tours.map((a,k)=><button key={a} onClick={()=>runTour?.(k)}><IconPlayerPlayFilled/>{tr(a)}</button>)}</div>}
      </>}
    </div>
    <button data-tool={6} aria-label={tr('制造办公室|Plant office')}
      className={'campusOfficeNode'+(risk?' hasRisk':'')+(tour?tourZone===6?' targeted':'':s.over===6?' targeted':'')}
      {...hover(6)} onClick={()=>enterZone(6,ctx)}>
      <IconBuildingSkyscraper/><span><b>{tr('制造办公室|Plant office')}</b>{risk&&<i className="riskDot" aria-hidden="true"/>}</span>
    </button>
    <div className="campusStages">
      {[0,1,2,3,4,5].map(n=>{
        const Icon=icons[n],name=tr(stages[n])
        const active=isShop&&s.stage===n
        const lit=tour?tourZone===n:isPlan?s.focus===n||s.over===n:s.over===n
        return <button key={n} aria-label={name} data-tool={n} aria-current={active?'step':undefined}
          disabled={canVisitStage?!canVisitStage(n):false}
          className={(active?'active ':'')+(lit?'targeted':'')}
          {...hover(n)} onClick={()=>onStage?onStage(n):enterZone(n,ctx)}>
          <Icon/><span>{tr(verbs[n])}</span>
          {isOverview&&s.layer===1&&<small>{s.loads[n]}%</small>}
        </button>
      })}
    </div>
    {isPlan&&<button className="campusExtraBtn" onClick={()=>set({rail:true})}>
      <IconTimeline/><span>{tr('产量时间轴|Timeline')}</span>
    </button>}
  </div>
}

const layers=[[IconStack2,'总览|Overview'],[IconChartBar,'工序负荷|Load'],[IconRoute,'物料流向|Flow']]
function MapLayers({s,tr,set,go,material}){
  const active=s.layer??0,next=(active+1)%layers.length
  const [Active,label]=layers[active]
  const switchLayer=layer=>{
    const trip=layer===2&&s.sim&&shipment(s.sim,s.hours)
    set({layer,ticketId:null,linePlay:false,menu:false,...(trip?{hours:(trip.start+Math.min(trip.end,28800))/7200}:{})})
  }
  return <div className="mapLayers" role="group" aria-label={tr('厂区图层|Site layers')}>
    <button className="cycleLayer" title={tr(label)+' → '+tr(layers[next][1])} aria-label={tr('切换至|Switch to')+' '+tr(layers[next][1])}
      onClick={()=>switchLayer(next)}><Active/></button>
    <div className="layerStack">
      {layers.map(([Icon,label],layer)=>
        <button key={layer} aria-pressed={active===layer} title={tr(label)} aria-label={tr(label)}
          onClick={()=>switchLayer(layer)}><Icon/><span>{tr(label)}</span></button>)}
    </div>
    {s.layer===1&&<button className="layerNote" onClick={()=>go(2,1)}>
      <strong>{tr('单班负荷 · 8 小时|Shift load · 8 h')}<IconChevronRight/></strong>
      <span>{tr('模拟占用工时 / 可用工时|Busy / available time')}</span>
      <span className="loadKey">{['<35%','35–64%','65–84%','≥85%'].map(v=><b key={v}>{v}</b>)}</span>
    </button>}
    {s.layer===2&&<button className="layerNote" onClick={()=>material(4)}>
      <strong>{tr('物料追溯|Trace material')}<IconChevronRight/></strong>
      <span>{tr('点击载货车辆查看工单|Pick a loaded AGV')}</span>
    </button>}
  </div>
}
export function CampusHud(ctx){
  const {s,tr,set,reset}=ctx
  const tour=s.campusTour,step=tour?campusTourSteps[tour.index]:null
  return <>
    {!s.rail&&<MapLayers {...ctx}/>}
    {!s.rail&&step&&<div className="campusTourNote" role="status" aria-live="polite">
      <span className="tourCount">{tour.index+1} / {campusTourSteps.length}</span>
      <b>{tr(step.title)}</b>
      <p>{tr(step.line)}</p>
      <button onClick={()=>enterZone(step.zone,ctx)}>{tr('进入该区域|Open area')}<IconArrowUpRight/></button>
    </div>}
    {!s.rail&&(s.confirmation||s.previousOption)&&<div className="trialBanner">
      {s.confirmation&&<button className="undoPreview" onClick={()=>set({p:s.confirmation.p,option:s.confirmation.o,confirmation:null})}><IconRotateClockwise/>{tr('撤销签收模拟|Undo receipt trial')}</button>}
      {s.previousOption&&<button className="undoPreview" onClick={()=>set({option:s.previousOption,previousOption:null})}><IconRotateClockwise/>{tr('撤销模拟|Undo trial')}</button>}
    </div>}
    {!s.rail&&<div className={'campusStrip'+(tour?' touring':'')}>
      <CampusRoute {...ctx}/>
      <div className="gestureCue" aria-hidden="true">
        <span><IconHandMove/>{tr('拖动旋转|Drag to orbit')}</span>
        <span><IconMouse/>{tr('滚轮缩放|Scroll to zoom')}</span>
        <span><IconPointer/>{tr('点击标记进入|Select a marker')}</span>
        <span>{tr('拖动旋转 · 双指缩放 · 轻触标记进入|Drag · Pinch to zoom · Tap a marker')}</span>
      </div>
      <ViewDock s={s} tr={tr} set={set} reset={reset}/>
    </div>}
  </>
}
