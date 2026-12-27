import React from 'react'
import {IconChevronRight} from '@tabler/icons-react'
import {stages,parts,WHOLE} from './simulation'
import {paths,dateOf,codeOf} from './horizon'
import {bayMarkers} from './anchorLayout'
import {boundary,office,ring,stores} from './sitePlan'

const names=['切割|Cut','下料加工|Prep','组焊|Weld','机加|Machine','涂装|Paint','装调|Fit','办公室|Office']
const stations=[...bayMarkers.map(([x,,z])=>[x,z]),office]
const points=list=>list.map(p=>p.join(',')).join(' ')

export function Locator({ctx,jump,openStage,here,place,loc}){
  const {s,tr,go,trace,receipts}=ctx
  const w=s.sceneWeek||s.week,serial=s.unit
  const remote=loc==='design'||loc==='nest'&&s.studio
  const row=w.promise.rows[serial-1],slot=s.stage>=0?s.stage:remote?-1:here===0?6:s.route?s.spot:-1
  const part=s.excavator?WHOLE:s.selected,route=part===WHOLE?[]:paths[part].filter(Number.isInteger)
  const selected=tr(s.excavator?.name||parts[part]||'整机|Whole rig')
  const next=route.find(n=>n>slot)
  const id=s.traveler?.cutJob?.id||s.passport?.id||(s.drill?s.piece?.id:s.studio?s.blank?.id:null)
  const visit=n=>jump(()=>n===6?go(2,2):openStage(n))
  const scope=here===0||here===2||here===3
  const showPart=scope&&part!==WHOLE&&route.length>0
  const focus=remote?'研发中心|R&D':here===0?'制造办公室|Office':place
  const name=loc==='home'?'厂区|Factory':focus
  return <div className="locator">
    <div className="siteDiagram">
      <svg viewBox="-160 -130 320 260" aria-hidden="true">
        <polygon points={points(boundary)} stroke="#607c80" fill="#64879012"/>
        <polygon points={points(ring)} stroke="#8cabb95e" strokeWidth="6" fill="none" strokeLinejoin="round"/>
        {stores.map(([x,z,a,b])=><rect key={x} x={x-a/2} y={z-b/2} width={a} height={b} fill="#65899866"/>)}
        <rect x="-108" y="-64" width="216" height="128" stroke="#64848f" fill="#5a798624"/>
        {[-42,27].map(x=><path key={x} d={'M'+x+' -64v128'} stroke="#68828a"/>)}
        <path d="M-108 -3H108" stroke="#68828a" strokeWidth="4"/>
        {showPart&&<polyline points={points(route.map(j=>stations[j]))} fill="none" stroke="#76ecd0" strokeWidth="2" strokeDasharray="3 3"/>}
      </svg>
      {stations.map(([x,z],i)=><button key={i} aria-label={tr('定位|Locate')+' · '+tr(stages[i]||names[i])}
        aria-current={slot===i?'location':undefined} className={showPart&&route.includes(i)?'inRoute':''}
        style={{left:(x+160)/3.2+'%',top:(z+130)/2.6+'%'}} onClick={()=>visit(i)}>{tr(names[i])}</button>)}
    </div>
    <div className="withinOrder">
      <div className="locatorPath"><button onClick={()=>jump(()=>go(0))}>{tr('全厂|Plant')}</button><IconChevronRight/>
        <span>{tr(name)}</span><IconChevronRight/><b>{id||selected}</b>
      </div>
      <div className="locationData">
        <button onClick={()=>jump(()=>trace(part,Math.max(0,paths[part]?.indexOf(slot)??0)))}>
          <span>{tr('当前工单|Order')}</span><strong>{codeOf(serial)}</strong>
        </button>
        <button onClick={()=>jump(()=>trace(WHOLE))}>
          <span>{tr('装调完工|Completion')}</span><strong>{row?.finish?dateOf(row.finish):tr('期外|Beyond')}</strong>
        </button>
        <button onClick={()=>jump(()=>receipts(serial))} className={row?.onTime?'mint':'caution'}>
          <span>{tr(row?.express?'加急签收|Express arrival':'预计签收|Receipt')}</span><strong>{row?.receipt?dateOf(row.receipt):'—'}</strong>
        </button>
      </div>
      <small>{tr(showPart?'高亮工位属于所选部件，可直接进入。|Select a highlighted station on this part’s route.':'在厂区图上选择工位，或查看本单的备料与签收。|Choose a station, check readiness or verify receipt.')}</small>
      {showPart&&slot>=0&&slot<5&&next!=null&&<button className="locatorNext" onClick={()=>visit(next)}>{tr('下道工序|Next operation')} · {tr(stages[next])}<IconChevronRight/></button>}
    </div>
  </div>
}
