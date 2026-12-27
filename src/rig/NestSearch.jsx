import {Scrap} from './PlateInk'
import React,{useEffect,useMemo,useState} from 'react'
import {IconArrowLeft,IconPlayerPauseFilled,IconPlayerPlayFilled,IconRotateClockwise,IconCheck,IconPlayerSkipForward,IconLayoutGrid} from '@tabler/icons-react'
import {nestMoment,searchNest} from './nestSearch'
import {tag} from './ncPlan'
import {goals} from './cutDecision'
import './nestSearch.css'

const names=['顺序平排|In rows','紧凑拼排|Compact','原方案|Original']
const amber='#ffb73e',mint='#58d7c4',red='#ff8c7f'
const tint=a=>a.line?.color||'#79acff'
function Profile({row,tone,active=false}){
  return <g stroke={active?tone:'#121d28'} strokeWidth={active?2.5:1.6} fill={tone} fillOpacity={active?.64:1}>
    <polygon points={row.outline.join(' ')} vectorEffect="non-scaling-stroke"/>
    {row.holes.map(([x,y,r],i)=><circle key={i} cx={x} cy={y} r={r} fill="#081525" fillOpacity="1" vectorEffect="non-scaling-stroke"/>)}
  </g>
}
function Drawing({data,m,tone,tr}){
  const {w,h,edge}=data,unit=Math.max(w/1600,h/850),a=m.part
  const tx=(a,x,y,angle)=>'translate('+x+' '+y+') rotate('+angle+') translate('+(-a.row.dims[0]/2)+' '+(-a.row.dims[1]/2)+')'
  return <svg className="nsSheet" viewBox={[-58*unit,-50*unit,w+116*unit,h+100*unit].join(' ')} aria-label={tr('自动套料匹配过程|Live nesting search')}>
    <defs>
      <Scrap id="nsSteel" unit={unit}/>
    </defs>
    <g fontSize={18*unit} fill="#abcbde" textAnchor="middle">
      <text x={w/2} y={-18*unit}>{w} mm</text>
      <text transform={'translate('+ -18*unit+' '+h/2+') rotate(-90)'}>{h} mm</text>
    </g>
    <g transform={'translate(0 '+h+') scale(1 -1)'}>
      <rect width={w} height={h} stroke="#96bdce" strokeWidth={1.5*unit} fill="url(#nsSteel)"/>
      <rect x={edge} y={edge} width={w-edge*2} height={h-edge*2} fill="none" stroke="#bdc9db" strokeWidth={unit} strokeDasharray={6*unit} opacity=".63"/>
      {m.fixed.map(piece=><g key={piece.i} transform={tx(piece,piece.x+piece.w/2,piece.y+piece.h/2,piece.angle)}>
        <Profile row={piece.row} tone={tint(piece)}/>
      </g>)}
      {!m.settled&&<g stroke={tone} strokeWidth={unit} strokeDasharray={7*unit} opacity=".7">
        <path d={'M0 '+m.pose.y+'H'+w+' M'+m.pose.x+' 0V'+h}/>
        <polygon points={m.pose.poly.join(' ')} fill="none" strokeWidth={2*unit}/>
      </g>}
      <g transform={tx(a,m.x,m.y,m.angle)} opacity={m.fade}><Profile row={a.row} tone={tone} active/></g>
    </g>
  </svg>
}
function SheetSet({plan,w,h,heading,id,slots,highlight,tr,highlightOrder}){
  const rows=Math.max(slots,plan.qty)
  // All sheets in a comparison share a scale. Empty slots show the actual savings.
  const cols=rows>6?3:rows>3?2:1
  const u=w/800,gap=30*u
  const view=[0,0,cols*(w+gap)-gap,Math.ceil(rows/cols)*(h+gap)-gap].join(' ')
  return <section className={'nsSet'+(highlight?' winner':'')}>
    <div><b>{heading}</b><strong>{plan.valid===false?tr('不可用|Invalid'):plan.qty+' '+tr('张|sheets')+' · '+plan.yield.toFixed(1)+'%'}</strong></div>
    <svg viewBox={view} role="img" aria-label={heading}>
      <defs><Scrap id={id} unit={u}/></defs>
      {Array.from({length:rows},(_,i)=>{
        const sheet=plan.pages[i]
        return <g key={i} transform={'translate('+(i%cols)*(w+gap)+' '+Math.floor(i/cols)*(h+gap)+')'}>
          {sheet?<g transform={'translate(0 '+h+') scale(1 -1)'}>
            <rect width={w} height={h} stroke="#758493" strokeWidth={2*u} fill={'url(#'+id+')'}/>
            {sheet.map(a=><g key={a.i} fill={tint(a)} data-order={a.line?.order}
              opacity={highlightOrder&&a.line?.order!==highlightOrder?0.18:1}
              stroke={highlightOrder&&a.line?.order===highlightOrder?'#f4fdff':'#121d28'}
              strokeWidth={(highlightOrder&&a.line?.order===highlightOrder?3.5:1.6)*u}>
              <polygon points={a.poly.join(' ')}/>
              {a.holes.map(([x,y,r],j)=><circle key={j} cx={x} cy={y} r={r} fill="#111c25"/>)}
            </g>)}
          </g>:<g><rect width={w} height={h} rx={7*u} fill="#143533" stroke="#58d7c4" strokeWidth={2*u}/>
            <text textAnchor="middle" x={w/2} y={h/2+15*u} fontSize={44*u} fontWeight="600" fill="#58d7c4">{tr('节省 1 张整板|1 sheet saved')}</text></g>}
        </g>
      })}
    </svg>
  </section>
}
function Comparison({data,tr}){
  const {winner,history,w,h,same}=data
  const before=history[same&&winner!==0&&history[0].valid?0:2],after=history[winner]
  const slots=before.valid?before.qty:0
  return <div className="nsCompare">
    <SheetSet {...{w,h,tr}} plan={before} slots={0} heading={tr(names[before.mode])} id="nsOriginal"/>
    <SheetSet {...{w,h,tr,slots}} plan={after} heading={tr('推荐方案|Recommended')} id="nsProposed" highlight/>
  </div>
}

export function NestSearch({layout,r,tr,reduced,cancel,apply}){
  const data=useMemo(()=>searchNest(layout,r),[layout,r])
  const [u,seek]=useState(reduced?1:0)
  const [playing,play]=useState(!reduced)
  const ended=u>=1
  const intro=(data.trials?.length||0)*540
  const length=intro+data.duration
  useEffect(()=>{
    if(!playing||data.error||ended)return
    let last,frame
    const tick=now=>{
      const dt=last==null||document.hidden?0:Math.min(now-last,110)
      last=now
      if(dt)seek(value=>Math.min(1,value+dt/length))
      frame=requestAnimationFrame(tick)
    }
    frame=requestAnimationFrame(tick)
    return ()=>cancelAnimationFrame(frame)
  },[playing,length,ended])
  const back=<button className="nsBack" onClick={cancel}><IconArrowLeft/>{tr('返回工作台|Back to workbench')}</button>
  if(data.error)return <div className="nsStage nsError">{back}<h3>{tr('当前条件下没有可用方案|No feasible layout')}</h3><p>{tr(data.error)}</p></div>
  const trialIndex=Math.floor(u*length/540)
  const candidate=data.trials[trialIndex]
  const m=nestMoment(data,Math.max(0,(u*length-intro)/data.duration)),a=m.part
  const bestSoFar=candidate&&data.trials.slice(0,trialIndex+1).reduce((a,b)=>a.qty<=b.qty?a:b)
  const comparing=ended&&(!data.same||data.winner!==0&&data.history[0].valid&&data.history[0].qty!==data.history[data.winner].qty)
  const best=data.history[data.winner],current=data.history[2]
  const status=ended?'匹配完成|Complete':m.settled?'放置零件|Place part':m.error?'间距不足 · 换位|Too close · Reposition':'试放轮廓|Test position'
  const tone=ended?tint(a):m.settled?mint:m.error?red:amber
  const toggle=()=>{if(ended)seek(0);play(ended||!playing)}
  const moving=m.settled&&!m.arrived
  const count=m.count-Number(moving)
  const area=moving?(data.frames[m.index-1]?.board===m.board?data.frames[m.index-1].net:0):m.net
  const used=area*100/(data.w*data.h)
  return <div className="nsStage" role="region" aria-label={tr('自动套料|Automatic nesting')}>
    <div className="nsHead">
      {back}
      <strong><IconLayoutGrid/>{tr('自动套料|Automatic nesting')}</strong>
      <span>{layout.batch?.id||r.part.id}　/　{a.row.material} · {data.w} × {data.h} × {layout.thick} mm</span>
      <code>{candidate?tr('组合寻优|Layout search'):comparing?tr('方案对比|Compare layouts'):tr('钢板|Sheet')+' '+tag(m.board)+' / '+best.qty}</code>
    </div>
    <main className="nsMain">
      {candidate?<div className="nsPart"><b>{tr('正在比较排样组合|Testing arrangements')}</b>
        <code className="nsXY">{trialIndex+1} / {data.trials.length}</code>
      </div>:comparing?<div className="nsPart"><b>{tr('方案对比|Layout comparison')}</b>
        <span>{tr('斜纹为余料 · 利用率按零件净面积计算|Hatching shows scrap · Yield uses net part area')}</span>
      </div>:<div className="nsPart"><span style={{color:tone}}>{tr(status)}</span>
        <code>#{tag(a.i)}　{a.line?.order||a.row.id}</code><b>{tr(a.row.label)}</b>
        <code className="nsXY">X {m.pose.x}　Y {m.pose.y}　{m.pose.angle}°</code>
      </div>}
      {candidate?<SheetSet id="nsCandidate" w={data.w} h={data.h} heading={tr('当前排法|Current layout')} plan={candidate} slots={0} tr={tr}/>:
        comparing?<Comparison {...{data,tr}}/>:<Drawing {...{data,m,tone,tr}}/>}
      <div className="nsControls">
        <button onClick={toggle} aria-label={tr(ended?'重新演示|Replay':playing?'暂停套料|Pause nesting':'继续套料|Resume nesting')}>
          {ended?<IconRotateClockwise/>:playing?<IconPlayerPauseFilled/>:<IconPlayerPlayFilled/>}</button>
        <input type="range" min="0" max="1" step=".001" value={u} aria-label={tr('套料过程进度|Nesting progress')}
          onChange={e=>{play(false);seek(+e.target.value)}}/>
        <code>{Math.round(u*100)}%</code>
        <button onClick={()=>{play(false);seek(1)}} disabled={ended}>{tr('查看结果|Skip to result')}<IconPlayerSkipForward/></button>
      </div>
    </main>
    <aside className="nsInfo">
      {candidate?<><h3>{tr('组合寻优|Layout search')}</h3>
        <div className="nsNumbers"><div>{tr('最少用板|Fewest sheets')}<b>{bestSoFar.qty}</b></div>
          <div>{tr('最高利用率|Best yield')}<b>{bestSoFar.yield.toFixed(1)}%</b></div></div>
        <div className="nsYield"><span>{tr('已比较组合|Layouts tested')}</span><b>{trialIndex+1} / {data.trials.length}</b>
          <div><i style={{width:100*(trialIndex+1)/data.trials.length+'%'}}/></div></div>
      </>:<><h3>{tr('板件匹配|Plate matching')}</h3>
      <div className="nsNumbers"><div>{tr('已放置|Placed')}<b>{count} / {data.count}</b></div>
        <div>{tr('已检查位置|Positions checked')}<b>{m.checked}</b></div></div>
      <div className="nsYield">
        <span>{tr('本板已排面积占比|Sheet filled')}</span><b>{used.toFixed(1)}%</b>
        <div><i style={{width:used+'%'}}/></div>
      </div>
      </>}
      <div className="nsRules">{tr('板边余量|Margin')} {layout.cfg.edge} mm　·　{tr('净间距|Gap')} {layout.cfg.gap} mm<br/>
        {tr('割缝|Kerf')} {layout.cfg.kerf} mm　·　{tr(layout.cfg.lock?'锁定轧向|Grain locked':'允许转向|Rotation allowed')}</div>
      {!candidate&&<h3>{tr('方案比较|Compare layouts')}</h3>}
      {!candidate&&data.history.map(v=><div className="nsChoice" data-best={ended&&v.mode===data.winner} key={v.mode}>
        <span>{tr(names[v.mode])}{ended&&v.mode===data.winner&&<IconCheck/>}</span>
        <b>{!ended&&v.mode===data.winner?tr('匹配中|Matching'):v.valid?v.qty+' '+tr('张|sheets')+' · '+v.yield.toFixed(1)+'%':tr('不可用|Invalid')}</b>
        {v.valid&&(ended||v.mode!==data.winner)&&<small>{tr('矩形余料|Offcut')} {(v.strip/1e6).toFixed(2)} m²　·　{tr('空移|Travel')} {(v.travel/1000).toFixed(2)} m</small>}
      </div>)}
      <p>{tr('优先少用钢板，再比较可保留的矩形余料和切割头空移距离。|Fewer sheets first, then more reusable offcut and less traverse.')}</p>
      <div className="nsDecision">
        <p>{candidate?tr('先比较整板组合，再逐件检查轮廓和净间距。|Compare layouts, then check profiles and clearance.'):ended?data.same?tr('当前排样已与推荐方案一致。|The current layout matches the recommendation.'):
          current.valid&&current.qty>best.qty?tr('较原方案少用 '+(current.qty-best.qty)+' 张钢板|Sheets saved '+(current.qty-best.qty)) :
          tr('采用后将更新排样和刀路。|Apply to update the layout and paths.'):tr('橙色为试放，红色为间距冲突，绿色为确认放置。|Amber tests a position, red indicates a conflict, green confirms placement.')}</p>
        <button className="mixPrimary" disabled={!ended} onClick={()=>data.same?cancel():apply(data.settings)}>
          <IconCheck/>{tr(ended&&data.same?'保留当前排样|Keep current layout':'采用推荐方案|Apply recommendation')}
        </button>
      </div>
    </aside>
  </div>
}

// Production orders share the workbench frame and the pilot's yield readout.
// Only complete, checked proposals can become a new cutting program draft.
export function OrderSearch({data,layout,tr,review,edit}){
  const {batch,w,h,cfg}=layout
  const {goal=0,horizon=20}=review
  const {trials=[],choices=[],winner,error}=data
  const {attempt=0,paused,proposal,highlightOrder}=review
  const current=trials[attempt]
  const choice=choices.find(v=>v.mode===proposal)??choices.find(v=>v.mode===winner)??choices[0]
  const other=choices.find(v=>v!==choice&&v.current)??choices.find(v=>v!==choice&&v.mode===winner)??choices.find(v=>v!==choice)
  const name=v=>tr(names[v.mode])+(v.current?tr(' · 当前| · Current'):'')
  const back=()=>edit({search:false})
  const commit=()=>edit({batchCfg:choice.settings,search:false,sheet:0,slot:null,check:null,tab:'code',follow:false})
  const best=current&&trials.slice(0,attempt+1).reduce((a,b)=>a.qty<=b.qty?a:b)
  const fill=v=>v.yield.toFixed(1)+'%'
  const count=v=>v.qty+' '+tr('张|sheets')
  const sheet=(plan,id,heading,highlight=false)=><SheetSet {...{plan,w,h,id,tr,highlight,heading,highlightOrder}} slots={0}/>
  const ready=!current&&!error
  const restart=()=>edit({attempt:0,paused:false,proposal:null})
  return <>
    <div className="pwCenter">
      <div className="rigTrail"><span>{batch.id}</span><i>／</i>
        <b>{tr(ready?'方案对比|Compare layouts':'组合寻优|Nesting search')}</b>
        <code>{batch.material}　{w} × {h} × {layout.thick} mm</code>
      </div>
      <div className="mixDrawing kitSearch nsBatch">
        {error?<div className="nsError"><h3>{tr('当前条件下没有可用方案|No feasible layout')}</h3><p>{tr(error)}</p></div>:<>
          <div className="mxRunStats">
            {(current||other)&&<div><span>{current?tr('当前利用率|Current yield'):tr(names[other.mode])+' · '+tr('利用率|Yield')}</span><b>{fill(current||other)}</b><small>{count(current||other)}</small></div>}
            <div className="mxRecord"><span>{tr(current?'本轮最佳|Best yield':'所选利用率|Selected yield')}</span><b>{fill(best||choice)}</b><small>{count(best||choice)}</small></div>
            {current?<><div><span>{tr('已比较|Compared')}</span><b>{attempt+1}</b><small>{tr('种排法|layouts')}</small></div>
              <button onClick={()=>edit({paused:!paused})}>{paused?<IconPlayerPlayFilled/>:<IconPlayerPauseFilled/>}
                {tr(paused?'继续寻优|Resume search':'暂停寻优|Pause search')}</button></>:
              !!trials.length&&<button onClick={restart}><IconRotateClockwise/>{tr('回看寻优|Review search')}</button>}
          </div>
          {current?sheet(current,'nsCandidate',tr('当前排法|Current layout')):
            other?<div className="nsCompare">{sheet(other,'nsOriginal',name(other))}
              {sheet(choice,'nsProposed',name(choice),true)}</div>:
              sheet(choice,'nsProposed',name(choice),true)}
          <div className="mxRunState">
            <span>{tr(current?paused?'已暂停|Paused':'正在比较排样组合|Comparing layouts': !other?'本轮得到一种可行排法|One layout found in this run':choice.current&&choice.mode===winner?'当前排样已与推荐方案一致|The current layout is recommended':'按零件净面积计算利用率|Yield uses net part area')}</span>
            <code>{highlightOrder||batch.lines.length+' '+tr('单|orders')} · {highlightOrder?batch.lines.find(l=>l.order===highlightOrder)?.qty:layout.qty} {tr('件|pcs')}</code>
          </div>
        </>}
      </div>
    </div>
    <aside className="desk pieceDesk designInspector pwRight kitInspector" aria-label={tr('排样方案|Nesting proposals')}>
      <div className="scroll pwParams">
        <div className="changeTitle"><strong>{tr('库存与工艺条件|Stock and process')}</strong><code>{layout.stock.id}</code></div>
        <div className="nsRules">{tr('板边余量|Margin')} {cfg.edge} mm　·　{tr('净间距|Gap')} {cfg.gap} mm<br/>
          {tr('割缝|Kerf')} {cfg.kerf} mm　·　{tr(cfg.lock?'锁定轧向|Grain locked':'允许转向|Rotation allowed')}</div>
        <h4>{tr('优化目标|Objective')}<span>{tr('统计时长|Window')} <select className="ncWindow" aria-label={tr('统计时长|Window')} value={horizon} onChange={e=>edit({horizon:+e.target.value,proposal:null})}>
          {[10,15,20,30,60].map(m=><option key={m} value={m}>{m} min</option>)}</select></span></h4>
        <div className="ncGoals">{goals.map((g,i)=><button key={g} aria-pressed={i===goal} onClick={()=>edit({goal:i,proposal:null})}>{tr(g)}</button>)}</div>
        <h4>{tr(ready?'选择排样方案|Choose a layout':'组合寻优|Nesting search')}</h4>
        {ready?choices.map(v=><button key={v.mode} className="nsChoice" aria-pressed={v===choice}
          onClick={()=>edit({proposal:v.mode})}>
          <span>{name(v)}{winner===v.mode&&tr(' · 推荐| · Best')}</span>
          <b>{count(v)} · {fill(v)}</b>
          <small>{tr('下料|Cut')} {v.stats.minutes} min　·　{tr('急单|Urgent')} {v.stats.ready}/{v.stats.rush}　·　{tr('备齐|Kits')} {v.stats.kits}/{v.stats.families}</small>
          <small>{tr('领板|Issued')} {v.stats.area.toFixed(2)} m²　·　{tr('余料|Offcut')} {(v.strip/1e6).toFixed(2)} m²　·　{tr('空移|Travel')} {(v.travel/1000).toFixed(2)} m</small>
        </button>):null}
        {ready&&<div className="ncChecks">
          <b>{tr('辅助建议|Recommendation')} · {tr(names[winner])}</b>
          <span>{tr(['优先少领板，再比较矩形余料和空移。|Minimize issued area, then offcuts lost and travel.','先比较指定时间内能完成多少急单，再比较最后一笔急单的下料时间。|Maximize urgent orders ready, then minimize their completion time.','先比较指定时间内备齐板件的机型数，再比较首套下料时间。|Maximize kits in window, then minimize first kit time.','优先缩短整批加工时间，再减少空移。|Minimize total cutting time, then travel.'][goal])}</span>
          <span>{tr('按整板登记进度，模拟换板需 90 秒。急单按最早需料日确定，备料只统计本批同机型板件。|Report by sheet with 90 s per exchange. Earliest due jobs and same-model kits in this batch only.')}</span>
        </div>}
        <button className="mixLink" onClick={back}><IconArrowLeft/>{tr('返回调整库存与工艺|Adjust stock and process')}</button>
      </div>
      <div className="deskFoot pwApproval">
        {current?<button className="rdIssue" onClick={()=>edit({attempt:trials.length})}>{tr('查看方案对比|Compare layouts')}</button>:
          ready&&<button className="rdIssue" onClick={commit}>{tr('采用所选方案并查看刀路|Apply layout and inspect toolpaths')}</button>}
        <small>{tr('只更新本批草稿，仿真校验后再提交制造办公室。|Draft only. Verify in simulation before submitting to the plant.')}</small>
      </div>
    </aside>
  </>
}
