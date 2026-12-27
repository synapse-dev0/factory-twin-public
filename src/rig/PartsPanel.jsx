import React from 'react'
import {IconArrowRight,IconChevronLeft,IconChevronRight,IconFocus2} from '@tabler/icons-react'
import {HudTitle} from './Hud'
import {Field} from './Desk'
import {assemblyBook,instanceId,sourced,standard,machined} from './partBook'
import {parts,WHOLE,partStation,stages} from './simulation'
import {codeOf} from './horizon'
import {projectCodes} from './engineeringBatch'
import {profileStats} from './blankPlan'
import {PartActions,DesignChange,DesignList,DesignInspector,OccurrencePicker} from './ProductWorkbench'
import {revisionTag} from './designPolicy'
import {designSize,designSpec} from './workbench'
export function download(name,rows){
  const url=URL.createObjectURL(new Blob(['\ufeff'+rows.map(row=>row.map(value=>'"'+String(value).replaceAll('"','""')+'"').join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
  const a=document.createElement('a')
  a.download=name+'.csv';a.href=url;a.click()
  setTimeout(()=>URL.revokeObjectURL(url),1500)
}
export function ProfileDrawing({row,tr}){
  const [L,B,t]=row.dims,K=Math.min(340/L,100/B),w=K*L,h=K*B,x=(410-w)/2,y=90-h/2
  const [cx,cy,r]=row.holes[0]
  return <svg className="profileDrawing" viewBox="0 0 410 186" role="img" aria-label={tr('板件下料图|Blank drawing')}>
    <path d={'M'+x+' '+(y-4)+'V'+(y-22)+'h'+w+'v18m6 5h17v'+h+'h-17'} stroke="#96b2bb" fill="none"/>
    <g transform={'translate('+x+' '+y+') scale('+K+')'} stroke="#aed5db">
      <polygon points={row.outline.join(' ')} fill="#25434c" strokeWidth={1/K}/>
      {row.holes.map(([a,b,r],i)=><g key={i}>
        <circle cx={a} cy={b} r={r} fill="#07151b" stroke="#8affda" strokeWidth={1/K}/>
        <path d={'M'+a+' '+b+'m'+(-6/K)+' 0h'+12/K+'m'+(-6/K)+' '+(-6/K)+'v'+12/K} strokeWidth={.7/K}/>
      </g>)}
    </g>
    <path d={'M'+(x+cx*K)+' '+(y+cy*K)+'V151H96'} stroke="#7cd9c2" fill="none"/>
    <g fontSize="13" fill="#c7e8e9" textAnchor="middle">
      <text x="205" y={y-26}>{L}</text>
      <text transform={'translate('+(x+w+28)+' 90) rotate(-90)'}>{B}</text>
      <text x="92" y="171">{tr('近端孔心距|Offset')} {cx}</text>
      <text x="300" y="171">{row.holes.map(a=>'Ø'+a[2]*2).join(' / ')}　t{t} mm</text>
    </g>
  </svg>
}
function detailRoute(row,tr){
  if(row.outline)return tr('下料图 → 套料 → 切割 → 组焊|Drawing → Nest → Cut → Weld')
  if(row.process===standard||row.process===sourced)return tr('配套采购 → 到货检验 → 零件备齐后装配|Supply → Inspect → Kit & fit')
  return tr('毛坯准备 → 机加工 → 尺寸复核 → 装配|Blank → Machine → Inspect → Fit')
}
export function exportProductBook(s,tr){
  const machine=s.excavator,names=machine?.names||parts
  const code=s.productDesk?projectCodes[s.designModel]:machine?.code||codeOf(s.unit)
  const revision=v=>{
    if(!s.productDesk)return s.revision
    const study=s.designBook.changes.get(v.id)?.study
    return study?revisionTag(study.p):''
  }
  download(code+'-'+(s.productDesk?'Design':s.revision)+'-BOM',[
    [s.productDesk||machine?'Model':'Order','Revision','Assembly','Group','Part','Description','Qty','Material','Dimensions mm','Design parameters','Route','Simulation'],
    ...names.flatMap((label,j)=>(machine?.groups[j]||assemblyBook(j,s.p)).map(v=>[code,revision(v),tr(label),tr(v.section),v.id,tr(v.label),v.qty,s.designBook?.changes.get(v.id)?.current.material||v.material,designSize(v,s.designBook),designSpec(v,s.designBook,tr),tr(v.process),tr('示例|Sample')]))])
}
export function PartsPanel(ctx){
  const {s,tr,set,edit,choose,inspectPart,pickPiece,prepare,trace}=ctx
  const {rows,piece:r,occurrence:i,scope}=s
  const machine=s.excavator,names=machine?.names||parts
  const orderView=!machine
  const activeScope=s.unitFocus&&scope===0?-1:scope
  const stats=r.outline&&profileStats(r),count=rows.reduce((sum,item)=>sum+item.qty,0)
  if(s.designDraft)return <DesignChange {...ctx}/>
  if(s.productDesk)return <DesignInspector {...ctx}/>
  const item=s.designBook?.changes.get(r.id)
  const study=item?.study?.row?item.study:null
  const revised=item?.modified&&r.outline
  const current=item?.current||r
  return <aside className="desk pieceDesk" hidden={s.fold}>
    <HudTitle s={s} set={set} tr={tr} title={tr('工单零件详情|Order part details')}/>
    <div className="scroll">
      <div className="bookHead"><button onClick={()=>choose(WHOLE)}><IconChevronLeft/>{tr(machine?'返回整机|Whole machine':'返回整机|Back to rig')}</button>
        <select value={s.selected} aria-label={tr('选择总成|Assembly')} onChange={e=>inspectPart(+e.target.value)}>
          {names.map((a,j)=><option key={j} value={j}>{tr(a)}</option>)}</select>
      </div>
      <div className="assemblyCount"><span>{rows.length} {tr('种图号|drawings')} · {count} {tr('件|parts')}</span><span>{tr(r.section)}</span></div>
      <div className="choices">{[machine?'全景|All':'全景|Rig','分组|Group','单件|Part','总成|Unit'].map((v,j)=>
        <button key={j} aria-pressed={j===activeScope} className={j===activeScope?'on':''}
          onClick={()=>j===0&&s.unitFocus?choose(WHOLE):set({scope:j,sequence:0,pausedDir:0,freeze:true,orbitActive:false})}>{tr(v)}</button>)}</div>
      <div className="partSummary">
        <div><strong>{tr(r.label)}</strong><code>{instanceId(r,i)}</code></div>
        <div><span>{r.material} · {tr(r.process)}</span><span>× {r.qty}</span></div>
        <div><code>{designSize(r,s.designBook)} mm</code>{(study||stats)&&<code>{(study?.weight??stats.kg).toFixed(1)} kg</code>}</div>
        <div className="pieceRoute">{detailRoute(r,tr)}</div>
        {orderView&&<button className="goPiece" onClick={ctx.stationForPiece}>
          {revised?tr('原工单切割|Original cut')+' · '+r.dims[2]+' mm':tr(r.outline?'跟随板件切割|Follow plate cutting':r.process===machined?'查看机械加工|Inspect machining':'查看装机位置|Show installation')}
          <code>{codeOf(s.unit)}</code><IconArrowRight/>
        </button>}
        <OccurrencePicker {...{s,tr,pickPiece}}/>
      </div>
      <PartActions {...ctx}/>
      {r.outline&&<details key={r.id} open={scope===2}>
        <summary>{tr('下料图与孔位|Drawing & bores')} · {current.dims[2]} mm</summary>
        <ProfileDrawing row={current} tr={tr}/>
        {current.holes.map(([x,y,d],j)=><div className="lineText" key={j}>Ø {d*2}<code>X {x}　Y {y}</code></div>)}
        {orderView&&!item&&r.id==='MM-SP'&&<>
          <Field field="length" caption={tr('侧板长度|Plate length')} min={4400} max={5500} step={10} p={s.p} edit={edit} unit="mm"/>
          <Field field="hole" caption={tr('近端孔心距左端|Near hole offset')} min={80} max={380} step={5} p={s.p} edit={edit} unit="mm"/>
        </>}
      </details>}
      {orderView&&<button className="traceLaunch" onClick={()=>ctx.material(r.index,r.id,i)}>{tr('物料追溯|Trace piece')} · {instanceId(r,i)} <IconArrowRight/></button>}
      <DesignList {...ctx}/>
      <p className="footnote">{tr('示例物料清单。尺寸、材料和装配位置未经实机校核。|Illustrative BOM. Sizes, materials and fits are unverified.')}</p>
    </div>
    {orderView&&<div className="deskFoot">
      {s.changed&&<div className="choices"><button onClick={ctx.restore}>{tr('撤销试改|Revert')}</button><button onClick={ctx.apply}>{tr('应用到本次模拟|Apply locally')}</button></div>}
      <button className="cta" onClick={()=>r.outline?prepare(r,i):trace(s.selected)}>
        {revised?tr('查看原工单套料|Order nesting')+' · '+r.dims[2]+' mm':r.outline?tr('进入套料设计|Design nest'):tr('追踪总成工单|Trace assembly')}<IconArrowRight/></button>
    </div>}
  </aside>
}
export function PartCaption({s,set,tr,choose,prepare,trace,stationForPiece}){
  const revised=s.designBook?.changes.get(s.piece.id)?.modified
  return <div className="designCaption pieceCaption">
    <div className="eyebrow"><i/>{s.productDesk?projectCodes[s.designModel]:s.excavator?.code||codeOf(s.unit)}　/　{tr(s.piece.section)}</div>
    <button onClick={()=>s.productDesk&&s.scope===2?choose(WHOLE):set({scope:s.scope===2?0:2,sequence:0,pausedDir:0})}><IconFocus2/>{s.scope===2?tr('返回全景|Show whole machine'):tr('单件查看|Isolate')}</button>
    {!s.productDesk&&!s.excavator&&<>{s.piece.outline?<button onClick={()=>prepare(s.piece,s.occurrence)}>{revised?tr('原工单套料|Order nesting')+' · '+s.piece.dims[2]+' mm':tr('套料设计|Nest plate')} <IconArrowRight/></button>:
      <button onClick={()=>trace(s.selected)}>{tr('工单追踪|Trace')}</button>}
    <button className="stationLink" onClick={stationForPiece}><span>{tr(parts[s.selected])}</span>{tr(stages[s.piece.outline?0:s.piece.process===machined?3:5])}</button></>}
    <button onClick={()=>choose(WHOLE)}>{tr('返回整机|Whole machine')}</button>
  </div>
}
