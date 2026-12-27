// Illustrative engineering studies, separate from production parameters and the MX batch.
import {assignedChecks,cellReview,technicalFields,adviceFor,answerAdvice} from './designPolicy.js'
import {parts,defaults,stages} from './simulation.js'
import {assemblyBook} from './partBook.js'
import {models,projectCodes} from './engineeringBatch.js'
import {excavatorBook} from './excavatorBook.js'
import {ncLayout} from './ncPlan.js'
import {shopSequence} from './manufacturing.js'
import {blankForNC,processFields,processCheck,processDefaults} from './processPlan.js'
import {profileStats} from './blankPlan.js'

import {drawingSource,flatStock,revisePart,parameters} from './partParameters.js'
export {projectCodes}
export const sources=['自制|Make','外协|Subcontract','外购|Buy','机加工|Machining']
export const gates=['设计签发|Design','工艺确认|Process','程序校验|NC check','机器人仿真|Robot simulation','联合评审|Review']
const jobs=[
  [[6,'SG'],[3,'EP'],[4,'GP'],[5,'LP'],[7],[8]],
  [['动臂耳板|Boom lug','BL'],['铲斗侧板|Bucket side','BS'],['回转马达|Swing motor']],
  [['斗杆连接板|Stick link','SL'],['动臂加强板|Boom brace','BR'],['行走马达|Travel motor']]
]
const baseJobs=model=>jobs[model].map(([name,code])=>({name:model?name:parts[name],code,index:model?null:name}))
// Only confirmed additional drawings enter the task queue, in creation order.
export function jobList(model,e){
  const added=Object.values(e?.projects||{}).filter(p=>p.model===model&&p.extraDrawing)
  return baseJobs(model).concat(added.sort((a,b)=>a.job-b.job).map(p=>({name:p.extraDrawing.label,index:p.extraDrawing.index})))
}
// A preset drawing is re-used when the user edits it. Its latest confirmed
// revision then belongs with the workbench changes, never in both lists.
export const fromWorkbench=p=>!!(p.workbenchChange||p.extraDrawing||p.spec||p.reinforced)
export function taskGroups(e,model){
  const changes=[],examples=[]
  for(const [job] of jobList(model,e).entries()){
    const p=projectOf(e,model,job)
    if(fromWorkbench(p))changes.push(p)
    else examples.push(p)
  }
  return {changes,examples}
}
export const taskKey=(model,job)=>projectCodes[model]+'-'+(job+1)
const fresh=(model,job)=>({...processDefaults,model,job,source:jobs[model][job]?.[1]?0:2,reinforced:false,clamped:true,
  paired:false,rapid:false,reverse:false,safe:true,parallel:false,checked:0,version:1})
export function projectOf(e,model=e.focus||0,job=e.jobs?.[model]||0){
  return e.pilots?.[taskKey(model,job)]||e.projects?.[taskKey(model,job)]||fresh(model,job)
}
export function chooseJob(e,focus,job){
  return {...e,focus,...(job==null?{}:{jobs:{...e.jobs,[focus]:job}})}
}
function store(e,p){
  const id=taskKey(p.model,p.job)
  if(e.pilots?.[id])return {...e,pilots:{...e.pilots,[id]:p}}
  return {...e,projects:{...e.projects,[id]:p}}
}
const bit=k=>1<<k
export const done=(p,k)=>!!(p.checked&bit(k))
// Purchased specifications are reviewed directly. Subcontracted drawings
// and in-house machining still need a separate process decision.
export const needed=p=>p.source===0?[0,1,...assignedChecks(p),4]:p.source===2?[0,4]:[0,1,4]
export const waiting=p=>needed(p).filter(k=>!done(p,k))
export function dependencies(p,k){
  if(!needed(p).includes(k))return []
  return (k===0?[]:k===1?[0]:k===4?needed(p).slice(0,-1):[1]).filter(i=>!done(p,i))
}
const fields=[['reinforced'],processFields,['rapid','reverse','nc'],['safe','parallel']]
export function changeProject(e,patch){
  const p=projectOf(e)
  const index=fields.findIndex(keys=>keys.some(k=>k in patch&&patch[k]!==p[k]))
  if(index<0)return e
  const key=fields[index].find(k=>k in patch&&patch[k]!==p[k])
  const fixed=p.extraDrawing?!flatStock(p.extraDrawing):!jobs[p.model][p.job][1]
  if(((fixed||p.spec)&&key==='reinforced')||(key==='source'&&(fixed||![0,1].includes(patch.source))))return e
  const tooling=index===1&&['paired','jaws','diagonal','edgeDatum','afterWeld','support'].includes(key)
  const invalid=index<2?[index,1,2,3,4]:[index,4]
  return store(e,{...p,[key]:patch[key],...(tooling?{cellReview:true}:{}),...(index<=2?{ncReport:null}:{}),...(index!==2?{robotReport:null}:{}),checked:invalid.reduce((n,k)=>n&~bit(k),p.checked),
    version:p.version+Number(done(p,4)),returned:null})
}
// Connect by model and drawing number. Names can be translated or repeated.
const excavatorDrawings=[null,['BM06','BK01','UP07'],['ST04','BM07','TR16']]
function engineeringPart(model,job){
  const id=projectCodes[model]+'-'+excavatorDrawings[model][job]
  const part=excavatorBook(model).groups.flat().find(row=>row.id===id)
  if(!part)throw Error('Missing part '+id)
  return part
}
export function plateDrawing(part){
  const [l,w]=part.dims
  // The mesh origin is centred. NC coordinates start at the lower left.
  // Keep the workbench's 0.01 mm precision after translating the datum.
  const xy=([x,y,...more])=>[Math.round((x+l/2)*100)/100,Math.round((y+w/2)*100)/100,...more]
  return {...part,outline:part.points.map(xy),holes:part.bores.map(xy)}
}
export function drawingTask(model,job,base){
  return {...fresh(model,job),extraDrawing:base,source:drawingSource(base)}
}
export function saveDrawing(e,model,{base,study,values,original,tech=[],reason,issueId}){
  const p=study?.p||drawingTask(model,jobList(model,e).length,base)
  const spec=values.some((v,i)=>v!==original[i])?[...values]:null
  const released=e.inbox?.[taskKey(model,p.job)]
  const prior=released?.spec||original
  const previous={values:study?parameters(study.part).original:original,tech:p.tech||[],iteration:p.iteration||0,version:p.version}
  const revised={...p,tech:[...tech],reason,issueId:issueId||(e.factory?.orders?.[p.issueId]?.hold&&!e.factory.orders[p.issueId].cancelled?p.issueId:undefined),previous,
    iteration:done(p,4)?1:(p.iteration||0)+1,cellReview:cellReview(base,values,original,tech,released?.tech,prior),nc:null,ncReport:null,robotReport:null,spec,workbenchChange:true,reinforced:false,checked:0,returned:null,version:p.version+Number(done(p,4))}
  return {...store(chooseJob(answerAdvice(e,adviceFor(e,p)?.id,'revised'),model,p.job),revised),assignment:{model,job:p.job}}
}
export function studyProject(p,params=defaults){
  const {model,job,source,reinforced,paired,rapid,reverse,safe,parallel}=p
  const {name,index,code}=p.extraDrawing?{name:p.extraDrawing.label,index:p.extraDrawing.index}:baseJobs(model)[job]
  const book=model||p.extraDrawing?[]:assemblyBook(index,params)
  const base=p.extraDrawing||(model?engineeringPart(model,job):code?book.find(r=>r.id.endsWith('-'+code)):null)
  if(code&&!base)throw Error('Unknown engineering drawing '+code)
  const values=p.spec||(reinforced&&base?parameters(base).original.map((n,i)=>i===2?n+2:n):null)
  let part=values?revisePart(base,values):base
  if(part&&flatStock(part)&&p.tech?.[0])part={...part,material:technicalFields(base)[0][1][p.tech[0]]}
  const row=!part||!flatStock(part)?null:part.shape==='profile'?plateDrawing(part):part
  const [L,W,thick]=row?.dims||[0,0,0]
  const outline=row?.outline||[],holes=[...(row?.holes||[])]
  if(reverse)holes.reverse()
  const {net:area,cut:length}=row?profileStats(row):{net:0,cut:0}
  const feed=(rapid?1800:1200)*(thick>22?.6:1)
  const pathLength=source===0?length-2*Math.PI*holes.length*(p.allowance??processDefaults.allowance):length
  const cut=Math.ceil(pathLength*60/feed)+12
  const weld=Math.ceil((115+L*.17+thick*3.2)*(paired?.76:1))
  const cycle=[cut,85+thick,Math.ceil(weld/(parallel?2:1)),source===0?Math.ceil((150+thick)*([1,.78,1.15][p.device]||1)):index===6?0:150+thick,95,115]
  const peak=Math.max(...cycle),bottleneck=cycle.indexOf(peak)
  const route=source===0?shopSequence(p).map(k=>stages[k]):source===1?
    ['图纸会签|Drawing review','外协加工|Subcontract','到货检验|Incoming inspection',stages[5]]:
    source===3?['毛坯准备|Blank preparation','机加工|Machining','尺寸复核|Dimensional inspection',stages[5]]:
    ['外购技术要求核对|Check purchase specifications','联合评审|Joint review']
  const block=[null,!source&&!p.clamped?'请先锁紧定位夹具|Lock the fixture first':processCheck(row,p),
    rapid&&thick>16?'当前板厚不适合快速进给，请切换标准进给|Use standard feed for this thickness':null,
    !safe?'直达路径与夹具干涉，请改用抬升避让|Direct path intersects clamp':null,null]
  return {p,key:taskKey(model,job),model,name,index,book,row,base,part,L,W,outline,holes,thick,source,weight:area*thick*7.85e-6,
    feed,cut,weld,cycle,peak,bottleneck,route,block,active:waiting(p)[0],product:models[model]}
}
function log(e,p,from,to,label,back=false){
  const entry={action:'engineering',from,to,label,number:p.version,iteration:p.iteration||0,code:taskKey(p.model,p.job),detail:p.extraDrawing?.label||baseJobs(p.model)[p.job].name,back}
  return {...e,log:[entry,...e.log||[]].slice(0,24)}
}
// The two supplied rig assemblies refer to several individual drawings.
// Keep the issued dimensions fixed until the assembly is returned for revision.
export function supplyDrawings(r,e){
  if(done(r.p,0)&&r.p.issuedDrawings)return r.p.issuedDrawings
  const changes=Object.values(e?.projects||{}).filter(p=>p.model===r.model&&p.extraDrawing&&p.spec)
  return r.book.map(base=>{
    const changed=changes.find(p=>p.extraDrawing.id===base.id)
    return changed?revisePart(changed.extraDrawing,changed.spec):base
  })
}
export function signProject(e,k,params){
  const p=projectOf(e),r=studyProject(p,params)
  // Pilot releases require the corresponding project review and kit evidence.
  if(k===4&&p.pilot&&e.programs?.[p.model]?.phase!=='review')return e
  if(k>0&&adviceFor(e,p))return e
  if(!waiting(p).includes(k)||dependencies(p,k).length||r.block[k])return e
  const signed={...p,checked:p.checked|bit(k),returned:null}
  if(signed.rollout?.version!==p.version)delete signed.rollout
  if(k===1)delete signed.processFeedback
  if(k===2){
    const layout=ncLayout(blankForNC(r))
    if(!layout.valid)return e
    signed.nc=layout.cfg
    signed.ncReport={width:layout.w,height:layout.h,sheets:layout.boards.length,yield:layout.yield,seconds:layout.seconds,
      blocks:layout.boards.reduce((sum,b)=>sum+b.blocks.length,0)}
  }
  if(k===0&&p.source===2&&!r.part)signed.issuedDrawings=supplyDrawings(r,e)
  let next=store(e,signed)
  const packet=[p.source===2?'外购技术要求|Purchasing requirements':'设计图纸与物料清单|Drawings and BOM',p.source===3?'加工与检验要求|Machining spec':p.source?'配套要求|Supply spec':'制造工艺卡|Process card','程序校验单|NC check','工位验证单|Cell report','工程放行包|Engineering release'][k]
  for(const dest of [[needed(p)[1]],assignedChecks(p),[4],[4],[5]][k])next=log(next,p,k,dest,packet)
  if(k===4){
    const receipt={...signed,doc:r.part?.id,size:r.part?.size,thick:r.thick,peak:r.peak,ack:false}
    const channel=p.pilot?'pilotInbox':'inbox'
    next={...next,[channel]:{...e[channel],[r.key]:receipt}}
  }
  return next
}
export function returnProject(e,k,from=4){
  const p=projectOf(e)
  if(k===4||!needed(p).includes(k)||!done(p,k)||done(p,4))return e
  const checked=(k<2?[k,1,2,3]:[k]).reduce((n,j)=>n&~bit(j),p.checked)
  const feedback=from===2?'套料编程部 · 复核预孔余量与下料轮廓|Nesting · Check pilot stock and profile':
    from===3?'自动化工程部 · 复核压块位置和焊枪通道|Automation · Review clamp clearance':null
  if(feedback&&(k!==1||!needed(p).includes(from)))return e
  return log(store(e,{...p,checked,returned:k,...(checked&8?{}:{robotReport:null}),...(k===1?{processFeedback:feedback,ncReport:null}:{})}),p,from,k,feedback||'评审退回|Review return',true)
}
export function acceptProject(e,key){
  const p=e.inbox?.[key]
  if(!p||p.ack)return e
  return log({...e,inbox:{...e.inbox,[key]:{...p,ack:true}}},p,5,4,'工程签收单|Plant receipt')
}
