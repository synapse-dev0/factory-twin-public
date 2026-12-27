export function bindContextGuard(canvas,{onLost,onRestored}={}){
  if(!canvas?.addEventListener)return ()=>{}
  const lost=event=>{
    event?.preventDefault?.()
    onLost?.(event)
  }
  const restored=event=>{
    onRestored?.(event)
  }
  canvas.addEventListener('webglcontextlost',lost)
  canvas.addEventListener('webglcontextrestored',restored)
  return ()=>{
    canvas.removeEventListener?.('webglcontextlost',lost)
    canvas.removeEventListener?.('webglcontextrestored',restored)
  }
}

export function disposeSceneResources(scene,{skip}={}){
  if(!scene?.traverse)return
  const resources=new Set()
  const add=item=>{
    if(item&&typeof item.dispose==='function'&&!skip?.has(item))resources.add(item)
  }
  scene.traverse(object=>{
    if(object.isInstancedMesh)add(object)
    add(object.geometry)
    const materials=Array.isArray(object.material)?object.material:object.material?[object.material]:[]
    for(const mat of materials){
      add(mat)
      for(const value of Object.values(mat)){
        if(value?.isTexture)add(value)
      }
    }
  })
  for(const item of resources)item.dispose()
}
