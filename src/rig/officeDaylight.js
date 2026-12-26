import * as T from 'three'
import {edges,stations} from './engineeringPlan.js'

// One linear irradiance atlas for this floor. Coordinates are in metres, with
// padding beyond the curtain wall. No screen-space passes or per-lamp draws.
const density=10,width=56*density,height=32*density
const sunX=-1.08,sunZ=1.4
export const officeSun=[sunX*23,23,sunZ*23]

export function* bakeOfficeLight(partitions,pendants){
  const data=new Uint8Array(width*height*4)
  // Accumulate a finite line emitter or a contact falloff in its bounding box.
  function stroke([ax,az],[bx,bz],radius,channel,power){
    const x0=Math.max(0,Math.floor((Math.min(ax,bx)-radius+28)*density))
    const x1=Math.min(width,Math.ceil((Math.max(ax,bx)+radius+28)*density))
    const y0=Math.max(0,Math.floor((Math.min(az,bz)-radius+16)*density))
    const y1=Math.min(height,Math.ceil((Math.max(az,bz)+radius+16)*density))
    const dx=bx-ax,dz=bz-az,inv=1/(dx*dx+dz*dz||1)
    for(let j=y0;j<y1;j++)for(let i=x0;i<x1;i++){
      const x=(i+.5)/density-28-ax,z=(j+.5)/density-16-az
      const u=Math.min(1,Math.max(0,(x*dx+z*dz)*inv))
      const r=Math.max(0,1-((x-u*dx)**2+(z-u*dz)**2)/(radius*radius))
      const k=(j*width+i)*4+channel
      data[k]=Math.min(255,data[k]+power*r*r*r)
    }
  }
  // Light enters through the original glazed elevation, including where
  // the cutaway hides its upper section. Project the mullions along the sun.
  const facade=[]
  edges((a,b,length)=>facade.push({a,b,length}))
  for(const {a,b,length} of facade){
    stroke(a,b,6.5,0,163)
    stroke(a,b,.55,2,153)
    const dx=(b[0]-a[0])/length,dz=(b[1]-a[1])/length
    const incidence=sunX*dz-sunZ*dx
    if(incidence>.05){
      const pitch=length/Math.ceil(length/1.6)
      const minX=Math.floor((Math.min(a[0],b[0])+28)*density)
      const maxX=Math.min(width,Math.ceil((Math.max(a[0],b[0])+28-sunX*3.4)*density))
      const minZ=Math.max(0,Math.floor((Math.min(a[1],b[1])+16-sunZ*3.4)*density))
      const maxZ=Math.ceil((Math.max(a[1],b[1])+16)*density)
      for(let j=minZ;j<maxZ;j++){
        const z=(j+.5)/density-16-a[1]
        for(let i=minX;i<maxX;i++){
          const x=(i+.5)/density-28-a[0]
          const rise=(z*dx-x*dz)/incidence
          if(rise<.12||rise>3.4)continue
          const s=(x+rise*sunX)*dx+(z+rise*sunZ)*dz
          if(s<0||s>length)continue
          const mullion=Math.abs(s-pitch*Math.round(s/pitch))
          const light=T.MathUtils.smoothstep(mullion,.025,.13+rise*.026)
          const edge=T.MathUtils.smoothstep(rise,.12,.3)*(1-T.MathUtils.smoothstep(rise,3.03,3.4))
          data[(j*width+i)*4+3]=Math.round(255*edge*(.19+.81*light))
        }
      }
    }
    yield
  }
  for(const [a,b] of partitions)stroke(a,b,.58,2,123)
  for(const [a,b] of pendants)stroke(a,b,3.3,1,177)
  yield
  // Task lights above the demonstrators and warm light at the lift lobby.
  for(const [x,z] of stations)stroke([x-1,z],[x+1,z],3.94,1,221)
  stroke([-2.2,-9.45],[4.8,-9.45],2.9,1,220)
  stroke([-23,1.3],[23,1.3],2.48,1,63)
  const map=new T.DataTexture(data,width,height)
  map.name='Engineering floor · skylight, lamps, contact, sun'
  map.minFilter=map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}

// Keep the existing physical material, shadow lookup and ACES response.
// The direct term is attenuated under the virtual roof. Local fill is
// diffuse only, so neither a dark joint nor a task lamp paints over metal.
export function receiveOfficeLight(material,map){
  material.customProgramCacheKey=()=>'office-daylight-1'
  material.onBeforeCompile=shader=>{
    shader.uniforms.officeLight={value:map}
    shader.vertexShader='varying vec3 officePoint;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      vec4 officeVertex=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        officeVertex=instanceMatrix*officeVertex;
      #endif
      officePoint=(modelMatrix*officeVertex).xyz;
      #include <project_vertex>`)
    shader.fragmentShader='varying vec3 officePoint; uniform sampler2D officeLight;\n'+shader.fragmentShader.replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      vec2 officeUV=officePoint.xz/vec2(56.,32.)+.5;
      vec4 lightField=texture2D(officeLight,officeUV);
      float daylight=lightField.a;
      if(officePoint.y>.05){
        vec2 incident=vec2(${sunX},${sunZ})/vec2(56.,32.);
        daylight=texture2D(officeLight,officeUV-incident*officePoint.y).a;
      }
      float footing=1.-lightField.b*(1.-smoothstep(.0,.82,officePoint.y));
      vec3 direct=vec3(.43,.48,.55)+daylight*vec3(2.45,2.02,1.47);
      vec3 bounce=lightField.r*vec3(.36,.55,.76)+lightField.g*vec3(.79,.58,.35);
      reflectedLight.directDiffuse*=direct*footing;
      reflectedLight.directSpecular*=direct;
      reflectedLight.indirectDiffuse=footing*(reflectedLight.indirectDiffuse*.68+diffuseColor.rgb*bounce);
      reflectedLight.indirectSpecular*=.74+lightField.r*.5;`)
  }
}
