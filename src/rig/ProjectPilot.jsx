import {ReleaseGate} from './ProductionTrace'
import {serialFor,relatedWork} from './productionLink'
import {kitFor} from './supplyLedger'
import {WorkbenchBack,HudTitle,HudOpen} from './Hud'
import React,{useEffect,useState,useRef,useMemo,useLayoutEffect} from 'react'
import {IconArrowRight,IconChevronLeft,IconCalendarTime,IconCheck,IconSparkles,IconMaximize,IconRotateClockwise,IconFocus2,IconArrowsDiagonal,IconArrowsDiagonalMinimize2,IconChevronRight,IconAlertTriangle,IconPlayerPlayFilled,IconPlayerPauseFilled} from '@tabler/icons-react'
import {TwinMark} from '../TwinMark'
import {programInfo,recordOf,schedule,comparePM,budgets,projectTab,life,stagesPM,strategyNames,batchOf} from './projectPlan'
import {Inspection,TraceRoute,Milestone} from './ProjectEvidence'
import {readyToReport,permitClose,inspectPilot} from './projectControl'
import {supplyMeasure} from './supplyMeasure'
import {ProgramCards} from './ProjectHub'
import './automationBench.css'
import './projectPilot.css'

const tabs={impact:'变更影响|Impact',ai:'AI 协调|AI plans',review:'联合评审|Review',pilot:'试制跟踪|Pilot'}
const cost=n=>'¥'+n.toLocaleString('en-US')
const percent=x=>x*100+'%'
const delay=(p,tr)=>p.late>0?tr('延期 |Late ')+p.late+tr(' 天| d'):p.late===0?tr('按期|On time'):tr('提前 |Early ')+(-p.late)+tr(' 天| d')
const facts=[
  ['核对焊接定位基准|Verify frame datums','复核夹具和装配间隙|Check clearance','复核下料文件|Verify cutting file','复核焊接耗时|Check cycle','确认工位可用时间|Check availability'],
  ['比对马达接口|Check motor interface','核定安装基准|Check mounting datums',null,null,'确认供货批次和备料进度|Verify delivery'],
  ['更新板厚与物料清单|Update thickness and BOM','检查夹具间隙与坡口|Check clamp clearance and bevel','按新板厚重新排样|Renest by thickness','复核焊枪避让与耗时|Check clearance and cycle','隔离旧版件，核对新料|Verify stock by revision']
]
const plans=['保留原有验证顺序，不追加资源。|Keep sequence and staffing.',
  '工装复核后，按同一版图纸同时检查下料程序和焊接轨迹。|Check NC and welding in parallel using a common revision.',
  '增派工装工程师，复核缩短 1 天。下料与焊接并行验证，需两组人员同期到位。|Extra fixture support saves one day. Reserve teams for parallel NC and welding checks.']
const miniPlans=[plans[0],'同步安排到货和试装方案，需提前锁定供货规格。|Confirm supply early to prepare fit checks in parallel.','增加试装方案人手，同时预约到货。|Add fit support and reserve delivery.']

function Gantt({tr,r,p,active,pick,wide,expand,act,drag}){
  const days=Math.max(18,p.finish+1,p.due+2,(r.baseline?.finish||0)+1),draft=r.phase==='draft'
  const begin=(e,row)=>{
    if(!draft||e.button!==0)return
    const el=e.currentTarget
    el.setPointerCapture(e.pointerId)
    drag.current={x:e.clientX,step:el.parentElement.clientWidth/days,base:r.lags[row.id]||0,id:row.id}
  }
  const move=e=>{
    const d=drag.current
    if(!d||!e.currentTarget.hasPointerCapture(e.pointerId))return
    const days=Math.max(0,Math.min(6,d.base+Math.round((e.clientX-d.x)/d.step)))
    if(days!==(r.lags[d.id]||0))act('lag',{id:d.id,days})
  }
  const change=(id,days)=>act('lag',{id,days})
  const pos=x=>percent(x/days)
  return <section className="pmChart" data-edit={draft} style={{'--due':pos(p.due),'--day':pos(1),'--rows':p.rows.length}}>
    <div className="pmBar">
      <b><IconCalendarTime/>{tr('多部门甘特图|Department schedule')}</b>
      <span className="pmLegend"><i/>{tr('关键路径|Critical')}　<i/>{tr('非关键任务|Other tasks')}</span>
      <small>{tr(draft?'拖动任务条调整等待天数，后续任务随之顺延|Drag to change waits and shift dependent tasks':'已锁定项目计划|Schedule locked')}</small>
      <strong>{tr('目标|Due')} D+{p.due}</strong>
      {draft&&<button onClick={()=>act('reset')}><IconRotateClockwise/>{tr('重置排期|Reset plan')}</button>}
      <button aria-expanded={wide} onClick={()=>expand(!wide)}>{wide?<IconArrowsDiagonalMinimize2/>:<IconArrowsDiagonal/>}{tr(wide?'收起|Restore':'展开|Expand')}</button>
    </div>
    <div className="pmGrid">
      <div className="pmLine pmDays"><span>{tr('部门|Department')}</span><span>{tr('任务|Task')}</span>
        <div>{Array.from({length:days},(_,i)=><small key={i} style={{width:pos(1)}}>{days<26||i%2===0?i+1:''}</small>)}</div><span>{tr('完成日|Finish')}</span></div>
      <svg className="pmDeps" viewBox={'0 0 1000 '+p.rows.length*100} preserveAspectRatio="none" aria-hidden="true">
        {p.rows.map((row,j)=>row.deps.map(id=>{
          if(!wide&&row.id!==active.id&&id!==active.id)return null
          const a=p.rows.findIndex(t=>t.id===id),x=p.rows[a].end/days*1000,y=a*100+50
          const end=row.start/days*1000,b=j*100+50
          return <path key={row.id+'-'+id} vectorEffect="non-scaling-stroke" data-hot={id===active.id||row.id===active.id}
            d={'M '+(x-7)+' '+y+' H '+x+' V '+((y+b)/2)+' H '+end+' V '+b+' H '+(end+6)}/>
        }))}
      </svg>
      {p.rows.map(row=><div key={row.id} className="pmLine" data-active={row.id===active.id} data-related={active.deps.includes(row.id)}>
        <button onClick={()=>pick(row.id)}>{tr(row.dept)}</button>
        <button onClick={()=>pick(row.id)}>{tr(row.label)}</button>
        <div className="pmTrack">
          {r.baseline&&r.baseline.rows.filter(b=>b.id===row.id&&(b.start!==row.start||b.end!==row.end)).map(b=>
            <i className="pmBaseline" key={b.id} title={tr('分派时计划|Assigned baseline')} style={{left:pos(b.start),width:pos(b.duration)}}/>)}
          <button className="pmBand" data-critical={row.critical} style={{left:pos(row.start),width:pos(row.duration)}} aria-pressed={row.id===active.id}
            title={tr(row.output)} aria-label={tr(row.dept)+' · '+tr(row.label)+' D'+(row.start+1)+'–'+row.end}
            onPointerDown={e=>begin(e,row)} onPointerMove={move} onLostPointerCapture={()=>drag.current=null}
            onKeyDown={e=>{if(draft&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();pick(row.id);change(row.id,(r.lags[row.id]||0)+(e.key==='ArrowLeft'?-1:1))}}}
            onClick={()=>pick(row.id)}>{(r.evidence.includes(row.id)||row.id===5&&!!r.approved||row.id===6&&r.inspection?.pass||row.id===7&&r.phase==='closed')?<IconCheck/>:row.duration+tr(' 天| d')}</button>
        </div><code data-late={row.end>p.due}>D+{row.end}</code>
      </div>)}
    </div>
  </section>
}

function Analysis({ctx,tr,info,r,p,act,active,pick,compare}){
  const m=info.model===1?supplyMeasure(info.file,ctx.engineering):null
  return <>
    <div className="pmKicker">{tr(info.subject)} <code>R{r.revision}</code></div>
    <div className="pmChange"><span>{tr('现行|Current')}<b>{info.from}</b></span><IconArrowRight/><span>{tr('拟变更|Proposed')}<b>{info.to}</b></span>
      {info.model===2&&<button onClick={compare}>{tr('对比板件|Compare')}</button>}</div>
    {info.model===2&&<div className="pmMass">
      <span>{info.file.base.material} · {info.file.base.dims.slice(0,2).join(' × ')} mm · {info.file.base.qty} {tr('件|pcs')}</span>
      <strong>{tr('单机估算|Est. per machine')} {info.massChange>=0?'+':''}{info.massChange} kg</strong></div>}
    <p>{tr(info.summary)}</p>
    {m&&<p>{tr(m.label)} · B {m.other} → A {m.design}</p>}
    {info.model===0&&<p>{tr('试制验收要核对同一版本的试焊耗时、焊枪避让和焊缝检验结果。|Confirm the cycle, clearance and weld quality on the same pilot.')}</p>}
    <h4>{tr('生效批次|First affected lot')} <code>{batchOf(info.model,r)}</code></h4>
    <div className="pmSeg">{['本批试制|Current lot','下批切换|Next lot','指定整机|By serial'].map((name,id)=><button key={id} disabled={r.phase!=='draft'} aria-pressed={r.batch===id} onClick={()=>act('batch',{id})}>{tr(name)}</button>)}</div>
    {r.batch===2&&<div className="pmAdjust">{tr('起始整机|First unit')}<button disabled={r.phase!=='draft'||r.firstSerial<=1} onClick={()=>act('serial',{n:r.firstSerial-1})}>−</button>{serialFor(info.model,r.firstSerial)}<button disabled={r.phase!=='draft'||r.firstSerial>=9999} onClick={()=>act('serial',{n:r.firstSerial+1})}>+</button></div>}
    <p>{tr('同图号待排与在制|Open orders for this drawing')} · {relatedWork(ctx.engineering,info.model).length}</p>
    <p>{tr(r.batch===2?'指定序列号之前保留原版，此后使用新版。|Earlier units keep current revision.':r.batch?'本批沿用原版。下批另等 2 天安排试制，目标日期不变。|Current WIP keeps the old revision. Next lot adds two days.':'隔离受影响的旧版件，评估返工或重制。试制件单独追踪。|Hold old parts for disposition. Trace the pilot separately.')}</p>
    <h4>{tr('受影响部门|Affected teams')} <code>{p.required.length}</code></h4>
    {p.rows.filter(row=>row.id<5).map(row=><button className="pmRow" key={row.id} aria-pressed={active.id===row.id} onClick={()=>pick(row.id)}>
      <b>{tr(row.dept)}</b><span>{tr(r.evidence.includes(row.id)&&r.results?.[row.id]||facts[info.model][row.id]||row.output)}</span><IconChevronRight/></button>)}
  </>
}

function Strategies({tr,info,r,p,act}){
  const choices=comparePM(info.model,r),best=choices[0],baseline=choices.find(a=>!a.strategy)
  const details=info.model===1?miniPlans:plans
  return <>
    <div className="pmKicker"><IconSparkles/> {tr('AI 协调建议|AI coordination')} <code>{tr('本地规则模拟|Rule simulation')}</code></div>
    <div className="pmAdjust">{tr('目标工作日|Target day')}<button disabled={r.phase!=='draft'||p.due<=6} onClick={()=>act('due',{day:p.due-1})}>−</button>D+{p.due}<button disabled={r.phase!=='draft'||p.due>=30} onClick={()=>act('due',{day:p.due+1})}>+</button></div>
    {r.phase==='draft'&&<button className="waPlain" onClick={()=>act('forecast')}>{tr('模拟当前工单占用的产能|Check current queue')} ↗</button>}
    {r.forecast&&!r.window&&<p>{tr('共享队列预估|Queue estimate')} · {r.forecast.others} {tr('张其他工单|other orders')} · {r.forecast.wait} min · +{r.forecast.days} d</p>}
    <h4>{tr('工装增援到位等待|Extra tooling staff lead time')}</h4>
    <div className="pmSeg">{[0,1,2].map(days=><button key={days} disabled={r.phase!=='draft'} aria-pressed={(r.supportWait||0)===days} onClick={()=>act('support',{days})}>{days?'+'+days+' d':tr('立即|Now')}</button>)}</div>
    <h4>{tr('追加预算上限|Extra budget limit')}</h4>
    <div className="pmSeg">{budgets.map(cap=><button disabled={r.phase!=='draft'} key={cap} aria-pressed={r.cap===cap} onClick={()=>act('budget',{cap})}>{cost(cap)}</button>)}</div>
    <div className="pmSuggestion">
      <b>{tr(strategyNames[best.strategy])} · {tr('可缩短|Saves')} {baseline.finish-best.finish} {tr('天|d')}</b>
      <p>{tr(details[best.strategy])}</p>
      <strong data-late={best.late>0}>{best.late>0?tr('最快仍将|Best still ')+delay(best,tr)+tr('，请复核等待时间或协商交期。|. Review holds or due date.'):tr('预计按期完成，需责任部门确认资源。|On time, subject to resource confirmation.')}</strong>
    </div>
    {r.strategy!==best.strategy&&r.phase==='draft'&&<button className="waPlain" onClick={()=>act('strategy',{id:best.strategy})}>{tr('预览推荐方案|Preview recommendation')} · D+{best.finish} ↗</button>}
    <h4>{tr('选择方案，联动预览排期|Select to preview schedule')}</h4>
    {choices.map((c,n)=><button className="pmChoice" key={c.strategy} disabled={r.phase!=='draft'||c.cost>r.cap} aria-pressed={c.strategy===r.strategy} onClick={()=>act('strategy',{id:c.strategy})}>
      <span><b>{tr(strategyNames[c.strategy])}</b>{!n&&<em>{tr('推荐|Best')}</em>}{r.strategy===c.strategy&&<IconCheck/>}</span>
      <span>{c.cost>r.cap&&tr('超预算 · |Over budget · ')}D+{c.finish}　<strong data-late={c.late>0}>{delay(c,tr)}</strong><code>+ {cost(c.cost)}</code></span></button>)}
    {r.strategy!==best.strategy&&<p>{tr('当前方案|Selected')} · {tr(details[r.strategy])}</p>}
    <p>{tr('预算内优先按期，再比较成本。含手动等待，增援到位时间仅影响增援方案。|Within budget, minimize delay then cost. Staffing wait only affects the support option.')}</p>
    <p>{tr('工程增量成本|Engineering cost')} {cost(p.cost)}　{tr('评审完成|Review ends')} D+{p.handoff}</p>
  </>
}

import {canCheck} from './projectBridge'
import {pilotId,orderBy,runThrough} from './factoryOrders'
function Review({ctx,tr,info,r,p,act,active,pick,kit}){
  return <>
    <div className="pmKicker">{tr('验证结果|Verification')} <code>{r.evidence.length} / {p.required.length}</code></div>
    {kit&&<p data-alert={!!kit.short||r.toolBusy}>{kit.label} · {tr('需用 / 可用|Need / stock')} {kit.qty} / {kit.available}　{tr(kit.short?'待调拨|Short':r.toolBusy?'待归还工装|Tool busy':r.evidence.includes(4)?'已预留|Reserved':'待核对|Pending')}</p>}
    {r.source===1&&<p data-alert={info.model===0}>{tr(info.model===0?'外协无法验证厂内焊接耗时，请恢复自制或重新立项。|A subcontract cannot verify internal welding. Restore in-house work.':'外协件到货后先验收，零件备齐后再试装。|Subcontract · receive, kit and fit.')}</p>}
    {r.cycleRisk&&r.source!==1&&<div className="pmSuggestion"><strong data-late="true">{tr('试焊可能超过 525 秒|Pilot may exceed 525 s')}</strong><p>{tr('可退回自动化工程部，或仅放行一台试制。未达标不能通过量产评审。|Return to automation or authorize one trial. A missed target prevents readiness.')}</p></div>}
    <p>{tr('工程验证通过、零件备齐后，可在联合评审中批准试制一台样机。|All engineering and kit checks are required for one pilot.')}</p>
    {p.rows.filter(a=>a.id<5).map(a=><div className="pmEvidence" key={a.id}>
      <button aria-pressed={active.id===a.id} onClick={()=>pick(a.id)}><span>{tr(a.dept)}<small>{tr(r.results?.[a.id]||a.output)}</small>
        {r.receipts?.[a.id]&&<small>{tr(r.receipts[a.id].simulated?'快速模拟|Simulated':'部门反馈|Department')} · R{r.receipts[a.id].revision}</small>}</span></button>
      {r.phase==='assigned'&&p.missing.includes(a.id)?canCheck(r,info.model,a.id)?<span className="flChecks">
        <button onClick={()=>ctx.visitTeam(info.model,a.id)}>{tr('办理|Open')}</button>
        <button onClick={()=>act('check',{id:a.id})}>{tr('模拟反馈|Simulate')}</button></span>:<small>{tr('等待上一步|Waiting')}</small>:
        r.phase==='review'?<button onClick={()=>act('return',{id:a.id})}>{tr('退回复核|Return')}</button>:
        r.evidence.includes(a.id)?<IconCheck/>:<small>{tr('待分派|Pending')}</small>}
    </div>)}
    {r.phase==='assigned'&&<button className="waPlain" onClick={()=>ctx.visitTeam(info.model,p.missing.find(k=>canCheck(r,info.model,k)))}>{tr('逐部门办理|Work through departments')} ↗</button>}
    {info.model===0&&r.phase==='assigned'&&p.missing.includes(3)&&<button className="waPlain" onClick={()=>act('check',{optimize:false})}>{tr('按原工位方案模拟全部验证|Simulate original cell plan')}</button>}
    {r.evidence.includes(0)&&['assigned','review','sent','received'].includes(r.phase)&&<button className="waPlain" onClick={()=>ctx.toPM(info.model,false,1)}>{tr(r.window?'重新协调试制时间|Review pilot slot':'制造办公室 · 评估试制时间|Office · Check pilot slot')} ↗</button>}
    {r.window&&<p>{tr(r.window.label)} · +{r.window.days} d · ¥{r.window.cost} · {tr('受影响工单|Affected')} {r.window.affected.length}</p>}
    <p>{tr('试制批次|Lot')} {batchOf(info.model,r)} / R{r.revision} · {tr(strategyNames[r.strategy])}</p>
    {['assigned','review'].includes(r.phase)&&<button className="waPlain" onClick={()=>act('replan')}>{tr('撤销验证并重排|Invalidate checks and replan')}</button>}
    <p>{tr('可进入部门办理或模拟反馈。试制版本单独管理，改版后重新验证受影响项。|Open a desk or simulate a check. Pilot revisions reopen affected checks.')}</p>
  </>
}

function Tracking({ctx,tr,r,info,p}){
  const has=['failed','reported','closed'].includes(r.phase)
  return <>
    <div className="pmKicker">{tr(life[r.phase])}<code>{batchOf(info.model,r)} / R{r.revision}</code></div>
    <p>{tr('样机 1 台|One pilot')} · {info.doc} · {info.from} → {info.to}</p>
    {r.phase==='closed'&&<ReleaseGate ctx={ctx} i={info.model}/>}
    {has?<Inspection tr={tr} r={r}/>:<p>{tr('试制获批后，制造办公室签收并派工，车间反馈首件记录。|The office receives and dispatches the pilot. The shop reports the first article.')}</p>}
    {r.window&&<p>{tr(r.window.label)} · {tr('受影响工单|Affected orders')} {r.window.affected.join(' / ')||'—'}</p>}
    <TraceRoute ctx={ctx} i={info.model}/>
    <h4>{tr('项目记录|Project history')}</h4>
    {r.history.map((h,j)=><p className="pmLog" key={j}>{tr(h)}</p>)}
    <p className="pmLog">{tr(info.subject)} · {tr('提出变更|Change requested')}</p>
  </>
}

const trialSteps=[
  ['工位准备|Prepare','滑轮架定位|Align frame','装配固定|Fasten','首件检测|Inspect'],
  ['核对规格|Verify','平台定位|Align platform','马达装配|Fit motor','首件检测|Inspect'],
  ['试制备料|Prepare','动臂定位|Align boom','加强板装配|Fit doublers','首件检测|Inspect']
]
export function ProjectPilot({ctx}){
  const {s,tr,set,engineering:e,pmAct,toPM}=ctx
  const {model:i,tab:initial,shop}=s.pmDesk
  const r=recordOf(e,i),phase=r.phase,order=orderBy(e,pilotId(i,r))
  const info=useMemo(()=>({...programInfo(i,e,s.p),...r.input}),[i,e,s.p])
  const p=useMemo(()=>schedule(i,r),[i,r]),draft=phase==='draft'
  const attention=phase==='failed'||r.blocked
  const [tab,changeTab]=useState(initial),[mode,setMode]=useState(attention&&!shop?'focus':'whole')
  const [row,selectRow]=useState(attention&&p.required.includes(r.owner)?r.owner:initial==='pilot'?6:0)
  const [wide,expand]=useState(false),[progress,seek]=useState(0),[playing,play]=useState(false),[failure,fail]=useState(false)
  const [fault,setFault]=useState(''),[reportDay,setReportDay]=useState(null)
  const trialRow=p.rows.find(a=>a.id===6),planDay=trialRow.end
  const inspection=useMemo(()=>shop&&progress===1&&readyToReport(order)?
    inspectPilot(runThrough(order,order.route.length-1),r,{failed:failure,fault},s.p):null,[shop,progress===1,order,r,failure,fault,s.p])
  const day=reportDay??planDay
  const [loading,load]=useState('load')
  const [folded,fold]=useState(false)
  const controls={tr,set:({fold:value})=>fold(value)}
  const host=useRef(null),tag=useRef(null),studio=useRef(null),scroll=useRef(null),drag=useRef(null),current=useRef(null)
  const active=p.rows.find(a=>a.id===row)||p.rows[0],lag=r.lags[row]||0
  const kit=useMemo(()=>['assigned','review','sent','received'].includes(phase)?kitFor(e,i,s.p):null,[phase,e,i,s.p])
  const pending=phase==='failed'||r.blocked||r.stale||phase==='assigned'&&(!!kit?.short||r.toolBusy)
  const risk=pending||!!r.cycleRisk||!!inspection&&!inspection.pass||(shop?progress===1&&(failure||!!fault):p.late>0)
  const act=(a,d)=>pmAct(i,a,d)
  const close=()=>set({pmDesk:null})
  function show(next){
    if(!shop&&next==='ai')ctx.learn?.('done',4)
    changeTab(next)
    if(scroll.current)scroll.current.scrollTop=0
  }
  function select(model){
    if(model===i)return
    const phase=recordOf(e,model).phase
    set(d=>({pmDesk:{...d.pmDesk,model},lab:{...d.lab,pmModel:model}}))
    show(projectTab(phase))
    const rec=recordOf(e,model),problem=phase==='failed'||rec.blocked
    setMode(problem?'focus':'whole')
    selectRow(problem&&schedule(model,rec).required.includes(rec.owner)?rec.owner:projectTab(phase)==='pilot'?6:0)
  }
  function pick(id){
    selectRow(id);setMode(id>=4?'whole':'focus')
    if(id>=6)show('pilot')
    else if(id===5)show('review')
    else if(tab==='pilot')show(r.phase==='draft'?'impact':'review')
  }
  function inspect(next){setMode(next);if(next==='focus')selectRow(0)}
  current.current={mode,progress,risk,row:active.id}
  useLayoutEffect(()=>{studio.current?.update(current.current)},[mode,progress,risk,active.id])
  useEffect(()=>{
    let disposed=false
    load('load')
    import('./projectStudio').then(({mountProject})=>{
      if(disposed||!host.current)return
      studio.current=mountProject(host.current,tag.current,info,shop,ctx.pmSnapshot,inspect,s.reducedMotion)
      studio.current.update(current.current);load('ok')
    }).catch(err=>{if(!disposed){load('error');console.error(err)}})
    return ()=>{disposed=true;studio.current?.dispose();studio.current=null}
  },[i,shop,info.thick])
  useEffect(()=>{
    const key=e=>{if(!s.region&&!e.repeat&&e.key==='Escape')s.info?set({info:false}):close()}
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  },[s.region,s.info])
  useEffect(()=>{
    if(!playing||loading!=='ok'||s.region)return
    const id=setInterval(()=>{if(!document.hidden)seek(t=>Math.min(1,t+.005))},40)
    return ()=>clearInterval(id)
  },[playing,loading,s.region])
  useEffect(()=>{if(progress>=1)play(false)},[progress])
  const primary=(label,click,disabled=false)=><button className="waPrimary" disabled={disabled} onClick={click}>{tr(label)}<IconArrowRight/></button>
  const reported=phase==='reported'||phase==='failed'
  const forward=()=>{
    if(shop)return reported?primary('回到项目管理部复核|Review with project team',()=>toPM(i,true)):
      primary('提交试制结果|Report pilot result',()=>act('report',{progress,failed:failure,fault,day,order:order.id}),progress<1||loading!=='ok'||!readyToReport(order)||day<=trialRow.start)
    if(draft&&tab!=='ai')return primary('查看 AI 协调建议|Compare AI plans',()=>show('ai'))
    if(draft)return primary('采用当前方案并分派验证|Apply and assign checks',()=>{
      const {from,to,base,thick,massChange}=info
      act('assign',{input:{from,to,base,thick,massChange}});show('review')
    })
    if(['assigned','review'].includes(phase)&&tab!=='review')return primary('查看联合评审|View review',()=>show('review'))
    if(r.stale)return primary('重新确认试制时间|Reconfirm pilot slot',()=>toPM(i,false,3))
    if(phase==='assigned'&&r.evidence.includes(0)&&(kit?.short||r.toolBusy)&&p.missing.every(k=>k===4))return primary('前往物料准备|Resolve material shortage',()=>toPM(i,false,0))
    if(phase==='review'&&i===0&&r.source===1)return primary('返回工艺工装部调整制造方式|Review sourcing',()=>{act('return',{id:1});ctx.visitTeam(i,1)})
    if(phase==='review'&&r.guided&&!r.window)return primary('前往中央会议桌协调插单|Compare pilot windows',()=>toPM(i,false,3))
    if(phase==='assigned')return primary(i===0&&p.missing.includes(3)?'快速模拟 · 双机协同|Simulate with shared weld':'模拟收集剩余验证结果|Simulate remaining checks',()=>act('check'))
    if(phase==='review')return primary(r.cycleRisk?'仅放行试制 · 耗时待验证|Trial only · Cycle pending':'通过评审并发送至制造办公室|Authorize pilot and send',()=>{act('send');show('pilot')})
    if(phase==='trial'&&order)return primary('进入当前工位|Open current station',()=>ctx.followOrder(order.id,'route',true))
    if(['sent','received'].includes(phase))return primary('前往制造办公室|Go to plant office',()=>toPM(i,false))
    if(reported&&tab!=='pilot')return primary('查看试制结果|Review pilot result',()=>show('pilot'))
    if(phase==='failed')return primary('退回整改并重新验证|Return for correction',()=>{act('correct');show('review');pick(r.inspection?.owner??1)})
    if(phase==='reported')return primary('确认量产准备就绪|Confirm readiness',()=>{act('close');pick(7);show('pilot')},!permitClose(order,r))
    if(phase==='closed'&&!r.rollout&&tab!=='pilot')return primary('查看量产导入条件|Review production handoff',()=>show('pilot'))
    if(phase==='closed'&&(r.guided&&!r.rollout||r.rollout&&!orderBy(e,r.rollout.orderId)))return null
    return <button className="waPlain" onClick={()=>{act('restart');show('impact');selectRow(0);setMode('whole');expand(false)}}>
      <IconRotateClockwise/>{tr('开始新一轮演示|Start a new demonstration')}</button>
  }
  const steps=trialSteps[i],stage=Math.min(3,Math.floor(progress*4))
  const panel={ctx,tr,info,r,p,kit,act,active,pick,compare:()=>{selectRow(0);setMode('compare')}}
  const Screen={impact:Analysis,ai:Strategies,review:Review,pilot:Tracking}[tab]
  const program=tr(info.name)
  return <div className="wa pm" data-shop={shop} data-wide={wide} inert={!!s.region||!!s.info}>
    {shop&&<div className="waTop">
      <TwinMark/><b>{tr('工程装备制造数字孪生|Equipment manufacturing twin')}</b>
      <span>{tr('工厂厂区|Factory')}</span>
      <span>{tr('主机装调|Assembly')}</span>
      <strong>{tr('样机试制|Pilot build')}</strong>
      <button onClick={close}><IconChevronLeft/>{tr('返回主机装调|Back to assembly')}</button>
      <button onClick={()=>set({en:!s.en})}>{s.en?'中':'EN'}</button>
      <button aria-label={tr('全屏|Full screen')} onClick={()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()?.catch(()=>{})}><IconMaximize/></button>
    </div>}
    <div className="waMid" data-folded={!shop&&folded}>
      {!shop&&<WorkbenchBack label={tr('返回项目管理部|Back to Project Management')} caption={s.en?tr('项目管理部|Project management'):undefined} onClick={close}/>}
      {!shop&&folded&&<HudOpen {...controls}/>}
      <div className="waPane waLeft">
        <div className="waTitle"><IconCalendarTime/>{tr(shop?'试制派工单|Pilot order':'整机项目|Machine projects')}</div>
        <div className="waScroll">
          {!shop?<ProgramCards selected={i} {...{ctx,select}}/>:<><h3>{program}</h3><code>{batchOf(i,r)} / R{r.revision}</code>
            <p>{tr('制造办公室派工 · 1 台|Plant office · 1 pilot')}</p><h4>{tr(info.subject)}</h4><p>{info.doc}　{info.from} → {info.to}</p></>}
          <div className="pmNumbers">
            <span>{tr('目标|Target')}<b>D+{p.due}</b></span>
            <span>{tr(pending?'原计划|Plan':'预计完成|Forecast')}<b data-late={pending||p.late>0}>D+{p.finish}</b></span>
            <span>{tr('追加成本|Extra cost')}<b>{cost(p.cost)}</b></span>
          </div>
          {r.baseline&&<p>{tr('分派时预计完成|Baseline')} D+{r.baseline.finish} · {tr('试制完成登记|Pilot report')} {r.actual?'D+'+r.actual:'—'}</p>}
          {!shop?<div className="pmCurrent">
            <div className="pmKicker">{tr(active.dept)} <code>{tr(stagesPM[active.stage])}</code></div>
            <b>{tr(active.label)}　D+{active.start+1} – {active.end}</b>
            <p>{tr(active.output)}</p>
            <p>{tr('前置任务|Depends on')}　{active.deps.map(id=>tr(p.rows.find(a=>a.id===id).label)).join(' / ')||tr('无|None')}</p>
            <strong data-late={active.critical}>{tr(active.critical?'关键路径|Critical path':'可浮动 |Slack ')}{!active.critical&&active.slack+tr(' 天| d')}</strong>
            <Milestone {...panel}/>
            {canCheck(r,i,active.id)&&<button className="waPlain" onClick={()=>ctx.visitTeam(i,active.id)}>{tr('前往办理|Open task')} ↗</button>}
            {draft&&<div className="pmAdjust">{tr('等待天数|Wait days')}<button disabled={!lag} onClick={()=>act('lag',{id:row,days:lag-1})}>−</button>{lag}<button disabled={lag===6} onClick={()=>act('lag',{id:row,days:lag+1})}>+</button></div>}
          </div>:<><h4>{tr('试制工序|Pilot steps')}</h4>{steps.map((s,j)=><p className="pmLog" key={s} data-on={stage===j}>0{j+1}　{tr(s)} {j<stage||progress===1?'✓':''}</p>)}</>}
        </div>
      </div>
      <div className="waWorld">
        <div ref={host} className="waCanvas"/>
        {loading!=='ok'&&<div className="waLoad">{tr(loading==='error'?'三维场景加载失败|3D scene unavailable':'正在加载|Loading')}</div>}
        <div className="waStatus"><i/><strong>{program}</strong><code>{info.id}</code></div>
        <div className="waCam">
          {!shop&&['whole','focus'].map((key,n)=><button key={key} aria-pressed={mode===key} onClick={()=>key==='focus'&&row>3?inspect('focus'):setMode(key)}>{!!n&&<IconFocus2/>}{tr(n?'变更件|Part':'整机|Machine')}</button>)}
          <button aria-label={tr('复位视角|Reset view')} onClick={()=>studio.current?.reset()}><IconRotateClockwise/></button>
        </div>
        <div ref={tag} className="pmPin" data-risk={risk} hidden={loading!=='ok'}>
          <button onClick={()=>shop?studio.current?.reset():setMode(mode==='focus'?'whole':'focus')}><b>{tr(info.focus)}</b><code>{info.doc}</code>
            <small>{tr(shop?steps[stage]:active.label)}　{shop&&progress===1?(failure?'2.0 mm':'0.4 mm'):info.from+' → '+info.to}</small>
            {!shop&&<small>{tr(r.problem||r.results?.[active.id]||active.output)}</small>}</button></div>
        {mode==='compare'?<div className="pmPair"><span>{tr('现行板厚|Current')}　{info.from}<b style={{height:'.45em'}}/></span><span>{tr('拟变更板厚|Proposed')}　{info.to}<b style={{height:.45*info.thick/info.base+'em'}}/></span></div>:
          <div className="waHint">{tr(shop?'拖动旋转 · 滚轮缩放|Drag to orbit · Scroll to zoom':'点击部件定位变更 · 拖动旋转 · 滚轮缩放|Select to inspect · Drag to orbit · Scroll to zoom')}</div>}
      </div>
      <div className="waPane waRight" hidden={!shop&&folded}>
        {!shop&&<HudTitle {...controls} title={tr('项目管控|Project controls')}/>}
        {shop?<div className="waTitle"><IconFocus2/>{tr('首件检验|First article inspection')}</div>:
        <div className="pwModes opsModes">{Object.entries(tabs).map(([id,s])=><button key={id} data-rd-ai={id==='ai'?'':undefined} aria-pressed={tab===id} onClick={()=>show(id)}>{tr(s)}</button>)}</div>}
        <div className="waScroll" ref={scroll}>
           {!shop&&r.guided&&<div className="chainBox"><strong>{tr('全流程演示|Guided run')} · EX-M-12</strong>
             <p>{tr(draft?'对比 45 与 50 mm 板件，选择赶工方案并分派。|Compare plates, select a strategy and assign.':
               r.stale?'产能有变化，请重新确认试制时间。|Reconfirm capacity.':phase==='assigned'?'汇总验证结果，调拨紧缺钢板，确认零件是否备齐。|Collect checks and transfer missing stock.':
               phase==='review'&&!r.window?'比较其他工单的延误和追加费用。|Compare the impact on other orders.':
               r.rollout?'追踪新版工单与零件装机履历。|Track the released parts through installation.':phase==='closed'?'核对旧件处置并签发量产版本。|Review old stock and release production.':'跟踪试制工单，核对首件和交付时间。|Track the pilot and inspect the first unit.')}</p></div>}
           {!shop&&r.stale&&<p data-late="true">{tr('资源变化，需重新确认试制时间|Resources changed · Refresh window')} · D+{p.finish}</p>}
           {order&&!order.cancelled&&(shop||tab==='pilot')&&<>
            {r.blocked?<p>{tr('现场异常 · 暂停试制|Shop issue · On hold')}</p>:r.capacityDelay>0&&<p>{tr('共享工位等待 |Shared capacity delay ')}+{r.capacityDelay} d</p>}
            <button className="waPlain" onClick={()=>ctx.followOrder(order.id)}>{tr('逐工序办理与追踪|Track each operation')} · {order.cursor}/{order.route.length}<IconArrowRight/></button>
            {shop&&!reported&&!readyToReport(order)&&<p data-late="true">{tr('请先处理异常、复验或工艺停检点。|Resolve holds or required checks first.')}</p>}
            {shop&&!reported&&<p>{tr(order.hold||order.recheck?'异常暂停，请先进入工单处理。|Resolve the hold first.':order.cursor<order.route.length-1?'提交快速试制结果时，将一并模拟登记前面各工序的进度。|Submitting also simulates outstanding operations.':'前面各工序已完成登记，等待首件验收。|Preceding steps complete.')}</p>}
          </>}
          {shop&&reported?<Inspection tr={tr} r={r}/>:shop?<><h3>{tr(steps[stage])}</h3>
            <p>{tr('按试制放行单完成装配，检查安装贴合偏差。|Assemble to the pilot release and check fit.')}</p>
            <div className="pmSuggestion"><b>{tr('装配偏差|Fit deviation')}　{progress<1?'—':failure?'2.0 mm':'0.4 mm'}</b>
              <p>{tr('模拟限值 ≤ 1 mm|Simulated limit ≤ 1 mm')}</p>
              <strong data-late={failure}>{tr(progress<1?'等待检测|Awaiting inspection':failure?'超限，需复验|Outside tolerance':'贴合合格|Fit passed')}</strong>
            </div>
            {inspection&&<Inspection tr={tr} r={{inspection,actual:day}} preview/>}
            {!reported?<><h4>{tr('模拟检验工况|Simulated condition')}</h4>
              <div className="pmSeg">{['正常贴合|Nominal','装配偏差超限|Out of tolerance'].map((s,j)=><button key={s} aria-pressed={!fault&&failure===!!j} onClick={()=>{fail(!!j);setFault('')}}>{tr(s)}</button>)}</div>
              <div className="pmSeg pmFaults">{(r.source===1?[['incoming','外协验收不合格|Rejected subcontract']]:i===1?[['supply','接口不符|Mismatch'],['rotation','回转干涉|Interference']]:i===2?[['material','错用旧板|Old plate'],['weld','焊检异常|Weld issue']]:[['weld','焊检异常|Weld issue']]).map(([id,label])=>
                <button key={id} aria-pressed={fault===id} onClick={()=>{fail(false);setFault(fault===id?'':id)}}>{tr(label)}</button>)}</div>
              {i===0&&<p>{tr('按同版焊接参数模拟试运行，目标 ≤ 525 秒。|Run signed weld settings. Target ≤ 525 s.')}</p>}
              <div className="pmAdjust">{tr('模拟登记日|Shop report day')}<button disabled={day<=trialRow.start+1} onClick={()=>setReportDay(day-1)}>−</button>D+{day}<button disabled={day>=120} onClick={()=>setReportDay(day+1)}>+</button></div>
              <p>{tr('播放或拖动至试制结束，再提交检验记录。|Play or seek to the end to submit.')}</p></>:
              <p>{tr('试制记录已反馈项目管理部和制造办公室。|Result returned to the project and plant teams.')}</p>}
            <button className="waPlain" onClick={()=>toPM(i,false)}>{tr('返回制造办公室|Return to plant office')}</button>
          </>:<Screen {...panel}/>}
        </div>
        <div className="waFoot">
          {!shop&&<p data-late={pending||p.late>0}>{pending||p.late>0?<IconAlertTriangle/>:<IconCheck/>} {pending?tr('交期待复核|Schedule under review'):delay(p,tr)}　·　{draft&&tab==='ai'&&tr('已选 · |Selected · ')}{tr(draft&&tab==='ai'?strategyNames[r.strategy]:life[phase])}</p>}
          {forward()}
        </div>
      </div>
    </div>
    {shop?<div className="pmPlayback">
      <button disabled={reported||loading!=='ok'} className="waPlay" aria-label={tr(playing?'暂停试制|Pause pilot':'播放试制|Play pilot')} onClick={()=>{if(progress===1)seek(0);play(!playing)}}>{playing?<IconPlayerPauseFilled/>:<IconPlayerPlayFilled/>}</button>
      <div><input type="range" aria-label={tr('试制进度|Pilot progress')} disabled={reported} value={Math.round(progress*1000)} min="0" max="1000" onChange={e=>{play(false);seek(+e.target.value/1000)}}/>
        <div>{steps.map((s,j)=><button key={s} disabled={reported} aria-pressed={stage===j} onClick={()=>{play(false);seek(j===3?1:j/4)}}>{tr(s)}</button>)}</div>
      </div><code>{Math.round(progress*100)}%</code>
    </div>:<Gantt {...{tr,r,p,active,pick,wide,expand,act,drag}}/>}
  </div>
}
