import * as T from 'three'
import {transferCurve} from './transferPaths.js'
import {stations} from './engineeringPlan.js'
import {phaseMs,overviewSteps} from './floorOrientation.js'

// Brief, tapered strokes between real desks. Kept separate from the history
// renderer so a demonstration can never look like a recorded transaction.
const routes=overviewSteps.map(step=>step.paths||[])
export function floorCues(interior){
  const group=new T.Group()
  group.name='Overview handoffs'
  group.visible=false
  interior.add(group)
  const segments=96
  const ribbon=new T.MeshBasicMaterial({color:0x95ffe7,transparent:true,depthWrite:false,
    depthTest:false,toneMapped:false,fog:false,vertexColors:true})
  const orders=ribbon.clone();orders.color.setHex(0xffc474)
  const strokes=routes.map(pairs=>pairs.map(([a,b])=>{
    const curve=transferCurve(a,b)
    const g=new T.TubeGeometry(curve,segments,.048,4,false)
    // Vertex alpha follows a short moving band; no particles, textures or lights.
    const rgba=new Float32Array(g.attributes.position.count*4).fill(1)
    g.setAttribute('color',new T.BufferAttribute(rgba,4))
    const obj=new T.Mesh(g,a===5?orders:ribbon)
    obj.name='Overview '+a+' to '+b
    obj.renderOrder=20
    group.add(obj)
    return obj
  }))
  const marker=new T.MeshBasicMaterial({color:0xa5ffed,transparent:true,depthWrite:false,toneMapped:false})
  function mark(name,desk,x,y,z,w,d){
    const mesh=new T.Mesh(new T.PlaneGeometry(w,d),marker)
    mesh.name=name
    mesh.rotation.x=-Math.PI/2
    mesh.position.set(stations[desk][0]+x,y,stations[desk][1]+z)
    mesh.visible=false
    interior.add(mesh)
    return mesh
  }
  const ruler=mark('CAM plan cursor',2,0,.901,0,.026,.667)
  const checks=[-.73,0,.73].map(x=>mark('Review highlight',4,x,.803,-.087,.59,.414))
  const pose={split:0,fixture:0,weld:null}
  return clock=>{
    const index=clock?.index
    const f=clock?Math.min(1,clock.elapsed/phaseMs):0
    const pass=T.MathUtils.smoothstep(f,.20,.81)
    const expose=Math.sin(Math.PI*pass)**2
    pose.split=index===0?expose:0
    pose.fixture=index===1?Math.round(expose*24)/24:0
    pose.weld=index===2?.04+.92*pass:null
    ruler.visible=index===2&&f<.81
    if(ruler.visible)ruler.position.x=stations[2][0]-.61+pass*.852
    marker.opacity=index===2?.97:.39
    checks.forEach((m,i)=>{m.visible=index===3&&f<.81&&pass*3>=i})
    const t=overviewSteps[index]?.production?T.MathUtils.smoothstep(f,.26,.85):T.MathUtils.smoothstep(f,.62,1)
    group.visible=!!strokes[index]?.length&&t>0&&t<1
    if(group.visible){
      const head=t*1.18
      for(const [k,pair] of strokes.entries())for(const line of pair){
        line.visible=k===index
        if(!line.visible)continue
        const color=line.geometry.attributes.color
        for(let j=0;j<=segments;j++){
          const distance=head-j/segments
          const alpha=T.MathUtils.smoothstep(distance,0,.029)*(1-T.MathUtils.smoothstep(distance,.029,.27))
          for(let i=0;i<5;i++)color.setW(5*j+i,alpha)
        }
        color.needsUpdate=true
      }
    }
    return pose
  }
}

// Reuse the live monitor textures in the same WebGL pass. No second office
// render, canvas readback or extra animation loop is needed at floor scale.
export function workSamples(interior,maps){
  const plane=new T.PlaneGeometry(1,1)
  const screens=maps.map((map,i)=>{
    const screen=new T.Mesh(plane,new T.MeshBasicMaterial({map,transparent:true,
      depthTest:false,depthWrite:false,toneMapped:!!map.isRenderTargetTexture,fog:false}))
    screen.renderOrder=22
    screen.name='Desk preview '+i
    screen.visible=false
    interior.add(screen)
    return screen
  })
  const viewPoint=new T.Vector3(),hits=[]
  function pick(x,y){
    return hits.find(hit=>Math.abs(x-hit.x)<=hit.width/2&&y>=hit.y&&y<=hit.y+hit.height)?.desk
  }
  // A shared layout for the pin, the large screen and its hit test. The
  // actual 3D leader still ends at the front edge of the corresponding desk.
  function layout(state,i,w,h,pinHeight){
    if(!state.overviewClock||!state.ready?.includes(i)||!state.orientation||state.flow||state.travel)return null
    const pair=state.ready.length===2
    const heading=state.heading
    const safeTop=heading?heading.offsetTop+heading.offsetHeight+12:Math.min(108,h*.16)
    const bottom=Math.min(h-(h<550?80:113),h*(h<670?.64:.61))
    const topLimit=bottom-pinHeight-5
    const width=Math.min(768,w*(pair?.424:w<850?.88:.465),Math.max(0,topLimit-safeTop)*16/9)
    const height=width*9/16
    const x=pair?w*(i===2?.245:.755):w*.5
    const t=state.overviewClock.elapsed/phaseMs
    // Readable when paused, even if the user stops during a dissolve.
    const opacity=state.tourPaused||state.reduced?1:
      T.MathUtils.smoothstep(t,.155,.27)*(1-T.MathUtils.smoothstep(t,.80,.90))
    return {x,y:topLimit-height,width,height,bottom,opacity}
  }
  function display(state,cam,w,h,blocked,cutMap=null){
    hits.length=0
    for(const [i,screen] of screens.entries()){
      screen.visible=false
      if(i===2){
        const map=cutMap||maps[2]
        if(screen.material.map!==map){
          screen.material.map=map
          screen.material.toneMapped=!!map.isRenderTargetTexture
          screen.material.needsUpdate=true
        }
      }
      if(!state.overviewClock)continue
      // Only the rig has a full CAD sheet. Do not attribute it to an excavator.
      if(i===0&&state.model!==0)continue
      const rect=blocked.find(b=>b.desk===i)?.preview
      if(!rect?.opacity||rect.width<100)continue
      const {x,y,width,height,opacity}=rect
      screen.position.set(x*2/w-1,1-(2*y+height)/h,0).unproject(cam)
      const depth=-viewPoint.copy(screen.position).applyMatrix4(cam.matrixWorldInverse).z
      const scale=2*depth/(cam.projectionMatrix.elements[5]*h)
      screen.scale.set(width*scale,height*scale,1)
      screen.quaternion.copy(cam.quaternion)
      screen.material.opacity=opacity
      screen.visible=true
      if(opacity>.2)hits.push({desk:i,x,y,width,height})
    }
  }
  return {display,pick,layout}
}
