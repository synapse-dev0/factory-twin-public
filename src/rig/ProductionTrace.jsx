import React from 'react'
import {canRework,dispositions,relatedWork,inScope,serialFor,lineage} from './productionLink'
import {recordOf,programs,schedule,departmentsPM} from './projectPlan'
import {orderBy,complete} from './factoryOrders'
import {acceptProject} from './engineeringProjects'

import './productionTrace.css'

export function KitReview({ctx,i,kit}){
  const {tr,engineering:e,pmAct}=ctx,r=recordOf(e,i)
  if(!kit)return null
  const change=mode=>pmAct(i,'supply',{mode,revision:r.revision})
  return <div className="chainBox">
    <strong>{kit.label}</strong>
    <p data-alert={!!kit.short}>{tr('需求 / 可用|Need / available')}　{kit.qty} / {kit.available} {tr(kit.key?'张|sheets':'件|pcs')}　{kit.short?tr('缺料|Short'):tr('满足|Ready')}</p>
    <div className="chainActions">
      <button onClick={()=>change(kit.short?'receive':'short')}>{tr(kit.short?'模拟调拨到货 · +1 天|Transfer · +1 day':'模拟缺料|Simulate shortage')}</button>
      {!kit.source&&<button onClick={()=>change('tool')}>{tr(r.toolBusy?'归还工装|Return fixture':'模拟工装占用|Reserve fixture')}</button>}
    </div>
    {r.toolBusy&&<p data-alert>{tr('定位工装未归还，暂时无法备齐|Fixture busy · kit on hold')}</p>}
    {kit.short>0&&kit.key&&r.evidence.includes(2)&&<button onClick={()=>{pmAct(i,'renest',{revision:r.revision});ctx.toPM(i,true)}}>{tr('退回套料编程部复核板幅|Reopen sheet selection')} ↗</button>}
    {kit.short>0&&kit.key&&<p>{tr('可调拨同规格板材，或退回套料编程部改用其他板幅再验证。|Transfer matching stock or return to nesting to change sheet size.')}</p>}
  </div>
}

export function ReleaseGate({ctx,i,office=false}){
  const {tr,engineering:e,pmAct}=ctx,r=recordOf(e,i),a=r.rollout
  const affected=relatedWork(e,i).filter(o=>inScope(o,r))
  const order=a&&orderBy(e,a.orderId),live=orderBy(e,order?.replaced)||order
  const dispatch=(action,id)=>pmAct(i,action,{revision:r.revision,id})
  if(r.phase!=='closed')return null
  if(a)return <div className="chainBox">
    <strong>{tr('量产版已签发|Series release')} · R{a.version}　{a.serial}</strong>
    <p>{tr('试制来源|Pilot')} {a.pilot}　{tr('正式工单|Series order')} {live?.id||a.orderId}</p>
    <p>{tr('评审完成日 · 原计划 / 批准后 / 登记进度后|Review day · baseline / approval / after report')}　D+{r.baseline.finish} / D+{r.approved} / {r.actual?'D+'+schedule(i,r).finish:'—'}</p>
    <small>{tr('首件合格|First article passed')} · {a.report}　{tr('工程与加班费用|Engineering + overtime')} ¥{schedule(i,r).cost+(r.window?.cost||0)}</small>
    {a.scope&&<small>{a.scope} · {tr(dispositions[a.disposition])}</small>}
    {live?<button onClick={()=>ctx.followOrder(live.id,'route',!complete(live))}>{tr(complete(live)?'查看装机履历|Installation record':'追踪量产工单|Track production')} ↗</button>:
      office?<button onClick={()=>ctx.updateEngineering(old=>acceptProject(old,a.key))}>{tr('签收量产文件并创建工单|Accept release and create order')}</button>:
        <button onClick={()=>ctx.toPM(i,false,2)}>{tr('前往制造办公室签收|Receive in plant office')} ↗</button>}
  </div>
  if(office)return <button className="pmText" onClick={()=>ctx.toPM(i,true)}>{tr('返回项目确认量产导入|Confirm production release')} ↗</button>
  const required=schedule(i,r).required,eligible=canRework(affected,orderBy(e,r.inspection.order))
  const serial=r.batch===2?r.firstSerial:r.batch?Math.max(1,...relatedWork(e,i).map(o=>o.machineNo||1))+1:1
  return <div className="chainBox">
    <strong>{tr('量产导入|Production release')} · {tr('起始整机|First unit')} {serialFor(i,serial)}</strong>
    {required.map(k=><p key={k}>{tr(departmentsPM[k])}　✓ {tr(r.results[k])}</p>)}
    <p>{tr('生效后由制造办公室签收新版图纸和工艺文件。|Plant office receives the revised documents after release.')}</p>
    {affected.length>0&&<>
      <p data-alert>{tr('旧版隔离，选择处置方式|Select disposition')} · {affected.map(o=>o.id).join(' / ')}</p>
      {!eligible&&<small>{tr('未开工、规格不符或待处置的旧件不能直接返工。|Rework requires compatible, unblocked work in progress.')}</small>}
      <div className="chainActions">{dispositions.map((label,id)=><button key={id} disabled={id===1&&!eligible} aria-pressed={r.disposition===id} onClick={()=>dispatch('disposition',id)}>{tr(label)}</button>)}</div>
    </>}
    <button className="chainPrimary" disabled={affected.length>0&&(r.scope!==affected.map(o=>o.id).join(',')||r.disposition==null||r.disposition===1&&!eligible)} onClick={()=>dispatch('introduce')}>{tr('批准量产导入并发送至制造办公室|Authorize production release')}</button>
  </div>
}

export function OrderTrace({ctx,o,stock}){
  const {tr,engineering:e}=ctx
  const a=lineage(e,o)
  const live=a.project===programs[o.i].id&&recordOf(e,o.i).inspection?.order===a.origin
  return <div className="chainBox">
    <strong>{a.project||tr('生产订单|Order')} · {a.machine}</strong>
    {a.origin&&o.origin!=='pilot'&&<small>{tr('试制来源|Pilot')} {a.origin}</small>}
    <details open={a.installed}><summary>{a.installed?tr('已装机 · 交付履历|Installed · history'):tr('订单与零件履历|Order & part history')} · {a.parts.length}</summary>
      <p>{a.order} / {a.doc} R{a.version} {a.packet}</p>
      {a.parts.map(part=><small key={part.serial}>{part.serial} · {tr(part.scrap?'待补切|Awaiting recut':o.route[part.cursor]?.label||'已装机|Installed')} {part.repairs?.at(-1)?.packet}</small>)}
      {a.history.slice().reverse().map(h=><small key={h.n}>{h.n} · {tr(h.message)}</small>)}
    </details>
    {o.quarantine&&<p data-alert>{tr('受变更影响，旧版已隔离|Quarantined by revision')} · {o.quarantine}</p>}
    {(o.quarantine||live&&o.origin!=='pilot')&&<button onClick={()=>ctx.toPM(o.i,true)}>{tr('查看变更项目|Review project')} ↗</button>}
    {stock&&<p data-alert={!!stock.short}>{stock.key} mm · {tr('需用 / 可用|Need / stock')} {stock.qty} / {stock.available}</p>}
    {!!stock?.short&&<button onClick={()=>ctx.orderAct(o.id,'restock')}>{tr('模拟同规格板材调拨|Transfer matching stock')}</button>}
  </div>
}

export function WorkTrace({ctx}){
  const {s,tr,engineering:e,openPM}=ctx
  const i=s.lab?.linked
  if(i==null||s.region||s.pmDesk||s.track||s.lab.section<0)return null
  const r=recordOf(e,i),k=s.lab.section
  const step=schedule(i,r).rows.find(a=>a.id===k)
  if(!step)return null
  return <details className="chainFloat"><summary>{programs[i].id} · {programs[i].doc} R{r.revision}　{tr(step.label)}</summary>
    <div className="chainBox">
      <strong>{tr(programs[i].subject)}</strong>
      <p>{tr('前置|Inputs')} · {step.deps.map(id=>tr(departmentsPM[id])).join(' / ')||tr('项目管理部|Project team')}</p>
      <p>{tr('交付|Deliver')} · {tr(step.output)}　{tr(r.evidence.includes(k)?'已回传|Returned':'待验证|Open')}</p>
      <button onClick={()=>{ctx.set({weldView:null,autoTask:null});openPM(i,'review')}}>{tr('回到项目管理工作台|Back to project')} ↗</button>
    </div>
  </details>
}
