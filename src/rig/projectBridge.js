import {taskKey,projectOf,chooseJob,signProject,needed,done,studyProject,dependencies} from './engineeringProjects.js'
import {parameters} from './partParameters.js'
import {programs,schedule,recordOf,programInfo,pmChange,departmentsPM} from './projectPlan.js'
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
  let p={...old,pilot:info.id}
  if(i===2&&thick!==info.file.thick){
    const spec=[...parameters(info.file.part).original]
    spec[2]=thick
    p={...p,spec,checked:0,version:old.version+Number(done(old,4)),reinforced:false,nc:null,ncReport:null}
  }
  // A pilot always has a dedicated approval. Do not revoke an existing production release.
  p.checked&=15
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
  if(r.evidence.includes(4))evidence.push(4)
  const phase=evidence.length===required.length+1?'review':'assigned'
  const results={}
  if(done(p,0))results[0]=[file.part?.id,file.part?.size].filter(Boolean).join(' · ')
  if(p.source===2&&evidence.includes(1))results[1]='FIT · '+file.part?.id
  if(done(p,1))results[1]=p.source?'来料检验要求已确认|Incoming inspection confirmed':
    '单边余量 '+(p.allowance??1)+' mm · '+(p.paired?'双侧协同':'单侧施焊')+
    '|Allowance '+(p.allowance??1)+' mm · '+(p.paired?'Two sides':'Single side')
  if(done(p,2)&&p.ncReport){
    const nc=p.ncReport.yield.toFixed(1)+'% · '+Math.ceil(p.ncReport.seconds)+' s'
    results[2]='利用率 '+nc+'|Yield '+nc
  }
  if(done(p,3))results[3]=i===0?(e.weldCase?.report||525)+' s · SF-W02':file.cycle[2]+' s · '+(p.parallel?'双工位并行':'单工位焊接')+'|'+file.cycle[2]+' s · '+(p.parallel?'Dual cells':'One cell')
  if(evidence.includes(4)){
    const material=file.part?.material?' · '+file.part.material:''
    results[4]='已确认齐套'+material+'|Kit confirmed'+material
  }
  const gained=evidence.filter(k=>!r.evidence.includes(k))
  const info=programInfo(i,e,params)
  const input=i===2?{...r.input,thick:file.thick,to:file.thick+' mm',massChange:Number((file.weight/file.thick*file.part.qty*(file.thick-info.base)).toFixed(1))}:r.input
  let updated={...r,phase,evidence,source:p.source,results,input}
  for(const k of gained){
    const [cn,en]=departmentsPM[k].split('|')
    const [zh,value=zh]=results[k].split('|')
    updated=note(updated,cn+'已回传 · '+zh+'|'+en+' returned · '+value)
  }
  return save(e,i,updated)
}
function verify(e,i,k,params){
  const r=recordOf(e,i)
  if(!canCheck(r,i,k))return e
  if(k===1&&r.source===2)return syncEvidence(save(e,i,{...note(r,'试装基准已核对|Test fit checked'),evidence:[...r.evidence,1]}),i,params)
  if(k===4)return syncEvidence(save(e,i,{...note(r,'制造办公室确认备料|Plant kit confirmed'),evidence:[...r.evidence,4]}),i,params)
  const focused=select(e,i)
  const p=projectOf(focused)
  if(dependencies(p,k).length)return e
  const next=signProject(focused,k,params)
  if(!done(projectOf(next),k))return save(e,i,note(r,'校验未通过，请进入专业工作台调整|Check failed. Open the department workbench.'))
  return syncEvidence(next,i,params)
}
function release(e,i,params){
  if(recordOf(e,i).phase!=='review')return e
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
  const state=note({...r,revision,evidence,phase:'assigned',deviation:null,actual:null,approved:null},
    order?.dispatched?'旧版在制品已隔离，重新验证|Previous WIP quarantined. Revalidate.':'变更影响项重新验证|Affected checks reopened')
  return syncEvidence(save(put({...e,pilotInbox},i,{...p,checked:p.checked&15,version:revision}),i,state),i,params)
}
export function projectAction(e,i,action,data={},params=defaults){
  const r=recordOf(e,i),id=pilotId(i,r),key=keyFor(i),order=orderBy(e,id)
  if(action==='assign'&&r.phase==='draft')return assign(e,i,params)
  if(action==='check'){
    const ids=data.id==null?schedule(i,r).missing:[data.id]
    return ids.reduce((o,k)=>verify(o,i,k,params),e)
  }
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
  if(action==='report'){
    if(!order||order.hold||order.recheck||order.cancelled||r.phase!=='trial'||!(data.progress>=1))return e
    const ready=runThrough(order,order.route.length-1)
    if(currentStep(ready)?.code!=='FIT')return e
    const finished=data.failed?stopOrder(replaceOrder(e,ready),id):replaceOrder(e,runThrough(ready))
    return pmChange(finished,i,'report',data)
  }
  if(action==='return'||action==='correct'){
    const next=pmChange(e,i,action,data)
    if(next===e)return e
    const back=recordOf(next,i),p=e.pilots[key]
    let updated=order?replaceOrder(next,{...order,cancelled:true}):next
    const pilotInbox={...updated.pilotInbox};delete pilotInbox[key]
    const checked=back.evidence.filter(k=>k!==4).reduce((mask,k)=>mask|(1<<k),0)
    updated=put({...updated,pilotInbox},i,{...p,checked,returned:data.id??1,version:back.revision,ncReport:checked&4?p.ncReport:null})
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
  if(old.cutting!==e.cutting)e=recordBatch(e,old.cutting,params)
  if(old.inbox!==e.inbox)for(const [key,file] of Object.entries(e.inbox||{})){
    if(file.ack&&!old.inbox?.[key]?.ack){
      const order=createOrder(file,params)
      if(!orderBy(e,order.id)){
        for(const prior of Object.values(e.factory?.orders||{})){
          if(prior.origin==='release'&&!prior.cancelled&&!prior.dispatched&&prior.doc===order.doc&&prior.i===order.i&&prior.version<order.version)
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
    if(after.checked&16&&r.phase==='review')e=release(e,i,params)
    else if((before.checked&~after.checked)!==0||after.spec!==before.spec||after.version!==before.version||after.source!==before.source)
      e=invalidate(e,i,before,after,params)
    else e=syncEvidence(e,i,params)
  }
  if(old.factory!==e.factory&&e.programs){
    const load=scheduleLoad(e.factory)
    for(const o of load.orders){
      if(o.origin!=='pilot')continue
      const r=recordOf(e,o.i),item=load.results[o.id]
      if(!['received','trial'].includes(r.phase)||pilotId(o.i,r)!==o.id)continue
      const capacityDelay=item.paused?0:Math.max(0,item.finish-3-(r.retests||0))
      if(r.capacityDelay!==capacityDelay||!!r.blocked!==!!item.paused)e=save(e,o.i,{...r,capacityDelay,blocked:!!item.paused})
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
    return {...e,factory:{...e.factory,policy:data.mode,lastPlan:{before,after}}}
  }
  if(action==='adopt'&&e.weldCase?.report)return {...e,factory:{...e.factory,weld:{seconds:e.weldCase.report,revision:e.weldCase.revision,packet:e.weldCase.packet}}}
  if(!o||o.cancelled)return e
  if(action==='dispatch')return o.origin==='pilot'?projectAction(e,o.i,'start',{},params):dispatchOrder(e,id)
  if(action==='hold')return (o.origin==='sheet'&&o.cursor<2)||o.recheck?e:stopOrder(e,id)
  if(action==='resolve')return resolveOrder(e,id,data.owner)
  if(action==='advance'||action==='fast'){
    if(!o.dispatched||o.hold||complete(o)||action==='fast'&&o.recheck||data.cursor!=null&&data.cursor!==o.cursor)return e
    if(data.code&&data.code!==currentStep(o).code)return e
    if(o.origin==='pilot'&&currentStep(o)?.code==='FIT'){
      if(o.recheck&&action==='advance')return replaceOrder(e,{...o,recheck:null})
      return e
    }
    const next=action==='fast'?runThrough(o,o.route.length-1):advanceOrder(o,data.code||currentStep(o).code,data.piece)
    if(next===o)return e
    return replaceOrder(e,{...next,recheck:null})
  }
  return e
}
