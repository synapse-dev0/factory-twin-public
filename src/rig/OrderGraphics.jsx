import {NestSources} from './NestSources'
import {SearchTrace,DetailView,PolicyControls,YieldPreview,YieldInspector} from './NestStudy'
import React from 'react'
import {IconArrowRight,IconCheck,IconCut,IconPlayerPauseFilled,IconPlayerPlayFilled,IconRefresh,IconChevronDown} from '@tabler/icons-react'
import {batchId,orders,orderNames,jobsFor,restockOrders,pilotDrawing,orderSheets,sheetId,orderId,frameId,assignedSheets,nextOperation,locked} from './batchOrders'
import {form,edge,gap,unit,sheetYield,stockHeight,stockOf,areaM2,netM2,partCount,shortStock,extraStock,processSummary,heightOf,sheetSize,recoverable,multiStock,commonEdge,inHole,kerfMm} from './plateNesting'
import {colours,boardNo,models} from './engineeringBatch'
import {signed,waitingFor,inspectLayout} from './engineeringFlow'
import {Torch} from './PlateInk'
import {ncAt,ncPhase} from './ncPlan'
import {ProgramRows} from './NcWorkbench'
import {WorkbenchBack} from './Hud'
import './orderGraphics.css'

export function orderBrief(en){
  return {en,id:batchId,units:[0,1,2],lines:orders.map(({model:i,id,color})=>{
    return {unit:i,order:id,qty:2,color,part:{id:id.slice(-1)+'-L / R',label:models[i].replace('|',' · 外侧板|')+' · Outer plate',material:'Q355B · 16 mm'},
      row:pilotDrawing(i,0,0)}
  })}
}
export function cutterPose(board,u){
  const pos=ncAt(board,u)
  return {...pos,x:pos.x/6,y:pos.y/6,cleared:new Set(board.blocks.filter(b=>!b.hole&&!b.auxiliary&&b.index<pos.done).map(b=>b.item.key))}
}
// The SVG, program and cutting head all use the same individual sheet poses.
function Blank({p,pose,highlight}){
  const {w,h,poly,holes}=form({...p,angle:0})
  const color=colours[p.i],cut=pose?.cleared.has(p.key),live=!pose?.block?.releaseTail&&p.key===pose?.block?.item.key
  if(cut&&p.host!=null)return null
  const poseForm=form(p),dx=p.x+poseForm.w/2,dy=p.y+poseForm.h/2
  const alpha=highlight!=null&&highlight!==p.i&&!live ? .23 : 1
  const triangle=p.i===3&&p.side===1
  const offset=triangle?[-20,-11]:p.i===3?[-19,0]:[0,0]
  const [tx,ty]=[offset,[-offset[1],offset[0]],[-offset[0],-offset[1]],[offset[1],-offset[0]]][p.angle/90]
  const mark=p.i===6?poseForm.h/2+3:p.i===5&&p.side?15:p.i>=3?poseForm.h/2+ty+5:p.k>=2?17:p.angle?58:21
  return <g opacity={alpha}>
    <title>{p.id+'　'+p.angle+'°'}</title>
    <g className="mxPose" style={{transform:'translate('+dx+'px,'+dy+'px) rotate('+p.angle+'deg)'}}>
      <g transform={'translate('+(-w/2)+' '+(-h/2)+')'}>
        <polygon points={poly.map(a=>a.join(',')).join(' ')} fill={color}
          fillOpacity={!pose ? .32 : cut ? .68 : live ? .42 : .09}
          stroke={live?'#f2fbff':color} strokeWidth={live?1.9:1.1}/>
        {p.share!=null&&!p.side&&<path d={'M0 '+(h+kerfMm/(2*unit))+'h'+w} stroke="#72ffe2" strokeWidth="2" strokeDasharray="7 2"/>}
        {holes.map(([cx,cy,r],k)=><circle key={k} {...{cx,cy,r}} fill="#0c1a26" stroke={color}/>)}
      </g>
    </g>
    <text key={dx+','+dy+','+p.angle} className="mxPartName"  style={{transform:'translate('+(dx+tx)+'px,'+(p.y+mark)+'px)'}}
      textAnchor="middle" fill="#e9f5fc" fontSize={p.i===6?8:p.i===5&&p.side?10:p.i>=3?13:15} fontWeight="600">{p.key}</text>
  </g>
}
export function Sheet({sheet,width,label,pose=null,highlight,className=''}){
  return <svg className={'mxSheet '+className} viewBox={label?[0,0,stockOf(sheet.row,width),heightOf(sheet.row)].join(' '):'0 0 '+width+' 180'} aria-label={label||sheetId(sheet.n)}>
    <rect width={stockOf(sheet.row,width)} height={heightOf(sheet.row)} fill="#142739" stroke="#7298ae" strokeWidth="1.4"/>
    {sheet.items.map(p=><Blank key={p.key} {...{p,pose,highlight}}/>)}
    {pose&&pose.phase!=='end'&&<g>
      <path d={'M'+pose.x+' 0v'+heightOf(sheet.row)} stroke="#91edff" strokeWidth="1.5"/>
      <Torch pose={pose} unit={.72}/>
    </g>}
  </svg>
}
function NestField({plan,highlight,tr}){
  const {rows,base,width}=plan
  const sheets=orderSheets(rows)
  // Keep the scale and plate origins fixed while candidates trade sheets.
  const slots=plan.done?rows.length:Math.max(rows.length,base.length)
  const dx=width+36,dy=stockHeight+60
  const origin=n=>[n%2*dx,Math.floor(n/2)*dy+36]
  // A single SVG retains the same keyed element when a plate crosses sheets.
  // All coordinates are actual accepted poses, only the tween is illustrative.
  const placed=sheets.flatMap(sh=>{
    const [x,y]=origin(sh.n)
    return sh.items.map(p=>({...p,x:p.x+x,y:p.y+y}))
  })
  return <svg className="mxPool" viewBox={'-2 0 '+(width+dx+4)+' '+(Math.ceil(slots/2)*dy-24)} aria-label={tr('整批板件排样|Batch nesting')}>
    <defs><pattern id="mxMillGrid" patternUnits="userSpaceOnUse" width="20" height="20">
      <path d="M0 20V0H20" fill="none" stroke="#9ab9ca" strokeWidth=".6" opacity=".2"/>
    </pattern></defs>
    {Array.from({length:slots},(_,n)=>{
      const row=rows[n],[x,y]=origin(n),used=row?stockOf(row,width):width,high=row?heightOf(row):stockHeight
      return <g key={n} transform={'translate('+x+' '+y+')'}>
        {row?<><text fill="#edf8fe" fontSize="17" y="-12">{sheetId(n)}</text>
          <text fill="#a1bbcf" x="79" fontSize="15" y="-12">{row.length} {tr('件|pcs')}</text>
          <text x="175" y="-12" fontSize="15" fill={used<width?'#edc68a':'#91aabe'}>{tr(used<width?'余板|Remnant':'整板|New sheet')}　{sheetSize(row,width)}</text>
          {row.some(p=>p.share!=null||p.host!=null)&&<text x={width-92} y="-12" fontSize="14" fill="#85edce" textAnchor="end">{row.some(p=>p.share!=null)?tr('共边|Shared'):tr('孔内|In hole')}</text>}
          <text x={width} y="-12"  fontSize="18" fill="var(--xpop)" textAnchor="end">{sheetYield(row,width)}%</text>
          <rect width={used} height={high} fill="#142739" stroke="#7190a7" strokeWidth="1.1"/>
          <rect width={used} height={high} fill="url(#mxMillGrid)"/>
          <rect x={edge} y={edge} width={used-edge*2} height={high-edge*2} fill="none" stroke="#9dc5d9" strokeWidth=".65" strokeDasharray="3 3" opacity=".65"/>
        </>:<>
          <rect width={width} height={stockHeight} fill="#73ddca06" stroke="#73ddca77" strokeWidth="1.2" strokeDasharray="7 5"/>
          <text x={width/2} y={stockHeight/2+6} fontSize="17" textAnchor="middle" fill="#86d9ca">{tr('未用板位|Unused position')}</text>
        </>}
      </g>
    })}
    {placed.map(p=><Blank key={p.key} p={p} highlight={highlight}/>)}
  </svg>
}
function KitSearch({candidate:plan,trace,analyse,pendingStudy,finishing,tr,toggle,optimise,advancing,highlight,ctx}){
  const {rows,best,rate,done,alternatives,moves}=plan
  return <div className={'mixDrawing kitSearch'+(ctx.s.reducedMotion?'':' withMotion')}>
    <div className="mxRunStats">
      <div><span>{tr('当前利用率|Current yield')}</span><b>{rate(rows)}%</b><small>{rows.length} {tr('张|sheets')}</small></div>
      <div className="mxArea"><span>{tr('当前领料面积|Stock area')}</span><b>{areaM2(rows,plan.width).toFixed(2)}</b><small>m²</small></div>
      <div className="mxRecord"><span>{tr('本轮最佳|Best yield')}</span><b>{rate(best)}%</b><small>{best.length} {tr('张|sheets')}</small></div>
      <div><span>{tr('已比较|Compared')}</span><b>{alternatives}</b><small>{tr('种排法|layouts')}</small></div>
      <SearchTrace {...{trace,tr}}/>
      <button disabled={finishing} onClick={done?()=>optimise():toggle}>{advancing?<IconPlayerPauseFilled/>:done?<IconRefresh/>:<IconPlayerPlayFilled/>}
        {tr(finishing?'正在比较|Comparing':done?'重新寻优|Restart search':advancing?'暂停寻优|Pause search':'继续寻优|Resume search')}</button>
    </div>
    <NestField {...{plan,tr,highlight}}/>
    <div className="mxRunState"><span>{done?<IconCheck/>:<i className={advancing?'running':''}/>}
      {tr(done?'寻优完成 · 本轮最佳排样|Best layout found':advancing?'正在重排|Rearranging':'已暂停|Paused')}</span>
      {done&&!pendingStudy&&<button className="mxExplain" onClick={analyse}>{tr('库存和工艺还能省多少？|Compare stock & process')}<IconArrowRight/></button>}
      {done?<code>{tr('相比按单分排节省|Area saved')}　{(areaM2(plan.base,plan.width)-areaM2(best,plan.width)).toFixed(2)} m²</code>:
        <code>{tr('位置变化|Moved')} {moves.moved}　{tr('跨板|Transferred')} {moves.transferred}　{tr('转向|Rotated')} {moves.turned}</code>}
    </div>
  </div>
}
function LayoutColumn({tr,plan,solo,pickLayout,selection,single,highlight}){
  const rows=single?plan.base:plan.best
  return <div className="kitColumn">
    <header><span>{tr(single?'分单排样|Separate':'联合排样|Combined')}</span><b>{rows.length} {tr('张|sheets')}　{areaM2(rows,plan.width).toFixed(2)} m²　{plan.rate(rows)}%</b></header>
    {orderSheets(rows).map(sh=><button aria-label={tr(single?'分单|Separate':'联合|Combined')+' '+sheetId(sh.n)} key={sh.n} aria-pressed={solo===single&&sh.n===selection} onClick={()=>pickLayout(single,sh.n)}>
      <code>{sheetId(sh.n)}<small className="mxLength">{stockOf(sh.row,plan.width)*unit}<br/>× {Math.round(heightOf(sh.row)*unit)}</small><small className="mxLength mxYield">{sheetYield(sh.row,plan.width)}%</small></code><Sheet sheet={sh} width={plan.width} highlight={highlight}/>
    </button>)}
  </div>
}
// Before the operator starts a search, show the actual order contents.
// Each drawing is fitted to its own tile, without a stock allocation or pose.
function OrderPool({tr,orders,parts,highlight,chooseOrder,width,flags,dedicated}){
  const terms=[flags&multiStock&&tr('扩展库存|Extra stock'),flags&commonEdge&&tr('盖板共边|Shared cuts'),
    flags&inHole&&tr('孔内套料|In-hole nesting'),dedicated&&tr('专板|Dedicated')+' '+orders.filter(o=>dedicated&(1<<o.model)).map(o=>o.code).join('/')].filter(Boolean)
  return <div className="mixDrawing kitSearch mxPoolPreview">
    <div className="mxRunStats">
      <div><span>{tr('待排板件|Parts to nest')}</span><b>{parts.length*8}</b><small>{tr('件|pcs')}</small></div>
      <div><span>{tr('零件净面积|Net part area')}</span><b>{netM2(parts).toFixed(3)}</b><small>m²</small></div>
      <div><span>{tr('标准整板|Primary sheet')}</span><b>{width*unit} × 1080</b><small>mm</small></div>
    </div>
    <div className="mxPoolList">
      {orders.map((order,i)=><button key={order.id} style={{'--job':order.color}}
        aria-pressed={highlight===order.model} onClick={()=>chooseOrder(order.model)}>
        <span>{order.id}<small>{tr(order.name)}</small></span>
        {parts[i].map((p,j)=>{
          const {w,h,poly,holes}=form(p)
          return <svg key={j} viewBox={[-5,-5,w+10,h+10].join(' ')} aria-hidden="true">
            <polygon points={poly.map(pt=>pt.join(',')).join(' ')} fill="currentColor" fillOpacity=".27" stroke="currentColor" vectorEffect="non-scaling-stroke"/>
            {holes.map(([cx,cy,r],k)=><circle key={k} {...{cx,cy,r}} fill="#0a1622" stroke="currentColor" strokeWidth=".7" vectorEffect="non-scaling-stroke"/>)}
          </svg>
        })}
      </button>)}
    </div>
    <div className="mixFoot">{tr('轮廓按件缩放|Outlines scaled individually')}　·　{terms.join(' / ')||tr('标准库存与工艺|Standard stock and process')}　·　{tr('确认后点击「开始寻优」|Click Start search when ready')}</div>
  </div>
}
export function KitWorkbench(props){
  const {ctx,tr,e,workbench,kitNC:nc,plan,solo,analysis,analyse,detail,pendingStudy,selection,selectSheet,candidate,optimise,compareLayouts,advance,change,program,comparing}=props
  const {lab}=ctx.s
  const edit=patch=>ctx.set(d=>({lab:{...d.lab,...patch}}))
  const group=analysis?.groups[analysis.group]
  const sample=group?.items[analysis.index]
  const rows=sample?.rows??(detail&&candidate?candidate.best:nc?props.cutRows:props.rows)
  const jobs=jobsFor(group?.fill??plan.fill)
  const {preparing,trialOrder,variant,selectTrial,inProgress}=props
  const parts=preparing?jobs.map(({model:i})=>Array.from({length:8},(_,j)=>({i,side:j>>2,k:j%4,angle:0}))):null
  const status=processSummary(rows,plan.width),remnants=status.offcuts
  const flags=sample?.rules??e.rules??0
  const trims=rows.map(row=>recoverable(row,plan.width))
  const extra=flags&multiStock?extraStock(plan.width):[]
  const hostCount=(props.rows[selection]||[]).filter(p=>p.host!=null).length
  const shared=program?.blocks.find(b=>b.shared)
  const disc=program?.blocks.find(b=>b.pickup)
  const offcut=nc?.pose.block.releaseTail
  const highlight=offcut?null:nc?.item.model??(jobs.some(o=>o.model===lab.kitHighlight)?lab.kitHighlight:null)
  const sheets=orderSheets(rows)
  const saved=areaM2(plan.base,plan.width)-areaM2(plan.best,plan.width)
  const ok=!preparing&&!candidate&&inspectLayout(rows,{...e,separate:solo}).ok
  const blocked=waitingFor(ctx.engineering,2).length>0
  const done=signed(ctx.engineering,2)&&!comparing
  const chooseOrder=i=>{
    if(trialOrder)return selectTrial(i)
    if(nc){
      edit({treeOpen:false})
      selectSheet(sheets.find(sh=>sh.kits.some(k=>k.i===i)).n,i)
      return
    }
    edit({kitHighlight:i===highlight?null:i,treeOpen:false})
    if(detail)props.setDetail(null)
    if(analysis?.sheet!=null)props.setYield({...analysis,sheet:null})
    if(!preparing&&!analysis&&!candidate&&i!==highlight)selectSheet(sheets.find(sh=>sh.kits.some(k=>k.i===i)).n)
  }
  const sceneTitle=analysis?'利用率分析|Yield analysis':
    detail?(detail.kind===multiStock?'三维库存|3D stock':detail.kind===commonEdge?'共边特写|Shared cut detail':'孔内特写|In-hole detail'):
    trialOrder?'单件试切|Sample cut':inProgress?'本轮最佳 · 试切|Best so far · Preview':
    nc?'三维切割仿真|3D cutting':preparing?'待排零件|Part queue':candidate?'组合寻优|Nesting search':'方案对比|Compare layouts'
  const nestTarget=preparing?'待排零件|Part queue':
    candidate||inProgress?'组合寻优|Search':'方案对比|Compare layouts'
  const simTarget=preparing?tr('单件试切|Sample cut'):inProgress||candidate&&!candidate.done?tr('本轮最佳 · 试切|Best so far · Preview'):
    tr(solo?'分单|Separate':'联合|Mixed')+' · '+sheetId(selection)
  const tabs=<div className="pwModes mxWorkbenchTabs">
    <button aria-label={tr('排样寻优|Nesting')} aria-pressed={!nc} onClick={()=>{
      if(nc)workbench('nest')
      else if(analysis)props.setYield(null)
      else if(detail)props.setDetail(null)
    }}>{tr('排样寻优|Nesting')}<small>{tr(nestTarget)}</small></button>
    <button aria-label={tr('编程与仿真|NC & simulation')} aria-pressed={!!nc} onClick={()=>{if(!nc)workbench('sim')}}>
      {tr('编程与仿真|NC & simulation')}<small>{simTarget}</small>
    </button>
  </div>
  return <>
    <div className="pwLeft">
      <WorkbenchBack label={tr('返回套料编程部|Back to Nesting & Cutting')} onClick={()=>workbench(null)}/>
      <button className="openBom" onClick={()=>edit({treeOpen:!lab.treeOpen})}><IconCut/>{tr('下料工单|Orders')}<IconChevronDown/></button>
      <aside className={'rigTree designTree pwTree ncTree'+(lab.treeOpen?' showTree':'')}>
        <NestSources ctx={ctx} sources={props.sources} source="pilot"/>
        <div className="bomTitle"><strong>{tr(analysis?'对照工单|Order set':'本批下料工单|Cutting orders')}</strong><code>{batchId}</code></div>
        <div className="mixMeta">Q355B · 16 mm　/　{jobs.length} {tr('单|orders')} · {partCount(group?.fill??plan.fill)} {tr('件|pcs')}</div>
        <div className="kitOrders">{jobs.map(o=><button key={o.id} aria-pressed={highlight===o.model} onClick={()=>chooseOrder(o.model)}>
          <b style={{color:o.color}}>{o.code}</b><span>{tr(o.name)}<small>{o.id}　·　{tr(o.parts?'补库 8 件|8 to stores':'左右梁各 4 件|4 plates per side')}</small>{o.parts&&<small>{o.parts.map(label=>tr(label)).join(' · ')}</small>}</span></button>)}</div>
        {!preparing&&!analysis&&!candidate&&!detail&&<><div className="bomTitle"><strong>{tr('钢板与件号|Sheet allocation')}</strong><code>{rows.length}</code></div>
          <div className="kitOrders">{sheets.map(sh=><button key={sh.n} aria-pressed={sh.n===selection} onClick={()=>{selectSheet(sh.n);edit({treeOpen:false,kitHighlight:null})}}>
            <code>{sheetId(sh.n)}</code><span>{jobs.map(o=>[o.code,sh.items.filter(p=>p.i===o.model).length]).filter(([,qty])=>qty).map(([code,qty])=>code+' × '+qty).join('　')}</span></button>)}</div></>}
        {!preparing&&<div className="mxUsage">
          <div><span>{tr('零件净面积|Net part area')}</span><code>{netM2(rows).toFixed(3)} m²</code></div>
          <div><span>{tr('领料面积|Issued area')}</span><code>{areaM2(rows,plan.width).toFixed(3)} m²</code></div>
          <div><span>{tr('整板|Full sheets')} {rows.length-remnants}　{tr('余板|Remnants')} {remnants}</span><b>{plan.rate(rows)}%</b></div>
          {!!flags&&<div><span>{tr('盖板共边|Shared pairs')} {status.pairs}</span><span>{tr('孔内圆坯|Nested discs')} {status.inside}</span></div>}
          <small>{tr('扣除孔洞，余板按领用面积计入。|Holes excluded. Remnants counted at issued size.')}</small>
        </div>}
        <div className="mixMeta">{tr(trialOrder?'选择工单切换试切图纸。|Choose an order to change the sample drawing.':nc?'点击工单定位首个程序段，点击钢板查看整张刀路。|Select an order for its first block, or a sheet for the full path.':'点击工单高亮对应板件。A–C 按左、右梁分拣，补库件按工单送备件库。|Select an order to highlight its parts. Sort frames by side and stock parts by order.')}</div>
      </aside>
    </div>
    <div className="pwCenter">
      <div className="rigTrail"><span>MX-03</span><i>／</i><b>{tr(sceneTitle)}</b><code>{nc?tr(trialOrder?'虚拟试板|Test coupon':'当前板|Sheet')+'　'+sheetSize(rows[selection],plan.width)+' × 16 mm':'Q355B　·　16 mm　/　'+tr('模拟库存|Simulated stock')}</code></div>
      {analysis?<YieldPreview {...props} highlight={highlight}/>:detail?<DetailView {...props} parts={parts}/>:preparing&&!nc?<OrderPool {...{tr,parts,highlight,chooseOrder,width:plan.width,flags,dedicated:e.dedicated}} orders={jobs}/>:candidate?<KitSearch {...props} highlight={highlight}/>:nc?<div className="kitSimBar">
        <div className="mixFoot"><code>{trialOrder?.id??sheetId(selection)} · {nc.pose.block.code} · {offcut?tr('余料分离|Offcut'):nc.item.key}</code>
          <span>{tr(ncPhase[nc.pose.phase])}　X {nc.pose.x.toFixed(0)}　Y {nc.pose.y.toFixed(0)} mm</span></div>
        <div className="kitPlay"><button onClick={()=>nc.seek(nc.u===1?0:nc.u,!nc.playing)}>{tr(nc.playing?'暂停仿真|Pause simulation':'播放仿真|Play simulation')}</button>
          <input type="range" min="0" max="1" step=".0001" aria-label={tr('仿真进度|Simulation progress')} value={nc.u} onChange={ev=>nc.seek(+ev.target.value)}/>
          <code>{Math.round(nc.u*100)}%</code><button aria-pressed={!!lab.follow} onClick={()=>edit({follow:!lab.follow})}>{tr('跟随切割头|Follow head')}</button>
        </div>
      </div>:<div className="mixDrawing kitCompare">
        <div className="kitPair">{[true,false].map(single=><LayoutColumn key={String(single)} {...props} {...{single,highlight}}/>)}</div>
        <div className="mixFoot"><span>{tr('点击钢板选择排样和板号|Select a layout by sheet')}</span>
          <code>{tr(saved?'联合排样节省 |Area saved ':'两种方案领料面积相同|Same stock area')}{saved?saved.toFixed(2)+' m²':''}</code></div>
      </div>}
    </div>
    {analysis?<YieldInspector {...props} tabs={tabs}/>:<aside className="desk pieceDesk designInspector pwRight kitInspector" aria-label={tr('套料与切割参数|Nesting and cutting settings')}>
      {tabs}
      <div className="scroll pwParams" key={nc?'sim':'nest'}>
        {!nc?<><PolicyControls {...props}/>
          {!!status.required&&(!candidate||candidate.done)&&<div className="mxMeasure">{tr('窄板实测可用宽度需 ≥ |Check usable stock width ≥ ')}{status.required} mm　{tr('含两侧板边|incl. margins')}</div>}
          <h4>{tr('同材补库工单|Stock replenishment')}<span>{tr('制造办公室|Plant office')}</span></h4>
          <div className="mxPick">
            {restockOrders.map(o=><label key={o.id}>
              <input type="checkbox" aria-label={o.id} checked={!!(plan.fill&(1<<(o.i-3)))} disabled={locked(e)}
                onChange={()=>change({fill:plan.fill^(1<<(o.i-3))})}/>
              <b style={{color:o.color}}>{o.code}</b>
              <span>{o.parts.map(v=>tr(v)).join(' · ')}<small>{tr('各 4 件|4 each')}</small></span>
              <svg viewBox="0 0 320 120" aria-hidden="true">{[0,1].map(side=>{
                const shape=form({i:o.i,side,angle:0})
                return <g key={side} transform={'translate('+(side*160+80)+' 60) scale('+(o.i===6?3:1)+') translate('+(-shape.w/2)+' '+(-shape.h/2)+')'}>
                  <polygon points={shape.poly.map(pt=>pt.join(',')).join(' ')} fill={o.color} fillOpacity=".35" stroke={o.color} strokeWidth="4"/>
                  {shape.holes.map(([cx,cy,r],k)=><circle key={k} {...{cx,cy,r}} fill="#051221" stroke={o.color} strokeWidth="2"/>)}
                </g>
              })}</svg>
            </label>)}
            <button disabled={locked(e)} onClick={()=>change({fill:plan.fill?0:15})}>{tr(plan.fill?'仅排试制单|Pilot orders only':'并入全部补库单|Include all stock orders')}</button>
          </div>
          <details className="mxStockInfo"><summary>{tr('专板要求|Order isolation')}　{orders.filter(o=>e.dedicated&(1<<o.model)).length}</summary>
          {orders.map(o=><label className="kitRule" key={o.id}><input type="checkbox" aria-label={o.id} disabled={locked(e)} checked={!!(e.dedicated&(1<<o.model))} onChange={()=>change({dedicated:e.dedicated^(1<<o.model)})}/>{o.id} · {tr('本单单独用板|Use separate sheets')}</label>)}
          </details>
          <details className="mxStockInfo"><summary>{tr('工艺条件与放行检查|Process constraints')}</summary>
          <div className="mxRules">
            <span>{tr('侧板转角|Wall rotation')}</span><code>0° / 180°</code>
            {!!plan.fill&&<><span>{tr('补库件转角|Stock part angles')}</span><code>{tr('按图允许转向|Per drawing')}</code></>}
            <span>{tr('非共边间距|Normal spacing')}</span><code>{gap*unit} mm</code>
            <span>{tr('板边余量|Edge allowance')}</span><code>{edge*unit} mm</code>
          </div>
          {!!(flags&commonEdge)&&<p>{tr('仅同图号、等长、无坡口的矩形盖板可共边。模拟割缝 3 mm，首件复核尺寸与热变形。|Only matching straight, un-bevelled covers. Check the 3 mm simulated kerf, dimensions and distortion on the first piece.')}</p>}
          {!!(flags&inHole)&&<p>{tr('圆坯先切取，确认移出后再切母孔与外轮廓。支承或取件条件不足时关闭孔内套料。|Cut and remove the disc before the host bore and profile. Disable if pickup or support is unavailable.')}</p>}
          {!!(flags&multiStock)&&<p>{tr('仅使用实测可用幅宽满足排样的来料。尺寸不足时关闭扩展库存并重新排样。|Use measured usable stock only. Disable extra stock and re-nest if undersized.')}</p>}
          </details>
          {!preparing&&<><details className="mxStockInfo"><summary>{tr('板材库存与余料|Stock and returns')}　{tr('待回收|Recoverable')} {trims.filter(Boolean).length}</summary>
            <p>Q355B · 16 mm　/　{tr('模拟库存|Simulated stock')}</p>
            {!!plan.fill&&<><p>{tr('宽 1080 mm 余板，以下长度各一张|1080 mm remnants, one per length')}</p>
            <code>{shortStock.map(w=>w*unit).join(' / ')} mm</code></>}
            {extra.map(t=><div className="mxStockRow" key={t.id}><code>{t.w*unit} × {Math.round(t.h*unit)} mm</code><span>{tr('领用|Used')} {rows.filter(row=>stockOf(row,plan.width)===t.w&&heightOf(row)===t.h).length} / {t.qty}</span></div>)}
            {trims.map((t,i)=>t&&<div className="mxStockRow" key={i}><code>{sheetId(i)}</code><span>{t.w} × {t.h} mm</span></div>)}
            <p>{tr('余料分离后在制造办公室复测入库，本批不抵扣。|Inspect separated remnants at the office. No credit against this run.')}</p>
          </details>
          <p>{tr(candidate?'利用率按全部零件净面积除以本次领用的整板与余板总面积计算。|Yield is net part area divided by the total area of sheets and remnants used.':'已比较|Layouts compared')} {!candidate&&<>{plan.alternatives} {tr('种排法。先比较领料面积，再比较用板张数和分拣次数。|· Ranked by area, sheet count and sorting.')}</>}</p>
          {!candidate&&<button className="kitLink" data-rd-nest="" onClick={()=>optimise()}>{tr('重新寻优|Restart search')}</button>}</>}
        </>:<>
          {inProgress&&<p>{tr('寻优已暂停，正在预览本轮最佳方案。返回排样后可继续寻优。|Search paused. Previewing the best layout so far. Resume in Nesting.')}</p>}
          {trialOrder?<><h4>{tr('试切零件|Sample part')}<span>{trialOrder.id}</span></h4>
            <div className="prChoices mxTrialParts">{(trialOrder.parts??orderNames).map((name,i)=>
              <button key={name} aria-pressed={variant===i} onClick={()=>selectTrial(trialOrder.model,i)}>{tr(name)}</button>)}</div>
            <p>{tr('单件试切使用虚拟试板，不计入本批领料。|This virtual coupon uses no batch stock.')}</p>
          </>:rows[selection].some(p=>p.i<3)?<>
            <h4>{tr('试制件切割顺序|Pilot cutting sequence')}</h4>
            <div className="prChoices">{['侧板先切|Walls first','盖板先切|Covers first'].map((a,i)=><button key={a} disabled={locked(e)} aria-pressed={!!e.coversFirst===!!i} onClick={()=>{if(!!e.coversFirst!==!!i)change({coversFirst:!!i})}}>{tr(a)}</button>)}</div>
          </>:<h4>{tr(hostCount?'先取圆坯，再切母件|Disc before host': '补库件按件号切割|Stock parts in serial order')}<span>{rows[selection].length} {tr('件|pcs')}</span></h4>}
          {shared&&<button className="mxProcessJump" onClick={()=>nc.select(shared.index)}>{tr('查看共边切割|Inspect shared cut')}　{kerfMm} mm <IconArrowRight/></button>}
          {disc&&<button className="mxProcessJump" onClick={()=>nc.seek((disc.cutEnd+disc.end)/2/program.seconds)}>{tr('查看孔内取件|Inspect disc pickup')}　{hostCount} {tr('件|pcs')} <IconArrowRight/></button>}
          {heightOf(rows[selection])*unit===1000&&<div className="mxMeasure">{tr('本张实测可用宽度需 ≥ |Verify usable width ≥ ')}{processSummary([rows[selection]],plan.width).required} mm</div>}
          {program?.tail&&<button className="mxProcessJump" onClick={()=>nc.select(program.blocks.at(-1).index)}>{tr('余料分离|Offcut')}　{program.tail.w} × {program.tail.h} mm <IconArrowRight/></button>}
          <div className="ncCaption"><span>{tr(offcut?'余料分离|Offcut':nc.item.model>=3?'备件库|Parts store':'履带梁组焊|Frame weld')}</span><code>{offcut?sheetId(selection):trialOrder?tr((trialOrder.parts??orderNames)[variant]):nc.item.label?tr(nc.item.label):nc.item.key}</code></div>
          <Sheet label={trialOrder?.id} sheet={sheets[selection]} width={plan.width} pose={cutterPose(program,nc.u)}/>
          <div className="ncCaption"><span>{tr(offcut?'待复测余料|Offcut for inspection':'当前工单|Active order')}</span><code>{offcut?program.tail.w+' × '+program.tail.h+' mm':nc.item.line.order}</code></div>
          <ProgramRows {...{nc,tr}}/>
          <p>{tr('模拟程序 · 仅用于核对轮廓与切割次序。|Simulated NC for contour and sequence review only.')}</p>
        </>}
        {!preparing&&!candidate&&!nc&&<><h4>{tr('已选方案|Selected layout')}<span>{sheetId(selection)}</span></h4>
          <div className="ncMetrics">{[[tr(solo?'分单|Separate':'联合|Mixed'),rows.length+tr(' 张| sheets')],[tr('利用率|Yield'),plan.rate(rows)+'%'],[tr('板件|Blanks'),partCount(plan.fill)]].map(([title,v])=><div key={title}><span>{title}</span><b>{v}</b></div>)}</div>
          <div className="pwCheckState">{ok&&<IconCheck/>}{tr(ok?'件号、专板、间距及板边检查通过|Serials, isolation and clearance pass':'请调整排样|Adjust layout')}</div></>}
      </div>
      <div className="pwApproval">
        {pendingStudy==='computing'?<button className="mxAnalysisLink" onClick={props.cancelStudy}>{tr('正在核算库存与工艺 · 取消|Comparing scenarios · Cancel')}</button>:
          pendingStudy==='failed'?<button className="mxAnalysisLink" onClick={analyse}>{tr('核算中断 · 重试|Retry comparison')}</button>:
          !preparing&&!nc&&(!candidate||candidate.done)&&<button className="mxAnalysisLink" onClick={analyse}>{tr('利用率分析|Yield analysis')}<IconArrowRight/></button>}
        {candidate&&!candidate.done&&<small>{tr('查看对比将直接完成本轮计算。|Comparing completes the current search.')}</small>}
        {!preparing&&!candidate&&!inProgress&&comparing&&!blocked&&<small>{tr('当前为草案，提交后更新本批排样和程序。|Draft. Submit to replace the layout and simulated NC.')}</small>}
        {!trialOrder&&!inProgress&&blocked&&<small>{tr('当前可模拟排样，工艺发布后可提交。|Trial only until routing release.')}</small>}
        {trialOrder||inProgress?<button className="rdIssue" onClick={()=>workbench('nest')}>{tr(trialOrder?'返回排样设置|Back to nesting setup':'返回本轮寻优|Back to search')}<IconArrowRight/></button>:
          preparing?<button className="rdIssue" data-rd-nest="" onClick={()=>optimise()}>{tr('开始寻优|Start search')}<IconArrowRight/></button>:
          nc?<button className="rdIssue" disabled={!done&&(!ok||locked(e)||blocked)} onClick={()=>done?workbench(null):advance()}>{tr(done?'已提交 · 返回部门|Submitted · Back':'提交排样与模拟程序|Submit layout & simulated NC')}</button>:
          candidate?<button className="rdIssue" disabled={props.finishing} onClick={compareLayouts}>{tr(props.finishing?'正在完成本轮计算|Finishing search':'查看方案对比|Compare layouts')}<IconArrowRight/></button>:
          <button className="rdIssue" onClick={()=>workbench('sim')}>{tr('检查切割程序与仿真|Check NC & simulation')}<IconArrowRight/></button>}
      </div>
    </aside>}
  </>
}
export function OrderShop({ctx,toggle,seek}){
  const {s,tr,set,engineering:{mxRun:run},reportOrderJob,backOrders}=ctx
  const {index:i,side,stage,revision}=s.mxJob
  const cut=stage===0,weld=stage===2
  const board=s.cutJob?.machine.board,sheet=cut?run.sheets[i]:null
  const pose=cut?cutterPose(board,s.u):null
  const done=!nextOperation(run)
  const head=cut?sheetId(i):weld?frameId(i,side):orderId(i)
  const batch=run.release
  const needsCheck=cut&&batch.firstCheck&&!run.cut.length
  const label=done?'查看完工记录|View completion':cut?needsCheck?'首件确认并报工|Approve first sheet':run.cut.length+1===run.sheets.length?'下料报工 · 转结构件焊接|Report and weld':'下料报工 · 下一张|Report and cut next':
    weld?run.frames.length===5?'焊接报工 · 转整机总装|Report and assemble':'焊接报工 · 下一根|Report and weld next':
    run.machines.length===2?'完成总装并回传|Complete and report':'总装报工 · 下一台|Report and assemble next'
  return <>

    <aside className="mxShop" aria-label={tr('订单执行|Order execution')}>
      <div className="mxHead"><code>{batchId} / R{boardNo(revision-1)}</code><b>{tr(cut?'切割与分拣|Cut and sort':weld?'履带梁组焊|Frame welding':'整机总装|Assembly')}</b></div>
      <div className="mxCurrent">
        <div className="mxHeadline"><b>{head}</b><span>{cut?pose.cleared.size+' / '+board.items.length+' '+tr('件|parts'):tr(models[i])}</span></div>
        {cut?<><Sheet sheet={sheet} width={batch.width} pose={pose}/>
          {pose.block.shared&&<p>{tr('盖板共边 · 一次切割|Shared cover cut')}</p>}
          {pose.block.pickup&&<p>{tr('孔内圆坯 · 模拟取件后切母孔|Disc pickup before host bore')}</p>}
          {pose.block.releaseTail&&<p>{tr('余料分离 · 待复测入库|Separate remnant for inspection')}</p>}
          <div className="mxCode"><span>{pose.block.code}　{pose.block.item.key}</span><span>{tr(ncPhase[pose.phase])}</span></div>
          {sheet.kits.map(k=><div className="mxSorted" key={k.id}>
            <span style={{color:colours[k.i]}}>{k.id}</span>
            {k.parts.map(p=><b key={p.id} style={{color:pose.cleared.has(p.key)?colours[p.model]:'#657987'}}>{p.key}</b>)}
          </div>)}
          <p>{tr('领料|Stock')}　{sheetSize(sheet.row,batch.width)} mm · {tr(pose.block.item.label||'履带梁|Frame')}</p>
          <p>{tr('派工顺序|Sheet sequence')}　{run.queue.map(n=>sheetId(n)).join(' → ')}</p>
          {needsCheck&&<p>{tr('首板切完后需确认首件，再放行后续钢板。|Confirm the first sheet before continuing.')}</p>}
        </>:weld?<><p>{tr(s.u<.32?"定位夹紧|Clamping":s.u<.59?"第一侧焊缝|Seam 1":s.u<.65?"转移焊枪|Transferring":s.u<.92?"第二侧焊缝|Seam 2":s.u<1?"退枪中|Retracting":"退枪完成|Retracted")}</p>
        <div className="mxCode">{orders[i].kits[side].map(p=><code key={p.key}>{p.key}</code>)}</div>
        <p>{tr('来源|Source')}　{assignedSheets(run,i,side).join(' · ')}</p>
        </>:<><p>{tr("已齐套履带梁|Frames received")}</p>
          {[0,1].map(j=><div className="mxBuilt" key={j}><code>{frameId(i,j)}</code><IconCheck/></div>)}
          <p>{tr('下料追溯|Cut sheets')}　{assignedSheets(run,i).join(' / ')}</p>
        </>}
      </div>
      <div className="mxLedger">
        <h3>{tr('订单进度|Order status')}</h3>
        {jobsFor(batch.fill).map(o=>{
          const n=o.model
          const count=run.sheets.filter(sh=>run.cut.includes(sh.n)).flatMap(sh=>sh.items).filter(k=>k.i===n).length
          const live=cut?[...pose.cleared].filter(id=>id.startsWith(o.code)).length:0
          if(n>=3)return <div key={o.id}><b style={{color:o.color}}>{o.id}　{tr(o.name)}</b>
            <div><span>{tr('下料|Cut')} {count+live}/8</span><span>{tr(count===8?'已分拣送库|Sent to stores':'按件号分拣 · 备件库|Sort to parts store')}</span></div></div>
          return <div key={o.id}><b style={{color:o.color}}>{o.id}　{tr(o.name)}</b>
            <div><span>{tr('下料|Cut')} {count+live}/8</span><span>{tr('焊接|Weld')} {[0,1].filter(j=>run.frames.includes(frameId(n,j))).length}/2</span>
              <span>{tr(run.machines.includes(o.id)?'已总装|Built':!cut&&!weld&&i===n?s.u===1?'待报工|Ready to report':'总装中|Assembling':'待总装|Awaiting assembly')}</span></div>
          </div>
        })}
      </div>
      <button className="mxAction" disabled={s.u<1} onClick={reportOrderJob}>{tr(label)}<IconArrowRight/></button>
      <button className="mxReturn" onClick={backOrders}>{tr('返回制造办公室|Return to office')}</button>
    </aside>
    <div className="mxTransport">
      <button onClick={toggle}>{tr(s.running?'暂停|Pause':s.u===1?'重播|Replay':'继续|Resume')}</button>
      <input type="range" aria-label={tr('当前工序进度|Operation progress')} min="0" max="1" step=".001" value={s.u} onChange={ev=>seek(+ev.target.value)}/>
      <code>{Math.floor(s.u*100)}%</code>
      <button onClick={()=>set({speed:s.speed===4?1:s.speed*2})}>{s.speed}×</button>
      <button onClick={()=>seek(1)} disabled={s.u===1}>{tr('查看工序结果|View result')}</button>
    </div>
  </>
}
