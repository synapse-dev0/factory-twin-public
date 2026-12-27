import {ProgramPreview} from './EngineeringExchange'
import {offerCut,programSpec} from './engineeringExchange'
import React from 'react'
import {IconArrowRight,IconArrowLeft,IconPlayerPlayFilled,IconPlayerPauseFilled,IconDownload,IconRotateClockwise,IconFocus2,IconZoomIn,IconZoomOut,IconCheck,IconAlertTriangle} from '@tabler/icons-react'
import {HudTitle} from './Hud'
import {Field} from './Desk'
import {download,ProfileDrawing} from './PartsPanel'
import {CutTrial} from './LoadPanel'
import {problem,place,sheets} from './blankPlan'
import {parts} from './simulation'
import {codeOf} from './horizon'

const stepName=(tr,k)=>k===2?tr('外轮廓|Profile'):tr('内孔|Bore')+' '+(k+1)
const one=v=>v.toFixed(1)
const mm=v=>Math.round(v)+' mm'
function selection(ctx){
  const {s,tr}=ctx,{batch:b,board,active}=s
  const warn=b.missing.length?tr('未排入|Unplaced')+' '+b.missing.length+' · '+b.missing[0]:
    b.issues.length?b.issues[0].id+' · '+tr(b.issues[0].error):''
  const elapsed=s.scrub*(board?.path.seconds||0)
  const step=board?.path.steps.find(v=>elapsed<v.end)||board?.path.steps.at(-1)
  function move(x,y,angle){
    if(!active)return
    const a=place(active.row,active.i,Math.round(x),Math.round(y),angle)
    const error=problem(a,board.items,b.w,b.h,b.edge,b.gap)
    if(error)return ctx.set({nestError:error,nestPlay:false})
    ctx.configure({moves:{...s.nest.moves,[a.id]:{x:a.x,y:a.y,angle}}})
  }
  return {warn,step,elapsed,move}
}
function writeList(s,tr){
  const list=[['Order','Revision','Stock mm','Material','Thickness mm','Sheet','Part','Name','X mm','Y mm','Angle','Step','Contour','Start X','Start Y','Length mm','Elapsed s','Simulation']]
  for(const b of s.batch.boards)for(const [i,step] of b.path.steps.entries()){
    const a=b.items.find(v=>v.id===step.id)
    list.push([codeOf(s.unit),s.revision,s.batch.w+' × '+s.batch.h,a.row.material,a.row.dims[2],b.n+1,a.id,tr(a.row.label),a.x,a.y,a.angle,i+1,stepName(tr,step.idx),...step.start,one(step.length),one(step.end),tr('模拟清单，非机床程序|Simulation only')])
  }
  download(codeOf(s.unit)+'-'+s.blank.id+'-'+s.revision,list)
}
function Course({s,tr,set}){
  const {board}=s
  const {step,elapsed}=selection({s,tr})
  if(!step)return null
  return <div className="cutCourse">
    <button aria-label={tr(s.nestPlay?'暂停刀路|Pause toolpath':'播放刀路|Play toolpath')} onClick={()=>set({nestPlay:!s.nestPlay,scrub:s.scrub>=1?0:s.scrub})}>
      {s.nestPlay?<IconPlayerPauseFilled/>:<IconPlayerPlayFilled/>}</button>
    <span><code>{step.id}</code> {tr(elapsed<step.begin+step.rapid/600?'空移|Travel':elapsed<step.begin+step.rapid/600+2?'穿孔|Pierce':s.scrub>=1?'完成|Done':step.idx===2?'外轮廓|Profile':'内孔|Bore')}</span>
    <input aria-label={tr('整板刀路进度|Sheet path progress')} type="range" min="0" max="1" step=".0001" value={s.scrub} onChange={e=>set({nestPlay:false,scrub:+e.target.value})} style={{'--value':s.scrub*100+'%'}}/>
    <code>{Math.round(elapsed)} / {Math.round(board.path.seconds)} s</code>
  </div>
}
function dot(step,elapsed){
  const {rapid,start,from,idx,begin,end}=step
  const r=Math.min(1,(elapsed-begin)*600/(rapid||1))
  if(r<1)return from.map((v,i)=>v+(start[i]-v)*r)
  const f=Math.max(0,1-(end-elapsed)/(end-begin-rapid/600-2))
  if(idx<2){
    const radius=step.length/(Math.PI*2)
    return [start[0]+radius*(Math.cos(f*2*Math.PI)-1),start[1]+radius*Math.sin(f*2*Math.PI)]
  }
  let left=f*step.length
  const pts=step.vertices
  for(let j=0;j<pts.length;j++){
    const [x,y]=pts[j],[u,v]=pts[(j+1)%pts.length],d=Math.hypot(x-u,y-v)
    if(left<=d)return [x+(u-x)*left/d,y+(v-y)*left/d]
    left-=d
  }
  return start
}
export function BlankBoard(ctx){
  const {s,tr,set,pickBlank,fromNest}=ctx
  const {board,batch:b,active,blank}=s,{w,h}=b
  const {warn,step,elapsed}=selection(ctx)
  const path=board?.path,z=s.boardZoom,m=w*.056
  const zoom=(n)=>set({boardZoom:Math.max(1,Math.min(5,n))})
  const W=(w+2*m)/z,H=(h+2*m)/z
  const fit=(a,l,max)=>Math.min(max+m-l,Math.max(-m,a-l/2))
  const origin=[fit(active?active.x+active.w/2:w/2,W,w),fit(active?active.y+active.h/2:h/2,H,h)]
  const font=w/59,tip=step&&dot(step,elapsed)
  function begin(e,a){
    if(e.button!==0)return
    const node=e.currentTarget,svg=node.ownerSVGElement
    const coords=ev=>new DOMPoint(ev.clientX,ev.clientY).matrixTransform(svg.getScreenCTM().inverse())
    const start=coords(e)
    let x=0,y=0,dragged=false
    node.setPointerCapture(e.pointerId)
    function drag(ev){
      const q=coords(ev)
      x=Math.round((q.x-start.x)/5)*5;y=Math.round((q.y-start.y)/5)*5
      if(Math.abs(x)+Math.abs(y)<10&&!dragged)return
      dragged=true
      node.setAttribute('transform','translate('+x+' '+y+')')
      const candidate=place(a.row,a.i,a.x+x,a.y+y,a.angle)
      node.classList.toggle('blocked',!!problem(candidate,board.items,b.w,b.h,b.edge,b.gap))
    }
    function finish(ev){
      node.removeAttribute('transform');node.classList.remove('blocked')
      node.removeEventListener('pointermove',drag);node.removeEventListener('pointerup',finish);node.removeEventListener('pointercancel',finish)
      if(ev.type==='pointercancel')return
      pickBlank(a)
      if(dragged)selection({...ctx,s:{...s,active:a}}).move(a.x+x,a.y+y,a.angle)
    }
    node.addEventListener('pointermove',drag);node.addEventListener('pointerup',finish);node.addEventListener('pointercancel',finish)
  }
  return <section className="blankBoard" aria-label={tr('整板套料设计|Sheet design')}>
    <div className="blankTop">
      <button onClick={fromNest}><IconArrowLeft/>{tr(parts[blank.index])}</button>
      <strong>{blank.material}　{w} × {h} × {blank.dims[2]} mm</strong>
      <div className="zoomKeys">
        <button title={tr('缩小|Zoom out')} disabled={z===1} onClick={()=>zoom(z/1.45)}><IconZoomOut/></button>
        <button title={tr('整板|Fit sheet')} onClick={()=>zoom(1)}><IconFocus2/></button>
        <button title={tr('放大所选位置|Zoom to selection')} disabled={z===5} onClick={()=>zoom(z*1.45)}><IconZoomIn/></button>
      </div>
    </div>
    {board?<><div className="sheetCaption">
      <span>{tr('板号|Sheet')} {board.n+1}/{b.boards.length}</span>
      <span>{tr('净利用率|Net yield')} <b>{one(board.yield)}%</b></span>
      <span>{tr('右侧整幅余料|Right remnant')} <b>{board.strip} mm</b></span>
    </div>
    <svg className="plateCanvas" viewBox={[...origin,W,H].join(' ')}>
      <defs>
        <pattern id="steelGrid" width="250" height="250" patternUnits="userSpaceOnUse">
          <rect width="250" height="250" fill="#1c303b"/><path d="M0 250V0H250" stroke="#304954" strokeWidth="6"/>
        </pattern>
        <pattern id="offcut" width="73" height="73" patternUnits="userSpaceOnUse" patternTransform="rotate(36)">
          <rect width="73" height="73" fill="#1b3b3d"/><path d="M0 0V73" stroke="#38665e" strokeWidth="12"/>
        </pattern>
      </defs>
      <rect width={w} height={h} fill="url(#steelGrid)" stroke="#bcd9db" strokeWidth={font*.065}/>
      <rect width={board.strip} height={h} x={w-board.strip} fill="url(#offcut)"/>
      <rect x={b.edge} y={b.edge} width={w-2*b.edge} height={h-2*b.edge} fill="none" stroke="#efbc73" strokeDasharray="34 26" strokeWidth={font*.055}/>
      <g fill="#c1d7dd" fontSize={font} textAnchor="middle">
        <text x={w/2} y={-m*.32}>{w}　→</text><text transform={'translate('+(-m*.36)+' '+h/2+') rotate(-90)'}>{h}</text>
        <text x={w/2} y={h+m*.59}>{tr('板边余量|Margin')} {s.p.edge}　·　{tr('净间距|Gap')} {s.p.gap}　·　{tr('割缝|Kerf')} {s.nest.kerf} mm</text>
        {board.strip>font*1.7&&<text fill="#ace9d6" transform={'translate('+(w-board.strip/2)+' '+h/2+') rotate(-90)'}>{tr('余料|Offcut')}　{board.strip} × {h}</text>}
      </g>
      {board.items.map(a=>{
        const current=a.id===active?.id
        const label=a.id,small=Math.min(a.w,a.h),long=Math.max(a.w,a.h)
        return <g key={a.id} className={'blankItem'+(current?' chosen':'')} role="button" tabIndex={0} aria-label={a.id+' '+tr(a.row.label)}
          onPointerDown={e=>begin(e,a)} onKeyDown={e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();pickBlank(a)}}}>
          <title>{a.id+' · '+tr(a.row.label)+' · '+a.angle+'°'}</title>
          <polygon points={a.poly.join(' ')} strokeWidth={font*.054}/>
          {a.holes.map(([x,y,r],j)=><circle key={j} cx={x} cy={y} r={r} fill="#09151b"/>)}
          <text transform={'translate('+(a.x+a.w*.5)+' '+(a.y+a.h*.53)+') rotate('+(a.w<a.h?-90:0)+')'} textAnchor="middle" dominantBaseline="middle"
            fontSize={Math.min(font*1.18,small*.35,long*.109)}>{label}</text>
        </g>
      })}
      {s.scrub>0&&<g pointerEvents="none" fill="none" strokeWidth={font*.109}>
        {path.steps.map((v,j)=>v.begin<=elapsed&&<g key={j}>
          <path d={'M'+v.from+'L'+v.start} stroke="#e9b35b" strokeDasharray="38 36" opacity=".77"/>
          <path d={v.d} stroke="#fff4bc" pathLength="1" strokeDasharray="1" strokeDashoffset={Math.min(1,Math.max(0,(v.end-elapsed)/(v.end-v.begin-v.rapid/600-2)))}/>
        </g>)}
        {tip&&<circle cx={tip[0]} cy={tip[1]} r={font*.38} stroke="#fff3c6" fill="#ff9a45"/>}
      </g>}
    </svg>
    <div className="boardMeta">
      <span><i/>{active?.id}　{active?tr(active.row.label):''}</span>
      <span>{s.nestError?tr(s.nestError):warn||tr('点选板件 · 拖动微调 · 橙色虚线为板边限制|Select or drag a blank · Amber marks the margin')}</span>
    </div>
    {b.valid&&<Course {...ctx}/>}</>:<div className="blankEmpty">{warn}　{tr('请更换板材规格|Choose larger stock')}</div>}
  </section>
}
export function BlankDesk(ctx){
  const {s,tr,set,configure,prepare,edit,pickBlank,cutBlank}=ctx
  const offer=ctx.engineering?.ncOffer
  const sent=offer&&offer.cfg===s.nest&&offer.part===s.blank.id&&offer.spec===programSpec(s.p)
  const {nest:c,batch:b,board,active:a,blank,otherBatch:alt}=s
  const {warn,move}=selection(ctx)
  const trials=c.compact?[alt,b]:[b,alt]
  const alternatives=['顺序平排|Row layout','保留整幅余料|Preserve strip']
  const config=patch=>configure({...patch,moves:{}})
  const group=s.plates.filter(r=>r.index===blank.index)
  const changes=Object.keys(c.moves).length
  const adjust=(row,n)=>{
    if(n<1||n>20)return
    config({counts:{...c.counts,[row.id]:n}})
  }
  return <aside className="desk blankDesk" hidden={s.fold}>
    <HudTitle title={tr('套料设计与编程|Nesting & paths')} s={s} set={set} tr={tr}/>
    <div className="scroll">
      <div className="sub">{codeOf(s.unit)}　{tr('板件任务|Plate order')}<code>{b.qty} {tr('件|pcs')} · {b.boards.length} {tr('张|sheets')}</code></div>
      <div className="blankChoice">
        <select value={blank.index} onChange={e=>prepare(s.plates.find(r=>r.index===+e.target.value))} aria-label={tr('板件所属总成|Parent assembly')}>
          {[3,4,5,6].map(j=><option key={j} value={j}>{tr(parts[j])}</option>)}
        </select>
        <select value={blank.id} onChange={e=>prepare(group.find(r=>r.id===e.target.value))} aria-label={tr('选择板件|Plate type')}>
          {group.map(v=><option key={v.id} value={v.id}>{tr(v.label)} · t{v.dims[2]}</option>)}
        </select>
      </div>
      <div className="blankChoice">
        <select value={c.stock} aria-label={tr('原板尺寸|Stock size')} onChange={e=>config({stock:+e.target.value})}>
          {sheets.map(([x,y],j)=><option key={j} value={j}>{x} × {y}</option>)}
        </select>
        <select aria-label={tr('套数|Kits')} value={c.sets} onChange={e=>config({sets:+e.target.value,counts:{}})}>
          {[1,2,3,4].map(n=><option key={n} value={n}>{n} {tr('套|kits')} · {blank.material}</option>)}
        </select>
      </div>
      <div className="choices batchMode">
        <button className={!c.solo?'on':''} onClick={()=>config({solo:false})}>{tr('同材同厚混排|Mix matching blanks')}</button>
        <button className={c.solo?'on':''} onClick={()=>config({solo:true})}>{tr('仅排当前图号|This ID only')}</button>
      </div>
      <div className="strategy">{trials.map((v,i)=><button key={i} aria-pressed={+c.compact===i} onClick={()=>config({compact:!!i})}>
        <span>{tr(alternatives[i])}</span><b>{mm(v.boards[0]?.strip||0)}</b>
        <small>{tr('首张右侧|First strip')} · {one(v.yield)}%</small>
      </button>)}</div>
      <CutTrial ctx={ctx}/>
      {b.boards.length>1&&<div className="sheetPages">{b.boards.map(v=><button key={v.n} aria-pressed={board===v} onClick={()=>pickBlank(v.items[0])}>{tr('板|Sheet')} {v.n+1} · {v.items.length}</button>)}</div>}
      {warn&&<div className="notice warn"><IconAlertTriangle/>{warn}</div>}
      {s.nestError&&<div className="notice warn"><IconAlertTriangle/>{tr(s.nestError)}</div>}
      {a&&<div className="partSummary">
        <div><strong>{tr(a.row.label)}</strong><code>{a.id}</code></div>
        <div><code>X {a.x}　Y {a.y}　{a.angle}°</code><button onClick={()=>move(a.x,a.y,(a.angle+(c.lock?180:90))%360)}>
          <IconRotateClockwise/>{c.lock?'180°':'90°'}</button></div>
        <div className="nudge"><span>{tr('微调|Nudge')} 5 mm</span>{[[0,-5,'↑'],[-5,0,'←'],[5,0,'→'],[0,5,'↓']].map(([x,y,key])=><button key={key} onClick={()=>move(a.x+x,a.y+y,a.angle)}>{key}</button>)}</div>
        <details><summary>{tr('下料图与工件尺寸|Blank drawing')} · {a.row.size}</summary><ProfileDrawing row={a.row} tr={tr}/></details>
      </div>}
      {!s.ncDesk&&a&&<button className="traceLaunch" onClick={()=>ctx.material(a.row.index,a.row.id,a.i)}>{tr('追溯原板与工单|Sheet & rig trace')} · {a.id}<IconArrowRight/></button>}
      <details open>
        <summary>{tr(c.solo?'当前图号|Selected ID':'同材同厚板件|Matching blanks')} · {blank.material} / {blank.dims[2]} mm</summary>
        {b.rows.map(row=><div className="stockRow" key={row.id}>
          <button onClick={()=>prepare(row)} className={row.id===blank.id?'accent':''}><code>{row.id}</code>{tr(row.label)}</button>
          <button disabled={(c.counts[row.id]??row.qty*c.sets)<=1} onClick={()=>adjust(row,(c.counts[row.id]??row.qty*c.sets)-1)}>−</button>
          <code>{c.counts[row.id]??row.qty*c.sets}</code>
          <button disabled={(c.counts[row.id]??row.qty*c.sets)>=20} onClick={()=>adjust(row,(c.counts[row.id]??row.qty*c.sets)+1)}>+</button>
        </div>)}
      </details>
      <details>
        <summary>{tr('间距、割缝与轧向|Clearance, kerf & grain')}</summary>
        <Field p={s.p} edit={edit} field="gap" caption={tr('轮廓净间距|Net clearance')} min={10} max={80} step={5} unit="mm"/>
        <Field p={s.p} edit={edit} field="edge" caption={tr('板边余量|Edge margin')} min={20} max={120} step={5} unit="mm"/>
        <Field p={c} edit={config} field="kerf" caption={tr('预留割缝|Kerf allowance')} min={1} max={6} step={.5} unit="mm"/>
        <label className="checkGrain"><input type="checkbox" checked={c.lock} onChange={()=>config({lock:!c.lock})}/>{tr('锁定轧向，仅允许 0° 和 180°|Lock grain to 0° or 180°')}</label>
        <div className="footnote">{tr('轮廓最小间距|Min. spacing')} {b.gap} mm · {tr('更改批次或排版约束会重新排版。|Batch and constraint changes reset positioning.')}</div>
      </details>
      <ProgramPreview s={s} tr={tr}/>
      {board&&<details>
        <summary>{tr('切割顺序与路径|Sequence & paths')} · {board.path.steps.length} {tr('次穿孔|pierces')}</summary>
        <div className="choices">{['按排版顺序|Placement','就近切割|Nearest'].map((label,i)=><button key={i} className={+c.nearest===i?'on':''} onClick={()=>configure({nearest:!!i})}>{tr(label)}</button>)}</div>
        <Field p={s.p} edit={edit} field="feed" caption={tr('切割速度|Cut speed')} min={1.6} max={3.6} step={.1} unit="m/min"/>
        <div className="lineText">{tr('切割 / 空移|Cut / rapid')} <code>{one(board.cut/1000)} / {one(board.path.travel/1000)} m</code></div>
        <p className="footnote">{tr('单件先内孔后外轮廓，点选工步定位刀路。按名义轮廓模拟，不生成机床代码。|Holes before perimeter. Select a step to seek. Nominal paths only, no NC output.')}</p>
        <div className="stepLog">{board.path.steps.map((v,j)=><button key={j} onClick={()=>set({nestPlay:false,scrub:v.end/board.path.seconds})}><code>{j+1}　{v.id}</code>{stepName(tr,v.idx)}<small>{one(v.length)} mm</small></button>)}</div>
      </details>}
      <details>
        <summary>{tr('余料复用与用料核算|Remnants & material')}</summary>
        <div className="lineText">{tr('批次净重|Net batch mass')}<code>{one(b.kg)} kg</code></div>
        <div className="lineText">{tr('原板总重|Stock mass')}<code>{one(b.w*b.h*blank.dims[2]*.00000785*b.boards.length)} kg</code></div>
        <Field p={s.p} edit={edit} field="need" caption={tr('下一单所需整幅宽度|Required strip')} min={800} max={1700} step={10} unit="mm"/>
        {b.boards.map(v=><div className="lineText" key={v.n}>{tr('板|Sheet')} {v.n+1} · {v.strip} × {b.h}<code>{v.strip>=s.p.need?tr('可用|Fits'):tr('差|Short')+' '+mm(s.p.need-v.strip)}</code></div>)}
      </details>
      <button className="wide" disabled={!s.changed} onClick={ctx.restore}>{tr('撤销试改|Revert')}</button>
      <button className="wide" disabled={!changes} onClick={()=>configure({moves:{}})}><IconRotateClockwise/>{tr('恢复自动排版|Reset positions')} ({changes})</button>
      <button className="wide" disabled={!b.valid} onClick={()=>writeList(s,tr)}><IconDownload/>{tr('导出排版与刀路清单|Export layout & paths')}</button>
      {!s.ncDesk&&<button className="wide" onClick={()=>set({reference:true,selected:4,nestPlay:false})}>{tr('查看中桅杆单班参考方案|Mast shift reference')} <IconArrowRight/></button>}
      <p className="footnote">{tr('模拟使用共享切割机，未关联板件按已备齐处理。实际产能还受设备、物流和焊接限制。|Linked jobs share a bed. Unlinked blanks are assumed ready. Other stations and transport may constrain output.')}</p>
    </div>
    <div className="deskFoot">
      <div className="choices">
        {!s.ncDesk&&<button onClick={ctx.fromNest}>{tr('返回拆解|Back to parts')}</button>}
        <button onClick={()=>ctx.updateEngineering(e=>offerCut(e,s))} disabled={!s.pattern.valid||sent}><IconCheck/>{tr(sent?'方案已发送|Plan sent':'发送至制造办公室|Send to plant office')}</button>
      </div>
      {!s.ncDesk&&<button className="cta" disabled={!b.valid||!a} onClick={cutBlank}>{tr('模拟切割|Simulate cut')}　{a?.id}<IconArrowRight/></button>}
    </div>
  </aside>
}
