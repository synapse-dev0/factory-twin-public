import React from 'react'
import {stages} from './simulation'
import {dateOf} from './horizon'
import {cuttingStep,jobName,stationOf,teamTitles} from './departmentTasks'
import {needed,done} from './engineeringProjects'

// A single leader leaves the model readable. Only the endpoint moves each frame.
export function TeamMarker({tag,tr,mode,tool,r,u,review,study,tally,drawing}){
  const path=r.segments
  const {p}=r
  let label=tr(teamTitles[tool]),title=jobName(r,tr),value='',warn=false
  if(mode==='program'){
    const step=path[cuttingStep(path,u)]
    const h=step.hole
    title=step.code+'　'+(u<step.start?tr('空移|Traverse'):h?'Ø'+h[2]*2+' mm':tr('外轮廓|Outer profile'))
    value=h?'X '+h[0]+'　Y '+h[1]+' mm':r.L+' × '+r.W+' mm'
    warn=!!r.block[2]
  }else if(mode==='route'||mode==='line'){
    const i=stationOf(r,review?.station)
    title=tr(stages[i])
    warn=i===r.bottleneck
    value=r.cycle[i]+' s · '+tr(warn?'瓶颈工位|Bottleneck':'工位耗时|Station cycle')
  }else if(mode==='fixture'){
    title=tr(p.clamped?'四点压紧|Clamps locked':'夹具已打开|Clamps open')
    value=tr('板厚|Plate')+' '+r.thick+' mm · '+(p.clamped?4:0)+' / 4'
    warn=!p.clamped
  }else if(mode==='robot'){
    warn=!p.safe
    title=tr(p.safe?'抬升避让|Lift clear':'直达路径|Direct path')
    value=tr(p.safe?'通过压块上方|Clears clamp':'与压块干涉|Clamp collision')
  }else if(mode==='forecast'){
    const day=study?.forecast.days[review?.day??0]
    if(!day)return null
    title=dateOf(day.d)+' · '+tr('预计完工|Output')
    value=day.done+tr(' 台| units')
  }else if(mode==='portfolio'){
    title=tr(r.product)
    value=tr('已发布|Released')+'　'+tally.issued+' / '+tally.total
  }else if(mode==='review'){
    label=tr(r.product)+(drawing?' · '+drawing.id:'')
    if(!r.part&&drawing)title=tr(r.name)+' · '+tr(drawing.label)
    value=tr('已签环节|Signed')+'　'+needed(p).filter(i=>done(p,i)).length+' / '+needed(p).length
  }else if(mode==='supply'){
    label=tr(r.source===3?'机加工|Machining':'外协|Subcontract')
    value=r.part?.size+' mm'
  }
  return <div className={'teamMarker'+(warn?' warn':'')} ref={tag} aria-hidden="true">
    <svg><path/><circle r="4"/></svg>
    <div><small>{label}</small><b>{title}</b><span>{value}</span></div>
  </div>
}
