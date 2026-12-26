// The first 40% separates the ten modules. The remainder is a single,
// reversible assembly-wide clock, independent of selection and shop time.
import {assemblyBook} from './partBook.js'
import {travelTime,easeAt} from './explosion.js'

export const joint=.40
export const colors=['#8cd2ff','#ffc480','#cbb5ff','#90d8b4','#59eadf','#8fc5ff','#f1b0c9','#ffb468','#96acf8','#a1e3fe']
const reset={unitFocus:false,partFocus:false,stopAtJoint:false,orbitActive:false,scope:0,inspect:0,pausedDir:0,sequence:0,spotlight:-1,backOnly:false,freeze:false}
const clamp=t=>Math.max(0,Math.min(1,t))
// Stable badge order, independent of motion and the selected drawing.
export const assemblyOrder=[0,1,9,2,6,5,4,3,7,8]
// All shells dissolve into their installed components at the same instant.
// Only the crossfade needs a separate curve. Parts use spread directly.
export const detailMix=spread=>easeAt(spread||0,0,.135)

export function selectedEntry(s,index,row,occurrence){
  const r=row||assemblyBook(index,s.p)[index===7?3:0]
  return {selected:index,drawing:r.id,occurrence:(occurrence??(!s.productDesk&&r.id==='MM-SP'&&s.p.slot===3?1:0))%r.qty}
}
export function cursor(s){
  return s.explode<1?joint*s.explode:joint+(1-joint)*(s.spread||0)
}
function pose(value){
  return {explode:clamp(value/joint),spread:clamp((value-joint)/(1-joint))}
}
export function seek(s,value){
  return {...reset,...pose(value)}
}
// Inspection is independent of the disassembly clock. During playback,
// a pick still opens the part record without interrupting the wide shot.
export function focusAssembly(s,entry){
  const unitFocus=s.explode===1&&!s.sequence
  return {...entry,drill:true,unitFocus,partFocus:false,query:'',scope:0,spotlight:-1,inspect:0,
    ...(unitFocus?{freeze:true,orbitActive:false}:{})}
}
// Explicit drawing picks frame one occurrence. Opening the assembly header
// still frames the complete assembly, even when its first row is selected.
export function focusDrawing(s,entry){
  return {...seek(s,1),...entry,drill:true,unitFocus:true,partFocus:!!s.productDesk,freeze:true}
}
export function overviewRig(){
  return {unitFocus:false,partFocus:false,orbitActive:false,freeze:false,drill:false,selected:-1,scope:0,query:'',spotlight:-1,inspect:0}
}
export function retract(s,oneLevel=false){
  const t=cursor(s),end=oneLevel?Math.min(t,joint):0
  if(s.reducedMotion||t<=end)return {...seek(s,end),...(oneLevel?{}:overviewRig())}
  return {...reset,sequence:-1,backOnly:oneLevel}
}
export function goLevel(s,level){
  const end=level===1?joint:1,now=cursor(s)
  if(s.reducedMotion||now===end)return seek(s,end)
  if(now>end)return retract(s,true)
  return {...reset,sequence:1,stopAtJoint:level===1}
}
export function play(s){
  if(s.sequence)return {sequence:0,pausedDir:s.sequence,freeze:true}
  if(s.reducedMotion)return seek(s,1)
  if(s.pausedDir)return {unitFocus:false,partFocus:false,sequence:s.pausedDir,pausedDir:0,scope:0}
  if(cursor(s)>=1)return {...reset,...overviewRig(),...pose(0),sequence:1}
  return {...reset,sequence:1}
}
// The first 40% takes 2.5 seconds, followed by 3.75 seconds for all parts.
const duration=travelTime/joint
export function advanceRig(s,dt){
  if(!s.sequence||!dt)return {}
  const reverse=s.sequence<0
  const end=reverse?(s.backOnly?joint:0):(s.stopAtJoint?joint:1)
  const next=cursor(s)+(reverse?-1.8:1)*dt/duration
  if(reverse?next>end+1e-10:next<end-1e-10)return pose(next)
  return {...reset,...pose(end),...(end===0?overviewRig():{})}
}
