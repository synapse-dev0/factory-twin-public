import * as T from 'three'

// A plain stock envelope in the part's own axial frame. Keep its bore open
// on tubular blanks. Size changes are limited to the dimension being studied.
export function machiningStock(sample,part,drawing){
  const axis=part.userData.axis
  const size=part.geometry.boundingBox.getSize(new T.Vector3())
  const radial=['shaft','rod','ring'].includes(drawing.shape)
  const axes=['x','y','z'].filter(a=>a!==axis)
  const outer=radial?Math.max(...axes.map(a=>size[a])):size[axis]
  const depth=size[axis]
  const dimensions=radial?axes:[axis]
  const stock=new T.Group()
  stock.name='Machining blank'
  sample.add(stock)
  if(radial){
    const shape=new T.Shape()
    shape.absarc(0,0,outer/2,0,Math.PI*2,false)
    const bore=drawing.dims[2]
    if(bore&&bore<outer){
      const hole=new T.Path()
      hole.absarc(0,0,bore/2,0,Math.PI*2,true)
      shape.holes.push(hole)
    }
    const g=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:52})
    g.translate(0,0,-depth*.5)
    if(axis==='x')g.rotateY(Math.PI/2)
    if(axis==='y')g.rotateX(-Math.PI/2)
    add(g)
  }else add(new T.BoxGeometry(size.x,size.y,size.z))
  function add(g){
    const mat=new T.MeshStandardMaterial({color:0x8296a6,metalness:.57,roughness:.56,transparent:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-3})
    stock.add(new T.Mesh(g,mat))
    const line=new T.LineSegments(new T.EdgesGeometry(g,24),new T.LineBasicMaterial({color:0xb4cad5,transparent:true}))
    line.renderOrder=1
    stock.add(line)
  }
  // Keep the witness and its leader in the part frame through orbit and zoom.
  const points=Array.from({length:96},(_,i)=>{
    const v=new T.Vector3()
    const a=i*Math.PI/48
    if(radial){
      v[axes[0]]=outer/2*Math.cos(a)
      v[axes[1]]=outer/2*Math.sin(a)
      v[axis]=depth*.5
    }else{
      v[axis]=(i/95-.5)*depth
      for(const d of axes)v[d]=size[d]/2
    }
    return v
  })
  const line=new (radial?T.LineLoop:T.Line)(new T.BufferGeometry().setFromPoints(points),
    new T.LineBasicMaterial({toneMapped:false,transparent:true,opacity:.92}))
  const dots=new T.Points(new T.BufferGeometry().setFromPoints(points.filter((_,i)=>i%8===0)),
    new T.PointsMaterial({color:0xffdf95,size:6,sizeAttenuation:false,toneMapped:false}))
  line.name='Machining size witness'
  dots.name='Inspection features'
  sample.add(line,dots)
  const projected=new T.Vector3()
  return {annotate(svg,cam,w,h){
    if(!svg)return
    const right=w>510
    projected.copy(points[radial?9:95]).applyMatrix4(line.matrixWorld).project(cam)
    const x=(1+projected.x)*w/2,y=(1-projected.y)*h/2
    const tx=right?Math.min(w-103,Math.max(103,x+104)):w/2
    const ty=Math.max(76,Math.min(h-114,y-76))
    svg.style.visibility=Math.abs(projected.z)<=1&&x>=0&&x<=w&&y>=0&&y<=h?'visible':'hidden'
    svg.children[0].setAttribute('d','M'+x+' '+y+' L'+tx+' '+ty)
    svg.children[1].setAttribute('cx',x)
    svg.children[1].setAttribute('cy',y)
    svg.children[2].setAttribute('transform','translate('+tx+' '+ty+')')
  },update(plan,mix,invalid){
    const id=plan.op.id
    const raw=id==='raw',rough=id==='machine'
    // Fade the unmachined envelope to expose the real machined features.
    const progress=raw?0:rough?mix:1
    const finish=id==='size'||id==='semi'?1-mix:0
    const previous=id==='size'&&plan.settings.semi?plan.semiSize:plan.stockSize
    const target=drawing.dims[0]
    const base=raw?plan.stockSize:plan.currentSize
    const ratio=plan.blankSize/base
    const limit=Math.min(...['x','y','z'].map(a=>(a==='y'?2.62:3.55)/(size[a]*(dimensions.includes(a)?ratio:1))))
    part.scale.setScalar(limit)
    stock.scale.setScalar(limit)
    for(const a of dimensions){
      part.scale[a]*=1+finish*(previous/base-1)
      stock.scale[a]*=ratio
    }
    stock.visible=progress<1
    part.visible=!raw
    part.position.y=.17+size.y*part.scale.y/2
    stock.position.y=.17+size.y*stock.scale.y/2
    line.scale.copy(raw?stock.scale:part.scale)
    line.position.copy(raw?stock.position:part.position)
    dots.scale.copy(line.scale)
    dots.position.copy(line.position)
    dots.visible=plan.sampling
    if(dots.visible){
      const arr=dots.geometry.attributes.position
      const count=plan.method?12:4
      for(let i=0;i<count;i++){
        const v=points[Math.round(i*(radial?96/count:95/(count-1)))]
        arr.setXYZ(i,v.x,v.y,v.z)
      }
      arr.needsUpdate=true
      dots.geometry.setDrawRange(0,count)
    }
    line.material.color.setHex(invalid?0xff7463:plan.currentSize>target?0xffbc62:0x6be9ff)
    if(stock.visible){
      for(const item of stock.children){
        item.material.color.setHex(item.isMesh?0x8296a6:0xb4cad5).lerp(amber,Math.min(1,progress*3))
        item.material.opacity=1-progress
        item.material.depthWrite=raw
      }
    }
  },dispose(){
    sample.remove(stock,line,dots)
    for(const o of [line,dots]){o.geometry.dispose();o.material.dispose()}
    stock.children.forEach(o=>{o.geometry.dispose();o.material.dispose()})
  }}
}
const amber=new T.Color(0xffb044)
