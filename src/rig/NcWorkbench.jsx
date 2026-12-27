import {revisionTag} from './designPolicy'
import React from 'react'
import {NestSources} from './NestSources'
import {NestSearch,OrderSearch} from './NestSearch'
import {IconChevronDown,IconChevronLeft,IconChevronRight,IconSearch,IconFocus2,IconLayersIntersect,IconPlayerPauseFilled,IconPlayerPlayFilled,IconPlayerSkipBack,IconPlayerSkipForward,IconCheck,IconAlertTriangle,IconCut,IconArrowRight,IconArrowUpRight,IconRotateClockwise,IconRoute} from '@tabler/icons-react'
import {HudOpen,HudTitle,WorkbenchBack} from './Hud'
import {models} from './engineeringBatch'
import {mm} from './processPlan'
import {mixedLayout} from './mixedCut'
import {BatchOptions,CutOptions,CutOrders,CutDrawing,CheckCut} from './CutDrawing'
import {Choices} from './TeamStudies'
import {Adjustment} from './ProcessWorkbench'
import {departments} from './engineeringFlow'
import {done} from './engineeringProjects'
import {tag,stockOptions,ncName,ncPoint,ncPhase,pilotLabel} from './ncPlan'
import './ncWorkbench.css'

const tabs=['nest','code','sim']
const captions=['精细套料|Nesting','数控编程|NC program','加工仿真|Simulation']
const clock=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')
function Metrics({pairs}){
  return <div className="ncMetrics">{pairs.map(([title,value])=><div key={title}><span>{title}</span><b>{value}</b></div>)}</div>
}
function Drawings({ctx,r,teamData,backPanel,edit,review,choose}){
  const {tr,s}=ctx,{records,backLabel,nc,trialTicket:t}=teamData
  const mixed=!!nc.layout.batch
  const query=review.filter?.trim().toLowerCase()||''
  const list=Array.from(records.values()).filter(a=>
    [a.product,a.name,a.part.id,a.part.label,a.part.material].join(' ').toLowerCase().includes(query))
  const groups=models.map((name,i)=>({name,i,rows:list.filter(v=>v.model===i)})).filter(g=>g.rows.length)
  const weekly=s.plates?.find(row=>row.id===(!r.model&&!r.p.spec&&!r.p.reinforced?r.part.id:'SF-SG'))||s.plates?.find(row=>row.id==='SF-SG')
  return <div className="pwLeft" ref={teamData.panel}>
    <WorkbenchBack label={backLabel} esc={!review.treeOpen&&!s.info} onClick={backPanel}/>
    <button className="openBom" aria-expanded={!!review.treeOpen} onClick={()=>edit({treeOpen:!review.treeOpen})}><IconCut/>{tr('下料任务|Plate jobs')}<IconChevronDown/></button>
    <aside className={'rigTree designTree pwTree ncTree'+(review.treeOpen?' showTree':'')} aria-label={tr('下料任务|Plate jobs')}>
      {t?<div className="mixOrders">
        <div className="bomTitle"><strong>{tr('部门排样申请|Trial request')}</strong><code>{t.id}</code></div>
        <div className="mixMeta">{tr('申请部门|Requested by')}　{tr(departments[t.from])}</div>
        <div className="mixMeta">{tr(r.product)} · {tr(r.part.label)}<br/>{r.part.id} · {revisionTag(r.p)} · {r.part.material} / {r.thick} mm</div>
        <div className="mixMeta">{tr(t.from?'工艺排样 · 单边余量 |Process · Bore allowance ':'图纸排样 · 按设计孔径|Drawing · Nominal holes')}{!!t.from&&r.p.allowance+' mm'}<br/>{pilotLabel(r.row)}</div>
        <div className="mixMeta">{tr(t.report?'只读回看 · 已反馈的排样方案|Read-only · Returned trial':'结果仅反馈申请部门，不签发、不派工。|For the requesting department only. No production release.')}</div>
      </div>:<>
      <NestSources ctx={ctx} sources={teamData} source={mixed?'orders':'drawing'}/>
      {mixed?<CutOrders {...{ctx,nc,edit,review}}/>:<><div className="bomTitle"><strong>{tr('下料任务|Plate jobs')}</strong><code>{list.length} / {records.size}</code></div>
      <div className="mixMeta">{tr('研发图纸可提前模拟排样，无需工单。工艺确认后，校验结果交项目管理部。|Trial R&D drawings without orders. Submit verified results for review once the process is approved.')}</div>
      <label className="bomFind"><IconSearch/><input type="search" value={review.filter||''}
        placeholder={tr('机型、图号、零件或材料|Product, ID, part, material')} aria-label={tr('搜索下料任务|Find plate job')}
        onChange={e=>edit({filter:e.target.value})}/></label>
      <div className="bomScroll pwParts">
        {!groups.length&&<p className="pwEmpty">{tr('没有匹配的自制板件|No matching in-house plates')}</p>}
        {groups.map(({name,i,rows})=>{
          const show=query||!review.collapse?.[i]
          return <div key={i} className="bomBranch">
            <button className="bomHead" aria-expanded={!!show} aria-pressed={r.model===i} onClick={()=>edit({filter:'',collapse:{...review.collapse,[i]:!!show}})}>
              {show?<IconChevronDown/>:<IconChevronRight/>}{tr(name)}<code>{rows.length}</code>
            </button>
            {show&&<div className="bomItems">{rows.map(a=>
              <button key={a.key} className="bomRow" aria-pressed={r.key===a.key} onClick={()=>choose(a)}>
                <span>{tr(a.part.label)}<code>{a.part.id}</code></span>
                <small>{done(a.p,2)?<IconCheck/>:a.thick+' mm'}</small>
              </button>)}</div>}
          </div>
        })}
      </div>
      </>}
      {weekly&&<button className="ncWeekly" onClick={()=>ctx.openNesting(weekly)} title={tr('独立周计划，使用钻机原图|Separate weekly plan using original rig drawings')}>
        {tr('钻机周计划排样 · 原图|Weekly rig plan · Originals')}<IconArrowUpRight/></button>}
      </>}
    </aside>
  </div>
}

function SheetMap({nc,tr,move,select}){
  const {item,layout,board,pose,tab}=nc
  const {w,h}=layout
  function drag(e,a){
    if(tab!=='nest'||e.button!==0)return
    const g=e.currentTarget,svg=g.ownerSVGElement
    const scale=svg.getScreenCTM().a
    const start=[e.clientX,e.clientY]
    g.setPointerCapture(e.pointerId)
    const onMove=ev=>{
      const x=Math.round((ev.clientX-start[0])/scale),y=Math.round((start[1]-ev.clientY)/scale)
      g.setAttribute('transform','translate('+x+' '+y+')')
      return [x,y]
    }
    const release=()=>{
      g.onpointerup=null
      g.removeEventListener('pointermove',onMove)
      g.removeEventListener('lostpointercapture',release)
      g.removeAttribute('transform')
    }
    g.addEventListener('pointermove',onMove)
    g.addEventListener('lostpointercapture',release)
    g.onpointerup=ev=>{
      const [dx,dy]=onMove(ev)
      release(ev)
      if(Math.hypot(ev.clientX-start[0],ev.clientY-start[1])>3)move(a,dx,dy)
      else select(a)
    }
  }
  return <svg className="ncMap" viewBox={'0 0 '+w+' '+h} aria-label={tr('本张钢板排版图|Sheet layout')}>
    <g transform={'translate(0 '+h+') scale(1 -1)'}>
      <rect width={w} height={h} fill="#172f43"/>
      {board.items.map(a=><g key={a.i} className="ncProfile" data-on={item===a}
        data-issue={layout.issues.some(q=>q.id===a.i)} onPointerDown={e=>drag(e,a)} onClick={()=>{if(tab!=='nest')select(a)}}>
        <polygon points={a.poly.join(' ')}/>
        {a.holes.map(([x,y,rad],i)=><circle key={i} cx={x} cy={y} r={rad}/>)}
      </g>)}
      {tab!=='nest'&&pose&&<>
        {board.blocks.map(b=><path key={b.index} d={'M'+b.from+'L'+b.points[0]} stroke="#c1dfe8" strokeDasharray="3 3" vectorEffect="non-scaling-stroke"/>)}
        <circle cx={pose.x} cy={pose.y} r={w*.016} fill="#ffb344" stroke="white" vectorEffect="non-scaling-stroke"/>
      </>}
    </g>
  </svg>
}
function Nest({tr,nc,update,move,select,review,edit,search}){
  const {layout,board,item}=nc
  const {cfg}=layout
  const step=review.jog||5
  const field=(key,label,min,max,unit)=> <Adjustment name={tr(label)} value={cfg[key]} min={min} max={max} step={1}
    update={value=>update({[key]:value})} unit={unit}/>
  return <>
    <Metrics pairs={[[tr('整批利用率|Batch yield'),layout.valid?layout.yield.toFixed(1)+'%':'—'],
      [tr('用板数量|Sheets'),layout.boards.length],[tr('本板件数|On sheet'),board.items.length]]}/>
    <button className="nsStart" onClick={search}><IconLayersIntersect/>{tr(layout.batch?'组合寻优|Optimize layout':'自动套料|Auto nest')}<IconArrowRight/></button>
    {layout.batch&&<button className="mixLink" onClick={()=>{search();edit({attempt:Infinity})}}>{tr('直接比较方案 · 节材、交付、备料与效率|Compare yield, delivery, kits and speed')}<IconArrowRight/></button>}
    {layout.batch?<BatchOptions {...{tr,nc,update}}/>:<><h4>{tr('母板规格|Stock sheet')}<span>mm</span></h4>
    <select className="ncStock" aria-label={tr('母板规格|Stock sheet')} value={cfg.stock} onChange={e=>update({stock:+e.target.value})}>
      {[3,2,1,0,4,5].map(i=><option key={i} value={i}>{stockOptions[i].join(' × ')}{i===5&&tr(' · 特宽板示例| · Wide stock study')}</option>)}
    </select>
    {field('qty','排样数量|Part count',1,16,tr(' 件| pcs'))}</>}
    <Choices tr={tr} label="排版策略|Layout" values={layout.batch?['顺序平排|Rows','智能拼排|Optimize']:['顺序平排|Rows','保留整幅余料|Preserve strip']} value={+cfg.compact} select={i=>update({compact:!!i})}/>
    <div className="ncPair">{field('edge','板边余量|Margin',5,60)}{field('gap','净间距|Spacing',2,40)}</div>
    <div className="ncPair">{field('kerf','割缝预留|Kerf',1,8)}
      <label className="ncGrain"><input type="checkbox" checked={cfg.lock} onChange={e=>update({lock:e.target.checked})}/>{tr('锁定轧向|Grain lock')}</label></div>
    {item&&<>
      <h4>{tr('单件微调|Adjust part')}<span>#{tag(item.i)}　{item.angle}°</span></h4>
      {!layout.batch&&<SheetMap {...{nc,tr,move,select}}/>}
      <div className="ncCaption"><span>{tr(layout.batch?'板件左下角|Lower left':'拖动小图微调|Drag to adjust')}</span><code>{ncPoint([item.x,item.y])}</code></div>
      {cfg.pins?.[item.i]&&<p>{tr('位置已锁定 · 解除后可拖动和旋转|Pinned · release to move or rotate')}</p>}
      <div className="ncJog" inert={!!cfg.pins?.[item.i]}>
        <select aria-label={tr('微调步长|Move by')} value={step} onChange={e=>edit({jog:+e.target.value})}>
          {[1,5,10,25].map(n=><option key={n} value={n}>{n} mm</option>)}
        </select>
        {[[0,1,'↑','上移|Up'],[-1,0,'←','左移|Left'],[1,0,'→','右移|Right'],[0,-1,'↓','下移|Down']].map(([x,y,icon,name])=>
          <button key={icon} aria-label={tr(name)} onClick={()=>move(item,x*step,y*step)}>{icon}</button>)}
        <button onClick={()=>move(item,0,0,cfg.lock?180:90)}><IconRotateClockwise/>{cfg.lock?180:90}°</button>
      </div>
      <div className="ncCaption"><span>{tr('可用矩形余料|Rectangular remnant')}</span><code>{!board.invalid&&board.remnant.every(Boolean)?board.remnant.join(' × ')+' mm':'—'}</code></div>
      {layout.batch&&<button className="pwCardLink" onClick={()=>update({pins:{...cfg.pins,[item.i]:cfg.pins?.[item.i]?null:{x:item.x,y:item.y,angle:item.angle,page:board.n}}})}>{tr(cfg.pins?.[item.i]?'解除位置锁定|Unpin blank':'锁定此件位置|Pin this blank')}</button>}
      {Object.keys(cfg.moves).length>0&&<button className="pwCardLink" onClick={()=>update({moves:{}})}>{tr('恢复自动排版|Reset positions')}</button>}
    </>}
  </>
}
export function ProgramRows({nc,tr}){
  const {board,pose,select}=nc
  if(!pose)return null
  const active=pose.block
  return <><h4>{tr('程序段预览|Program blocks')}<span>{active.index+1} / {board.blocks.length}</span></h4>
    <div className="ncBlocks" ref={el=>{
      if(!el||el.dataset.at===active.code)return
      el.dataset.at=active.code
      const target=el.querySelector('[aria-current]')
      if(target&&(target.offsetTop<el.scrollTop||target.offsetTop+target.offsetHeight>el.scrollTop+el.clientHeight))
        el.scrollTop=target.offsetTop-el.clientHeight*.38
    }}>
    {board.blocks.map(b=><button key={b.code} aria-current={active===b?'step':undefined} disabled={nc.blocked} onClick={()=>select(b.index)}>
      <code>{b.code}</code><small>{nc.mx?b.item.key:"#"+tag(b.item.i)}</small><span>{ncName(b,tr)}</span>
      <b>{ncPoint(b.points[0])}</b>
    </button>)}</div>
    <div className="ncBlockDetail">
      <div><b>{active.code} · {nc.mx?active.item.key:"#"+tag(active.item.i)}</b><span>{tr('板面坐标 · mm|Sheet XY · mm')}</span></div>
      <code>G00　{ncPoint(active.points[0])}</code>
      {active.hole&&active.lead?<><code>G01　{ncPoint(active.points[1])}　F{board.feed}</code>
        <code>G02　I{mm(active.hole[0]-active.points[1][0])}　J0</code><code>G01　{ncPoint(active.points.at(-1))}</code></>:active.hole?<code>G02　I−{mm(active.hole[2])}　J0　F{board.feed}</code>:
        active.radius?<code>G03　I−{mm(active.radius)}　J0　F{board.feed}</code>:
        active.points.slice(1).map((pt,i)=><code key={i}>G01　{ncPoint(pt)}{i?'':'　F'+board.feed}</code>)}
      {!!active.bridge&&<code>{tr('停弧留桥|Stop · bridge')} {active.bridge} mm</code>}
      {active.pickup&&<code>{tr('停弧抬头 · 模拟取件后继续|Arc off · lift and remove disc before resuming')}</code>}
    </div></>
}
function Program({nc,r,tr,update,change}){
  const {cfg}=nc.layout
  return <>
    <Metrics pairs={[[tr('进给 mm/min|Feed mm/min'),r.feed],[tr('空移 mm|Travel mm'),Math.round(nc.board.travel)],[tr('本板估时|Sheet time'),clock(nc.board.seconds)]]}/>
    <h4>{tr('零件切割顺序|Part order')}</h4>
    <Choices tr={tr} label="零件切割顺序|Part order" values={['按件号|By ID','逆序|Reverse','就近优先|Nearest']} value={cfg.order} select={order=>update({order})}/>
    {cfg.priority&&<p>{tr(cfg.priority==='due'?'当前按需料日优先，手动改序后取消。|Due first · override to clear.':'当前优先备齐小批零件，手动调整顺序后取消。|Small kits first · override to clear.')}</p>}
    {r.holes.length>1&&<>
      <h4>{tr('切孔顺序|Bore order')}<span>{tr('先孔后外形|Bores before profile')}</span></h4>
      <Choices tr={tr} label="切孔顺序|Bore order" values={!nc.layout.batch&&r.holes.length===2&&r.row.holes[0][0]<r.row.holes[1][0]?['左孔优先|Left first','右孔优先|Right first']:['图纸孔序|Drawing order','反向孔序|Reverse order']} value={+r.p.reverse} select={i=>change({reverse:!!i})}/>
    </>}
    {nc.layout.batch&&<CutOptions {...{tr,nc,update}}/>}
    <h4>{tr('进给方式|Feed')}</h4>
    <Choices tr={tr} label="进给方式|Feed" values={['标准进给|Standard feed','快速进给|Fast feed']} value={+r.p.rapid} select={i=>change({rapid:!!i})}/>
    <ProgramRows {...{nc,tr}}/>
  </>
}
function Simulation({nc,tr,select}){
  const {board,pose,layout}=nc
  return <>
    <Metrics pairs={[[tr('切割长度|Cut length'),(board.cut/1000).toFixed(2)+' m'],[tr('空移距离|Traverse'),(board.travel/1000).toFixed(2)+' m'],[tr('本板估时|Sheet time'),clock(board.seconds)]]}/>
    {layout.batch&&<section className="ncChecks">
      <b>{tr('模拟校验范围|Simulation checks')} · CT-01</b>
      <span>{tr('轮廓与孔位|Contours & bores')}　{layout.boards.reduce((sum,b)=>sum+b.blocks.length,0)} {tr('段|blocks')}</span>
      <span>{tr('边距 · 轧向 · 引线 · 重切与漏切 · 库存|Margins · Grain · Leads · Coverage · Stock')}</span>
      <span>{tr('工单与版次在提交和派工时复核|Revision and demand rechecked at dispatch')}</span>
    </section>}
    <h4>{tr('仿真监视|Cut monitor')}<span>{pose&&tr(ncPhase[pose.phase])}</span></h4>
    <SheetMap {...{nc,tr,select}}/>
    <div className="ncCaption"><span>{tr('切割头坐标|Head XY')}</span><code>{pose?ncPoint([pose.x,pose.y]):'—'}</code></div>
    {layout.batch&&pose&&<div className="ncCaption"><span>{tr('当前工单|Active order')}</span><code>{pose.block.item.line.order} · {pose.block.item.row.id}</code></div>}
    <div className="ncCaption"><span>{tr('已切件数|Parts cut')}</span><code>{board.blocks.filter(b=>!b.hole&&!b.auxiliary&&b.index<pose?.done).length} / {board.items.length}</code></div>
    <div className={'pwCheckState'+(nc.blocked?' issue':'')}>{nc.blocked?<IconAlertTriangle/>:<IconCheck/>}
      {tr(nc.blocked?'校验未通过|Check failed':'板边、间距、轧向与进给检查通过|Margin, spacing, grain and feed pass')}</div>
    <ProgramRows {...{nc,tr}}/>
    <div className="ncCaption"><span>{tr('全部钢板估时|All sheets')}</span><code>{clock(layout.seconds)}</code></div>
  </>
}
export function NcWorkbench({ctx,review,r,edit,teamData,visit,backPanel,children}){
  const {tr}=ctx,{nc,reset,anchor}=teamData
  const {layout,board,pose,tab,blocked,seek,playing,u,item}=nc
  const {cfg}=layout
  const readOnly=!!teamData.trialTicket?.report||!!(layout.batch&&ctx.engineering.cutting?.started)
  const mix=layout.batch,flat=mix&&tab!=='sim'
  const plotted=item||board.items[0],draw=mix&&plotted?{...r,feed:board.feed,part:plotted.line.part,row:plotted.row,holes:plotted.holes,p:{...cfg,version:plotted.line.version}}:r
  const issue=layout.issues[0]
  const select=a=>{
    if(tab==='nest')edit({slot:a.i})
    else nc.select(board.blocks.findIndex(b=>b.item===a))
  }
  const choose=a=>{
    if(r.key===a.key)return edit({treeOpen:false})
    seek(0)
    visit(2,'program',false,null,{model:a.model,job:a.p.job,filter:review.filter,tab:'nest',top:review.top})
  }
  const change=(values,view={})=>{
    seek(0)
    edit({draft:{...review.draft,...values},...view})
  }
  function update(values,focus){
    if(readOnly)return
    const pack=Object.keys(values).some(k=>['stock','lock','qty','compact','separate','gap','kerf','edge'].includes(k))
    const settings={...cfg,...values,...(pack?{moves:{}}:{})}
    const view=pack?{sheet:0,slot:null}:{}
    if(!mix)return change({nc:settings},view)
    if('order' in values){settings.first=null;settings.priority=null}
    const next=mixedLayout(mix,settings).boards[view.sheet??board.n]
    const selected=focus==null?null:next.blocks.find(b=>b.item.i===focus&&!b.hole)
    seek(selected?selected.start/next.seconds:0)
    edit({...view,batchCfg:settings,slot:pack?null:item?.i,check:null})
  }
  const move=(a,x,y,angle=0)=>{
    const point={x:mm(a.x+x),y:mm(a.y+y),angle:(a.angle+angle)%360}
    const moves={...cfg.moves,[a.i]:point}
    if(mix){if(!cfg.pins?.[a.i]){update({moves});edit({slot:a.i})}}
    else change({nc:{...cfg,moves}},{slot:a.i})
  }
  const page=n=>{seek(0);edit({sheet:n,slot:layout.boards[n].items[0]?.i})}
  const show=id=>{
    if(tab===id)return
    const first=board.blocks.find(b=>b.item===item)
    seek(id==='nest'||blocked?0:tab==='nest'&&first&&review.slot!=null?first.start/board.seconds:u)
    edit({tab:id,slot:item?.i})
  }
  const play=()=>{
    if(playing)return seek(u)
    if(tab==='nest'){
      const first=board.blocks.find(b=>b.item===item)
      seek(first&&review.slot!=null?first.begin/board.seconds:0,true)
      edit({tab:'sim'})
    }else seek(u===1?0:u,true)
  }
  const jump=i=>{
    if(tab==='nest'){edit({tab:'code'});seek(board.blocks[i].start/board.seconds)}
    else nc.select(i)
  }
  const toggle=({fold})=>edit({inspectorClosed:fold})
  const sheets=layout.boards.length
  const search=()=>{ctx.learn?.('done',2);seek(0);edit({search:true,treeOpen:false,attempt:ctx.s.reducedMotion||!ctx.s.autoMotion?Infinity:0,paused:false,proposal:null,highlightOrder:null})}
  const drawings=<Drawings {...{ctx,r,teamData,backPanel,edit,review,choose}}/>
  if(review.search&&mix&&teamData.proposals)return <>{drawings}<OrderSearch {...{layout,tr,review,edit}} data={teamData.proposals}/></>
  if(review.search&&!mix&&!readOnly)return <NestSearch {...{layout,r,tr}} reduced={ctx.s.reducedMotion}
    cancel={()=>edit({search:false})}
    apply={settings=>{
      edit({draft:{...review.draft,nc:settings},search:false,sheet:0,slot:null,check:null,tab:'nest',follow:false})
    }}/>
  const controls={nc,r:draw,tr,update,change:mix?update:change,move,select,review,edit,search}
  return <>
    {drawings}
    <div className="pwCenter">
      <div className="rigTrail">
        <span>{mix?tr('下料批次|Cut batch'):tr(models[r.model])}</span><i>／</i><b>{mix?mix.id:tr(r.part.label)}</b><code>{mix?layout.stock.id:r.part.id}</code>
        <button aria-label={tr('上一张钢板|Previous sheet')} disabled={!board.n} onClick={()=>page(board.n-1)}><IconChevronLeft/></button>
        <strong>{tr('钢板|Sheet')} {tag(board.n)} / {sheets}</strong>
        <button aria-label={tr('下一张钢板|Next sheet')} disabled={board.n===sheets-1} onClick={()=>page(board.n+1)}><IconChevronRight/></button>
      </div>
      {flat&&<CutDrawing {...controls}/>}
      <div className="pwMarks ncPins"  ref={anchor}>
        {!flat&&tab==='nest'&&board.items.map(a=><button key={a.i} aria-label={tr('选择板件|Select blank')+' '+tag(a.i)} aria-pressed={a===item}
          data-issue={layout.issues.some(p=>p.id===a.i)} onClick={()=>select(a)}>{tag(a.i)}</button>)}
      </div>
      <div className="ncOverlay">
        <span>{mix?.material||r.part.material}　{layout.w} × {layout.h} × {layout.thick} mm</span>
        {tab==='nest'?<span>{tr('本板|On sheet')} {board.items.length} {tr('件|pcs')}　{tr('利用率|Yield')} {!board.invalid?board.yield.toFixed(1)+'%':'—'}</span>:
          pose&&!blocked&&<span>{pose.block.code}　{ncPoint([pose.x,pose.y])}</span>}
      </div>
      <div className="revealBar pwTools ncBar" role="group" aria-label={tr('切割仿真控制|Simulation controls')}>
        <button aria-label={tr('上一程序段|Previous block')} disabled={blocked||!pose?.block.index} onClick={()=>jump(pose.block.index-1)}><IconPlayerSkipBack/></button>
        <button className="ncPlay" aria-label={tr(playing?'暂停仿真|Pause simulation':'播放仿真|Play simulation')} disabled={blocked} onClick={play}>
          {playing?<IconPlayerPauseFilled/>:<IconPlayerPlayFilled/>}</button>
        <button aria-label={tr('下一程序段|Next block')} disabled={blocked||!pose||pose.block.index+1>=board.blocks.length} onClick={()=>jump(pose.block.index+1)}><IconPlayerSkipForward/></button>
        <div className="pwOp">{blocked?<b>{tr('请先处理校验问题|Resolve issues')}</b>:tab==='nest'?<span>{tr('播放切割仿真|Play cutting simulation')}</span>:pose&&<>
          <code>{pose.block.code}</code><span>#{tag(pose.block.item.i)} · {ncName(pose.block,tr)}</span><b>{tr(ncPhase[pose.phase])}</b>
        </>}</div>
        {!flat&&tab!=='nest'&&<button className="xLevel ncFollow" disabled={blocked||u===1} aria-pressed={nc.follow} onClick={()=>edit({follow:!nc.follow})}>
          <IconFocus2/>{tr(nc.follow?'整板|Sheet':'跟随刀头|Follow')}</button>}
        {tab!=='nest'&&<button className="xLevel" aria-label={tr('显示空移|Show traverses')} aria-pressed={nc.paths} onClick={()=>edit({paths:!nc.paths})}><IconRoute/>{tr('空移|Travel')}</button>}
        {!flat&&<><button className="xLevel" aria-pressed={!!review.topView} onClick={()=>edit({topView:!review.topView})}><IconLayersIntersect/>{tr(review.topView?'立体|3D':'俯视|Top')}</button>
        <button className="xReset" aria-label={tr('重置视角|Reset view')} onClick={()=>{edit({follow:false,topView:false});reset()}}><IconFocus2/></button></>}
        <div className="pwRail">
          <input type="range" min="0" max="1" step=".0001" value={tab==='nest'?0:u} style={{'--progress':(tab==='nest'?0:u*100)+'%'}} disabled={blocked}
            aria-label={tr('仿真进度|Simulation position')} onChange={e=>{if(tab==='nest')edit({tab:'sim'});seek(+e.target.value)}}/>
          <div className="ncTime"><span>{clock(tab==='nest'?0:u*board.seconds)} / {clock(board.seconds)}</span>
            <span>{tr('加速预览|Accelerated')}　{Math.round((tab==='nest'?0:u)*100)}%</span></div>
        </div>
      </div>
    </div>
    {review.inspectorClosed&&<HudOpen tr={tr} set={toggle}/>}
    <aside className="desk pieceDesk designInspector pwRight" hidden={!!review.inspectorClosed} aria-label={tr('数控编程参数|NC parameters')}>
      <HudTitle tr={tr} title={tr('下料与编程|Nesting & NC')} set={toggle}/>
      <div className="pwModes">{tabs.map((id,i)=><button key={id} aria-pressed={tab===id} onClick={()=>show(id)}>{tr(mix?['智能套料|Nesting','切割编程|Toolpaths','仿真校验|Simulation'][i]:captions[i])}</button>)}</div>
      <div className="scroll pwParams" key={r.key+tab}>
        <div className="changeTitle"><strong>{tr(draw.part.label)}</strong><code>{draw.part.id} · {revisionTag(draw.p)}</code></div>
        <div className="partContext"><span>{draw.part.material} · {draw.part.size} mm</span></div>
        <div className="ncSpec">{tr(teamData.trialTicket?.from===0?'图纸尺寸|Drawing':mix&&!plotted?.line.accepted?'示例下料图|Sample drawing':'工艺卡|Process card')} · {draw.holes.length?tr(teamData.trialTicket?.from===0?'孔径|Bores':'预孔|Pilot')+' '+pilotLabel(draw.row):tr('仅切外形|Profile only')}</div>
        {readOnly&&tab!=='sim'?<><Metrics pairs={[[tr('利用率|Yield'),layout.yield.toFixed(1)+'%'],[tr('件数|Quantity'),cfg.qty],[tr('用板|Sheets'),layout.boards.length]]}/><p>{tr('已提交 · 只读回看|Submitted · Read only')}</p><ProgramRows {...controls}/></>:tab==='nest'?<Nest {...controls}/>:tab==='code'?<Program {...controls}/>:<Simulation {...controls}/>}
        {tab!=='sim'&&!blocked&&<button className="pwSummary" onClick={()=>show(tab==='nest'?'code':'sim')}>
          <span>{tr(tab==='nest'?'查看数控程序|View program':'查看加工仿真|View simulation')}</span>
          <span>{board.blocks.length} {tr('段|blocks')} · {clock(board.seconds)}<IconArrowRight/></span></button>}
      </div>
      <div className="deskFoot pwApproval">
        {blocked&&<button className="pwFix" onClick={()=>{
          if(issue){seek(0);edit({tab:issue.tab||'nest',sheet:issue.page,slot:issue.id})}else show('code')
        }}><IconAlertTriangle/><span>{issue&&tr('钢板|Sheet')+' '+tag(issue.page)+' · '}{tr(issue?.error||r.block[2])}</span><IconChevronRight/></button>}
        {mix?<CheckCut {...{ctx,nc,review,edit,show}}/>:children}
        <small>{tr('刀路与估时仅供仿真，程序不可上机。|Nominal paths and times only. Not machine-ready.')}</small>
      </div>
    </aside>
  </>
}
