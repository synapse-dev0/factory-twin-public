import React from 'react'
import {IconArrowRight,IconCheck} from '@tabler/icons-react'
import {dateOf} from './horizon'
import {offerWeek,loadOffer,receiveOffer,programSpec} from './engineeringExchange'

const pad=n=>String(n).padStart(2,'0')
export function ProgramPreview({s,tr}){
  const a=s.batch?.valid&&s.active&&(s.lab||s.studio||s.active.row.index===s.selected)?s.active:null
  if(!a&&s.selected!==4)return null
  const holes=a?a.holes:(s.sim?.plan?.bores?.[0]||[]).map(([x])=>[Math.round(x*1000+s.p.length/2),250,25])
  return <details className="engProgram">
    <summary>{tr('数控程序预览|NC preview')} · {a?.id||'MM-SP'}</summary>
    <p className="footnote">NC-{pad(s.unit)}-{s.revision}{a?'-'+a.id:''}　·　{tr(a?'整板坐标 · 仅作示意|Sheet coordinates · illustration':'单件坐标 · 仅作示意|Part coordinates · illustration')}</p>
    {holes.map(([x,y,r],i)=><div className="lineText" key={i}>{tr('切孔|Bore')} Ø{r*2}<code>X {x}　Y {y}</code></div>)}
    <div className="lineText">{tr('切外轮廓|Profile')}<code>{a?.w||s.p.length} × {a?.h||500} mm · {a?.angle||0}°</code></div>
  </details>
}
export function CapacityStudy({study,tr,e,update,updateEngineering,expanded,day,selectDay}){
  if(!study)return null
  const {forecast:f,option,order,caseId}=study
  const same=e.weekOffer&&Object.keys(option).every(k=>e.weekOffer.option[k]===option[k])&&e.weekOffer.output===f.output&&e.weekOffer.received===f.promise.received
  const peak=Math.max(1,...f.days.map(d=>d.done))
  return <details className="engCapacity" open={expanded}>
    <summary>{tr('旋挖钻机 · 产能与交期预评估|Rig · capacity & delivery')}<span>{f.output} / {order}</span></summary>
    <p>{tr('按工厂当前周计划模拟。发送后由制造办公室模拟排产，确认后再应用。|Plant reviews and applies the proposed seven-day plan.')}</p>
    <div className="engMetric"><span>{tr('七日需求|7-day demand')}</span><strong>{order} {tr('台|rigs')}</strong></div>
    <input type="range" min="28" max="98" value={order} aria-label={tr('预评估订单量|Forecast quantity')} onChange={event=>update({studyOrder:+event.target.value})}/>
    <div className="engChoices">{['已用资源|Plant baseline','增配 AGV|Add AGV','增派焊接班组|Add weld team','增班并提前备料|Team + early kits'].map((label,i)=>{
      const key=i||-1
      return <button key={i} aria-pressed={caseId===key} className={caseId===key?'sel':''} onClick={()=>update({studyCase:i||null})}>{tr(label)}</button>
    })}</div>
    {selectDay?<div className="teamDays">{f.days.map((d,i)=><button key={d.d} aria-pressed={day===i} onClick={()=>selectDay(i)}>
      <b>{d.done}</b><i style={{height:Math.max(2,d.done*37/peak)}}/><small>{dateOf(d.d)}</small></button>)}</div>:
    <div className="studyDays">{f.days.map(d=><span key={d.d}><b>{d.done}</b><i style={{height:Math.max(2,d.done*37/peak)}}/><small>{dateOf(d.d)}</small></span>)}</div>}
    {selectDay&&<div className="engMetric"><span>{dateOf(f.days[day].d)} · {tr('当天完工 / 累计完工|Daily / cumulative output')}</span><strong>{f.days[day].done} / {f.days[day].assembled}</strong></div>}
    <div className="engMetric"><span>{tr('七日预计完工|Forecast output')}</span><strong>{f.output} / {order}</strong></div>
    <div className="engMetric"><span>{tr('交期内预计签收|Projected on-time receipts')} · {dateOf(f.promise.due)}</span><strong>{f.promise.received} / {order}</strong></div>
    <div className="engMetric"><span>{tr('预计交付缺口|Delivery gap')}</span><strong className={f.promise.gap?'warn':'ok'}>{f.promise.gap} {tr('台|units')}</strong></div>
    <button className="dpCommit" disabled={same} onClick={()=>updateEngineering(old=>offerWeek(old,study))}>
      {tr(same?'预评估已发送|Forecast sent':'发送预评估至制造办公室|Send forecast to plant')}{same?<IconCheck/>:<IconArrowRight/>}
    </button>
  </details>
}
export function PlantInbox({ctx}){
  const {s,tr,engineering:e,set,updateEngineering}=ctx
  if(!e?.weekOffer&&!e?.ncOffer)return null
  function load(kind){
    const patch=loadOffer(s,e,kind)
    if(!Object.keys(patch).length)return
    set(d=>({...patch,...(patch.p?{p:{...d.p,programs:patch.p.programs}}:{})}))
    updateEngineering(old=>receiveOffer(old,kind))
  }
  return <div className="plantInbox">
    <div className="sub">{tr('研发交接 · 旋挖钻机|R&D handoff · rigs')}</div>
    {['ncOffer','weekOffer'].map(kind=>{
      const a=e[kind]
      if(!a)return null
      const cut=kind==='ncOffer',invalid=cut&&a.spec!==programSpec(s.p)
      const matches=(p,o)=>cut?p?.programs?.[a.family]?.cfg===a.cfg&&p.programs[a.family].id===a.part&&programSpec(p)===a.spec:
        o&&Object.keys(a.option).every(k=>o[k]===a.option[k])
      const ready=matches(s.p,s.option),used=matches(s.applied,s.appliedOption)
      return <div key={kind} className="plantTransfer">
        <b>{tr(cut?'精细套料方案|Cut plan':'七日预评估|7-day forecast')}　R{pad(a.number)}</b>
        <small>{cut?a.part+' · '+a.sheets+tr(' 张板| sheets'):
          tr('完工|Output')+' '+a.output+'/'+a.option.order+' · '+tr('签收|Receipts')+' '+a.received}</small>
        <button className="engText" disabled={invalid||ready} onClick={()=>load(kind)}>
          {tr(invalid?'参数已变 · 需重新套料|Changed inputs · re-nest':ready?used?'本方案已应用|Applied':'已载入 · 待应用|Loaded · apply below':'载入模拟排产|Load for trial')}{ready?<IconCheck/>:<IconArrowRight/>}
        </button>
      </div>
    })}
  </div>
}
