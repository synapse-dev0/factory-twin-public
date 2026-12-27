import React from 'react'
import {batchId} from './batchOrders'
import {partCount} from './plateNesting'

// Show the actual selected order set. A drawing request with a named
// recipient is handled separately so it cannot become a production job.
export function NestSources({ctx,source,sources,inbox=false,drawingHint}){
  const {tr,cutRequest}=ctx
  const {selection,pilotFill,switchSource}=sources
  const group=(id,title,detail,issue)=>(
    <button type="button" aria-pressed={source===id} disabled={!!issue} title={issue?tr(issue):undefined}
      onClick={()=>source!==id&&switchSource(id)}>
      <strong>{tr(title)}</strong><small>{detail}</small>{inbox&&<span aria-hidden="true">{id==='pilot'?'MX-03':source===id?'●':'›'}</span>}
    </button>
  )
  const badge=(id,qty)=><>{id}<span> · {qty} {tr('件|pcs')}</span></>
  const orders=inbox&&source==='drawing'?'返回工单套料|Back to orders':
    !inbox&&selection?.selected.length>1?'工单混排|Orders':'工单套料|Orders'
  return <div className={inbox?'niSources':'mixModes'} role="group" aria-label={tr('任务来源|Task source')}>
    {cutRequest&&group('orders',orders,inbox?tr(cutRequest.lines.some(l=>l.repair)?'制造办公室 · 紧急补切|Plant · Re-cut':'制造办公室|Plant office')+' · '+cutRequest.lines.length+' '+tr('单|orders'):
      badge(cutRequest.id,selection.qty),!inbox&&selection.issue)}
    {group('pilot',inbox?'联合试制|Pilot batch':'联合试制|Pilot',
      inbox?tr('履带梁混合套料|Frame nesting'):badge(batchId,partCount(pilotFill)))}
    {group('drawing',inbox?'单图排样与程序验证|Single drawing trial & verification':'单图排样|Drawing',
      drawingHint||tr('研发与工艺|R&D'))}
  </div>
}
