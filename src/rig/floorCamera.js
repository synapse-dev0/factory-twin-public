import * as T from 'three'
import {stations} from './engineeringPlan.js'
import {phaseMs,overviewSteps} from './floorOrientation.js'

// Each shot includes the real workbench below its projected output. Keep
// the two independent validation desks together, even on narrow screens.
export function tourCamera(camera,orbit,wideEye,wideAim){
  const aspect=camera.aspect
  const vertical=2/camera.projectionMatrix.elements[5]
  const initial={eye:camera.position.clone(),target:orbit.target.clone()}
  function shot(a,b=a){
    const pair=a!==b
    const [x,z]=stations[a],[u,v]=stations[b]
    const distance=Math.max(pair?18:12.8,(pair?45:22)/aspect)/vertical
    const direction=new T.Vector3(pair?0:.095,pair?1.1:.90,1).normalize()
    const right=new T.Vector3(0,1,0).cross(direction).normalize()
    const up=direction.clone().cross(right)
    const target=new T.Vector3((x+u)/2,1.05,(z+v)/2)
    target.addScaledVector(up,distance*vertical*.20)
    return {target,eye:direction.multiplyScalar(distance).add(target)}
  }
  const wide={eye:wideEye.clone(),target:wideAim.clone()}
  const views=[initial,...overviewSteps.map(({desks})=>desks.length?shot(...desks):wide)]
  // The travel straddles the handoff. The dwell is stationary, including
  // while paused, and the final receiving step restores the exact fitted view.
  return clock=>{
    const phase=clock.index+clock.elapsed/phaseMs
    const i=Math.min(overviewSteps.length-1,Math.floor(phase+.12))
    const t=T.MathUtils.smootherstep(phase-i,i===0?0:-.12,.275)
    const a=views[i],b=views[i+1]
    camera.position.lerpVectors(a.eye,b.eye,t)
    orbit.target.lerpVectors(a.target,b.target,t)
    if(i>0&&a!==wide&&b!==wide)camera.position.y+=Math.sin(Math.PI*t)**2*a.target.distanceTo(b.target)*.30
    camera.lookAt(orbit.target)
  }
}
