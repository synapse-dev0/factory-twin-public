import React from 'react'
import {IconArrowLeft,IconLayoutSidebarRightCollapse,IconLayoutSidebarRightExpand,IconFocus2} from '@tabler/icons-react'
import {parts,steps} from './simulation'
import {assemblyStep} from './horizon'
import {seamMotion} from './seam.js'

export function WorkbenchBack({label,caption=label,onClick,esc=true}){
  return <button className="productBack" onClick={onClick} aria-keyshortcuts={esc?'Escape':undefined} aria-label={label}>
    <IconArrowLeft aria-hidden="true"/><span>{caption}</span>{esc&&<kbd aria-hidden="true">Esc</kbd>}
  </button>
}
export function HudTitle({s,set,tr,title}){
  const label=tr('收起操作面板|Collapse controls')
  return <div className="deskTitle">
    <span className="bar"/><b>{title}</b>{s&&!s.productDesk&&<code>{s.revision}</code>}
    <button title={label} aria-label={label} aria-expanded="true" onClick={()=>set({fold:true})}><IconLayoutSidebarRightCollapse/></button>
  </div>
}
export function HudOpen({set,tr}){
  return <button className="hudOpen glass" aria-expanded="false" onClick={()=>set({fold:false})}>
    <IconLayoutSidebarRightExpand/>{tr('操作面板|Controls')}
  </button>
}
export function AssemblyGroups({s,tr,choose,status}){
  return <div className="assemblyGroups">
    {steps[5].slice(0,4).map((label,k)=><section key={label}>
      <div><code>0{k+1}</code>{tr(label)}</div>
      <div className={status?'lots':'partlist'}>{parts.map((name,i)=>assemblyStep[i]===k&&
        <button key={name} aria-pressed={i===s.selected} className={i===s.selected?'on':''} onClick={()=>choose(i)}>
          {tr(name)}{status&&status(s.lots[i])}
        </button>)}</div>
    </section>)}
  </div>
}
export function WeldHud({s,set,tr,op}){
  const f=seamMotion(s.p,s.u)
  return <div className="weldHud">
    <button className="glass" aria-pressed={s.shot!=='wide'&&op===4} onClick={()=>{
      if(op!==4)set({u:.4,shot:'auto',running:true,pop:false})
      else set({shot:s.shot==='wide'?'follow':'wide'})
    }}>
      <IconFocus2/>{tr(op!==4?'外焊缝演示|External seam':s.shot==='wide'?'跟随焊枪|Follow torch':'工位全景|Wide view')}
    </button>
    {op===4&&<div className="weldLive">
      <span><i className={f.on?'hot':''}/>{tr(f.on?'焊接中|Arc on':f.f<.1?'焊枪就位|Approach':'收弧退枪|Retract')}</span>
      <strong>{Math.round(f.path*f.run*1000)} <small>/ {Math.round(f.path*1000)} mm</small></strong>
      <div><i style={{width:f.run*100+'%'}}/></div>
      <span>{tr('设定焊速|Travel speed')}　{Number(s.p.weld).toFixed(1)} mm/s</span>
    </div>}
  </div>
}
