import {week,alternative} from './horizon.js'
import {linkPattern} from './loadPlan.js'
import {family} from './blankPlan.js'

// The rolling rig plan and the separate MX-03 example never share a release
// counter. A recommendation is copied to the plant only on explicit acceptance.
export function weeklyStudy(s,e){
  const p=s.applied||s.p
  if(!p||!s.appliedOption)return null
  const base=s.appliedOption
  const order=e.studyOrder??base.order
  const option=e.studyCase==null?{...base,order}:alternative(e.studyCase,{...base,order})
  const forecast=week(p,option)
  return {order,option,forecast,caseId:e.studyCase??-1}
}
export const programSpec=p=>[p.length,p.hole,p.edge,p.gap,p.feed].join('/')
function log(e,ticket,action,stage){
  const {number,part}=ticket
  return {...e,log:[{action,stage,number,part},...(e.log||[])].slice(0,12)}
}
export function offerWeek(e,study){
  const {option,forecast}=study
  const ticket={number:(e.weekOffer?.number||0)+1,part:'7D / '+option.order,option:{...option},output:forecast.output,received:forecast.promise.received}
  return log({...e,weekOffer:ticket},ticket,'assessment',4)
}
export function offerCut(e,s){
  if(!s.pattern?.valid||!s.blank)return e
  const ticket={number:(e.ncOffer?.number||0)+1,part:s.blank.id,row:{index:s.blank.index,id:s.blank.id,material:s.blank.material,dims:s.blank.dims},
    family:family(s.blank),cfg:s.nest,spec:programSpec(s.p),sheets:s.batch.boards.length}
  return log({...e,ncOffer:ticket},ticket,'program',2)
}
export function loadOffer(data,e,kind){
  const a=e[kind]
  if(!a)return {}
  if(kind==='weekOffer')return {option:{...data.option,...a.option},unit:Math.min(a.option.order,data.unit),previousOption:null}
  if(a.spec!==programSpec(data.p))return {}
  return {p:linkPattern(data.p,a.row,a.cfg),previousOption:null}
}
export function receiveOffer(e,kind){
  const ticket=e[kind]
  return log({...e,[kind]:{...ticket,loaded:true}},ticket,kind==='weekOffer'?'adopt':'accept',5)
}
