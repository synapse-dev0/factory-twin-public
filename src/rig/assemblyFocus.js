import * as T from 'three'
import {easeAt} from './explosion.js'

// Fit the projected corners of the actual instances. Projecting one world
// bounding box for the whole group would include large empty corners,
// particularly on the diagonal runs of rollers, shafts and cables.
export function fitAssembly(wide,aspect,roots,minSpan=.65){
  const {yaw,pitch}=wide
  const eye=new T.Vector3().setFromSphericalCoords(1,Math.PI/2-pitch,yaw)
  const basis=new T.Matrix4().lookAt(eye,new T.Vector3(),new T.Vector3(0,1,0))
  const view=basis.clone().transpose()
  const bounds=new T.Box3(),box=new T.Box3(),matrix=new T.Matrix4()
  for(const root of roots){
    root.updateWorldMatrix(true,true)
    root.traverseVisible(mesh=>{
      if(!mesh.isMesh)return
      if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox()
      for(let j=0;j<(mesh.isInstancedMesh?mesh.count:1);j++){
        if(mesh.isInstancedMesh)mesh.getMatrixAt(j,matrix)
        else matrix.identity()
        matrix.premultiply(mesh.matrixWorld).premultiply(view)
        bounds.union(box.copy(mesh.geometry.boundingBox).applyMatrix4(matrix))
      }
    })
  }
  if(bounds.isEmpty())return wide
  const size=bounds.getSize(new T.Vector3())
  const target=bounds.getCenter(new T.Vector3()).applyMatrix4(basis)
  const tall=1.23*Math.max(size.y,size.x/aspect,minSpan)
  return {...wide,target,tall:Math.min(wide.tall,tall)}
}

// Project the actual outline once per pick. A diagonal arm or a ring
// occupies much less screen space than the corners of its bounding box.
function fitDrawing(wide,aspect,mesh){
  const eye=new T.Vector3().setFromSphericalCoords(1,Math.PI/2-wide.pitch,wide.yaw)
  const size=mesh.geometry.boundingBox.getSize(new T.Vector3())
  const axes=['x','y','z'].sort((a,b)=>size[a]-size[b])
  if(size[axes[0]]<size[axes[1]]*.36){
    // Turn slightly towards the broad face of plates and thin flanges.
    const normal=new T.Vector3()
    normal[axes[0]]=1
    normal.transformDirection(mesh.matrixWorld)
    const dot=eye.dot(normal)
    if(Math.abs(dot)<.8)eye.addScaledVector(normal,(dot<0?-1:1)*(.9-Math.abs(dot))).normalize()
  }
  const basis=new T.Matrix4().lookAt(eye,new T.Vector3(),new T.Vector3(0,1,0))
  const transform=basis.clone().transpose().multiply(mesh.matrixWorld)
  const points=mesh.geometry.attributes.position,bounds=new T.Box3(),v=new T.Vector3()
  for(let i=0;i<points.count;i++)bounds.expandByPoint(v.fromBufferAttribute(points,i).applyMatrix4(transform))
  bounds.getSize(size)
  const tall=1.64*Math.max(size.y,size.x/aspect,.008)
  return {...wide,tall,target:bounds.getCenter(v).applyMatrix4(basis),
    yaw:Math.atan2(eye.x,eye.z),pitch:Math.asin(eye.y)}
}

// This transition owns no model transforms or timeline values. Both directions
// start at the displayed view, even mid-flight or after a manual orbit/zoom.
export function assemblyFocus(camera,controls,count){
  const opacity=Array(count).fill(1)
  let index=-1,drawing=null,closeUp=null,ready=false,flight=null,frame=null,held=null
  function reset(){
    index=-1;drawing=null;closeUp=null;ready=false;flight=frame=held=null;opacity.fill(1)
  }
  function interrupt(){
    if(flight)held=frame
  }
  function begin(next,now,reduced,copy=null){
    const changed=index!==next||drawing!==copy
    if(changed){
      const angles=new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target))
      flight=ready&&!reduced?{
        start:now,opacity:opacity.slice(),detail:!!(copy||drawing),
        between:index>=0&&next>=0&&(index!==next||!!drawing&&!!copy),
        yaw:angles.theta,pitch:Math.PI/2-angles.phi,radius:angles.radius,
        tall:(camera.top-camera.bottom)/camera.zoom,target:controls.target.clone()
      }:null
      index=next;drawing=copy;closeUp=null;held=null
    }
    ready=true
    if(reduced)flight=null
    const f=flight?easeAt(now-flight.start,0,flight.between?650:540):1
    for(let i=0;i<count;i++){
      const end=index<0?1:drawing?(i===index ? .115 : .028):(i===index ? 1 : .14)
      opacity[i]=flight?T.MathUtils.lerp(flight.opacity[i],end,f):end
    }
    if(flight)flight.f=f
    if(f===1)flight=null
    return changed
  }
  function compose(wide,aspect,roots,subject=null){
    if(held)return held
    if(subject&&(closeUp?.subject!==subject||closeUp.aspect!==aspect)){
      closeUp={subject,aspect,shot:fitDrawing(wide,aspect,subject)}
    }
    const end=subject?closeUp.shot:index<0?wide:fitAssembly(wide,aspect,roots)
    if(!flight)return frame=end
    const {f,yaw,target,pitch,tall,radius,between}=flight
    const angle=end.yaw-yaw
    // Back off slightly while travelling across the rig between selections.
    const lift=between?Math.min(wide.tall*.4,target.distanceTo(end.target)*.55/Math.min(aspect,1)):0
    // A small fastener can be a thousand times smaller than the machine.
    // Interpolate scale logarithmically and keep the destination in frame.
    const ratio=end.tall/tall
    const zoom=flight.detail&&!between&&Math.abs(ratio-1)>.01
    const span=zoom?tall*ratio**f:T.MathUtils.lerp(tall,end.tall,f)
    const travel=zoom?(span-tall)/(end.tall-tall):f
    return frame={
      target:target.clone().lerp(end.target,travel),
      yaw:yaw+Math.atan2(Math.sin(angle),Math.cos(angle))*f,
      pitch:T.MathUtils.lerp(pitch,end.pitch,f),radius:T.MathUtils.lerp(radius,end.radius,f),
      tall:span+lift*Math.sin(Math.PI*f)**2
    }
  }
  return {begin,compose,reset,interrupt,opacity,get moving(){return !!flight}}
}
