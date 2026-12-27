import React from 'react'
import {IconArrowUpRight,IconChevronLeft} from '@tabler/icons-react'

// Keep the same hierarchy and target size across the five department panels.
export function WorkbenchLink({icon:Icon,name,description,disabled=false,onClick}){
  return <button className="rdModelView" disabled={disabled} onClick={onClick}>
    <Icon/><span><b>{name}</b><small>{description}</small></span><IconArrowUpRight/>
  </button>
}
export function FloorLink({ctx,onClick,showBack=true}){
  const {tr}=ctx
  return <button type="button" className="rdFloorLink" onClick={onClick||ctx.showEngineeringFloor}
    title={tr('返回楼层全景|Return to floor overview')}>
    {showBack&&<span className="rdOverviewBack"><IconChevronLeft/>{tr('返回总览|Overview')}</span>}
    <span className="rdSiteTitle">{tr('研发与工程中心|R&D and Engineering')}</span>
  </button>
}
