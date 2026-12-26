import * as T from 'three'
import {office} from './sitePlan.js'

// Local metres. Match the cached directional shadow to the cut-away front
// glazing. One atlas serves the room, including the articulated staff.
export const dispatchSun=[-16,16,21]
const density=16,width=26*density,height=13*density
const left=-4,back=-6
const sx=dispatchSun[0]/dispatchSun[1],sz=dispatchSun[2]/dispatchSun[1]

export function dispatchLight(){
  // R: cool skylight and display spill. G: warm task lighting.
  // B: soft footings. A: direct sun at floor level.
  const data=new Uint8Array(width*height*4)
  function pool(channel,x,z,w,d,fade,strength){
    const x0=Math.max(0,Math.floor((x-w/2-fade-left)*density))
    const x1=Math.min(width,Math.ceil((x+w/2+fade-left)*density))
    const z0=Math.max(0,Math.floor((z-d/2-fade-back)*density))
    const z1=Math.min(height,Math.ceil((z+d/2+fade-back)*density))
    const inv=1/(fade*fade)
    for(let j=z0;j<z1;j++){
      const dz=Math.max(0,Math.abs(back+(j+.5)/density-z)-d/2)
      for(let i=x0;i<x1;i++){
        const dx=Math.max(0,Math.abs(left+(i+.5)/density-x)-w/2)
        const k=(j*width+i)*4+channel
        const f=Math.max(0,1-(dx*dx+dz*dz)*inv)
        data[k]=Math.min(255,data[k]+strength*f*f*f)
      }
    }
  }
  const contact=(x,z,w,d,fade=.53,strength=115)=>pool(2,x,z,w,d,fade,strength)
  const task=(x,z,w,d,fade,strength)=>pool(1,x,z,w,d,fade,strength)
  pool(0,9,6.05,25,.1,6.9,148)
  pool(0,9,-4.78,24,.24,3.3,118)
  for(const x of [-3.26,21.31]){
    pool(0,x,0,.1,11,4.8,128)
    contact(x,0,.24,11,.5,130)
  }
  contact(9,-4.95,24.8,.69,.83,175)
  task(9,-4.48,24,.14,1.21,105)
  for(const z of [-2.21,2.16])for(const x of [.49,17.53]){
    task(x,z,5.12,.41,1.87,155)
    pool(0,x,z-.2,5,.22,.96,70)
  }
  task(9,1.17,3.84,.95,2.68,184)
  pool(0,9,1.17,3.8,1.1,1.3,104)
  // An opening stays optically present when the camera hides the facade.
  // Reproject this mask up onto chair backs and people in the shader.
  for(let j=0;j<height;j++){
    const rise=(6.09-back-(j+.5)/density)/sz
    if(rise<0||rise>3.76)continue
    const edge=T.MathUtils.smoothstep(rise,.1,.35)*(1-T.MathUtils.smoothstep(rise,3.25,3.73))
    for(let i=0;i<width;i++){
      const x=left+(i+.5)/density+sx*rise
      if(x< -3.35||x>21.35)continue
      const post=Math.abs(x-2*Math.round(x/2))
      const light=T.MathUtils.smoothstep(post,.018,.13+rise*.044)
      data[(j*width+i)*4+3]=Math.round(255*edge*(.09+.91*light))
    }
  }
  const map=new T.DataTexture(data,width,height)
  map.name='Dispatch daylight and furniture contact'
  map.magFilter=map.minFilter=T.LinearFilter
  map.needsUpdate=true
  return {contact,map}
}

export function lightDispatchRoom(deck,map,carpet){
  const origin=new T.Vector3(office[0],deck.position.y,office[1])
  const materials=new Set()
  deck.traverse(o=>{if(o.material?.isMeshStandardMaterial)materials.add(o.material)})
  for(const material of materials){
    material.customProgramCacheKey=()=>'dispatch-daylight-v1'
    material.onBeforeCompile=shader=>{
      shader.uniforms.roomOrigin={value:origin}
      shader.uniforms.roomLight={value:map}
      shader.vertexShader='uniform vec3 roomOrigin; varying vec3 roomPos;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        vec4 rp=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          rp=instanceMatrix*rp;
        #endif
        roomPos=(modelMatrix*rp).xyz-roomOrigin;
        #include <project_vertex>`)
      shader.fragmentShader='uniform sampler2D roomLight; varying vec3 roomPos;\n'+shader.fragmentShader.replace('#include <lights_fragment_end>',`
        #include <lights_fragment_end>
        vec2 uvRoom=(roomPos.xz+vec2(4.,6.))/vec2(26.,13.);
        vec3 field=texture2D(roomLight,uvRoom).rgb;
        vec2 projected=uvRoom-roomPos.y*vec2(${sx.toFixed(5)},${sz.toFixed(5)})/vec2(26.,13.);
        float sunlit=texture2D(roomLight,projected).a;
        float contact=1.-field.b*(1.-smoothstep(.03,.76,roomPos.y));
        vec3 direct=vec3(.29,.34,.41)+sunlit*vec3(2.5,2.06,1.46);
        vec3 fill=field.r*vec3(.28,.47,.68)+field.g*vec3(.86,.65,.42);
        float edgeWash=smoothstep(4.1,4.75,-roomPos.z)*smoothstep(2.55,3.65,roomPos.y);
        fill+=vec3(1.03,.71,.38)*edgeWash;
        reflectedLight.directDiffuse*=direct*contact;
        reflectedLight.directSpecular*=direct;
        reflectedLight.indirectDiffuse=contact*(.55*reflectedLight.indirectDiffuse+diffuseColor.rgb*fill);
        reflectedLight.indirectSpecular*=.6+.5*field.r;`)
    }
  }
  // The render loop disposes geometry/material maps, but not custom uniforms.
  function release(){
    carpet.removeEventListener('dispose',release)
    map.dispose()
  }
  carpet.addEventListener('dispose',release)
}

// Small deterministic, mipmapped samples of woven broadloom and oak veneer.
// No external textures, canvas uploads or per-frame texture edits.
export function dispatchFinishes(){
  let seed=815
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5
  function texture(name,w,h,paint){
    const bytes=new Uint8Array(w*h*4)
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const k=(y*w+x)*4,v=paint(x,y)
      bytes[k]=bytes[k+1]=bytes[k+2]=v
      bytes[k+3]=255
    }
    const map=new T.DataTexture(bytes,w,h)
    map.name=name;map.wrapS=map.wrapT=T.RepeatWrapping
    map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
    map.anisotropy=8;map.generateMipmaps=true;map.needsUpdate=true
    return map
  }
  const yarn=Float32Array.from({length:16384},random)
  const weave=texture('Dispatch carpet weave',256,256,(x,y)=>{
    const u=x%128,v=y%128,turn=(x<128)!==(y<128)
    const fibre=turn?yarn[(u>>2)*128+v]:yarn[(v>>2)*128+u]
    return 193+random()*26+fibre*26+(turn?1:-1)-(u===0||v===0?10:0)
  })
  weave.repeat.set(24.8,11.8)
  const cut=Float32Array.from({length:192},random)
  const timber=texture('Dispatch oak veneer',512,192,(x,y)=>{
    const u=x*Math.PI/256,t=y*Math.PI/96
    const bend=1.27*Math.sin(2*u+Math.sin(3*t))+.65*Math.cos(u+4*t)
    return 207+cut[y]*16+random()*12+9*Math.sin(29*t+bend)+6*Math.sin(74*t+2*bend)+5*Math.cos(7*t+u)
  })
  function finish(name,color,map,roughness,bumpScale){
    const mat=new T.MeshStandardMaterial({color,map,bumpMap:map,bumpScale,roughness,metalness:.018})
    mat.name=name
    return mat
  }
  return {
    carpet:finish('Slate wool carpet',0x657380,weave,.95,.00034),
    oak:finish('Oiled oak',0xbb8759,timber,.42,.00065),
    ash:finish('Pale console veneer',0xd6c4a5,timber,.49,.00048)
  }
}
