import React from 'react'
import {IconArrowBackUp,IconPlayerPlayFilled,IconPlayerPauseFilled,IconArrowRight,IconAxisX,IconRotate360,IconFocus2,IconViewfinder} from '@tabler/icons-react'
import {cursor,joint,retract,play,seek,goLevel,colors} from './rigSequence'
import {autoOrbit} from './idleMotion'
import {parts,defaults} from './simulation'
import {idsShort,assemblies,instanceId} from './partBook'
import {codeOf} from './horizon'
import {projectCodes} from './engineeringBatch'
import {exportProductBook} from './PartsPanel'
import {HudTitle,WorkbenchBack} from './Hud'
import './explosion.css'
import {ProductTree,DesignList,DesignOverview} from './ProductWorkbench'

const rigSpec=assemblies(defaults).map(rows=>({ids:rows.length,qty:rows.reduce((n,row)=>n+row.qty,0),plates:rows.filter(r=>r.outline).length}))
const percentage=t=>Math.floor(t*100+1e-8)
export function RigCard({s,set,tr,start,trace,inspectPart,locateDrawing,openOrders}){
  const machine=s.excavator,spec=machine?.spec||rigSpec
  const count=k=>spec.reduce((n,r)=>n+r[k],0)
  const total=count('qty')
  const fourth=machine?['液压油缸|Hydraulic cylinders',machine.cylinderCount]:['板件图号|Plate types',count('plates')]
  const stages=[['一级 · 总成分离|L1 · Assemblies',s.explode||0],['二级 · 零件展开|L2 · Components',s.spread||0]]
  return <aside className="desk rigCard" hidden={s.fold}>
    <HudTitle s={s} set={set} tr={tr} title={tr(s.productDesk?'整机概览|Machine overview':'工单与整机装配|Order & assembly')}/>
    <div className="scroll">
      <div className="rigSpec"><code>{s.productDesk?projectCodes[s.designModel]:machine?.code||codeOf(s.unit)}　/　{tr(s.productDesk||machine?'设计模型|Design study':'示例工单|Sample order')}</code>
        <h2>{tr(machine?.name||'旋挖钻机|Rotary drilling rig')}</h2>
        <div>{[['总成|Assemblies',spec.length],['零件图号|Part numbers',count('ids')],['装配位置|Placements',total],fourth].map(([k,v])=>
          <span key={k}>{tr(k)}<b>{v}</b></span>)}</div>
      </div>
      {s.productDesk?<DesignOverview {...{s,tr}}/>:<DesignList {...{s,tr,set,inspectPart,locateDrawing}}/>}
      {!s.productDesk&&<div className="rigNext">
        {stages.map(([label,value])=><div className="rigProgress" key={label}>
          <small>{tr(label)}</small><code>{percentage(value)}%</code>
          <span><i style={{width:value*100+'%'}}/></span>
        </div>)}
        {s.spread===1&&<div className="rigTally"><small>{tr('已展开零件|Parts separated')}</small><code>{total} / {total}</code></div>}
        <p>{s.spread>=1?tr('点击零件、编号或左侧总成名称可拉近查看。点击三维区空白处返回整机。|Select a part, number or assembly name to zoom in. Click empty space in the 3D view to return.'):
          tr(machine?'各总成同步分离，随后展开至零件。拖动进度条可来回查看。|Assemblies separate together, then individual parts spread out. Drag the slider to inspect either stage.':'十个总成同步分离，各组零件随后同时展开。拖动进度条可来回查看。|All ten assemblies separate together, then their parts spread out in parallel. Drag the slider to review either stage.')}</p>
      </div>}
      {!s.productDesk&&!machine&&<button className="wide" onClick={()=>trace(-1)}>{tr('追踪整机工单|Track rig order')}<IconArrowRight/></button>}
      <p className="footnote">{tr('示例物料清单。尺寸、材料和装配位置未经实机校核。|Illustrative BOM. Sizes, materials and fits are unverified.')}</p>
    </div>
    {!s.productDesk&&!machine&&<div className="deskFoot"><button className="wide" onClick={()=>start(5)}>{tr('演示主机装调|Play rig assembly')}<IconArrowRight/></button></div>}
  </aside>
}

function Pin({slot,pins,name,code,tone,active,onClick,setHot,tip}){
  return <button className={'assemblyTag'+(active?' lit':'')} style={{'--tone':tone}}
    ref={el=>pins.current[slot]=el} aria-label={tip} title={tip}
    onMouseEnter={()=>setHot?.(true)} onMouseLeave={()=>setHot?.(false)}
    onFocus={()=>setHot?.(true)} onBlur={()=>setHot?.(false)} onClick={onClick}>
    <svg width="1" height="1" aria-hidden="true"><path/><circle r="2.7"/></svg>
    <span>{name}</span><code>{code}</code>
  </button>
}
export function AssemblyTags({s,tr,pins,inspectPart,set,pickPiece,choose,locateDrawing,returnToProductDesk,go}){
  const machine=s.excavator
  const names=machine?.names||parts
  const short=machine?.codes||idsShort,spec=machine?.spec||rigSpec
  const fromRd=!!s.productDesk
  const escReturns=!s.bomOpen&&!s.info&&!(s.productDesk&&s.designDraft)
  return <>
    <WorkbenchBack onClick={fromRd?returnToProductDesk:()=>go(0)} esc={escReturns}
      label={tr(fromRd?'返回产品研发部|Back to Product R&D':'返回厂区总览|Back to overview')}
      caption={tr(fromRd?'返回产品研发部|Back to R&D':'返回厂区总览|Back to overview')}/>
    <ProductTree {...{s,tr,set,inspectPart,choose,locateDrawing,pickPiece}} download={()=>exportProductBook(s,tr)}/>
    <div className="rigTrail">
      <button onClick={()=>choose(-1)} title={tr(machine?'返回整机|Whole machine':'返回整机|Whole rig')}>{tr(machine?.name||'旋挖钻机|Rotary rig')}</button>
      {s.drill&&<><i>／</i><button style={{color:'var(--xpop)'}} onClick={()=>inspectPart(s.selected)}>{tr(names[s.selected])}</button><i>／</i><b>{tr(s.piece.label)}</b></>}
      {s.productDesk&&!s.drill&&s.spread===1&&<span className="pickHint">{tr('点击总成或零件拉近查看|Select an assembly or part to zoom in')}</span>}
      {s.unitFocus&&!s.scope&&<span className="focusHint">{tr('点击空白处返回整机|Click empty space to return')}</span>}
    </div>
    {names.map((name,i)=><Pin key={i} pins={pins} slot={i+30} name={tr(name)} tone={s.selected===i?'var(--xpop)':colors[i]} active={s.spotlight===i||s.selected===i}
      tip={tr('拆解|Explore')+' · '+tr(name)} code={short[i]+' · ×'+spec[i].qty}
      setHot={active=>set({spotlight:active?i:-1})} onClick={()=>inspectPart(i)}/>)}
    {s.drill&&s.rows.map((r,i)=>{
      const active=r.id===s.drawing,n=active?s.occurrence:0
      const edit=active&&s.designDraft?s.designBook.changes.get(r.id):null
      const diff=edit?.fields.flatMap(({name,unit},j)=>edit.values[j]!==edit.saved[j]?[tr(name)+' '+edit.saved[j]+' → '+edit.values[j]+unit]:[])
      const peer=s.designDraft?.view==='peers'&&s.designBook.comparison?.peers.includes(r.id)
      return <Pin key={r.id} slot={i+40} pins={pins} name={tr(r.label)}
        code={diff?.length&&!edit.error?<>{diff[0]}{diff[1]&&<><br/>{diff[1]}</>}</>:instanceId(r,n)} tone={peer?'#6ff5e0':active&&edit?'#ffca6e':active?'#6ff5e0':colors[(s.selected+i)%10]}
        tip={tr('选取|Select')+' · '+tr(r.label)} active={active}
        onClick={()=>pickPiece(r.id,n)}/>
    })}
  </>
}
export function ExplodeHud({s,set,tr,angle,resetView}){
  const t=cursor(s),playing=!!s.sequence
  const turning=s.orbitActive||autoOrbit(s)
  const toggleOrbit=()=>{
    if(turning)set({orbitActive:false,freeze:true})
    else if(autoOrbit({...s,freeze:false}))set({freeze:false})
    else set({orbitActive:true,freeze:false,pausedDir:0,sequence:0})
    angle('orbit')
  }
  const Icon=playing?IconPlayerPauseFilled:IconPlayerPlayFilled
  const playLabel=tr(playing?'暂停|Pause':'继续|Resume')
  const showPlayback=playing||!!s.pausedDir||(t>0&&t<1)
  const info=s.unitFocus?tr((s.excavator?.names||parts)[s.selected]):tr(s.sequence<0?(s.backOnly?'返回总成|Assemblies':'逆向合装|Reassembling'):
    t===0?'整机|Assembled':t===1?'全部展开|All parts':
    t<=joint?'总成同步分离|Separating assemblies':'零件同步展开|Separating parts')
  return <div className="revealBar" role="group" aria-label={tr('拆解演示|Exploded view playback')}>
    {showPlayback&&<button className="xPlay" onClick={()=>set(play(s))} title={playLabel+' · Space'}><Icon/>{playLabel}</button>}
    <div className="xTrack">
      <div><b>{info}</b><code>{percentage(t)}%</code></div>
      <div className="xRuler" style={{'--stroke':t*100+'%'}}>
        <i className="stageMark" aria-hidden="true" style={{left:joint*100+'%'}}/>
        <input aria-label={tr('拆解进度|Explosion progress')} type="range" aria-valuetext={info+' '+percentage(t)+'%'} min="0" max="1000" value={Math.round(t*1000)}
          onChange={e=>set(seek(s,+e.target.value/1000))}/>
      </div>
    </div>
    <button className="xLevel" onClick={()=>set(goLevel(s,1))} aria-pressed={t===joint}
      title={tr('展开全部总成|Separate assemblies')}>{tr('一级|L1')}{s.productDesk&&<span>{tr('总成|Assemblies')}</span>}</button>
    <button className="xLevel" onClick={()=>set(goLevel(s,2))} aria-pressed={t>joint}
      title={tr('展开全部总成的零件|Separate all components')}>{tr('二级|L2')}{s.productDesk&&<span>{tr('零件|Parts')}</span>}</button>
    <button className="xRejoin" disabled={!t&&!playing} onClick={()=>set(retract(s))}
      title={tr(s.excavator?'一键合装|Reassemble excavator':'一键合装|Reassemble rig')} aria-label={tr(s.excavator?'一键合装|Reassemble excavator':'一键合装|Reassemble rig')}><IconArrowBackUp/><span>{tr('合装|Assemble')}</span></button>
    <div className="xAngles">
      <button onClick={toggleOrbit} aria-pressed={!!turning} title={tr(turning?'停止环绕|Stop orbit':'环绕观察|Orbit')}><IconRotate360/></button>
      <button onClick={()=>{set({orbitActive:false,freeze:true,sequence:0,pausedDir:0});angle('front')}} title={tr('正视|Front view')}><IconAxisX/></button>
      <button onClick={()=>{set({orbitActive:false,freeze:true,sequence:0,pausedDir:0});angle('iso')}} title={tr('轴测视角|Oblique view')}><IconFocus2/></button>
    </div>
    {s.productDesk&&<button className="xReset" title={tr('重置视角|Reset view')} aria-label={tr('重置视角|Reset view')} onClick={resetView}>
      <IconViewfinder/><span>{tr('重置视角|Reset view')}</span>
    </button>}
  </div>
}
