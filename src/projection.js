import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {productView,components} from './product'
import {vec} from './workshop'

// A second camera in the working viewport. It never replaces or pauses the cell.
export function makeProjection(renderer,el,m,onPart,redraw){
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-8,8,8,-8,.05,130)
  const root=new T.Group();scene.add(root)
  const model=productView(root,m)
  const light=new T.DirectionalLight(0xd7e9ff,1.9);light.position.set(-7,13,8)
  scene.add(light,new T.HemisphereLight(0xecf8ff,0x677583,1.29))
  const ctl=new OrbitControls(cam,el)
  ctl.enablePan=false;ctl.minZoom=.68;ctl.maxZoom=2.4
  ctl.minPolarAngle=.15;ctl.maxPolarAngle=1.69
  const ray=new T.Raycaster()
  let down,index,view,part,auto,system,vertical,X,Y,W,H,x0,y0,width,height
  function reset(){
    cam.position.set(7.5,8,33);ctl.target.set(0,0,0);cam.zoom=1
    cam.updateProjectionMatrix();ctl.update();redraw()
  }
  ctl.addEventListener('change',redraw)
  function press(e){down=[e.clientX,e.clientY]}
  function pick(e){
    if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5||e.button!==0)return
    const rect=el.parentElement.getBoundingClientRect()
    ray.setFromCamera(new T.Vector2((e.clientX-rect.left-X)/W*2-1,1-(e.clientY-rect.top-Y)/H*2),cam)
    if(view==='trace'){
      const hit=ray.intersectObjects(model.picks,false)[0]
      if(hit){onPart(hit.object.userData.part,false,true);return}
    }
    const hit=ray.intersectObjects(model.units,true).find(h=>h.object.isMesh)
    if(!hit)return
    let node=hit.object
    while(node&&!model.units.includes(node))node=node.parent
    if(node)onPart(model.units.indexOf(node),true)
  }
  el.addEventListener('pointerdown',press);el.addEventListener('pointerup',pick)
  const wash=new T.Scene(),fade=new T.ShaderMaterial({
    uniforms:{vertical:{value:0}},transparent:true,depthWrite:false,depthTest:false,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 v;uniform float vertical;void main(){
      float coord=mix(v.x,1.-v.y,vertical);
      float a=smoothstep(.0,.34,coord);
      vec3 tint=vec3(.055,.088,.125)+vec3(.046,.076,.105)*max(0.,1.-1.6*length(v-vec2(.64,.5)));
      gl_FragColor=vec4(tint,a*.964);
    }`})
  const plane=new T.Mesh(new T.PlaneGeometry(2,2),fade);plane.frustumCulled=false;wash.add(plane)
  const pointer=el.nextElementSibling
  const source=vec(0,0,0),dest=vec(0,0,0)
  let inset=0
  function layout(w,h,above=0,fullHeight=h){
    width=w;height=fullHeight;inset=above;vertical=w/h<1.04
    W=Math.round(vertical?w*.61:w*.325);H=Math.round(vertical?h*.33:h*.77)
    X=Math.round(vertical?w*.195:w*.656);Y=inset+Math.round(vertical?h*.58:h*.105)
    x0=vertical?0:Math.round(w*.521);y0=vertical?inset+Math.round(h*.47):0
    fade.uniforms.vertical.value=+vertical
    Object.assign(el.style,{left:X+'px',top:Y+'px',width:W+'px',height:H+'px'})
    const span=Math.max(14.7,(view==='explode'?12.7:view==='trace'?11.8:7.8)*W/H)
    cam.left=-span/2;cam.right=span/2;cam.top=span*H/W/2;cam.bottom=-cam.top;cam.updateProjectionMatrix()
  }
  function bind(i,mode,k,sys,sync){
    if(i!==index)reset()
    index=i;system=sys;view=mode;part=k;auto=sync
    model.bind(i,mode,k,sys)
  }
  function draw(station,camera,u,seconds,separation,reveal=1){
    const offset=model.follow(u,seconds,auto,separation)
    cam.position.y+=offset-ctl.target.y;ctl.target.y=offset;ctl.update()
    const dx=vertical?0:Math.round((1-reveal)*width*.49)
    const dy=vertical?Math.round((1-reveal)*height*.54):0
    renderer.autoClear=false
    renderer.setViewport(x0+dx,-dy,width-x0,height-y0);renderer.render(wash,cam)
    renderer.clearDepth()
    renderer.setViewport(X+dx,height-Y-H-dy,W,H);renderer.render(scene,cam)
    renderer.setViewport(0,0,width,height);renderer.autoClear=true
    if(reveal<1){pointer.style.opacity=0;return}
    let obj=station.picks?.[index===0?part+3:index===2?5:0]||station.focus
    if(index===0&&!obj.parent.visible)obj=station.picks[part]
    const matched=index===0?system===part+2:index===1?system===components[station.picks[0].userData.part].system:index<4?system===3:index===4?system===2:true
    if(!obj||!obj.parent.visible||!matched){pointer.style.opacity=0;return}
    obj.getWorldPosition(source)
    if(index===3||index===4)source.y+=1.64
    if(index===5){
      const anchor=[[4,1.8,1],[-2,1.9,1],[-3.6,1.6,1],[1.5,2.4,.8],[-3.1,3.2,1],[1,4,1]][system]
      const seat=components.find(c=>c.system===system)?.seat
      source.set(...(seat||anchor)).applyMatrix4(station.units[system].matrixWorld)
    }
    source.project(camera);dest.copy(model.target).project(cam)
    const sx=(source.x+1)*width/2,sy=(1-source.y)*height/2,ex=X+(dest.x+1)*W/2,ey=Y+(1-dest.y)*H/2
    pointer.style.opacity=sx>0&&sy>0&&sx<width&&sy<height&&source.z<1&&ex>X&&ex<X+W&&ey>Y&&ey<Y+H?1:0
    pointer.children[0].setAttribute('d',vertical?'M'+sx+' '+sy+' V'+(sy+ey)/2+' L'+ex+' '+ey:'M'+sx+' '+sy+' H'+(sx+ex)/2+' L'+ex+' '+ey)
    for(const [node,x,y] of [[pointer.children[1],sx,sy],[pointer.children[2],ex,ey],[pointer.children[3],sx,sy]]){
      node.setAttribute('cx',x);node.setAttribute('cy',y)
    }
  }
  return {bind,draw,layout,reset,scene,setPlan:model.setPlan,dispose(){
    ctl.dispose();el.removeEventListener('pointerdown',press);el.removeEventListener('pointerup',pick)
    plane.geometry.dispose();fade.dispose()
    scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();if(o.isInstancedMesh)o.dispose()})
  }}
}
