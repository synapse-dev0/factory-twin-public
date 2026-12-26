import {Spherical,MathUtils} from 'three'
import {easeAt} from './explosion.js'

// A turntable is useful for an intact machine. Once separated, the bays
// have a preferred viewing direction. Rock about that direction instead
// of taking the entire array edge-on. Narrow the arc as the ropes rise.
function sweepWidth(spread){
  return .255-.175*easeAt(spread,.10,.43)+.095*easeAt(spread,.70,1)
}
export function autoOrbit(s){
  return s.autoMotion!==false&&!s.reducedMotion&&!s.inspect&&!s.freeze&&!s.sequence&&
    !s.pausedDir&&!s.unitFocus&&!s.orbitActive&&!(s.drill&&s.scope>0)
}

// Advance by an angular delta, so stopping or resuming always starts
// from the actual camera pose. Never move the pick targets or the parts.
export function productOrbit(controls){
  const angle=new Spherical()
  let phase=0
  function turn(dt,explode,spread=0,wideMachine=false){
    const {object:camera,target}=controls
    const {position}=camera
    angle.setFromVector3(position.sub(target))
    if(!explode){
      angle.theta+=dt*.18
    }else{
      const prev=phase
      phase=(phase+dt*.44)%(Math.PI*2)
      const delta=(wideMachine?.078:sweepWidth(spread))*(Math.sin(phase)-Math.sin(prev))
      angle.theta+=delta
      angle.phi=MathUtils.clamp(angle.phi+.34*delta+.009*(Math.cos(phase)-Math.cos(prev)),.025,1.82)
    }
    position.setFromSpherical(angle).add(target)
    camera.lookAt(target)
  }
  return {turn,reset(){phase=0}}
}

// Idle rotation runs on the renderer clock and never advances a work order.
// Use input timestamps instead of scheduling timers for two different cameras.
export function idleMotion(surface,orbit,product,redraw){
  let resume=0,held=false,dragging=false,lastView,inProduct=false,lastClock
  const orbitRig=productOrbit(product)
  const handlers=[]
  function listen(target,type,fn){
    if(!target?.addEventListener)return
    target.addEventListener(type,fn,{capture:true,passive:true})
    handlers.push(()=>target.removeEventListener(type,fn,true))
  }
  const wait=(delay=inProduct?2600:6700)=>{resume=performance.now()+delay}
  const interrupt=()=>wait()
  const startOrbit=()=>wait(0)
  const down=()=>{held=true;wait()}
  const up=()=>{held=false;dragging=false;wait()}
  listen(surface,'pointerdown',down)
  listen(surface,'pointermove',()=>wait(inProduct&&!held?1450:undefined))
  listen(surface,'wheel',interrupt)
  listen(surface,'keydown',interrupt)
  listen(surface,'focusin',interrupt)
  for(const type of ['pointerup','pointercancel','blur'])listen(globalThis.addEventListener?globalThis:surface,type,up)
  listen(document,'visibilitychange',()=>{held=false;dragging=false;wait(2200);redraw()})
  for(const controls of [orbit,product]){
    const start=()=>{dragging=true;wait()}
    const end=()=>{dragging=false;wait()}
    controls.addEventListener('start',start)
    controls.addEventListener('end',end)
    handlers.push(()=>{controls.removeEventListener('start',start);controls.removeEventListener('end',end)})
  }
  function active(s,now,moving){
    const design=s.page===1
    inProduct=design||s.page===3
    const mode=s.autoMotion??!matchMedia('(prefers-reduced-motion: reduce)').matches
    const orbitOn=s.autoOrbit??mode
    const view=[s.page,s.stage,s.inspect,s.page===0?false:s.flow,s.top,s.chapter,mode,orbitOn].join('/')
    if(view!==lastView){
      lastView=view
      resume=now+(inProduct?380:2200)
      orbitRig.reset()
    }
    if(moving&&!design)resume=Math.max(resume,now+(inProduct?450:1800))
    if(inProduct){
      const clock=(s.explode||0)+(s.spread||0)
      // Keep phase through user pauses. Resetting on each pause would
      // let repeated stop/start cycles walk past the ends of the arc.
      if(clock!==lastClock||s.unitFocus||s.sequence)orbitRig.reset()
      if(lastClock!=null&&(clock!==lastClock||s.unitFocus||s.sequence)){
        resume=Math.max(resume,now+620)
      }
      lastClock=clock
    }else lastClock=null
    if(s.info||s.atlas||s.chapter!=null||s.walk>=0)return {live:false}
    const home=s.page===0&&!s.top
    if(!mode&&!(home&&orbitOn))return {live:false}
    const blocked=held||dragging||s.atlas||s.engineer||s.pop||s.menu||s.sceneMenu||s.rail
    const speed=blocked?0:inProduct?easeAt(now-resume,0,900):Math.min(1,Math.max(0,(now-resume)/1100))
    const rig=inProduct&&autoOrbit(s)&&!(s.page===3&&s.traveler&&s.stage<5&&s.partMode!==2)
    return {live:(home&&(mode||orbitOn))||(rig&&mode&&speed>0),home:home&&orbitOn?speed:0,rig:rig&&mode?speed:0}
  }
  return {active,interrupt,startOrbit,turn:orbitRig.turn,dispose:()=>handlers.forEach(remove=>remove())}
}
