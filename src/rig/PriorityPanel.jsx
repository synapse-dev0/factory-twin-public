import React from 'react'
import {Field} from './Desk'
import {limits,serialRanges} from './priority'
import {dateOf,codeOf} from './horizon'
import './priority.css'

export const money=n=>'¥'+n.toLocaleString('en-US')
export function Reservation({ctx,promise:b}){
  const {s,set,tr}=ctx,a=b.allocation
  const unit=s.unit,row=b.rows[unit-1]
  return <div className="reservation">
    <div className="lineText"><b>{tr('加急安排|Priority bookings')} · {a.units.length}</b><code>{money(a.spend)} / {money(a.budget)}</code></div>
    {a.units.length>0&&<>
      <div className="bookDays">{a.counts.map((n,i)=><button key={i} disabled={!n} aria-pressed={!!n&&row?.express&&row.ship===i+1} onClick={()=>set({unit:b.rows.find(v=>v.express&&v.ship===i+1).unit,previewFloor:true,day:i+1,dispatchView:false,routePlay:false})}><small>{dateOf(i+1).slice(-2)}</small><b>{n||'·'}</b></button>)}</div>
      <button className="serialBlock" onClick={()=>set({unit:a.units[0],previewFloor:true,dispatchView:false,routePlay:false})}>{serialRanges(a.units)}</button>
    </>}
    {a.capped?.length>0&&<p className="footnote caution">{tr(a.capped.includes('slots')?'当日加急车位已满|Daily express limit reached':'剩余预算不足|Remaining budget insufficient')} · {tr('仍可通过加急追回|Recoverable')} {a.candidates-a.units.length}</p>}
    <p className="footnote">{codeOf(unit)}　{tr(row?.express?'按单加急，完工当日发运|Express on completion':!row?.finish?'本周未完工，不分配运力|Unfinished, no booking':row.onTime?'普通运输可按期签收|Standard service on time':row.finish>=b.due?'完工太晚，加急也会逾期|Too late even with express':'未分配加急运力|No express slot')}</p>
  </div>
}
export function PriorityPanel({ctx}){
  const {s,tr,set}=ctx,v=s.limits,c=s.choice,b=c.w.promise,a=b.allocation
  const update=patch=>set({limits:{...v,...patch},offer:null})
  const all=c.w.output*v.freight+(c.add?v.teamFee:0)
  return <section className="budgetReview">
    <div className="sub">{tr('按期签收优先|Maximise receipts')}<code>{tr('增量预算|Budget')} {money(v.budget)}</code></div>
    <div className="budgetGrid">
      <div><span>{tr('可选措施|Scenario')}</span><span>{tr('模拟费用|Cost')}</span><span>{tr('签收|On time')}</span></div>
      {s.recovery.cases.map(t=><button key={t.key} aria-pressed={c.key===t.key} disabled={!!t.reason}
        onClick={()=>set({offer:t.key})}>
        <span>{tr(t.title)}{s.recovery.best===t&&<em>★</em>}</span>
        {t.reason?<small>{tr(t.reason)}</small>:<><code>{money(t.spend)}</code><b>{t.w.promise.received}</b></>}
      </button>)}
    </div>
    <p className="footnote">{tr('同等签收量优先低费用。加急按完工先后分配，仅安排可挽回的工单。|Lower cost breaks ties. Reserve by finish date only when express prevents a late receipt.')}</p>
    <div className="choices">
      <button aria-pressed={!s.previewFloor} onClick={()=>set({previewFloor:false})}>{tr('查看原厂区|Before')}</button>
      <button aria-pressed={!!s.previewFloor} onClick={()=>set({previewFloor:true,dispatchView:false,routePlay:false})}>{tr('预览调整后厂区|Preview plant')}</button>
    </div>
    <Field field="budget" caption={tr('增量预算|Budget ceiling')} unit="¥" p={v} min={0} max={200000} step={1000} edit={update}/>
    <Field field="slots" caption={tr('每日加急上限|Express departures per day')} unit={tr('台|rigs')} p={v} min={0} max={24} edit={update}/>
    <details><summary>{tr('班组与模拟单价|Team and illustrative prices')}</summary>
      <Field field="available" caption={tr('可增派班组|Available extra team')} unit={tr('组|team')} p={v} min={0} max={1} edit={update}/>
      <Field field="teamFee" caption={tr('增派一组七天|One team for 7 days')} unit="¥" p={v} min={1000} max={70000} step={1000} edit={update}/>
      <Field field="freight" caption={tr('单台加急差价|Express premium per rig')} unit="¥" p={v} min={500} max={6000} step={500} edit={update}/>
      <button className="wide" onClick={()=>update(limits)}>{tr('恢复模拟假设|Reset assumptions')}</button>
    </details>
    {c.key!=='select0'&&<>
      <Reservation ctx={ctx} promise={b}/>
      <p className="footnote">{tr('班组|Robot team')} {money(a.fixed)} + {tr('运输差价|Express')} {money(a.spend-a.fixed)}{c.allowRush&&c.w.output===c.w.total&&b.gap===0&&<>
        <br/>{tr('相比不限运力的全批加急，少支出|Savings vs unrestricted express for all')} {money(all-a.spend)}</>}</p>
    </>}
    <p className="footnote">{tr('费用与运力为模拟值。加急按当日发运、次日到达计算。|Illustrative cost and capacity. Express departs on completion and arrives the next day.')}</p>
  </section>
}
