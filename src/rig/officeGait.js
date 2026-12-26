import * as T from 'three'

const {sin,cos,PI,atan2}=Math
const {smoothstep:smooth,lerp}=T.MathUtils
const delta=(a,b)=>atan2(sin(b-a),cos(b-a))

// Index the existing centreline by successive left and right foot plants.
// The endpoints always end with both feet down, even for a short last leg.
// Sample in metres once. No curve searches or vector allocations per foot/frame.
export function planSteps(path,length,speed,briefing=false){
  const count=Math.max(2,Math.round(length/(.57+.18*(speed-1.15))))
  const p=new T.Vector2(),a=p.clone(),b=p.clone()
  const marks=Array.from({length:count+1},(_,i)=>{
    const u=i/count
    path.getPoint(u,p)
    path.getPoint(Math.max(0,u-.16/length),a)
    path.getPoint(Math.min(1,u+.16/length),b)
    return {x:p.x,z:p.y,yaw:atan2(a.x-b.x,a.y-b.y)}
  })
  const feet=[{side:-1},{side:1}]
  const mark=(i,back)=>marks[back?count-i:i]
  return (sample,returning,turn)=>{
    const q=Math.min(count,Math.max(0,sample.distance*count/length))
    const step=Math.round(q),back=returning?PI:0
    const gaze=Math.min(count,q+.67),k=Math.floor(gaze)
    const near=mark(k,back),next=mark(Math.min(count,k+1),back)
    // Eyes lead the shoulders into a corner, then settle on the next aisle.
    sample.ahead=delta(sample.yaw,near.yaw+back+delta(near.yaw,next.yaw)*(gaze-k))
    sample.phase=PI*q
    sample.feet=feet
    for(const foot of feet){
      const s=foot.side
      const moving=step%2===0?s===1:s===-1
      const from=mark(moving?Math.max(0,step-1):step,back)
      const to=mark(moving?Math.min(count,step+1):step,back)
      const u=moving?smooth(q-step,step===0?0:-.445,step===count?0:.445):0
      // Turn in short weight transfers at the destination. The trailing
      // shoe follows the first, instead of twisting both feet on the spot.
      let pivot
      if(briefing){
        // Either end of the table must be a stable two-foot stance at 90°.
        const u=Math.abs(turn),lead=s*Math.sign(turn)>0
        const first=lead?0:.19,last=lead?.31:.5
        pivot=Math.sign(turn)*(smooth(u,first,last)+smooth(u,first+.5,last+.5))
      }else pivot=s>0?smooth(turn,0,.42)+smooth(turn,.52,.95):smooth(turn,.15,.58)+smooth(turn,.65,1)
      const angle=pivot*PI*.5
      const rise=Math.sin(PI*u)
      const radius=s*.103
      const start=from.yaw+back+angle,end=to.yaw+back+angle
      const x=lerp(from.x+radius*cos(start),to.x+radius*cos(end),u)-sample.x
      const z=lerp(from.z-radius*sin(start),to.z-radius*sin(end),u)-sample.z
      foot.x=x*cos(sample.yaw)-z*sin(sample.yaw)
      foot.z=z*cos(sample.yaw)+x*sin(sample.yaw)
      foot.yaw=delta(sample.yaw,start+delta(start,end)*u)-s*.076
      foot.lift=rise*(.076-.026*u)*(step===0||step===count?.58:1)+.039*Math.abs(sin(pivot*PI))
      foot.pitch=rise*(u-.55)*.88
    }
  }
}
