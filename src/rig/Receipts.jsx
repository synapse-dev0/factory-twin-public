import React from 'react'
import {IconArrowRight,IconChevronLeft,IconArrowBackUp,IconDownload} from '@tabler/icons-react'
import {codeOf,dateOf} from './horizon'
import {PriorityPanel,Reservation} from './PriorityPanel'
import {Verified,RiskGroups,phaseOf} from './ReceiptEvidence'
import {download} from './PartsPanel'
import {Field} from './Desk'
import './receipt.css'

const day=n=>n?dateOf(n):'—'
function Totals({w,tr}){
  return <div className="milestones">{[['厂内完工|Finished',w.output],['已发运|Shipped',w.promise.shipped],['客户签收|Received',w.promise.received]].map(([label,n])=>
    <div key={label}><span>{tr(label)}</span><strong>{n}</strong><small> / {w.total}</small></div>)}</div>
}
export function ReceiptSummary({ctx}){
  const {s,tr,receipts}=ctx,w=s.week,b=w.promise
  return <div className="arrival">
    <Totals w={w} tr={tr}/>
    <button className="traceLaunch" onClick={()=>receipts()}>{b.gap?tr('核验签收缺口|Check receipt gap')+' · '+b.gap:tr('核对客户签收日期|Review receipt dates')} <IconArrowRight/></button>
    {s.confirmation&&<Undo ctx={ctx}/>}
  </div>
}
function Undo({ctx}){
  const {s,set,tr}=ctx,v=s.confirmation
  if(!v)return null
  return <div className="checkReceipt"><b>{tr(v.title)}</b>
    <div className="lineText">{tr('按期签收|On time')}<code>{v.count} → {s.week.promise.received} / {s.week.total}</code></div>
    <button onClick={()=>set({p:v.p,option:v.o,dispatchView:false,previewFloor:false,openBudget:false,routePlay:false,routeU:0,confirmation:null,offer:null})}><IconArrowBackUp/>{tr('撤销本次模拟|Undo this trial')}</button>
  </div>
}
function OrderGrid({ctx,selected}){
  const {s,set,tr}=ctx,b=s.sceneWeek.promise
  const phase=r=>phaseOf(r,b)
  const states={received:'按期签收|On time',road:'运输中|In transit',yard:'待发运|At gate',shop:'未完工|In shop'}
  const select=unit=>set({unit,dispatchView:false,routeU:0,routePlay:false})
  const stage=phase(selected)
  return <div className="orderGrid">
    <div className="orderHead">
      <select aria-label={tr('逐台核验|Check order')} value={selected.unit} onChange={e=>select(+e.target.value)}>
        {b.rows.map(r=><option key={r.unit} value={r.unit}>{codeOf(r.unit)} · {tr(states[phase(r)])}</option>)}
      </select>
      {selected.finish?<button onClick={()=>set({dispatchView:!s.dispatchView,routePlay:!s.dispatchView,routeU:0})}>{tr(s.dispatchView?'回到全厂|Plant view':'回放本台出厂|Play dispatch')} <IconArrowRight/></button>:
        <button onClick={()=>ctx.trace(-1)}>{tr('核对备料|Check parts')} <IconArrowRight/></button>}
    </div>
    {selected.express&&<small className="expressNote">{tr('加急发运 · 普通运输预计签收|Express · Standard arrival')} {day(selected.standard.receipt)}</small>}
    <div className="orderDates">{[['finish','完工|Finish'],['ship','发运|Ship'],['receipt','签收|Receipt']].map(([k,label])=>
      <div key={k} className={k==='receipt'?stage:''}><small>{tr(label)}</small><code>{day(selected[k])}</code></div>)}</div>
    {s.dispatchView&&<p className="footnote">{tr('模拟主机与桅杆分运，画面仅展示主机离厂。|Illustrative dispatch. Mast ships separately. Only the base machine is shown.')}</p>}
    <details>
      <summary>{tr('截止日每台进度|Status by order')} · {dateOf(b.due)}</summary>
      <div className="orderKey">{Object.entries(states).map(([key,label])=><span className={key} key={key}>{tr(label)}</span>)}</div>
      <div className="orderTiles">{b.rows.map(r=><button className={phase(r)} aria-label={codeOf(r.unit)+' '+tr(states[phase(r)])} key={r.unit} aria-pressed={r.unit===selected.unit} onClick={()=>select(r.unit)}>{String(r.unit).padStart(2,'0')}</button>)}</div>
    </details>
  </div>
}
function Delta({a,b}){return <code>{a} → {b}</code>}
export function ApplyTrial({ctx}){
  const {s,tr,set}=ctx,chosen=s.proposal,w=s.week,b=w.promise
  if(!chosen)return null
  const commit=()=>set({dispatchView:false,previewFloor:true,routePlay:false,routeU:0,p:chosen.input,option:chosen.option,offer:null,confirmation:{title:chosen.title,p:s.p,o:s.option,count:b.received,before:w}})
  const r=chosen.w.promise
  return <div className="commitTrial">
    <div className="lineText"><span>{tr(chosen.title)}</span><code>{chosen.spend!=null?'¥'+chosen.spend.toLocaleString('en-US'):tr('未计费用|Cost excluded')}</code></div>
    <button className="traceLaunch" disabled={chosen.key==='select0'} onClick={commit}>
      {tr('带入本次模拟|Preview locally')}<code>{tr('签收|On time')} {b.received} → {r.received}</code><IconArrowRight/>
    </button>
  </div>
}
export function ReceiptDesk({ctx}){
  const {s,set,tr,edit,trace,visit}=ctx,w=s.week,b=w.promise
  const {best,options=[],ranked=[]}=s.outboundStudy||{}
  const chosen=s.proposal,shown=s.sceneWeek
  const t=chosen?.w||w,z=t.promise
  const unit=Math.min(w.total,s.unit),now=b.rows[unit-1],next=z.rows[unit-1]
  const main=options.filter(a=>a===best||['direct','team','team-direct'].includes(a.key)||a===chosen)
  const original=s.confirmation?.before.promise||b
  const save=()=>download('RD-receipt-'+s.revision,[
    ['Simulation',s.revision,chosen?tr(chosen.title):s.confirmation?tr(s.confirmation.title):tr('当前配置|Current'),dateOf(b.due)],['Order','Finish','Ship','Receive','Trial finish','Trial ship','Trial receive','On time','Express','Incremental batch cost CNY','Budget CNY'],
    ...original.rows.map((a,i)=>[codeOf(a.unit),day(a.finish),day(a.ship),day(a.receipt),day(z.rows[i].finish),day(z.rows[i].ship),day(z.rows[i].receipt),+z.rows[i].onTime,+!!z.rows[i].express,i||z.allocation.budget==null?'':z.allocation.spend,i?'':z.allocation.budget??''])])
  return <section className="arrival">
    <div className="traceBack"><button onClick={()=>set({consignment:false,dispatchView:false,routePlay:false,routeU:0})}><IconChevronLeft/>{tr('七日预测|Forecast')}</button><code>{tr('约定签收|Due')} {dateOf(b.due)}</code></div>
    {s.confirmation?<Verified ctx={ctx}/>:<Totals w={shown} tr={tr}/>}
    <Undo ctx={ctx}/>
    {s.p.priority&&<Reservation ctx={ctx} promise={b}/>}
    {s.compare&&<div className="lineText"><b>{tr(s.previewFloor?'模拟工单|Trial orders':'原方案工单|Baseline orders')}</b>
      <button className="mint" onClick={()=>set({previewFloor:!s.previewFloor,routePlay:false,dispatchView:false})}>{tr(s.previewFloor?'对照原计划|View baseline':'对照模拟结果|View trial')} <IconArrowRight/></button></div>}
    <OrderGrid ctx={ctx} selected={shown.promise.rows[unit-1]}/>
    {!b.gap&&!s.confirmation&&<button className="traceLaunch" onClick={()=>ctx.go(0)}>{tr('全批预计按期签收 · 返回厂区|All on time · Overview')}<IconArrowRight/></button>}
    <RiskGroups plan={shown.promise} tr={tr} select={unit=>set({unit,dispatchView:false,routePlay:false})}/>
    <details className="moreConditions"><summary>{tr('按日查看完工、发运与签收|Daily progress')}</summary>
    <div className="receiptPlan">
      {shown.days.map(d=><button key={d.d} aria-pressed={s.day===d.d} onClick={()=>set({day:d.d})}>
        <span>{d.received}</span><i><b style={{height:d.assembled/w.total*100+'%'}}/><b style={{height:d.shipped/w.total*100+'%'}}/><b style={{height:d.received/w.total*100+'%'}}/></i>{dateOf(d.d).slice(-2)}</button>)}
    </div>
    <p className="footnote">{tr('累计完工、发运、签收依次叠放。数字为已签收台数。|Cumulative completions, dispatches and receipts. Labels count receipts.')}</p>
    <div className="lineText">{dateOf(s.day||7)}<code>{[shown.days[(s.day||7)-1]].map(d=>[d.assembled,d.shipped,d.received].join(' / '))}</code></div>
    <div className="lineText">{tr('普通运输最晚完工|Standard cutoff')}<code>{b.latest>0?dateOf(b.latest):tr('预测期前|Before horizon')}</code></div>
    </details>
    {b.gap>0&&<div className="choices">
      {b.first&&<button onClick={()=>set({unit:b.first,previewFloor:false,dispatchView:false,routePlay:false,routeU:0})}>{tr(s.previewFloor?'最早延期订单 · 原|First late · Baseline':'最早延期订单|First late')} {codeOf(b.first)}</button>}
      {w.gap>0&&<button onClick={()=>visit(1)}>{tr('查完工瓶颈|Shop risk')} {codeOf(w.firstRisk)}</button>}
    </div>}
    <details><summary>{tr('发运条件|Shipping')} · +{b.lag} d / +{b.transit} d</summary>
      <div className="choices">{[0,1].map(n=><button key={n} aria-pressed={n===b.lag} onClick={()=>edit({dispatch:n})}>{tr(n?'次日发运|Next day':'当日发运|Same day')}</button>)}</div>
      <Field field="transit" caption={tr('运输时间|Transit')} p={s.p} min={1} max={7} step={1} edit={edit} unit={tr('天|days')}/>
    </details>
    {b.gap>0&&!s.p.priority&&<div className="choices studySwitch">
      <button aria-pressed={!s.openBudget} onClick={()=>set({openBudget:false,offer:null})}>{tr('预算内择优|Within budget')}</button>
      <button aria-pressed={!!s.openBudget} onClick={()=>set({openBudget:true,offer:null,previewFloor:false})}>{tr('不限预算对照|Unrestricted')}</button>
    </div>}
    {b.gap>0&&s.p.priority&&!s.confirmation&&<button className="wide" onClick={()=>edit({priority:null})}>{tr('移除加急安排并重新比较|Clear reservations and compare')}</button>}
    {chosen&&<>
      {s.recovery?<PriorityPanel ctx={ctx}/>:<>
      <div className="sub">{tr('方案对比|Alternatives')}<code>{tr('按期签收|On time')}</code></div>
      <div className="decisionOptions">{main.map(a=><button key={a.key} aria-pressed={a===chosen} onClick={()=>set({offer:a.key})}>
        <span>{tr(a.title)}</span><small>{best===a?tr('优先|Top'):''}</small><code>{a.w.promise.received}</code></button>)}</div>
      <select aria-label={tr('全部方案|All options')} value={chosen.key} onChange={e=>set({offer:e.target.value})}>
        {ranked.map(a=><option key={a.key} value={a.key}>{a.w.promise.received} / {w.total}　{tr(a.title)}</option>)}
      </select>
      <p className="footnote">{tr('加急假设当天发运、次日到达。按签收增量排序，假设运力充足，未计成本。|Express assumes same-day dispatch and one day in transit. Ranked by receipts with sufficient freight capacity. Costs excluded.')}</p>
      </>}
      <details className="verification">
        <summary>{tr('核对整批与单台日期|Compare batch & order dates')} · {codeOf(unit)}</summary>
        <div className="lineText">{tr('整批按期签收|On time')}<Delta a={b.received} b={z.received}/></div>
        <div className="lineText">{tr('仍有风险|Still at risk')}<Delta a={b.gap} b={z.gap}/></div>
        <div className="lineText">{tr('末台签收|Last arrival')}<Delta a={day(b.last)} b={day(z.last)}/></div>
        <div className="sub">{codeOf(unit)}<code>{tr('当前 → 模拟|Current → Trial')}</code></div>
        {[['finish','完工|Finish'],['ship','发运|Dispatch'],['receipt','签收|Receipt']].map(([k,label])=><div className="lineText" key={k}>{tr(label)}<Delta a={day(now[k])} b={day(next[k])}/></div>)}
        <div className="lineText">{codeOf(unit)}<b className={next.onTime?'mint':'caution'}>{tr(next.onTime?'预计按时签收|On time':next.receipt?'预计逾期|Late':'七日内未完工|Not finished in 7 days')}</b></div>
        <p className="footnote">{tr('均为模拟自然日。横线表示期内未完工，后续日期未知。|Simulated calendar days. A dash means completion is outside the forecast.')}</p>
      </details>
    </>}
    <div className="choices"><button onClick={()=>trace(-1)}>{tr('查看备料|Check parts')}</button><button onClick={save}><IconDownload/> CSV</button></div>
  </section>
}
