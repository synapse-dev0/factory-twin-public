// Plant demand is keyed by released drawing + revision. Trial drawings never
// enter this queue. Until dispatch, recheck every package against live WIP.
import {plantRequest,shopUnits,colors,requestId,packetName,packageCut,recordSheet,availablePlates} from './mixedCut.js'
import {taskKey,studyProject} from './engineeringProjects.js'
import {blankForNC} from './processPlan.js'
import {dateOf} from './horizon.js'

const releases=e=>Object.values(e.factory?.orders||{}).filter(o=>o.origin==='release'&&!o.cancelled)
const keyFor=l=>l.releaseId||taskKey(l.file.model,l.file.job)+'/R'+l.version
const waiting=(e,o)=>{
  const prior=e.factory?.orders?.[o.file.holdRef||o.file.issueId]
  return !o.quarantine&&!o.dispatched&&!o.hold&&!o.cancelled&&o.file.source===0&&!o.verifyAt&&(!prior?.hold||prior.cancelled)
}
export function cutConflict(e,batch){
  for(const l of batch.lines){
    const signed=e.inbox?.[taskKey(l.file.model,l.file.job)]
    const order=e.factory?.orders?.[keyFor(l)]
    if(l.repair){
      const original=e.factory?.orders?.[l.repair.id]
      if(!original?.pieces[l.repair.n]?.scrap||original.cancelled||original.quarantine||original.version!==l.version)
        return [l,'补切需求已失效|Re-cut request expired']
      continue
    }
    const kept=order&&!order.cancelled&&!order.quarantine&&order.version===l.version&&
      e.releases?.some(r=>r.key===taskKey(l.file.model,l.file.job)&&r.machineNo>order.machineNo&&r.version>order.version)
    if(l.accepted&&!kept&&(signed?.version!==l.version||!signed?.ack||order?.cancelled&&!order.replaced))
      return [l,'工艺已换版，重新载入并校验|Revision changed. Reload and verify']
    if(l.replenish||l.unit===4)continue
    if(l.accepted&&(!order||!waiting(e,order)))return [l,'已派工或暂停，请刷新需求|Already assigned or held. Refresh demand']
    if(!l.accepted&&releases(e).some(o=>o.i===l.file.model&&o.doc===l.part.id))
      return [l,'已有签收版本，请刷新需求|Release received. Refresh demand']
  }
  return null
}
import {inventory} from './supplyLedger.js'
export {stockBook} from './supplyLedger.js'
export function productionRequest(e,params,week){
  const c=e.cutting
  if(c?.layout)return c.request
  const base=c?.request||plantRequest(e,params,week,shopUnits)
  const orders=releases(e),lines=[],seen=new Set()
  const add=(o,template)=>{
    if(seen.has(o.id)||!waiting(e,o))return
    const r=blankForNC(studyProject(o.file,{...params,...o.params}))
    if(!r.row?.outline)return
    const unit=template?.unit??100+Object.keys(e.factory.orders).indexOf(o.id)
    const due=o.due||1
    lines.push({unit,file:o.file,order:template?.order||o.id,releaseId:o.id,part:r.part,row:r.row,
      source:r.source,version:o.version,accepted:true,qty:o.qty,due,need:dateOf(due),color:colors[(unit-1)%colors.length]})
    seen.add(o.id)
  }
  for(const line of base.lines){
    if(line.repair){
      const old=e.factory?.orders?.[line.repair.id]
      if(old&&!old.cancelled&&old.pieces[line.repair.n]?.scrap)lines.push(line)
      continue
    }
    if(line.replenish||line.unit===4){
      lines.push(plantRequest(e,params,week,[line.unit]).lines[0])
      continue
    }
    const o=orders.find(o=>o.doc===line.part.id&&o.i===line.file.model)
    if(o)add(o,line)
    else if(!line.accepted)lines.push(line)
  }
  for(const o of orders)add(o)
  lines.sort((a,b)=>Number(!!b.repair)-Number(!!a.repair)||Number(b.accepted)-Number(a.accepted))
  const first=lines[0]
  return {...base,lines,inventory:inventory(e,null,false),material:first?.part.material,thick:first?.row.dims[2]}
}
export function submitCut(e,layout){
  const batch=layout.batch
  if(cutConflict(e,batch)||e.cutting?.started)return e
  if(e.cutting?.request&&e.cutting.request.id!==batch.id)return e
  if(!e.cutting?.layout){
    const available=availablePlates({...batch,inventory:inventory(e,null,false)}).find(s=>s.stock===layout.cfg.stock)
    if(!available||available.qty<layout.boards.length)return e
  }
  const state=e.cutting?.layout?e.cutting:{request:batch.sourceRequest||batch,rev:e.cutting?.rev||0}
  const cutting=packageCut(state,layout)
  return cutting?.layout===layout?{...e,cutting}:e
}
export function refreshDemand(e){
  const c=e.cutting
  if(!c?.layout||c.started)return e
  return {...e,cutting:{request:{...c.request,sourceRequest:undefined,lines:[...c.request.lines,...c.remaining]},rev:c.rev}}
}
export function nextDemand(e,params,week){
  const c=e.cutting
  if(!c?.closed)return e
  const seq=c.request.seq+1
  const request=c.remaining.length?{seq,id:requestId(seq),carriedFrom:c.request.id,lines:c.remaining}:plantRequest(e,params,week,shopUnits,seq)
  return {...e,cutHistory:[...(e.cutHistory||[]),c],cutting:{request}}
}
export function cutStamp(layout){
  return JSON.stringify([layout.batch.id,layout.batch.lines.map(l=>[l.order,l.releaseId,l.version,l.qty,l.row.outline,l.row.holes]),layout.stock.id,layout.w,layout.h,layout.cfg])
}
export function reworkLine(c,a){
  const l=a.line
  const repair=l.repair||{id:packetName(c)+'/'+l.order,n:a.copy,slot:a.i,order:l.order}
  return {...l,repair,order:'RC-'+c.request.seq+'-'+(a.i+1),unit:100000+c.request.seq*1000+a.i,qty:1,due:1,need:dateOf(1)}
}

// Keep rejected blanks tied to the original traveller, including repeat failures.
export function reportCut(c,board,u,rejected=[]){
  const done=recordSheet(c,board,u)
  if(done===c)return c
  const failed=board.items.filter(a=>rejected.includes(a.i))
  if(!failed.length)return done
  return {...done,rejects:[...(c.rejects||[]),...failed.map(a=>a.i)],
    remaining:[...failed.map(a=>reworkLine(c,a)),...c.remaining]}
}
export const traceId=(c,l)=>l.repair?.id||packetName(c)+'/'+l.order

// A lost blank discovered downstream returns to its own traveller. Keep
// completed pieces at their operation and repeat inspections on the new blank.
export function requestReCut(e,o,n,params){
  const p=o?.pieces[n],step=o?.route[o.cursor]
  if(!o?.dispatched||o.file.source!==0||!p||p.cursor!==o.cursor||o.hold||o.recheck||o.cancelled||o.quarantine||
    !['CUT','SORT','PREP','MILL','WELD','BUF','QC','PAINT'].includes(step?.code))return e
  const c=e.cutting||{request:{seq:0,lines:[]}}
  const sheet=o.origin==='sheet'
  if(sheet&&step.code==='CUT')return e
  let a=sheet&&o.layout.boards[p.sheet]?.items.find(a=>a.line.order===o.order&&a.copy===n)
  if(!sheet){
    const r=blankForNC(studyProject(o.file,{...params,...o.params}))
    if(!r.row?.outline)return e
    a={i:n,line:{file:o.file,part:r.part,row:r.row,source:0,version:o.version,accepted:true,color:colors[o.i]}}
  }
  if(!a)return e
  const unit=200000+Object.keys(e.factory.orders).indexOf(o.id)*100+n
  const line={...a.line,qty:1,order:'RC-'+c.request.seq+'-'+unit,unit,due:1,need:dateOf(1),
    repair:{id:o.id,n,order:o.order||o.id,slot:a.i,operation:step.code}}
  const pieces=o.pieces.map(q=>q===p?{...p,scrap:true}:q)
  const history=[{step:'SCRAP',message:'缺件补切 · '+step.label.split('|')[0]+'|Replacement at '+step.code,n:o.history.length+1},...o.history]
  const held={...o,pieces,history,hold:{code:step.code,recut:true,owner:4,version:o.version}}
  const cutting=c.layout?{...c,remaining:[line,...c.remaining]}:
    {request:{...c.request,lines:[line,...c.request.lines],seq:c.request.seq+1,id:requestId(c.request.seq+1)}}
  return {...e,cutting,factory:{...e.factory,orders:{...e.factory.orders,[o.id]:held}}}
}
