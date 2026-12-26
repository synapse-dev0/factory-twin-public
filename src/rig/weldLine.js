import * as T from 'three'
import {mesh,box,group,shaft,side,batch,P,tube} from '../workshop'
import {robot} from '../arm'

// UV seams from extrusion don't correspond to rolling direction. Keep the grain
// in workpiece coordinates so it travels with both the lid and channels.
export function rolledSteel(m,bay=false,cheek=false){
  const steel=P(0x93959a,.79,.64,{roughnessMap:m.rough,bumpMap:m.rough,bumpScale:.0018})
  steel.name='Rolled plate'
  steel.customProgramCacheKey=()=>cheek?'weld-cheek':bay?'weld-stock':'stock'
  if(bay){
    steel.color.setHex(0x6b7480)
    steel.bumpScale=.00014
  }
  steel.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 millP;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      millP=transformed*vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));
      #include <project_vertex>`)
    shader.fragmentShader='varying vec3 millP;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      // Select the face in stock space. A fixed XY projection collapses
      // transverse stiffeners into one row of texels and makes diagonal bands.
      vec3 plane=abs(cross(dFdx(millP),dFdy(millP)));
      vec2 grain=plane.x>max(plane.y,plane.z)?millP.zy:
        (plane.y>plane.z?millP.xz:millP.xy);
      float stain=texture2D(roughnessMap,grain*vec2(.56,1.12)).g;
      float scuff=texture2D(roughnessMap,grain*vec2(.9,10.3)).g;
      float oxide=smoothstep(.47,.88,stain*.74+scuff*.26);
      ${bay?`
      // Cold blue scale, thin brushed scratches and a warmer band of
      // freshly exposed steel. Sampling follows the local rolling axis.
      float streak=texture2D(roughnessMap,grain*vec2(1.52,51.)).g;
      float mottling=texture2D(roughnessMap,grain*vec2(1.91,2.1)+.23).g;
      float polished=smoothstep(.58,.81,.49*streak+.32*scuff+.19*mottling);
      diffuseColor.rgb*=mix(vec3(.65,.69,.76),vec3(.89,.87,.82),oxide);
      diffuseColor.rgb*=.72+.18*mottling+.21*streak+.12*scuff;
      roughnessFactor=clamp(.29+.19*stain+.12*scuff-.13*polished,.25,.61);
      diffuseColor.rgb+=vec3(.047,.044,.041)*polished;
      ${cheek?`
      float r=min(length(millP.xy-vec2(-.57,.856)),length(millP.xy-vec2(.57,.438)));
      float hot=r+.007*(mottling-.5);
      float nearSeat=1.-smoothstep(.147,.183,hot);
      vec3 heat=mix(vec3(.097,.062,.043),vec3(.053,.064,.098),smoothstep(.147,.16,hot));
      diffuseColor.rgb=mix(diffuseColor.rgb,heat,nearSeat*.39);
      float toe=millP.y+.005*(scuff-.5);
      float prep=1.-smoothstep(.013,.036,toe);
      float machined=max(prep,1.-smoothstep(.085,.10,r));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.4,.42,.44)*(.62+.55*streak),machined);
      roughnessFactor=mix(roughnessFactor,.22+.16*scuff,machined);
      // Sawn edges have a different finish from the broad mill faces.
      float edge=1.-smoothstep(.03,.032,abs(millP.z));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.31,.32,.34)*(.52+.64*streak),edge);
      `:''}
      `:`
      diffuseColor.rgb*=mix(vec3(.57,.65,.76),vec3(.93,.81,.68),oxide);
      // Sparse mill streaks, patches of intact scale and short bright
      // grinding marks in metre space. A moving plate carries the pattern.
      float streak=texture2D(roughnessMap,grain*vec2(1.3,32.)).g;
      vec2 scratchUV=mat2(.87,.49,-.49,.87)*grain;
      float abraded=texture2D(roughnessMap,scratchUV*vec2(3.8,75.)).g;
      float cut=smoothstep(.70,.93,abraded)*smoothstep(.48,.79,stain);
      diffuseColor.rgb*=.51+.65*scuff+.38*streak;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.53,.54,.56),cut*.58);
      roughnessFactor=clamp(.16+.32*stain+.18*scuff+.08*streak-.24*cut,.24,.71);
      `}
    `)
  }
  return steel
}

// A growing rippled cap, a narrow heat tint and a local pool. The tip and
// the start of each deposited segment share a common absolute datum.
function bead(root,m,path){
  const rib=mesh(root,new T.SphereGeometry(1,12,8),m.copper)
  rib.scale.set(.024,.008,.012)
  const count=Math.ceil(path/.006)
  const stack=new T.InstancedMesh(new T.SphereGeometry(1,10,6),P(0xbbb3a7,.83,.32),count)
  stack.name='Deposited metal';stack.frustumCulled=false;stack.receiveShadow=true
  const dummy=new T.Object3D()
  for(let j=0;j<count;j++){
    dummy.position.set((j+.5)*path/count-path/2,1.437,.247)
    dummy.rotation.set(.65,.08,.35)
    dummy.scale.set(.006,.011+.0007*Math.sin(1.13*j),.012)
    dummy.updateMatrix();stack.setMatrixAt(j,dummy.matrix)
    stack.setColorAt(j,new T.Color().setScalar(.72+.22*Math.cos(2.15*j)))
  }
  root.add(stack)
  const heat=box(root,P(0x784c37,.58,.51),0,1.439,.233,1,.002,.035)
  const trace=box(root,new T.MeshBasicMaterial({color:0x84ffe6,transparent:true,opacity:.72,depthWrite:false}),0,1.441,.25,1,.003,.003)
  // The hot band trails the torch. A cooler oxide fringe remains behind it.
  const pool=P(0xf6b475,.46,.33,{emissive:0xef692c,emissiveIntensity:1.7})
  const trailing=box(root,pool,0,1.444,.252,1,.005,.007)
  const flare=new T.PointLight(0xffac64,0,.66,1.8)
  root.add(flare)
  return a=>{
    trailing.visible=a.on&&a.run>0
    const tail=Math.min(a.path*a.run,.066)
    trailing.scale.x=Math.max(.001,tail)
    trailing.position.x=a.x-tail*.5
    flare.position.set(a.x-.02,1.464,.287)
    flare.intensity=a.on?.085+.024*Math.sin(148*a.x):0
    stack.count=Math.floor(count*a.run)
    heat.visible=stack.visible=a.run>0
    heat.scale.x=a.path*a.run;heat.position.x=(a.x-path/2)/2
    rib.position.set(a.x,1.44,.247);rib.visible=a.on
    trace.visible=a.run<1;trace.scale.x=path*(1-a.run);trace.position.x=(a.x+path/2)/2
  }
}
export function shopfloor(root,m){
  const fence=group(root),rail=group(root)
  for(let i=-3;i<=3;i++){
    box(fence,m.graphite,i*1.52,1.05,-3.49,.064,2.1,.064)
    box(fence,m.caution,i*1.52,1.475,-3.489,.07,1.248,.07)
    box(fence,m.iron,i*1.52,.037,-3.49,.209,.073,.204)
    if(i===3)continue
    for(let j=1;j<19;j++)box(fence,m.carbon,i*1.52+.08*j,1.07,-3.49,.008,1.912,.008)
  }
  for(let j=0;j<25;j++)box(fence,m.carbon,0,.11+.08*j,-3.49,9.12,.008,.008)
  for(const y of [.099,2.055])box(fence,m.graphite,0,y,-3.49,9.12,.052,.052)
  for(const side of [-1,1]){
    const x=side*3.89
    box(fence,m.graphite,x,.105,-2.58,.839,.205,.88)
    box(fence,m.shell,x,.987,-2.58,.779,1.581,.782,.02)
    for(let i=0;i<13;i++)box(fence,m.graphite,x,.364+i*.047,-2.182,.55,.019,.022)
    box(fence,m.carbon,x,1.407,-2.177,.38,.223,.032)
    for(let k=-1;k<=1;k++)box(fence,k?m.green:m.led,x+k*.079,1.441,-2.157,.029,.025,.014)
    tube(fence,m.cable,[[x,.26,-2.154],[x,.08,-1.871],[x*.97,.01,-1.64],[x*.84,.017,-1.58],[x*.73,.132,-1.74]],.026)
  }
  // Blue guide line is a simulation overlay, not a second vehicle route.
  box(rail,m.caution,0,.02,1.6,11.8,.007,.056)
  box(rail,new T.MeshBasicMaterial({color:0x619fed}),0,.022,2.01,11.8,.007,.025)
  for(let i=-2;i<=2;i++)for(let s of side)
    box(rail,m.screen,i*2.4,.023,2.01+s*.078,.19,.01,.04).rotation.y=-s*.83
  batch(fence);batch(rail)
  rail.name="Cell travel reference"
  // Small baked footprints plus the directional shadow account for grounding
  // without a full-resolution ambient-occlusion pass on the moving camera.
  const shadow=new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 st;void main(){vec2 a=abs(2.*st-1.);gl_FragColor=vec4(.013,.017,.021,.65*(1.-smoothstep(.6,1.,a.x))*(1.-smoothstep(.24,1.,a.y)));}'})
  for(const z of [-2.15,0])mesh(fence,new T.PlaneGeometry(7.3,2.76),shadow,0,.021,z).rotation.x=-Math.PI/2
  return {fence,rail,shadow}
}
export function stationDetails(root,m,source,asset,L){
  const high=group(root),rigid=source.getObjectByName('WeldBed')
  const {shadow}=shopfloor(high,m)
  let bed,wagon
  if(rigid){
    bed=asset(source,'WeldBed');high.add(bed)
    wagon=asset(source,'Shuttle');high.add(wagon)
    mesh(wagon,new T.PlaneGeometry(4.4,1.36),shadow,0,.019,0).rotation.x=-Math.PI/2
    for(const s of side)box(wagon,m.led,-1.828,.369,s*.333,.012,.048,.142)
  }
  const bracket=group(root)
  const arm=robot(bracket,{...m,gun:true,weldBay:true},0,-2.15,false,false,m.weldEnamel||m.amber)
  box(bracket,m.graphite,-.1,-.213,-2.15,1.86,.243,1.27,.028)
  for(let i=0;i<6;i++)box(bracket,m.iron,-.83+i*.274,-.211,-1.504,.161,.105,.043)
  // A continuous dressed cable chain, flanged air service and grating
  // sit behind the carriage, clear of the envelope of the moving forearm.
  const services=group(root)
  for(let y of [.51,.704]){
    shaft(services,m.alloy,0,y,-3.89,.046,10.45,'x')
    for(let j=-5;j<=5;j++)shaft(services,m.iron,j,y,-3.89,.067,.067,'x')
  }
  for(let i=-3;i<=3;i++){
    box(services,m.graphite,i*1.6,.391,-3.941,.092,.782,.143)
    box(services,m.caution,i*1.6,.734,-3.849,.119,.148,.063)
  }
  for(let i=-36;i<=36;i++){
    const x=i*.081
    box(services,m.carbon,x,.292,-2.81,.074,.089,.23)
    box(services,m.iron,x,.343,-2.81,.034,.014,.18)
    if(i%5===0)box(services,m.amber,x,.357,-2.81,.013,.015,.165)
  }
  batch(services)
  const support=group(root)
  for(const s of side){
    box(support,m.graphite,0,.11,-2.15+s*.45,5.95,.21,.21)
    box(support,m.lathe,0,.233,-2.15+s*.45,5.96,.039,.106)
  }
  const shade=group(root)
  const draw=bead(shade,m,L-.26)
  return {bracket,arm,high,shade,draw,wagon,bed,support}
}
