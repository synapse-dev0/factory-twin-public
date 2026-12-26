import * as T from 'three'
import {plateBlank,stockScale} from './processTooling'
import {partMaterial} from './productFinish'
import {plateMarks} from './plateAnnotations'

// Project from the same millimetre frame as the machined solid. The drawing
// origin changes between the rig sheets and the excavator profile drawings.
export function measureStock(mesh,r){
  const frame=new T.Object3D()
  frame.position.z=r.thick/2
  if(r.W>r.L)frame.rotation.z=-Math.PI/2
  frame.scale.y=r.model?1:-1
  mesh.add(frame)
  return plateMarks(r,frame,true)
}

// Cutaway study: the removed solid is the difference between two operations.
// It uses the same stock coordinates as the finished workpiece and never
// represents an actual cutter, a tool motion or a programmed sequence.
function removedMaterial(work,xy,k){
  const {op,drawing:r,settings,beforeHoles}=work.process
  const removed=new T.Group()
  const point=pt=>new T.Vector2(...xy(pt).map(v=>v/k))
  if(op.id==='profile'){
    const {L,W,outline}=r,m=settings.margin
    const scrap=new T.Shape([[-m,-m],[L+m,-m],[L+m,W+m],[-m,W+m]].map(point))
    scrap.holes.push(new T.Path(outline.map(point)))
    add(scrap)
  }else if(op.id==='rough'||op.id==='semi'||op.id==='finish'){
    r.holes.forEach(([x,y,radius],i)=>{
      const {x:u,y:v}=point([x,y])
      const slug=new T.Shape()
      slug.absarc(u,v,radius,0,2*Math.PI,false)
      if(op.id!=='rough'){
        const hole=new T.Path()
        hole.absarc(u,v,beforeHoles[i][2],0,2*Math.PI,true)
        slug.holes.push(hole)
      }
      add(slug)
    })
  }
  function add(shape){
    const g=new T.ExtrudeGeometry(shape,{depth:r.thick,bevelEnabled:false,curveSegments:40})
    const mat=new T.MeshStandardMaterial({color:0xf1a647,metalness:.43,roughness:.33,
      emissive:0x613206,transparent:true,depthWrite:false,side:T.DoubleSide})
    const mesh=new T.Mesh(g,mat)
    mesh.name='Removed stock / '+op.id
    removed.add(mesh)
    const lines=new T.LineSegments(new T.EdgesGeometry(g,18),
      new T.LineBasicMaterial({color:0xffda87,transparent:true,depthWrite:false}))
    lines.renderOrder=1
    removed.add(lines)
  }
  return removed
}

// The highlighted metal is the material still to remove. Neither contour
// nor ring is a toolpath. This study does not create a cutter or an NC trace.
export function processSpecimen(parent,{group,obj,compact,cyl,metal,contact}){
  const pedestal=group(parent)
  const dark=new T.MeshStandardMaterial({color:0x182935,roughness:.47,metalness:.54})
  const edge=new T.MeshStandardMaterial({color:0x607888,roughness:.36,metalness:.78})
  contact(pedestal,0,0,4.2,4.2,false,.012)
  for(const [y,r,h,mat] of [[.063,1.88,.105,dark],[.13,1.93,.028,edge],[.18,1.92,.07,dark]]){
    obj(pedestal,new T.CylinderGeometry(r,r,h,144),mat,0,y,0)
  }
  for(const radius of [1.65,1.68,1.83,1.9]){
    obj(pedestal,new T.RingGeometry(radius,radius+.006,144),edge,0,.216,0).rotation.x=-Math.PI/2
  }
  for(let i=0;i<36;i++){
    const a=i*Math.PI/18,x=Math.cos(a)*1.755,z=Math.sin(a)*1.755
    cyl(pedestal,edge,x,.217,z,.038,.003)
    cyl(pedestal,0x07121a,x,.219,z,.026,.003)
    if(i%3===0)cyl(pedestal,metal,x,.221,z,.019,.004)
  }
  compact(pedestal)
  let sample,key='',mark,removed,inspect
  function update(work){
    const {op,drawing:r,method,sampling,stage,settings}=work.process
    const next=[r.key,op.id,r.L,r.W,r.thick,r.outline,r.holes,r.p.spec,settings.margin,settings.allowance,settings.semi,settings.semiPercent,settings.finishMethod,method,stage,work.process.activeIssue].join('/')
    if(next===key)return
    key=next
    if(sample){
      parent.remove(sample)
      sample.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
    }
    // Keep the same pixels per millimetre as the blank loses its perimeter.
    const {geometry,k,xy}=plateBlank(r,stockScale(work.r))
    sample=obj(parent,geometry,partMaterial(r.part),0,.222,0)
    sample.name='Process stock '+r.part.id
    sample.rotation.x=-Math.PI/2
    sample.scale.setScalar(k)
    mark=measureStock(sample,r)
    removed=removedMaterial(work,xy,k)
    sample.add(removed)
    inspect=[]
    const line=(points,color)=>{
      const path=points.map(([x,y])=>{
        const [a,b]=xy([x,y])
        return new T.Vector3(a/k,b/k,r.thick+.0016/k)
      })
      const outline=new T.LineLoop(new T.BufferGeometry().setFromPoints(path),new T.LineBasicMaterial({color,toneMapped:false}))
      sample.add(outline)
      return outline
    }
    if(op.id==='stock'){
      const offset=work.process.settings.margin
      line(work.r.outline.map(([x,y])=>[x+offset,y+offset]),0x68ffe0)
    }
    if(op.id==='profile')line(r.outline,0x69dfff)
    if(['rough','semi','finish','check','gate','receive'].includes(op.id)){
      const cut=stage==='rough'||stage==='semi'
      const color=cut?(work.process.activeIssue?0xff6456:0xffb650):0x65e7ff
      const samples=[]
      r.holes.forEach(([x,y,rad],i)=>{
        const design=work.r.row.holes[i][2]
        const [u,v]=xy([x,y])
        if(design>rad){
          const ring=new T.Mesh(new T.RingGeometry(rad,design,96),new T.MeshBasicMaterial({color,toneMapped:false}))
          ring.position.set(u/k,v/k,r.thick+.001/k)
          sample.add(ring)
        }
        const edge=line(Array.from({length:96},(_,j)=>[x+design*Math.cos(j*Math.PI/48),y+design*Math.sin(j*Math.PI/48)]),color)
        if(sampling){
          inspect.push(edge)
          const count=method?12:4
          for(let a=0;a<count;a++){
            const angle=a*Math.PI*2/count
            samples.push(new T.Vector3(u/k+rad*Math.cos(angle),v/k+rad*Math.sin(angle),r.thick+.005/k))
          }
        }
      })
      if(samples.length){
        const points=new T.Points(new T.BufferGeometry().setFromPoints(samples),
          new T.PointsMaterial({color:0xfdf4bb,size:5,sizeAttenuation:false,toneMapped:false}))
        points.name='Inspection features'
        sample.add(points)
      }
    }
  }
  function show(work,mix){
    update(work)
    pedestal.position.y=work.process.op.id==='check'?-.88*(1-T.MathUtils.smoothstep(mix,.28,.57)):0
    removed.visible=!!removed.children.length&&mix<1
    if(removed.visible){
      const lift=T.MathUtils.smoothstep(mix,.04,.95)
      removed.position.z=(.001+lift*.5)/sample.scale.x
      const a=1-T.MathUtils.smoothstep(mix,.42,1)
      for(const item of removed.children)item.material.opacity=a*(item.isMesh?.84:1)
    }
    for(const edge of inspect)edge.geometry.setDrawRange(0,Math.round(96*T.MathUtils.smoothstep(mix,.45,.94)))
  }
  return {update:show,annotate:(...args)=>mark?.(...args)}
}
