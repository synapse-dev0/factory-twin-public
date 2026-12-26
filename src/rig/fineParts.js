import * as T from 'three'
import {instanceId} from './partBook.js'
import {easeAt} from './explosion.js'

// A bolt can be narrower than a pixel in a view containing the whole
// machine. Give just these projected centres a minimum footprint in one
// depth-tested draw. At close range the actual solid is the only geometry.
export function fineParts(parent,views){
  const geometry=new T.BufferGeometry()
  const points=new T.Points(geometry,new T.PointsMaterial({
    size:1.8,sizeAttenuation:false,transparent:true,opacity:.9,
    vertexColors:true,depthWrite:false,toneMapped:false
  }))
  points.name='Fastener centres'
  points.visible=false
  points.frustumCulled=false
  parent.add(points)
  const entries=[]
  const grey=new T.Color(0xc3d6ea),lit=new T.Color(0x6ffae7)
  let tolerance=0,lastKey=''
  function update(s,pixels){
    const key=[s.spread,s.reducedMotion,s.p.length,s.p.hole,s.drill,s.drawing,s.occurrence,s.spotlight,pixels,...views.map(v=>v.root.children[0]?.material.opacity)].join('/')
    if(lastKey===key)return
    lastKey=key
    tolerance=3.6/pixels
    let count=0
    for(const [index,view] of views.entries()){
      if(!view.root.visible)continue
      const fade=easeAt(view.root.children[0].material.opacity,.35,1)
      if(!fade)continue
      for(const mesh of view.root.children){
        const {row,order}=mesh.userData
        const width=Math.max(row.dims[0],row.dims[1])*.001*pixels
        if(width>=2.5)continue
        for(let i=0;i<row.qty;i++){
          const e=entries[count]??={pos:new T.Vector3(),color:new T.Color()}
          e.row=row;e.occurrence=i
          view.anchor(order,i,e.pos)
          e.color.copy(s.spotlight===index||s.drill&&s.drawing===row.id&&s.occurrence===i?lit:grey)
          e.color.multiplyScalar(fade*(1-easeAt(width,1.35,2.5)))
          count++
        }
      }
    }
    points.visible=count>0
    geometry.setDrawRange(0,count)
    if(!count)return
    if(!geometry.attributes.position||geometry.attributes.position.count<count){
      const capacity=2**Math.ceil(Math.log2(Math.max(128,count)))
      geometry.dispose()
      for(const key of ['position','color'])geometry.setAttribute(key,new T.BufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage))
    }
    const {position,color}=geometry.attributes
    for(let i=0;i<count;i++){
      const e=entries[i]
      e.pos.toArray(position.array,i*3)
      e.color.toArray(color.array,i*3)
    }
    position.needsUpdate=color.needsUpdate=true
  }
  function nearest(ray){
    if(!points.visible)return
    let best=tolerance*tolerance,hit
    for(let i=0;i<geometry.drawRange.count;i++){
      const e=entries[i],d=ray.ray.distanceSqToPoint(e.pos)
      if(d<best){best=d;hit=e}
    }
    if(!hit)return
    const {row,occurrence,pos}=hit
    return {index:row.index,drawing:row.id,occurrence,id:instanceId(row,occurrence),distance:pos.distanceTo(ray.ray.origin)}
  }
  return {update,nearest}
}
