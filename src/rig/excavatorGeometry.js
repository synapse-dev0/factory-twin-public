import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// Local drawing geometry in mm. Both desk models and the inspection scene
// instantiate these profiles at the same pivot coordinates.
function attachmentGeometry(row){
  const [w,h,d]=row.dims
  if(row.shape==='box')return new RoundedBoxGeometry(w,h,d,2,Math.min(14,w/8,h/8,d/8))
  if(row.shape==='hose'){
    const path=new T.CatmullRomCurve3(row.path.map(p=>new T.Vector3(...p)))
    return new T.TubeGeometry(path,58,w/2,9,false)
  }
  if(row.shape==='rod'){
    const g=new T.CylinderGeometry(w/2,w/2,h,row.sides||40)
    if(row.axis==='z')g.rotateX(Math.PI/2)
    if(row.axis==='x')g.rotateZ(-Math.PI/2)
    return g
  }
  const ring=row.shape==='ring',shape=new T.Shape()
  const bore=(x,y,r)=>{
    const p=new T.Path()
    p.absarc(x,y,r,0,Math.PI*2,true)
    shape.holes.push(p)
  }
  if(ring){
    shape.absarc(0,0,w/2,0,Math.PI*2,false)
    bore(0,0,d/2)
  }else{
    row.points.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y))
    shape.closePath()
    for(const hole of row.bores)bore(...hole)
  }
  const depth=ring?h:d,b=ring?Math.min(2,(w-d)/10):Math.min(9,d*.12)
  const geo=new T.ExtrudeGeometry(shape,{depth:depth-2*b,curveSegments:ring?28:16,bevelSize:b,bevelThickness:b,bevelSegments:2})
  if(ring){
    // Extruded circular walls have one normal per facet. Interpolate only
    // around the bore and barrel while retaining machined edges and chamfers.
    const {position,normal}=geo.attributes
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),y=position.getY(i),nz=normal.getZ(i)
      const sign=Math.sign(x*normal.getX(i)+y*normal.getY(i))
      const k=sign*Math.sqrt(Math.max(0,1-nz*nz))/(Math.hypot(x,y)||1)
      normal.setXYZ(i,x*k,y*k,nz)
    }
  }
  geo.translate(0,0,b-depth/2)
  if(row.axis==='y')geo.rotateX(-Math.PI/2)
  if(row.axis==='x')geo.rotateY(Math.PI/2)
  return geo
}

// Keep the purchased unit pickable as one drawing. All proportions follow
// the specified housing diameter and installed length, including end caps.
function motorParts(row){
  const [diameter,length]=row.dims,r=diameter/2,parts=[]
  const travel=row.motor==='travel'
  function disc(kind,radius,low,high,x=0,z=0,sides=48,top=radius){
    const g=new T.CylinderGeometry(r*top,r*radius,(high-low)*length,sides)
    g.translate(x*r,(high+low-1)*length*.5,z*r)
    if(travel)g.rotateX(Math.PI/2)
    parts.push([kind,g])
  }
  function bolts(count,pitch,level){
    for(let i=0;i<count;i++){
      const a=(i+.5)*2*Math.PI/count,x=pitch*Math.cos(a),z=pitch*Math.sin(a)
      disc('gunmetal',.072,level,level+.009,x,z,14)
      disc('zinc',.058,level+.009,level+.038,x,z,6)
    }
  }
  disc('steel',.45,0,.075)
  disc('gunmetal',.73,.075,.12)
  disc('cast',1,.12,.205)
  disc('steel',.99,.205,.216)
  bolts(12,.9,.216)
  disc('cast',.805,.216,.45,0,0,48,.77)
  disc('recess',.774,.45,.464)
  disc('blasted',.82,.464,.5)
  if(travel){
    disc('cast',.95,.5,.82)
    disc('steel',.956,.52,.56)
    disc('recess',.94,.82,.836)
    disc('blasted',.95,.836,.88)
    bolts(12,.815,.88)
    disc('cast',.71,.88,.965,0,0,48,.62)
    disc('gunmetal',.36,.965,.98)
    disc('steel',.29,.98,1)
  }else{
    disc('cast',.71,.5,.79)
    for(let i=0;i<4;i++)disc('gunmetal',.752,.54+i*.05,.562+i*.05)
    disc('blasted',.775,.79,.82)
    bolts(8,.665,.82)
    disc('cast',.574,.82,.924)
    for(const x of [-.28,.28]){
      disc('steel',.199,.924,.972,x,0,6)
      disc('bronze',.16,.972,.998,x,0,24)
      disc('recess',.112,.998,1,x,0,20)
    }
  }
  return parts
}

// Purchased hoses carry their crimp sleeves and nuts as one pickable item.
// Keep the steel and rubber finishes distinct, including on the review desk.
export function attachmentParts(row){
  if(row.motor)return motorParts(row)
  const parts=[[row.finish,attachmentGeometry(row)]]
  if(row.shape==='hose'){
    const points=row.path.map(p=>new T.Vector3(...p))
    const curve=new T.CatmullRomCurve3(points)
    for(const t of [0,1]){
      const end=curve.getPoint(t),axis=curve.getTangent(t).multiplyScalar(t?1:-1)
      const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis)
      for(const [kind,r,length,y,n] of [
        ['steel',51,135,-76,20],['cast',55,19,-148,20],['zinc',60,55,9,6],['steel',37,56,64,20],
        ['gunmetal',39,8,84,20],['recess',28,2,93,20]
      ]){
        const radius=r*row.dims[0]/82
        const sleeve=new T.CylinderGeometry(radius,radius,length,n)
        sleeve.translate(0,y,0).applyQuaternion(q).translate(...end.toArray())
        parts.push([kind,sleeve])
      }
    }
  }
  return parts
}
