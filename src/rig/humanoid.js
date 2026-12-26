import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {mesh,box,group,shaft,vec,tube,P,side} from '../workshop'

// Dimensions in metres, forward is -Z. Each link is a separate rigid part.
// Use one draw per finish on each link, never merge across a moving pivot.
function pack(g){
  const buckets=new Map()
  for(const part of [...g.children]){
    if(!part.isMesh)continue
    const key=part.material
    if(!buckets.has(key))buckets.set(key,[])
    buckets.get(key).push(part)
  }
  for(const [mat,list] of buckets){
    if(list.length===1)continue
    const geometries=list.map(o=>{
      o.updateMatrix()
      g.remove(o)
      const geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
      return geo.applyMatrix4(o.matrix)
    })
    const combined=mesh(g,mergeGeometries(geometries),mat)
    combined.name=mat.name
    for(const geo of geometries)geo.dispose()
  }
}

export function finishes(){
  const finish=(name,...args)=>Object.assign(P(...args),{name})
  return {
    pearl:finish('Ceramic shell',0xeff4f5,.22,.24),
    carbon:finish('Motor housing',0x1b2129,.48,.34),
    seal:finish('Flexible joint',0x0b1016,.16,.55),
    alloy:finish('Machined ring',0x98a9b3,.79,.23),
    glass:finish('Optical glass',0x090f16,.43,.11,{emissive:0x010307}),
    signal:finish('Status inlay',0x68ebcf,.25,.18,{emissive:0x2bce9e,emissiveIntensity:.94}),
  }
}

// Superellipse sweeps allow a flush curved parting line between shell and glass.
function shell(parent,mat,rows,square=.85,n=24){
  const pts=[],uv=[],idx=[]
  const curve=x=>Math.sign(x)*Math.pow(Math.abs(x),square)
  for(const [i,[y,w,d,z=0]] of rows.entries()){
    for(let j=0;j<n;j++){
      const a=j*2*Math.PI/n
      pts.push(w*curve(Math.cos(a)),y,z+d*curve(Math.sin(a)))
      uv.push(j/n,i/(rows.length-1))
      if(i){
        const p=(i-1)*n+j,q=(i-1)*n+(j+1)%n
        idx.push(p,p+n,q,q,p+n,q+n)
      }
    }
  }
  const last=(rows.length-1)*n
  for(let i=1;i<n-1;i++)idx.push(0,i,i+1,last,last+i+1,last+i)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pts,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx);g.computeVertexNormals()
  return mesh(parent,g,mat)
}
const ball=new T.SphereGeometry(1,20,12)
function bearing(g,c,x,y,z,r){
  mesh(g,ball,c.seal,x,y,z).scale.setScalar(r)
}
function hub(g,c,x,y,z,s,r){
  // Keep metal at the machined lips, leaving the drive itself black.
  shaft(g,c.carbon,x,y,z,r,r*.61,'x')
  shaft(g,c.alloy,x+s*r*.31,y,z,r*.81,r*.08,'x')
  shaft(g,c.seal,x+s*r*.36,y,z,r*.71,r*.04,'x')
  shaft(g,c.carbon,x+s*r*.4,y,z,r*.495,r*.07,'x')
  shaft(g,c.alloy,x+s*r*.46,y,z,r*.153,r*.061,'x',true)
}

export function opticalPod(g,c){
  g.userData.sensor=true
  // A common ring of vertices joins the wraparound lens to the rear shell.
  // Each ring sets height, width/depth radii, bias and the lens half-angle.
  const rows=[
    [-.119,.0001,.0001,-.061,1.91],[-.117,.028,.032,-.061,1.9],
    [-.108,.051,.063,-.052,1.83],[-.09,.066,.083,-.04,1.77],
    [-.061,.081,.101,-.027,1.65],[-.023,.093,.115,-.016,1.51],
    [.019,.1,.123,-.007,1.417],[.056,.098,.12,-.002,1.36],
    [.084,.09,.108,.001,1.27],[.102,.079,.093,.003,1.13],
    [.113,.069,.081,.004,.97],[.119,.062,.072,.004,.81],
    [.125,.053,.062,.004,.52],[.129,.046,.052,.004,.016],
    [.136,.029,.035,.004,.016],[.14,.0001,.0001,.004,.016]
  ]
  const points=[],lens=[],rear=[],n=48
  for(const [i,[y,w,d,z,span]] of rows.entries()){
    for(let j=0;j<n;j++){
      const u=j/(n/2)
      const a=u<1?span*(2*u-1):span+2*(u-1)*(Math.PI-span)
      points.push(w*Math.sin(a),y,z-d*Math.cos(a))
      if(i){
        const p=(i-1)*n+j,q=(i-1)*n+(j+1)%n
        const index=j<n/2&&i<=13?lens:rear
        index.push(p,p+n,q,q,p+n,q+n)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setIndex(lens.concat(rear));geo.computeVertexNormals()
  // Share normals at the parting line. The lens and back plate have
  // independent finishes and stay selectable as one sensor assembly.
  for(const [idx,mat] of [[lens,c.glass],[rear,c.pearl]]){
    const surface=geo.clone()
    surface.setIndex(idx)
    surface.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(points.length/3*2),2))
    mesh(g,surface,mat).name=mat.name
  }
  for(const s of side){
    hub(g,c,s*.095,-.006,.019,s,.028)
    box(g,c.signal,s*.1065,-.006,.018,.0015,.004,.015)
  }
  for(let k=-1;k<=1;k++)box(g,c.carbon,k*.014,-.005,.113,.006,.03,.006)
  pack(g)
}

export function torso(g,c){
  g.name='Humanoid chassis'
  // Central rotary drive and bellows, flanked by paired actuators.
  shell(g,c.carbon,[[-.078,.118,.082],[-.05,.153,.106],[.023,.16,.108],[.069,.122,.095],[.096,.114,.085]])
  shell(g,c.pearl,[[-.055,.064,.024,-.075],[-.022,.122,.041,-.073],[.037,.145,.048,-.071],[.059,.118,.041,-.063]],.69)
  shaft(g,c.seal,0,.144,0,.093,.176)
  for(let j=0;j<5;j++)shaft(g,c.carbon,0,.084+j*.029,0,.106+.004*Math.abs(2-j),.021)
  shaft(g,c.alloy,0,.116,0,.108,.005)
  for(const s of side){
    tube(g,c.alloy,[[s*.092,.06,.035],[s*.111,.151,.037],[s*.138,.242,.049]],.013,7)
    tube(g,c.seal,[[s*.087,.061,-.039],[s*.098,.128,-.046],[s*.136,.259,-.05]],.019,8)
    hub(g,c,.14*s,-.004,0,s,.064)
  }
  shell(g,c.carbon,[[.178,.098,.079],[.237,.108,.085],[.356,.149,.103],[.442,.144,.09],[.506,.078,.061,-.014]])
  // Two overlapping stamped panels form a tapered chest and ventilated back.
  shell(g,c.pearl,[[.191,.096,.092,-.013],[.205,.119,.106,-.012],[.267,.143,.121,-.009],
    [.347,.175,.133,-.007],[.401,.191,.13,-.009],[.453,.182,.115,-.011],
    [.482,.16,.102,-.011],[.501,.116,.083,-.016],[.507,.083,.071,-.017]],.83,36)
  shell(g,c.carbon,[[.493,.085,.075,-.024],[.516,.082,.072,-.025],[.539,.063,.061,-.031],[.606,.051,.051,-.045]])
  shaft(g,c.alloy,0,.529,-.03,.067,.01)
  for(let j=0;j<3;j++)shaft(g,c.seal,0,.548+.018*j,-.037,.061,.011)
  box(g,c.carbon,0,.404,-.139,.092,.015,.009,.004)
  box(g,c.signal,0,.404,-.144,.063,.0038,.002)
  box(g,c.carbon,0,.365,.119,.104,.142,.023,.011)
  for(let j=0;j<6;j++)box(g,c.seal,0,.328+.015*j,.132,.075,.006,.005)
  for(const s of side){
    tube(g,c.carbon,[[s*.164,.424,-.082],[s*.126,.349,-.113],[s*.103,.292,-.109],[s*.081,.213,-.101]],.002,10)
    tube(g,c.alloy,[[s*.088,.498,.046],[s*.064,.435,.098],[s*.061,.36,.122],[s*.064,.29,.111],[s*.079,.206,.071]],.003,10)
    box(g,c.signal,s*.034,.421,.131,.018,.004,.003)
  }
  pack(g)
}

export function footPlate(g,c){
  shell(g,c.seal,[[.003,.058,.117,-.052],[.01,.065,.132,-.056],[.032,.065,.132,-.056],[.043,.06,.127,-.056]],.6)
  shell(g,c.carbon,[[.035,.063,.126,-.053],[.055,.062,.119,-.052],[.074,.057,.098,-.034],[.114,.048,.058,-.003]],.66)
  shell(g,c.pearl,[[.042,.065,.064,-.12],[.053,.065,.062,-.12],[.069,.061,.051,-.117],[.077,.057,.032,-.1]],.65)
  shaft(g,c.seal,0,.116,0,.047,.121,'x')
  for(const s of side)shaft(g,c.alloy,s*.06,.116,0,.029,.007,'x')
  for(let i=0;i<6;i++)box(g,c.carbon,0,.004,.044-i*.04,.105,.008,.021)
  pack(g)
}

// The pivots remain rigid even if a target needs extra reach. Expose a
// telescopic wrist/ankle rod to span that travel instead of scaling the shell.
export function limb(parent,c,s,leg){
  const first=group(parent),last=group(parent)
  const a=leg?.437:.318,b=leg?.424:.286,r=leg?.067:.052
  first.name=leg?'Hip drive':'Shoulder drive'
  last.name=leg?'Knee drive':'Elbow drive'
  bearing(first,c,0,0,0,leg?.082:.088)
  hub(first,c,s*(leg?.062:.073),0,0,s,leg?.059:.071)
  bearing(last,c,0,0,0,r)
  hub(last,c,s*r*.71,0,0,s,r*.88)
  shaft(first,c.carbon,0,a*.5,0,r*.78,a)
  shaft(last,c.carbon,0,b*.365,0,r*.69,b*.73)
  const sleeve=(g,mat,len,rows)=>shell(g,mat,rows.map(([y,w,d=w,z=0])=>[y*len,r*w,r*d,r*z]))
  if(leg){
    sleeve(first,c.pearl,a,[[.095,.81],[.14,1.19,1.21],[.28,1.24,1.34],[.57,1.14,1.28],[.77,.95,1.05],[.82,.81,.97]])
    sleeve(last,c.pearl,b,[[.13,.74],[.17,.97,1.05],[.34,1.05,1.17,-.08],[.56,.92,1.02,-.12],[.75,.72,.84],[.809,.66,.74]])
    box(last,c.carbon,0,.033,.057,.101,.117,.045,.019)
    for(const [x,y] of [[.076,.127],[.082,.16],[.078,.193]])
      box(first,c.carbon,s*x,y,0,.004,.006,.052)
    tube(last,c.alloy,[[0,.084,-.063],[0,.131,-.083],[0,.242,-.076],[0,.348,-.041]],.006,10)
  }else{
    shaft(first,c.pearl,s*.098,0,0,.055,.009,'x')
    shaft(first,c.carbon,s*.104,0,0,.018,.004,'x')
    shaft(first,c.signal,s*.107,0,0,.009,.003,'x')
    sleeve(first,c.carbon,a,[[.21,1.04],[.313,1.19],[.565,1.09],[.785,.916],[.82,.8]])
    shaft(first,c.alloy,0,.219,0,.054,.008)
    shaft(first,c.seal,0,.102,0,.061,.014)
    tube(first,c.seal,[[0,.058,-.047],[0,.112,-.066],[0,.227,-.062],[0,.286,-.036]],.009,12)
    sleeve(last,c.pearl,b,[[.16,.84],[.22,1.06,1.13],[.36,1.116,1.207],[.633,.946,1.054],[.786,.783,.86],[.81,.72,.782]])
    box(last,c.carbon,s*.056,.106,0,.006,.066,.022,.003)
    box(last,c.signal,s*.059,.121,0,.002,.019,.006)
  }
  for(const k of [-1,1]){
    const y=b*.815
    shaft(last,k<0?c.carbon:c.alloy,0,y+k*.004,0,r*.774,k<0?.017:.006)
  }
  pack(first);pack(last)
  const rod=shaft(last,c.alloy,0,0,0,r*.49,1)
  const mount=shaft(last,c.seal,0,b,0,r*.675,.033)
  return jointSolver(first,last,rod,mount,a,b,s,leg)
}

function jointSolver(first,last,rod,mount,a,b,s,leg){
  const axis=vec(),bend=vec(),joint=vec(),right=vec(),normal=vec(),basis=new T.Matrix4()
  function align(bone,from,to){
    axis.subVectors(to,from).normalize()
    bone.position.copy(from)
    right.set(1,0,0).addScaledVector(axis,-axis.x).normalize()
    normal.crossVectors(right,axis)
    basis.makeBasis(right,axis,normal)
    bone.quaternion.setFromRotationMatrix(basis)
  }
  function pose(from,to){
    axis.subVectors(to,from)
    const d=Math.max(.00001,axis.length())
    axis.normalize()
    bend.set(s*(leg?.19:.51),leg?0:-1,leg?-1:.48)
    bend.addScaledVector(axis,-bend.dot(axis)).normalize()
    const axial=T.MathUtils.clamp((a*a-b*b+d*d)/(2*d),-a,a-.001)
    joint.copy(from).addScaledVector(axis,axial).addScaledVector(bend,Math.sqrt(a*a-axial*axial))
    align(first,from,joint);align(last,joint,to)
    const reach=joint.distanceTo(to)
    rod.position.y=(b*.773+reach)*.5
    rod.scale.y=Math.max(.0001,reach-b*.773)
    mount.position.y=reach-.006
  }
  // Copies share the packed meshes but have independent joint transforms.
  pose.duplicate=parent=>{
    const upper=first.clone(),lower=last.clone()
    parent.add(upper,lower)
    return jointSolver(upper,lower,lower.children[last.children.indexOf(rod)],
      lower.children[last.children.indexOf(mount)],a,b,s,leg)
  }
  return pose
}

export function gripper(parent,c,s){
  const g=group(parent)
  box(g,c.carbon,s*.017,0,.007,.049,.102,.078,.013)
  box(g,c.pearl,s*.039,0,.012,.014,.089,.063,.007)
  shaft(g,c.seal,0,0,.048,.036,.042,'z')
  const digit=(nodes,r)=>{
    for(let k=1;k<nodes.length;k++){
      const a=nodes[k-1],b=nodes[k]
      const dir=vec().subVectors(b,a)
      const link=shaft(g,k===nodes.length-1?c.carbon:c.alloy,0,0,0,r,dir.length())
      link.position.lerpVectors(a,b,.5)
      link.quaternion.setFromUnitVectors(vec(0,1,0),dir.normalize())
      bearing(g,c,a.x,a.y,a.z,r*1.15)
    }
  }
  // Four individually curled fingers plus an opposing thumb wrap the handle.
  for(let j=0;j<4;j++){
    const y=.036-j*.024
    digit([vec(.027*s,y,-.022),vec(.02*s,y,-.047),vec(-.005*s,y,-.058),vec(-s*(.029-.001*j),y,-.04)],.0087)
  }
  digit([vec(-.008*s,.026,.022),vec(-.032*s,.027,.006),vec(-.04*s,.013,-.018),vec(-.034*s,-.008,-.035)],.012)
  pack(g)
  return g
}
