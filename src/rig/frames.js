// Count completed application draws, not animation callbacks. A single
// draw may include the factory, projection backdrop and product passes.
export function createFrameMeter(){
  const recent=new Map()
  let mode=null,started=0,previous=0,longest=0,intervals=0
  function pause(){mode=null}
  function record(kind,time,width,height){
    if(!kind){pause();return}
    if(mode!==kind){
      mode=kind
      started=previous=time
      intervals=longest=0
      return
    }
    longest=Math.max(longest,time-previous)
    previous=time
    const elapsed=time-started
    intervals++
    if(elapsed<1000)return
    recent.set(kind,{fps:1000*intervals/elapsed,width,height,maxGapMs:Math.round(longest)})
    if(elapsed>=5000)pause()
  }
  return {record,pause,snapshot:()=>Object.fromEntries(recent)}
}

// Use only continuous playback, never a hidden tab or a camera cut. Lower
// backing resolution after sustained slow draws and recover more slowly.
export function pixelBudget(){
  let level=0,mode='',start=0,last=0,count=0,fast=0
  function reset(){mode='';fast=0}
  function draw(kind,t){
    if(!kind||kind==='entry'){reset();return false}
    if(kind!==mode||t-last>600||t<last){
      mode=kind;start=last=t;count=fast=0
      return false
    }
    last=t;count++
    if(t-start<2400)return false
    const fps=count*1000/(t-start),before=level
    count=0;start=t
    const shop=kind==='weld'||kind==='prep'||kind==='cut'||kind==='paint'||kind==='mill'||kind==='assembly'
    const low=shop?21:kind==='aerial'?11:16
    const high=shop?27:kind==='aerial'?17:23
    if(fps<low){level=Math.min(2,level+1);fast=0}
    else if(fps>high&&level>0){
      if(++fast>=3){level--;fast=0}
    }else fast=0
    return before!==level
  }
  return {draw,reset,reduced:()=>level>0,ratio:(dpr,w,h)=>Math.min(dpr,1.5,Math.sqrt(6000000/(w*h)))*[1,.85,.72][level]}
}
