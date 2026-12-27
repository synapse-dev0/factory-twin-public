import React from 'react'
import {processKey,processRequest,stepsAt,routeTo} from './manufacturing'
import {projectOf,done,needed,studyProject} from './engineeringProjects'
import {models} from './engineeringBatch'
import {revisionTag} from './designPolicy'
import {activeOrders} from './factoryOrders'

export function ProcessStatus({ctx,queue,visit}){
  const {s,tr,engineering:e}=ctx
  const holds=activeOrders(e).filter(o=>o.hold?.owner===1)
  const drafts=Object.entries(s.processHolds||{}).filter(([key,d])=>{
    if(d.reference)return true
    const p=projectOf(e,d.model,d.job)
    return key===processKey({p,part:{id:d.doc}})
  })
  const counts=[['待编制|Ready',queue.ready.length],['待复核|Review',queue.returned.length+holds.length],
    ['待验证|Validation',queue.signed.filter(p=>!done(p,4)).length],['已放行|Released',queue.signed.filter(p=>done(p,4)).length]]
  return <>
    <div className="mpStats">{counts.map(([name,count])=><span key={name}>{tr(name)} <b>{count}</b></span>)}</div>
    {holds.map(o=>{
      if(o.file?.job==null||o.origin==='sample'||o.origin==='sheet')return null
      const p=projectOf(e,o.i,o.file.job)
      if(p.pilot||p.version!==o.version||studyProject(p,s.p).part?.id!==o.doc)return null
      const op=p.source===1?'receive':routeTo(p,stepsAt[o.hold.code]||'check')
      return <button className="mpResume" key={o.id} onClick={()=>visit(1,op==='fixture'?'fixture':'route',false,null,
        {model:o.i,job:p.job,op,issue:o.id,tab:op==='fixture'?'fixture':['check','receive','gate'].includes(op)?'quality':'params'})}>
        {o.doc} · {tr('定位工序并评估改版|Review held operation')} ↗</button>
    })}
    {!!drafts.length&&<details className="mpDrafts"><summary>{tr('继续工艺草稿|Resume saved work')} · {drafts.length}</summary>
      {drafts.map(([key,d])=><button key={key} className="mpResume" onClick={()=>visit(1,d.op==='fixture'?'fixture':'route',false,null,d)}>
        {tr('继续工艺草稿|Resume draft')} · {tr(models[d.model])} · {tr(d.title)}　{d.doc} ↗</button>)}
    </details>}
  </>
}
export function ProcessLink({ctx,item,visit}){
  const {tr,engineering:e,s}=ctx,p=item.p
  const [,,prompt,op,tab]=processRequest(item)
  const held=s.processHolds?.[processKey(item)]
  const cell=p.processFeedback?.startsWith('自动化')
  const next=held||{op:p.processFeedback?cell?'fixture':'rough':op,tab:p.processFeedback?cell?'fixture':'params':tab,model:item.model,job:p.job}
  return <div className="diContext">
    <small>{revisionTag(p)} · {tr(done(p,0)?'已签发图纸|Issued drawing':'工艺模拟 · 不派工|Study only · No dispatch')}</small>
    {tr(p.processFeedback||prompt)}
    <button className="mpResume" onClick={()=>visit(1,next.op==='fixture'?'fixture':'route',false,null,next)}>
      {tr(held?'继续工艺草稿|Resume draft':'在工作台定位工序|Locate operation')} ↗</button>
    {done(p,1)&&<div className="mpGates">{needed(p).filter(k=>k>1).map(k=><button key={k} disabled={k===4&&!needed(p).filter(n=>n<4).every(n=>done(p,n))}
      onClick={()=>visit(k,['','','program','robot','review'][k],false,0,{model:p.model,job:p.job,mixed:false})}>
      {tr(['','','套料|NC','自动化|Cell','评审|Review'][k])} · {tr(done(p,k)?'已完成|Done':'待处理|Open')}</button>)}</div>}
    {activeOrders(e).filter(o=>o.i===p.model&&o.doc===item.part.id).map(o=><button key={o.id} className="mpResume" onClick={()=>ctx.followOrder(o.id)}>
      {o.id} · {tr(o.hold?'工厂暂停|On hold':'查看生产工单|Track order')} ↗</button>)}
  </div>
}
