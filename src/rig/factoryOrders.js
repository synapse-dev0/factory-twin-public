// Orders keep an immutable manufacturing snapshot. Events are applied once
// per piece, even when a whole sheet or an entire pilot is reported at once.
import {issueStock} from './supplyLedger.js'
import {releasePlan} from './plantPlan.js'
import {stages,defaults} from './simulation.js'
import {studyProject,projectOf,taskKey} from './engineeringProjects.js'
import {blankForNC} from './processPlan.js'
import {ncLayout} from './ncPlan.js'
import {instanceId} from './partBook.js'
import {profileStats} from './blankPlan.js'
import {programs,recordOf,batchOf,schedule} from './projectPlan.js'
import {packetName} from './mixedCut.js'

export const operations=[
  ['CUT',stages[0],0,2],['PREP',stages[1],1,1],['WELD',stages[2],2,3],
  ['MILL',stages[3],3,1],['PAINT',stages[4],4,1],['FIT',stages[5],5,0],
  ['GATE','到货检验|Incoming check',5,0],['KIT','核对零件是否备齐|Kit check',5,4],
  ['QC','质量放行|Quality gate',4,1],['SORT','分拣与组盘|Sort and palletise',1,4],
  ['BUF','配送与签收|Line receipt',2,4],['STOCK','钢材库领料|Issue plate',0,4],
  ['FIRST','首件暂停送检|First article',1,1],['IPQC','中间检验|Intermediate check',3,1],
  ['ROUGH','粗加工|Rough machining',3,1],['SEMI','半精加工|Semi-finish',3,1],['OUT','外协精加工|Subcontract finishing',3,1],
  ['PICK','毛坯领用|Issue blank',3,4]
].map(([code,label,stage,owner])=>({code,label,stage,owner}))
const op=Object.fromEntries(operations.map(v=>[v.code,v]))
export const currentStep=o=>o&&o.route[o.cursor]
export const complete=o=>o&&o.cursor===o.route.length&&!o.hold&&!o.cancelled
export const activeOrders=e=>Object.values(e?.factory?.orders||{}).filter(o=>!o.cancelled)
export const pilotId=(i,r)=>batchOf(i,r)+'/R'+r.revision
export const orderBy=(e,id)=>e?.factory?.orders?.[id]
export function replaceOrder(e,o){
  return {...e,factory:{...e.factory,orders:{...e?.factory?.orders,[o.id]:o}}}
}
export function minutesFor(row,cell,qty,p={}){
  const t=row.thick||16
  const takt=cell||(row.part?.id==='SF-SG'?600:row.cycle[2])
  return {STOCK:6,CUT:Math.ceil((row.p.ncReport?.seconds||row.cycle[0]*qty)/60),SORT:5,
    PREP:Math.ceil(qty*(3+t/12)),BUF:8,WELD:Math.ceil(takt*qty/60),MILL:Math.ceil(qty*(7+t/6+(p.semi?5:0))),
    QC:6,PAINT:18,KIT:9,FIT:52,GATE:18,PICK:6}
}
export function createOrder(file,params=defaults,meta={}){
  const a=studyProject(file,params),i=file.model,part=a.part,qty=meta.qty||part?.qty||1
  const id=meta.id||a.key+'/R'+file.version,doc=part?.id||a.key
  const steps=file.source===0?['STOCK','CUT','SORT','PREP','BUF','WELD',...(a.index===6?[]:['MILL']),'QC','PAINT','KIT','FIT']:
    file.source===3?['PICK','MILL','QC','KIT','FIT']:['GATE','KIT','FIT']
  const layout=meta.layout||(file.source===0?ncLayout(blankForNC({...a,p:{...file,nc:{...file.nc,qty}}})):null)
  const times=minutesFor(a,meta.cell,qty,file)
  if(layout)times.CUT=Math.max(1,Math.ceil((meta.seconds??layout.seconds)/60))
  // Legacy capacity examples have no approved process plan.
  const card=meta.origin==='sample'||meta.origin==='sheet'&&!file.checked?null:releasePlan(a,qty,times,layout,meta.cell)
  const route=card?card.rows.map(s=>({...op[s.code],...s})):steps.map(code=>({...op[code],minutes:times[code]}))
  const pieces=Array.from({length:qty},(_,n)=>({n,serial:(meta.order||id)+'/'+(part?instanceId(part,n):doc),cursor:0}))
  const machineNo=meta.machineNo||file.rollout?.machineNo||meta.unit||1
  const machine=meta.origin==='pilot'?id.split('/')[0]:file.rollout?.serial||meta.machine||['RD','ES','EM'][i]+'-'+String(machineNo).padStart(4,'0')
  return {id,doc,i,qty,machineNo,machine,file,card,layout,pieces,route,cursor:0,history:[],hold:null,version:file.version,
    part,thick:a.thick,material:part?.material,name:part?.label||a.name,params:params&&{length:params.length,hole:params.hole},
    due:3,origin:'release',dispatched:false,...meta}
}
export function pilotOrder(e,i,params){
  const r=recordOf(e,i),p=schedule(i,r),id=pilotId(i,r),file=e.pilots[taskKey(i,programs[i].job)]
  return createOrder(file,params,{id,origin:'pilot',priority:r.window?.choice===1,defer:r.window?.choice===3?1:0,project:programs[i].id,version:r.revision,
    due:Math.max(1,p.due-p.handoff-1),cell:i===0?(file.robotReport?.seconds||600):null,stationPacket:null,offset:p.handoff})
}
function log(o,step,message){
  return {...o,history:[{step,message,n:o.history.length+1},...o.history]}
}
export function advanceOrder(o,code,which=null){
  if(!o?.dispatched||o.quarantine||o.cancelled||o.hold||complete(o))return o
  const target=o.route.findIndex(s=>s.code===code)
  if(o.recheck&&(which!=null||code!==o.recheck))return o
  if(target<0||o.origin==='sheet'&&target<2)return o
  if(o.route[target]?.control&&(target!==o.cursor||which!=null))return o
  if(o.route.slice(o.cursor,target).some(s=>s.control))return o
  const pieces=o.pieces.map(piece=>{
    if(which!=null&&which!==piece.n||piece.cursor!==target)return piece
    if(['KIT','FIT'].includes(code)&&o.cursor!==target)return piece
    return {...piece,cursor:target+1}
  })
  if(pieces.every((p,i)=>p===o.pieces[i]))return o
  const message=o.recheck===code?op[code].label.split('|').map((label,k)=>label+(k?' · Recheck passed':' · 复验合格')).join('|'):op[code].label
  const checks=o.route[target].control?[...o.checks||[],{code,version:o.version,qty:code==='FIRST'?1:o.qty,pass:true}]:o.checks
  return log({...o,pieces,checks,cursor:Math.min(...pieces.map(p=>p.cursor)),recheck:null},code,message)
}
export function runThrough(o,limit=Infinity){
  while(o&&o.cursor<Math.min(o.route.length,limit)){
    if(currentStep(o).control||o.recheck)break
    const next=advanceOrder(o,currentStep(o).code)
    if(next===o)break
    o=next
  }
  return o
}
export function dispatchOrder(e,id){
  const o=orderBy(e,id),prior=orderBy(e,o?.file?.issueId)
  if(e.cutting?.layout&&!e.cutting.started&&e.cutting.request.lines.some(l=>l.accepted&&!l.repair&&!l.replenish&&
    (l.releaseId||taskKey(l.file.model,l.file.job)+'/R'+l.version)===id))return e
  if(prior?.hold?.owner===0&&!prior.cancelled)return e
  const held=orderBy(e,o?.file?.holdRef)
  if(held?.hold&&!held.cancelled)return e
  if(!o||o.quarantine||o.cancelled||o.dispatched||o.hold||o.layout&&!o.layout.valid)return e
  const charged=issueStock(e,o)
  if(!charged)return e
  return replaceOrder(charged,log({...o,dispatched:true},'DISPATCH','制造办公室派工|Plant dispatched'))
}
export function canReviewProcess(o){
  const step=currentStep(o)
  return !!(o.card&&o.origin==='release'&&o.dispatched&&!o.hold&&!o.recheck&&!o.cancelled&&
    ['CUT','WELD','FIT'].includes(step?.code))
}
export function stopOrder(e,id,process=false){
  const o=orderBy(e,id),step=currentStep(o)
  if(!o?.dispatched||!step||o.hold||o.cancelled)return e
  if(process&&!canReviewProcess(o))return e
  const hold={code:step.code,owner:process?1:step.owner,version:o.version,process}
  return replaceOrder(e,log({...o,hold,closedByDesign:false},'HOLD','暂停 · 等待工程复核|On hold for review'))
}
export function resolveOrder(e,id,owner){
  const o=orderBy(e,id)
  if(!o?.hold||o.hold.recut||owner!==o.hold.owner||o.cancelled||o.hold.version!==o.version)return e
  const actions={FIRST:'首件已复核|First article reviewed',IPQC:'中检偏差已纠正|In-process deviation corrected',SEMI:'半精余量已复核|Semi-finish allowance reviewed',ROUGH:'粗加工已复核|Roughing reviewed',OUT:'外协件已返修|Subcontract rework',CUT:'刀路已复核|NC path reviewed',WELD:'已改为抬升避让|Lift path selected',
    FIT:'装配基准已校核|Fit checked',PREP:'坡口已返修|Bevel reworked',MILL:'已校正加工补偿|Machining offset corrected',
    GATE:'供货件已换货|Supply replaced',QC:'尺寸已返修|Dimensional rework',PAINT:'已补涂|Repainted'}
  const correction={...o.hold,action:o.hold.owner===3&&o.hold.code!=='WELD'?'设备联锁已复核|Interlock reviewed':o.hold.process?'工艺要求已复核|Process reviewed':actions[o.hold.code]||'已补齐配送|Delivery completed'}
  return replaceOrder(e,log({...o,hold:null,recheck:o.hold.code,corrections:[...(o.corrections||[]),correction]},
    'CLEAR',correction.action.split('|').map((a,i)=>a+(i?' · Recheck pending':' · 待复验')).join('|')))
}
export function sheetId(c,line){return packetName(c)+'/'+line.order}
export function recordBatch(e,previous,params){
  const c=e.cutting
  if(!c?.started||c===previous||c.started===previous?.started&&c.booked===previous.booked)return e
  const {layout}=c
  let next=e
  for(const line of c.request.lines){
    if(line.repair){
      const original=orderBy(next,line.repair.id)
      const b=layout.boards.find(b=>b.items.some(a=>a.line.unit===line.unit))
      const a=b?.items.find(a=>a.line.unit===line.unit)
      if(!original||!original.pieces[line.repair.n]?.scrap||!b||!c.booked.includes(b.n)||previous?.booked?.includes(b.n))continue
      const scrap=c.rejects?.includes(a.i)
      const pieces=original.pieces.map(p=>p.n!==line.repair.n?p:{...p,scrap:!!scrap,
        cursor:scrap?p.cursor:2,repairs:[...(p.repairs||[]),{packet:packetName(c),layout,sheet:b.n,scrap:!!scrap}]})
      const pending=pieces.some(p=>p.scrap),cursor=Math.min(...pieces.map(p=>p.cursor))
      const code=original.route[cursor].code
      next=replaceOrder(next,log({...original,pieces,cursor,
        hold:pending?original.hold:null,...(!pending&&original.origin!=='sheet'?{
          recheck:code,corrections:[...original.corrections||[],{owner:2,version:original.version,code,action:'补件复验|Check replacement'}]}:{})},'RECUT',scrap?'补件报废|Re-cut rejected':'补切完成 · 待分拣|Re-cut ready to sort'))
      continue
    }
    const id=sheetId(c,line)
    const release=orderBy(next,taskKey(line.file?.model??0,line.file?.job)+'/R'+line.version)
    if(line.accepted&&!line.replenish&&line.unit!==4&&release&&!release.dispatched&&!release.cancelled){
      next=replaceOrder(next,{...release,cancelled:true,replaced:id})
    }
    const items=layout.boards.flatMap(b=>b.items.filter(a=>a.line.unit===line.unit).map(a=>({...a,board:b.n})))
    const seconds=layout.boards.reduce((v,b)=>v+b.blocks.filter(k=>k.item.line.unit===line.unit).reduce((sum,k)=>sum+k.end-k.begin,0),0)
    const old=orderBy(next,id)||createOrder(line.file||projectOf({},0,[0,2,3,0][line.unit-1]),params,
      {id,unit:line.file?.model||line.unit>4?null:line.unit,order:line.order,origin:'sheet',machine:line.accepted?release?.machine:line.order,machineNo:release?.machineNo,dispatched:true,packet:packetName(c),layout,seconds,qty:line.qty,due:line.due??2})
    const pieces=old.pieces.map(part=>{
      const a=items.find(x=>x.copy===part.n)
      const scrap=!!c.rejects?.includes(a.i)
      return {...part,sheet:a.board,scrap,cursor:Math.max(part.cursor,c.booked.includes(a.board)&&!scrap?2:1)}
    })
    const cursor=Math.min(...pieces.map(a=>a.cursor))
    let o={...old,pieces,cursor}
    if(pieces.some(p=>p.scrap)){
      o.hold={owner:4,code:'CUT',recut:true,version:o.version}
      if(!old.hold?.recut)o=log(o,'SCRAP','单件报废 · 等待补切|Rejected blank · Kit held')
    }
    next=replaceOrder(next,cursor>old.cursor?log(o,cursor===1?'STOCK':'CUT',cursor===1?op.STOCK.label:op.CUT.label):o)
  }
  return next
}
export function boardRecord(o,n){
  const {w,h,boards,thick}=o.layout,b=boards[n],factor=thick*.00000785
  const net=b.items.reduce((sum,a)=>sum+profileStats(a.row).net,0)*factor
  const gross=w*h*factor,strip=b.remnant[0]*b.remnant[1]*factor
  return {source:(o.packet||o.id)+'/'+(n+1),count:b.items.length,gross,strip,loss:Math.max(0,gross-strip-net),net}
}
// Project the actual stock movements into the same plant journal as an
// individually reported piece. Shared sheet movements have one identity.
export function linkedJournal(orders,version){
  const book={},prefix='R'+String(version).padStart(2,'0')+':'
  let seq=0
  for(const o of Object.values(orders||{})){
    if(!o.dispatched)continue
    for(const a of o.pieces){
      const index=o.part?.index??0
      const sheet=o.layout?boardRecord(o,a.sheet??Math.max(0,o.layout.boards.findIndex(b=>b.items.some(item=>item.i===a.n)))):null
      const piece=prefix+o.id+'/'+a.serial
      const shared=prefix+sheet?.source
      const common={drawing:o.doc,unit:o.unit,index,first:o.unit,i:a.n,serial:a.serial,piece,linked:o.id,sheet:shared+'/STOCK'}
      for(const repair of a.repairs||[]){
        const rec=boardRecord(repair,repair.sheet)
        for(const step of ['STOCK','CUT'])book[prefix+rec.source+'/'+step]={...common,...rec,step,id:'*',sheet:prefix+rec.source+'/STOCK',seq:++seq}
      }
      for(const step of o.route.slice(0,a.scrap?Math.max(2,a.cursor):a.cursor)){
        if(o.cancelled&&!['STOCK','CUT','SORT'].includes(step.code))continue
        const whole=sheet&&['CUT','STOCK'].includes(step.code)
        const key=(whole?shared:piece)+'/'+step.code
        if(!book[key])book[key]={...common,...(whole?sheet:{}),step:step.code,id:whole?'*':a.serial,seq:++seq}
      }
    }
  }
  return book
}
