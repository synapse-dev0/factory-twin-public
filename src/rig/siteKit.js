import {exteriorFinish} from './finishes'
import * as T from 'three'
import {group,P,vec} from '../workshop'
import {offset} from './sitePlan'

// Only static structures belong here. Instancing keeps fasteners, curtain-wall
// divisions and road furniture from each becoming a separate draw.
export function structures(parent,name){
  const root=group(parent),buckets=new Map(),dummy=new T.Object3D()
  root.name=name
  const cube=new T.BoxGeometry(),round=new T.CylinderGeometry(1,1,1,12)
  const metal=P(0xffffff,.52,.45),wall=P(0xffffff,.21,.73),glass=P(0xffffff,.61,.18)
  exteriorFinish(metal,'metal');exteriorFinish(wall,'masonry');exteriorFinish(glass,'glass')
  const light=new T.MeshBasicMaterial()
  const object=(geo,mat,c,x,y,z,w,h,d,ry=0,rx=0,rz=0)=>{
    const id=geo.id+'-'+mat.id
    if(!buckets.has(id))buckets.set(id,{geo,mat,items:[]})
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d)
    if(ry?.isQuaternion)dummy.quaternion.copy(ry)
    else dummy.rotation.set(rx,ry,rz,'YXZ')
    dummy.updateMatrix()
    buckets.get(id).items.push([dummy.matrix.clone(),c])
  }
  function box(c,x,y,z,w,h,d,ry,rx,rz,mat=metal){object(cube,mat,c,x,y,z,w,h,d,ry,rx,rz)}
  const slab=(c,x,y,z,w,h,d,angle)=>object(cube,wall,c,x,y,z,w,h,d,angle)
  const pane=(c,x,y,z,w,h,d,angle)=>object(cube,glass,c,x,y,z,w,h,d,angle)
  const glow=(c,x,y,z,w,h,d,angle)=>object(cube,light,c,x,y,z,w,h,d,angle)
  const pipe=(c,x,y,z,r,h,axis='y')=>object(round,metal,c,x,y,z,r,h,r,0,axis==='z'?Math.PI/2:0,axis==='x'?Math.PI/2:0)
  function beam(c,a,b,w,h=w,mat=metal){
    const axis=vec(...b).sub(vec(...a)),mid=vec(...a).lerp(vec(...b),.5)
    object(cube,mat,c,mid.x,mid.y,mid.z,w,axis.length(),h,new T.Quaternion().setFromUnitVectors(vec(0,1,0),axis.normalize()))
  }
  function finish(){
    for(const {geo,mat,items} of buckets.values()){
      const mesh=new T.InstancedMesh(geo,mat,items.length)
      items.forEach(([matrix,c],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,new T.Color(c))})
      mesh.castShadow=mat!==light&&mat!==glass
      mesh.receiveShadow=mat!==light
      mesh.matrixAutoUpdate=false
      root.add(mesh)
    }
    buckets.clear()
    return root
  }
  return {root,box,slab,pane,glow,pipe,beam,finish}
}

// Batched triangles avoid overlaid map images. The same geometry is visible
// from road level and the plan view, including the curved shoulders.
export function surfacing(parent,mat){
  const vertices=[],colors=[],alpha=mat.transparent
  function vertex(p,y,c){
    vertices.push(p[0],y,p[1])
    const color=new T.Color(c)
    colors.push(color.r,color.g,color.b)
  }
  function poly(path,y,c){
    const pts=path.map(a=>new T.Vector2(...a))
    for(const face of T.ShapeUtils.triangulateShape(pts,[])){
      for(const k of face.reverse())vertex(path[k],y,c)
    }
  }
  function strip(line,w,y,c,shift=0){
    const a=offset(line,shift-w/2),b=offset(line,shift+w/2)
    for(let i=1;i<line.length;i++)
      for(const p of [a[i-1],b[i-1],b[i],a[i-1],b[i],a[i]])vertex(p,y,c)
  }
  function rect(x,z,w,d,y,c,angle=0){
    const u=Math.cos(angle),v=Math.sin(angle)
    const pt=(i,j)=>[x+i*w*u/2-j*d*v/2,z+i*w*v/2+j*d*u/2]
    const a=pt(-1,-1),b=pt(1,-1),e=pt(1,1),f=pt(-1,1)
    for(const p of [a,f,e,a,e,b])vertex(p,y,c)
  }
  function finish(){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    if(!mat.isMeshBasicMaterial){
      const uv=[],normal=[]
      for(let i=0;i<vertices.length;i+=3){
        uv.push(vertices[i]/125,vertices[i+2]/84);normal.push(0,1,0)
      }
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      geo.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
    }
    mat.side=T.DoubleSide;mat.vertexColors=true;mat.forceSinglePass=true
    const mesh=new T.Mesh(geo,mat)
    mesh.receiveShadow=mat.isMeshStandardMaterial===true
    if(alpha)mesh.renderOrder=1
    parent.add(mesh)
    return mesh
  }
  return {strip,rect,poly,finish}
}
export function random(seed=137){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
