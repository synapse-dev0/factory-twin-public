// In-place inspection on the design table. The desktop model is batched by
// finish. Only the selected drawing needs an individually addressable mesh.
import * as T from 'three'
import {onPlate,plateMarks} from './plateAnnotations.js'
import {inspectionMark} from './inspectionMark.js'
import {supplyMeasure} from './supplyMeasure.js'
import {ids} from './simulation.js'
import {shapeOf} from './partView.js'
import {drawingGeometry} from './excavatorView.js'
import {partMaterial} from './productFinish.js'

const vector=(...v)=>new T.Vector3(...v)
const up=vector(0,1,0)
const mint=0x63ecce,amber=0xff7035
const yaw=-.15

// Keep the real depth ordering of the selected faces, including the walls of
// the bores, in front of the covering panels. This uses the same depth buffer
// and camera as the room, without a second renderer or screen-space proxy.
function foreground(shader){
  shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',
    '#include <project_vertex>\ngl_Position.z = gl_Position.z * .095 - .90 * gl_Position.w;')
}
function unitCenter(unit){
  const bounds=new T.Box3()
  for(const child of unit.children){
    if(!child.isMesh||child.name==='SP')continue
    child.updateMatrix()
    if(!child.geometry.boundingBox)child.geometry.computeBoundingBox()
    bounds.union(child.geometry.boundingBox.clone().applyMatrix4(child.matrix))
  }
  unit.updateMatrix()
  return bounds.getCenter(vector()).applyMatrix4(unit.matrix)
}

// Rig steelwork is drawn relative to its assembly. Excavator drawings, the
// crawler, the deck and the rope path use coordinates from the machine datum.
function seat(r,stand){
  const p=r.part
  const shift=vector()
  if(!r.model&&p.index>=2&&p.index<=8){
    shift.copy(unitCenter(stand.getObjectByName(ids[p.index])))
    if(p.index===8)shift.y=0
  }
  const axis=p.axis
  const pitch=p.shape==='sheet'&&axis==='y'?1.07:axis==='y'?.45:.27
  const azimuth=p.shape==='sheet'&&axis==='x'?1.02:.27
  const eye=vector().setFromSphericalCoords(1,Math.PI/2-pitch,azimuth)
  const towards=eye.clone().applyAxisAngle(up,-yaw)
  // For a paired plate or repeated fastener, inspect the nearest occurrence.
  const best=p.positions.reduce((a,b)=>vector(...b).dot(towards)>vector(...a).dot(towards)?b:a)
  const [x,y,z,angle=0]=best
  const position=shift.addScaledVector(vector(x,y,z),.001)
  const sx=r.model===1&&p.base?(p.index===0?.93:.89):1
  position.x*=sx
  return {position,angle,sx,eye}
}

function focusMaterial(base,part){
  const m=base?base.clone():partMaterial(part)
  m.transparent=false;m.opacity=1;m.depthWrite=true
  if(base){
    m.onBeforeCompile=foreground
  }else{
    const finish=m.onBeforeCompile,key=m.customProgramCacheKey()
    m.onBeforeCompile=shader=>{finish(shader);foreground(shader)}
    m.customProgramCacheKey=()=>key+'-checked'
  }
  return m
}
function subdued(base){
  const m=new T.MeshStandardMaterial({roughness:.56,metalness:.32,
    transparent:true,opacity:.72,depthWrite:true,side:base.side})
  m.color.copy(base.color).lerp(new T.Color(0x294252),.73).multiplyScalar(.67)
  return m
}
export function deskFocus(table,fleet,palette){
  const originals=new Map(),temporary=new Set()
  const center=vector(),eye=vector(),bounds=new T.Box3()
  let key='',overlay=null,mark=null,dimensions=null,rings=null,assembly=false,choice=-1
  function clear(){
    for(const [mesh,material] of originals)mesh.material=material
    for(const resource of temporary)resource.dispose()
    overlay?.removeFromParent()
    mark?.root.removeFromParent()
    temporary.clear();originals.clear()
    overlay=mark=dimensions=rings=null;choice=-1;key=''
  }
  function owned(resource){temporary.add(resource);return resource}
  function highlight(stand,unit){
    const muted=new Map(),selected=new Map()
    const meshes=new Set()
    unit?.traverse(o=>{if(o.isMesh)meshes.add(o)})
    stand.traverse(o=>{
      if(!o.isMesh)return
      const original=o.material
      originals.set(o,original)
      const chosen=meshes.has(o),cache=chosen?selected:muted
      if(!cache.has(original)){
        const copy=owned(chosen?focusMaterial(original):subdued(original))
        cache.set(original,copy)
      }
      o.material=cache.get(original)
    })
  }
  function mountPart(r,stand){
    const p=r.part
    const {position,angle,sx,eye:view}=seat(r,stand)
    eye.copy(view)
    const geo=owned(r.model?drawingGeometry(p,palette):shapeOf(p,palette))
    overlay=new T.Group()
    overlay.name='Checked drawing '+p.id
    overlay.position.copy(position)
    overlay.scale.set(.001*sx,.001,.001)
    // Keep material contrast and machining marks under the inspection tint.
    // Only this temporary geometry is modified, never the shared BOM mesh.
    const body=new T.Mesh(geo,owned(focusMaterial(null,p)))
    if(r.source!==2){
      const {color}=geo.attributes
      for(let i=0;i<color.count;i++){
        const level=.78+.22*color.getY(i)
        color.setXYZ(i,level,level,level)
      }
      body.material.color.set(mint)
      body.material.emissive.set(mint)
      body.material.emissiveIntensity=.12
    }
    body.name=p.id
    body.rotation.z=angle
    overlay.add(body)
    stand.getObjectByName('Product datum').add(overlay)
    if(r.source===2)return overlay
    const line=owned(new T.LineBasicMaterial({color:0xbffff3,transparent:true,opacity:.82,depthWrite:false}))
    line.onBeforeCompile=foreground
    const edge=new T.LineSegments(owned(new T.EdgesGeometry(geo,32)),line)
    edge.renderOrder=4
    body.add(edge)
    if(r.row){
      rings=new T.Group()
      const circle=owned(new T.MeshBasicMaterial({color:0xffdb89,side:T.DoubleSide}))
      circle.onBeforeCompile=foreground
      const turn=new T.Object3D()
      if(p.axis==='x')turn.rotateY(Math.PI/2)
      if(p.axis==='y')turn.rotateX(-Math.PI/2)
      if(p.angle===90){
        if(p.axis==='x')turn.rotateOnWorldAxis(vector(1,0,0),Math.PI/2)
        else turn.rotateOnWorldAxis(vector(0,0,1),Math.PI/2)
      }
      rings.quaternion.copy(turn.quaternion)
      for(const [a,b,rad] of r.row.holes){
        const width=Math.min(rad*.22,Math.max(r.L,r.W)*.008)
        const annulus=owned(new T.RingGeometry(rad,rad+width,64))
        for(const sign of [-1,1]){
          const ring=new T.Mesh(annulus,circle)
          ring.position.copy(onPlate(r,a,b,sign*(r.thick/2+.6)))
          rings.add(ring)
        }
      }
      body.add(rings)
      dimensions=plateMarks(r,rings)
    }
    return overlay
  }
  function prepare(r,measure){
    const {stand,lift}=fleet[r.model]
    lift.position.y=0
    assembly=!r.part
    const unit=assembly?stand.getObjectByName(ids[r.index]):null
    highlight(stand,unit)
    const object=unit||mountPart(r,stand)
    if(unit)eye.set(.31,r.index===8?.13:.78,1).normalize()
    if(r.source===2){
      const paint=new T.MeshBasicMaterial({color:mint,depthTest:false,depthWrite:false,
        toneMapped:false,transparent:true,side:T.DoubleSide})
      mark=inspectionMark(r,measure||supplyMeasure(r),unit||object.children[0],paint)
      for(const item of mark.root.children){owned(item.geometry);owned(item.material)}
    }
    // Size the shot at the end of the turn, even if the user clicked halfway
    // through an idle revolution. Restore immediately before the next draw.
    const previous=table.rotation.y
    table.rotation.y=yaw
    table.updateWorldMatrix(true,true)
    bounds.setFromObject(object,true).getCenter(center)
    table.rotation.y=previous
    table.updateWorldMatrix(true,true)
  }
  function sync(check){
    const r=check?.project
    const next=r?[r.model,r.key,r.p.version,r.part?.id,r.part?.dims,r.p.spec,r.thick,r.holes,r.source,check.measure?.nominal].join('/'):''
    const changed=next!==key
    if(changed){
      clear()
      if(r){prepare(r,check.measure);key=next}
    }
    if(r&&choice!==check.option){
      choice=check.option
      if(mark){
        const mismatch=check.measure?check.measure.delta!==0:choice===1
        mark.material.color.set(mismatch?amber:mint)
      }
      if(rings)rings.visible=choice===1
    }
    return changed
  }
  function frame(aim,delta,aspect,vertical){
    aim.copy(center);delta.copy(eye)
    const side=vector().crossVectors(up,eye).normalize()
    const top=vector().crossVectors(eye,side)
    // Perspective fit each corner against the unobscured part of the canvas.
    let distance=.04
    for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
      const vec=vector(x,y,z).sub(center)
      const radius=Math.max(Math.abs(vec.dot(side))/(aspect*(assembly?.68:.53)),Math.abs(vec.dot(top))/(assembly?.74:.48))
      distance=Math.max(distance,vec.dot(eye)+2*radius/vertical)
    }
    return distance
  }
  function annotate(...args){
    if(dimensions)dimensions(...args,choice===1)
    else mark?.annotate(...args)
  }
  return {sync,clear,frame,annotate,get active(){return !!key},yaw}
}
