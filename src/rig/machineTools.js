import * as T from 'three'
import {vec,box,shaft,group,P,batch,mesh,side,conveyor,bolts,tube,ease} from '../workshop'
import {consoleStand} from '../fixtures'
import {bevelFinish,millHardware,ramStops} from './processHardware'
import {rolledSteel} from './weldLine'
import {mastDetails,mastLugs,fillet} from './fabrication'
import {controlsOperator} from './operators'

const pi=Math.PI
export const shot=(look,eye,span,width=span*1.55)=>({look,eye,span,width})
export function blend(a,b,t){
  return shot(a.look.clone().lerp(b.look,t),a.eye.clone().normalize().lerp(b.eye.clone().normalize(),t),
    T.MathUtils.lerp(a.span,b.span,t),T.MathUtils.lerp(a.width,b.width,t))
}

export function bedRails(parent,m,L,z,h){
  const base=group(parent)
  for(const s of side){
    const face=z*s
    box(base,m.graphite,0,h*.46,face,L,h*.92,.326,.026)
    box(base,m.iron,0,h-.051,face,L,.102,.37,.009)
    for(const dz of [-.098,.098])box(base,m.lathe,0,h+.019,face+dz,L,.038,.044)
    for(let i=-4;i<=4;i++){
      const x=i*(L-.96)/8
      box(base,m.base,x,h*.53,face+s*.166,.925,h*.58,.025,.009)
      for(const k of side)for(const j of side)
        shaft(base,m.alloy,x+k*.411,h*(.53+j*.222),face+s*.186,.014,.016,'z',true)
      for(let j=0;j<5;j++)box(base,m.carbon,x,h*.405+.037*j,face+s*.181,.643,.013,.008)
      box(base,m.iron,x,.036,face,.49,.072,.534)
      for(const k of side)shaft(base,m.lathe,x+.16*k,.086,face+s*.213,.027,.034,'y',true)
    }
    for(let i=0;i<52;i++)shaft(base,m.graphite,L*(i/52-.49),h+.002,face,.015,.006)
    box(base,m.caution,0,h*.819,face+s*.183,L-.11,.023,.008)
    for(const k of side)box(base,m.hot,(L/2-.085)*k,h+.071,face,.105,.092,.24,.008)
  }
  batch(base)
}

// The stock and sealed edge share one cut profile. The triangular allowance
// retreats in front of the angled cutter without scaling or closing the bores.
function bevelPlate(g,m,plate,L,half,t){
  const pos=plate.geometry.attributes.position
  for(let i=0;i<pos.count;i++)if(pos.getY(i)<-half+.0001)pos.setY(i,-half+.012)
  pos.needsUpdate=true
  function edge(points,mat){
    const shape=new T.Shape(points.map(([z,y])=>new T.Vector2(.25-z-half,y>0?y+t-.016:0)))
    const geo=new T.ExtrudeGeometry(shape,{bevelEnabled:false,depth:1})
    geo.rotateY(pi/2)
    return mesh(g,geo,mat,-L/2,0,0)
  }
  edge([[.238,0],[.25,0],[.25,.004],[.238,.016]],plate.material).scale.x=L
  const allowance=edge([[.238,.016],[.25,.004],[.25,.016]],plate.material)
  const reveal=edge([[.238,.016],[.25,.004],[.25,.0045],[.238,.0165]],bevelFinish(m))
  allowance.name='Edge allowance';reveal.name='Bevel land'
  return f=>{
    allowance.visible=f<1;allowance.position.x=L*(f-.5);allowance.scale.x=Math.max(.00001,L*(1-f))
    reveal.visible=f>0;reveal.scale.x=Math.max(.00001,f*L)
  }
}

export function endPlate(g,m,steel,x){
  const width=.674
  const form=new T.Shape([[-.337,-.246],[-.293,-.29],[.293,-.29],[.337,-.246],[.337,.246],[.293,.29],[-.293,.29],[-.337,.246]].map(v=>new T.Vector2(...v)))
  function bore(a,b,r){
    const path=new T.Path()
    path.absarc(a,b,r,0,pi*2)
    form.holes.push(path)
  }
  bore(0,0,.108)
  for(const i of side)for(const j of [-1,0,1])bore(i*.274,j*.211,.026)
  const flange=group(g,x,.236,0)
  flange.rotation.y=pi/2
  const blank=new T.ExtrudeGeometry(form,{depth:.042,bevelSize:.002,bevelThickness:.002,bevelSegments:2,curveSegments:24})
  mesh(flange,blank,steel)
  for(const i of side)for(const j of [-1,0,1])
    mesh(flange,new T.RingGeometry(.026,.031,32),m.alloy,i*.274,j*.211,.0443)
  mesh(flange,new T.TorusGeometry(.11,.002,6,64),m.lathe,0,0,.044)
  // Each pass unveils only the stock crossed by the spindle. For this XY
  // plane local +X points toward -Z in the cell.
  const passes=side.map((s,i)=>{
    const face=P(0xbecad3,.86,.28,{roughnessMap:m.rough})
    const edge={value:0}
    face.onBeforeCompile=shader=>{
      shader.uniforms.travel=edge
      shader.uniforms.passSign={value:s}
      shader.vertexShader='varying vec2 flangeXY;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nflangeXY=position.xy;')
      shader.fragmentShader='varying vec2 flangeXY;uniform float travel,passSign;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float sideSign=passSign;
        float dy=flangeXY.y-sideSign*.145;
        float front=(travel-.5)*${width}-.001;
        if (abs(dy)>.158 || flangeXY.x*sideSign>front+sqrt(max(0.,.158*.158-dy*dy))) discard;
        float toolArc=flangeXY.x*sideSign-sqrt(max(.0001,.158*.158-dy*dy));
        float mark=cos(940.*toolArc)*(1.-smoothstep(.002,.008,fwidth(toolArc)));
        float feed=cos(167.*toolArc);
        diffuseColor.rgb*=.81+.116*mark+.051*feed;
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(.28+.069*mark+.028*feed,.19,.42);
      `)
    }
    const pass=mesh(flange,new T.ShapeGeometry(form,24),face,0,0,.0446+i*.0001)
    pass.name='Milled face '+(i+1)
    return f=>{pass.visible=f>0;edge.value=f;pass.userData.travel=f}
  })
  return (a,b)=>{passes[0](a);passes[1](b)}
}

export function cuttingSpindle(head,m,mill){
  const R=mill?.158:.086
  const hub=group(head)
  hub.name=mill?'Indexable face mill':'Bevel cutter'
  for(const [y,r,h,mat] of [[.03,R-.008,.054,m.graphite],[.062,R*.76,.021,m.iron],[.085,R*.43,.058,m.lathe]]){
    shaft(hub,mat,0,y,0,r,h)
  }
  for(let i=0;i<12;i++){
    const a=pi*i/6,x=Math.sin(a)*R,z=Math.cos(a)*R
    box(hub,m.amber,x*.94,.009,z*.94,.027,.019,.018,.002).rotation.y=a+.32
    shaft(hub,m.lathe,x*.79,.059,z*.79,.007,.008,'y',true)
  }
  for(const [y,r,h,mat] of [[.132,.083,.048,m.carbon],[.168,.114,.033,m.alloy],[.226,.109,.085,m.lathe],[.304,.148,.079,m.iron],[.492,.154,.31,m.shell]]){
    shaft(head,mat,0,y,0,r,h)
  }
  bolts(head,m.iron,0,.353,0,.139,12,.009)
  for(let i=0;i<8;i++)shaft(head,m.graphite,0,.416+i*.025,0,.161,.011)
  box(head,m.shell,0,.85,0,.441,.456,.396,.033)
  box(head,m.graphite,0,.89,.196,.366,.29,.029,.009)
  for(let k=0;k<6;k++)box(head,m.base,0,.79+k*.038,.214,.28,.014,.016)
  for(const s of side){
    const x=s*.178
    tube(head,m.cable,[[x,.84,0],[x*1.51,.79,.08],[x*1.24,.42,.13],[x,.3,.09]],.017)
    tube(head,m.copper,[[x*.68,.289,0],[x,.22,0],[x,.115,0],[x*.9,.079,0]],.009,10)
    for(let k=0;k<5;k++)shaft(head,m.iron,x,.139+.018*k,0,.014,.01)
    shaft(head,m.lathe,x,.383,0,.023,.055,'y',true)
  }
  // Protected work light, braided coolant feed and fittings travel with the
  // spindle. Leave the swept area of the insert edges completely unobstructed.
  for(const s of side){
    const u=s*.171
    box(head,m.graphite,u,.194,.068,.063,.099,.067,.007).rotation.x=.38
    box(head,m.led,u,.151,.051,.041,.011,.047).rotation.x=.38
    const points=[[s*.201,.715,.116],[s*.182,.531,.172],[u,.389,.13],[u,.257,.091],[u,.211,.085]]
    tube(head,m.cable,points,.012,18)
    for(const y of [.211,.228,.247])shaft(head,m.copper,u,y,.085,.019,.01,'y',true)
    for(let j=0;j<9;j++)shaft(head,m.alloy,u,.262+j*.012,.092+j*.0032,.013,.004)
    box(head,m.amber,s*.222,.76,0,.017,.071,.256,.002)
  }
  batch(hub);batch(head)
  return hub
}

// Small curled metal chips, thrown towards the collection tray. No arc light.
export function swarf(parent,m,mill=false){
  const curl=new T.TorusGeometry(.0065,.0017,4,9,4.91)
  const chips=new T.InstancedMesh(curl,m.alloy,94),piece=new T.Object3D()
  const colours=[0xc9dbed,0x9aa5b3,0x7195b7,0xc99559,0xbcc7d4].map(v=>new T.Color(v))
  for(let i=0;i<chips.count;i++)chips.setColorAt(i,colours[i%5])
  const velocity=vec()
  chips.name='Machining chips';chips.frustumCulled=false;parent.add(chips)
  return (tip,t,on)=>{
    chips.visible=on
    if(!on)return
    for(let i=0;i<chips.count;i++){
      // Independent emission times prevent locking chip age to its angle.
      const a=i*2.399,f=(t*(3.12+.094*(i%11))+i*.41421)%1
      const dt=f*.294,radial=.015+dt*(.39+.099*(i%7))
      const out=radial*(.56+.29*Math.cos(a)),across=radial*Math.sin(a)
      const fall=dt*(.22+(i%9)*.072-4.905*dt)
      piece.position.copy(tip).add(velocity.set(mill?out:across,fall,mill?across:out))
      piece.rotation.set(a,t*14+i,17*f)
      piece.scale.setScalar((1-f*.74)*(1+i%4*.27))
      piece.updateMatrix();chips.setMatrixAt(i,piece.matrix)
    }
    chips.instanceMatrix.needsUpdate=true
  }
}

function holdDown(root,m,L,mill,half,t){
  const clamps=[]
  const base=group(root)
  for(const s of side)for(const d of [-1,0,1]){
    const x=d*(L/2-(mill?1.127:Math.min(.421,L*.28))),z=s*(mill?.536:half+.167)
    if(!mill&&s===1)continue
    const h=mill?1.496:.95+t
    box(base,m.iron,x,.932,z,.224,.089,.25,.007)
    shaft(base,m.graphite,x,(h+.992)/2,z,.063,h-.81)
    const jaw=group(root,x,h,z)
    box(jaw,m.base,0,.071,-s*.17,.087,.068,.421,.008)
    shaft(jaw,m.lathe,0,-.029,0,.034,.378)
    shaft(jaw,m.iron,0,.154,0,.046,.043,'y',true)
    shaft(jaw,m.rubber,0,.019,-s*.345,.039,.038)
    shaft(jaw,m.copper,0,.117,-s*.345,.024,.044,'y',true)
    ramStops(base,jaw,m,x,z,s,mill)
    clamps.push({jaw,h})
    jaw.name='Hydraulic stop'
  }
  batch(base)
  return f=>clamps.forEach(({jaw,h})=>{jaw.position.y=h+.167*(1-f)})
}

export function machineCell(root,m,p,plan,mill,profile,traveler){
  const row=!mill&&traveler?.row
  const half=row?row.dims[1]/2000:.25,t=row?row.dims[2]/1000:.016
  const L=row?row.dims[0]/1000:mill&&traveler?.row.index===3?4.95:mill&&traveler?.row.index===5?4.3:p.length/1000
  if(mill&&traveler)p={...p,length:L*1000}
  const steel=rolledSteel(m,true)
  const body=profile(root,{...m,alloy:steel,paint:steel},p,plan,true)
  body.frame.position.y=mill?1.022:.95
  for(const o of [body.tabs,...body.rails,...body.walls,body.top])o.visible=mill
  let finish
  if(mill){
    mastDetails(body,m,steel,L,plan)
    mastLugs(body.tabs,m,steel,L)(8,1)
    const cap=fillet(body.frame,m,L-.26)
    cap(.471,.251,1)
    finish=endPlate(body.frame,m,steel,L/2)
  }else{
    if(row){
      const contour=new T.Shape(row.outline.map(([x,y])=>new T.Vector2(x/1000-L/2,y/1000-half)))
      for(const [x,y,r] of row.holes){
        const bore=new T.Path()
        bore.absarc(x/1000-L/2,y/1000-half,r/1000,0,pi*2,true)
        contour.holes.push(bore)
      }
      body.bottom.geometry.dispose()
      body.bottom.geometry=new T.ExtrudeGeometry(contour,{depth:t,curveSegments:24,bevelEnabled:false}).translate(0,0,-t/2)
      body.bottom.name=traveler.serial
      body.bottom.position.y=t/2
    }
    finish=bevelPlate(body.frame,m,body.bottom,L,half,t)
  }
  if(mill){
    conveyor(root,m,0,0,9.4,2.64,.95)
    // Raise the box section on parallels so the flange clears the rollers.
    for(const s of side)box(root,m.iron,0,.986,s*.16,L-.19,.072,.103,.006)
  }else{
    conveyor(root,m,0,-.61,9.4,1.41,.95)
    const tray=group(root)
    tray.name='Chip trough'
    box(tray,m.graphite,0,.554,.746,9.38,.098,1.18)
    for(const z of [.202,1.297])box(tray,m.iron,0,.679,z,9.38,.204,.044)
    for(let i=0;i<46;i++){
      box(tray,m.base,i*.203-4.61,.632,.745,.022,.059,1.062)
      for(const s of side)shaft(tray,m.lathe,i*.203-4.61,.66,.74+s*.431,.013,.012,'y',true)
    }
    for(let i=0;i<8;i++)box(tray,m.graphite,i*1.28-4.48,.288,.835,.157,.58,1.29)
    batch(tray)
  }
  bedRails(root,m,9.6,1.627,.832)
  const hold=holdDown(root,m,L,mill,half,t),head=group(root)
  const hub=cuttingSpindle(head,m,mill),chips=swarf(root,m,mill)
  const consoleBase=consoleStand(root,m,mill?2.26:-3.55,2.163,mill?-.67:.56,mill?'MC-04':'BV-02')
  const panel=controlsOperator(consoleBase,m,mill?'mill':'bevel')
  const saddle=group(root),slide=group(root)
  if(mill){
    // End-facing horizontal ram with two overlapping traverses on the YZ plane.
    head.rotation.z=-pi/2
    box(saddle,m.iron,0,1.038,0,1.021,.339,3.78,.02)
    box(saddle,m.base,.24,1.581,0,.535,1.16,3.67,.06)
    for(let i=0;i<2;i++)shaft(saddle,m.lathe,-.051,1.278+i*.578,0,.045,3.36,'z')
    box(slide,m.graphite,0,0,0,.188,1.133,.742,.022)
    for(const s of side){
      box(slide,m.alloy,-.105,0,.303*s,.056,1.046,.068)
      for(let k=0;k<12;k++)box(slide,m.iron,-.14,.39-k*.032,.303*s,.026,.008,.071)
      tube(slide,m.cable,[[0,.51,.18*s],[-.23,.721,.18*s],[-.392,.617,.149*s],[-.305,.176,.108*s]],.029)
    }
    for(let i=0;i<14;i++)box(saddle,m.carbon,.24,1.385+i*.041,1.843,.354,.018,.02)
    box(saddle,m.caution,.24,1.194,1.85,.464,.065,.028)
  }else{
    head.rotation.x=pi/4
    box(saddle,m.graphite,0,.981,1.48,.811,.218,.667,.013)
    box(saddle,m.base,0,1.284,1.475,.57,.444,.511,.025)
    box(saddle,m.iron,0,1.49,1.191,.47,.231,.61,.025)
    for(const s of side){
      shaft(saddle,m.lathe,s*.163,1.491,1.217,.034,.61,'z')
      shaft(saddle,m.graphite,s*.319,1.021,1.729,.062,.091,'z')
      tube(head,m.cable,[[.115*s,.811,-.066],[.19*s,1.13,0],[.139*s,1.165,.211],[.098*s,.967,.294]],.021)
    }
    for(let k=0;k<8;k++)box(saddle,m.iron,0,1.171+k*.033,1.733,.389,.012,.018)
    box(saddle,m.caution,0,1.401,1.748,.48,.046,.014)
  }
  // The bolted service cover sits outside the moving spindle.
  for(const s of side){
    if(!mill){
      box(saddle,m.iron,s*.291,1.282,1.465,.018,.362,.419,.008)
      for(let k=0;k<5;k++)box(saddle,m.graphite,s*.303,1.218+.034*k,1.481,.012,.015,.218)
      box(head,m.iron,s*.226,.839,0,.02,.348,.323,.009)
      shaft(head,m.graphite,s*.238,.855,0,.116,.022,'x')
      for(let k=0;k<6;k++){
        const a=pi*k/3
        shaft(head,m.lathe,s*.254,.855+.089*Math.sin(a),.089*Math.cos(a),.01,.017,'x',true)
      }
      shaft(head,m.caution,s*.248,.855,0,.067,.024,'x')
    }
    for(let j=0;j<3;j++)shaft(saddle,m.iron,s*.338,.995,1.845-j*.12,.044,.015)
  }
  for(const s of side)for(let j=0;j<3;j++)shaft(saddle,m.lathe,s*.338,.968,1.845-j*.12,.027,.025,'y',true)
  millHardware(root,head,hub,saddle,m,mill)
  batch(saddle);batch(slide)
  const contact=group(root)
  contact.name=mill?'Flange contact':'Edge contact'
  const wide=shot(vec(0,1.03,.11),vec(.55,.65,1),5.4,10)
  let view=wide
  return {eye:[.58,.55,1],look:[0,1.19,0],span:6.14,shot:()=>view,update(u,seconds){
    panel.update(u)
    const off=1-ease(u,.135,.208)+ease(u,.788,.883)
    const lock=ease(u,.103,.168)-ease(u,.87,.926)
    hold(lock)
    let active,close
    if(mill){
      const a=ease(u,.208,.459),b=ease(u,.539,.788),rise=ease(u,.459,.539)
      const y=1.258-.145+.29*rise,z=.337*(-1+2*a-2*b),x=L/2+.0446
      finish(a,b)
      contact.position.set(x,y,z)
      head.position.copy(contact.position);head.position.x+=.365*off
      saddle.position.x=head.position.x+1.241
      slide.position.set(saddle.position.x-.102,1.404,z)
      active=u>.208&&u<.788
      close=shot(vec(x-.028,1.329,z*.65),vec(.433,.552,1),1.31,2.14)
    }else{
      const f=ease(u,.208,.788)
      body.frame.position.x=-1.55*(1-ease(u,0,.106))+1.62*ease(u,.928,1)
      finish(f)
      contact.position.set(L*(f-.5),.95+t-.006,half-.006)
      head.position.copy(contact.position).addScaledVector(vec(0,1,1),off*.179)
      saddle.position.x=head.position.x
      active=u>.208&&u<.788
      close=shot(vec(head.position.x-.112,1.169+t,half+.12),vec(-1,.603,.41),1.39,2.31)
    }
    hub.rotation.y=129*(ease(u,.112,.21)+13*ease(u,.21,.79)+ease(u,.79,.875))
    chips(contact.position,seconds,active)
    const operator=shot(panel.aim.clone().add(vec(0,-.07,.27)),vec(mill?.8:-.92,.35,.87),2.945,4.8)
    const context=blend(operator,wide,ease(u,.038,.15))
    view=blend(context,close,ease(u,.131,.253)*(1-ease(u,.775,.965)))
  }}
}
