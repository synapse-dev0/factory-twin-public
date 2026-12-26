import {MathUtils,Vector3} from 'three'
const {lerp,smoothstep}=MathUtils
const mix=(a,b,t)=>a.clone().lerp(b,t)
const axis=new Vector3(0,1,0)

// Interpolate projected size in log space. The focus reaches the machine
// before the eye descends through the crane runway. Reverse trips use the
// very same curve, keeping the physical datum fixed on screen.
export function pathPose(a,b,u,kind){
  if(kind==='out')return pathPose(b,a,1-u,'in')
  if(kind==='across'){
    const midpoint={...a,look:mix(a.look,b.look,.5),direction:new Vector3(.15,1,.42).normalize(),
      span:Math.max(a.look.distanceTo(b.look)*1.04,56),fov:43,x:0,y:0,cover:0}
    return u<.5?pathPose(a,midpoint,u*2,'out'):pathPose(midpoint,b,u*2-1,'in')
  }
  if(kind==='office'){
    // Finish yaw while still high above the yard. The last part is a
    // straight dolly with a fixed screen centre, even after an idle orbit.
    if(u<=0)return a
    if(u>=1)return b
    const turn=smoothstep(u,0,.64),pan=smoothstep(u,0,.74)
    const travel=smoothstep(u,.07,1)
    return {look:mix(a.look,b.look,pan),direction:mix(a.direction,b.direction,turn).normalize(),
      span:Math.exp(lerp(Math.log(a.span),Math.log(b.span),travel)),fov:lerp(a.fov,b.fov,pan),
      x:lerp(a.x,b.x,pan),y:lerp(a.y,b.y,pan),cover:lerp(a.cover,b.cover,turn)}
  }
  const t=smoothstep(u,0,1)
  const approach=kind==='in'
  const pan=approach?smoothstep(u,0,.67):t
  const look=mix(a.look,b.look,pan)
  const travel=approach?smoothstep(u,.055,1):t
  const span=Math.exp(lerp(Math.log(a.span),Math.log(b.span),travel))
  const dir=mix(a.direction,b.direction,t)
  // Steepen while passing through the trusses, then settle at working height.
  if(approach)dir.lerp(axis,.56*Math.pow(Math.sin(Math.PI*t),2))
  const framing=approach?smoothstep(u,.54,.98):t
  return {look,direction:dir.normalize(),span,fov:lerp(a.fov,b.fov,t),
    x:lerp(a.x,b.x,framing),y:lerp(a.y,b.y,framing),
    cover:lerp(a.cover,b.cover,approach?smoothstep(u,.035,.43):t)}
}
export function distanceOf(p){return p.span*.5/Math.tan(p.fov*Math.PI/360)}

// Tool-follow is a pure function of the manufacturing clock so reverse
// scrubbing returns to the same shot, including moving stock on the AGV.
export function operationPose(p,index,u,station){
  const start=[.17,.04,.02,.105,.04,.09][index]
  const end=[.85,.82,.79,.78,.62,.69][index]
  const weight=smoothstep(u,start,start+.17)*(1-smoothstep(u,end,end+.14))
  const target=new Vector3(...[[0,1.23,0],[0,1.27,.88],[0,.97,1.21],[.58,1.37,.24],[-1.51,1.98,0],[1.4,3,0]][index])
  if(index===2){target.x=station.carrier.position.x;target.z=station.carrier.position.z}
  if(index===1&&station.tool)target.copy(station.pivot||target).lerp(station.tool,.61)
  target.add(station.obj.position)
  const direction=new Vector3(...[[.24,1,.43],[.36,.66,1],[.31,.29,1],[.61,.39,1],[-.7,.47,1],[.28,.35,1]][index]).normalize()
  return {...p,look:mix(p.look,target,weight),direction:mix(p.direction,direction,weight).normalize(),
    span:p.span*lerp(1,[.89,.49,.48,.49,.69,.72][index],weight)}
}
