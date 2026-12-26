import {serviceRuns} from './rig/shopDetails'
import * as T from 'three'
import {group,box,batch,shaft} from './workshop'

// Interior surfaces face into the plant. From above, the camera sees
// through them. Below the eaves the same walls close the space naturally.
export function lineBuilding(root,m){
  const interior=group(root)
  const panel=new T.MeshStandardMaterial({color:0xb7babc,roughness:.75,metalness:.21})
  function wall(x,y,z,w,h,rx,ry){
    const plane=new T.Mesh(new T.PlaneGeometry(w,h),panel)
    plane.position.set(x,y,z);plane.rotation.set(rx,ry,0)
    interior.add(plane)
  }
  wall(0,17.8,0,216,128,Math.PI/2,0)
  wall(0,8.9,63.93,216,17.8,0,Math.PI)
  wall(0,8.9,-63.93,216,17.8,0,0)
  for(const s of [-1,1])wall(107.8*s,8.9,0,128,17.8,0,-s*Math.PI/2)
  const fixtures=group(interior)
  for(let z=-56;z<=56;z+=16){
    box(fixtures,m.graphite,0,16.52,z,215,.63,.31)
    for(let x=-99;x<100;x+=12){
      for(const s of [-1,1])shaft(fixtures,m.iron,x+s*1.64,15.75,z,.024,1.23)
      box(fixtures,m.iron,x,15.16,z,4.29,.22,.59)
      box(fixtures,m.led,x,15.04,z,4.18,.037,.38)
    }
  }
  serviceRuns(fixtures,m)
  batch(fixtures)
  fixtures.traverse(o=>o.castShadow=false)
  return (eye)=>{
    interior.visible=eye.y<17.79&&Math.abs(eye.x)<107.8&&Math.abs(eye.z)<63.93
    fixtures.visible=eye.y<12.9
  }
}

// Freeze inactive machinery at its start pose. Instance identical fasteners,
// rollers and rails without changing their world transforms or surface finish.
export function parkedStation(obj){
  obj.updateWorldMatrix(true,true)
  const parked=new T.Group(),buckets=new Map(),mat=new T.Matrix4()
  obj.traverseVisible(o=>{
    if(!o.isMesh||o.geometry.drawRange.count===0||o.material.transparent)return
    const key=o.geometry.uuid+o.material.uuid
    if(!buckets.has(key))buckets.set(key,{o,transforms:[]})
    for(let k=0;k<(o.isInstancedMesh?o.count:1);k++){
      if(o.isInstancedMesh)o.getMatrixAt(k,mat)
      else mat.identity()
      buckets.get(key).transforms.push(mat.clone().premultiply(o.matrixWorld))
    }
  })
  for(const {o,transforms} of buckets.values()){
    const batch=new T.InstancedMesh(o.geometry,o.material,transforms.length)
    transforms.forEach((a,i)=>batch.setMatrixAt(i,a))
    batch.castShadow=o.castShadow;batch.receiveShadow=o.receiveShadow
    parked.add(batch)
  }
  return parked
}
