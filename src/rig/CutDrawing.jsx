import {Scrap,Torch} from './PlateInk'
import React from 'react'
import {models} from './engineeringBatch'
import {tag,blockTime} from './ncPlan'
import {packetName,availablePlates,plateDims} from './mixedCut'
import {cutStamp,cutConflict,submitCut} from './cutFlow'
import {Choices} from './TeamStudies'
import {IconArrowRight,IconCheck,IconChevronRight,IconRotateClockwise} from '@tabler/icons-react'
import './mixedCut.css'

export function CutOrders({ctx,nc,edit,review}){
  const {tr}=ctx,{layout,board,item,seek}=nc
  const {batch,cfg}=layout
  function focus(line){
    if(review.search){
      edit({highlightOrder:review.highlightOrder===line.order?null:line.order,treeOpen:false})
      return
    }
    // An order may span multiple sheets. Keep the operator on this sheet and
    // on the selected program/simulation tab whenever a matching block exists.
    const matches=a=>a.line===line
    const target=board.items.some(matches)?board:layout.boards.find(b=>b.items.some(matches))
    if(!target)return
    const part=item?.line===line?item:target.items.find(matches)
    const block=nc.tab!=='nest'&&!nc.blocked&&target.blocks.find(b=>b.item.i===part.i)
    seek(block?blockTime(target,block,0.01):0)
    edit({slot:part.i,sheet:target.n,tab:block?nc.tab:'nest',treeOpen:false})
  }
  return <div className="mixOrders">
    <div className="bomTitle"><strong>{tr('下料需求|Cut orders')}</strong><code>{batch.id}</code></div>
    <div className="mixMeta mixSource">
      <span>{tr('制造办公室|Plant office')}</span><span>{batch.material} · {batch.thick} mm</span>
      <span>{batch.lines.length} {tr('单|orders')} · {layout.qty} {tr('件|pcs')}</span>
    </div>
    {batch.lines.map(l=>{
      const selected=review.search?review.highlightOrder===l.order:l===item?.line
      const ids=board.items.filter(a=>a.line===l)
      return <button key={l.unit} style={{'--tint':l.color}} className="mixRow" aria-pressed={selected} onClick={()=>focus(l)}>
        <span><code>{l.order}</code><small>{l.repair?tr('补切|Re-cut')+' · ':l.accepted?tr('签收|Issued')+' · ':l.replenish&&tr('补件|Replenishment')+' · '}{tr('需料日|Need')} {l.need}</small></span>
        <b>{tr(models[l.file.model])} · {tr(l.part.label)}<em>× {l.qty}</em></b>
        <span><code>{l.part.id} · R{tag(l.version-1)}</code><small>{review.search?tr(selected?'取消高亮|Clear':'高亮板件|Highlight'):<>{tr('本板|Here')} {ids.length}</>}</small></span>
      </button>
    })}
    {!review.search&&batch.lines.length>1&&<div className="mixCompare">
      <span>{tr('按单分排|By order')}<strong>{layout.individual} {tr('张|sheets')}</strong></span>
      <IconArrowRight/>
      <span>{tr(cfg.separate?'当前排版|Current':'合并排版|Mixed')}<strong>{layout.boards.length} {tr('张|sheets')}</strong></span>
    </div>}
    {batch.lines.some(l=>l.repair)&&<p className="ncWarn">{tr('仅补切报废件，合格后回填原工单。|Re-cut rejects only. Restore the original order on acceptance.')}</p>}
    <p>{tr('工单采用模拟基准图或工厂已签收的版本。|Sample drawings or latest accepted revisions.')}</p>
    {!ctx.engineering.cutting?.started&&<button className="mixLink" onClick={()=>ctx.visitCut(false)}>{tr('查看制造办公室需求|Review plant demand')}<IconChevronRight/></button>}
    {review.batchCfg&&<button className="mixReset" onClick={()=>{seek(0);edit({search:false,batchCfg:null,sheet:0,slot:null,tab:'nest',check:null,follow:false})}}>{tr('重置本批排样|Reset batch')}</button>}
  </div>
}
export function BatchOptions({nc,tr,update}){
  const {cfg,qty,stock,batch}=nc.layout
  return <>
    <h4>{tr(batch.lines.length>1?'排版方式|Grouping':'工单需求|Order quantity')}<span>{batch.lines.length} {tr('单|orders')} · {qty} {tr('件|pcs')}</span></h4>
    {batch.lines.length>1&&<Choices tr={tr} label="排版方式|Grouping" values={['跨单混排|Combine','按单分排|Separate']} value={+cfg.separate} select={i=>update({separate:!!i})}/>}
    <h4>{tr('库存板材|Sheet stock')}<span>{stock.id}</span></h4>
    <select className="ncStock" aria-label={tr('库存板材|Sheet stock')} value={cfg.stock} onChange={e=>update({stock:+e.target.value})}>
      {availablePlates(batch).map(s=><option value={s.stock} disabled={!s.qty} key={s.id}>{s.dims?s.id+' · ':''}{tr(s.offcut?'余料|Offcut':'原板|Stock')} · {plateDims(s).join(' × ')} mm　× {s.qty}</option>)}
    </select>
  </>
}
export function CutOptions({nc,tr,update}){
  const {item,layout:{cfg},pose}=nc
  if(!item||!pose)return <Choices tr={tr} label="引线长度|Lead length" values={['3 mm','5 mm','8 mm']} value={[3,5,8].indexOf(cfg.lead)} select={i=>update({lead:[3,5,8][i]})}/>
  return <>
    <h4>{tr('切入位置|Lead position')}<span>#{tag(item.i)} · {item.row.id}</span></h4>
    <button className="mixLink" onClick={()=>update({first:cfg.first===item.i?null:item.i})}>{tr(cfg.first===item.i?'取消优先切割|Clear priority':'优先切割此件|Cut this part first')}<IconChevronRight/></button>
    <div className="ncCaption"><span>{tr('外形起点|Start edge')}</span>
      <button className="mixEdge" onClick={()=>update({edges:{...cfg.edges,[item.i]:((cfg.edges[item.i]||0)+1)%item.poly.length}},item.i)}>
        <IconRotateClockwise/>{tr('换边|Next edge')} · {(cfg.edges[item.i]||0)+1}/{item.poly.length}</button></div>
    <Choices tr={tr} label="轮廓方向|Direction" values={['顺时针|CW','逆时针|CCW']} value={+cfg.ccw} select={i=>update({ccw:!!i},item.i)}/>
    <h4>{tr('单件微连接|Retention bridge')}<span>{tr('模拟留桥 · 分拣前去除|Simulated · remove before sorting')}</span></h4>
    <Choices tr={tr} label="单件微连接|Retention bridge" values={['关闭|Off','2 mm','4 mm']} value={(cfg.tabs?.[item.i]||0)/2} select={i=>update({tabs:{...cfg.tabs,[item.i]:i*2}},item.i)}/>
    <h4>{tr('引入与引出|Lead in / out')}<span>{tr('割缝补偿|Offset')} ±{cfg.kerf/2} mm</span></h4>
    <Choices tr={tr} label="引线长度|Lead length" values={['3 mm','5 mm','8 mm']} value={[3,5,8].indexOf(cfg.lead)} select={i=>update({lead:[3,5,8][i]},item.i)}/>
  </>
}
export function CheckCut({ctx,nc,review,edit}){
  const {tr,engineering:e,updateEngineering}=ctx,{layout,blocked,seek,tab}=nc
  const state=e.cutting
  const stamp=cutStamp(layout)
  const conflict=!state?.started&&cutConflict(e,layout.batch)
  if(conflict)return <button className="pwFix" onClick={()=>ctx.visitCut(false)}>{conflict[0].part.id} · {tr(conflict[1])} ↗</button>
  const sent=!!state?.layout&&cutStamp(state.layout)===stamp
  const checked=review.check===stamp||sent
  if(state?.started||sent)return <>{state.started&&<div className="mixHint">{tr('已派工 · 试调不会修改车间任务|Dispatched · trials do not alter production')}</div>}<button className="mixPrimary" onClick={()=>ctx.visitCut(false)}>
    {packetName(state)} · {tr(state.started?'查看进度|Shop reports':'前往制造办公室|Open plant office')}<IconArrowRight/></button></>
  if(blocked)return null
  if(tab!=='sim')return <div className="mixHint">{tr('完成套料和编程后，在三维仿真中校验整批。|Check the batch in 3D simulation before sending.')}</div>
  if(!checked)return <button className="mixPrimary" onClick={()=>{seek(nc.u);edit({check:stamp})}}>
    {tr('校验整批刀路|Validate batch')}<IconCheck/></button>
  return <>
    <div className="mixHint ok">{tr('已核对工单件数、路径边界、重切与漏切|Quantities, bounds and path coverage verified')}</div>
    <button className="mixPrimary" onClick={()=>{
      seek(nc.u)
      updateEngineering(prev=>submitCut(prev,layout))

    }}>{tr(state?.layout?'更新任务包至制造办公室|Replace office package':'发送任务包至制造办公室|Send package to office')}<IconArrowRight/></button>
  </>
}
const linePath=pts=>'M'+pts.map(p=>p.join(',')).join(' L')
const ticks=(size,pitch)=>Array.from({length:Math.floor(size/pitch)+1},(_,i)=>pitch*i)
function grab(e,a,move,select){
  if(e.button!==0)return
  const g=e.currentTarget,scale=g.ownerSVGElement.getScreenCTM().a
  const sx=e.clientX,sy=e.clientY
  g.setPointerCapture(e.pointerId)
  const drag=ev=>{
    const dx=Math.round((ev.clientX-sx)/scale),dy=Math.round((sy-ev.clientY)/scale)
    g.setAttribute('transform','translate('+dx+','+dy+')')
    return [dx,dy]
  }
  function clear(){
    g.removeEventListener('pointermove',drag);g.onpointerup=null;g.onlostpointercapture=null;g.removeAttribute('transform')
  }
  g.addEventListener('pointermove',drag);g.onlostpointercapture=clear
  g.onpointerup=ev=>{
    const [x,y]=drag(ev);clear()
    if(Math.hypot(sx-ev.clientX,sy-ev.clientY)>3)move(a,x,y)
    else select(a)
  }
}
// Fit identifiers inside the actual plate. Try the centre first, then
// unobstructed horizontal bands above and below bores. Tiny pieces keep
// their selection number and the sidebar exposes the full drawing ID.
function plateLabel(a,k){
  const narrow=a.w<290*k
  const h=(narrow?17:34)*k
  let best
  for(const f of [.5,.4,.6,.3,.7,.2,.8]){
    const y=a.y+a.h*f
    let left=a.x,right=a.x+a.w
    for(const yy of [y-h,y+h]){
      const cuts=[]
      a.poly.forEach(([x1,y1],i)=>{
        const [x2,y2]=a.poly[(i+1)%a.poly.length]
        if((y1<=yy)!==(y2<=yy))cuts.push(x1+(yy-y1)*(x2-x1)/(y2-y1))
      })
      left=Math.max(left,Math.min(...cuts));right=Math.min(right,Math.max(...cuts))
    }
    let spans=[[left,right]]
    for(const [cx,cy,r] of a.holes){
      if(Math.abs(y-cy)>h+r+6*k)continue
      spans=spans.flatMap(([l,rgt])=>[[l,Math.min(rgt,cx-r-6*k)],[Math.max(l,cx+r+6*k),rgt]])
    }
    for(const [l,r] of spans){
      const score=Math.min((r-l)/k,narrow?110:305)-Math.abs(f-.5)*60
      if(!best||best.score<score)best={x:(l+r)/2,y,score,short:narrow||r-l<220*k}
    }
  }
  return best
}
export function CutDrawing({nc,move,select,tr,update}){
  const {board,layout,item,tab,pose,paths}=nc
  const {w,h,cfg,edge}=layout,plan=tab==='nest',k=w/2000,step=w===3000?250:200
  const active=pose?.block
  const pick=b=>b&&nc.select(b.index)
  const pos=plan?null:pose
  const sequence=board.blocks.filter(b=>!b.hole)
  return <div className="mixDrawing">
    <div className="mixTop"><span><i/>{layout.stock.id}　/　{tr(plan?'套料图|Layout':'切割路径|Toolpaths')}　·　{tr('俯视|Top')} XY</span><span>{tr('单位|Units')}　mm</span></div>
    <svg viewBox={[-111*k,-80*k,w+190*k,h+202*k].join(' ')} aria-label={tr('交互式整板图|Interactive sheet')}>
      <defs>
        <Scrap id="mixScrap" unit={k}/>
        <pattern id="mixGrid" width={50*k} height={50*k} patternUnits="userSpaceOnUse"><path d={'M0 '+50*k+'V0H'+50*k} fill="none" stroke="#85adc9" opacity=".21" strokeWidth={k*1.2}/></pattern>
        <pattern id="mixGrain" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 8L8 0" stroke="#89b6ca" opacity=".26"/></pattern>
        <marker id="mixArrow" viewBox="0 0 10 10" refX="5" refY="5" markerUnits="userSpaceOnUse" markerWidth={21*k} markerHeight={21*k} orient="auto"><path d="M0 0L10 5L0 10L2 5Z" fill="#ffc669"/></marker>
      </defs>
      <g fontSize={21*k} fill="#90afc5" textAnchor="middle">
        {ticks(w,step).map(x=><g key={x}><text x={x} y={h+53*k}>{x}</text><path d={'M'+x+','+h+'v'+18*k} stroke="#80a3b9" strokeWidth={2*k}/></g>)}
        {ticks(h,step).map(y=><g key={y}><text x={-63*k} y={h-y+8*k}>{y}</text><path d={'M0,'+(h-y)+'h'+(-20*k)} stroke="#80a3b9" strokeWidth={2*k}/></g>)}
      </g>
      <g transform={'translate(0 '+h+') scale(1 -1)'}>
        <rect width={w} height={h} fill="url(#mixScrap)" stroke="#758493" strokeWidth={3*k}/>
        <rect width={w} height={h} fill="url(#mixGrid)"/>
        <path d={'M0 0H'+w+'V'+h+'H0Z M'+edge+' '+edge+'V'+(h-edge)+'H'+(w-edge)+'V'+edge+'Z'} fill="url(#mixGrain)"/>
        <rect x={edge} y={edge} width={w-2*edge} height={h-2*edge} strokeDasharray="9 7" stroke="#abc7d6" strokeWidth={1.4*k} opacity=".66" fill="none"/>
        {board.items.map(a=>{
          const label=plateLabel(a,k)
          const b=sequence.find(b=>b.item===a),selected=a===item
          const error=layout.issues.some(q=>q.id===a.i)
          const finished=!plan&&b&&b.index<pose?.done
          const bright=plan||finished
          const tone=error?'#ff8068':a.line.color
          return <g key={a.i} role="button" aria-label={tr('选择板件|Select blank')+' '+tag(a.i)} tabIndex={0}
            aria-pressed={selected} className="mixPiece" style={{color:tone,cursor:plan&&!cfg.pins?.[a.i]?'grab':'pointer'}}
            onKeyDown={e=>{if(e.key==='Enter')plan?select(a):pick(b)}}
            onPointerDown={e=>{if(plan)cfg.pins?.[a.i]?select(a):grab(e,a,move,select)}} onClick={()=>{if(!plan)pick(b)}}>
            <polygon points={a.poly.join(' ')} strokeDasharray={cfg.pins?.[a.i]?'11 5':undefined} fill="currentColor"  fillOpacity={bright?(selected?1:.94):(selected?.38:.18)}
              stroke={selected?'#fff2c7':plan?'#101c28':tone} strokeWidth={(selected?4:2)*k}/>
            <g transform={'translate('+label.x+' '+label.y+') scale(1 -1)'} pointerEvents="none" textAnchor="middle">
              <text y={(label.short?9:-6)*k} fontSize={26*k} fill={bright?'#101c28':'#f4fbff'} fontWeight="600">{plan?'#'+tag(a.i)+(label.short?'':'  '+a.row.id):b?tr('顺序 |Cut ')+tag(sequence.indexOf(b)):'—'}</text>
              {!label.short&&<text y={25*k} fontSize={23*k} fill={bright?'#101c28':'currentColor'}>{a.line.order}</text>}
            </g>
            {a.holes.map(([x,y,r],i)=><circle key={i} cx={x} cy={y} r={r} stroke="currentColor" strokeWidth={2*k} fill="#091723" onClick={e=>{
              if(!plan){e.stopPropagation();pick(board.blocks.find(q=>q.item===a&&q.bore===i))}
            }}/>)}
            {!plan&&selected&&a.poly.map(([x,y],j)=>{
              const [nx,ny]=a.poly[(j+1)%a.poly.length]
              return <circle key={'edge'+j} cx={(x+nx)/2} cy={(y+ny)/2} r={9*k} fill={(cfg.edges[a.i]||0)===j?'#ffbb55':'#d6f9ff'} stroke="#193147" strokeWidth={2*k} onClick={e=>{
                e.stopPropagation();update({edges:{...cfg.edges,[a.i]:j}},a.i)
              }}/>
            })}
          </g>
        })}
        {!plan&&<g pointerEvents="none" fill="none">{board.blocks.map(b=>{
          const chosen=b===active
          const middle=Math.floor((b.points.length-1)/2)
          const a=b.points[middle],d=b.points[middle+1]
          return <g key={b.code}>
            {paths&&<path d={linePath([b.from,b.points[0]])} stroke="#bbcde0" strokeOpacity=".74" strokeWidth={1.5*k} strokeDasharray="8 8"/>}
            {!!b.bridge&&<path d={linePath([b.points.at(-1),b.points[1]])} stroke="#ff8068" strokeWidth={7*k} strokeLinecap="round"/>}
            <path d={linePath(b.points)} stroke={chosen?'#ffc669':b.index<pose.done?'#7eebbe':'#91d7ec'} strokeWidth={(chosen?5:2)*k}/>
            <path d={linePath([a,[(a[0]+d[0])/2,(a[1]+d[1])/2]])} markerEnd="url(#mixArrow)"/>
            <circle cx={b.points[0][0]} cy={b.points[0][1]} r={5*k} fill="#ffbb55"/>
          </g>
        })}{pos&&<Torch pose={pos} unit={k}/>}</g>}
      </g>
    </svg>
    <div className="mixFoot"><span>{tr(plan?layout.batch.lines.length>1?'拖动板件微调 · 颜色对应工单|Drag to adjust · Colors match orders':'拖动板件调整位置|Drag a part to adjust its position':'点孔或轮廓定位程序段 · 点边中圆点更换切入边|Pick a bore or profile · Dots set the starting edge')}</span>
      <code>{item&&item.line.order+'　/　'+item.row.id+'　#'+tag(item.i)}</code></div>
  </div>
}
