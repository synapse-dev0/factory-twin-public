import React from 'react'
import {IconPlayerPauseFilled,IconPlayerPlayFilled,IconArrowRight,IconChevronRight,IconCut,IconCheck,IconRotateClockwise} from '@tabler/icons-react'
import {models} from './engineeringBatch'
import {StockGroups} from './StockGroups'
import {chooseStock,selectCutOrders,requestId,counted,dispatchCut,packetName,plantRequest} from './mixedCut'
import {ncAt,ncName,ncPhase,tag,ncPoint} from './ncPlan'
import './mixedCut.css'

import {productionScore} from './cutDecision'
import {cutConflict,refreshDemand,nextDemand,reportCut,traceId} from './cutFlow'
import {currentStep,orderBy,activeOrders} from './factoryOrders'
function status(state,tr){
  return tr(state?.closed?'已报工|Reported':state?.started?'现场执行中|In production':state?.layout?'待派工|Ready for dispatch':'待套料|Awaiting nesting')
}
export function CutOffice({ctx,compact}){
  const {s,tr,set,cutRequest:request,engineering,updateEngineering,openDesk,visitCut,runCut}=ctx
  if(!request)return null
  const state=engineering.cutting,layout=state?.layout
  const conflict=layout&&!state.started&&cutConflict(engineering,request)
  const shortage=state?.remaining?.filter(l=>l.repair)||[]
  const qty=request.lines.reduce((n,l)=>n+l.qty,0)
  const id=layout?packetName(state):request.id
  if(compact)return <button className="coordEntry mixEntry" onClick={()=>openDesk(1,'cut')}>
    <IconCut/><span><b>{tr('下料工单|Plate orders')} · {id}</b><small>{status(state,tr)}　{request.lines.length} {tr('单|orders')} / {qty} {tr('件|pcs')}</small></span>
    <IconChevronRight/></button>
  if(!request.lines.length)return <p>{tr('全部需求已排入生产。|All demand scheduled.')}</p>
  const draft=s.cutOffice?.id===request.id?s.cutOffice:s.cutChoice
  const rush=!layout&&!request.lines.some(l=>l.accepted||l.repair)&&!request.carriedFrom&&!request.lines.some(l=>l.unit===4)
    ?plantRequest(engineering,s.applied,s.appliedWeek,[4]).lines[0]:null
  const addRush=rush&&draft?.id===request.id&&draft.units.includes(4)
  const pool=addRush?{...request,lines:[...request.lines,rush].sort((a,b)=>a.unit-b.unit)}:request
  const choice=selectCutOrders(pool,draft,!!layout)
  const {selected:chosen,group,issue:incompatible}=choice
  const selection=chosen.map(l=>l.unit)
  const changed=!!addRush
  const next=state?.closed?0:layout?.boards.findIndex(b=>!state.booked.includes(b.n))
  function issue(){
    const req=changed?{...pool,seq:request.seq+1,id:requestId(request.seq+1)}:request
    if(changed||!state)updateEngineering(e=>({...e,cutting:{request:req,rev:state?.rev||0}}))
    set({cutOffice:null,cutChoice:chooseStock(req.id,draft,group,selection)})
    visitCut(true)
  }
  const offerRush=rush&&group.material===rush.part.material&&group.thick===rush.row.dims[2]
  const rows=offerRush&&!addRush?[...group.lines,rush]:group.lines
  const choose=(units,g=group)=>set({cutOffice:chooseStock(request.id,draft,g,units)})
  const toggleLine=unit=>choose(selection.includes(unit)?selection.filter(u=>u!==unit):[...selection,unit])
  function nextBatch(){
    updateEngineering(e=>nextDemand(e,s.applied,s.appliedWeek))
    set({cutOffice:null,cutChoice:null})
  }
  return <section className="mixOffice">
    <div className="mixCaption"><strong>{tr('下料工单|Plate orders')} · {id}</strong><span>{status(state,tr)}</span></div>
    <div className="mixMeta">{group.material} · {group.thick} mm　/　{tr('模拟生产需求|Sample production demand')}</div>
    {conflict&&<div className="ncChecks ncWarn">{conflict[0].part.id} · {tr(conflict[1])}
      <button className="mixLink" onClick={()=>{updateEngineering(refreshDemand);set({cutOffice:null,cutChoice:null})}}>{tr('撤回旧包并刷新需求|Withdraw and refresh')}</button></div>}
    {!!shortage.length&&<p className="ncWarn">{tr('齐套暂停 · 待补切|Kit held · Re-cut')} {shortage.map(l=>l.repair.order+' · #'+tag(l.repair.slot)+' '+l.part.id).join(' / ')}</p>}
    {!layout&&request.lines.some(l=>l.repair)&&<p className="ncWarn">{tr('补切原件|Re-cut for')} · {request.lines.filter(l=>l.repair).map(l=>l.repair.order+' #'+tag(l.repair.slot)).join(' / ')}</p>}
    {!layout&&<StockGroups tr={tr} selection={choice} onSelect={g=>choose(null,g)}/>}
    {rows.map(l=>
      <div className="mixLine" key={l.unit} data-off={!layout&&!selection.includes(l.unit)}>
        {!layout&&!(offerRush&&l.unit===4)&&<input type="checkbox" checked={selection.includes(l.unit)} aria-label={tr('纳入工单 |Include ')+l.order} onChange={()=>toggleLine(l.unit)}/>}
        <code style={{color:l.color}}>{l.order}</code><span>{tr(models[l.file.model])} · {tr(l.part.label)}{l.replenish&&' · '+tr('补件|Replenishment')}
        <small style={{display:'block'}}>{l.part.id} · R{tag(l.version-1)} · {tr(l.repair?'补切|Re-cut':l.accepted?'签收|Released':'示例|Sample')}</small></span>
        <code>{state?.started?counted(state,l.unit)+' / ':''}{l.qty} {tr('件|pcs')}</code>
        {offerRush&&l.unit===4?<button className="mixUrgent" aria-pressed={selection.includes(4)} onClick={()=>toggleLine(4)}>{tr(selection.includes(4)?'移出加急|Remove':'加急插单|Expedite')}</button>:<small>{l.need}</small>}
      </div>)}
    {!layout&&<div className="mixCaption"><span>{tr('已选需求|Selected')}</span><code>{selection.length} {tr('单|orders')}　{rows.filter(l=>selection.includes(l.unit)).reduce((n,l)=>n+l.qty,0)} {tr('件|pcs')}</code></div>}
    {!layout&&selection.length>0&&incompatible&&<p>{tr('请按材质和板厚分批，只选自制板件。|Group in-house parts by grade and thickness.')}</p>}
    {!layout?<button className="mixPrimary" disabled={!selection.length||incompatible} onClick={issue}>{tr(changed?'更新需求并前往套料编程|Reissue and open nesting':'发送需求并前往套料编程|Send orders and open nesting')}<IconArrowRight/></button>:<>
      <div className="mixCaption"><span>{layout.stock.id} · {layout.w} × {layout.h}</span><code>{layout.boards.length} {tr('张|sheets')} · {layout.yield.toFixed(1)}%</code></div>
      <div className="mixCaption"><span>{tr('整板报工|Sheets reported')}　{state.booked.length} / {layout.boards.length}</span>
        <code>{productionScore(layout).minutes} min · {layout.boards.reduce((n,b)=>n+b.blocks.length,0)} {tr('段|blocks')}</code></div>
      {state.booked.map(i=><div className="mixMeta" key={i}>{tr('钢板|Sheet')} {tag(i)} · {tr('矩形余料记录|Offcut record')} {layout.boards[i].remnant.join(' × ')} mm</div>)}
      <div className="ncChecks">
        {layout.boards.length>1&&<span>{tr('含模拟换板 90 秒 / 次|Includes 90 s per exchange')}</span>}
        <span>{tr(state.closed?'实际领料|Consumed':state.started?'已领用|Issued':'待派工预占|Reserved')} {layout.stock.id} × {layout.boards.length} · {tr('可用|Free')} {layout.stock.qty-layout.boards.length}</span>
        {state.started&&request.lines.map(l=>{
          const o=orderBy(engineering,traceId(state,l))
          if(!o)return null
          const result=s.joint?.results?.[o.id]
          return <button key={l.unit} className="mixLink" onClick={()=>ctx.followOrder(o.id)}>{l.order} · {tr(o.hold?.recut?'待补切|Awaiting re-cut':o.hold?'暂停|Held':currentStep(o)?.label||'已装机|Installed')}{result?.finish?' · D'+result.finish:''}<IconChevronRight/></button>
        })}
      </div>
      {state.request.lines.some(l=>l.repair)&&<div className="mixMeta">{tr('原工单|Original order')} · {state.request.lines.filter(l=>l.repair).map(l=>l.repair.order+' #'+tag(l.repair.slot)).join(' / ')}</div>}
      <button className="mixPrimary" disabled={!!conflict} onClick={()=>{
        if(conflict)return
        const release=dispatchCut(state)
        updateEngineering(e=>({...e,cutting:release}))
        runCut(release,next)
      }}>{tr(state.closed?'回看现场切割|Review the cut':state.started?'继续现场下料|Continue production':'派工至套料切割|Dispatch to cutting')}<IconArrowRight/></button>
      {!!state.remaining?.length&&<div className="mixMeta">{tr('待下批套料|Awaiting next batch')} · {state.remaining.map(l=>l.order).join(' / ')}</div>}
      {state.closed&&<button className="mixLink" onClick={nextBatch}>{tr(shortage.length?'生成补切需求|Prepare re-cut':state.remaining?.length?'继续处理剩余工单|Process remaining orders':'新建模拟批次|New sample batch')}<IconChevronRight/></button>}
      {!state.started&&!conflict&&<button className="mixLink" onClick={()=>{updateEngineering(refreshDemand);set({cutOffice:null,cutChoice:null})}}>{tr('撤回任务包并重新配单|Withdraw and regroup orders')}<IconChevronRight/></button>}
      {!state.started&&!conflict&&<button className="mixLink" onClick={()=>visitCut(true)}>{tr('返回套料编程调整|Revise nesting before dispatch')}<IconChevronRight/></button>}
    </>}
    {engineering.cutHistory?.length>0&&<div className="mixMeta">{tr('上批已报工|Last reported')} · {packetName(engineering.cutHistory.at(-1))}</div>}
    {state?.started&&<button className="mixLink" onClick={()=>ctx.followOrder(traceId(state,state.request.lines[0]))}>{tr('追踪下料件|Track cut parts')}<IconArrowRight/></button>}
    <small>{tr('整板报工按工单分拣，更新钢材、齐套与交付预测。D 为预计装机工作日。|Sheet reports update stock, kits and delivery. D denotes forecast assembly day.')}</small>
  </section>
}
export function CutStatus({ctx,id}){
  const {tr,engineering:e,openDesk}=ctx,c=e.cutting
  const held=activeOrders(e).filter(o=>o.hold?.recut)
  if(!c||id===1||id===3&&!held.length)return null
  const stock=c.layout?.stock
  const title=id===0?'板材与余料|Plate stock':id===2?'切割执行|Cutting progress':'补切协调|Re-cut coordination'
  const count=held.reduce((n,o)=>n+o.pieces.filter(a=>a.scrap).length,0)
  return <button className="coordEntry mixEntry" onClick={()=>openDesk(1,'cut')}><IconCut/>
    <span><b>{tr(title)} · {c.request.id}</b>
      <small>{id===0&&stock?stock.id+' · '+tr(c.started?'已领|Issued':'预占|Reserved')+' '+c.layout.boards.length:status(c,tr)}
      {id===2&&stock?' · '+c.booked.length+'/'+c.layout.boards.length:''}
      {count>0?' · '+tr('缺件|Short')+' '+count+' / '+held.map(o=>o.doc).join(' · '):''}</small></span><IconChevronRight/></button>
}
export function OpenShopCut({ctx}){
  const {engineering,tr,runCut,go,openDesk}=ctx
  const state=engineering.cutting
  if(!state?.layout)return null
  return <button className="glass" onClick={()=>{
    if(!state.started){go(2,2);openDesk(1,'cut')}
    else runCut(state,state.closed?0:state.layout.boards.findIndex(b=>!state.booked.includes(b.n)))
  }}><IconCut/>{packetName(state)} · {status(state,tr)}</button>
}
export function ShopCut({ctx,toggle,seek}){
  const {s,tr,engineering,updateEngineering,runCut,go,openDesk,set}=ctx
  const state=engineering.cutting
  const {board,layout}=s.cutJob.machine
  const {block,phase,x,y,done}=ncAt(board,s.u)
  const active=block.item,booked=state.booked.includes(board.n)
  const pending=layout.boards.find(b=>!state.booked.includes(b.n))
  const back=()=>{go(2,2);openDesk(1,'cut')}
  const sheets=layout.boards
  const reject=s.cutReject||{},setReject=cutReject=>set({cutReject})
  const token=packetName(state)+'/'+board.n
  const bad=booked?board.items.filter(a=>state.rejects?.includes(a.i)).map(a=>a.i):reject[token]||[]
  const report=()=>updateEngineering(e=>({...e,cutting:reportCut(e.cutting,board,s.u,bad)}))
  const cuts=board.blocks.filter(b=>!b.hole&&b.index<done).length
  const toBlock=b=>seek(b.start/board.seconds)
  return <>
    <div className="mixSite">
      <div className="mixCaption"><strong>CT-01 · {tr('整板下料|Cut sheet')}</strong><span>{tr(booked?'已报工|Reported':ncPhase[phase])}</span></div>
      <div className="mixMeta">{layout.stock.id}　{layout.batch.material}　{layout.w} × {layout.h} × {layout.thick}</div>
      {sheets.length>1&&<div className="mixSheetList">{sheets.map(b=><button key={b.n} aria-pressed={b===board} onClick={()=>runCut(state,b.n)}>
        {tr('钢板|Sheet')} {tag(b.n)}{state.booked.includes(b.n)?' ✓':''}</button>)}</div>}
      <div className="mixCaption"><span>{tr('切割进度|Cut parts')} {cuts} / {board.items.length}</span><code>{ncPoint([x,y])}</code></div>
      <div className="mixCutList">{board.blocks.filter(b=>!b.hole).map(b=>{
        const a=b.item
        return <button key={a.i} data-scrap={bad.includes(a.i)} aria-pressed={a===active} onClick={()=>booked?ctx.followOrder(traceId(state,a.line)):toBlock(board.blocks.find(q=>q.item===a))}>
          <code style={{color:a.line.color}}>{a.line.order}</code><span>#{tag(a.i)}　{tr(models[a.line.file.model])} · {tr(a.row.label)}</span>
          {bad.includes(a.i)?tr('报废|Scrap'):b.index<done?<IconCheck/>:<IconChevronRight/>}
        </button>
      })}</div>
      {!booked&&s.u===1&&<details className="ncArchive"><summary>{tr('单件异常 · 标记报废|Exceptions · Reject a blank')} {bad.length||''}</summary>
        {board.items.map(a=><label className="ncReportLine" key={a.i}><input type="checkbox" checked={bad.includes(a.i)}
          onChange={()=>setReject({...reject,[token]:bad.includes(a.i)?bad.filter(i=>i!==a.i):[...bad,a.i]})}/>
          #{tag(a.i)} · {a.line.order} · {tr(a.row.label)}</label>)}</details>}
      {!!bad.length&&<p className="ncReject">{tr('合格|Good')} {board.items.length-bad.length} · {tr('报废|Scrap')} {bad.length} · {tr('补切回填原工单|Re-cut against original order')}</p>}
      {!booked?<button className="mixPrimary"  disabled={s.u!==1} onClick={report}>{tr(s.u===1?'整板报工|Report sheet':'切割完成后报工|Finish before reporting')}<IconCheck/></button>:
        pending?<button className="mixPrimary" onClick={()=>runCut(state,pending.n)}>{tr('加工下一张钢板|Next sheet')}<IconArrowRight/></button>:
        <div className="mixHint ok">{tr(state.rejects?.length?'已报工 · 请返回制造办公室补切|Reported · Request re-cut in plant office':'整批已完成 · 已回传制造办公室|Batch reported to plant office')}</div>}
       {booked&&<button className="mixLink" onClick={()=>ctx.followOrder(traceId(state,board.items[0].line))}>{tr('追踪下料件|Track cut parts')}<IconArrowRight/></button>}
      <button className="mixLink" onClick={back}>{tr('返回制造办公室|Return to plant office')}<IconArrowRight/></button>
    </div>
    <div className="playback mixPlayback">
      <button aria-label={tr('从头重播|Replay')} onClick={()=>seek(0)}><IconRotateClockwise/></button>
      <button className="amber" onClick={toggle} aria-label={tr(s.running?'暂停切割|Pause sheet':'播放切割|Play sheet')}>{s.running?<IconPlayerPauseFilled/>:<IconPlayerPlayFilled/>}</button>
      <code>{block.code}</code><span>{ncName(block,tr)}</span>
      <input type="range" min="0" max="1" step=".0001" aria-label={tr('整板加工进度|Sheet progress')} value={s.u} style={{'--value':100*s.u+'%'}} onChange={e=>seek(+e.target.value)}/>
      <code>{Math.floor(s.u*100)}%</code>
      <button onClick={()=>set({speed:s.speed===4?1:s.speed*2})}>{s.speed}×</button>
    </div>
  </>
}
