import {heldFor,beginChange,taskIntro,ComparisonBar,ImpactReport} from './DesignImpact'
import {techText} from './designPolicy'
import {pilotDrawing} from './batchOrders'
import {FrameBill} from './DepartmentDesk'
import {referencePlate} from './trialRequests'
import {TrialAction} from './TrialHandoff'
import React from 'react'
import {IconAdjustmentsHorizontal,IconArrowRight,IconBox,IconCheck,IconChevronDown,IconChevronLeft,IconChevronRight,IconDownload,IconHierarchy2,IconSearch,IconX} from '@tabler/icons-react'
import {done,sources,plateDrawing} from './engineeringProjects'
import {teethOf} from './partParameters'
import {designSize} from './workbench'
import {PlateView} from './DesignCheck'
import {profileStats} from './blankPlan'
import {HudTitle} from './Hud'
import './workbench.css'

export function OccurrencePicker({s,tr,pickPiece}){
  const {piece:r,occurrence:i}=s
  if(!r||r.qty<2)return null
  return <div className="occurrences">
    <span>{tr('装配位置|Occurrence')}</span>
    <button disabled={!i} aria-label={tr('上一件|Previous part')} onClick={()=>pickPiece(r.id,i-1)}><IconChevronLeft/></button>
    <select aria-label={tr('同号件序号|Copy number')} value={i} onChange={e=>pickPiece(r.id,+e.target.value)}>
      {r.positions.map((_,j)=><option key={j} value={j}>{j+1} / {r.qty}</option>)}
    </select>
    <button disabled={i===r.qty-1} aria-label={tr('下一件|Next part')} onClick={()=>pickPiece(r.id,i+1)}><IconChevronRight/></button>
  </div>
}

// One tree owns the full drawing list, search results and revision filter.
export function ProductTree({s,tr,set,inspectPart,choose,locateDrawing,pickPiece,download}){
  const {names,groups,order,name,changes,modified}=s.designBook
  const filtered=s.productDesk&&s.bomChangedOnly
  const drafts=s.productDesk&&s.designHolds&&!filtered&&!s.bomFilter
    ?[...changes.values()].filter(c=>c.base.id!==s.designDraft?.id&&heldFor(s,c)):[]
  const showAll=()=>set({bomFilter:'',bomChangedOnly:false})
  const query=(s.bomFilter||'').trim().toLowerCase()
  const matches=text=>text.toLowerCase().includes(query)
  const total=groups.reduce((n,group)=>n+group.length,0)
  let hits=0
  const branches=order.map(i=>{
    const rows=groups[i],active=s.drill&&s.selected===i
    const assemblyMatch=!query||matches(names[i])
    const list=rows.filter(row=>(!filtered||changes.get(row.id)?.modified)&&
      (assemblyMatch||matches([row.id,row.label,row.section,row.material].join(' '))))
    if(!list.length)return null
    hits+=list.length
    const expanded=active||!!query||filtered
    function openAssembly(){
      if(active&&!query&&!filtered)return choose(-1)
      if(s.productDesk&&(query||filtered))return locateDrawing(list[0],true)
      inspectPart(i)
      // Leave the narrow-screen drawer open until a drawing is selected.
      if(s.productDesk&&s.bomOpen)set({bomOpen:true})
    }
    return <section key={i} className="bomBranch">
      <button className="bomHead" aria-pressed={active} aria-expanded={expanded}
        data-state={s.spread===1?'open':s.spread?'moving':'ready'}
        onMouseEnter={()=>set({spotlight:i})} onMouseLeave={()=>set({spotlight:-1})}
        onClick={openAssembly}>
        {expanded?<IconChevronDown/>:<IconChevronRight/>}
        <span>{tr(names[i])}</span><code>{list.length}</code>
      </button>
      {expanded&&<div className="bomItems">
        {list.map((row,j)=>{
          const change=changes.get(row.id)
          return <React.Fragment key={row.id}>
            {list[j-1]?.section!==row.section&&<h4>{tr(row.section)}</h4>}
            <button className="bomRow" aria-pressed={active&&s.drawing===row.id}
              title={tr(row.label)+' · '+row.id+' · '+designSize(row,s.designBook)+' mm'}
              onClick={()=>locateDrawing(row)}>
              <span>{tr(row.label)}<code>{row.id}</code></span>
              {s.productDesk&&heldFor(s,change)&&<small className="diDraft">{tr('草稿|Draft')}</small>}
              {change?.modified&&<IconAdjustmentsHorizontal aria-label={tr('已变更|Modified')}/>}
              <small>×{row.qty}</small>
            </button>
          </React.Fragment>
        })}
      </div>}
    </section>
  })
  return <>
    <button className="openBom" aria-expanded={s.bomOpen} onClick={()=>set({bomOpen:!s.bomOpen})}>
      <IconHierarchy2/>{tr('物料清单|BOM')}<IconChevronDown/>
    </button>
    <aside className={'rigTree designTree'+(s.bomOpen?' showTree':'')} aria-label={tr('产品结构树|Product tree')}>
      <div className="bomTitle"><strong>{tr('设计物料清单|Design BOM')}</strong>
        <button aria-label={tr('导出整机物料清单|Export full BOM')} title={tr('导出整机物料清单|Export full BOM')} disabled={!!s.designDraft} onClick={download}><IconDownload/></button>
      </div>
      <label className="bomFind"><IconSearch/><input type="search" value={s.bomFilter||''}
        aria-label={tr('搜索物料清单|Search BOM')} placeholder={tr('名称、图号、材料|Name, ID, material')}
        onChange={e=>set({bomFilter:e.target.value})}/></label>
      <button className="bomRoot" onClick={()=>{choose(-1);set({bomFilter:'',bomChangedOnly:false,bomOpen:false})}}>
        <IconBox/>{tr(name)}<small>{query||filtered?hits+' / ':''}{total} {tr('种|types')}</small>
      </button>
      <div className="bomScroll">
        {!!drafts.length&&<div className="diContext">
          <small>{tr('暂存的设计草稿|Saved design drafts')}</small>
          {drafts.map(({base})=><button className="diAsk" key={base.id} onClick={()=>locateDrawing(base)}>
            {tr(base.label)} · {base.id}<IconChevronRight size={14}/>
          </button>)}
        </div>}
        {s.productDesk?.orderExploded&&!query&&!filtered&&<FrameBill i={s.designModel} tr={tr} reveal active={s.selected===0&&s.piece?.label?.startsWith('履带梁')?s.occurrence:null} selected={s.productDesk.kitPlate}
          focus={(j,k)=>{
            const beam=groups[0].find(row=>row.label.startsWith('履带梁'))
            if(beam){
              pickPiece(beam.id,j,0)
              set({productDesk:{...s.productDesk,kitPlate:k??null}})
            }
          }}/>}
        {branches}
        {!hits&&<div className="bomEmpty"><p className="footnote">{tr('没有匹配的图号或零件|No matching drawings or parts')}</p>
          <button onClick={showAll}>{tr('显示全部|Show all')}</button></div>}
      </div>
      {s.productDesk?<div className="bomTools">
        {s.drill&&<OccurrencePicker {...{s,tr,pickPiece}}/>}
        <button className="bomModified" aria-pressed={!!filtered} disabled={!modified.length&&!filtered}
          onClick={()=>set({bomChangedOnly:!filtered,bomFilter:''})}>
          <IconAdjustmentsHorizontal/>{tr('仅看已变更|Modified only')}<code>{modified.length}</code>{filtered&&<IconCheck/>}
        </button>
      </div>:<div className="bomLegend"><IconAdjustmentsHorizontal/>{tr('已变更图号 · 同号件同步|Modified drawing · all copies')}</div>}
    </aside>
  </>
}

export function DesignOverview({s,tr}){
  const {modified}=s.designBook
  const copies=modified.reduce((n,item)=>n+item.base.qty,0)
  return <div className="designOverview">
    <h3>{tr('设计变更|Design changes')}</h3>
    <div className="revisionSummary">
      <span>{tr('已变更图号|Modified drawings')}<b>{modified.length}</b></span>
      <span>{tr('涉及零件|Affected parts')}<b>{copies}</b></span>
    </div>
    <p>{tr('在设计物料清单或三维模型中选取零件，查看设计参数或发起变更。|Select a part in the BOM or 3D model to inspect its parameters or start a change.')}</p>
  </div>
}

function SavedParameters({item,tr}){
  const {fields,saved,original,modified}=item
  return <dl className="savedParameters">
    {fields.map(({name,unit},i)=>{
      const changed=modified&&saved[i]!==original[i]
      return <div key={name} className={changed?'altered':''}>
        <dt>{tr(name)}</dt>
        <dd>{changed&&<><del title={tr('原设计|Original')}>{original[i]}</del><IconArrowRight/></>}
          <b>{saved[i]}</b>{unit&&<small>{unit}</small>}
        </dd>
      </div>
    })}
  </dl>
}

// The drawing and parameter rows reflect confirmed values. Only the change
// editor uses the trial geometry. A plate need not have a task yet.
export function DesignInspector(ctx){
  const {s,tr,set,choose}=ctx
  const {piece,designBook,scope}=s
  const item=designBook.changes.get(piece.id)
  const {current,stock,study}=item
  const row=stock?(current.shape==='profile'?plateDrawing(current):current):null
  const plate=row&&(study||{row,model:designBook.model,L:row.dims[0],W:row.dims[1],thick:row.dims[2],
    holes:row.holes,outline:row.outline,weight:profileStats(row).kg})
  const pilot=s.productDesk?.orderExploded&&piece.label.startsWith('履带梁')
  const drawing=pilot&&s.productDesk.kitPlate!=null?pilotDrawing(s.designModel,s.occurrence||0,s.productDesk.kitPlate):null
  const mode=s.unitFocus&&scope===0?-1:scope
  return <aside className="desk pieceDesk designInspector" hidden={s.fold}>
    <HudTitle {...{s,tr,set}} title={tr(drawing?'试制板件核对|Pilot plate review':'零件设计|Part design')}/>
    <div className="scroll">
      {drawing&&<>
        <div className="changeTitle"><strong>{tr(drawing.label)}</strong><code>{drawing.id}</code></div>
        <PlateView tr={tr} bores={!!drawing.holes.length} r={{row:drawing,model:1,L:drawing.dims[0],W:drawing.dims[1],thick:drawing.dims[2],weight:profileStats(drawing).kg,...drawing}}/>
        <div className="partMaterial"><span>{drawing.material} · {drawing.dims[2]} mm</span><span>{tr('试制梁段 · 展开尺寸|Pilot section · Flat size')}</span></div>
      </>}
      {pilot&&<p className="footnote">{tr('三维模型定位标准外购履带梁。MX-03 仅试制其中的箱形梁段，单独核对板件图。|The model locates the standard purchased frame. MX-03 trials only its box section, with separate blank drawings.')}</p>}
      <div className="changeTitle"><strong>{tr(piece.label)}</strong><code>{piece.id}</code></div>
      <div className="partContext"><span>{tr(designBook.names[s.selected])}</span><span>{tr(piece.section)}</span></div>
      {!drawing&&taskIntro(s,item,tr)}
      {!drawing&&(plate?<PlateView r={plate} tr={tr} bores/>:<PartComparison item={item} tr={tr} readOnly/>)}
      <div className="choices" role="group" aria-label={tr('模型视图|Model view')}>
        {['全景|All','分组|Group','单件|Part','总成|Unit'].map((label,j)=>
          <button key={j} aria-pressed={j===mode} className={j===mode?'on':''}
            onClick={()=>j===0?choose(-1):set({scope:j,sequence:0,pausedDir:0,freeze:true,orbitActive:false})}>{tr(label)}</button>)}
      </div>
      <div className="partMaterial">
        <span>{current.material} · {tr(piece.process)}</span><span>× {piece.qty}</span>
        {plate&&<span>{tr('单件|Each')} {plate.weight.toFixed(1)} kg</span>}
      </div>
      {!drawing&&<PartActions {...ctx}/>}
      {stock&&<TrialAction ctx={ctx} from={0} r={study||referencePlate(designBook.model,item.base,s.p)}/>}
      {!drawing&&piece.qty>1&&<p className="footnote">{tr(`确认变更后，全部 ${piece.qty} 件同号零件同步更新。|Confirming updates all ${piece.qty} copies of this part.`)}</p>}
    </div>
  </aside>
}

export function DesignList({s,tr,locateDrawing,inspectPart,set}){
  const {studies,changes}=s.designBook
  const revised=studies.filter(r=>changes.get(r.part?.id)?.modified)
  const shortcuts=studies.filter(r=>!r.p.extraDrawing&&!revised.includes(r))
  const examples=s.excavator?['自润滑轴套','斗齿','液压软管']:['铰点销轴','回转齿圈','回转连接螺栓']
  const all=[...changes.values()]
  const exampleRows=examples.map(name=>all.find(c=>c.base.label.startsWith(name+'|'))).filter(c=>c&&!c.study)
  function link(r){
    const {row,part}=r
    const item=changes.get(part?.id)
    const label=row&&!r.model&&!r.p.extraDrawing?tr(r.name)+' · '+tr(row.label):tr(r.name)
    return <button key={r.key} onClick={()=>{
      if(part)locateDrawing(part)
      else {inspectPart(r.index);set({sequence:0,pausedDir:0,explode:1,spread:1,unitFocus:true,freeze:true,fold:false})}
    }}>
      <span>{label}</span>
      <small className={item?.modified?'revised':''}>{item?.modified?part.id:row?r.thick+' mm':tr(sources[r.source])}</small>
      <IconChevronRight/>
    </button>
  }
  return <div className="configurationList">
    <h3>{tr('产品配置与设计变更|Configuration & changes')}</h3>
    <p className="specIntro">{tr('在物料清单中选择任意零件，即可修改设计参数。|Select any part in the BOM to edit its design.')}</p>
    {!!revised.length&&<><h4>{tr('已变更|Modified')} · {revised.length}</h4>{revised.map(link)}</>}
    <h4>{tr('常用零件|Quick access')}</h4>
    {exampleRows.map(c=><button key={c.base.id} onClick={()=>locateDrawing(c.base)}>
      <span>{tr(c.base.label)}</span><small>{c.fields.length} {tr('项参数|parameters')}</small><IconChevronRight/>
    </button>)}
    {shortcuts.map(link)}
  </div>
}

export function PartActions({s,set,tr,issueDrawing}){
  const {designBook:book,piece}=s
  const item=book?.changes.get(piece.id)
  if(!item)return null
  const {study,kind,saved,original,stock,selection,modified,fields}=item
  const supply=!study&&book.studies.find(r=>!r.part&&r.index===s.selected)
  const task=study||supply
  const action=task?.source===2?'核对外购要求|Check purchasing spec':
    !s.productDesk?'签发至工艺工装部|Send to Process':
    task?.row?'核对图纸|Check drawing':'核对加工尺寸|Check dimensions'
  const held=heldFor(s,item)
  const start=()=>beginChange(s,item,set,held)
  return <div className="partActions">
    <div className="actionMeta">
      <span>{tr(kind)} · {selection?tr('规格选型|Selection'):tr('设计参数|Dimensions')}</span>
      {study&&<small>{tr(done(study.p,0)?'已签发|Issued':modified?'已变更 · 待签发|Changed · Pending':'待签发|Pending')}</small>}
    </div>
    {s.productDesk?<SavedParameters {...{item,tr}}/>:<div className="specChips">{fields.map(({name},i)=><span key={name} className={saved[i]!==original[i]?'altered':''}>
      {tr(name)} <b>{saved[i]}</b>{fields[i].unit&&<small> mm</small>}</span>)}</div>}
    {s.productDesk&&<p className="diSpec">{techText(item.base,item.savedTech,tr)}</p>}
    <button className="changeStart"  onClick={start}>
      <IconAdjustmentsHorizontal/>{tr(held?'继续编辑草稿|Resume draft':'发起设计变更|Start design change')}<IconChevronRight/></button>
    {supply&&<p>{tr('总成配套方式|Assembly supply')} · {tr(supply.name)} · {tr(sources[supply.source])}</p>}
    {task&&!done(task.p,0)&&<button className="issueDrawing" onClick={()=>issueDrawing(task)}>{s.productDesk&&<small>{tr('产品研发部|Product R&D')}</small>}{tr(action)}<IconArrowRight/></button>}
  </div>
}

function PlateComparison({tr,study,proposed}){
  const {L,W,outline,holes}=proposed
  // Rig drawings use top-left coordinates. Excavator drawing coordinates
  // start at the bottom left, so mirror their Y axis for the SVG only.
  const k=Math.min(176/L,108/W),ky=study.model?-k:k
  const x=106-L*k/2,y=72-W*ky/2
  const factor=48/Math.max(study.thick,proposed.thick)
  const change=proposed.thick!==study.thick
  return <svg className="changeDrawing" viewBox="0 0 344 162" aria-label={tr('板件轮廓与厚度对比|Profile and thickness comparison')} role="img">
    <defs><pattern id="changeGrid" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M16 0H0V16" fill="none" stroke="#6bb1ce" strokeOpacity=".11"/></pattern></defs>
    <rect width="344" height="162" fill="url(#changeGrid)"/>
    <g transform={'translate('+x+','+y+') scale('+k+','+ky+')'} stroke="#85e7fc" strokeWidth={1.2/k}>
      <polygon points={outline.join(' ')} fill="#184359"/>
      {holes.map(([a,b,r],i)=><circle key={i} cx={a} cy={b} r={r} fill="#091724"/>)}
    </g>
    <path d="M211 14V148" stroke="#375569" strokeDasharray="3 4"/>
    <g fill="#9db8ca" fontSize="11" textAnchor="middle">
      <text x="106" y="148">{L} × {W} mm</text>
      <text x="275" y="148">{tr('厚度对比|Thickness')}</text>
      {[study,proposed].map((r,i)=>{
        const tone=i&&change?'#ffcc73':'#83d5eb',a=242+65*i,w=r.thick*factor
        return <g key={i}><rect x={a-w/2} y="34" width={w} height="72" rx="1" fill={tone} fillOpacity=".23" stroke={tone}/>
          <text x={a} y="22">{tr(i?'方案|Trial':'当前|Current')}</text><text x={a} y="124" fill={tone}>{r.thick} mm</text></g>
      })}
    </g>
  </svg>
}
// Orthographic comparison in drawing coordinates. Keep the same scale for
// both outlines so a fit change remains legible when the camera recentres.
export function PartComparison({item,tr,readOnly=false}){
  const {current,preview,changed}=item
  const {shape}=current
  const isBox=shape==='box'||shape==='profile',line=shape==='hose'||shape==='rope'
  const size=({dims:[a,b,c]})=>isBox?[a,b,c]:line?[b,c||a,a]:[b,a,a]
  const [x,y,z]=size(preview),old=size(current)
  const width=Math.max(x,old[0]),height=Math.max(y,old[1]),depth=Math.max(z,old[2])
  const k=Math.min(184/width,89/height),side=line?80/depth:Math.min(80/depth,89/height)
  function views(row,trial){
    const [l,h,d]=size(row),w=l*k,v=h*k,u=d*side,v2=h*side
    const bore=row.dims[2],hex=shape==='hex'
    const points=row.points?.map(([a,b])=>[a*k,-b*k])
    const path=row.path?.map(([a,b])=>[a*k,-b*k])
    const teeth=teethOf(row)
    const gear=teeth&&Array.from({length:teeth*4},(_,j)=>{
      const r=(j%4===1||j%4===2?.5:.45)*u,angle=j*Math.PI/(2*teeth)
      return [Math.cos(angle)*r,Math.sin(angle)*r]
    })
    const color=trial&&changed?'#ffca79':'#83dcf1'
    const polygon=Array.from({length:6},(_,j)=>[Math.cos(Math.PI*j/3)*u/2,Math.sin(Math.PI*j/3)*u/2])
    return <g stroke={color} strokeWidth={trial?1.4:1} strokeDasharray={trial?'':'4 3'} fill={color} fillOpacity={trial?.13:0} opacity={trial?1:.8}>
      <g transform="translate(106 73)">
        {points?<polygon points={points.join(' ')}/>:path?<polyline points={path.join(' ')} fill="none" strokeWidth={Math.max(2,d*k)} strokeLinejoin="round"/>:
          <rect x={-w/2} y={-v/2} width={w} height={v} rx={Math.min(3,v/3)}/>}
        {!line&&!isBox&&bore&&[-1,1].map(sign=><path key={sign} d={'M'+(-w/2)+' '+sign*bore*k/2+'h'+w} strokeDasharray="4 3"/>)}
      </g>
      <g transform="translate(276 73)">
        {isBox?<rect x={-u/2} y={-v2/2} width={u} height={v2} rx="1"/>:
          gear?<polygon points={gear.join(' ')}/>:hex?<polygon points={polygon.join(' ')}/>:<circle r={Math.min(41,u/2)}/>}
        {!line&&!isBox&&bore&&<circle r={bore*side/2} fill="#091828" fillOpacity={trial?1:0}/>}
      </g>
    </g>
  }
  return <svg className="changeDrawing" viewBox="0 0 344 162" role="img" aria-label={tr(readOnly?'零件尺寸示意|Part dimensions':'规格对比示意|Dimension comparison')}>
    <defs><pattern id="specGrid" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M16 0H0V16" fill="none" stroke="#6bb1ce" strokeOpacity=".12"/></pattern></defs>
    <rect width="344" height="162" fill="url(#specGrid)"/>
    <path d="M211 14V148M8 73H336M276 22V124" stroke="#375569" strokeDasharray="3 4"/>
    {views(preview,true)}{changed&&views(current,false)}
    <g fill="#adcfdd" fontSize="11" textAnchor="middle">
      <text x="106" y="146">{x}{isBox||shape==='hose'?' × '+y:''} mm</text>
      <text x="276" y="146">{isBox?z:'Ø'+z+(!line&&preview.dims[2]?' / Ø'+preview.dims[2]:'')} mm</text>
    </g>
  </svg>
}

export function DesignChange({s,tr,set,confirmDesign}){
  const item=s.designBook.changes.get(s.drawing)
  const {base,metrics:study,proposed,fields,kind,stock,selection,saved,original,values,changed,error}=item
  const draft=s.designDraft
  const cancel=()=>set({designDraft:null,discardDraft:true,scope:draft.scope})
  const apply=next=>set({designDraft:{...draft,dirty:true,values:next}})
  const replace=(i,v)=>apply(values.map((n,j)=>j===i?v:n))
  const same=arr=>arr.every((n,i)=>n===values[i])
  const thicker=original.map((n,i)=>i===2?n+2:n)
  const delta=stock?(proposed.weight-study.weight)*base.qty:0
  const count=values.filter((n,i)=>n!==saved[i]).length+item.tech.filter((v,i)=>v!==item.savedTech[i]).length
  const impact=teethOf(base)?'复核齿距、啮合间隙和安装孔位。|Review pitch, meshing clearance and mounting holes.':
    base.shape==='hose'?'复核接头规格、弯曲半径和运动余量。|Check fittings, bend radius and travel.':
    base.shape==='rope'?'复核卷筒容绳量和滑轮绳槽。|Check drum capacity and sheave grooves.':
    base.shape==='hex'||base.sides===6?'复核螺纹规格、连接厚度和工具空间。|Check thread, joint thickness and tool clearance.':
    base.shape==='profile'||base.shape==='box'?'复核安装空间、连接位置和相邻件间隙。|Check mounting envelope, seats and clearance.':
    /马达/.test(base.label)?'复核安装法兰、输出轴和油口位置。|Review flange, output shaft and port locations.':
    '复核轴孔配合、装配间隙和轴向定位。|Review fits, clearance and axial location.'
  return <aside className="desk pieceDesk changePanel" hidden={s.fold}>
    <HudTitle {...{s,tr,set}} title={tr('设计变更预览|Design change preview')}/>
    <div className="scroll">
      <div className="changeTitle"><strong>{tr(base.label)}</strong><code>{base.id}</code></div>
      <div className="specMeta"><span>{tr(kind)} · {tr(selection?'规格选型|Selection':'尺寸设计|Dimensions')}</span>
        <span>{tr('同号件|Copies')} × {base.qty}</span></div>
      {stock?<PlateComparison {...{tr,study,proposed}}/>:<PartComparison {...{item,tr}}/>}
      <ComparisonBar {...{s,tr,set,item}}/>
      <div className="specEditor">
        <div className="specLine specHeader"><span>{tr('参数|Parameter')}</span><span>{tr('当前|Current')}</span><span>{tr('方案|Trial')}</span></div>
        {fields.map(({name,min,max,step,unit},i)=>{
          const n=values[i],value=n===''?saved[i]:n
          const invalid=!Number.isInteger(n)||n<min||n>max
          const shift=sign=>replace(i,Math.min(max,Math.max(min,Math.round(value+sign*step))))
          return <div className={'specLine'+(n!==saved[i]?' diff':'')} key={name}>
            <label htmlFor={'parameter-'+i}>{tr(name)}<small>{min} – {max} {unit}</small></label>
            <code>{saved[i]}</code>
            <div className="specInput">
              <button aria-label={tr('减小|Decrease')+' '+tr(name)} disabled={value<=min} onClick={()=>shift(-1)}>−</button>
              <input type="number" min={min} max={max} step={1} inputMode="numeric" aria-label={tr(name)} id={'parameter-'+i}
                aria-invalid={invalid} value={n} onChange={e=>replace(i,e.target.value===''?'':Number(e.target.value))}/>
              <button aria-label={tr('增大|Increase')+' '+tr(name)} disabled={value>=max} onClick={()=>shift(1)}>+</button>
            </div>
          </div>
        })}
      </div>
      <div className="specTools">
        <button onClick={()=>apply(original)} aria-pressed={same(original)}>{tr('原设计|Original')}</button>
        {stock&&<button onClick={()=>replace(2,thicker[2])} aria-pressed={values[2]===thicker[2]}>{tr('加厚 2 mm|Add 2 mm')}</button>}
        <button disabled={same(saved)&&!changed} onClick={()=>set({designDraft:{...draft,values:saved,tech:item.savedTech,dirty:false}})}>{tr('重置本次调整|Reset trial')}</button>
      </div>
      {error?<p className="specError" role="alert">{tr(error)}</p>:
        <div className="specStatus" role="status">{changed?<>{tr('已调整|Changed')} {count} {tr('项 · 将同步更新|fields · updates')} {base.qty} {tr('件|copies')}</>:tr('输入数值或点击 ± 调整参数|Enter a value or use ± to adjust')}</div>}
      {stock&&!error?<div className="changeStats">
        {[
          ['单件理论质量|Unit mass',r=>r.weight.toFixed(1)+' kg'],
          ['单件切割估时|Cut estimate',r=>r.cut+' s'],
          ['单件焊接估时|Weld estimate',r=>r.weld+' s']
        ].map(([label,read])=><div key={label}><span>{tr(label)}</span><code>{read(study)}</code><IconArrowRight/><b>{read(proposed)}</b></div>)}
      </div>:null}
      <div className="impactRows">
        {stock&&!error?<p><b>{tr('装配影响|Assembly')}</b>{delta>0?'+':''}{delta.toFixed(1)} kg · {tr('复核孔位、套料和装配间隙。|Check bores, nesting and clearance.')}</p>:
          !stock&&<p><b>{tr(selection?'选型复核|Selection':'装配复核|Fit check')}</b>{tr(impact)}</p>}
      </div>
      {!error&&<ImpactReport {...{item,s,tr}}/>}
      <p className="footnote">{tr('参数范围仅用于模拟。确认后更新设计清单，并在工程任务中核对。|Illustrative ranges. Confirmation updates the BOM for engineering checks.')}</p>
    </div>
    <div className="deskFoot"><button onClick={cancel}><IconX/>{tr('取消|Cancel')}</button>
      <button disabled={!draft.dirty} onClick={()=>set({designDraft:null,scope:draft.scope})}>{tr('暂存|Save draft')}</button>
      <button className="cta" disabled={!changed||!!error} onClick={confirmDesign}><IconCheck/>{tr('确认变更|Confirm change')}</button></div>
  </aside>
}
