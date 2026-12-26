import * as T from 'three'

// Short-range contact shading for the orthographic design camera. Sample in
// opposed pairs so a sloping plane does not shadow itself. Reject large
// depth jumps between separated parts, and leave ghosted modules untouched.
export function productContact(){
  const depth=new T.DepthTexture(1,1,T.UnsignedIntType)
  const buffer=new T.WebGLRenderTarget(1,1,{depthTexture:depth})
  const solid=new T.MeshBasicMaterial({colorWrite:false})
  const occlusion=new T.ShaderMaterial({
    uniforms:{depthMap:{value:depth},pixel:{value:new T.Vector2()},depthScale:{value:1},span:{value:1}},
    depthTest:false,depthWrite:false,transparent:true,toneMapped:false,
    vertexShader:`varying vec2 v;
      void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 v;
      uniform sampler2D depthMap;
      uniform vec2 pixel;
      uniform float depthScale;
      uniform float span;
      float horizon(vec2 offset,float z,float r){
        float dz=(z-texture2D(depthMap,v+offset*pixel).x)*depthScale;
        return dz*inversesqrt(dz*dz+r*r)*(1.-smoothstep(1.25*span,4.*span,abs(dz)));
      }
      void main(){
        float z=texture2D(depthMap,v).x;
        if(z>=.99999)discard;
        float shade=0.;
        vec2 dir=vec2(1.,0.);
        for(int i=0;i<10;i++){
          float r=1.+span*(float(i)+.25)*.1;
          vec2 offset=floor(dir*r+.5);
          float a=horizon(offset,z,r)+horizon(-offset,z,r);
          shade+=clamp(a-.04,0.,1.);
          dir=mat2(.36236,.93204,-.93204,.36236)*dir;
        }
        gl_FragColor=vec4(.011,.021,.04,min(.306,shade*.067));
      }`
  })
  const screen=new T.Mesh(new T.PlaneGeometry(2,2),occlusion)
  screen.frustumCulled=false
  const overlay=new T.Scene(),skip=[]
  overlay.add(screen)
  function draw(render,scene,camera,w,h){
    const scale=Math.min(render.getPixelRatio(),1376/Math.max(w,h))
    const x=Math.max(1,Math.round(w*scale)),y=Math.max(1,Math.round(h*scale))
    buffer.setSize(x,y)
    const u=occlusion.uniforms
    u.pixel.value.set(1/x,1/y)
    u.depthScale.value=(camera.far-camera.near)*camera.zoom*y/(camera.top-camera.bottom)
    u.span.value=Math.max(3,Math.min(14,y*.014))
    const original=scene.overrideMaterial,previous=render.getRenderTarget()
    try{
      scene.traverseVisible(o=>{
        if(o.material&&(!o.isMesh||!o.material.depthWrite||o.material.opacity<.55)){
          skip.push(o);o.visible=false
        }
      })
      scene.overrideMaterial=solid
      render.setRenderTarget(buffer)
      render.clearDepth()
      render.render(scene,camera)
    }finally{
      scene.overrideMaterial=original
      for(const o of skip)o.visible=true
      skip.length=0
      render.setRenderTarget(previous)
    }
    render.render(overlay,camera)
  }
  function dispose(){
    buffer.dispose();solid.dispose();screen.geometry.dispose();occlusion.dispose()
  }
  return {draw,dispose}
}
