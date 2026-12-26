import * as T from 'three'
import {easeAt} from './explosion.js'

// The service view has a fixed basis in world space. It describes the final
// approach, not the live camera. Turning the rig still reveals the full depth,
// even when looking at a long train of shafts or the opposite row of bolts.
export const azimuth=.68,elevation=.335
const sa=Math.sin(azimuth),ca=Math.cos(azimuth),se=Math.sin(elevation),ce=Math.cos(elevation)
const across=new T.Vector3(ca,0,-sa)
const up=new T.Vector3(-sa*se,ce,-ca*se)
const out=new T.Vector3(sa*ce,se,ca*ce)
const look=new T.Vector3(-.6,10.8,0)
const bays=[
  [-15.2,-13.4,2],[-14.9,-2.2,.4],[-11.1,10,-2],
  [2.5,-14.4,.45],[2.5,-4.7,0],[2.5,4.9,-.45],[3,14.7,-1.1],
  [13.7,1.8,2.1],[23,-.9,-1],[-22.7,10.2,-3.5]
].map(([u,v,d])=>look.clone().addScaledVector(across,u).addScaledVector(up,v).addScaledVector(out,d))

// Open paths in parallel, reserving room for the hardware before it
// reaches full extension. The final world-space layout is unchanged.
function expansion(p){
  return .52*easeAt(p,0,.54)+.48*easeAt(p,.05,1)
}
export function spreadBay(i,spread,centre,delta){
  return delta.subVectors(bays[i],centre).multiplyScalar(expansion(spread))
}

// One continuous arc around the entire machine. Widen both orthographic
// dimensions with the moving bays, then settle at the service angle.
export function explodedShot(t,p,aspect,length=4800,reduced=false){
  const base=easeAt(t,.04,.96),drift=expansion(p)
  const extra=(length-4800)*.001
  const rise=easeAt(p,0,.56),settle=easeAt(p,.55,1)
  const yaw=reduced?azimuth:.395-.39*easeAt(t,0,.48)+.34*easeAt(t,.44,1)
    +.54*rise+(azimuth-.885)*settle
  const pitch=reduced?elevation:.196+.26*rise+(elevation-.456)*settle
  const height=19.65+5.35*base+17*drift+Math.max(0,extra)
  const width=13.6+11.6*base+33.8*drift
  const target=new T.Vector3(.16-.54*base,7.91+2.36*base+extra*.5,0).lerp(look,drift)
  target.addScaledVector(across,-drift)
  // The outer rope travels above the mast as the camera arcs over it.
  target.y+=reduced?.41*base*(1-drift):1.32*rise*(1-settle)
  return {yaw,pitch,tall:Math.max(height,width/aspect),radius:32+6*base+20*drift,target}
}

// Increase spacing in the two directions that give separation at the
// resting angle. Preserve the distance along the third axis from the
// mechanical release. Neither mesh dimensions nor part counts change.
export function fanPart(pos,origin,mid,target,weight){
  if(!weight)return
  pos.add(mid).sub(origin)
  const du=(target[0]-pos.dot(across))*weight,dv=(target[1]-pos.dot(up))*weight
  pos.addScaledVector(across,du).addScaledVector(up,dv).add(origin).sub(mid)
}

// Ease from the displayed angle after manual or idle orbit. A rear view
// needs a longer return than a small nudge when playback begins.
// The path itself never integrates per-frame speed, time or direction.
export function shotController(camera,controls){
  const lastEye=new T.Vector3(),lastAim=new T.Vector3()
  let last=null,override=null,zoom=1
  function reset(){last=override=null}
  function follow(shot,clock){
    const {position}=camera,{target}=controls
    if(last&&last.clock===clock&&last.yaw===shot.yaw&&last.pitch===shot.pitch&&last.target.equals(shot.target))return
    if(last&&(camera.zoom!==zoom||!lastEye.equals(position)||!lastAim.equals(target))){
      const angles=new T.Spherical().setFromVector3(position.clone().sub(target))
      const angle=angles.theta-last.yaw
      override={yaw:Math.atan2(Math.sin(angle),Math.cos(angle)),pitch:Math.PI/2-angles.phi-last.pitch,
        zoom:camera.zoom,pan:target.clone().sub(last.target),travel:0}
    }
    if(last&&override){
      override.travel+=Math.abs(clock-last.clock)
      if(clock===0||clock===1)override=null
    }
    const hold=override?1-easeAt(override.travel,0,.115+.29*easeAt(Math.abs(override.yaw),.42,Math.PI)):0
    if(!hold)override=null
    target.copy(shot.target)
    let yaw=shot.yaw,pitch=shot.pitch
    zoom=1
    if(override){
      target.addScaledVector(override.pan,hold)
      yaw+=override.yaw*hold
      pitch+=override.pitch*hold
      zoom=override.zoom**hold
    }
    camera.zoom=zoom
    position.setFromSphericalCoords(shot.radius,T.MathUtils.clamp(Math.PI/2-pitch,.01,1.82),yaw).add(target)
    camera.lookAt(target)
    last={...shot,clock}
    lastEye.copy(position)
    lastAim.copy(target)
  }
  return {reset,follow}
}
