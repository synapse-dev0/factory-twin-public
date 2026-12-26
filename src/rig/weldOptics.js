import {warmPrograms,stagedPrograms} from './programWarmup.js'
// Keep one linear colour target from the overview through the six bays.
// Switching render targets at the end of the flight used to synchronously
// link a second set of hall shaders. Only close-ups pay for contact shading.
// The product overlay and HUD render separately.
import * as T from 'three'

const vertexShader=`
varying vec2 uv0;
void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}`
const depthGLSL=`
varying vec2 uv0;
uniform sampler2D depthBuffer;
uniform vec2 texel;
uniform mat4 projection;
float distanceAt(vec2 uv){
  float z=texture2D(depthBuffer,uv).r;
  return projection[3][2]/(2.*z-1.+projection[2][2]);
}
vec3 point(vec2 p){
  return distanceAt(p)*vec3((2.*p-1.+projection[2].xy)/vec2(projection[0][0],projection[1][1]),-1.);
}`
// Choose a tangent on the same face, including at silhouettes. Kick the
// sampling origin away from the surface by a fraction of a screen pixel.
const occlusion=depthGLSL+`
uniform int samples;
void main(){
  vec2 uv=(floor(uv0/texel)+.5)*texel;
  vec3 p=point(uv);
  vec3 a=point(uv+vec2(texel.x,0.))-p,b=p-point(uv-vec2(texel.x,0.));
  vec3 c=point(uv+vec2(0.,texel.y))-p,d=p-point(uv-vec2(0.,texel.y));
  vec3 n=cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d);
  n/=max(length(n),1.e-10);
  float pixel=-2.*p.z*texel.y/projection[1][1];
  float radius=clamp(.29/pixel,5.,84.);
  float angle=6.2831853*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
  vec2 v=vec2(cos(angle),sin(angle));
  float sum=0.;
  for(int i=0;i<32;i++){
    if(i>=samples)break;
    float t=(float(i)+.6)/float(samples);
    vec2 q=uv+floor(v*(2.+t*t*radius)+.5)*texel;
    vec3 delta=point(q)-p;
    float r2=dot(delta,delta);
    float cosine=(dot(n,delta)-max(.0006,pixel*.33))*inversesqrt(r2+.000003);
    sum+=max(cosine-.035,0.)*max(0.,1.-r2*8.);
    v=mat2(-.737369,.67549,-.67549,-.737369)*v;
  }
  gl_FragColor=vec4(exp(-sum*3.15/float(samples)),-p.z,0.,1.);
}`
const develop=depthGLSL+`
uniform sampler2D colour,contact;
uniform vec2 halfPixel;
uniform float focus;
vec3 finishCell(vec3 rgb){
  float z=distanceAt(uv0);
  float amount=.005,weight=.005;
  // Cross-bilateral resolve keeps the shadow behind the torch, never on
  // the foreground edge, as the arm crosses the line of sight.
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec2 offset=vec2(float(x),float(y));
    vec2 tap=texture2D(contact,uv0+offset*halfPixel).rg;
    float dz=abs(tap.y-z)/(.006+z*.005);
    float w=1./((1.+dz*dz)*(1.+dot(offset,offset)));
    amount+=tap.x*w;weight+=w;
  }
  float strength=1.-smoothstep(16.,24.,focus);
  float ao=mix(1.,amount/weight,strength);
  float peak=max(rgb.g,max(rgb.r,rgb.b));
  rgb*=mix(1.,ao,.94*(1.-smoothstep(1.5,5.,peak)));
  // A small circle of confusion only beyond the cell. Never defocus
  // close tools, the workpiece, joint inspection or the location markers.
  float farBlur=smoothstep(2.3,10.,z-focus)*(1.-smoothstep(10.,22.,focus));
  if(farBlur>.01){
    vec3 accum=rgb*2.;
    vec2 v=vec2(1.,0.);
    for(int i=0;i<10;i++){
      vec2 q=uv0+texel*v*farBlur*(1.3+.25*float(i));
      accum+=texture2D(colour,q).rgb;
      v=mat2(-.737369,.67549,-.67549,-.737369)*v;
    }
    rgb=mix(rgb,accum/12.,farBlur*.87);
  }
  rgb*=mix(vec3(1.),mix(vec3(.90,.95,1.),vec3(1.015,1.,.975),smoothstep(.05,1.1,peak)),strength);
  rgb*=1.-.19*strength*dot(uv0-.5,uv0-.5);
  return rgb;
}
void main(){
  vec3 rgb=texture2D(colour,uv0).rgb;
  if(focus<24.)rgb=finishCell(rgb);
  gl_FragColor=vec4(rgb,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
export {workshopOptics as weldOptics}
export function workshopOptics(renderer){
  if(!renderer.isWebGLRenderer||!renderer.extensions.has('EXT_color_buffer_float'))return null
  const depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
  const samples=Math.min(4,renderer.capabilities?.maxSamples??4)
  const capture=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthTexture,samples})
  const ao=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,format:T.RGFormat,depthBuffer:false,
    minFilter:T.NearestFilter,magFilter:T.NearestFilter})
  const uniforms={
    samples:{value:16},depthBuffer:{value:depthTexture},colour:{value:capture.texture},contact:{value:ao.texture},
    texel:{value:new T.Vector2()},halfPixel:{value:new T.Vector2()},projection:{value:null},focus:{value:0}
  }
  const geo=new T.PlaneGeometry(2,2)
  const pass=fragmentShader=>{
    const quad=new T.Mesh(geo,new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,depthTest:false,depthWrite:false}))
    quad.frustumCulled=false
    return quad
  }
  const shade=pass(occlusion),output=pass(develop),cam=new T.Camera()
  function prime(root,camera,scene){
    // Warm the real vertex layouts in a single pixel before the next
    // normal frame clears it. Never change the orbit or update shadows.
    const prior=renderer.getRenderTarget()
    const rect=renderer.getScissor(new T.Vector4()),test=renderer.getScissorTest()
    const shadows=renderer.shadowMap.needsUpdate
    renderer.shadowMap.needsUpdate=false
    const detached=!root.parent,visible=root.visible
    if(detached)scene.add(root)
    root.visible=true
    try{
      renderer.setRenderTarget(capture)
      renderer.setScissor(0,0,1,1);renderer.setScissorTest(true)
      renderer.render(scene,camera)
    }finally{
      root.visible=visible
      if(detached)scene.remove(root)
      renderer.setScissor(rect)
      renderer.setScissorTest(test)
      renderer.shadowMap.needsUpdate=shadows
      renderer.setRenderTarget(prior)
    }
  }
  let shaded=false
  return {
    preparePlant(camera,scene){
      if(!renderer.extensions.has('KHR_parallel_shader_compile'))return
      const previous=renderer.getRenderTarget()
      try{
        return warmPrograms(renderer,()=>{
          renderer.setRenderTarget(capture)
          // Compile visible materials only. The actual scene supplies the
          // lights once, without reparenting meshes or traversing hidden bays.
          const visible=new T.Group()
          visible.traverse=visit=>scene.traverseVisible(visit)
          return renderer.compileAsync(visible,camera,scene)
        }).catch(error=>console.warn('Plant warm-up',error))
      }catch(error){console.warn('Plant warm-up',error)}
      finally{renderer.setRenderTarget(previous)}
    },
    prepareCell(root,camera,scene){
      if(!renderer.extensions.has('KHR_parallel_shader_compile'))return
      // The cell stays detached until needed. Compile against the actual
      // hall lights and linear target, without drawing it into the overview.
      const previous=renderer.getRenderTarget()
      try{
        renderer.setRenderTarget(capture)
        return stagedPrograms(renderer,()=>renderer.compile(root,camera,scene))
      }catch(error){console.warn('Cell warm-up',error)}
      finally{renderer.setRenderTarget(previous)}
    },
    *primeCell(root,camera,scene){
      // A linked shader still incurs a first draw for each vertex layout.
      // Group similar meshes and submit a few layouts on each approach frame.
      const layouts=new Map()
      root.traverse(o=>{
        const m=o.material
        if(!m||Array.isArray(m))return
        const key=[m.type,m.customProgramCacheKey(),m.side,!!m.map,!!m.bumpMap,
          !!m.roughnessMap,!!o.isInstancedMesh,!!o.instanceColor,!!o.geometry?.attributes.color].join('/')
        if(!layouts.has(key))layouts.set(key,[])
        layouts.get(key).push(o)
      })
      const sets=Array.from(layouts.values())
      const stride=Math.max(1,Math.ceil(sets.length/12))
      for(let i=0;i<sets.length;i+=stride){
        const skipped=[]
        for(let j=0;j<sets.length;j++)if(j<i||j>=i+stride){
          for(const mesh of sets[j]){
            skipped.push([mesh,mesh.layers.mask])
            mesh.layers.disableAll()
          }
        }
        try{prime(root,camera,scene)}
        finally{for(const [mesh,mask] of skipped)mesh.layers.mask=mask}
        yield
      }
    },
    draw(scene,camera,distance,moving,reduced=false){
      const {width:w,height:h}=renderer.domElement
      // Pause to inspect a joint, tool or paint surface at full quality.
      // During playback use fewer taps at the largest canvas sizes.
      uniforms.samples.value=moving?(reduced||distance>14?8:w*h>1800000?12:16):32
      const near=distance<24
      capture.setSize(w,h)
      if(near)ao.setSize(Math.ceil(w/2),Math.ceil(h/2))
      uniforms.texel.value.set(1/w,1/h);uniforms.halfPixel.value.set(1/ao.width,1/ao.height)
      uniforms.projection.value=camera.projectionMatrix;uniforms.focus.value=near?distance:24
      renderer.setRenderTarget(capture);renderer.clear();renderer.render(scene,camera)
      if(near||!shaded){
        renderer.setRenderTarget(ao);renderer.render(shade,cam)
        shaded=true
      }
      renderer.setRenderTarget(null);renderer.render(output,cam)
    },
    dispose(){
      capture.dispose();ao.dispose();geo.dispose();shade.material.dispose();output.material.dispose()
    }
  }
}
