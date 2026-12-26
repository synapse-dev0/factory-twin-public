// Use the existing instances as the coordinate frame. Keep the vertical
// shadow gradient continuous across individual pieces of cladding.
export function exteriorFinish(mat,coating){
  mat.customProgramCacheKey=()=>'estate-'+coating
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 estateP;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      vec4 estateVertex=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        estateVertex=instanceMatrix*estateVertex;
      #endif
      estateP=(modelMatrix*estateVertex).xyz;
      #include <project_vertex>`)
    const frag=coating==='apron'?shader.fragmentShader:shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 dndu=dFdx(normal),dndv=dFdy(normal);
      float varN=clamp(dot(dndu,dndu)+dot(dndv,dndv),0.,1.);
      roughnessFactor=clamp(sqrt(roughnessFactor*roughnessFactor+min(varN*.22,.16)),0.,1.);`)
    shader.fragmentShader='varying vec3 estateP;\n'+frag.replace('#include <opaque_fragment>',`
      vec3 p=estateP;
      float outside=smoothstep(.82,1.32,max(abs(p.x)/134.,abs(p.z)/112.));
      ${coating==='apron'?`
      // Ground and road paint receive scene lighting only. Repeating light
      // pools belong to the building skin and must not run across the yard.
      #ifdef USE_MAP
      outgoingLight*=vec3(1.72,1.81,1.92);
      #else
      outgoingLight*=vec3(.94,.98,1.04);
      #endif
      // Contact of the apron with the plinth. The outer lots stay in haze.
      float setback=length(max(abs(p.xz)-vec2(108.,64.),0.));
      outgoingLight*=.63+.37*smoothstep(.0,3.2,setback);
      `:`
      vec3 worldN=transformDirectionByInverseViewMatrix(normal,viewMatrix);
      float slopeY=max(0.,worldN.y);
      float fwX=max(fwidth(p.x),.0001);
      float fwZ=max(fwidth(p.z),.0001);
      float sky=smoothstep(1.,21.,p.y);
      float rim=exp(-abs(.72*p.x+p.z+10.)*.018);
      float jointOffset=mod(p.x+2.75,5.5)-2.75;
      float stripeW=max(.13,fwX*1.4);
      float stripeLod=1.-smoothstep(1.2,2.4,fwX);
      float stripe=(1.-smoothstep(0.,stripeW,abs(jointOffset)))*stripeLod;
      float pool=pow(max(0.,cos(.49*p.x+.06*p.z)),8.);
      float upper=smoothstep(8.,17.,p.y)*slopeY;
      float seamDist=min(abs(mod(p.z+1.9,23.)-1.9),abs(mod(p.z+8.,26.)-1.));
      float seamLod=1.-smoothstep(2.5,6.,fwZ);
      float seam=(1.-smoothstep(0.,max(.75,fwZ*1.4),seamDist))*seamLod;
      ${coating==='glass'?`
        outgoingLight*=vec3(.85,.99,1.08)*(.84+.78*sky);
        outgoingLight+=vec3(.09,.065,.049)*pool;
      `:`
        outgoingLight*=mix(vec3(.68,.72,.77),vec3(.91,.94,.98),sky);
        // Subtle rain run-off on zinc ridges fades out below Nyquist to avoid moire.
        float rainCoord=p.x*.37+p.z*.017;
        float fwRain=fwidth(rainCoord);
        float rainLod1=1.-smoothstep(.06,.16,fwRain);
        float rainLod2=1.-smoothstep(.03,.085,fwRain);
        float runoff=rainLod1*sin(rainCoord*11.8)+.43*rainLod2*sin(rainCoord*22.3);
        outgoingLight*=1.+.074*runoff*upper;
        float panelLod=1.-smoothstep(.12,.38,max(fwX*.364,fwZ*.17));
        float panel=mix(.5,mod(floor(p.x*.364)*.337+floor(p.z*.17)*.497,1.),panelLod);
        float edgeDist=abs(mod(p.z+5.75,11.5)-5.75);
        float roofEdgeLod=1.-smoothstep(1.8,4.6,fwZ);
        float roofEdge=(1.-smoothstep(max(.06,fwZ*.5),max(.46,fwZ*1.5),edgeDist))*roofEdgeLod;
        outgoingLight*=mix(1.,.88+.12*panel,upper);
        outgoingLight*=1.-.29*upper*seam;
        outgoingLight+=vec3(.065,.081,.097)*roofEdge*upper;
        ${coating==='metal'?`
        float roofPeriod=1.8333;
        float roofSeamLod=1.-smoothstep(.18,.42,fwX/roofPeriod);
        float roofPhase=abs(fract(p.x/roofPeriod)-.5);
        float roofSeam=(1.-smoothstep(.02,.09,roofPhase))*roofSeamLod;
        outgoingLight*=1.+.075*roofSeam*upper;
        float wallMask=(1.-smoothstep(.25,.65,abs(worldN.y)))*smoothstep(2.6,3.4,p.y);
        float wallAxis=abs(worldN.x)>.5?p.z:p.x;
        float wallFw=abs(worldN.x)>.5?fwZ:fwX;
        float wallPeriod=1.65;
        float wallRibLod=1.-smoothstep(.18,.42,wallFw/wallPeriod);
        float wallPhase=abs(fract(wallAxis/wallPeriod)-.5);
        float wallRib=(1.-smoothstep(.03,.11,wallPhase))*wallRibLod;
        outgoingLight*=1.+.065*wallRib*wallMask*(1.-outside);
        `:``}
        outgoingLight*=.86+.14*smoothstep(.15,2.3,p.y);
        outgoingLight+=vec3(.072,.066,.055)*upper*pow(rim,2.)*(.8+.25*stripe);
        outgoingLight+=vec3(.027,.026,.023)*pool*(1.-smoothstep(2.,10.,p.y));
      `}
      `}
      // Keep the plant at its existing exposure, easing the falloff at the perimeter.
      outgoingLight*=1.-.53*outside;
      #include <opaque_fragment>`)
  }
  return mat
}

// High-bay bridge cranes, hoists and extraction headers only fill the exposed
// spans. They leave the transfer aisle and the entry flight path unobstructed.
export function roofServices(parent,structures){
  const k=structures(parent,'Production bay services'),iron=0x55595d,steel=0xb5b7b6,ochre=0xe79416
  for(const z of [-34.8,-10.3,15.6]){
    for(const y of [10.14,10.91])k.box(iron,-21.5,y,z,94.1,.13,.72)
    k.box(0x393e42,-21.5,10.53,z,94,.74,.23)
    k.box(steel,-21.5,11.03,z,94,.114,.162)
    for(let x=-67;x<=25;x+=11.4){
      k.box(iron,x,5.35,z,.44,10.7,.49)
      k.slab(0x383e43,x,.58,z,.85,1.16,.98)
      k.box(0xe0a653,x,1.62,z,.47,.74,.53)
      k.beam(steel,[x,8.01,z],[x+2.21,10.23,z],.14,.14)
      k.glow(0xe1f2ff,x,9.42,z+.24,.67,.09,.11)
    }
  }
  for(const [x,z,depth,spot] of [[-58,-22.55,24.5,3],[-33,-22.55,24.5,-5],[19,-22.55,24.5,4],[-48,2.65,25.9,1],[4,2.65,25.9,-5]]){
    for(const s of [-1,1]){
      k.box(ochre,x+s*.92,11.76,z,.73,1.09,depth+.62)
      k.box(0xe4af5b,x+s*.92,12.35,z,.82,.12,depth+.79)
      k.box(0x3a3b3c,x,11.4,z+s*depth/2,3.89,.41,1.12)
      for(let j=0;j<12;j++)k.box(0x714e2a,x+s*1.304,11.8,z+(j-5.5)*1.9,.076,.83,.08)
      k.pipe(0x26292c,x+s*.37,9.09,z+spot,.048,5.72)
    }
    k.box(iron,x,12.73,z+spot,2.88,.79,2.77)
    k.pipe(steel,x,13.21,z+spot,.44,2.28,'z')
    k.box(0xd29539,x,6.25,z+spot,1.01,.8,.69)
  }
  for(let x=-62;x<=19;x+=9){
    for(const z of [-28.8,-14.6,8.3]){
      k.box(iron,x,7.17,z,4.37,.26,.44)
      k.glow(0xf5faff,x,7.067,z,4.21,.122,.46)
      for(const a of [-1.89,1.89])k.pipe(steel,x+a,8.7,z,.031,3.06)
    }
  }
  const bridges=[]
  // Travelling bridges above the plate and final assembly bays.
  for(const [left,right,z,half,y] of [[-96,-47,29.5,10,10.2],[53,97,41,20,18.7]]){
    for(const s of [-1,1]){
      k.box(iron,(left+right)/2,y,z+s*half,right-left,.82,.45)
      k.box(steel,(left+right)/2,y+.43,z+s*half,right-left,.12,.21)
      for(let x=left+1;x<right;x+=10){
        k.box(iron,x,y*.5,z+s*half,.57,y,.58)
        k.box(ochre,x,1,z+s*half,.61,2,.62)
      }
    }
    for(const x of [left+9,right-11]){
      const bridge=structures(k.root,'Travelling gantry '+bridges.length)
      for(const a of [-1,1]){
        bridge.box(ochre,x+a,y+1.27,z,.81,1.3,2*half+.71)
        bridge.box(steel,x+a,y+1.97,z,.96,.11,2*half+.84)
        bridge.pipe(0x24292c,x+a*.4,y-2.18,z,.086,6.5)
      }
      bridge.box(iron,x,y+2.22,z,3.44,.79,2.63)
      bridge.box(ochre,x,y-5.4,z,1.5,1.29,.8)
      bridge.glow(0xffd27c,x,y+2.69,z,.51,.21,.44)
      const object=bridge.finish()
      object.traverse(o=>{if(o.isMesh)o.castShadow=false})
      bridges.push(object)
    }
  }
  // A few staged profiles waiting along the north-south aisle.
  for(const x of [-60,-49,-38,14]){
    for(let i=0;i<4;i++){
      k.box(0x30353a,x,1.19+i*.64,-26,7.15,.52,1.55)
      k.box(iron,x,1.51+i*.64,-26,7.14,.045,1.55)
    }
    for(const a of [-2.2,2.2])k.box(ochre,x+a,2.08,-26,.1,2.71,1.58)
  }
  const frame=k.finish()
  return (visible,t)=>{
    frame.visible=visible
    if(!visible)return
    bridges.forEach((bridge,i)=>{
      // Separate travel envelopes on each runway, with slow reversals.
      bridge.position.x=(i%2?-1:1)*(1.7+7.3*Math.sin(.28*t+1.69*i))
    })
  }
}

// Reflect the high-bay LED array into the sealed floor in world coordinates.
// Broadening the footprints with roughness and pixel size avoids sparkling
// in long shots. No mirrored scene or additional render target is needed.
export function workshopFloor(mat){
  mat.customProgramCacheKey=()=> 'sealed-concrete-2'
  mat.metalness=.045
  mat.bumpScale=.0045
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 shopP;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      vec4 shopVertex=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        shopVertex=instanceMatrix*shopVertex;
      #endif
      shopP=(modelMatrix*shopVertex).xyz;
      #include <project_vertex>`)
    shader.fragmentShader='varying vec3 shopP;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 shop=shopP.xz;
      vec3 toEye=cameraPosition-shopP;
      float fade=1.-smoothstep(16.,76.,length(toEye));
      float wallDistance=min(108.-abs(shop.x),64.-abs(shop.y));
      outgoingLight*=mix(vec3(.62,.67,.72),vec3(1.,1.01,1.03),smoothstep(.2,5.,wallDistance));
      // Central traffic lane has its own painted geometry.
      vec2 ceiling=shop-15.04*toEye.xz/max(.8,toEye.y);
      vec2 cell=abs(mod(ceiling-vec2(-99.,-56.)+vec2(6.,8.),vec2(12.,16.))-vec2(6.,8.));
      float blur=.44+roughnessFactor*4.+min(4.,length(fwidth(ceiling)));
      vec2 edge=max(cell-vec2(2.09,.19),vec2(0.))/blur;
      float fitting=exp(-1.45*dot(edge,edge));
      float fresnel=1.-clamp(normalize(toEye).y,0.,1.);
      float roof=1.-smoothstep(.92,1.,max(abs(ceiling.x)/108.,abs(ceiling.y)/64.));
      outgoingLight+=vec3(.92,.96,1.)*fade*roof*fitting*(.026+.105*fresnel*fresnel)*(1.-roughnessFactor);
      #include <opaque_fragment>`)
  }
}
