import * as T from 'three'

// Installed dimensions in millimetres, in the assembly's own coordinate
// system. The upper lip is the top of the buffer in rigHardware.js.
const interfaces={
  'DH-03':[4266,5113+238+221+18,0],
  'KB-01':[4263,6480,0]
}

// A single witness mark on the feature being checked. Neither offer paints
// the whole assembly or substitutes supplier geometry for design geometry.
export function inspectionMark(r,measure,parent,material){
  const root=new T.Group()
  root.name='Measure '+measure.id
  parent.add(root)
  const p=r.part
  if(!p){
    root.scale.setScalar(.001)
    root.position.fromArray(interfaces[measure.id]).multiplyScalar(.001)
  }
  const radius=measure.nominal/2
  const geometry=measure.round?roundMark():linearMark()
  const indicator=new T.Mesh(geometry,material)
  indicator.renderOrder=8
  root.add(indicator)
  // A dark keyline keeps the measured bore visible against yellow paint.
  if(measure.id==='DH-03'){
    const keyline=new T.Mesh(new T.TorusGeometry(radius,radius*.124,10,96),
      new T.MeshBasicMaterial({color:0x201e20,transparent:true,depthTest:false,depthWrite:false}))
    keyline.renderOrder=7
    root.add(keyline)
  }
  function roundMark(){
    // Motor housing diameter is defined at its largest mounting flange.
    const axis=p?.axis||(!p?'y':'z')
    if(p?.motor)root.position[axis]=-.32*p.dims[1]
    else if(p?.path){
      const curve=new T.CatmullRomCurve3(p.path.map(v=>new T.Vector3(...v)))
      root.position.copy(curve.getPoint(.5))
      root.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),curve.getTangent(.5))
    }else if(p?.shape==='rope'){
      // Locate the centre of a cross-section of the actual TubeGeometry.
      const {position}=parent.geometry.attributes
      for(let i=0;i<10;i++)root.position.add(new T.Vector3().fromBufferAttribute(position,11*48+i))
      root.position.multiplyScalar(.1)
    }
    if(axis==='y')root.rotateX(-Math.PI/2)
    if(axis==='x')root.rotateY(Math.PI/2)
    if(!p&&measure.id==='KB-01'){
      const band=new T.CylinderGeometry(radius,radius,132,72,1,true)
      return band.rotateX(Math.PI/2)
    }
    const tube=radius*(p?.motor ? .026 : .065)
    return new T.TorusGeometry(radius,tube,10,96)
  }
  function linearMark(){
    if(!parent.geometry.boundingBox)parent.geometry.computeBoundingBox()
    const box=parent.geometry.boundingBox
    const width=box.max.x-box.min.x
    // The first dimension on prismatic stock runs along local X.
    root.position.set((box.min.x+box.max.x)*.5,box.max.y,box.max.z)
    const thickness=Math.max(width*.009,.4)
    return new T.BoxGeometry(width,thickness,thickness)
  }
  const vertex=new T.Vector3()
  const points=Array.from({length:measure.round?32:2},(_,i)=>{
    const angle=Math.PI*2*i/32
    return measure.round?new T.Vector3(radius*Math.cos(angle),radius*Math.sin(angle),0):
      new T.Vector3((i-.5)*geometry.parameters.width,0,0)
  })
  let last=''
  function annotate(node,cam,w,h,free,ease){
    // Project only after the renderer has committed camera and model matrices.
    // A fixed card on the clear side prevents the label orbiting with the rim.
    const small=w<=760,card=node.lastElementChild
    const cw=card.offsetWidth,ch=card.offsetHeight
    const left=small?w-cw-9:free-cw-Math.max(14,free*.043)
    const top=small?9:Math.max(24,h*(free<cw*2.9?.055:.17))
    const bottom=top+ch
    let x=0,y=0,dist=Infinity
    for(const point of points){
      vertex.copy(point).applyMatrix4(root.matrixWorld).project(cam)
      if(Math.abs(vertex.z)>1)continue
      const px=(1+vertex.x)*w/2,py=(1-vertex.y)*h/2
      const d=(px-left)**2+(py-bottom)**2
      if(d<dist){x=px;y=py;dist=d}
    }
    if(!Number.isFinite(dist)||ease<.7||x<0||x>free||y<0||y>h*(small?.4:1)){
      node.style.visibility='hidden';last='';return
    }
    x=Math.round(x*2)/2;y=Math.round(y*2)/2
    const key=[x,y,left,top,cw,ch].join('/')
    if(last!==key){
      last=key
      const svg=node.firstElementChild
      const fromBottom=x>left-16
      const sx=fromBottom?left+cw*.32:left,sy=fromBottom?bottom:top+ch*.62
      const elbow=fromBottom?sx+','+(sy+12):(sx-Math.min(32,(sx-x)*.32))+','+sy
      svg.firstElementChild.setAttribute('d','M'+sx+','+sy+' L'+elbow+' L'+x+','+y)
      svg.lastElementChild.setAttribute('cx',x)
      svg.lastElementChild.setAttribute('cy',y)
      card.style.transform='translate('+left+'px,'+top+'px)'
      node.style.visibility='visible'
    }
    node.style.opacity=String(T.MathUtils.smoothstep(ease,.7,.96))
  }
  return {root,material,annotate}
}
