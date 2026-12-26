import React from 'react'
import {IconChevronLeft,IconArrowUpRight,IconArrowRight,IconCheck} from '@tabler/icons-react'
import {departmentInfo,roleEvents,symbols} from './EngineeringOverview'
import {departments} from './engineeringFlow'
import {gates} from './engineeringProjects'
import {workspaces} from './projectGuidance'

// The camera keeps moving as a desk closes. Keep a tap on the original
// label through pointer-up, but let a deliberate drag leave the button.
function holdPin(e){
  if(e.button!==0||!e.isPrimary)return
  const {currentTarget:el,pointerId,clientX,clientY}=e
  el.setPointerCapture(pointerId)
  function drag(event){
    if(event.pointerId===pointerId&&Math.hypot(event.clientX-clientX,event.clientY-clientY)>6)
      el.releasePointerCapture(pointerId)
  }
  el.addEventListener('pointermove',drag)
  el.addEventListener('lostpointercapture',()=>el.removeEventListener('pointermove',drag),{once:true})
}

// A department and its current assignment are peers, so the title still
// opens that department's normal overview. Never put a button in a button.
export function DepartmentPin({i,pinRef,move,visit,tr,project,guide,packet,task,overview,lit,inspect,hidden}){
  const hot=!overview&&!packet&&guide.ready.includes(i),signed=!overview&&!packet&&guide.signed.includes(i)
  const from=packet?.from===i,to=packet?.to===i
  const name=tr(departments[i])
  const state=from?' sending':to?' receiving '+packet.kind:hot?' pendingDesk':signed?' signedDesk':overview&&lit.includes(i)?' rdSpot':''
  const label=tr(guide.actions[i])
  const action=(guide.returned===i?tr('退回修订|Revise'):tr(project.name))+' · '+label
  const Symbol=symbols[i]
  const caption=overview?tr(departmentInfo[i].output):(from||to?tr(from?'发出|From':'接收|To')+' · ':'')+tr(task)
  return <div ref={pinRef} className={'engPin zone'+i+state} data-department={i} inert={hidden}>
    <button className="deptTitle" {...overview&&inspect?roleEvents(i,inspect):{}} onPointerDown={overview?holdPin:undefined}
      onClick={()=>move(i)} aria-label={overview?name:undefined} title={overview?undefined:name+' · '+tr(task)}>
      {overview?<Symbol className="rdSymbol"/>:<code>{signed?<IconCheck aria-label={tr('已签|Signed')}/>:<Symbol className="rdSymbol"/>}</code>}
      <span>{name}{!hot&&(!overview||lit.includes(i))&&<small>{caption}</small>}</span><IconArrowUpRight/>
    </button>
    {hot&&<button className="deskAssignment" aria-label={name+' · '+action} onClick={()=>visit(i,workspaces[i])}>
      <span>{action}</span><IconArrowRight/>
    </button>}
    <i/>
  </div>
}

// The fork in this small read-only graphic represents two independent checks.
// Skip the process desk for off-the-shelf purchases.
function Progress({guide}){
  const dual=guide.steps.length===5
  const at=dual?[[6,13],[30,13],[57,6],[57,20],[84,13]]:[[6,13],[30,13],null,null,[54,13]]
  const path=dual?'M6 13H30L48 6H57L66 6 84 13 66 20H48L30 13':'M6 13H54'
  return <svg className="taskTrack" viewBox={'0 0 '+(dual?90:60)+' 26'} width={dual?90:60} height="26" aria-hidden="true">
    <path d={path} fill="none" stroke="#688088" strokeWidth="1.35"/>
    {guide.steps.map(k=>{
      const [x,y]=at[k],signed=guide.signed.includes(k),lit=guide.ready.includes(k)
      return <g key={k} transform={'translate('+x+' '+y+')'}>
        <circle r={lit?5:4} fill={signed?'#8ae8ce':'#0d1921'} stroke={lit?'#ffca7e':signed?'#8ae8ce':'#72888f'} strokeWidth={lit?1.5:1}/>
        {lit&&<circle r="2.2" fill="#ffca7e"/>}
        {signed&&<path d="M-2 0l1.4 1.6L2 -1.6" stroke="#0a3433" strokeWidth="1.3" fill="none"/>}
      </g>
    })}
  </svg>
}

export function TaskStatus({tr,project:r,guide,section,mode,switchContext,backToList}){
  const {ready,sent,accepted}=guide
  const detail=section>=0
  const work=ready.map(k=>tr(gates[k])).join(' / ')
  const text=sent?(accepted?tr('工程文件已签收|Release accepted'):tr('返回工厂厂区办理签收|Return to factory to accept')):
    (guide.returned!=null?tr('退回修订|Revise'):ready.length===2?tr('可并行|Parallel'):tr('待办|Next'))+' · '+work
  const title=tr(r.product)+' · '+tr(r.name)
  const status=detail?text:tr(guide.context)
  const count=guide.signed.length+' / '+guide.steps.length
  return <div className={'taskStatus'+(sent?' released':'')} role="status" aria-live="polite" aria-atomic="true">
    <div className="taskIdentifier"><b>{title}</b>{!detail&&switchContext&&<button className="rdSwitch" onClick={switchContext}>{tr('业务全景|Business overview')}<IconArrowUpRight/></button>}{mode&&<code>{r.part?.id||r.key}</code>}</div>
    <div className="taskState"><Progress guide={guide}/><code>{count}</code><span>{status}</span></div>
    {!detail&&backToList&&<button className="rdFloorBack" onClick={backToList}><IconChevronLeft/>{tr('返回任务列表|Back to task list')}</button>}
  </div>
}

// Use the selected drawing's outline and holes, not a generic part icon.
// Its leader targets the parent assembly since the BOM is more detailed
// than the individual fasteners and plates represented by the rig mesh.
export function DrawingCue({project:r,tr,anchor}){
  return <div className="drawingCue" ref={anchor}>
    <svg viewBox={[-16,-16,r.L+32,r.W+32].join(' ')} aria-hidden="true">
      <path d={'M'+r.outline.map(p=>p.join(' ')).join('L')+'Z'} stroke="currentColor" fill="#ffd28b21" strokeWidth={11}/>
      {r.holes.map(([x,y,rad],i)=><circle key={i} cx={x} cy={y} r={rad} stroke="currentColor" strokeWidth="9" fill="#0d1d23"/>)}
    </svg>
    <span>{tr(r.name)} · {tr(r.row.label)}<b>{tr('板厚|Plate')} {r.thick} mm</b></span>
    <i/>
  </div>
}
