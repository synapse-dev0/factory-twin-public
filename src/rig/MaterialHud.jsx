import React from 'react'
import {IconArrowRight,IconArrowBackUp,IconCheck,IconChevronLeft,IconDownload,IconTruckDelivery} from '@tabler/icons-react'
import {acknowledge,activeLoad,shipment} from './materials.js'
import {parts,clock} from './simulation'
import {StockPanel} from './FlowStatus'
import {lotInfo,codeOf,dateOf} from './horizon'
import {instanceId} from './partBook'
import {download} from './PartsPanel'
import './trace.css'

export function FleetPick({s,tr,set,pins,material}){
  const home=s.layer===2&&s.page===0&&!s.rail
  if(!home&&!(s.page===2&&s.tab===1))return null
  if(home&&s.ticket){
    const a=s.ticket,finish=s.hours*3600>=a.end-.01
    const follow=()=>material(a.index,a.drawing,a.i,a.first,null,a)
    return <>
      <button ref={el=>pins.current[21]=el} className="payloadPin" style={{visibility:'hidden'}} onClick={follow}>
        <IconTruckDelivery/>AGV {a.vehicle} · {a.serial}<IconArrowRight/>
      </button>
      <div className="fleetSelect">
        <button onClick={()=>set({linePlay:!s.linePlay,hours:finish?a.start/3600:s.hours})}>{tr(s.linePlay?'暂停|Pause':finish?'重播|Replay':'播放|Play')}</button>
        <button onClick={()=>set({ticketId:null,linePlay:false,hours:4})}>{tr('切回班次|Shift view')}</button>
        <button onClick={follow}>{tr('返回签收|Receipt')} <code>{Math.min(100,Math.round(100*(s.hours*3600-a.start)/(a.end-a.start)))}%</code><IconArrowRight/></button>
      </div>
    </>
  }
  const load=activeLoad(s.sim,s.hours),trip=shipment(s.sim,s.hours,true)
  if(!trip&&!load)return null
  const inspect=()=>{
    const job=(load||trip).ticket
    return job?material(job.index,job.drawing,job.i,job.first,null,job):material(4,'MM-SP',0,load?.id||trip.id,load||{vehicle:trip.unit+1,op:trip.op,id:trip.id})
  }
  return <>
    {load&&<button ref={el=>pins.current[21]=el} className="payloadPin" style={{visibility:'hidden'}} onClick={inspect}>
      <IconTruckDelivery/>AGV {load.vehicle}　{codeOf(load.id)} <IconArrowRight/></button>}
    {home&&<div className="fleetSelect">
      <button onClick={()=>set({linePlay:!s.linePlay,hours:s.hours>=8?0:s.hours})}>{tr(s.linePlay?'暂停|Pause':'回放|Play')}</button>
      <button onClick={()=>set({hours:Math.min(7.999,(trip.start+Math.min(trip.end,28800))/7200),linePlay:false})}><IconTruckDelivery/>{tr('下一趟配送|Next trip')} <code>{clock(s.hours*3600)}</code></button>
      <button onClick={inspect}>{tr('查物料|Trace load')} · {codeOf(load?.id||trip.id)} <IconArrowRight/></button>
    </div>}
  </>
}
const kg=x=>x.toFixed(1)+' kg'
export function MaterialHud({ctx}){
  const {s,tr,set,material,prepare,inspectPart,trace}=ctx,b=s.passport
  const {row,first,part,board,batch,done,events}=b
  const lot=lotInfo(s.week,b.unit,row.index,7)
  const ready=s.week.days[lot.ready-1],fit=s.week.days[lot.finish-1]
  const queue=s.stock?.pending.find(j=>j.piece===b.piece)?.queued
  const load=s.material.load,hold=s.p.hold,blocked=hold?.serial===b.serial
  const move=undo=>{
    if(b.linked){
      if(!undo&&!b.blocked){
        ctx.orderAct(b.linked,'advance',{code:b.current.where,piece:b.slot,cursor:done})
        set({material:{...s.material,event:undefined}})
      }
      return
    }
    const journal=acknowledge(s.journal,b,undo)
    const n=Math.min(events.length-1,done+(undo?-1:1))
    set({journal,material:{...s.material,event:n},node:b.indexFor(events[n].step),locate:!s.locate})
  }
  function exportTrace(){
    download(b.order+'-'+b.id+'-Trace',[
      ['Simulation','Order','Assembly','Part','Source','Program','Step','Origin','State','Sequence'],
      ...events.map((v,i)=>['Local',b.order,b.lot,b.serial,b.source,b.program||'',tr(v.label),v.owner,i<done?'Confirmed':'Pending',s.journal[b.keys[i]]?.seq||''])
    ])
  }
  return <section className="traceHud">
    <div className="traceBack"><button onClick={()=>{trace(row.index);set({unit:Math.min(b.unit,s.week.total),material:null})}}><IconChevronLeft/>{tr('工单追踪|Order trace')}</button>
      <button onClick={exportTrace} title={tr('导出报工记录|Export trial log')}><IconDownload/>CSV</button></div>
    <div className="traceHero">
      <div><b>{tr(row.label)}</b><code>{b.id}</code></div>
      {s.material.snapshot&&<small>{tr('按派车时的排版核对|Layout at dispatch')}</small>}
      <p>{b.source} → {b.lot} → {b.order}</p>
      <div><span>{row.material}</span><code>{row.size} mm</code></div>
    </div>
    <div className="blankChoice">
      <select value={s.selected} aria-label={tr('追溯总成|Trace assembly')} onChange={e=>material(+e.target.value,'',0,b.unit)}>{parts.map((v,j)=><option value={j} key={j}>{tr(v)}</option>)}</select>
      <select value={row.id} aria-label={tr('追溯图号|Trace part')} onChange={e=>material(s.selected,e.target.value,0,b.unit)}>{b.rows.map(v=><option key={v.id} value={v.id}>{tr(v.label)} · {v.id}</option>)}</select>
    </div>
    <div className="blankChoice">
      <select value={first} aria-label={tr('首台工单|First order')} onChange={e=>material(s.selected,row.id,s.occurrence,+e.target.value)}>{Array.from({length:s.week.total},(_,i)=><option key={i} value={i+1}>{tr('起始|From')} {codeOf(i+1)}</option>)}</select>
      <select value={s.occurrence} aria-label={tr('实物编号|Piece ID')} onChange={e=>material(s.selected,row.id,+e.target.value,first)}>{Array.from({length:Math.max(row.qty,s.occurrence+1,batch?.boards.flatMap(v=>v.items).filter(a=>a.row.id===row.id).length||0)},(_,i)=><option value={i} key={i}>{instanceId(row,i)}</option>)}</select>
    </div>
    {load&&<div className="dispatchLine"><IconTruckDelivery/>AGV {load.vehicle} · {tr(load.op===6?'下料加工 → 焊接|Prep → Weld':'焊接 → 机加|Weld → Mill')} · {tr('班次回放|Shift')}</div>}
    {b.valid&&!b.linked&&<div className="pieceHold">
      <p className="footnote">{tr('加工或拣选报工后自动派车。待签收件暂缓齐套，确认配送后解除。|Prep or picking dispatches an AGV. Confirm receipt to clear the kit hold.')}</p>
      <div className="lineText">{tr('七日预计完工|7-day output')}<code>{s.week.output} / {s.week.total}</code></div>
      {hold&&<p className="footnote">{tr(s.p.skip?'缺料 · 齐套先装|Missing · ready first':'缺料模拟 · 按台序等待|Missing · FIFO wait')}　{hold.serial}</p>}
      <div className="choices">
        <button disabled={!hold&&done===events.length} onClick={()=>ctx.edit({hold:hold?null:{serial:b.serial,unit:b.unit,index:row.index,source:b.source,first:b.first,drawing:row.id,i:s.occurrence}})}>
          {tr(hold?'补齐缺件|Release held part':'模拟本件缺料|Hold this part')}</button>
        <button onClick={()=>ctx.go(2,3)}>{tr('核验交期影响|Check deadline')}</button>
      </div>
    </div>}
    <div className="choices"><button onClick={()=>{set({unit:Math.min(s.week.total,b.unit)});inspectPart(row.index,row,s.occurrence)}}>{tr('装配位置|View part')}</button>
      {b.valid&&part&&<button onClick={()=>ctx.followPlate(b)}>{tr('跟随本件生产|Follow this part')}</button>}
      {b.linked&&<button onClick={()=>ctx.followOrder(b.linked)}>{tr('追踪关联工单|Track linked order')}</button>}
      {!b.linked&&row.outline&&<button onClick={()=>{set({unit:first});prepare(row,s.occurrence)}}>{tr('定位套料图|Locate on sheet')}</button>}</div>
    <StockPanel ctx={ctx}/>
    {board&&<details><summary>{tr('原板收支|Sheet balance')} · {board.items.length} {tr('件|pcs')}</summary>
      <div className="sheetMini"><svg viewBox={'0 0 '+batch.w+' '+batch.h} role="img" aria-label={tr('同板零件|Sheet siblings')}>
        <rect width={batch.w} height={batch.h} fill="#1c313b"/>
        <rect x={batch.w-board.strip} width={board.strip} height={batch.h} fill="#366c64"/>
        {board.items.map(a=><polygon key={a.id} points={a.poly.join(' ')} fill={part.id===a.id?'#77f5d2':'#7193a8'} onClick={()=>material(row.index,a.row.id,a.i,first)}><title>{a.id}</title></polygon>)}
      </svg></div>
      <div className="lineText">{tr('原板 / 零件净重|Stock / parts')}<code>{kg(b.gross)} / {kg(board.kg)}</code></div>
      <div className="lineText">{tr('整幅余料 / 边角及损耗|Strip / other')}<code>{kg(b.remnant)} / {kg(b.loss)}</code></div>
      <div className="lineText">{tr('待分拣 / 已入库余料|Unsorted / stored strip')}<code>{b.unpicked} / {kg(done>=2&&!b.reused?b.remnant:0)}</code></div>
      <div className="traceSiblings">{board.items.map(a=><button key={a.id} aria-pressed={part.id===a.id} onClick={()=>material(row.index,a.row.id,a.i,first)}>{a.id}{b.progress(a).issued&&<IconCheck/>}</button>)}</div>
      <p className="footnote">{b.program}　·　{tr('同板共用领料和切割记录|Shared sheet issue and cut')}</p>
    </details>}
    <div className="sub">{tr('模拟报工|Trial log')}<code>{done} / {events.length}</code></div>
    {!b.valid?<p className="notice warn">{tr('超出工单范围或排版不完整，请检查首台和原板。|Check order range and stock size.')}</p>:<>
      <div className="traceNext"><button disabled={!b.undoable} onClick={()=>move(true)} title={tr('撤回上次报工|Undo report')}><IconArrowBackUp/></button>
        <button disabled={queue||blocked||b.blocked||done===events.length} onClick={()=>move(false)}>{b.blocked?tr('请查看关联工单|See linked order'):queue?tr('请先签收前一趟|Receive previous trip first'):blocked?tr('等待补料|Waiting for part'):done<events.length?tr('确认|Log')+' · '+tr(b.current.label):tr('已绑定|Fitted')+' '+b.order}<IconCheck/></button></div>
      <div className="eventTrail">{events.map((v,i)=><button key={v.where} className={i<done?'recorded':i===done?'next':''} aria-pressed={s.viewed===v} onClick={()=>set({material:{...s.material,event:i},node:b.indexFor(v.step),locate:!s.locate})}>
        <i/>{tr(v.label)}<small>{v.where} · {v.owner}</small></button>)}</div>
      <p className="footnote">{tr('点选节点查看对应区域。仅记录本次模拟，来源为示意，不代表现场实绩。|Select a node to locate the area. Trial events only. Sources are illustrative.')}</p>
    </>}
    <div className="lineText">{tr('预计齐套 / 装机|Forecast ready / fit')}<code>{ready?dateOf(ready.d):'7d+'} / {fit?dateOf(fit.d):'7d+'}</code></div>
  </section>
}
