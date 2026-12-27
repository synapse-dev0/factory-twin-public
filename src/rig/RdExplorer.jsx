import React from 'react'
import {IconCompass,IconCheck,IconX,IconChevronRight,IconChevronDown,IconRotateClockwise} from '@tabler/icons-react'
import {departments} from './engineeringFlow'
import {symbols} from './EngineeringOverview'
import {lessons,progressOf} from './rdLearning'
import './rdExplorer.css'

export function RdExplorer({ctx,open,toggle,inspect,navigate}){
  const {tr,learning,learn}=ctx
  const {next,count,total}=progressOf(learning)
  return <aside className="rdExplore" aria-label={tr('研发中心新手探索|R&D quick start')}>
    <button className="rxToggle" aria-expanded={open} onClick={()=>toggle(!open)}>
      <IconCompass/>{tr('新手探索|Quick start')}<code>{count}/{total}</code><IconChevronDown/>
    </button>
    {open&&<div className="rxMap">
      <div className="rxHead"><b>{tr(next<0?'已体验五项操作|All five actions explored':'从整机到试制|From design to pilot')}</b>
        <button aria-label={tr('收起探索清单|Collapse checklist')} onClick={()=>toggle(false)}><IconX/></button></div>
      <p>{tr(next<0?'可重温任一操作，或到项目管理部体验完整的变更流程。|Replay any action or explore the complete change in Project Management.':'任选一项动手试试。设计和工艺确定后，套料与机器人验证可以并行。|Try any action. Nesting and robot checks can run in parallel after process planning.')}</p>
      <div className="rxBars" aria-hidden="true">{lessons.map((_,i)=><i key={i} data-done={!!(learning.done&(1<<i))}/>)}</div>
      {lessons.map((item,i)=>{
        const done=!!(learning.done&(1<<i)),Symbol=done?IconCheck:symbols[i]
        return <button key={i} className="rxStep" data-done={done} data-next={next===i}
          onPointerEnter={()=>inspect(i)} onPointerLeave={()=>inspect(-1)} onFocus={()=>inspect(i)} onBlur={()=>inspect(-1)}
          onClick={()=>{learn('again',i);toggle(false);navigate(i)}}>
          <Symbol/><span><b>{tr(item.goal)}</b><small>{tr(departments[i])} · {tr(item.role)}</small></span>
          {done?<em>{tr('已体验|Tried')}</em>:next===i?<em>{tr('推荐|Try next')}</em>:null}<IconChevronRight/>
        </button>
      })}
      <div className="rxPrefs">
        <button aria-pressed={!learning.muted} onClick={()=>learn('mute')}><i/>{tr('操作提示|Hints')}</button>
        <button onClick={()=>learn('reset')}><IconRotateClockwise/>{tr('重置探索|Reset progress')}</button>
      </div>
    </div>}
  </aside>
}

export function RdCue({tr,id,kind,learn,anchor,single,choosePart,pilot}){
  const result=kind==='result',title=tr(lessons[id].goal)
  const label=choosePart?'点选一个零件，观察模型聚焦，再看右侧的设计参数。|Select a part to focus the model and inspect its design parameters.':
    kind==='hint'&&id===2&&pilot?'核对工单、库存和工艺条件，点击「开始寻优」观察零件重排。|Check orders, stock and constraints. Start the search to watch parts move.':
    kind==='hint'&&id===2&&single?'点「自动套料」，查看这张图纸的排样与用料。|Choose Auto nest to inspect the layout and yield.':lessons[id][kind]
  return <aside className="rxCue" ref={anchor} data-kind={kind} aria-label={tr('新手操作提示|Quick start hint')}>
    <div role="status">{result?<IconCheck/>:<IconCompass/>}<strong>{result?tr('已体验 · |Tried · '):''}{title}</strong>
      <p>{tr(label)}</p></div>
    <button aria-label={tr('关闭此提示|Dismiss this hint')} onClick={()=>learn(result?'clear':kind==='start'?'hide':'skip',id)}><IconX/></button>
  </aside>
}

// Reposition only on layout changes. Never attach work to the 3D draw loop.
export function anchorCue(el,id,kind,choosePart){
  if(!el)return
  const root=el.closest('.rigapp')
  const target=kind==='start'?'.engPanel .rdModelView':[
    choosePart?'.bomItems .bomRow':'.bomHead','[data-rd-verify]','.nsStart, [data-rd-nest]','[data-rd-robot]','[data-rd-ai]'
  ][id]
  const success=kind==='result'
  const control=success?null:root.querySelector(target)
  el.style.visibility='hidden'
  if(!control&&!success)return
  const scroll=control?.closest('.bomScroll')
  const rail=control?.closest('.engPanel,.waPane,.desk,.rigTree')||control
  const highlight=active=>control?.toggleAttribute('data-rd-glow',active)
  const position=()=>{
    const w=window.innerWidth,h=window.innerHeight
    const box=control?.getBoundingClientRect()
    const left=kind==='hint'&&id===0
    const gap=20, edge=12
    const ow=el.offsetWidth,oh=el.offsetHeight
    let x=(w-ow)/2,y=(root.querySelector('header')?.getBoundingClientRect().bottom||48)+70
    let side='center'
    if(!success){
      const bounds=rail.getBoundingClientRect()
      const clip=scroll?.getBoundingClientRect()||bounds
      if(!box.width||!box.height||box.bottom<=Math.max(0,clip.top)||box.top>=Math.min(h,clip.bottom)||control.disabled){
        highlight(false)
        el.style.visibility='hidden';return
      }
      highlight(true)
      const outside=left?Math.max(bounds.right,box.right)+gap:Math.min(bounds.left,box.left)-gap-ow
      if(outside>=edge&&outside+ow<=w-edge){
        x=outside;y=box.top+(box.height-oh)/2;side=left?'left':'right'
      }else{
        x=Math.min(w-ow-edge,Math.max(edge,box.left+(box.width-ow)/2))
        y=box.top>oh+90?box.top-oh-12:box.bottom+12
      }
    }
    el.dataset.side=side
    el.style.left=Math.round(x)+'px'
    el.style.top=Math.round(Math.min(h-oh-edge,Math.max(60,y)))+'px'
    el.style.visibility='visible'
  }
  position()
  const observer=new ResizeObserver(position)
  observer.observe(el)
  const enabled=control&&new MutationObserver(position)
  if(control){
    observer.observe(control)
    observer.observe(rail)
    enabled.observe(control,{attributes:true,attributeFilter:['disabled']})
  }
  window.addEventListener('resize',position)
  root.addEventListener('scroll',position,true)
  return ()=>{
    observer.disconnect()
    enabled?.disconnect()
    highlight(false)
    el.style.visibility='hidden'
    window.removeEventListener('resize',position)
    root.removeEventListener('scroll',position,true)
  }
}
