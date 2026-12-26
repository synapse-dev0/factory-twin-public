import {decal} from './workshop'
import * as T from 'three'

// Keep shared workshop materials intact. The cutaway uses world-space lighting
// even when one draw contains equipment from several production halls.
export function lightHalls(root, centers, rig=false){
  const focus={value:new T.Vector4()}, strength={value:0}, history={value:0}
  const tints={value:centers.map(()=>new T.Color())}
  const styles=new Map(),near={value:0},aim={value:new T.Vector3()}

  root.traverse(obj=>{
    const src=obj.material
    if(!src?.isMeshStandardMaterial&&!(src?.isMeshBasicMaterial&&obj.isInstancedMesh))return
    if(!styles.has(src)){
      const mat=src.clone()
      mat.onBeforeCompile=shader=>{
        Object.assign(shader.uniforms,{bayNear:near,bayAim:aim,bayFocus:focus,bayStrength:strength,historyMode:history,bayTints:tints})
        shader.vertexShader='varying vec3 sitePos;\n'+shader.vertexShader.replace('#include <project_vertex>',`
          vec4 localSite = vec4(transformed,1.);
          #ifdef USE_INSTANCING
            localSite = instanceMatrix * localSite;
          #endif
          sitePos = (modelMatrix * localSite).xyz;
          #include <project_vertex>`)
        shader.fragmentShader=`
          varying vec3 sitePos;
          uniform float bayStrength,historyMode,bayNear; uniform vec3 bayAim;
          uniform vec3 bayTints[6];
          uniform vec4 bayFocus;
        `+shader.fragmentShader.replace('#include <opaque_fragment>',`
          // Cut only the obstruction between the eye and the station. Keep
          // the far runway in view to convey the depth of the building.
          vec3 sight=cameraPosition-bayAim;
          float along=clamp(dot(sitePos-bayAim,sight)/max(.01,dot(sight,sight)),0.,1.);
          float radius=length(sitePos-bayAim-sight*along);
          if(sitePos.y>3.8 && along>.035 && radius<bayNear*(1.4+along*6.)) discard;
          vec2 p = sitePos.xz;
          bool south = p.y > 0.;
          int bay = p.x < -42. ? (south ? 1 : 0) : p.x < 26. ? (south ? 2 : 3) : (south ? 5 : 4);
          vec2 center = vec2(p.x < -42. ? -74. : p.x < 26. ? -8. : 65.,32.);
          vec2 local = vec2(p.x, abs(p.y))-center;
          vec2 edge = abs(local)-vec2(center.x>30.?34.:28.,24.);
          float hall = 1.-smoothstep(-.5,1.5,max(edge.x,edge.y));
          float floorMask=1.-smoothstep(.08,1.1,sitePos.y);
          float roof=smoothstep(10.,15.,sitePos.y);
          // A row of luminaires on each runway and long clerestory reflections.
          vec2 lamp=mod(local+vec2(7.,6.),vec2(14.,12.))-vec2(7.,6.);
          float lightPool=exp(-dot(lamp,lamp)*.042);
          float aisle=exp(-pow(abs(p.y)*.255,2.));
          float strip=pow(max(0.,cos(.47*p.x+.22*p.y)),16.);
          ${rig?`
          // Broad, overlapping LED pools. Preserve painted equipment colours
          // and avoid stripes across the floor, even at a grazing angle.
          float topSide=smoothstep(.04,.92,sitePos.y);
          vec3 light=mix(vec3(.69,.74,.79),vec3(1.),topSide);
          light*=.91+hall*(.085+.25*lightPool)+.16*aisle;
          outgoingLight*=mix(light,vec3(.94,.97,1.),roof*.68);
          `:`
          vec3 cool=vec3(.74,.9,1.08);
          vec3 light=vec3(.31,.38,.51)+hall*(.26+lightPool*1.04)*cool;
          light+=vec3(.75,.68,.46)*aisle;
          light+=strip*vec3(.25,.24,.2);
          outgoingLight*=mix(light,vec3(.61,.79,.98),roof*.86);
          outgoingLight+=hall*floorMask*lightPool*vec3(.016,.036,.048);
          outgoingLight+=vec3(.51,.18,.036)*exp(-length(p-vec2(75.,-25.))*.21);
          `}
          float range=length(sitePos-bayAim);
          float close=bayNear*(1.-smoothstep(5.,26.,range));
          // Raking light reveals floor wear, with cooler shadows at distance.
          float wash=exp(-.045*pow(abs(p.x-bayAim.x+.38*(p.y-bayAim.z)),2.));
          outgoingLight *= mix(vec3(1.),vec3(.75,.78,.8)+.32*wash,close);
          outgoingLight += floorMask*close*wash*vec3(.019,.017,.013);
          float lum=dot(outgoingLight,vec3(.2126,.7152,.0722));
          vec3 tone=bayTints[bay];
          vec3 measured=vec3(lum)*vec3(.12,.185,.29)+tone*hall*(.17+.67*lum+.17*floorMask);
          outgoingLight=mix(outgoingLight,measured,historyMode);
          vec2 delta=abs(p-bayFocus.xy)-bayFocus.zw;
          float selected=1.-smoothstep(-.5,.5,max(delta.x,delta.y));
          vec3 gold=${rig?'vec3(.14,.94,.74)':'vec3(1.,.403,.061)'};
          vec3 hot=gold*(.17+lum*1.78+lightPool*.21)+outgoingLight*.43;
          hot=mix(hot,outgoingLight*1.35,historyMode);
          outgoingLight=mix(outgoingLight,mix(outgoingLight*vec3(.19,.23,.29),hot,selected),bayStrength);
          #include <opaque_fragment>`)
      }
      styles.set(src,mat)
    }
    obj.material=styles.get(src)
  })
  let target=0
  return {
    inside(position,value){aim.value.copy(position);near.value=value},
    focus(i){
      target=i<0?0:1
      if(i>=0){
        const [x,z]=centers[i]
        focus.value.set(x>20?65:x,z,x>20?35:29,25)
      }
    },
    measure(values){
      history.value=values?1:0
      values?.forEach((v,i)=>tints.value[i].set(loadColor(v)))
    },
    update(dt){
      strength.value=T.MathUtils.damp(strength.value,target,14,dt)
    }
  }
}
export function loadColor(v){
  return v>=85?'#ffac51':v>=65?'#25dcb6':v>=35?'#409af7':'#6478af'
}

// The district silhouette is closed. A travelling section plane cuts through
// cladding, rooflights, louvres and vents to reveal the six bays beneath it.
export function envelope(parent){
  const pieces=[],matrix=new T.Matrix4()
  function panel(x,y,z,w,h,d,col,pitch=0){
    matrix.makeRotationX(pitch).scale(new T.Vector3(w,h,d)).setPosition(x,y,z)
    pieces.push([matrix.clone(),new T.Color(col)])
  }
  const skin=0x4c5e72,rib=0xa0adbc,trim=0x35445c,glass=0x243545
  for(const s of [-1,1]){
    for(let j=0;j<36;j++){
      const x=j*6-105
      if(Math.abs(x+42)<6||Math.abs(x-26)<6){
        panel(x,12.5,64*s,6,10,.4,skin)
        panel(x,7.6,64.6*s,6,.24,2.1,0xb68955)
      }else{
        panel(x,8.8,64*s,6,17.6,.32,skin)
        for(let k=0;k<4;k++)panel(x-2.24+k*1.5,3.2,64.22*s,.08,6.4,.12,rib)
        panel(x,4.42,64.27*s,5.86,2.06,.2,glass)
      }
      for(let k=0;k<4;k++)panel(x-2.25+1.5*k,12.25,64.25*s,1.4,4.2,.27,(k+j)%7===1?0xdec69e:glass)
      panel(x-3,8.8,64.45*s,.22,17.6,.2,rib)
    }
    for(let j=0;j<16;j++){
      const z=8*j-60
      panel(108*s,Math.abs(z)<8?13.3:8.8,z,.32,Math.abs(z)<8?9:17.6,8,skin)
      panel(108.27*s,13,z,.22,3,7.71,glass)
      panel(108.4*s,8.8,z-4,.22,17.6,.3,rib)
    }
    panel(0,16.04,64.47*s,217,1.16,.28,trim)
    panel(0,17.68,64.47*s,217,.37,.56,rib)
  }
  for(let j=0;j<4;j++){
    const z=-48+j*32
    for(let s of [-1,1]){
      const angle=.098*s
      panel(0,18.56,z+8*s,217,.43,16.21,skin,angle)
      for(let x=-108;x<109;x+=2)panel(x,18.82,z+8*s,.081,.18,16.19,rib,angle)
      for(let x=-99;x<=100;x+=18){
        panel(x,18.93,z+8*s,14.4,.22,4.8,trim,angle)
        for(let k=-3;k<=3;k++)panel(x+k*2,19.085,z+8*s,1.89,.058,4.51,0x425972,angle)
      }
    }
    panel(0,19.63,z,217,.32,1.15,rib)
    for(let x=-90;x<=90;x+=15){
      panel(x,20.04,z,5.2,1.3,2.41,trim)
      panel(x,20.81,z,5.56,.28,2.82,rib)
    }
  }
  // Continuous roof overhang, reveals and protected goods doors.
  for(const sign of [-1,1]){
    for(let x=-102;x<108;x+=12){
      panel(x,9.61,64.54*sign,11.99,.16,1.11,0x43536a)
      panel(x,9.44,64.92*sign,2.42,.105,.2,0xe7f3ff)
      for(let i=0;i<10;i++)panel(x-5.4+i*1.2,8.22,64.205*sign,.036,2.44,.08,0x343d49)
    }
    for(const x of [-42,26]){
      panel(x,7.63,65.8*sign,13.4,.39,3.65,trim)
      panel(x,7.52,67.65*sign,12.32,.15,.09,0xe9d19a)
      for(const k of [-1,1])panel(x+k*5.51,3.8,64.85*sign,.34,7.6,.39,trim)
    }
  }
  // Recessed glazed entrance and steel canopy on the front elevation.
  panel(-8,8.9,65,28,17.8,1.2,0x222e3d)
  for(let k=-6;k<=6;k++){
    const x=-8+k*2.08
    for(let j=0;j<3;j++)panel(x,1.67+j*3.21,65.73,2.02,3.1,.25,0x283545)
    panel(x-1.03,4.91,65.93,.092,9.82,.17,rib)
  }
  panel(-8,5.42,68,29,.51,5.2,trim)
  panel(-8,5.26,70.59,28.8,.15,.09,0xdfe2ce)
  for(let x of [-21,-15,-1,5])panel(x,2.72,70,.22,5.44,.22,rib)
  for(let j=0;j<4;j++)panel(-8,.1+j*.16,69-j*.47,25,.22,6.1-j*.94,0x6c7e8b)
  for(let j=0;j<9;j++)panel(-8,10.1+j*.87,65.75,27.7,.053,.15,0x516071)
  const sign=decal(parent,'MAIN SHOP',-8,13.56,65.92,18.5,4.16,'#edf5ff')
  sign.visible=false
  const cut={value:-110}
  const skinMat=new T.MeshStandardMaterial({metalness:.52,roughness:.43})
  skinMat.onBeforeCompile=s=>{
    s.uniforms.section=cut
    s.vertexShader='varying vec3 shellPos; varying float sx;\n'+s.vertexShader.replace('#include <project_vertex>','shellPos=(instanceMatrix*vec4(position,1.)).xyz; sx=shellPos.x;\n#include <project_vertex>')
    s.fragmentShader='varying vec3 shellPos; varying float sx; uniform float section;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      if(sx>section) discard;
      float u=abs(shellPos.z)>63.5?shellPos.x:shellPos.z;
      float y=shellPos.y;
      float bay=abs(mod(u,12.)-6.);
      float pool=exp(-bay*bay*.123)*exp(-abs(y-9.)*.27);
      float reveal=smoothstep(17.4,18.1,y);
      outgoingLight*=mix(vec3(.29,.395,.54),vec3(.36,.48,.71),reveal);
      outgoingLight+=vec3(.12,.235,.36)*pool*(1.-reveal);
      float glass=step(.012,diffuseColor.r)*step(diffuseColor.r,.038);
      if(y>9.8&&y<14.5&&glass>.5){
        float variance=fract(sin(floor(u/3.)*38.71)*457.93);
        outgoingLight+=mix(vec3(.044,.08,.12),vec3(.44,.34,.17),step(.64,variance));
      }
      if(shellPos.z>65.1 && abs(shellPos.x+8.)<14.4){
        outgoingLight*=.46;
        if(glass>.5 && y<9.7)outgoingLight+=vec3(.14,.21,.26)*(.34+.66*step(5.,y));
        if(y>5.18&&y<5.35)outgoingLight+=vec3(.58,.51,.32);
      }
      if(y>17.8)outgoingLight*=.84+.14*cos(shellPos.x*.21+shellPos.z*.41);
      if(y>9.8&&y<14.5&&diffuseColor.r>.65)outgoingLight+=vec3(.28,.18,.083);

      outgoingLight += vec3(.07,.48,1.)*exp(-abs(sx-section)*2.);
      #include <opaque_fragment>`)
  }
  const shell=new T.InstancedMesh(new T.BoxGeometry(),skinMat,pieces.length)
  pieces.forEach(([m,c],i)=>{shell.setMatrixAt(i,m);shell.setColorAt(i,c)})
  shell.name='Cladding';shell.visible=false;parent.add(shell)
  return value=>{
    shell.visible=value>0;cut.value=-110+220*value
    sign.visible=cut.value>2
    sign.material.opacity=T.MathUtils.smoothstep(cut.value,2,17)
  }
}

// A schematic connection shows process order, not an AGV driving trajectory.
export function handoffs(parent,centers){
  const group=new T.Group()
  group.name='Handoffs'
  parent.add(group);group.visible=false
  const tick={value:0}
  const routes=centers.slice(1).map(([x,z],i)=>{
    const [a,b]=centers[i]
    const curve=new T.QuadraticBezierCurve3(new T.Vector3(a,6,b),new T.Vector3((a+x)/2,35,(b+z)/2),new T.Vector3(x,6,z))
    const emphasis={value:0}
    for(const halo of [false,true]){
      const line=new T.Mesh(new T.TubeGeometry(curve,48,halo?1.19:.29,6,false),
        new T.ShaderMaterial({depthWrite:false,transparent:true,blending:T.AdditiveBlending,
          uniforms:{tick,emphasis,halo:{value:+halo}},
          vertexShader:'varying float t;void main(){t=uv.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
          fragmentShader:`varying float t;uniform float tick,halo,emphasis;
            void main(){
              float f1=fract(t-tick*.44),f2=fract(t-tick*.44+.5);
              float p1=pow(f1,5.5)*smoothstep(1.,.92,f1);
              float p2=pow(f2,5.5)*smoothstep(1.,.92,f2);
              float pulse=max(p1,p2*.72);
              vec3 tint=mix(vec3(.067,.53,.96),vec3(1.,.42,.04),emphasis);
              gl_FragColor=vec4(tint+vec3(.82)*pulse,(.54+pulse)*mix(1.,.14,halo));
            }`}))
      group.add(line)
    }
    return emphasis
  })
  return (time,show,focus)=>{
    tick.value=time;group.visible=show
    routes.forEach((u,j)=>u.value=+(focus===j||focus===j+1))
  }
}
