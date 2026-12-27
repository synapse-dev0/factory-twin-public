// A pilot is not an engineering release. Preserve both histories when the
// approved drawing is promoted, even if the old traveller has already started.
import {programs,recordOf,batchOf} from './projectPlan.js'
import {taskKey} from './engineeringProjects.js'
import {orderBy,pilotId,complete,activeOrders,replaceOrder} from './factoryOrders.js'
import {permitClose} from './projectControl.js'

export const serialFor=(i,n)=>['RD','ES','EM'][i]+'-'+String(n).padStart(4,'0')
export function relatedWork(e,i){
  return activeOrders(e).filter(o=>o.i===i&&o.doc===programs[i].doc&&
    ['sheet','release'].includes(o.origin)&&!complete(o))
}
export const inScope=(o,r)=>!r.batch||r.batch===2&&o.machineNo>=r.firstSerial
export const dispositions=['隔离待处理|Quarantine','返工后复验|Rework & reinspect','报废重制|Scrap & remake']
export function canRework(affected,pilot){
  return !!pilot&&affected.length>0&&affected.every(o=>o.dispatched&&!o.hold&&
    o.file.source===pilot.file.source&&o.material===pilot.material&&o.thick===pilot.thick&&
    o.part?.size===pilot.part?.size&&o.route.some(s=>s.code==='QC'||s.code==='GATE'))
}
export function syncScope(e,i){
  const r=recordOf(e,i)
  const active=r.phase!=='draft'&&!r.rollout
  for(const o of relatedWork(e,i)){
    const quarantine=active&&inScope(o,r)?programs[i].id:null
    if((o.quarantine||null)!==quarantine)e=replaceOrder(e,{...o,quarantine})
  }
  return e
}
export function seriesAction(e,i,action,data){
  const r=recordOf(e,i),key=taskKey(i,programs[i].job)
  const pilot=orderBy(e,pilotId(i,r))
  if(r.phase!=='closed'||r.rollout||r.revision!==data.revision||!permitClose(pilot,r))return e
  const affected=relatedWork(e,i).filter(o=>inScope(o,r))
  if((action==='disposition'?data.id:r.disposition)===1&&!canRework(affected,pilot))return e
  const scope=affected.map(o=>o.id).join(',')
  if(action==='disposition'&&Number.isInteger(data.id)&&dispositions[data.id]){
    return {...e,programs:{...e.programs,[i]:{...r,disposition:data.id,scope}}}
  }
  if(action!=='introduce'||affected.length&&(r.scope!==scope||r.disposition==null))return e
  const file=pilot.file,prior=e.projects?.[key],last=e.inbox?.[key]
  if((prior?.version||0)>r.revision||(last?.version||0)>r.revision)return e
  const version=Math.max(r.revision,(last?.version||0)+1,(prior?.version||0)+1)
  const machineNo=r.batch===2?r.firstSerial:r.batch?Math.max(1,...relatedWork(e,i).map(o=>o.machineNo||1))+1:1
  const serial=serialFor(i,machineNo),orderId=key+'/R'+version
  if(orderBy(e,orderId))return e
  const rollout={key,version,orderId,serial,machineNo,project:pilot.project,pilot:pilot.id,lot:batchOf(i,r),
    scope,disposition:r.disposition,report:pilot.inspection.serial}
  const study=pilot.robotReports?.filter(a=>a.code==='WELD').at(-1)||file.robotReport
  const signed={...file,pilot:undefined,checked:file.checked|16,version,iteration:0,rollout,
    robotReport:study&&{...study,version},holdRef:undefined,issueId:undefined}
  const packet={...signed,doc:pilot.doc,size:pilot.part?.size,thick:pilot.thick,ack:false}
  for(const o of affected)e=replaceOrder(e,{...o,cancelled:true,quarantine:null,replaced:orderId,disposition:r.disposition})
  const state={...r,rollout,history:['R'+version+' · 已签发量产版 · '+serial+'|R'+version+' · Production release · '+serial,...r.history]}
  return {...e,projects:{...e.projects,[key]:signed},inbox:{...e.inbox,[key]:packet},
    programs:{...e.programs,[i]:state},releases:[...e.releases||[],rollout]}
}
export function lineage(e,o){
  const ref=o.file.rollout
  const origin=o.origin==='pilot'?o.id:ref?.pilot
  const project=o.project||ref?.project
  return {origin,project,order:o.order||o.id,machine:o.machine||o.id,doc:o.doc,version:o.version,
    packet:o.packet,parts:o.pieces,installed:!!complete(o),history:o.history}
}
