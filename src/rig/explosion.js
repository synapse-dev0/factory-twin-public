// The design timeline is independent of the production clock. The same
// functions drive live playback, the seek control and the reverse journey.
export const stagesOfReveal=[
  [0,'整机轮廓|Rig silhouette'],[.2,'底盘与上车|Base & carriage'],[.38,'桅杆分段|Mast sections'],
  [.58,'动力头与钻具|Drive & tooling'],[.8,'装配位置|Mounting points']
]
export function easeAt(t,a=0,b=1){
  const x=Math.min(1,Math.max(0,(t-a)/(b-a)))
  return x*x*(3-2*x)
}
// Offset in metres, then the release interval. Independent channels keep
// long vertical parts apart and keep the cables visible at every position.
export const axes=[
  [-2.96,0,.62,.2,.44],[-4.05,1.72,2.39,.24,.505],[-3.15,2.19,-1.83,.31,.55],
  [-1.54,.21,.15,.38,.59],[-.67,1.68,.05,.411,.642],[.14,3.06,-.15,.448,.705],
  [.52,4.81,-.32,.483,.74],[2.62,1.75,1.8,.58,.786],[4.95,.92,-.77,.621,.835],
  [-8.92,4.72,-1.53,.218,.716]
]
export function offsetAt(i,t,together=false){
  const [x,y,z,a,b]=axes[i],u=together?easeAt(t,.04,.96):easeAt(t,a,b)
  return [x*u,y*u,z*u]
}
export const revealStage=t=>stagesOfReveal.findLastIndex(([start])=>t>=start)
// Both product views use the former 2× preset, independent of shop playback.
const revealRate=2
export const travelTime=5/revealRate
const diveTime=1.22/revealRate,spreadTime=1.38/revealRate
export const detailsOpen=.82
export function returnRig(s){
  return {selected:-1,spotlight:-1,scope:0,drill:false,dive:1,inspect:0,query:'',pausedDir:0,sequence:0,
    explode:s.backOnly?s.explode:0,backOnly:false,freeze:!!s.backOnly}
}
export function beginRewind(s,backOnly=false){
  if(s.reducedMotion||(!s.drill&&!s.explode))return returnRig({...s,backOnly})
  return {sequence:-1,spotlight:-1,pausedDir:0,backOnly,scope:0,freeze:false,inspect:0}
}
export function stepReveal(s,seconds){
  const dir=s.sequence
  if(!dir||!seconds)return {}
  const reverse=dir<0
  if(s.drill){
    const dive=s.dive??1
    if(!reverse&&dive<1)return {dive:Math.min(1,dive+seconds/diveTime)}
    if(reverse&&s.spread>0)return {spread:Math.max(0,s.spread-seconds/spreadTime)}
    if(reverse){
      const next=dive-seconds/diveTime
      if(next>0)return {dive:next}
      return {...returnRig(s),explode:s.explode,sequence:s.backOnly||!s.explode?0:-1}
    }
    const end=s.spread<detailsOpen?detailsOpen:1
    const next=Math.min(end,s.spread+seconds/spreadTime)
    return {spread:next,sequence:next>=end?0:dir,pausedDir:0}
  }
  const t=Math.min(1,Math.max(0,s.explode+dir*seconds/travelTime))
  return {explode:t,sequence:t===0||t===1?0:dir,freeze:false}
}
export function toggleReveal(s){
  if(s.sequence)return {sequence:0,pausedDir:s.sequence,freeze:true}
  if(s.pausedDir)return {sequence:s.pausedDir,pausedDir:0,freeze:false}
  if(s.reducedMotion)return s.drill?{spread:1,dive:1}:{explode:1,freeze:true}
  const repeat=s.drill?s.spread>=detailsOpen:s.explode>=1
  return {sequence:1,spotlight:-1,freeze:false,backOnly:false,pausedDir:0,
    ...(repeat?s.drill?{spread:0}:{explode:0}:{})}
}
export function scrubReveal(s,value){
  const t=Math.min(1,Math.max(0,value))
  return {sequence:0,spotlight:-1,pausedDir:0,backOnly:false,freeze:true,inspect:0,
    ...(s.drill?{dive:1,scope:0,spread:t}:{explode:t})}
}
