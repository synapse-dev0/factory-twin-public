import {buildFloor} from './researchFloor'

// Let the plant paint first. During take-off use a short slice per frame even
// when the browser has no idle time to offer before the cloud crossing.
function schedule(callback,perFrame){
  if(!perFrame&&typeof requestIdleCallback==='function'){
    const id=requestIdleCallback(callback,{timeout:65})
    return ()=>cancelIdleCallback(id)
  }
  const id=requestAnimationFrame(()=>callback(null))
  return ()=>cancelAnimationFrame(id)
}

export function createFloorCache(world,read,enqueue=schedule){
  let build,view,cancel,uploads,closed=false,visited=false,compiled=false
  function step(params,plan){
    if(!build){
      if(world.prepareModel&&!world.prepareModel())return
      build=buildFloor(world.designSnapshot(params,plan))
      return
    }
    const next=build.next()
    if(next.done){view=next.value;build=null}
  }
  function prepare(deadline){
    cancel=null
    if(closed||visited)return
    const s=read()
    // A snapshot restores the assembled model. Never change an active
    // exploded projection or a shop-floor inspection from the background.
    // Do not compete with first paint, camera moves or an active workstation.
    // A requested crossing takes priority over speculative background work.
    const waiting=!s.region&&(s.page!==0||s.office||s.info||s.atlas||s.over>=0||world.readyForBackground?.()===false)
    if(document.hidden||waiting||(!build&&!view&&s.page!==0&&s.page!==2)){
      const timer=setTimeout(prepare,180)
      cancel=()=>clearTimeout(timer)
      return
    }
    // A short plant upload should cost a single frame, not the full
    // 180 ms backoff reserved for navigation and hidden documents.
    if(!s.region&&world.uploading?.()){
      cancel=enqueue(prepare,true)
      return
    }
    if(view){
      if(compiled){
        uploads??=view.prime()
        // Idle callbacks may run back to back. Only submit one GL batch
        // per animation frame, even when the plant has time left over.
        if(!uploads.next().done)cancel=enqueue(prepare,true)
        else uploads=null
      }else view.compile().then(()=>{
        // A skip can already have attached the canvas at its real size.
        if(closed||visited)return
        compiled=true
        cancel=enqueue(prepare,true)
      }).catch(error=>console.warn('R&D shader warm-up',error))
      return
    }
    const begin=performance.now()
    do{
      step(s.p,s.sim.plan)
    }while(!view&&performance.now()-begin<(s.region?9:3.5)&&(!deadline||deadline.timeRemaining()>2))
    cancel=enqueue(prepare,!!s.region)
  }
  cancel=enqueue(prepare,false)
  return {
    attach(host,state,pins,select,pause,params,plan){
      visited=true;cancel?.();cancel=null;uploads?.return();uploads=null
      // Instant navigation (skip / reduced motion) can overtake prefetch.
      while(!view)step(params,plan)
      view.mount(host,state,pins,select,pause,params,plan)
      return view
    },
    dispose(){
      if(closed)return
      closed=true
      cancel?.();uploads?.return();build?.return();view?.dispose()
      cancel=build=view=null
    }
  }
}
