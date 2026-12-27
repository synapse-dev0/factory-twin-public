import * as T from 'three'
import {bindContextGuard} from './webglGuard.js'

// The factory camera follows its own logarithmic path. More time is reserved
// on the tower side to let the roof lift away as the floor comes into view.
const ramp=(a,b,v)=>T.MathUtils.smoothstep(v,a,b)
export const duration=4.95
export function atSite(from,section=-1){
  return {from,to:1-from,section,switched:false,covered:false,lift:0}
}
export function flightPose(from,time){
  const t=from?duration-time:time
  const phase=(t-1.98)/1.48
  const veil=1-ramp(.33,1,Math.abs(phase))
  return {
    lift:ramp(0,1.89,t)*(1-ramp(2.12,duration,t)),
    phase,veil,swap:from?t<=2.15:t>=1.81,
    caption:ramp(from?3.37:2.69,from?3.75:3.11,time)*(1-ramp(4.05,4.74,time))
  }
}
export const cloudVertex=`
  varying vec2 plane;
  void main(){
    plane=position.xy;
    gl_Position=vec4(plane,0.,1.);
  }`
// Integrate extinction from front to back through the same volume in each
// direction. The light sample above a point shadows the lower cloud banks.
export const cloudFragment=`
  precision highp sampler3D;
  varying vec2 plane;
  uniform sampler3D weather;
  uniform float phase,aspect;
  float fbm(vec3 p){
    return dot(vec4(texture(weather,p).r,
        texture(weather,p*2.11+.21).r,
        texture(weather,p*4.37+.42).r,
        texture(weather,p*9.13+.84).r),
        vec4(.52,.265,.144,.071));
  }
  float clouds(vec3 p){
    vec3 uv=p*vec3(.032,.031,.022);
    float shape=fbm(uv)+.078*(texture(weather,uv*19.35).r-.5)
                     +.045*(texture(weather,uv*41.21).r-.5);
    return smoothstep(.0,.145,shape-.382-.43*abs(p.z-.48));
  }
  void main(){
    float a=abs(phase);
    if(a>=1.){gl_FragColor=vec4(0.);return;}
    float altitude=1.-smoothstep(.0,.92,a);
    vec2 q=plane*vec2(aspect,1.);
    float bank=.092*phase;
    q=mat2(cos(bank),sin(bank),-sin(bank),cos(bank))*q;
    vec3 eye=vec3(7.79+phase*2.32,3.96+phase*1.61,.46+1.72*altitude);
    vec3 dir=normalize(vec3(q.x*.65,q.y*.6+.49*altitude,-1.));
    float dz=.056;
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    float z=min(1.44,eye.z)-dz*jitter;
    vec3 col=vec3(0.);
    float through=1.;
    vec3 sun=normalize(vec3(-.52,.32,.79));
    for(int i=0;i<29;i++){
      if(z<-.11||through<.012)break;
      vec3 pos=eye+dir*((z-eye.z)/dir.z);
      float coverage=clouds(pos);
      if(coverage>.005){
        float light=clamp(.48+.94*(coverage-clouds(pos+sun*.094)),.05,1.);
        float trans=exp(-coverage*dz*5.55/max(.42,-dir.z));
        vec3 base=mix(vec3(.165,.25,.34),vec3(.43,.52,.64),smoothstep(.12,1.22,pos.z));
        vec3 lit=base+vec3(.72,.645,.545)*light*(.36+.67*smoothstep(.14,1.14,pos.z));
        col+=through*lit*(1.-trans);
        through*=trans;
      }
      z-=dz;
    }
    float floorCover=1.-smoothstep(.335,.72,a);
    vec3 haze=mix(vec3(.214,.319,.419),vec3(.498,.636,.733),smoothstep(-1.,1.,plane.y));
    col+=haze*through*floorCover;
    float opacity=1.-through*(1.-floorCover);
    gl_FragColor=vec4(col/max(.002,opacity),opacity);
  }`
export function cloudNoise(){
  const data=new Uint8Array(64**3)
  let seed=739
  for(let i=0;i<data.length;i++)data[i]=(seed=16807*seed%2147483647)>>>23
  return data
}
function cloudLayer(host){
  const renderer=new T.WebGLRenderer({alpha:true,premultipliedAlpha:false,antialias:false})
  let lost=false
  const unbindContext=bindContextGuard(renderer.domElement,{
    onLost:()=>{lost=true},
    onRestored:()=>{lost=false;last=null}
  })
  renderer.setClearColor(0,0)
  host.appendChild(renderer.domElement)
  const weather=new T.Data3DTexture(cloudNoise(),64,64,64)
  weather.format=T.RedFormat
  weather.minFilter=weather.magFilter=T.LinearFilter
  weather.wrapS=weather.wrapT=weather.wrapR=T.RepeatWrapping
  weather.needsUpdate=true
  const scene=new T.Scene(),cam=new T.Camera()
  const uniforms={weather:{value:weather},phase:{value:-1},aspect:{value:1}}
  const layer=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    vertexShader:cloudVertex,fragmentShader:cloudFragment,uniforms,depthTest:false,depthWrite:false
  }))
  layer.frustumCulled=false;scene.add(layer)
  let last=null,slow=0,limit=475000
  function size(){
    const w=host.clientWidth||1,h=host.clientHeight||1
    const ratio=Math.min(1,Math.sqrt(limit/(w*h)))
    renderer.setSize(Math.ceil(w*ratio),Math.ceil(h*ratio),false)
    uniforms.aspect.value=w/h
  }
  const resize=new ResizeObserver(size);resize.observe(host);size()
  return {render(phase,dt){
    if(lost)return
    if(dt>.052&&++slow===4){limit=236000;size()}
    if(phase===last)return
    uniforms.phase.value=last=phase
    renderer.render(scene,cam)
  },dispose(){
    resize.disconnect();unbindContext();layer.geometry.dispose();weather.dispose();layer.material.dispose()
    renderer.dispose();renderer.forceContextLoss?.();renderer.domElement.remove()
  }}
}
export function runFlight(host,route,arrive,done){
  const transfer=route.pm!=null||route.pilotTransfer
  const volume=host.querySelector('.cloudVolume')
  const caption=host.querySelector('.cloudArrival')
  let clouds,frame,time=0,last=performance.now(),stopped=false
  try{clouds=cloudLayer(volume)}
  catch{volume.style.background='radial-gradient(ellipse at 21% 27%,#dce5e9,#8da2ae 54%,#3b4e63)'}
  host.focus({preventScroll:true})
  function tick(now){
    if(stopped)return
    frame=requestAnimationFrame(tick)
    // A project visit is a frequent round trip. Retain the cloud cover at
    // the swap but avoid stretching a short transition over many slow frames.
    const dt=Math.min(transfer ? .24 : .08,Math.max(0,(now-last)/1000))
    last=now
    if(document.hidden)return
    time+=dt*(transfer ? 1.65 : 1)
    const view=flightPose(route.from,time)
    route.lift=view.lift
    // Pause both sites under opaque clouds. Give the destination 130 ms
    // to draw before the first break in the cloud cover, in either direction.
    route.covered=view.veil===1&&(!view.swap||Math.abs(view.phase)<.24)
    if(view.veil>0||time===dt)clouds?.render(view.phase,dt)
    volume.style.opacity=view.veil
    caption.style.opacity=view.caption
    if(view.swap&&!route.switched){
      route.switched=true
      arrive()
    }
    if(time>=duration){stopped=true;done()}
  }
  frame=requestAnimationFrame(tick)
  return ()=>{stopped=true;cancelAnimationFrame(frame);clouds?.dispose()}
}
