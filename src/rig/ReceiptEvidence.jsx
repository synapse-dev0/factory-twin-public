import React from 'react'
import {codeOf,dateOf} from './horizon'
import {money} from './PriorityPanel'
import {IconArrowRight} from '@tabler/icons-react'

export const phaseOf=(r,b)=>!r.finish?'shop':r.ship>b.due?'yard':r.onTime?'received':'road'
const phases=[['shop','未完工|In shop'],['yard','待发运|At gate'],['road','运输中|In transit']]

export function RiskGroups({plan:b,tr,select}){
  if(!b.gap)return null
  return <div className="riskGroups">
    <div aria-hidden="true">{phases.map(([key])=><i className={key} key={key} style={{flex:b[key]}}/>)}</div>
    <section>{phases.map(([key,label])=>{
      const first=b.rows.find(r=>phaseOf(r,b)===key)
      return <button key={key} className={key} disabled={!first} onClick={()=>select(first.unit,key)}>
        <span>{tr(label)} <b>{b[key]}</b></span>
        <code>{first?codeOf(first.unit):'—'}{first&&<IconArrowRight/>}</code>
      </button>
    })}</section>
  </div>
}

export function Verified({ctx}){
  const {s,set,tr,go}=ctx
  const a=s.confirmation.before,b=s.week,r=b.promise,old=a.promise,u=s.unit
  const before=old.rows[u-1],now=r.rows[u-1]
  const date=d=>d?dateOf(d):'—'
  const values=[['完工|Built',a.output,b.output],['发运|Shipped',old.shipped,r.shipped],['按期签收|On time',old.received,r.received]]
  return <section className="outcome" aria-live="polite">
    <div className="lineText"><b>{tr('本次试算|Simulation')}</b><code>{tr('新增按期签收|Recovered')} {r.received-old.received}</code></div>
    <div className="milestones">{values.map(([title,x,y])=>
      <div key={title}><span>{tr(title)}</span><small>{x} → </small><strong>{y}</strong></div>)}</div>
    <div className="lineText"><b>{codeOf(u)} · {tr('签收|Receipt')}</b><code>{date(before.receipt)} → {date(now.receipt)}</code></div>
    {r.allocation.budget!=null&&<div className="lineText">{tr('加急台数 / 增量费用|Express rigs / cost')}<code>{r.allocation.units.length} / {money(r.allocation.spend)}</code></div>}
    {r.gap>0?<button className="wide" onClick={()=>set({unit:r.first,dispatchView:false,routePlay:false})}>
      {tr('尚有签收风险|Still at risk')} · {r.gap}　{codeOf(r.first)}<IconArrowRight/>
    </button>:<div className="lineText mint">{tr('全批预计按期签收|All orders on time')}<code>{date(r.last)}</code></div>}
    <button className="traceLaunch" onClick={()=>go(0)}>{tr('回到厂区核验|Verify in overview')}<IconArrowRight/></button>
  </section>
}
