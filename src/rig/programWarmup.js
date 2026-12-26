// Three links programs in parallel but discovers uniforms on first use.
// Keep the usual shader diagnostics. Only touch programs from this submission
// and let the normal renderer handle any driver without these optional hooks.
function reflectProgram(p){
  if(p.program&&p.isReady?.())p.getUniforms?.()
}

function capture(renderer,submit){
  const before=new Set(renderer.info?.programs??[])
  const pending=submit()
  const added=(renderer.info?.programs??[]).filter(p=>!before.has(p))
  return {pending,added}
}

export function warmPrograms(renderer,submit){
  const {pending,added}=capture(renderer,submit)
  return Promise.resolve(pending).then(()=>added.forEach(reflectProgram))
}

// The approach already has a frame loop. Let it own polling and cancellation
// instead of waking up a timer for every group of new materials mid-flight.
export function stagedPrograms(renderer,submit){
  const {added}=capture(renderer,submit)
  // Reflecting even the first ready program can wait for other programs
  // still in the same GL queue. Check the whole submission first.
  let index=0,checked=0
  return deadline=>{
    while(checked<added.length){
      const p=added[checked]
      if(p.program&&p.isReady&&!p.isReady())return false
      checked++
    }
    while(index<added.length){
      const p=added[index++]
      if(p.program&&p.isReady)p.getUniforms?.()
      if(performance.now()>=deadline)break
    }
    return index===added.length
  }
}

// The first draw of a new layout may build a driver pipeline even after
// linking. Limit each offscreen pass to one layout and a bounded mesh count.
// A pass never yields with an altered scene, even if navigation cancels it.
export function* drawBatches(root,draw,limit=72){
  const entries=[],groups=new Map()
  root.traverseVisible(o=>{
    if(!(o.isMesh||o.isLine||o.isPoints||o.isSprite))return
    const m=o.material
    const key=!limit?'all':Array.isArray(m)?m:[o.type,m.type,m.customProgramCacheKey(),m.side,
      m.transparent,!!m.map,!!m.bumpMap,!!m.roughnessMap,!!m.normalMap,m.vertexColors,
      !!o.isInstancedMesh,!!o.instanceColor,m.clippingPlanes?.length].join('/')
    const entry={object:o,mask:o.layers.mask}
    entries.push(entry)
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(entry)
  })
  if(!limit)limit=Math.max(1,Math.ceil(entries.length/16))
  for(const group of groups.values()){
    for(let i=0;i<group.length;i+=limit){
      try{
        for(const {object} of entries)object.layers.disableAll()
        for(let j=i;j<Math.min(i+limit,group.length);j++){
          const {object,mask}=group[j]
          object.layers.mask=mask
        }
        draw(group[i].object)
      }finally{
        for(const {object,mask} of entries)object.layers.mask=mask
      }
      yield
    }
  }
}

// Two renderers share a GPU. Only poll previous offscreen draws, never
// wait synchronously or gate the plant's own frames. Switching scenes can
// cancel this iterator even while the driver still owns the submitted work.
export function* paceUploads(renderer,steps){
  const gl=renderer.getContext?.()
  if(!gl?.fenceSync||!gl.clientWaitSync||!gl.deleteSync)return yield* steps
  let frame=renderer.info.render.frame
  for(const step of steps){
    const submitted=frame!==renderer.info.render.frame
    frame=renderer.info.render.frame
    const sync=submitted&&gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
    if(!sync){yield step;continue}
    try{
      gl.flush()
      yield step
      while(gl.clientWaitSync(sync,0,0)===gl.TIMEOUT_EXPIRED)yield
    }finally{gl.deleteSync(sync)}
  }
}
