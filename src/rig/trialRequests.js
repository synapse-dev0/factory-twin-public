// A request is a read-only snapshot, never a release or a production order.
import {drawingTask,projectOf,studyProject} from './engineeringProjects.js'
import {blankForNC} from './processPlan.js'
import {ncLayout} from './ncPlan.js'

export const referencePlate=(model,base,params)=>studyProject(drawingTask(model,-1,base),params)
export const trialEligible=r=>r?.source===0&&!!r.row?.outline?.length
const identity=(r,from)=>JSON.stringify([r.model,r.part.id,r.p.version,r.p.iteration||0,r.source,r.part.material,
  r.row?.dims,r.row?.outline,r.row?.holes,...(from?[r.p.allowance,r.p.margin,r.p.roughTol,r.p.edgeDatum]:[])])
function official(e,params,r){
  const model=r.model
  if(r.p.job>=0)return studyProject(projectOf(e,model,r.p.job),params)
  const signed=Object.values(e.projects||{}).find(p=>p.model===model&&p.extraDrawing?.id===r.part.id)
  return signed?studyProject(signed,params):referencePlate(model,r.base,params)
}
export function outdated(ticket,e,params){
  const current=identity(official(e,params,ticket.study),ticket.from)
  return current!==ticket.basis&&current!==ticket.input
}
export const ticketFor=(e,r,from)=>e.trials?.find(t=>t.from===from&&t.input===identity(r,from))
function event(t,reply){
  return {action:'engineering',code:t.id,from:reply?2:t.from,to:reply?t.from:2,
    number:t.study.p.version,detail:t.study.part.label,
    label:reply?'排样结果反馈|Trial result':t.from?'工艺排样申请|Process trial':'图纸排样申请|Drawing trial'}
}
export function requestTrial(e,r,from,params){
  if(![0,1].includes(from)||!trialEligible(r)||from===1&&r.block[1])return e
  const previous=ticketFor(e,r,from)
  if(previous&&!previous.report&&!outdated(previous,e,params))return e
  const trials=e.trials||[],id='TP-'+String(trials.length+1).padStart(3,'0')
  const input=identity(r,from),basis=identity(official(e,params,r),from)
  // Early R&D studies use nominal contours. Process studies inherit the
  // requested pilot allowance, even for a still-unapproved setup.
  const study={...r,key:id,book:[],p:{...r.p,nc:null,ncReport:null}}
  const t={id,from,input,basis,study}
  return {...e,trials:[t,...trials],log:[event(t,false),...e.log||[]].slice(0,24)}
}
export function trialStudy(ticket,draft={}){
  const {study:r,from,report}=ticket
  const settings=report?.settings||draft
  const p={...r.p,reverse:settings.reverse??r.p.reverse,rapid:settings.rapid??r.p.rapid,nc:settings.nc??null}
  const feed=(p.rapid?1800:1200)*(r.thick>22?.6:1)
  const base={...r,p,feed,block:[null,null,p.rapid&&r.thick>16?'请切换标准进给|Use standard feed':null]}
  return from?blankForNC(base):{...base,holes:p.reverse?[...r.row.holes].reverse():r.row.holes}
}
export function returnTrial(e,id,draft,params){
  const t=e.trials?.find(a=>a.id===id)
  if(!t||t.report||outdated(t,e,params))return e
  const r=trialStudy(t,draft),layout=ncLayout(r)
  if(!layout.valid||r.block[2])return e
  const report={settings:{nc:layout.cfg,rapid:r.p.rapid,reverse:r.p.reverse},w:layout.w,h:layout.h,
    sheets:layout.boards.length,qty:layout.cfg.qty,yield:layout.yield,seconds:layout.seconds,
    cut:layout.cut,remnants:layout.boards.map(b=>b.remnant)}
  const updated={...t,report}
  return {...e,trials:e.trials.map(a=>a===t?updated:a),log:[event(t,true),...e.log||[]].slice(0,24)}
}

export function acknowledgeTrial(e,id,from,params){
  const t=e.trials?.find(t=>t.id===id)
  if(!t?.report||t.from!==from||t.reviewed||outdated(t,e,params))return e
  return {...e,trials:e.trials.map(a=>a===t?{...a,reviewed:true}:a)}
}
