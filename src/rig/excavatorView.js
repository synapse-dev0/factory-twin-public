import * as T from 'three'
import {syncComparison} from './designOverlay.js'
import {shapeOf,syncGeometry} from './partView.js'
import {partMaterial,finishGeometry} from './productFinish.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {attachmentParts} from './excavatorGeometry.js'
import {easeAt} from './explosion.js'
import {azimuth,elevation} from './explodedShot.js'
import {fitAssembly} from './assemblyFocus.js'
import {tie} from './revealScene.js'

const V=(...a)=>new T.Vector3(...a)
const out=V().setFromSphericalCoords(1,Math.PI/2-elevation,azimuth)
const right=V().crossVectors(V(0,1,0),out).normalize(),up=V().crossVectors(out,right)
const plane=(x,y,z=0)=>V().addScaledVector(right,x).addScaledVector(up,y).addScaledVector(out,z)
const pivot=V(1.7,3.36,0)
const separated=[
  [-7.6,-5.3,0],[-8.2,.1,1],[-5.2,5.2,1], [.4,4.55,0],[5.3,4.4,.6],
  [10.7,-5.1,.8],[.3,-2.82,0],[10.35,4.45,-1],[6.14,-2.96,-.4],[-10.4,5.2,1.8]
]
const bays=[[-12.83,-9,0],[-16,1,0],[-1.6,1,.5],[-9,10.85,0],[6,10,0],
  [18,-9,.2],[5.2,-9,-.25],[18,9.8,-.5],[14,0,.1],[-21,10.5,0]]
export const excavatorLabels=[[-10,4.6],[-6.6,3.45],[-4.7,3.1],[7.7,3.56],[3.7,3.6],[4,2.9],[5.6,3.97],[4.65,4],[8.16,2.91],[-2.35,2.8]]
const neutral=new T.Color(0xffffff),highlight=new T.Color(1.42,1.37,1.2)
export function drawingGeometry(row,palette){
  let geo
  if(row.base)geo=shapeOf(row,palette)
  else{
    const pieces=attachmentParts(row).map(([kind,g])=>finishGeometry(g,kind,palette))
    if(pieces.length===1)geo=pieces[0]
    else{
      geo=mergeGeometries(pieces)
      for(const g of pieces)g.dispose()
    }
  }
  geo.clearGroups()
  geo.computeBoundingBox()
  return geo
}
function drawing(row,palette,mini){
  const geo=drawingGeometry(row,palette)
  const mesh=new T.InstancedMesh(geo,partMaterial(row),row.qty)
  mesh.name=row.id
  const dims=V(.001,.001,.001)
  const poses=row.positions.map(([x,y,z,a=0],j)=>{
    const rotation=new T.Quaternion().setFromAxisAngle(V(0,0,1),a)
    const scale=mini&&row.base?(row.index===0?.93:.89):1
    const transform=new T.Matrix4().makeScale(scale,1,1).multiply(new T.Matrix4().compose(V(x*.001,y*.001,z*.001),rotation,dims))
    const centre=geo.boundingBox.getCenter(V()).applyMatrix4(transform)
    return {transform,centre,offset:V(),end:plane(...row.targets[j])}
  })
  mesh.userData={row,poses,alpha:mesh.material.opacity}
  return mesh
}

// One set of instances throughout the journey. The first translation is
// rigid per assembly. The second moves each occurrence from its own seat.
export function excavatorView(scene,book,palette){
  const root=new T.Group()
  root.name=book.code+' inspection'
  scene.add(root)
  const units=[],centres=[],mounts=[],links=[],bounds=new T.Box3()
  for(const [i,rows] of book.groups.entries()){
    const unit=new T.Group()
    unit.name=book.names[i]
    root.add(unit);units.push(unit)
    const box=new T.Box3()
    for(const row of rows){
      const mesh=drawing(row,palette,book.model===1)
      unit.add(mesh)
      for(const {transform} of mesh.userData.poses)box.union(bounds.copy(mesh.geometry.boundingBox).applyMatrix4(transform))
    }
    const centre=box.getCenter(V())
    centres.push(centre.clone());mounts.push(centre)
    for(const mesh of unit.children)for(const pose of mesh.userData.poses){
      pose.offset.subVectors(pose.centre,centre)
      // Keep mechanical depth for manual orbit without stacking the two
      // track runs over each other in the resting service view.
      pose.end.addScaledVector(out,pose.offset.dot(out)*.38).sub(pose.offset)
    }
    links.push(tie(root,book.code+'-'+i))
  }
  const scratch=new T.Matrix4(),vec=V(),target=V()
  const selectedView=i=>({
    root:units[i],
    anchor(n,j,dest){
      const mesh=units[i].children[n]
      if(!mesh?.visible)return null
      const slot=mesh.userData.single==null?j:0
      mesh.getMatrixAt(slot,scratch)
      return mesh.geometry.boundingBox.getCenter(dest).applyMatrix4(scratch).applyMatrix4(mesh.matrixWorld)
    }
  })
  const views=units.map((_,i)=>selectedView(i))
  let last=''
  function sync(s,opacity,camera){
    const local=s.drill&&s.scope>0,one=local&&s.scope===2
    const expand=easeAt(s.explode,.02,.98),spread=easeAt(s.spread)
    const move=.55*easeAt(s.spread,0,.6)+.45*spread
    const key=[s.explode,s.spread,s.scope,s.selected,s.drawing,s.occurrence,s.spotlight,s.designBook?.scaleKey].join('/')
    const change=key!==last
    last=key
    root.visible=true
    for(const [i,unit] of units.entries()){
      const chosen=s.selected===i
      unit.visible=!local||chosen
      const centre=centres[i]
      if(change){
        centre.copy(mounts[i]).lerp(target.copy(pivot).add(plane(...separated[i])),expand)
        centre.lerp(target.copy(pivot).add(plane(...bays[i])),move)
        unit.position.subVectors(centre,mounts[i])
      }
      links[i](mounts[i],centre,camera,local||s.unitFocus?0:.42*expand*(1-easeAt(s.spread,0,.31)))
      if(!unit.visible)continue
      const alpha=opacity?.[i]??1
      for(const mesh of unit.children){
        const {row,poses,alpha:base}=mesh.userData,mat=mesh.material
        const active=chosen&&row.id===s.drawing
        mesh.visible=!local||(one?active:s.scope!==1||row.section===s.piece.section)
        if(!mesh.visible)continue
        mat.opacity=base*alpha
        mat.depthWrite=base===1&&alpha>.54
        if(mat.transparent!==(mat.opacity<1)){
          mat.transparent=mat.opacity<1
          mat.needsUpdate=true
        }
        if(!change)continue
        syncGeometry(mesh,s.designBook,palette,drawingGeometry)
        // A restrained rim keeps black hoses, clamps and seals legible on
        // the dark studio background without lightening the assembled cab.
        const hose=row.shape==='hose'||row.finish==='wire'
        mat.emissive.set(hose?(active||s.spotlight===i?0x597784:0x48596b):s.spotlight===i?0x333d40:active&&!one?0x17332e:0)
        mat.emissiveIntensity=active||s.spotlight===i?1:.08+.75*expand
        mesh.count=one?1:poses.length
        mesh.userData.single=one?s.occurrence:null
        for(let j=0;j<mesh.count;j++){
          const n=one?s.occurrence:j,pose=poses[n]
          scratch.copy(pose.transform)
          const ratio=s.designBook?.scales[row.id]
          if(ratio)scratch.scale(vec.set(1,1,ratio))
          vec.setFromMatrixPosition(scratch).addScaledVector(pose.end,spread)
          mesh.setMatrixAt(j,scratch.setPosition(vec))
          mesh.setColorAt(j,!one&&active&&s.occurrence===n?highlight:neutral)
        }
        syncComparison(mesh,s.designBook,palette,drawingGeometry,'z')
        mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
        mesh.computeBoundingSphere()
      }
    }
    if(change)root.updateMatrixWorld(true)
    return views[s.selected]
  }
  function shot(s,aspect){
    const t=easeAt(s.explode,.02,.98),p=easeAt(s.spread)
    const growth=.55*easeAt(s.spread,0,.6)+.45*p
    const yaw=s.reducedMotion?azimuth:-.58+1.18*t+(azimuth-.60)*p+.12*Math.sin(p*Math.PI)
    const pitch=s.reducedMotion?elevation:.245+.13*t+(elevation-.375)*p
    const wide={target:pivot.clone(),yaw,pitch,radius:46,
      tall:Math.max(9.9+8.6*t+15.4*growth,(14.9+16*t+23*growth)/aspect)}
    if(s.drill&&s.scope>0)return fitAssembly({...wide,yaw:azimuth,pitch:elevation},aspect,[units[s.selected]],s.scope===2?.085:.65)
    return wide
  }
  function pick(ray,preferred){
    const hits=ray.intersectObjects(units.filter(u=>u.visible).flatMap(u=>u.children.filter(m=>m.visible)),false)
    const h=hits.find(v=>v.object.userData.row.index===preferred)||hits[0]
    if(!h)return
    const {row,single}=h.object.userData
    return {drawing:row.id,index:row.index,occurrence:single??h.instanceId,distance:h.distance}
  }
  function dispose(){
    root.removeFromParent()
    root.traverse(o=>{o.geometry?.dispose();o.material?.dispose();if(o.isInstancedMesh)o.dispose()})
  }
  return {root,units,centres,sync,shot,pick,dispose,model:book.model}
}
