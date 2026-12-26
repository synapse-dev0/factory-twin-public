import React from 'react'
import './nestingIntake.css'

export function StockGroups({tr,selection,onSelect}){
  const {groups,group}=selection
  if(groups.length<2)return null
  return <div className="prChoices niStock" role="group" aria-label={tr('按材质和板厚分组|Group by grade and thickness')}>
    {groups.map(g=><button type="button" key={g.key} aria-pressed={g===group} onClick={()=>g!==group&&onSelect(g)}>
      {g.material} · {g.thick} mm <small>{g.lines.length} {tr('单|orders')}</small>
    </button>)}
  </div>
}
