import {stations} from './automationFlow'
import {travellerStock} from './supplyLedger'
import {OrderTrace} from './ProductionTrace'
import React,{useEffect,useState,useRef,useMemo,useLayoutEffect} from 'react'
import {IconArrowRight,IconRoute,IconChevronLeft,IconCheck,IconPlayerPlayFilled,IconPlayerPauseFilled,IconSparkles,IconArrowUpRight,IconAlertTriangle,IconRotateClockwise} from '@tabler/icons-react'
import {TwinMark} from '../TwinMark'
import {projectOf,studyProject,jobList} from './engineeringProjects'
import {revisionTag,techText} from './designPolicy'
import {models} from './engineeringBatch'
import {programInfo,programs,departmentsPM,recordOf,schedule} from './projectPlan'
import {canCheck} from './projectBridge'
import {currentStep,complete,activeOrders,canReviewProcess} from './factoryOrders'
import {scheduleLoad,strategyLabels,lanes,attachLoad} from './sharedLoad'
import {evaluateWeek} from './horizon'
import {program as weldProgram} from './weldStudy'
import {stages} from './simulation'
import './factoryLink.css'

const reasons={
  FIRST:'首件检验不通过|First article failed',IPQC:'中间尺寸超差|Intermediate size out of tolerance',
  ROUGH:'毛坯余量不足|Insufficient stock',SEMI:'半精加工偏差|Semi-finishing deviation',OUT:'外协精加工不合格|Subcontract finish failed',
  CUT:'切入位置或余量需复核|Review lead-in and allowance',
  PREP:'坡口与工艺卡不符|Incorrect bevel',
  WELD:'焊枪与压块干涉|Torch interferes with clamp',
  MILL:'孔径偏差超限|Bore out of tolerance',
  PAINT:'漆膜检验不合格|Coating out of tolerance',
  FIT:'装配孔位不匹配|Mounting hole mismatch',
  GATE:'到货规格与设计不一致|Incorrect supplied part',
  QC:'尺寸检验未通过|Inspection failed'
}
const remedy={
  FIRST:'复核首件与工艺要求|Review first article',IPQC:'复核中间尺寸与公差|Check intermediate dimensions',
  ROUGH:'复核毛坯余量|Check stock',SEMI:'复核半精余量|Check semi-finish stock',OUT:'确认外协返修|Review subcontract rework',
  CUT:'复核刀路后原位复验|Verify path and recheck',PREP:'复核坡口并返修|Verify and rework bevel',
  WELD:'采用抬升避让并复验|Recheck with torch lift',MILL:'复核加工基准与补偿|Verify datum and compensation',
  PAINT:'重新处理表面并补涂|Treat surface and recoat',FIT:'复核基准与配合尺寸|Check mating datums',
  GATE:'退换并核对供货规格|Replace and recheck supply',QC:'核对公差并返修|Check tolerance and rework'
}
const brief=(o,tr)=>tr(o.hold?'暂停待复核|On hold':o.recheck?'等待复验|Awaiting recheck':complete(o)?'已装机|Installed':!o.dispatched?'待派工|Ready to dispatch':currentStep(o).label)
const label=(o,tr)=>tr(o.origin==='pilot'?'试制|Pilot':o.origin==='sample'?'混线示例|Mixed sample':o.origin==='sheet'?'整板下料|Sheet order':'工程放行|Release')
export function FlowEntry({ctx,mode='route',station=null}){
  const {tr,s,engineering:e,followOrder}=ctx
  if(s.lab||s.pmDesk||s.track||!e)return null
  const orders=activeOrders(e).filter(o=>!complete(o)&&(station==null||currentStep(o)?.stage===station))
  if(station!=null)return orders.length?<button className="glass" onClick={()=>followOrder(orders[0].id,'route',true)}><IconRoute/>{tr('关联工单|Work orders')} · {orders.length}</button>:null
  return <button className="coordEntry flowEntry" onClick={()=>followOrder(null,mode)}>
    <IconRoute/><span><b>{tr('多订单合并排产与追踪|Mixed orders & tracking')}</b>
    <small>{orders.length?orders.length+tr(' 张待办 · 异常 | open · Held ')+orders.filter(o=>o.hold||o.recheck).length:tr('三款整机 · 共享工位与交期比选|Three models · Shared capacity')}</small></span><IconArrowRight/></button>
}
export function ExceptionTasks({ctx,k}){
  const {tr,engineering:e,orderAct,followOrder}=ctx
  return activeOrders(e).filter(o=>!o.hold?.recut&&o.hold?.owner===k&&!(o.origin==='pilot'&&recordOf(e,o.i).phase==='failed')).map(o=>
    <div className="pmTask" key={o.id}><b>{tr('工厂反馈|Shop issue')} · {o.doc}</b>
      <small>{o.id}　{tr(o.hold.equipment?stations[o.hold.code][3]:reasons[o.hold.code]||'配送或齐套异常|Kit or transport issue')}</small>
      <small>{tr(models[o.i])} · {tr(currentStep(o).label)}　R{o.version}</small>
      <small>{tr('模拟整改后回原工位复验|Simulate correction and recheck at the original station')}</small>
      {k===0&&o.file?.job!=null&&o.origin!=='pilot'&&o.part&&jobList(o.i,e)[o.file.job]&&<button onClick={()=>{
        const task=studyProject(projectOf(e,o.i,o.file.job),ctx.s.p)
        ctx.openProduct(o.i,false,task,o.id)
      }}>{tr('定位零件并评估改版|Inspect part for revision')}<IconArrowRight/></button>}
      {k===1&&activeOrders(e).some(a=>a.file?.holdRef===o.id)?
        <button onClick={()=>followOrder(activeOrders(e).find(a=>a.file?.holdRef===o.id).id)}>{tr('转至新版工单办理隔离|Isolate prior work on successor')}</button>:
      <button onClick={()=>{orderAct(o.id,'resolve',{owner:k});followOrder(o.id,'route',true)}}>{tr(o.hold.process?'按原工艺复核并回厂复验|Review current process and recheck':remedy[o.hold.code]||'补齐后复验|Recheck kit')}<IconArrowRight/></button>}
    </div>)
}
export function ProjectFollow({ctx}){
  const {s,engineering:e,tr,openPM,visitTeam}=ctx
  const i=s.lab?.linked
  if(i==null||s.pmDesk||s.lab.tool||s.lab.section>=0||s.region)return null
  const r=recordOf(e,i),p=schedule(i,r),ready=p.missing.filter(k=>canCheck(r,i,k))
  return <div className="flowRibbon"><strong>{programs[i].id} / R{r.revision}</strong>
    <span>{tr('工程验证|Checks')} {r.evidence.length}/{p.required.length}</span>
    {ready.map(k=><button key={k} onClick={()=>visitTeam(i,k)}>{tr(departmentsPM[k])}<IconArrowUpRight/></button>)}
    <button onClick={()=>openPM(i,'review')}>{tr('回到项目|Back to project')}<IconArrowRight/></button>
    <button aria-label={tr('结束追踪|Stop tracking')} onClick={()=>ctx.set(d=>({lab:{...d.lab,linked:null},businessOverview:true}))}>×</button>
  </div>
}
function simulate(factory,s,mode){
  const load=scheduleLoad(factory,mode)
  const week=evaluateWeek(attachLoad({...s.applied,tickets:s.stock.pending.filter(t=>t.unit)},load),s.appliedOption)
  return {...load,output:week.output,received:week.promise.received,total:week.total}
}
function Planning({ctx,o,change}){
  const {engineering:e,s,orderAct,tr}=ctx
  const values=useMemo(()=>[0,1,2].map(m=>simulate(e.factory,s,m)),[e.factory,s.applied,s.appliedOption,s.stock])
  const active=values[e.factory?.policy||0],{orders,usage,caps}=active
  const best=values.slice().sort((a,b)=>a.late-b.late||a.delay-b.delay||b.received-a.received||b.output-a.output||a.cost-b.cost||a.wait-b.wait)[0]
  const {before,after}=e.factory?.lastPlan||{}
  const count=orders.length-active.blocked
  const completed=activeOrders(e).filter(complete).length
  const result=active.results[o?.id]
  return <>
    {o&&<button className="flAction quiet" onClick={()=>change({mode:'route'})}>{tr('追踪所选工单|Track selected order')} · {o.id}<IconArrowRight/></button>}
    {count>0?<><h3><IconSparkles/>{tr('AI 排产建议 · 本地规则推演|AI scheduling · Local rules')}</h3>
      <p>{tr('优先减少延期工单与天数，再比较七日签收、完工和加班费用。|Compare delays, receipts, output and overtime.')}</p>
      {values.map(v=><button key={v.mode} className={'flItem '+(active===v?'picked':'')} disabled={active===v}
        onClick={()=>orderAct(o?.id,'policy',{mode:v.mode,receipts:[active.received,v.received]})}>
        <b>{tr(strategyLabels[v.mode])} {v===best&&<em>{tr('推荐|Best')}</em>}</b>
        <small>{tr('延期 |Late ')}{v.late}/{count} · {v.delay} {tr('天|days')}　{tr('加班费 |Overtime ')}¥{v.cost}</small>
        <small>{tr('钻机签收 |Received ')}{v.received}/{v.total}　{tr(active===v?'已应用|Applied':'点击采用|Apply ↗')}</small>
      </button>)}
    </>:<div className="flBox">{active.blocked?tr('等待异常处理和复验|Waiting for corrective action'):completed?
      <><IconCheck/> {tr('关联工单已全部装机|All linked orders installed')} · {completed}</>:tr('暂无待排工单|No orders to schedule')}</div>}
    {after&&<div className="flBox">
      <b>{tr('最近一次排产 · 采用时预测|Last scheduling decision')}</b>
      <p>{tr(strategyLabels[before.mode])} → {tr(strategyLabels[after.mode])}</p>
      {tr('延期工单 |Late ')}{before.late} → {after.late}　{tr('总延误 |Delay ')}{before.delay} → {after.delay} {tr('天|days')}<br/>
      {before.received!=null&&<>{tr('七日签收 |Receipts ')}{before.received} → {after.received}　</>}
      {tr('加班费 |Overtime ')}¥{before.cost} → ¥{after.cost}
    </div>}
    <h3>{tr('当前交付预测|Current delivery forecast')}</h3>
    <p>{tr('旋挖钻机 · 七日计划 |Rigs · 7 days ')}{active.total}　{tr('完工 |Built ')}{active.output}　{tr('签收 |Received ')}{active.received}</p>
    {active.weld&&<div className="flBox">SF-W02 · R{active.weld.revision}　600 → {active.weld.seconds} s</div>}
    {active.blocked>0&&<p className="warn">{active.blocked}{tr(' 张工单暂停，复验合格后重新排产| orders on hold until recheck')}</p>}
    {count>0&&<>
    <h3>{tr('未来七日 · 共享工位占用|Seven-day station load')}</h3>
    <div className="flHeat"><div><b>min</b>{usage.map((_,d)=><span key={d}>D{d+1}</span>)}</div>
      {lanes.map((name,k)=><div key={k}><b>{tr(name)}</b>{usage.map((row,d)=><span key={d} style={{background:row[k]>=caps[k]?'#875933':'rgba(53,195,172,'+(.065+.47*row[k]/caps[k])+')'}}>{row[k]||'·'}</span>)}</div>)}
    </div>
    <p>{tr('橙色表示当日可用时间已用完。点击左侧工单查看排队情况。|Amber marks full slots. Select an order to inspect wait time.')}</p>
    {result&&!result.paused&&<div className="flBox">{o.id} · {tr('预计完工|Finish')} D{result.finish}<br/>{tr('资源等待 |Capacity wait ')}{result.wait} min　{result.bottleneck!=null&&tr(lanes[result.bottleneck])}</div>}
    </>}
    <button className="flAction" onClick={()=>ctx.receipts()}>{tr('核验钻机七日交付|Check weekly delivery')}<IconArrowRight/></button>

  </>
}
function Detail({ctx,o,step,idx,change}){
  const {s,tr,engineering:e,orderAct,visitIssue}=ctx
  const now=currentStep(o),actual=idx===o.cursor,pilot=o.origin==='pilot',sheet=o.origin==='sheet'&&now?.code==='CUT'
  const result=s.joint?.results[o.id],task=result?.tasks.find(v=>v.code===step.code)
  const advance=(action,piece)=>{orderAct(o.id,action,{cursor:o.cursor,piece});change({index:null,stage:null})}
  const goNow=()=>change({index:null,stage:null,cell:true})
  const prior=e.factory?.orders?.[o.file?.holdRef||o.file?.issueId]
  const stock=o.dispatched?null:travellerStock(e,o)
  const pending=(prior?.hold?.owner===0||prior?.hold?.owner===1)&&!prior.cancelled&&o.origin==='release'&&!o.dispatched
  const reserved=e.cutting?.layout&&!e.cutting.started&&e.cutting.request.lines.some(l=>l.releaseId===o.id&&!l.repair)
  const weld=e.factory?.weld
  const report=o.layout||o.file.ncReport,done=o.pieces.filter(a=>a.cursor>idx).length
  const action=(title,fn,quiet=false,disabled=false)=><button className={'flAction'+(quiet?' quiet':'')} disabled={disabled} onClick={fn}>{tr(title)}<IconArrowRight/></button>
  return <>
    <h3>{tr(models[o.i])} · {tr(label(o,tr))}</h3>
    <div className="flDoc">{tr(o.name||o.doc)} <em>R{o.version}</em></div>
    <p>{o.doc}　{o.material} {o.thick>0?o.thick+' mm':''}　× {o.qty}</p>
    <OrderTrace ctx={ctx} o={o} stock={stock}/>
    {o.card&&<p>{tr('工艺卡|Process card')} R{o.version} · {o.card.seconds} s/{tr('件|piece')} · {o.card.minutes} min/{tr('批|batch')}</p>}
    {o.file?.tech&&o.part&&<p>{revisionTag(o.file)} · {techText(o.part,o.file.tech,tr)}</p>}
    {pending&&<div className="flBox">
      <p className="warn">{prior.id} · {tr('旧版在制品暂停，派工前需先隔离。|Held work must be isolated before dispatch.')}</p>
      {action('隔离旧件，保留新版工单|Isolate old WIP and retain successor',()=>orderAct(prior.id,'isolate',{replacement:o.id}))}
    </div>}
    {o.priorOrder&&<p>{tr('已隔离旧件，指定工位须复验|Old parts isolated · Reinspection required')} · {o.priorOrder}</p>}
    {o.origin==='sheet'&&<p>{o.packet}　{tr('套料批次|Sheet batch')} · {o.order} · {o.layout.stock.id}</p>}
    {o.project&&<p>{o.project}　/　{o.id}</p>}
    <div className="flBox">
      <b>{tr(step.label)}　{done}/{o.qty}</b>
      {step.instruction&&<p>{step.operation?'OP '+step.operation+' · ':''}{tr(step.instruction)}</p>}
      {step.resource&&<p>{tr(step.resource)}</p>}
      {step.offsets&&<p>{tr('压块偏移|Pad offsets')} · {step.offsets.join(' / ')} mm</p>}
      {step.control&&<p className="warn">{tr('停检点 · 检验确认前不得转序|Hold point · Inspect before transfer')}</p>}
      {actual&&o.recheck&&<p className="warn">{tr('整改已反馈 · 请在原工位复验|Correction received · Recheck here')}</p>}
      {actual&&o.hold&&<p>{tr('异常复核 |Review by ')}{tr(departmentsPM[o.hold.owner])}</p>}
      {actual&&o.recheck&&<p>{tr('整改部门 |Corrected by ')}{tr(departmentsPM[o.corrections?.at(-1)?.owner??o.verifyOwner??step.owner])}</p>}
      {task&&<p>D{task.day} · {task.minutes} min　{tr('等待 |Wait ')}{task.delay} min</p>}
      {step.code==='CUT'&&report&&<p>{o.packet||'NC'} · {Math.ceil(report.seconds)} s　{Number(report.yield).toFixed(1)}%</p>}
      {step.code==='WELD'&&<p>{tr('焊接耗时 |Cycle ')}{o.robotReports?.filter(a=>a.code==='WELD').at(-1)?.seconds??(o.doc==='SF-SG'&&weld&&!o.card?weld.seconds:step.seconds||o.cell||Math.round(step.minutes*60/o.qty))} s</p>}
      {result&&!result.paused&&<p className={result.late?'warn':''}>{tr('交期|Due')} D{o.due}　{tr('预计装机|Finish')} D{result.finish}</p>}
    </div>
    {o.quarantine?null:o.hold?.recut?<><p className="warn">{tr('有报废件，补切完成前暂停齐套。|Rejected blank. Kit held until replacement.')}</p>
      {action('前往制造办公室处理补切|Re-cut at plant office',()=>ctx.visitCut(false))}</>:reserved?
      action('已纳入套料任务包 · 前往制造办公室|Reserved for cutting · Plant office',()=>ctx.visitCut(false)):
      o.hold?<><p className="warn">{tr(o.hold.equipment?stations[o.hold.code][3]:reasons[o.hold.code]||'配送或齐套异常|Kit or transport issue')}</p>
      {pilot&&recordOf(e,o.i).phase==='failed'?action('返回项目整改|Return to project',()=>ctx.toPM(o.i,true)):action('前往责任部门处理|Resolve at owner',()=>visitIssue(o))}
    </>:complete(o)?<div className="flBox"><IconCheck/>{tr('全部装机 · 已回传|Installed · Reported')}</div>:!o.dispatched?
      action('确认派工|Dispatch',()=>advance('dispatch'),false,pending||!!stock?.short||!!o.layout&&!o.layout.valid):
      !actual?action('返回当前工序|Current step',goNow):sheet?
      action('进入整板下料报工|Report at cutter',()=>ctx.runCut(e.cutting,o.pieces.find(a=>a.cursor===1)?.sheet)):
      pilot&&now.code==='FIT'&&!o.recheck?action('进入样机试装与验收|Inspect pilot',()=>ctx.openPM(o.i,'pilot',true)):
      <>
        {s.track.cell?action(o.recheck?'复验合格并转序|Accept recheck':now.control?'确认检验合格并转序|Accept inspection':now.code==='FIT'?'装机并回传|Install & report':'报工并转序|Report & transfer',()=>advance('advance')):action('进入当前工位|Open station',goNow)}
        {!o.recheck&&!now.control&&o.cursor<o.route.length-2&&action('模拟报工至装配前|Advance to assembly',()=>advance('fast'),true)}
      </>}
    {actual&&o.dispatched&&!o.hold&&!o.recheck&&!o.quarantine&&!sheet&&<button className="flAction quiet warn" onClick={()=>advance('hold')}><IconAlertTriangle/>{tr('反馈异常并暂停|Report issue & hold')}</button>}
    {actual&&!o.quarantine&&o.dispatched&&!o.hold&&!o.recheck&&['pilot','release'].includes(o.origin)&&o.file.source===0&&
      ['CUT','PREP','MILL','WELD','QC','PAINT'].includes(step.code)&&action('报废首个在制件并申请补切|Scrap one and request recut',()=>advance('recut',o.pieces.find(p=>p.cursor===o.cursor)?.n),true)}
    {actual&&!o.quarantine&&stations[step.code]&&step.code!=='WELD'&&o.dispatched&&!o.hold&&!o.recheck&&!sheet&&
      action('反馈设备联锁异常|Report interlock fault',()=>advance('equipmentHold'),true)}
    {o.robotReports?.map((r,i)=><p key={i}>{r.station} · R{r.version} · {tr('整改验证|Rehearsal')} {r.seconds} s</p>)}
    {pilot&&action('回看项目进度|Review project',()=>ctx.toPM(o.i,true),true)}
    {actual&&!o.quarantine&&canReviewProcess(o)&&action('暂停并申请工艺复核|Hold for process review',()=>advance('processHold'),true)}
    {step.code==='WELD'&&o.doc==='SF-SG'&&action('查看焊接改善与试运行|View welding trial',()=>ctx.visitWeld(false),true)}
    {o.origin==='sample'&&action('查看该机型研发项目|Open R&D project',()=>ctx.toPM(o.i,true),true)}
    <h3>{tr('零件履历|Piece history')}</h3>
    {o.pieces.map(a=><div className="flPiece" key={a.n}><span>{a.serial}<small>{a.repairs?.length>0&&a.repairs.at(-1).packet+' · '}{tr(a.scrap?'报废待补切|Awaiting re-cut':o.route[a.cursor]?.label||'已装机|Installed')}</small></span>
      {o.origin==='sheet'&&actual&&!o.hold&&!o.recheck&&a.cursor===idx&&['SORT','PREP','MILL','WELD','BUF'].includes(step.code)&&<button onClick={()=>advance('recut',a.n)}>{tr('缺件补切|Re-cut')}</button>}
      {o.qty>1&&o.dispatched&&!o.hold&&actual&&!sheet&&!step.control&&!o.recheck&&a.cursor===idx&&!['FIT','KIT'].includes(step.code)&&<button onClick={()=>advance('advance',a.n)}>{tr('单件报工|Report')}</button>}</div>)}
    {o.unit&&<button className="flAction quiet" onClick={()=>ctx.material(o.part.index,o.doc,0,o.unit)}>{tr('查看物料追溯|Trace material')}<IconArrowRight/></button>}
    {o.history.length>0&&<><h3>{tr('流转记录|Handoffs')}</h3>{o.history.map(h=><p key={h.n}>{String(h.n).padStart(2,'0')}　{tr(h.message)}</p>)}</>}
  </>
}
function Cell({ctx,o,step}){
  const {s,tr}=ctx,host=useRef(),tag=useRef(),studio=useRef(),[ready,status]=useState(0),[u,pos]=useState(0),[play,run]=useState(!s.reducedMotion)
  useLayoutEffect(()=>{
    let dead=false
    const whole=step.stage===5,robot=step.code==='WELD'&&o.doc==='SF-SG'
    const report=o.robotReports?.filter(r=>r.code===step.code).at(-1)||(step.code==='WELD'&&o.file.robotReport)
    const scene=report||robot?import('./weldStudio'):whole?import('./projectStudio'):import('./linkedCell')
    scene.then(m=>{
      if(dead||!host.current)return
      if(robot||report){
        const packet=(o.card?o.stationPacket:ctx.engineering.factory?.weld)?.packet
        const plan=report?weldProgram(report.cfg):weldProgram(packet,!!packet)
        const task=report?{r:studyProject(o.file,s.p),id:report.station,offsets:report.cfg.offsets,code:step.code,handling:!!report.cfg.handling}:null
        const rig=m.mountStudio(host.current,true,()=>{},task)
        studio.current={update:({progress})=>rig.update({plan,t:plan.total*progress,selected:0,paths:false}),
          reset:()=>rig.focus(0,s.reducedMotion),dispose:()=>rig.dispose()}
      }else if(whole){
        const info=programInfo(o.i,ctx.engineering,s.p)
        const thick=o.doc===info.doc&&o.thick?o.thick:info.base
        studio.current=m.mountProject(host.current,tag.current,{...info,thick},true,ctx.pmSnapshot,()=>{},s.reducedMotion)
      }else studio.current=m.mountLinkedCell(host.current,o,step)
      status(1)
    }).catch(err=>{if(!dead){console.error(err);status(-1)}})
    return ()=>{dead=true;studio.current?.dispose();studio.current=null}
  },[])
  useEffect(()=>{
    if(!play||ready!==1||o.hold||s.region||u>=1)return
    const timer=setInterval(()=>{if(!document.hidden)pos(v=>Math.min(1,v+.008))},50)
    return ()=>clearInterval(timer)
  },[play,ready,o.hold,s.region,u>=1])
  useEffect(()=>{
    if(u>=1)run(false)
    studio.current?.update({progress:step.code==='GATE' ? .15+u*.22:step.code==='KIT' ? .55*u:u,row:6,mode:step.code==='GATE'?'focus':'whole',risk:!!o.hold})
  },[u,ready,o.hold])
  return <div className="flCell">
    <div className="flCanvas" ref={host}/><span ref={tag} hidden/>
    {ready!==1&&<div className="flState">{tr(ready?'三维暂不可用，可继续追踪|3D unavailable':'正在加载|Loading')}</div>}
    <div className="flBar"><button aria-label={tr('播放或暂停|Play or pause')} onClick={()=>{if(u===1)pos(0);run(u===1||!play)}}>{play&&u<1?<IconPlayerPauseFilled/>:<IconPlayerPlayFilled/>}</button>
      <input type="range" min="0" max="1000" value={Math.round(u*1000)} onChange={v=>{run(false);pos(+v.target.value/1000)}}/>
      <small>{tr('工序预演|Preview')} {Math.round(u*100)}%</small>
      <button onClick={()=>studio.current?.reset()}><IconRotateClockwise/></button>
    </div>
  </div>
}
export function FlowCenter({ctx,pins}){
  const {tr,s,set,engineering:e,orderAct}=ctx,t=s.track
  const orders=activeOrders(e),o=orders.find(v=>v.id===t.id)||orders[0],plan=t.mode==='plan'
  const idx=o?Math.min(o.route.length-1,t.index??o.cursor):0,step=o?.route[idx],cell=!!o&&t.cell
  const change=d=>set({track:{...t,...d}})
  const choose=index=>change({stage:o.route[index].stage,index,mode:'route'})
  const seed=()=>{orderAct('','seed');change({id:'EM-S01',mode:'plan',cell:false,stage:null,index:null})}
  return <div className="fl" inert={!!s.region}>
    <div className="flTop"><TwinMark/><b>{tr('制造办公室|Plant office')}</b><span>/</span>{tr('多订单合并排产与追踪|Mixed orders & tracking')}
      <div/><small>{tr('本地模拟|Local simulation')}</small><button onClick={()=>{const desk=t.fromDesk??-1;ctx.go(2,2);if(desk>=0)ctx.openDesk(desk)}}><IconChevronLeft/>{tr('返回制造办公室|Back to office')}</button>
      <button onClick={()=>ctx.go(0)}>{tr('厂区总览|Plant')}</button></div>
    {!cell&&<div className="anchors campusTargets flAnchors">
      {stages.map((name,n)=>{
        const index=o?.route.findIndex((a,j)=>a.stage===n&&j>=(o.cursor===o.route.length?0:o.cursor))
        const current=step?.stage===n
        return <button key={n} ref={el=>pins.current[n]=el} data-zone={n} className={'anchor stageBeacon '+(current?'targeted':'')} onClick={()=>current?change({cell:true,mode:'route'}):index>=0?choose(index):null} disabled={!current&&!(index>=0)}>
          <i/><b className="sight"/><span className="anchorTag"><strong>{tr(current?step.label:name)}</strong></span>
        </button>})}
    </div>}
    <div className="flSide flList"><h3>{tr('关联工单|Linked orders')} · {orders.length}</h3>
      {orders.map(a=>{
        const r=s.joint?.results[a.id]
        return <button key={a.id} className={'flItem '+(a===o?'picked':'')} onClick={()=>change({id:a.id,index:null,stage:null})}>
          <small>{tr(label(a,tr))}　{a.id}</small><b>{tr(models[a.i])}</b>
          <small>{tr(a.name||a.doc)} × {a.qty}</small>
          <small className={a.hold||r?.late?'warn':''}>{brief(a,tr)}　{r?.finish?'D'+r.finish+' / D'+a.due:''}</small>
        </button>})}
      {!orders.some(a=>a.origin==='sample')&&<button className="flAction quiet" onClick={seed}>{tr('载入三产品混线示例|Load three example orders')}</button>}
      <p>{tr('D1 为本轮首个工作日。工单显示预计装机日 / 要求日。试制及示例占用产能，单独核算交付。|D1 starts this plan. Finish / due. Pilot and sample orders consume capacity separately.')}</p>
    </div>
    <div className="flMain">
      {cell&&<Cell key={o.id+step.code+(e.factory?.weld?.revision||0)+"/"+(o.robotReports?.length||0)} ctx={ctx} o={o} step={step}/>}
      {o?<button className="flCaption" onClick={()=>change({cell:!cell,mode:'route'})}>{o.doc}　{tr(step.label)} · {tr(cell?'查看厂区|Plant':'查看工位|Station')}<IconArrowUpRight/></button>:
      <div className="flState"><strong>{tr('等待制造任务|Awaiting work')}</strong><p>{tr('接收项目试制单、工程放行单或派发套料批次，也可载入三款产品体验多订单合并排产。|Receive a pilot, released drawing or cutting batch, or try the mixed model example.')}</p><button onClick={seed}>{tr('体验多订单排产|Try mixed scheduling')}</button></div>}
    </div>
    <div className="flSide flInfo" key={t.mode+'-'+o?.id+'-'+o?.cursor}>
      <div className="flTabs">{['工单追踪|Track order','多订单排产|Scheduling'].map((v,k)=><button key={k} className={plan===!!k?'picked':''} onClick={()=>change({mode:k?'plan':'route'})}>{tr(v)}</button>)}</div>
      {plan?<Planning ctx={ctx} o={o} change={change}/>:o?<Detail ctx={ctx} o={o} step={step} idx={idx} change={change}/>:<p>{tr('暂无关联工单|No linked orders')}</p>}
    </div>
    <div className="flFoot">{o?o.route.map((v,j)=><button className={(j===idx?'picked ':'')+(j<o.cursor?'passed':'')} key={v.code} onClick={()=>choose(j)}>
      <small>{j<o.cursor?'✓':j===o.cursor?tr('当前|NOW'):String(j+1).padStart(2,'0')}</small>{tr(v.label)}</button>):tr('按工单显示实际路线|Routes follow each order')}</div>
  </div>
}
