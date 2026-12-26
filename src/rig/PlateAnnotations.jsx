import React from 'react'
import {platePitch,pitchHalfWidth} from './plateAnnotations.js'

// Text stays horizontal while the line endpoints follow the installed plate.
// Only SVG coordinates change during orbit, without re-rendering the panel.
function Dimension({name,value,kind}){
  const dx=kind==='pitch'?pitchHalfWidth(value):52
  return <g data-dim={kind}>
    <path className="rdWitness"/>
    <path className="rdRuler"/>
    <path className="rdTips"/>
    <g className="rdDimText">
      <rect x={-dx} y="-15" width={dx*2} height="30" rx="3"/>
      <text y="5" textAnchor="middle"><tspan>{name} </tspan>{value} mm</text>
    </g>
  </g>
}

export function PlateAnnotations({project:r,bores,tr,anchor,onSelect,selected,finished}){
  const pitch=platePitch(r.holes)
  const title=tr(bores?'孔径与孔位|Bores & centers':'外形与板厚|Profile & stock')
  return <svg ref={anchor} className="rdPlateMarks" role="img" aria-label={tr(r.row.label)+' · '+title}>
    {!bores?<g key="stock">
      <Dimension kind="length" name={tr('长|L')} value={r.L}/>
      <Dimension kind="width" name={tr('宽|W')} value={r.W}/>
      <g className="rdStockLeader">
        <path className="rdRuler"/>
        <circle r="4"/>
        <g className="rdDimText">
          <rect x="-57" y="-16" width="114" height="32" rx="3"/>
          <text y="5" textAnchor="middle"><tspan>{tr('板厚|Stock')} </tspan>{r.thick} mm</text>
        </g>
      </g>
    </g>:<g key="bores" data-finished={finished} data-focus={selected}>
      <g className="rdPlateOrigin">
        <path className="rdRuler"/>
        <circle r="3"/>
        <text textAnchor="middle">X</text><text textAnchor="middle">Y</text>
        <text textAnchor="middle">O</text>
      </g>
      {pitch>0&&<Dimension kind="pitch" name={tr('孔距|Pitch')} value={pitch}/>}
      {r.holes.map(([x,y,radius],i)=><g className="rdBoreLeader" key={i} data-selected={onSelect&&i===selected}>
        <path className="rdRuler"/>
        <path className="rdCross"/>
        <circle r="3.5"/>
        {onSelect&&i===selected&&<path className="pwBoreOutline"/>}
        <g className="rdBoreText" {...(onSelect?{
          role:'button',tabIndex:0,'aria-pressed':i===selected,
          'aria-label':tr('选择模型孔位 |Select model bore ')+(i+1)+' · Ø'+2*radius+' mm',
          onClick:()=>onSelect(i),onKeyDown:e=>{
            if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();onSelect(i)}
          }
        }:{})}>
          <rect x="-73" y="-29" width="146" height="58" rx="4"/>
          <rect x="-62" y="-20" width="22" height="19" rx="2"/>
          <text x="-51" y="-6" textAnchor="middle">{i+1}</text>
          <text x="-30" y="-5">Ø{2*radius} mm</text>
          <text x="-64" y="18" fontSize={String(x).length>5?12:14}><tspan>X </tspan>{x}</text>
          <text x="3" y="18" fontSize={String(y).length>5?12:14}><tspan>Y </tspan>{y}</text>
        </g>
      </g>)}
    </g>}
  </svg>
}
