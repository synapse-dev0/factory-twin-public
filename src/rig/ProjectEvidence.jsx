import React,{useMemo,useState} from 'react'
import {IconArrowRight,IconCheck,IconAlertTriangle} from '@tabler/icons-react'
import {currentStep,orderBy,pilotId} from './factoryOrders'
import {windowChanged,windowsPM,checkpoints} from './projectControl'
import {recordOf,schedule,departmentsPM,programs} from './projectPlan'
import {lanes} from './sharedLoad'
import {supplyMeasure} from './supplyMeasure'

export function OfficeWindow({ctx,i,meeting=false}){
  const {engineering:e,s,tr,pmAct,openDesk,orderAct}=ctx
  const r=recordOf(e,i)
  const plans=useMemo(()=>windowsPM(e,i,s.p),[e,i,s.p])
  const [selection,choose]=useState(r.window?.choice??0)
  const w=plans[selection]
  const total=schedule(i,r).cost+w.cost
  const finish=schedule(i,{...r,capacityDelay:w.days}).finish
  return <div className="pmWindows">
    <p>{tr('共享排程 · 其他工单 |Shared queue · Other orders ')}{w.others}　{tr('暂停 |Held ')}{w.blocked}</p>
    {!w.others&&<button className="pmText" onClick={()=>orderAct('','seed')}>{tr('加入三张混线示例工单|Add three sample orders')}</button>}
    {meeting&&<div className="pmOptions">{plans.map(a=><button key={a.choice} aria-pressed={selection===a.choice} onClick={()=>choose(a.choice)}>
      {tr(a.label)}<small>+{a.days} d · ¥{a.cost}</small></button>)}</div>}
    <p>{tr(w.label)} · D+{finish}　{tr('等待 |Wait ')}{w.wait} min {w.bottleneck!=null&&tr(lanes[w.bottleneck])}</p>
    <p>{tr('完工推迟的其他工单|Other orders delayed')}　{w.affected.join(' · ')||tr('无|None')}</p>
    {r.stale&&<p data-alert>{tr('资源变化，原确认失效|Resources changed · Reconfirm')} · D+{schedule(i,{...r,capacityDelay:r.window.days}).finish} → D+{finish}</p>}
    <p data-alert={total>r.cap}>{tr('工程 + 加班 / 预算|Engineering + overtime / budget')}　¥{total} / ¥{r.cap}</p>
    {total>r.cap&&<p data-alert>{tr('超预算，请换方案或回项目重新协调。|Over budget. Choose another plan or replan.')}</p>}
    {selection===2&&<p>{tr('确认后对共享队列启用交期优先及加班，费用为班次模拟增量。|Apply due-date priority and overtime to the shared queue. Estimated shift premium.')}</p>}
    <button className="pmPrimary" disabled={total>r.cap||!r.stale&&selection===r.window?.choice&&!windowChanged(w,r.window)} onClick={()=>pmAct(i,'window',{choice:selection,revision:r.revision})}>
      {tr(meeting?'确认会商方案并反馈|Confirm and return decision':'确认试制时间|Confirm pilot window')}</button>
    {!meeting&&<button className="pmText" onClick={()=>openDesk(3)}>{tr('中央会议桌 · 比较调度方案|Compare options at meeting table')} ↗</button>}
    {r.window&&<p>✓ {tr('已反馈|Confirmed')} · {tr(r.window.label)} · +{r.window.days} d</p>}
  </div>
}

export function Inspection({tr,r,preview=false}){
  const a=r.inspection
  if(!a)return null
  return <div className="pmReadings">
    <div className="pmKicker">{tr(preview?'试制结果预览|Inspection preview':a.pass?'首件检验通过|First article passed':'未达标 · 需整改|Correction required')}</div>
    <small>{a.serial} · {tr(preview?'模拟检验|Simulated check':a.fast?'快速模拟|Accelerated':'逐工序模拟|By operation')}</small>
    {a.checks.map(c=><p key={c.label} data-late={!c.pass}>{c.pass?<IconCheck/>:<IconAlertTriangle/>}{tr(c.label)}<b>{c.value||tr(c.pass?'通过|Pass':'未通过|Fail')}</b></p>)}
    <small>{tr('试制登记日|Shop report')} {r.actual?'D+'+r.actual:tr('未填报|Not recorded')}</small>
    {!a.pass&&<p>{tr('退回|Return to')} {tr(departmentsPM[a.owner])} · {tr('新版复验增加 1 天|Retest adds one day')}</p>}
  </div>
}

export function TraceRoute({ctx,i}){
  const {tr,engineering:e,followOrder}=ctx
  const r=recordOf(e,i),o=orderBy(e,pilotId(i,r))
  if(!o||o.cancelled)return null
  const step=currentStep(o)
  return <div className="pmTrace">
    <h4>{tr('试制工单|Pilot order')} <code>{o.id} · {o.cursor}/{o.route.length}</code></h4>
    {step&&<p>{tr(o.hold?'已暂停|On hold':o.recheck?'原工位待复验|Recheck':o.dispatched?'当前|Current':'待派工|Awaiting dispatch')} · {tr(step.label)} {o.hold&&tr(departmentsPM[o.hold.owner])}</p>}
    <div>{o.route.map((a,j)=><button key={a.code+j} aria-pressed={j===o.cursor} data-done={j<o.cursor}
      onClick={()=>followOrder(o.id,'route',true,j)} title={tr(a.instruction||a.label)}>
      <span>{j<o.cursor?'✓':String(j+1).padStart(2,'0')}</span>
      <span>{tr(a.label)}<small>{tr(checkpoints[a.code]||a.instruction||a.label)}</small></span>
      <IconArrowRight/></button>)}</div>
  </div>
}

export function Milestone({ctx,r,info,active}){
  const {tr,engineering:e}=ctx
  const i=info.model,k=active.id
  const o=orderBy(e,pilotId(i,r))
  const m=i===1?supplyMeasure(info.file,e):null
  const related=Object.values(e.factory?.orders||{}).filter(a=>a.doc===info.doc&&!a.cancelled&&a.id!==o?.id&&currentStep(a))
  const receipt=r.receipts?.[k]
  return <div className="pmReadings">
    {receipt&&<small>{tr(receipt.simulated?'快速模拟|Simulated':'部门反馈|Department')} · R{receipt.revision} · {programs[i].doc}</small>}
    {r.results?.[k]&&r.evidence.includes(k)&&<p>{tr(r.results[k])}</p>}
    {m&&k<2&&<p>{tr(m.label)} · B {m.other} → A {m.design}</p>}
    {k===4&&<><p>{tr('同图号在制及待排|Other open orders')} · {related.length}</p>
      {related.map(a=><button className="waPlain" key={a.id} onClick={()=>ctx.followOrder(a.id)}>{a.id} · {tr(currentStep(a).label)} ↗</button>)}</>}
    {k===3&&i===0&&<p data-late={!!r.cycleRisk}>{tr('试焊目标 ≤ 525 秒，以同版试制结果判定|Pilot target ≤ 525 s, checked on the same revision')}</p>}
    {r.window&&<p>{tr(r.window.label)} · +{r.window.days} d · ¥{r.window.cost}</p>}
    {k===6&&o&&<button className="waPlain" onClick={()=>ctx.followOrder(o.id,'route',true)}>{tr(currentStep(o)?.label||'查看工单|Open order')} ↗</button>}
  </div>
}
