import * as T from 'three'
import {mesh,box,shaft,group,side,batch,P,strut,tube} from '../workshop'

const tau=Math.PI*2

// Stack turned shoulders and a chamfer over the actual through-hole. The
// annular faces leave the axis clear, even when viewed straight down the bore.
export function bearingSeat(parent,m,x,y,z,sign,r=.088){
  const g=group(parent,x,y,z)
  g.name='Turned bore'
  g.scale.setScalar(r/.088)
  g.rotation.y=sign<0?Math.PI:0
  const ring=(inner,outer,h,material)=>mesh(g,new T.RingGeometry(inner,outer,72),material,0,0,h)
  const turn=(profile,mat)=>{
    const section=profile.map(([a,b])=>new T.Vector2(a,b))
    mesh(g,new T.LatheGeometry(section,72),mat).rotation.x=Math.PI/2
  }
  ring(.141,.16,.0006,m.iron)
  turn([[.145,0],[.145,.026],[.141,.032],[.139,.034],[.134,.034],[.134,.043],[.129,.047],[.093,.047],[.088,.042],[.088,-.007]],m.alloy)
  ring(.094,.129,.0473,m.lathe)
  ring(.112,.114,.0476,m.iron)
  ring(.133,.139,.0343,m.carbon)
  for(const a of [.096,.101,.121,.126])ring(a,a+.0008,.0477,m.shell)
  mesh(g,new T.TorusGeometry(.145,.007,8,64),m.iron,0,0,.003)
  const stitch=new T.InstancedMesh(new T.SphereGeometry(1,8,5),m.alloy,112)
  const o=new T.Object3D()
  for(let i=0;i<stitch.count;i++){
    const a=i*tau/stitch.count
    o.position.set(.146*Math.cos(a),.146*Math.sin(a),.005)
    o.rotation.z=a+.34
    o.scale.set(.008,.005,.006)
    o.updateMatrix();stitch.setMatrixAt(i,o.matrix)
  }
  stitch.receiveShadow=true;g.add(stitch)
}

// Triangular shear web with a clipped root and a real fillet at each toe.
export function gusset(parent,m,steel,x,y,z,w,h,sign){
  const g=group(parent,x,y,z)
  g.rotation.y=-sign*Math.PI/2
  const outline=new T.Shape([[.003,.022],[.022,.003],[w,.003],[w,.028],[.036,h],[.003,h]].map(p=>new T.Vector2(...p)))
  const geo=new T.ExtrudeGeometry(outline,{depth:.021,bevelSize:.0025,bevelThickness:.0025,bevelSegments:2})
  geo.translate(0,0,-.0105)
  mesh(g,geo,steel)
  for(const s of side){
    box(g,m.alloy,.006,h*.5+.01,s*.013,.013,h-.025,.009,.003)
    box(g,m.alloy,w*.5+.011,.005,s*.013,w-.024,.01,.01,.003)
  }
  return g
}

// Over-centre clamps mount outside the active path. Pin, fork, foot and
// adjuster are visible independently of the parent jig's baked geometry.
export function clamp(parent,m,x,y,z,angle=0){
  const g=group(parent,x,y,z)
  g.rotation.y=angle
  box(g,m.iron,0,.014,.102,.124,.028,.119,.004)
  for(const s of side){
    shaft(g,m.lathe,s*.042,.033,.121,.014,.014,'y',true)
    box(g,m.alloy,s*.019,.058,.099,.011,.074,.055,.005)
    strut(g,m.iron,[s*.022,.082,.102],[s*.022,.139,.151],.009)
  }
  shaft(g,m.graphite,0,.084,.091,.021,.073,'x')
  for(const s of side)shaft(g,m.lathe,s*.039,.084,.091,.014,.009,'x',true)
  box(g,m.alloy,0,.092,.031,.029,.029,.184,.006)
  shaft(g,m.lathe,0,.075,-.039,.009,.12)
  for(const h of [.109,.071])shaft(g,m.iron,0,h,-.039,.017,.011,'y',true)
  shaft(g,m.rubber,0,.011,-.039,.025,.023)
  strut(g,m.alloy,[0,.085,.096],[0,.176,.217],.014)
  strut(g,m.hot,[0,.159,.192],[0,.221,.281],.019)
  batch(g)
  return g
}

// Fixed spacing matters here: stretching a single mesh changes the pitch of
// the ripples. Remove the deposited cap from the passed end during finishing.
export function fillet(root,m,length,reverse=false){
  const g=group(root),dir=reverse?-1:1
  g.name='Weld pass'
  const n=Math.ceil(length/.008),step=length/n
  const weld=new T.InstancedMesh(new T.SphereGeometry(1,8,5),P(0xb2a799,.78,.38),n)
  weld.name='Weld ripples';weld.frustumCulled=false;weld.receiveShadow=true;g.add(weld)
  const o=new T.Object3D()
  for(let i=0;i<n;i++){
    o.position.set((i+.5)*step-length/2,0,0)
    o.rotation.set(.51,.21,.32)
    o.scale.set(step*.79,.009+.0006*Math.sin(i*1.8),.011)
    o.updateMatrix();weld.setMatrixAt(i,o.matrix)
    weld.setColorAt(i,new T.Color().setScalar(.78+.18*Math.sin(i*1.39)))
  }
  const heat=box(g,P(0x725045,.54,.59),0,0,-.004,1,.017,.021)
  const clean=box(g,m.alloy,0,0,0,1,.007,.012,.002)
  clean.name='Dressed seam'
  const tail=box(g,P(0xe0814d,.4,.42,{emissive:0xe95b1d,emissiveIntensity:1.25}),0,.006,.005,1,.005,.008)
  const band=(node,start,end)=>{
    node.visible=end-start>1e-5
    node.scale.x=Math.max(.0001,end-start)*length
    node.position.x=length*((start+end)*.5-.5)
  }
  return (y,z,amount,on=false,finish=0)=>{
    g.position.set(0,y,z);g.scale.set(dir,1,Math.sign(z)||1)
    const extent=Math.max(0,amount-finish)
    weld.count=Math.floor(n*extent)
    weld.visible=weld.count>0
    band(heat,0,extent);band(clean,extent,amount)
    band(tail,on?Math.max(0,amount-.044/length):amount,amount)
  }
}

// Fine edge highlights, plate scribes and witnesses run with the moving face.
export function edgePrep(g,m,a,b,z,sign){
  const [x,y]=a,[u,v]=b
  const run=Math.hypot(u-x,v-y)
  for(const [offset,width,mat] of [[0,.006,m.alloy],[.01,.002,m.iron]]){
    const strip=box(g,mat,(x+u)/2+(v-y)/run*offset,(y+v)/2-(u-x)/run*offset,z+sign*.0004,run,width,.0015)
    strip.rotation.z=Math.atan2(v-y,u-x)
  }
}

export function frameDetails(g,m,steel,sign,outline){
  for(let i=0;i<outline.length-1;i++)edgePrep(g,m,outline[i],outline[i+1],sign*.032,sign)
  const face=.032*sign
  // Radial load path from each seat into the foot of the cheek.
  for(const [x,h,w] of [[-.628,.653,.52],[.574,.248,.27]]){
    const strip=group(g,x,.054,face)
    const rib=new T.Shape([[-.052,0],[.052,0],[.034,h-.079],[.019,h-.032],[-.027,h-.032]].map(v=>new T.Vector2(...v)))
    const geo=new T.ExtrudeGeometry(rib,{depth:.025,bevelSize:.004,bevelThickness:.003,bevelSegments:2})
    geo.translate(0,0,sign<0?-.027:.002)
    mesh(strip,geo,steel)
    for(const s of side){
      tube(strip,m.alloy,[[s*.055,.005,0],[s*.049,w*.45,0],[s*.037,h-.084,0]],.005,12)
    }
  }
  for(const x of [-.47,-.23,.02,.265,.412]){
    box(g,m.iron,x,.082,sign*.033,.002,.047,.001)
    box(g,m.alloy,x,.082,sign*.033,.026,.002,.001)
  }
  batch(g)
}

// A fitted lip on the cut edge and machined interfaces at either end of
// the mast. Every added element follows the moving plate or cover.
export function mastDetails(body,m,steel,L,plan){
  for(const plate of [body.bottom,body.top]){
    for(const [x,y,r] of plan.bores[0]){
      mesh(plate,new T.RingGeometry(r,r+.005,42),m.lathe,x,y,.0085)
      mesh(plate,new T.RingGeometry(r+.006,r+.0075,42),m.iron,x,y,.0085)
    }
    for(const s of side){
      box(plate,m.alloy,0,s*.247,.008,L,.006,.002)
      box(plate,m.iron,0,s*.228,.008,L,.002,.001)
      box(plate,m.alloy,s*(L/2-.003),0,.008,.006,.49,.002)
    }
  }
  body.walls.forEach((wall,i)=>{
    // Walls are unit cubes scaled to plate dimensions. Use a nested frame
    // with physical metre coordinates for the dressed edges and guide shoes.
    const g=group(wall)
    g.scale.set(1/L,1/.45,1/.016)
    const s=side[i]
    for(const sign of side){
      box(g,m.alloy,sign*(L/2-.004),0,s*.008,.008,.446,.002)
      box(g,m.iron,0,sign*.211,s*.008,L,.003,.001)
    }
    for(let j=0;j<6;j++){
      const x=(j/5-.5)*(L-.38)
      box(g,m.iron,x,-.046,s*.009,.133,.142,.004,.002)
      box(g,steel,x,-.045,s*.022,.12,.128,.025,.006)
      for(const h of [-.083,-.007]){
        shaft(g,m.carbon,x,h,s*.037,.021,.007,'z')
        shaft(g,m.alloy,x,h,s*.045,.014,.012,'z',true)
      }
      for(const a of side)box(g,m.alloy,x+a*.061,-.045,s*.01,.007,.119,.008)
    }
    batch(g)
  })
}

// Ribs, pierced ears and foot plates are one set on each end of the box.
// The welding pass runs along each foot. Nothing is deposited in the gap.
export function mastLugs(g,m,steel,L){
  const lobe=new T.Shape()
  lobe.moveTo(-.147,0);lobe.lineTo(-.08,.142)
  lobe.absarc(0,.104,.089,2.7,.44,true)
  lobe.lineTo(.147,0);lobe.closePath()
  const bore=new T.Path()
  bore.absarc(0,.104,.039,0,tau)
  lobe.holes.push(bore)
  const geo=new T.ExtrudeGeometry(lobe,{depth:.024,bevelThickness:.002,bevelSize:.002,bevelSegments:2})
  geo.translate(0,0,-.012)
  const center=L/2-.59,len=.69
  const passes=[]
  for(const s of side){
    const x=s*center
    box(g,steel,x,.491,0,len,.034,.396,.004)
    for(const k of side){
      mesh(g,geo,steel,x,.51,k*.136)
      bearingSeat(g,m,x,.614,k*.15,k,.039)
      for(const h of side)gusset(g,m,steel,x+h*.086,.509,k*.122,.09,.059,-k)
      for(const dx of side){
        shaft(g,m.iron,x+dx*.275,.51,k*.13,.027,.006)
        shaft(g,m.lathe,x+dx*.275,.524,k*.13,.019,.025,'y',true)
      }
    }
    const weld=group(g,x,0,0)
    passes.push(fillet(weld,m,len))
  }
  batch(g)
  return (op,f)=>{
    const finish=op>7,pass=i=>T.MathUtils.smoothstep(f,i?.63:.09,i?.92:.37)
    const left=pass(0),right=pass(1),transfer=T.MathUtils.smoothstep(f,.37,.63)
    const on=op===7&&((left>0&&left<1)||(right>0&&right<1))
    passes.forEach((draw,i)=>draw(.481,.20,finish?1:op===7?pass(i):0,on&&pass(i)>0&&pass(i)<1))
    const x=-center-len/2+len*(left+right)+(2*center-len)*transfer
    return {x,on,lift:1-T.MathUtils.smoothstep(f,0,.09)+Math.sin(Math.PI*transfer)+T.MathUtils.smoothstep(f,.92,1)}
  }
}

export function boxSection(parent,m,steel,L,H,W,s){
  const sidewall=group(parent,0,.061,s*(W/2-.034))
  const contour=new T.Shape([[-L/2,0],[L/2,0],[L/2,H],[-L/2,H]].map(v=>new T.Vector2(...v)))
  const r=H*.122
  for(const end of side){
    const bore=new T.Path()
    bore.absarc(end*L*.39,H*.55,r,0,tau)
    contour.holes.push(bore)
    bearingSeat(sidewall,m,end*L*.39,H*.55,s*.032,s,r)
  }
  const plate=new T.ExtrudeGeometry(contour,{depth:.058,bevelSize:.003,bevelThickness:.003,bevelSegments:2,curveSegments:24})
  plate.translate(0,0,-.029)
  mesh(sidewall,plate,steel)
  edgePrep(sidewall,m,[-L/2,H],[L/2,H],s*.032,s)
  for(const sign of side){
    box(sidewall,m.alloy,sign*(L/2-.005),H*.5,s*.032,.008,H,.003)
    const x=sign*L*.246
    box(sidewall,m.iron,x,H*.47,s*.038,.112,H*.67,.012,.004)
    box(sidewall,steel,x,H*.47,s*.046,.102,H*.65,.02,.004)
    for(const dy of [.23,.72]){
      shaft(sidewall,m.iron,x,H*dy,s*.057,.023,.007,'z')
      shaft(sidewall,m.alloy,x,H*dy,s*.068,.015,.018,'z',true)
    }
  }
  batch(sidewall)
  return sidewall
}
