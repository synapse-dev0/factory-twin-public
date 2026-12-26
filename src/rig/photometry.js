import * as T from 'three'

// The scratches are in local metres, including instance scale. UV wrapping
// on cylinders, bevels and mirrored pieces must not flip the direction.
export function industrialFinish(m,tooling=false){
  // Non-metallic lacquer over steel reflects white fittings. Leave bare
  // bearings and extrusions metallic so they pick up the shop environment.
  for(const [key,color,metalness,roughness] of [
    ['paint',tooling?0x37656a:0xd2d7d8,.16,.48],['shell',0xc9d0d1,.19,.42],
    ['caution',0xf3ae1c,.16,.48],['amber',0xe79921,.24,.43],
    ['base',0x53616e,.46,.56],['graphite',0x333c46,.47,.44],
    ['iron',0x626a74,.78,.58],['alloy',0xbfc6cc,.86,.41],['lathe',0xe1e6e8,.94,.23]
  ]){
    m[key].color.setHex(color);m[key].metalness=metalness;m[key].roughness=roughness
  }
  for(const key of ['shell','base','paint','amber','orange','iron','alloy','graphite','caution','lathe']){
    const mat=m[key]
    const bare=['iron','alloy','lathe'].includes(key)
    mat.roughnessMap=m.rough
    // Only the grain strength differs. Keep the value per material while
    // sharing the linked program across painted and bare components.
    mat.customProgramCacheKey=()=>'industrial-surface-27'
    mat.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 stockLocal;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        mat3 stockScale=mat3(modelMatrix);
        #ifdef USE_INSTANCING
          stockScale=stockScale*mat3(instanceMatrix);
        #endif
        stockLocal=transformed*vec3(length(stockScale[0]),length(stockScale[1]),length(stockScale[2]));
        #include <project_vertex>`)
      shader.uniforms.grainScale={value:bare?.36:.085}
      shader.fragmentShader='uniform float grainScale; varying vec3 stockLocal;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        #ifdef USE_ROUGHNESSMAP
        float polishLod=1.-smoothstep(8.,27.,length(vViewPosition));
        if(polishLod>0.){
          vec2 stockPlane=vec2(stockLocal.x+.29*stockLocal.z,stockLocal.y+.81*stockLocal.z);
          float patina=texture2D(roughnessMap,stockPlane*vec2(.73,1.27)).g;
          float grainR=texture2D(roughnessMap,stockPlane*vec2(1.9,19.3)).g;
          float nick=smoothstep(.74,.96,grainR)*smoothstep(.55,.82,patina);
          float albedo=1.+(grainR-.52)*grainScale+(patina-.55)*.13;
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*albedo+vec3(.08,.085,.09)*nick,polishLod);
          roughnessFactor=clamp(roughnessFactor+polishLod*(.087+.12*(grainR-.45)-.145*nick),.156,.81);
        }
        #endif
      `)
    }
  }
}

// A diffuse blue high-bay source behind the inspected fixture separates its
// edge from the dark enclosure. Reuse one light for all six stages, with
// independent falloff for the large final-assembly stand.
export function localLighting(parent){
  const edge=new T.PointLight(0xe3f2ff,0,11,2)
  edge.name='High bay bounce'
  const delta=new T.Vector3()
  parent.add(edge)
  return (weight,point,eye,i)=>{
    const large=i===5
    edge.intensity=weight*(large?129:27)
    if(!weight)return
    delta.subVectors(eye,point);delta.y=0;delta.normalize()
    edge.distance=large?23:11
    edge.position.copy(point).addScaledVector(delta,large?-5.1:-2.29)
    edge.position.y+=large?5.16:2.04
    edge.position.x+=1.47*delta.z
    edge.position.z-=1.47*delta.x
  }
}
