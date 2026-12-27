import React from 'react'
import {revisionTag,relatedParts,motives,cellReview,designBrief,draftKey} from './designPolicy'
import {drawingSource} from './partParameters'
import {ncLayout,ncDefaults} from './ncPlan'
import {programs,schedule,recordOf} from './projectPlan'
import {activeOrders,complete} from './factoryOrders'

export function subjectOf(s,item){
  const subject=s.productDesk?.subject
  return subject?.id===item.base.id?subject:item.study?{key:item.study.key,brief:designBrief(item.study.p)}:null
}
export function taskIntro(s,item,tr){
  if(!s.productDesk)return null
  const subject=subjectOf(s,item),p=item.study?.p
  const prev=p?.previous
  return <>
    {subject&&<div className="diContext">
      <small>{subject.key}　·　{revisionTag(p)}　·　{tr(subject.brief.origin)}</small>
      <b>{tr(subject.brief.name)}</b>
      <span>{subject.issueId?subject.issueId+' · '+tr('复核现场问题，改版后重新验证并隔离旧件。|Review issue and isolate previous parts after approval.'):tr(subject.brief.prompt)}</span>
    </div>}
    {prev&&<details className="diHistory"><summary>{tr('变更记录|Revision notes')} · {revisionTag(prev)} → {revisionTag(p)}</summary>
      <p>{tr(motives[p.reason??0])}</p>
      {item.fields.map(({name,unit},i)=>prev.values[i]!==item.saved[i]&&<p key={i}>{tr(name)}　{prev.values[i]} → {item.saved[i]} {unit}</p>)}
      {item.options.map(([label,opts],i)=>(prev.tech[i]||0)!==item.savedTech[i]&&<p key={label}>{tr(label)}　{tr(opts[prev.tech[i]||0])} → {tr(opts[item.savedTech[i]])}</p>)}
    </details>}
  </>
}
export function heldFor(s,item){
  const held=s.designHolds?.[draftKey(s.designModel,item.base.id)]
  return held?.revision===revisionTag(item.study?.p)?held:null
}
export function beginChange(s,item,set,held){
  const subject=subjectOf(s,item)
  const draft=held||{id:item.base.id,values:[...item.saved],tech:item.savedTech,revision:revisionTag(item.study?.p),
    reason:subject?.issueId?4:subject?.brief.reason??(item.selection?3:0),issueId:subject?.issueId,view:'after'}
  set({scope:2,freeze:true,orbitActive:false,sequence:0,pausedDir:0,designDraft:{...draft,scope:s.scope,view:held?.view==='peers'?'after':draft.view}})
}
export function ComparisonBar({item,s,set,tr}){
  const draft=s.designDraft
  const peers=relatedParts(item.base,s.designBook.groups[item.base.index])
  const mode=draft.view||'after'
  const edit=patch=>set({designDraft:{...draft,...patch,dirty:true}})
  return <>
    <label className="diField">{tr('变更依据|Change reason')}
      <select value={draft.reason??0} onChange={ev=>edit({reason:+ev.target.value})}>
        {motives.map((label,i)=><option key={label} value={i}>{tr(label)}</option>)}
      </select>
    </label>
    <div className="diViews" role="group" aria-label={tr('三维方案对比|3D comparison')}>
      {[['before','当前版|Current'],['after','新方案|Proposal'],['overlay','叠加对比|Overlay'],['peers','关联件|Related']].map(([id,label])=>
        <button key={id} aria-pressed={mode===id} disabled={id==='peers'&&!peers.length}
          onClick={()=>set({scope:id==='peers'?3:2,designDraft:{...draft,view:id}})}>{tr(label)}</button>)}
    </div>
    {mode==='peers'&&<div className="diLegend">{tr('青色 · 同组待复核件|Cyan · Review candidates')}　{peers.map(r=>tr(r.label)).join(' · ')}</div>}
    {mode==='overlay'&&<div className="diLegend">{tr('银灰轮廓 · 当前版　工程黄 · 新方案|Silver outline · Current　Yellow · Proposal')}</div>}
    <div className="diRequirements">
      {item.options.map(([label,opts],i)=><label key={label} className="diField">{tr(label)}
        <select value={item.tech[i]} onChange={ev=>edit({tech:item.tech.map((v,j)=>i===j?+ev.target.value:v)})}>
          {opts.map((o,j)=><option key={o} value={j}>{tr(o)}</option>)}
        </select>
      </label>)}
    </div>
  </>
}
export function ImpactReport({item,s,tr}){
  const {base,metrics,proposed,study,stock,tech,values,original}=item
  const e=s.engineering,model=s.designModel,program=programs[model]
  const source=study?.source??drawingSource(base)
  const orders=activeOrders(e).filter(o=>o.i===model&&o.doc===base.id&&!complete(o))
  const released=e.inbox?.[study?.key]
  const cell=source===0&&(study?.p.pilot||cellReview(base,values,original,tech,released?.tech,released?.spec||original))
  const plan=program.doc===base.id?schedule(model,recordOf(e,model)):null
  const layout=stock&&source===0?compareSheets(metrics,proposed):null
  const held=orders.filter(o=>o.dispatched)
  const stockChanged=stock&&(proposed.thick!==metrics.thick||proposed.part.material!==metrics.part.material)
  const sameStock=stock?activeOrders(e).filter(o=>!complete(o)&&o.material===proposed.part.material&&o.thick===proposed.thick&&o.file?.source===0):[]
  return <section className="diImpact">
    <strong>{tr('影响分析|Impact review')}</strong>
    {layout&&<><p>{tr('同规格排样|Equal sheet size')} · {layout[0].w} × {layout[0].h} mm · {layout[0].cfg.qty} {tr('件|pcs')}</p>
      <div className="diPair">{layout.map((a,i)=><span key={i}>{tr(i?'方案|Trial':'当前|Current')}　{a.valid?a.yield.toFixed(1)+'% · '+a.boards.length+tr(' 张| sheets'):tr('无法排入|No fit')}</span>)}</div>
      <p>{tr('名义轮廓估算 · 同规格未结工单|Profile estimate · Open orders of same gauge')} {sameStock.length}</p>
      <p>{stockChanged?tr('板材规格已变，请重新核对库存和备料进度。|New stock specification. Verify stock and kits.'):tr('板料规格沿用，尚未扣减库存。|Same stock specification. No stock issued.')}</p></>}
    <p>{tr('待验证|To verify')}　{tr(source===2?'供货接口、装配与联合评审|Supply interface, fit and review':source?'工艺、检验与联合评审|Process, inspection and review':
      cell?'工装、切割程序、焊接避让与联合评审|Fixtures, NC, torch clearance and review':'工装、切割程序与联合评审|Fixtures, NC and review')}</p>
    {plan&&<p>{program.id} · {tr('当前计划|Current plan')} D+{plan.finish} · {tr('目标|Due')} D+{plan.due} · {plan.late>0?tr('预计延误|Late')+' '+plan.late+tr(' 天| d'):tr('计划内|On time')}</p>}
    <p>{tr('关联工单|Open orders')} {orders.length}　{tr('已派工|Dispatched')} {held.length}
      {orders.length>0&&' · '+orders.map(o=>o.id).join(' / ')}</p>
    {held.length>0&&<p>{tr('已派工版本单独保留，需制造办公室处置。|Released work is preserved for plant disposition.')}</p>}
  </section>
}
function compareSheets(before,after){
  const nc=ncDefaults(before)
  return [before,after].map(r=>ncLayout({...r,p:{...r.p,nc}}))
}
