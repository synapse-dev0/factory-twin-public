// Station-local details. The machining clock and actual tool transforms are
// the only animation sources, including after scrubbing or changing stock.
import * as T from 'three'
import {group,mesh,box,shaft,bolts,batch,side,tube,vec,P,decal} from '../workshop'
import {contacts} from './shopDetails'

const tau=2*Math.PI
function gripBands(g,m,x,y,z,r,n,axis='y'){
  for(let i=0;i<n;i++){
    const h=.009*i
    shaft(g,i%3?m.iron:m.alloy,x+(axis==='x'?h:0),y+(axis==='y'?h:0),z,r,.004,axis)
  }
}

// Gas fittings, ceramic isolator, copper orifice and spring-loaded sensor
// ride on the floating Z slide. Keep the original focus height and TCP.
export function jetHardware(root,m,arch,nozzle){
  const g=group(nozzle),drive=group(arch)
  g.name='Gas and focus rings'
  const ceramic=P(0xcdc4b6,.06,.42)
  const brass=P(0xbe8242,.76,.34)
  for(const [y,r,h,mat] of [[1.231,.015,.011,m.copper],[1.243,.027,.013,brass],
    [1.268,.044,.029,ceramic],[1.286,.052,.008,m.graphite],[1.294,.062,.008,m.alloy],
    [1.31,.063,.022,brass],[1.381,.068,.021,ceramic],[1.407,.081,.022,m.iron],
    [1.462,.109,.012,m.graphite],[1.51,.101,.008,m.iron],[1.529,.106,.009,brass]]){
    shaft(g,mat,0,y,0,r,h)
  }
  for(let i=0;i<20;i++){
    const a=tau*i/20
    box(g,m.carbon,.062*Math.cos(a),1.31,.062*Math.sin(a),.004,.016,.004).rotation.y=-a
  }
  for(const d of side){
    shaft(g,m.iron,.011,1.937,.214*d,.066,.044,'z')
    shaft(g,brass,.011,1.937,.243*d,.046,.023,'z',true)
    shaft(g,m.cable,.011,1.937,.271*d,.028,.052,'z')
    tube(g,d<0?m.graphite:m.cable,[[.011,1.937,d*.288],[.087,1.983,d*.345],[.176,2.08,d*.325],[.197,2.256,d*.207],[.18,2.411,d*.122]],.017)
    for(let j=0;j<3;j++)shaft(g,m.alloy,.011,1.937,d*(.268+j*.01),.03,.005,'z')
    for(let k=0;k<2;k++)shaft(g,m.alloy,-.135+.29*k,1.852,d*.201,.015,.016,'z',true)
    for(let i=0;i<5;i++){
      const x=-.67+i*.157
      shaft(drive,m.carbon,x,2.261,d*2.539,.03,.011,'z')
      shaft(drive,m.alloy,x,2.261,d*2.551,.018,.017,'z',true)
    }
  }
  for(let j=-21;j<=21;j++){
    box(drive,m.iron,-.435,2.716,.093*j,.19,.012,.032)
    shaft(drive,m.alloy,-.31,2.656,.093*j,.015,.009,'x')
  }
  box(g,m.graphite,.237,2.032,0,.018,.095,.228,.005)
  decal(g,'Z   /   01',.247,2.032,0,.169,.05,'#f0f4f4','right','#19222a')
  batch(g);batch(drive)
  contacts(root,side.map(s=>[0,s*2.3,9.7,1.01]),.008)
}

// The jet falls through the kerf. The much smaller rebound is above the
// sheet. A local incandescent pool replaces the air-borne welding flare.
export function thermalJet(root,m){
  const jet=group(root)
  jet.name='Cutting jet'
  const light=new T.PointLight(0xff8332,0,1.15,1.8)
  const pool=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;void main(){
      float r=length(p);
      gl_FragColor=vec4((vec3(2.8,.55,.09)*exp(-7.*r)+vec3(4.,2.7,1.)*exp(-23.*r))*(1.-smoothstep(.74,1.,r)),1.);
    }`
  })
  const heat=mesh(jet,new T.PlaneGeometry(.48,.48),pool,0,.002,0)
  heat.rotation.x=-Math.PI/2
  shaft(jet,m.glow,0,-.042,0,.006,.101)
  const sparks=new T.InstancedMesh(new T.CylinderGeometry(.0016,.0004,1,4),new T.MeshBasicMaterial(),72)
  const pose=new T.Object3D(),up=vec(0,1,0),v=vec(),c=new T.Color()
  sparks.frustumCulled=false;jet.add(sparks)
  for(let i=0;i<sparks.count;i++)sparks.setColorAt(i,c.setRGB(5,.68+(i%7)*.28,.16))
  const update=(point,time,on)=>{
    jet.visible=on;jet.position.copy(point)
    light.position.copy(point);light.position.y+=.06
    light.intensity=on?.42+.08*Math.cos(96*time):0
    if(!on)return
    heat.scale.setScalar(.97+.088*Math.sin(133*time))
    for(let i=0;i<sparks.count;i++){
      const f=(time*(4.1+i%6*.47)+i*.618034)%1,a=i*2.39996,upward=i%3===0
      const dt=f*(upward?.119:.154),speed=.36+(i%9)*.164,dy=upward?.22+(i%7)*.092:-1.27
      v.set(Math.cos(a)*speed,dy-9.81*dt,Math.sin(a)*speed)
      pose.position.set(v.x*dt,dy*dt-4.905*dt*dt,v.z*dt)
      pose.quaternion.setFromUnitVectors(up,v.normalize())
      pose.scale.set(1.-f,(1.-f)*v.length()*.028,1.-f)
      pose.updateMatrix();sparks.setMatrixAt(i,pose.matrix)
    }
    sparks.instanceMatrix.needsUpdate=true
  }
  update.emitter=light
  return update
}

// Feed slides and tooling use local spindle coordinates for both a tilted
// bevel head and the horizontal ram. Inserts and pockets rotate with the hub.
export function millHardware(root,head,hub,saddle,m,mill){
  const guard=group(head),teeth=group(hub),drive=group(saddle)
  guard.name=mill?'Ram coolant manifold':'Bevel spindle support'
  const r=mill?.158:.086
  const carbide=P(0xcda554,.8,.32)
  for(let i=0;i<12;i++){
    const a=tau*i/12
    const x=Math.sin(a),z=Math.cos(a)
    box(teeth,m.carbon,x*(r-.008),.031,z*(r-.008),.023,.026,.009).rotation.y=a+.19
    shaft(teeth,m.iron,x*r*.88,.024,z*r*.88,.005,.012,'y',true)
    box(teeth,carbide,x*(r-.002),.01,z*(r-.002),.018,.014,.006).rotation.y=a+.37
  }
  for(const [radius,h] of [[.091,.159],[.112,.193],[.112,.265],[.144,.331]]){
    shaft(guard,m.graphite,0,h,0,radius,.007)
    shaft(guard,m.alloy,0,h+.006,0,radius+.001,.003)
  }
  for(const s of side){
    // Service connectors on the fixed spindle shell, not the spinning cutter.
    shaft(guard,m.iron,.212*s,.744,-.057,.053,.056,'x')
    shaft(guard,m.lathe,.246*s,.744,-.057,.032,.027,'x',true)
    tube(guard,m.cable,[[s*.249,.744,-.057],[s*.286,.626,-.079],[s*.241,.47,-.101],[s*.117,.373,-.096]],.015)
    gripBands(guard,m,s*.178,.228,0,.016,4)
    box(guard,m.iron,s*.106,.923,-.199,.099,.153,.015,.004)
    for(let j=0;j<4;j++)shaft(guard,m.carbon,s*.106,.88+.028*j,-.209,.009,.012,'z',true)
    for(let k=0;k<2;k++){
      const x=s*.119,y=.708+k*.299
      shaft(guard,m.iron,x,y,.216,.015,.014,'z')
      shaft(guard,m.lathe,x,y,.227,.009,.011,'z',true)
    }
    if(mill){
      // Lead screw and fixed bearing housings behind the slide.
      box(drive,m.iron,-.072,1.556,1.488*s,.229,.292,.179,.015)
      shaft(drive,m.graphite,-.122,1.556,1.593*s,.114,.046,'z')
      shaft(drive,m.alloy,-.122,1.556,1.62*s,.079,.018,'z')
      bolts(drive,m.lathe,-.122,1.556,1.636*s,.062,8,.009,'z')
    }else{
      // Pivot bracket connecting the tilted spindle to its moving saddle.
      box(drive,m.iron,s*.203,1.541,1.034,.059,.306,.304,.012)
      shaft(drive,m.graphite,s*.224,1.548,.958,.091,.108,'x')
      shaft(drive,m.alloy,s*.29,1.548,.958,.066,.031,'x')
      shaft(drive,m.iron,s*.313,1.548,.958,.036,.019,'x',true)
    }
  }
  if(mill){
    shaft(drive,m.iron,-.122,1.556,0,.046,2.88,'z')
    for(let j=-57;j<=57;j++)shaft(drive,m.alloy,-.122,1.556,j*.025,.049,.007,'z')
  }
  // The dark upper neck breaks the bright cut edge from the motor housing.
  shaft(guard,m.graphite,0,.646,0,.165,.037)
  bolts(guard,m.alloy,0,.627,0,.143,12,.007)
  batch(guard);batch(teeth);batch(drive)
  contacts(root,side.map(s=>[0,s*1.627,10.65,.89]),.009)
}

export function ramStops(base,jaw,m,x,z,s,mill){
  const nut=group(jaw)
  nut.name='Clamp pressure shoe'
  shaft(nut,m.graphite,0,.107,-s*.345,.036,.013)
  shaft(nut,m.alloy,0,.14,-s*.345,.017,.058)
  gripBands(nut,m,0,.142,-s*.345,.019,4)
  for(let j=0;j<5;j++)shaft(nut,m.iron,0,.101+j*.01,0,.04,.005)
  for(const k of side){
    for(const d of side)shaft(base,m.lathe,x+.079*k,.985,z+.088*d,.016,.026,'y',true)
    box(nut,m.iron,k*.044,.071,-s*.158,.008,.032,.236)
  }
  if(mill){
    for(let j=0;j<3;j++)shaft(base,m.alloy,x,1.014+.122*j,z,.071,.013)
    shaft(base,m.iron,x,1.073,z+s*.081,.023,.06,'z',true)
    tube(base,m.cable,[[x,1.073,z+.098*s],[x+.042,1.067,z+.175*s],[x+.153,.99,z+.244*s],[x+.184,.95,z+.263*s]],.011)
  }
  batch(nut)
}

// Meter-space cutter marks on the new face stay still after the head passes.
export function bevelFinish(m){
  const face=P(0xa2a9af,.79,.36,{roughnessMap:m.rough})
  face.name='Freshly milled bevel'
  face.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 land;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nland=vec2(position.x*length(modelMatrix[0].xyz),position.y);')
    shader.fragmentShader='varying vec2 land;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float x=land.x+land.y*.39;
      float ridge=cos(x*1140.)*(1.-smoothstep(.001,.006,fwidth(x)));
      float grind=texture2D(roughnessMap,land*vec2(2.6,31.)).g;
      diffuseColor.rgb*=.93+.06*ridge+.14*grind;
      roughnessFactor=clamp(.34+.14*grind+.08*ridge,.29,.53);`)
  }
  return face
}
