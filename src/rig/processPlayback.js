// One interval per operation change. Whole numbers represent the settled
// result of a step. No frame changes the engineering record or NC program.
export function routeFrame(value,last){
  const position=Math.max(0,Math.min(value,last))
  const base=Math.floor(position)
  const f=position-base
  const u=Math.min(1,Math.max(0,(f-.32)/.58))
  return {position,index:base+Number(u>0),mix:u>0?u*u*(3-2*u):1}
}

export function positionRoute(head,value){
  const frame=routeFrame(value,head.last)
  const changed=head.index!==frame.index
  Object.assign(head,frame)
  if(head.legend)head.legend.hidden=frame.mix===1
  if(head.slider){
    head.slider.value=String(head.position)
    head.slider.style.setProperty('--progress',100*head.position/head.last+'%')
    head.slider.setAttribute('aria-valuetext',head.labels[head.index])
  }
  return changed
}
