import {kitFor,adjustStock,travellerStock} from './supplyLedger.js'
import {windowChanged,overBudget} from './projectControl.js'
import {seriesAction,syncScope} from './productionLink.js'
import {inspectPilot,permitClose,windowsPM,readyToReport} from './projectControl.js'
import {holdEquipment,automationTask,deliverStudy,setupFor} from './automationFlow.js'
import {goal,program,suggested} from './weldStudy.js'
import {processCard} from './processReview.js'
import {processPlan} from './processPlan.js'
import {taskKey,projectOf,chooseJob,signProject,needed,done,studyProject,dependencies} from './engineeringProjects.js'
import {parameters} from './partParameters.js'
import {programs,schedule,recordOf,programInfo,pmChange,departmentsPM} from './projectPlan.js'
import {cutConflict,requestReCut} from './cutFlow.js'
import {createOrder,orderBy,replaceOrder,dispatchOrder,advanceOrder,pilotId,pilotOrder,currentStep,complete,runThrough,stopOrder,resolveOrder,recordBatch} from './factoryOrders.js'
import {scheduleLoad} from './sharedLoad.js'
import {defaults} from './simulation.js'

const keyFor=i=>taskKey(i,programs[i].job)
const select=(e,i)=>chooseJob(e,i,programs[i].job)
const put=(e,i,p)=>({...e,pilots:{...e.pilots,[keyFor(i)]:p}})
const save=(e,i,r)=>({...e,programs:{...e.programs,[i]:r}})
function remove(e,i){
  const pilots={...e.pilots},pilotInbox={...e.pilotInbox}
  delete pilots[keyFor(i)];delete pilotInbox[keyFor(i)]
  return {...e,pilots,pilotInbox}
}
function note(r,text){
  return {...r,history:[text.split('|').map(t=>'R'+r.revision+' · '+t).join('|'),...r.history].slice(0,36)}
}
export function canCheck(r,i,k){
  const plan=schedule(i,r)
  if(r.phase!=='assigned'||!plan.missing.includes(k))return false
  return plan.rows.find(row=>row.id===k).deps.every(n=>r.evidence.includes(n))
}
function assign(e,i,params){
  const info=programInfo(i,e,params),{from,to,base,thick,massChange}=info
  const old=info.file.p
  let p={...old,rollout:undefined,pilot:info.id}
  if(i===2&&thick!==info.file.thick){
    const spec=[...parameters(info.file.part).original]
    spec[2]=thick
    p={...p,spec,checked:0,version:old.version+Number(done(old,4)),reinforced:false,nc:null,ncReport:null,robotReport:null}
  }
  // A pilot always has a dedicated approval. Do not revoke an existing production release.
  p.checked&=15
  if(!p.robotReport||p.robotReport.version!==Math.max(old.version,recordOf(e,i).revision))p.checked&=~8
  const part=info.file.part
  if(!p.source&&!p.nc&&part)p.nc={qty:part.qty}
  const input={from,to,base,thick,massChange}
  const r=recordOf(pmChange(e,i,'assign',{input}),i)
  p.version=Math.max(r.revision,p.version)
  const next=save(put(e,i,p),i,{...r,revision:p.version,source:p.source})
  return syncEvidence(next,i,params)
}
function syncEvidence(e,i,params){
  const p=e.pilots?.[keyFor(i)],r=recordOf(e,i)
  if(!p||!['assigned','review'].includes(r.phase))return e
  const file=studyProject(p,params)
  const required=needed(p).filter(k=>k!==4)
  const evidence=required.filter(k=>done(p,k))
  if(p.source===2){
    required.push(1)
    if(r.evidence.includes(1)&&done(p,0))evidence.push(1)
  }
  if(r.evidence.includes(4)){
    const kit=kitFor(e,i,params)
    if(!kit.short&&r.kit&&!r.toolBusy&&r.kit.key===kit.key&&r.kit?.stock===kit.stock&&r.kit.qty===kit.qty)evidence.push(4)
  }
  const phase=evidence.length===required.length+1?'review':'assigned'
  const results={}
  if(done(p,0))results[0]=[file.part?.id,file.part?.size].filter(Boolean).join(' · ')
  if(p.source===2&&evidence.includes(1))results[1]='FIT · '+file.part?.id
  if(done(p,1))results[1]=p.source?'来料检验要求已确认|Incoming inspection confirmed':
    '单边余量 '+(p.allowance??1)+' mm · '+(p.paired?'双侧协同':'单侧施焊')+
    '|Allowance '+(p.allowance??1)+' mm · '+(p.paired?'Two sides':'Single side')
  if(done(p,1)&&p.source!==2){
    const card=processCard(file,processPlan(file),v=>v.split('|')[0])
    results[1]=results[1].split('|').map(t=>t+' · '+card.seconds+' s · OP × '+card.rows.length).join('|')
  }
  if(done(p,2)&&p.ncReport){
    const nc=p.ncReport.yield.toFixed(1)+'% · '+Math.ceil(p.ncReport.seconds)+' s'
    results[2]='利用率 '+nc+'|Yield '+nc
  }
  if(done(p,3)){
    const study=p.robotReport
    const seconds=study?.seconds??(i===0?600:file.cycle[2])
    const tag=study?.station??(i===0?'SF-W02':file.part.id+'-W01')
    results[3]=(study?'仿真 ':'基准估算 ')+seconds+' s · '+tag+(study?'|Simulation ':'|Baseline estimate ')+seconds+' s · '+tag
  }
  if(evidence.includes(4)){
    const material=file.part?.material?' · '+file.part.material:''
    results[4]='已确认零件备齐'+material+'|Kit confirmed'+material
  }
  const gained=evidence.filter(k=>!r.evidence.includes(k))
  const info=programInfo(i,e,params)
  const input=i===2?{...r.input,thick:file.thick,to:file.thick+' mm',massChange:Number((file.weight/file.thick*file.part.qty*(file.thick-info.base)).toFixed(1))}:r.input
  const simulated=(r.simulated||[]).filter(k=>evidence.includes(k))
  const receipts={}
  for(const k of evidence)receipts[k]=r.evidence.includes(k)&&r.receipts?.[k]||{revision:r.revision,simulated:simulated.includes(k)}
  const cycleRisk=i===0&&(p.source===1||evidence.includes(3)&&(!p.robotReport?.cfg||program(p.robotReport.cfg,true).total>goal))
  let updated={...r,phase,evidence,source:p.source,results,input,cycleRisk,receipts,simulated}
  for(const k of gained){
    const [cn,en]=departmentsPM[k].split('|')
    const [zh,value=zh]=results[k].split('|')
    updated=note(updated,cn+'已反馈 · '+zh+'|'+en+' returned · '+value)
  }
  return save(e,i,updated)
}
function verify(e,i,k,params,data){
  const r=recordOf(e,i)
  if(!canCheck(r,i,k))return e
  if(k===3){
    const task=automationTask(e,{model:i,job:programs[i].job,pilot:i},params)
    if(!task||task.block)return e
    const draft=e.robotDrafts?.[task.key]
    const optimize=data.optimize??(i===0&&data.id==null&&!draft)
    const cfg=optimize?suggested:draft||setupFor(task)
    const next=deliverStudy(e,task,cfg,params)
    if(next===e)return save(e,i,note(r,'轨迹未通过，进入自动化工程部复核|Review the failed path in automation'))
    return syncEvidence(next,i,params)
  }
  if(k===1&&r.source===2)return syncEvidence(save(e,i,{...note(r,'试装基准已核对|Test fit checked'),evidence:[...r.evidence,1]}),i,params)
  if(k===4){
    const kit=kitFor(e,i,params)
    if(!kit||kit.short||r.toolBusy)return e
    return syncEvidence(save(e,i,{...note(r,'制造办公室确认备料|Plant kit confirmed'),kit,evidence:[...r.evidence,4]}),i,params)
  }
  const focused=select(e,i)
  const p=projectOf(focused)
  if(dependencies(p,k).length)return e
  const next=signProject(focused,k,params)
  if(!done(projectOf(next),k))return save(e,i,note(r,'校验未通过，请进入专业工作台调整|Check failed. Open the department workbench.'))
  return syncEvidence(next,i,params)
}
function release(e,i,params){
  const r=recordOf(e,i)
  if(r.guided&&!r.window||r.stale||overBudget(r)||kitFor(e,i,params)?.short)return e
  if(recordOf(e,i).phase!=='review'||i===0&&recordOf(e,i).source===1)return e
  const signed=done(e.pilots[keyFor(i)],4)?e:signProject(select(e,i),4,params)
  if(!signed.pilotInbox?.[keyFor(i)])return e
  return pmChange(signed,i,'send')
}
function invalidate(e,i,old,p,params){
  const r=recordOf(e,i)
  if(!p||!old||['closed','draft'].includes(r.phase))return e
  // Keep the old plant snapshot and its log for traceability, never silently
  // replace an in-progress work order with the latest engineering geometry.
  const order=orderBy(e,pilotId(i,r))
  if(order)e=replaceOrder(e,{...order,cancelled:true})
  const revision=Math.max(r.revision+1,p.version)
  const pilotInbox={...e.pilotInbox};delete pilotInbox[keyFor(i)]
  const evidence=r.evidence.filter(k=>k===4?done(p,0)&&p.source===old.source:done(p,k))
  const state=note({...r,revision,evidence,phase:'assigned',deviation:null,actual:null,approved:null,blocked:false,inspection:null,owner:null,problem:null,window:null,capacityDelay:0},
    order?.dispatched?'旧版在制品已隔离，重新验证|Previous WIP quarantined. Revalidate.':'变更影响项重新验证|Affected checks reopened')
  return syncEvidence(save(put({...e,pilotInbox},i,{...p,checked:p.checked&15,version:revision}),i,state),i,params)
}
export function projectAction(e,i,action,data={},params=defaults){
  const r=recordOf(e,i),id=pilotId(i,r),key=keyFor(i),order=orderBy(e,id)
  if(action==='guide'&&i===2&&r.phase==='draft'&&!r.guided){
    const seed=factoryAction(e,'','seed',{},params)
    const file=projectOf(e,i,programs[i].job)
    let demo=seed
    if(!e.inbox?.[key]&&!e.projects?.[key]&&!orderBy(e,key+'/R1')){
      // A separate issued example. Never replace an operator's active drawing.
      const prior={...file,checked:31,ack:true,doc:programs[i].doc,thick:studyProject(file,params).thick}
      demo={...seed,projects:{...seed.projects,[key]:prior},inbox:{...seed.inbox,[key]:prior}}
    }
    return save(demo,i,{...r,guided:true})
  }
  if(action==='introduce'||action==='disposition')return seriesAction(e,i,action,data)
  if(action==='renest'&&r.phase==='assigned'&&data.revision===r.revision&&r.evidence.includes(2)){
    const kit=kitFor(e,i,params)
    if(!kit?.key||!kit.short)return e
    const file=e.pilots[key]
    const updated=put(e,i,{...file,ncReport:null,checked:file.checked&~20})
    const next={...r,kit:null,evidence:r.evidence.filter(n=>n!==2&&n!==4),window:null,stale:false}
    return syncEvidence(save(updated,i,note(next,'板幅缺货，退回套料复核|Stock shortage · reopen nesting')),i,params)
  }
  if(action==='supply'&&['assigned','review'].includes(r.phase)&&data.revision===r.revision){
    const kit=kitFor(e,i,params)
    if(!kit)return e
    const tool=data.mode==='tool'
    const receive=data.mode==='receive'
    if(!tool&&!['short','receive'].includes(data.mode))return e
    if(!tool&&receive!==!!kit.short)return e
    if(!tool&&kit.key)e=adjustStock(e,kit,receive?kit.short:-kit.available)
    const next={...r,toolBusy:tool?!r.toolBusy:r.toolBusy,absent:!kit.key&&!tool?!receive:r.absent,
      evidence:r.evidence.filter(n=>n!==4),phase:'assigned',kit:null,
      window:receive?null:r.window,stale:receive?false:r.stale,
      supplyDays:(r.supplyDays||0)+(receive?1:0)}
    return syncEvidence(save(e,i,note(next,tool?'工装状态已更新|Tool availability changed':receive?'模拟调拨到货 · +1 天|Transfer received · +1 day':'缺料 · 需重新备料|Shortage · recheck kit')),i,params)
  }
  if(action==='forecast'&&r.phase==='draft'){
    const preview=assign(e,i,params)
    const forecast=windowsPM(preview,i,params)[0]
    return save(e,i,{...r,forecast,capacityDelay:forecast.days})
  }
  if(action==='assign'&&r.phase==='draft'){
    const next=assign(e,i,params)
    if(!r.guided)return next
    const kit=kitFor(next,i,params)
    return kit&&!kit.short?projectAction(next,i,'supply',{mode:'short',revision:recordOf(next,i).revision},params):next
  }
  if(action==='check'){
    if(data.revision!=null&&data.revision!==r.revision)return e
    const ids=data.id==null?schedule(i,r).missing:[data.id]
    return ids.reduce((o,k)=>{
      const next=verify(o,i,k,params,data),result=recordOf(next,i)
      if(!result.evidence.includes(k)||recordOf(o,i).evidence.includes(k))return next
      const simulated=!data.manual
      return save(next,i,{...result,simulated:simulated?[...result.simulated,k]:result.simulated,
        receipts:{...result.receipts,[k]:{revision:result.revision,simulated}}})
    },e)
  }
  if(action==='window'){
    if(!['assigned','review','sent','received'].includes(r.phase)||!Number.isInteger(data.choice)||!r.evidence.includes(0))return e
    const window=windowsPM(e,i,params)[data.choice]
    if(!window||data.revision!==r.revision||window.cost+schedule(i,r).cost>r.cap)return e
    const next=save(e,i,note({...r,window,stale:false,capacityDelay:window.days},
      '制造办公室确认 · '+window.label.split('|')[0]+'|Office confirmed · '+window.label.split('|')[1]))
    const updated=order?replaceOrder(next,{...order,priority:data.choice===1,defer:data.choice===3?1:0}):next
    const factory=updated.factory||{}
    const normalPolicy=factory.normalPolicy??factory.policy??0
    return {...updated,factory:{...factory,normalPolicy,policy:window.policy}}
  }
  if(['accept','start'].includes(action)&&(r.stale||overBudget(r)||kitFor(e,i,params)?.short))return e
  if(action==='send')return release(e,i,params)
  if(action==='accept'&&r.phase==='sent'){
    const pack=e.pilotInbox?.[key]
    if(!pack||pack.version!==r.revision)return e
    const next=pmChange({...e,pilotInbox:{...e.pilotInbox,[key]:{...pack,ack:true}}},i,'accept')
    return replaceOrder(next,pilotOrder(next,i,params))
  }
  if(action==='start'&&r.phase==='received'){
    const next=dispatchOrder(e,id)
    return orderBy(next,id)?.dispatched?pmChange(next,i,'start'):e
  }
  if(action==='close'&&!permitClose(order,r))return e
  if(action==='report'){
    if(!readyToReport(order)||order.version!==r.revision||data.order!=null&&data.order!==id)return e
    if(!order||order.hold||order.recheck||order.cancelled||r.phase!=='trial'||!(data.progress>=1))return e
    const ready=runThrough(order,order.route.length-1)
    if(currentStep(ready)?.code!=='FIT')return e
    if(ready.recheck||currentStep(ready)?.control)return e
    const inspection=inspectPilot(ready,r,data,params)
    inspection.fast=order.cursor<order.route.length-1
    const traced={...ready,inspection}
    let finished=inspection.pass?replaceOrder(e,runThrough(traced)):stopOrder(replaceOrder(e,traced),id)
    if(!inspection.pass){
      const failed=orderBy(finished,id)
      finished=replaceOrder(finished,{...failed,hold:{...failed.hold,owner:inspection.owner,problem:inspection.problem}})
    }
    const day=Number.isInteger(data.day)&&data.day>schedule(i,r).rows.find(a=>a.id===6).start&&data.day<=120?data.day:null
    return pmChange(finished,i,'report',{progress:1,inspection,day})
  }
  if(action==='return'||action==='correct'){
    const next=pmChange(e,i,action,data)
    if(next===e)return e
    const back=recordOf(next,i),p=e.pilots[key]
    let updated=order?replaceOrder(next,{...order,cancelled:true}):next
    const pilotInbox={...updated.pilotInbox};delete pilotInbox[key]
    const checked=back.evidence.filter(k=>k!==4).reduce((mask,k)=>mask|(1<<k),0)
    updated=put({...updated,pilotInbox},i,{...p,checked,robotReport:checked&8?p.robotReport:null,returned:data.id??r.inspection?.owner??1,version:back.revision,ncReport:checked&4?p.ncReport:null})
    return syncEvidence(updated,i,params)
  }
  const next=pmChange(e,i,action,data)
  if(action==='close'&&next!==e){
    const pilots={...next.pilots};delete pilots[key]
    return {...next,pilots}
  }
  if(next!==e&&['restart','replan'].includes(action))return remove(next,i)
  return next
}
// All professional workbenches and the accelerated exercise use the same
// drawing gates. Ordinary released production drawings stay separate from pilots.
export function reconcile(old,e,params=defaults){
  if(old===e)return e
  if(old.cutting!==e.cutting&&e.cutting?.started&&!old.cutting?.started&&cutConflict(e,e.cutting.request))
    return {...e,cutting:old.cutting}
  if(old.cutting!==e.cutting)e=recordBatch(e,old.cutting,params)
  if(old.inbox!==e.inbox)for(const [key,file] of Object.entries(e.inbox||{})){
    if(file.ack&&!old.inbox?.[key]?.ack){
      const order=createOrder(file,params,file.rollout?{project:file.rollout.project,
        ...(file.rollout.disposition===1&&file.rollout.scope?{priorOrder:file.rollout.scope.split(',')[0],verifyAt:file.source?'GATE':'QC',verifyOwner:1}:{})}:{})
      if(!orderBy(e,order.id)){
        for(const prior of Object.values(e.factory?.orders||{})){
          if(!file.rollout&&prior.origin==='release'&&!prior.cancelled&&!prior.dispatched&&prior.doc===order.doc&&prior.i===order.i&&prior.version<order.version)
            e=replaceOrder(e,{...prior,cancelled:true,replaced:order.id})
        }
        e=replaceOrder(e,order)
      }
    }
  }
  for(const {model:i} of programs){
    const key=keyFor(i),before=old.pilots?.[key],after=e.pilots?.[key]
    if(!before||!after||after===before||recordOf(old,i)!==recordOf(e,i))continue
    const r=recordOf(e,i)
    // A legacy desk can sign a generic motion check without a trajectory.
    // Run the same simulation and mark its provenance, or leave the gate open.
    if(!done(before,3)&&done(after,3)&&!after.robotReport&&r.phase==='assigned'){
      const unsigned=put(e,i,{...after,checked:after.checked&~8})
      e=projectAction(unsigned,i,'check',{id:3,optimize:false},params)
    }else if(after.checked&16&&r.phase==='review')e=release(e,i,params)
    else if((before.checked&~after.checked)!==0||after.spec!==before.spec||after.version!==before.version||after.source!==before.source)
      e=invalidate(e,i,before,after,params)
    else e=syncEvidence(e,i,params)
  }
  if((old.factory!==e.factory||old.programs!==e.programs)&&e.programs)
    for(const i of Object.keys(e.programs))e=syncScope(e,Number(i))
  // Reprice only when the queue or an engineering snapshot changes. Never
  // overwrite the approved window: it is the comparison point for the office.
  if(e.programs&&(old.factory!==e.factory||old.pilots!==e.pilots||old.programs!==e.programs)){
    for(const key of Object.keys(e.programs)){
      const i=Number(key),r=recordOf(e,i)
      if(!['assigned','review','sent','received'].includes(r.phase)||!e.pilots?.[keyFor(i)]||!r.evidence.includes(0))continue
      const live=windowsPM(e,i,params)[r.window?.choice??0]
      const stale=!!r.window&&(windowChanged(r.window,live)||(e.factory?.policy||0)!==r.window.policy)
      if(stale!==!!r.stale||live.days!==r.capacityDelay||stale&&windowChanged(r.live,live))
        e=save(e,i,{...r,live,stale,capacityDelay:live.days})
    }
  }
  if(old.factory!==e.factory&&e.programs){
    const load=scheduleLoad(e.factory)
    for(const o of load.orders){
      if(o.origin!=='pilot')continue
      const r=recordOf(e,o.i),item=load.results[o.id]
      if(!['received','trial'].includes(r.phase)||pilotId(o.i,r)!==o.id)continue
      const capacityDelay=item.paused?r.capacityDelay||0:Math.max(o.defer||0,item.finish-3-(r.retests||0))
      const problem=o.hold||o.recheck?currentStep(o)?.label:null
      const owner=o.hold?.owner??(o.recheck?o.corrections?.at(-1)?.owner:null)
      if(r.capacityDelay!==capacityDelay||!!r.blocked!==!!item.paused||r.problem!==problem||r.owner!==owner)
        e=save(e,o.i,{...r,capacityDelay,blocked:!!item.paused,problem,owner})
    }
  }
  return e
}
export function factoryAction(e,id,action,data={},params=defaults){
  const o=orderBy(e,id)
  if(action==='seed'){
    for(const i of [0,1,2]){
      const key=['RD-S01','ES-S01','EM-S01'][i]
      if(orderBy(e,key))continue
      const file=projectOf({},i,programs[i].job)
      const order=createOrder({...file,checked:i===1?17:31},params,{id:key,origin:'sample',due:[3,1,2][i]})
      e=replaceOrder(e,order)
    }
    return e
  }
  if(action==='policy'){
    if(![0,1,2].includes(data.mode)||data.mode===(e.factory?.policy||0))return e
    const prior=scheduleLoad(e.factory)
    if(prior.orders.length===prior.blocked)return e
    // Preserve the forecast at the time of adoption, not the shrinking
    // workload left in the queue after shop-floor reports.
    const snapshot=({mode,late,delay,cost},received)=>({mode,late,delay,cost,received})
    const before=snapshot(prior,data.receipts?.[0])
    const after=snapshot(scheduleLoad(e.factory,data.mode),data.receipts?.[1])
    return {...e,factory:{...e.factory,policy:data.mode,normalPolicy:data.mode,lastPlan:{before,after}}}
  }
  if(action==='adopt'||action==='waiver'){
    const w=e.weldCase,prior=e.factory?.weld
    if(!w?.report||!w.dispatched||!w.packet||prior?.revision>=w.revision||data.revision!==w.revision)return e
    const study=program(w.packet,true)
    if(study.issues.length||study.total!==w.report)return e
    const exception=w.report>goal
    if(exception&&(action!=='waiver'||data.reason!=='capacityReviewed'||w.report>=(prior?.seconds||600)))return e
    return {...e,factory:{...e.factory,weld:{seconds:w.report,revision:w.revision,packet:w.packet,exception,previous:prior?.seconds||600}}}
  }
  if(!o||o.quarantine||o.cancelled)return e
  if(o.hold?.recut||o.origin==='pilot'&&recordOf(e,o.i).phase==='failed')return e
  if(action==='restock'&&!o.dispatched&&o.origin==='release'){
    const item=travellerStock(e,o)
    return item?.short?adjustStock(e,item,item.short):e
  }
  if(action==='recut'&&o.dispatched&&o.cursor===data.cursor)return requestReCut(e,o,data.piece,params)
  if(action==='closeDesign'){
    if(o.hold||o.recheck||o.closedByDesign||o.corrections?.at(-1)?.owner!==0)return e
    return replaceOrder(e,{...o,closedByDesign:true})
  }
  // A replacement has its own traveller. Never edit the drawing in a dispatched order.
  if(action==='isolate'){
    const replacement=orderBy(e,data.replacement)
    const revision=o.hold?.owner===1&&replacement?.file?.holdRef===id
    if(!o.dispatched||complete(o)||!replacement||replacement.cancelled||replacement.dispatched||
       replacement.origin!=='release'||o.i!==replacement.i||o.doc!==replacement.doc||o.id===replacement.id||
       !o.hold||!revision&&(replacement.file.issueId!==id||o.hold.owner!==0))return e
    const isolated=replaceOrder(e,{...o,cancelled:true,replaced:replacement.id})
    const target=revision&&replacement.route.some(s=>s.code===o.hold.code)?o.hold.code:
      revision?(replacement.file.source===1?'GATE':'QC'):'FIT'
    return replaceOrder(isolated,{...replacement,priorOrder:o.id,verifyAt:target,verifyOwner:o.hold.owner})
  }
  if(action==='dispatch')return o.origin==='pilot'?projectAction(e,o.i,'start',{},params):dispatchOrder(e,id)
  if(action==='equipmentHold')return data.cursor===o.cursor?holdEquipment(e,id):e
  if(action==='processHold')return stopOrder(e,id,true)
  if(action==='hold')return (o.origin==='sheet'&&o.cursor<2)||o.recheck?e:stopOrder(e,id)
  if(action==='resolve'){
    if(o.hold?.owner===3)return e
    if(o.hold?.owner===1&&Object.values(e.factory.orders).some(a=>!a.cancelled&&a.file?.holdRef===id))return e
    return resolveOrder(e,id,data.owner)
  }
  if(action==='advance'||action==='fast'){
    if(!o.dispatched||o.hold||complete(o)||action==='fast'&&o.recheck||data.cursor!=null&&data.cursor!==o.cursor)return e
    if(data.code&&data.code!==currentStep(o).code)return e
    if(o.origin==='pilot'&&currentStep(o)?.code==='FIT'){
      if(o.recheck&&action==='advance')return replaceOrder(e,{...o,recheck:null})
      return e
    }
    const at=o.verifyAt||'FIT',index=o.route.findIndex(t=>t.code===at)
    const limit=o.priorOrder&&index>o.cursor?index:o.route.length-1
    const next=action==='fast'?runThrough(o,limit):advanceOrder(o,data.code||currentStep(o).code,data.piece)
    if(next===o)return e
    if(next.priorOrder&&currentStep(next)?.code===at&&currentStep(o)?.code!==at){
      const correction={owner:o.verifyOwner??0,version:o.version,code:at,action:o.verifyOwner?'新版工艺复验|Revised process check':'新版装调复验|Revised fit check'}
      return replaceOrder(e,{...next,recheck:at,corrections:[...next.corrections||[],correction]})
    }
    return replaceOrder(e,{...next,recheck:null})
  }
  return e
}
