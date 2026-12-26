import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {ids} from './simulation'
import {shellSurface} from './productFinish'

import {excavatorBook} from './excavatorBook.js'
import {attachmentParts} from './excavatorGeometry.js'

function group(p,name){
  const g=new T.Group();p.add(g);g.name=name;return g
}

// The factory viewport sleeps while the remote floor is active. Snapshot only
// transforms. The design viewer owns the meshes, custom finish shaders and maps.
export function designSnapshot(model,p,plan,plant=null){
  model.sync(p,plan,-1,0,null,false,true,0)
  const root=model.root.clone(true)
  root.visible=true
  const borrowed=new Set()
  root.traverse(o=>{
    if(o.geometry)borrowed.add(o.geometry)
    if(o.material)borrowed.add(o.material)
    if(o.material?.map)borrowed.add(o.material.map)
  })
  if(plant)for(const item of Object.values(plant)){
    if(item)borrowed.add(item)
    if(item?.map)borrowed.add(item.map)
  }
  // Match current product dimensions and restore the solid finish after a
  // visit to the exploded view. Other office meshes are independent of this.
  function refresh(fleet,params,layout){
    model.sync(params,layout,-1,0,null,false,true,0)
    const plate=model.sideplate
    for(const copy of [fleet[0].stand,fleet[0].copy]){
      for(const i of [4,5,6,9]){
        const unit=copy.getObjectByName(ids[i])
        unit.position.copy(model.units[i].position)
        unit.scale.copy(model.units[i].scale)
      }
      const side=copy.getObjectByName('SP')
      borrowed.delete(side.geometry)
      side.geometry=plate.geometry
      side.scale.copy(plate.scale);side.position.copy(plate.position)
      side.userData.id=plate.userData.id
    }
    borrowed.add(plate.geometry)
  }
  return {root,palette:model.palette,borrowed,plant,refresh}
}

// Illustrative excavators. Scale the actual undercarriage and cab modules as
// coherent groups, then fit purpose-built front equipment at the slew deck.
export function* excavatorArm(parent,palette,mini){
  const buckets=new Map()
  const pivot=group(parent,mini?'Compact front attachment':'Long reach front attachment')
  // Batch by finish only on the desk. Retain the individual part records
  // for full disassembly, without adding hundreds of draws to the office.
  for(const rows of excavatorBook(mini?1:2).groups.slice(3)){
    for(const row of rows)for(const [kind,geo] of attachmentParts(row)){
      if(!buckets.has(kind))buckets.set(kind,[])
      for(const [x,y,z,a] of row.positions){
        buckets.get(kind).push(geo.clone().rotateZ(a).translate(x,y,z).scale(.001,.001,.001))
      }
      geo.dispose()
    }
    yield
  }
  for(const [kind,parts] of buckets){
    const pieces=parts.map(g=>g.index?g.toNonIndexed():g)
    const mesh=new T.Mesh(mergeGeometries(pieces),new T.MeshStandardMaterial({...palette[kind]}))
    mesh.name=(mini?'Compact ':'Medium ')+kind
    mesh.material.onBeforeCompile=shellSurface
    mesh.castShadow=mesh.receiveShadow=true
    pivot.add(mesh)
    for(const g of new Set([...pieces,...parts]))g.dispose()
  }
}
export function* engineeringFleet(table,review,snapshot){
  const {root,palette}=snapshot
  const fleet=[]
  for(const i of [0,1,2]){
    const stand=group(table,['Design rig','Compact excavator','Medium excavator'][i])
    const rig=group(stand,'Product datum'),mini=i===1
    const scale=[.21,.225,.263][i]
    rig.scale.setScalar(scale)
    rig.position.set(i===0?-.10:mini?-.42:-.534,.023*scale,0)
    const lift=group(rig,'Above slew bearing')
    const track=root.getObjectByName(ids[0]).clone(true)
    rig.add(track)
    for(const name of ids.slice(1,i?2:ids.length)){
      const module=root.getObjectByName(name).clone(true)
      lift.add(module)
    }
    if(i){
      // Both are studies of the same manufacturing platform. The undercarriage,
      // cab, counterweight, handrails and power unit retain the original finish.
      if(mini){track.scale.x=.93;lift.getObjectByName('House').scale.x=.89}
      yield* excavatorArm(lift,palette,mini)
    }
    // Physical desktop models all use a common reduction of their design
    // units. The second set is half that size on the joint review desk.
    const copy=stand.clone(true)
    stand.scale.setScalar(1/(16*scale))
    copy.scale.setScalar(1/(32*scale))
    copy.position.set((i-1)*.73,0,-.087)
    review.add(copy)
    fleet.push({stand,copy,lift,track,scale,axisX:rig.position.x*stand.scale.x})
    yield
  }
  return fleet
}
