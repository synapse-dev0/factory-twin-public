import React from 'react'
import {IconArrowRight,IconRefresh,IconFocus2,IconBox,IconChevronRight} from '@tabler/icons-react'
import {locked,partKey,sheetId} from './batchOrders'
import {unit,commonEdge,inHole,multiStock,toolOrder,processSummary,kerfMm,gap,areaM2,stockHeight} from './plateNesting'
import {inventory,processExamples,fitCheck,mixedOnly,suggested} from './nestStudy'
import {nestScene} from './nestScene'
import './nestStudy.css'

const policyNames=[
  '原库存混排|Mix on original stock','仅扩展库存|Extra stock only',
  '仅盖板共边|Shared edges only','扩展库存＋共边|Extra stock + edges',
  '仅孔内套料|In bores only','扩展库存＋孔内|Extra stock + bores',
  '共边＋孔内|Edges + bores','扩展库存＋共边＋孔内|Stock + edges + bores'
]
const scenarioName=s=>s.separate?'原库存分单|Separate on original stock':s.baseline?'常规混排|Conventional mix':policyNames[s.rules]
const mm=s=>Math.round(s.w*unit)+' × '+Math.round(s.h*unit)
const motionOff=ctx=>ctx.s.reducedMotion||ctx.s.autoMotion===false
const finalRows=props=>props.candidate?.best||props.rows
const summary=props=>processSummary(finalRows(props),props.plan.width)

export function SearchTrace({trace,tr}){
  if(!trace?.length)return null
  const lo=Math.min(...trace.map(t=>t[1]))-1,hi=Math.max(...trace.map(t=>t[2]))+1
  const points=k=>trace.map(v=>[150*v[0]/Math.max(1,trace.at(-1)[0]),32*(hi-v[k])/(hi-lo)].join(',')).join(' ')
  return <div className="mxTrace" title={tr('横轴为已比较排法数，蓝线为当前利用率，青线为本轮最佳。|Layouts compared · blue current, teal best.')}>
    <span>{tr('利用率变化|Yield history')}</span>
    <svg viewBox="0 -2 150 36" aria-hidden="true">
      <path d="M0 8h150M0 20h150M0 32h150" stroke="#94b7cc26" fill="none"/>
      {[1,2].map(k=><polyline key={k} points={points(k)} stroke={k===1?'#87aff1':'#69f2d0'} strokeWidth="1.8" fill="none" strokeLinejoin="round"/>)}
    </svg>
  </div>
}
export function PolicyControls(props){
  const {e,plan,detail,setDetail,change,tr,candidate}=props
  const flags=e.rules||0,stats=summary(props)
  const noDiscs=!(plan.fill&toolOrder)
  const focus=kind=>setDetail(detail?.kind===kind?null:{kind})
  const update=bit=>change({rules:flags^bit})
  return <>
    <h4>{tr('领料库存|Available stock')}<span>Q355B · 16 mm</span></h4>
    <div className="prChoices">{[600,560].map(w=><button key={w} disabled={locked(e)} aria-pressed={plan.width===w}
      onClick={()=>{if(w!==plan.width)change({width:w})}}>{w*unit} × 1080</button>)}</div>
    <div className="mxPolicies mxSwitches">
      {[[multiStock,'扩展库存|Additional stock','三维库存|Stock view'],
        [commonEdge,'盖板共边|Common edges','共边特写|Shared cut'],
        [inHole,'孔内套料|Part in hole','孔内特写|Bore detail']].map(([bit,label,action])=>{
          const checked=!!(flags&bit),missing=bit===inHole&&noDiscs
          const usage=bit===multiStock?tr('窄板 |Narrow ')+stats.narrow+tr(' 张| sheets'):bit===commonEdge?stats.pairs+tr(' 条共用切缝| shared cuts'):stats.inside+tr(' 件入孔| in bores')
          const text=missing?tr('需 G 单圆坯|Needs G blanks'):checked&&!props.preparing?usage:tr(bit===multiStock?'1000 mm 窄板及余板|1000 mm + remnants':bit===commonEdge?'等长直边盖板|Matching covers':'圆坯先切取|Disc first')
          return <React.Fragment key={bit}>
            {bit===commonEdge&&<h4>{tr('生产工艺|Cutting process')}<span>{tr(props.preparing?'待寻优|Pending':candidate&&!candidate.done?'本轮最佳用量|Best so far':'实际采用|Actual use')}</span></h4>}
            <div className="mxSwitch"><label>
              <input type="checkbox" aria-label={tr(label)} disabled={locked(e)||missing} checked={checked} onChange={()=>update(bit)}/>
              <span>{tr(label)}<small>{text}</small></span></label>
              <button aria-pressed={detail?.kind===bit} onClick={()=>focus(bit)}>{tr(action)}<IconChevronRight/></button>
            </div>
          </React.Fragment>
        })}
    </div>
  </>
}
function Stage({config,ctx,tr,reset,children}){
  const spec={...config,tr,static:motionOff(ctx),key:[config.key,ctx.s.en,motionOff(ctx)].join('_')}
  return <>
    <div className="mxStage" ref={nestScene(spec)}>
      <div className="mxFallback">{tr('三维加速不可用，可在右侧查看参数及排样。|3D unavailable. Review settings or return to the layout.')}</div>
    </div>
    <div className="mxOrbit"><span>{tr('拖动旋转 · 滚轮缩放|Drag to orbit · Scroll to zoom')}</span>
      {children}
      <button onClick={reset}><IconFocus2/>{tr('复位视角|Reset view')}</button>
    </div>
  </>
}
function StockView(props){
  const {ctx,tr,plan,e,change,setDetail,detail,candidate}=props
  const rows=finalRows(props),flags=e.rules||0,expanded=!!(flags&multiStock)
  const stock=inventory(rows,plan.width,plan.fill)
  const selected=detail.bank??(expanded?1:0)
  const bank=stock.filter(s=>selected===0?s.id==='M':selected===1?s.id==='S':selected===2?!s.extra&&s.id!=='M':s.extra&&s.id!=='S')
  const use=on=>{
    if(locked(e)||on===expanded)return
    change({rules:flags^multiStock},null,true)
  }
  const config={mode:'stock',stock,expanded,key:['stock',expanded,plan.width,stock.map(s=>s.id+'-'+s.used),detail.reset].join('/'),
    select:id=>setDetail({...detail,bank:id})}
  const used=stock.filter(s=>s.extra).reduce((n,s)=>n+s.used,0)
  return <div className="mixDrawing kitSearch mxReview mxLab">
    <div className="mxRunStats">
      <div><span>{tr('模拟板材库|Stockroom')}</span><strong>{tr(expanded?'原库存＋扩展库存|Original + extra':'原库存|Original stock')}</strong></div>
      <div><span>{tr(props.preparing?'待寻优|Pending':candidate&&!candidate.done?'最佳方案领料|Best so far':'方案领料|Issued area')}</span><b>{props.preparing?'—':areaM2(rows,plan.width).toFixed(3)}</b><small>m²</small></div>
      <div className="mxRecord"><span>{tr('扩展板材领用|Extra sheets used')}</span><b>{used}</b><small>/ 6</small></div>
      <button onClick={()=>setDetail(null)}>{tr('返回排样|Back to layouts')}</button>
    </div>
    <Stage {...{ctx,tr,config}} reset={()=>setDetail({...detail,reset:(detail.reset||0)+1})}>
      <strong>{tr('点击料架查看规格及领用量|Select a rack to inspect stock')}</strong>
    </Stage>
    <div className="mxRackRead">
      <div className="mxBankTabs">{['标准整板|Primary sheets','窄幅整板|Narrow sheets','原有余板|Remnants','扩展余板|Extra remnants'].map((t,i)=>
        <button key={i} aria-pressed={selected===i} onClick={()=>setDetail({...detail,bank:i})}>{tr(t)}</button>)}</div>
      <div className="mxStockTags">{bank.length?bank.map(s=><span key={s.id} className={s.used?'used':''}>{mm(s)}　<b>{s.used}{isFinite(s.qty)?' / '+s.qty:tr(' 张| sheets')}</b></span>):tr('仅试制单不使用原有余板。|Original remnants are not used for pilot-only runs.')}</div>
      <div className="mxRunState">
        <span>{tr(selected===0?'标准整板按需领用|Primary sheets on demand':'领用数 / 库存数 · 余板每张限用一次|Used / available · single-use remnants')}</span>
        <button disabled={locked(e)} onClick={()=>use(!expanded)}>{tr(expanded?'仅用原库存寻优|Use original stock':'加入扩展库存寻优|Include extra stock')}<IconArrowRight/></button>
      </div>
    </div>
  </div>
}
function ProcessView(props){
  const {ctx,tr,plan,e,detail,setDetail,inspectCut,change,candidate}=props
  const rows=finalRows(props),flags=e.rules||0,bit=detail.kind,edge=bit===commonEdge,on=!!(flags&bit)
  const examples=processExamples(rows,bit)
  const sample=examples[detail.index||0]||examples[0]||fitCheck(props.parts??rows,bit)
  const missing=!edge&&!(plan.fill&toolOrder)
  const enabled=on&&!!sample?.part
  const metric=summary(props),live=candidate&&!candidate.done
  const replay=()=>setDetail({...detail,reset:(detail.reset||0)+1,focus:null})
  const config={mode:'process',kind:bit,example:sample,enabled,focus:detail.focus,
    key:[bit,enabled,sample?.part&&partKey(sample.part),sample&&partKey(sample.mate),sample?.mate.angle,detail.reset,detail.focus].join('/'),
    select:id=>setDetail({...detail,focus:detail.focus!=null?null:id})}
  const patch=missing?{fill:plan.fill|toolOrder,rules:flags|inHole}:{rules:flags^bit}
  const note=missing?tr('当前工单没有圆坯。加入 G 单将新增 8 件，另组对照。|No discs. Order G adds 8 parts to a separate comparison.'):
    !sample?.mate?tr('请加入含销轴耳板或回转法兰的工单。|Add an order containing a lug or flange.'):
    !sample.part?tr('未找到尺寸匹配的圆坯。|No matching discs.'):
    edge?tr('仅同图号、等长且无坡口的盖板可共边。非共边处仍留 12 mm。|Matching straight covers only. Other parts keep 12 mm clearance.'):
    tr('停弧取出圆坯，核对支承后再切母孔与外轮廓。|Remove the disc and verify support before cutting the bore and outer profile.')
  return <div className="mixDrawing kitSearch mxReview mxLab">
    <div className="mxRunStats">
      <div><span>{tr(sample?.actual?live?'本轮最佳 · 实际排入|Best so far':'实际排入|In layout':'独立试配 · 不计入排样|Fit check only')}</span>
        <strong>{tr(edge?'盖板共边|Shared cut':'孔内套料|Bore nesting')} {sample?.actual&&sheetId(sample.n)}</strong></div>
      <div className="mxRecord"><span>{tr(edge?'共用切缝|Shared cuts':'孔内圆坯|Nested discs')}</span><b>{examples.length}</b><small>{tr(edge?'条|lines':'件|pcs')}</small></div>
      {edge&&<div><span>{tr('减少重复切割|Duplicate cut saved')}</span><b>{(metric.savedPath/1000).toFixed(2)}</b><small>m</small></div>}
      <button onClick={()=>setDetail(null)}>{tr('返回排样|Back to layouts')}</button>
    </div>
    {sample?<Stage {...{ctx,tr,config}} reset={replay}>
      <strong>{edge?tr('普通间距|Normal gap'):tr('圆坯 → 取件 → 母孔|Disc → Pickup → Bore')}{edge?' '+gap*unit+' mm  /  '+tr('共边割缝|Kerf')+' '+kerfMm+' mm':''}</strong>
      {enabled&&!motionOff(ctx)&&<button onClick={replay}><IconRefresh/>{tr('重播动作|Replay')}</button>}
    </Stage>:<div className="mxNoExample"><IconBox/>{tr('当前工单缺少适用的母件|No suitable host in this batch')}</div>}
    <div className="mxRackRead">
      {examples.length>0&&<div className="mxStockTags">{examples.map(({part},i)=><button key={partKey(part)} aria-pressed={sample===examples[i]} onClick={()=>setDetail({kind:bit,index:i})}>{partKey(part)}</button>)}</div>}
      <div className="mxRunState"><span>{note}</span>
        {sample?.actual&&!live?<button onClick={()=>inspectCut(sample)}>{tr('定位切割仿真|Inspect NC')}<IconArrowRight/></button>:
          (!on||missing)&&<button disabled={locked(e)||!sample} onClick={()=>change(patch,null,true)}>{tr(missing?'加入 G 单并排样|Add order G':edge?'启用共边并寻优|Enable sharing':'启用孔内套料并寻优|Enable bore nesting and search')}<IconArrowRight/></button>}
      </div>
    </div>
  </div>
}
export function DetailView(props){
  return props.detail.kind===multiStock?<StockView {...props}/>:<ProcessView {...props}/>
}
function OriginalSteps({data,sample,tr,pick}){
  const steps=data.items.filter(s=>s.rules===0)
  return <div className="mxStages">{steps.map((s,i)=><button key={i} aria-label={tr(scenarioName(s))} aria-pressed={sample===s} onClick={()=>pick(s)}>
    <span>{tr(scenarioName(s))}</span><b>{s.rate.toFixed(1)}%</b><small>{s.area.toFixed(3)} m²</small>
  </button>)}</div>
}
export function YieldPreview({analysis,setYield,plan,tr,highlight,ctx}){
  const {groups,group,index,sheet}=analysis
  const data=groups[group],sample=data.items[index],rows=sample.rows
  const difference=sample.area-data.target
  const reset=()=>setYield({...analysis,sheet:null,reset:(analysis.reset||0)+1})
  const select=n=>setYield({...analysis,sheet:sheet===n?null:n})
  const config={mode:'boards',key:[group,index,plan.width,sheet,highlight,analysis.reset].join('/'),width:plan.width,rows,highlight,focus:sheet,select}
  return <div className="mixDrawing kitSearch mxReview mxLab">
    <div className="mxRunStats">
      <div><span>{tr('对照条件|Scenario')}</span><strong>{tr(scenarioName(sample))}</strong></div>
      <div><span>{tr('领料面积|Issued area')}</span><b>{sample.area.toFixed(3)}</b><small>m²</small></div>
      <div className="mxRecord"><span>{tr('材料利用率|Yield')}</span><b>{sample.rate.toFixed(1)}%</b><small>{rows.length} {tr('张|sheets')}</small></div>
      <button onClick={()=>setYield(null)}>{tr('返回排样|Back to layouts')}</button>
    </div>
    <Stage {...{ctx,tr,config,reset}}>
      <strong>{tr(sheet==null?'点击钢板放大查看|Select a sheet': '点击钢板返回整批|Select again to return')}</strong>
    </Stage>
    <div className="mxSheetTabs">
      {rows.map((r,n)=><button key={n} aria-pressed={n===sheet} onClick={()=>select(n)}>
        {sheetId(n)}<small>{r.some(p=>p.host!=null)&&tr('孔内|Bore')} {r.some(p=>p.share!=null)&&tr('共边|Shared')} {r[0]?.stockH<stockHeight&&tr('扩展|Extra')}</small>
      </button>)}
    </div>
    <div className="mxRunState"><span>{tr('80% 对应领料上限|Issued area at 80%')}　{data.target.toFixed(3)} m²</span>
      <code>{tr(difference>0?'还需减少|Reduce by':'低于上限|Below limit')}　{Math.abs(difference).toFixed(3)} m²</code></div>
  </div>
}
export function YieldInspector({analysis,setYield,change,tr,e,plan,applySample,tabs}){
  const {groups,group,index,sheet}=analysis
  const data=groups[group],sample=data.items[index]
  const find=r=>data.items.find(s=>mixedOnly(s)&&s.rules===r)
  const pick=s=>setYield({...analysis,index:data.items.indexOf(s),sheet:null})
  const mask=sample.rules&inHole,base=find(0),winner=suggested(data)
  const ref=sample.rules?(mask?find(sample.rules&~inHole):base):(!sample.baseline&&data.items.find(s=>s.baseline))||data.items[0]
  const saved=ref.area-sample.area
  const stats=processSummary(sample.rows,plan.width)
  const win=base.area-winner.area
  const paired=([1,2].every(bit=>Math.abs(find(mask|bit).area-find(mask).area)<1e-7)&&find(mask|3).area<find(mask).area)
  const jump=sheet??sample.rows.findIndex(r=>r.some(p=>mask?p.host!=null:p.share!=null))
  return <aside className="desk pieceDesk designInspector pwRight kitInspector mxInsights" aria-label={tr('利用率分析|Yield analysis')}>
    {tabs}
    <div className="scroll pwParams">
      <p>{tr('上方仿真使用当前排样。下方选择仅供对照，采用后才会切换方案。|The tab uses the current layout. Comparisons only take effect when applied.')}</p>
      <h4>{tr('对照工单|Order set')}<span>{tr('零件净面积|Net area')} {data.net.toFixed(3)} m²</span></h4>
      {groups.length>1?<div className="prChoices">{groups.map((s,i)=>
        <button key={s.fill} aria-pressed={i===group} onClick={()=>{
          const same=s.items.findIndex(a=>a.separate===sample.separate&&a.baseline===sample.baseline&&a.rules===(i?sample.rules:sample.rules&~inHole))
          setYield({...analysis,group:i,index:same<0?s.current:same,sheet:null})
        }}>{tr(i?'含 G 单|With G':'不含 G 单|Without G')} · {s.count} {tr('件|pcs')}</button>)}</div>:<p>{data.count} {tr('件 · 保持所选工单不变|pcs · same orders')}</p>}
      <h4>{tr('排样方式|Nesting strategy')}<span>{tr('相同库存与工艺|Same stock & process')}</span></h4>
      <OriginalSteps {...{data,sample,tr,pick}}/>
      <h4>{tr('库存与工艺|Stock × process')}<span>{tr('点击切换三维排样|Select to view in 3D')}</span></h4>
      {!!(data.fill&toolOrder)&&<div className="prChoices mxBoreMode">{[0,inHole].map(m=><button key={m} aria-pressed={mask===m} onClick={()=>pick(find(m|sample.rules&3))}>{tr(m?'允许孔内套料|Allow bore nesting':'关闭孔内套料|Without bores')}</button>)}</div>}
      <div className="mxMatrix">
        <span>Q355B</span><span>{tr('常规间距|Normal gap')}</span><span>{tr('允许共边|Shared cut')}</span>
        {[0,1].map(j=><React.Fragment key={j}><span>{tr(j?'扩展库存|Extra stock':'原库存|Original')}</span>
          {[0,2].map(k=>{
            const s=find(j+k+mask)
            return <button key={k} aria-label={tr(scenarioName(s))} aria-pressed={s===sample} onClick={()=>pick(s)} className={s===winner?'topYield':''}>
              <b>{s.rate.toFixed(1)}%</b><small>{s.area.toFixed(3)} m²</small>
            </button>
          })}</React.Fragment>)}
      </div>
      <div className="mxReason" aria-live="polite">
        {sample.separate?<b>{tr('分单基准 · 各单独立领料|Baseline · separate sheets per order')}</b>:<>
          <span>{tr('相比|Compared with')} {tr(scenarioName(ref))}</span>
          <b>{Math.abs(saved)<1e-7?tr('领料面积相同|Same issued area'):<>{tr(saved>0?'少领|Saved':'多领|Extra stock used')} {Math.abs(saved).toFixed(3)} m²</>}</b>
        </>}
      </div>
      <p>{tr(paired?'单独扩展库存或允许共边，领料面积都不变。两项同时启用后才减少用料。|Here, only combining stock and edge sharing reduces issued area.':data.items.some(s=>s.baseline)?'常规混排与原库存混排的差异来自长板件和补库件的跨板重组。|Long plates and spares can move across sheets in the optimized mix.':'同组工单与专板要求固定，结果按实际领料计算。|Orders and isolation are fixed. Yield is based on issued area.')}</p>
      <div className="mxRules">
        <span>{tr('1000 mm 窄板|1000 mm sheets')}</span><code>{stats.narrow}</code>
        <span>{tr('共用切缝|Shared cuts')}</span><code>{stats.pairs}</code>
        <span>{tr('孔内圆坯|Discs in bores')}</span><code>{stats.inside}</code>
      </div>
      {!!stats.required&&<div className="mxMeasure">{tr('窄板实测可用宽度需 ≥ |Verify usable width ≥ ')}{stats.required} mm</div>}
    </div>
    <div className="pwApproval">
      <button className="mxSuggest" onClick={()=>pick(winner)} aria-pressed={winner===sample}>
        <span>{tr(winner===sample?'已选推荐方案|Recommended':'查看推荐方案|View recommendation')}　<b>{winner.rate.toFixed(1)}%</b></span>
        <small>{tr(scenarioName(winner))}{win>1e-7?' · '+tr('较原库存混排少领 |Save vs original ')+win.toFixed(3)+' m²':''}</small>
      </button>
      {locked(e)||!mixedOnly(sample)?<small>{tr(locked(e)?'已锁定，当前方案仅可查看。|Locked. View only.':'基准方案仅供对照，请选混排方案进行仿真。|Reference only. Select an optimized mix for simulation.')}</small>:<>
        <button className="mxAnalysisLink" onClick={()=>change({rules:sample.rules,fill:data.fill},null,true)}>{tr('按此条件重新寻优|Search with these settings')}</button>
        <button className="rdIssue" onClick={()=>applySample(sample,data,Math.max(0,jump))}>{tr('采用所选方案并仿真|Use selected layout in NC')}<IconArrowRight/></button>
      </>}
    </div>
  </aside>
}
