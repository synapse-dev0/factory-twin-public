import React from 'react'
import {IconTruckDelivery,IconArrowRight} from '@tabler/icons-react'
import {Field} from './Desk'
import {useStrip} from './ledger'
import {dateOf,codeOf} from './horizon'
import {clock} from './simulation'
const mass=v=>v.toFixed(1)+' kg'
export function Dispatch({ctx,compact=false}){
  const {s,tr,material}=ctx
  const jobs=s.stock?.pending||[]
  if(!jobs.length)return null
  return <div className="dispatchJobs">
    <div className="lineText"><b>{tr('配送待签收|Awaiting receipt')}</b><code>{jobs.length} {tr('件|pcs')}</code></div>
    {jobs.map(j=><button key={j.piece} onClick={()=>material(j.index,j.drawing,j.i,j.first,null,j)}>
      <IconTruckDelivery/><span><b>{j.serial}</b><small>AGV {j.vehicle}　{tr(j.queued?'排队|Queued':j.step==='PREP'?'送焊接线边|To welding':'送装配线边|To assembly')} · {clock(j.start)} → {clock(j.end)}</small></span><IconArrowRight/>
    </button>)}
    {jobs.some(j=>!j.queued)&&<button onClick={()=>ctx.showTrip(jobs.find(j=>!j.queued&&j.unit===s.unit)||jobs.find(j=>!j.queued))}>{tr('在厂区回放本趟配送|Follow AGV on site')}<IconArrowRight/></button>}
    {!compact&&<p className="footnote">{tr('按报工顺序派给最早空闲的车，时间从首单起算。未签收按七日内持续缺件试算，签收后重新预测。|Earliest free vehicle, offsets from first release. Unconfirmed receipts block the kit for the week until signed.')}</p>}
  </div>
}
export function StockPanel({ctx}){
  const {s,tr,set}=ctx,a=s.stock,b=s.passport
  if(!a)return null
  return <>
    <Dispatch ctx={ctx}/>
    <details className="stockPanel"><summary>{tr('物料收支|Material balance')} · {tr('本次报工|Trial log')} {a.events}</summary>
      {[
        ['领板 / 待切 / 已切|Issued / to cut / cut',[a.sheets,a.uncut,a.cut]],
        ['待分拣 / 已分拣|Unsorted / sorted',[a.unpicked,a.sorted]],
        ['到货库 / 在制 / 待签收|Received / WIP / shipped',[a.received,a.inProcess,a.pending.length]],
        ['线边 / 交接 / 已装机|Buffer / kit / fitted',[a.line,a.kit,a.fitted]],
        ['余料结存 / 已领用|Offcut stock / reissued',[mass(a.strip),mass(a.issued)]]
      ].map(([label,n])=><div className="lineText" key={label}>{tr(label)}<code>{n.join(' / ')}</code></div>)}
      {b.done>=2&&b.remnant>0&&<button className="traceLaunch" onClick={()=>set({journal:useStrip(s.journal,b)})}>{tr(b.reused?'撤回余料领用|Reverse offcut issue':'领用本板余料做试片|Issue strip for test pieces')} · {mass(b.remnant)}</button>}
      <p className="footnote">{tr('仅统计当前物料版本。领用时整条余料转入试片备料，撤回领用后可退切割。|This material revision only. Full strips go to coupon stock. Return before reversing the cut.')}</p>
    </details>
  </>
}
export function Readiness({ctx}){
  const {s,tr,edit}=ctx,w=s.week
  const shipment=w.promise.rows[s.unit-1],day=shipment?.finish
  const lead=s.p.transit??2
  return <>
    <Dispatch ctx={ctx}/>
    <details className="stockPanel"><summary>{tr('装机顺序与交期口径|Sequencing & milestones')} · {tr(s.p.skip?'齐套先装|Ready first':'按台序|FIFO')}</summary>
      <div className="choices">{[false,true].map(v=><button key={String(v)} aria-pressed={!!s.p.skip===v} onClick={()=>edit({skip:v})}>{tr(v?'齐套先装|Ready first':'按台序等待|Wait in order')}</button>)}</div>
      <p className="footnote">{tr('签收日期计入发运等待与在途时间。三者均为模拟日期。|Receipt includes dispatch lag and transit. Simulated dates only.')}</p>
      <Field field="transit" caption={tr('发运至签收|Transit')} p={{transit:lead}} min={1} max={7} step={1} edit={edit} unit={tr('天|d')}/>
      <div className="lineText">{codeOf(s.unit)} <code>{tr('完工 / 发运 / 签收|Finish / ship / receive')}</code></div>
      <div className="lineText"><code>{day?[day,shipment.ship,shipment.receipt].map(dateOf).join('   /   '):tr('七日内未完工，后续日期待定|Beyond 7 days, dates pending')}</code></div>
    </details>
    <details className="stockPanel"><summary>{tr('设备停机与返工试算|Downtime & rework')} · {s.p.lossModel?tr('时序预测|Forecast'):(s.p.repairs||0)+' min / '+(s.p.rework||0)+'%'}</summary>
      <div className="choices">
        <button aria-pressed={!s.p.lossModel} onClick={()=>edit({lossModel:false})}>{tr('手动设置|Manual')}</button>
        <button aria-pressed={!!s.p.lossModel} onClick={()=>edit({lossModel:true})}>{tr('采用时序预测|Use forecasts')}</button>
      </div>
      {s.p.lossModel?<><p className="footnote">{tr('每天从班组工时扣除额外停机时间。每件返工追加 40% 的焊接工时，按预测返工率折算。|Deduct forecast downtime. Assume 40% extra effort per affected weld and weight it by the predicted rework rate.')}</p>
        {w.days.map(d=><div className="lineText" key={d.d}>{dateOf(d.d)}<code>{d.downtime.toFixed(1)} min　+{d.rework.toFixed(1)}%　→ {d.weldCap} {tr('套|kits')}</code></div>)}
      </>:<>
      <Field field="repairs" caption={tr('每日焊接停机损失|Weld downtime/day')} p={s.p} min={0} max={240} step={15} edit={edit} unit="min"/>
      <Field field="rework" caption={tr('每套返工增加工时|Extra weld effort')} p={s.p} min={0} max={50} step={5} edit={edit} unit="%"/>
      <p className="footnote">{tr('先扣除焊接总有效时间损失，再增加每套工时。手动设定，不代表故障或缺陷发生概率。|Deduct downtime from pooled weld hours, then add work per kit. Scenario inputs only, not failure probabilities.')}</p></>}
    </details>
  </>
}
