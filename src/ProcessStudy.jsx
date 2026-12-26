import {IconX,IconDownload,IconPlayerPlayFilled,IconPlayerPauseFilled,IconRotateClockwise,IconArrowRight,IconAdjustmentsHorizontal} from '@tabler/icons-react'
import {choices,fields,titles,recipes,vehicleAt,weldAt,riskBand,phaseAt} from './process'
import {useLanguage} from './language'
import {chapters} from './chapters'
const num=(x,d=1)=>x.toFixed(d)
const pct=r=>Math.round(r*100)+'%'
const sign=n=>(n>0?'+':'')+num(n)
const pair=n=>(n+1)+' + '+(n+5)
const variant=(m,zh)=>choices[m.i][zh?0:1][m.k]
const sec=t=>num(t)+' s'
export function report(m,zh){
  if(!m)return null
  const t=(a,b)=>zh?a:b
  const [a,b]=m.variants,alt=m.variants[1-m.k],diff=sec(Math.abs(alt.total-m.total))
  const fastest=m.variants[m.fastest],best=variant(fastest,zh)
  const band=riskBand(m.ratio)
  const name=variant(m,zh)
  let reason,quality,formula,legend,kpi,warn=false
  if(m.i===1){
    reason=t('先切两孔，保留外围板材支撑。按 '+best+' 走刀，空移比另一顺序少 '+num(Math.abs(a.rapid-b.rapid),2)+' m，节省 '+diff+'。','Bores first keep the sheet supporting the part. '+best+' saves '+num(Math.abs(a.rapid-b.rapid),2)+' m of rapid travel and '+diff+'.')
    kpi=[t('空移','Rapid'),num(m.rapid,2)+' m',t('相对线能量','Relative input'),pct(m.ratio)]
    quality=band<0?t('输入偏低，关注未切透。','Low input · check for incomplete cuts.'):band>0?t('输入偏高，关注热影响区。','High input · review heat effects.'):t('线能量在示例参考带内。','Input within the example band.')
    warn=!!band
    legend=t('虚线为空移，切口蓝色偏低、绿色居中、红色偏高。','Dashes show rapid travel. Blue, green and red indicate low, reference and high input.')
    formula=t('选件 '+m.part.id+'，含孔轮廓 '+num(m.length,2)+' m。节拍含空移 0.6 m/s、三次穿孔各 2 s、退刀与提取 22 s。功率与速度之比相对 100% 和 2.4 m/min 归一化，示例带为 85%–115%。','Part '+m.part.id+' · '+num(m.length,2)+' m incl. bores. Rapid 0.6 m/s, three 2 s pierces, 22 s retract and lift. Power / feed relative to 100% at 2.4 m/min. Example band 85–115%.')
  }else if(m.i===2){
    reason=t('直道 '+num(a.length)+' m，'+(m.wait?'在交叉口停等 '+m.wait+' s':'交叉口畅通')+'。绕行 '+num(b.length)+' m，含四次轮组换向。计入加减速后，'+best+'快 '+diff+'。','Direct '+num(a.length)+' m with '+m.wait+' s wait. Bypass '+num(b.length)+' m with four steering changes. Including acceleration, '+best+' saves '+diff+'.')
    kpi=[t('里程','Distance'),num(m.length)+' m',t('停车距离','Braking run'),num(m.speed**2/(2*m.accel),2)+' m']
    warn=m.accel>.8
    quality=warn?t('加减速度高于示例值，复核载荷稳定性。','Above the example acceleration limit. Review load stability.'):t('加减速度在示例范围内。','Acceleration within the example range.')
    legend=t('琥珀色为选中路线，蓝框为备选车同刻位置，红色斜纹为占用区。','Amber selected · blue frame shows alternate position at the same time · red stripes occupied.')
    formula=t('全向轮组按分段匀加速、巡航、减速计算。换向每次 0.8 s，装卸及对接共 18 s。停车距离按最高车速平方除以两倍减速度，不含响应延迟。0.8 m/s² 是载荷示例阈值。','Steerable wheels, ramp–cruise–brake model. Steering 0.8 s per change, docking and handling 18 s. Braking from top speed uses v² / 2a without latency. Example load threshold 0.8 m/s².')
  }else if(m.i===3){
    const change=pct(Math.abs(b.peak/a.peak-1))
    reason=t('双枪始终隔着半圈。跳焊先做 1、5 段，再转到 3、7 段，让邻段冷却。比连续焊多用 '+diff+'，邻段余热峰值'+(b.peak<a.peak?'降低':'升高')+change+'。','Opposed torches skip from 1 + 5 to 3 + 7 to cool adjacent sectors. Skipping adds '+diff+' and '+(b.peak<a.peak?'reduces':'raises')+' peak residual exposure by '+change+'.')
    kpi=[t('电弧线能量','Arc input'),num(m.energy,2)+' kJ/mm',t('邻段余热指数','Residual index'),num(m.peak,2)]
    warn=!!band||m.peak>1.1
    quality=band<0?t('输入偏低，复核熔合。','Low input · check fusion.'):band>0?t('输入偏高，复核热变形。','High input · check distortion.'):m.peak>1.1?t('邻段余热偏高，可试调间歇。','High residual index. Compare a longer dwell.'):t('输入与余热均在示例参考带内。','Both indices within example bands.')
    legend=t('琥珀色为施焊段，已焊段由橙转绿表示冷却，淡蓝为待焊段。','Amber active · orange to green cooling · blue pending.')
    formula=t('假设恒压 28 V，线能量按电压 × 电流 ÷ 焊速计算。每段 765 mm。邻段余热为相邻已焊段按 90 s 指数衰减后的相对输入之和，取各次起弧前最大值。参考 268 A、8 mm/s 的 ±15%，余热参考上限 1.10。装夹、对位与检测共 58 s，每转一段 2 s。','Assume 28 V. Arc input = V × A / speed. Each sector ≈765 mm. Peak sum of adjacent prior inputs at ignition with 90 s exponential decay. Example reference 268 A at 8 mm/s ±15%, residual limit 1.10. Handling and checks 58 s, indexing 2 s per sector.')
  }else if(m.i===4){
    reason=t('两侧喷枪同步作业。双程多用 '+diff+'，相对沉积量从 '+pct(a.ratio)+' 增至 '+pct(b.ratio)+'。降低流量或提高走枪速度可减少沉积。','Both guns move together. A second pass adds '+diff+' and raises deposition from '+pct(a.ratio)+' to '+pct(b.ratio)+'. Less flow or faster travel reduces deposition.')
    kpi=[t('喷涂时间','Spray time'),sec(3.96*m.passes/m.speed),t('相对沉积量','Deposition'),pct(m.ratio)]
    warn=!!band||m.dwell<120
    quality=(band<0?t('偏薄，复核漏涂。','Low coverage. '):band>0?t('偏厚，复核流挂。','Excess deposition. '):t('沉积量在示例带内。','In example band. '))+(m.dwell<120?t('炉内时间偏短。','Short oven dwell.'):'')
    legend=t('蓝色偏薄，绿色在示例带内，红色偏厚。炉窗颜色提示停留时间。','Blue low · green reference · red high. Oven windows indicate dwell.')
    formula=t('每程 3.96 m。沉积指数为程数 × 相对流量 × 0.4 ÷ 走枪速度。示例带 85%–115%，炉内时间参考下限 120 s，上料与移送共 28 s。未计算膜厚或化学固化程度。','3.96 m per pass. Deposition = passes × flow fraction × 0.4 / speed. Example 85–115%, oven dwell ≥120 s, handling 28 s. No film thickness or cure prediction.')
  }else{
    reason=t('抽检覆盖 P1、P3、P5，全检额外检查 P2、P4、P6。全检多用 '+sec(m.check*3)+' 检测时间。'+(m.offset>2?'P4 超出示例容差，抽检会漏掉该点。':'当前 P4 未超出示例容差。'),'Sampling checks P1, P3, P5. Adding P2, P4, P6 takes '+sec(m.check*3)+'. '+(m.offset>2?'Sampling misses the P4 fault.':'P4 is within example tolerance.'))
    kpi=[t('检测覆盖','Coverage'),m.sites.length+' / 6',t('返修复检','Rework'),m.hold?'—':sec(m.correction)]
    warn=m.hold||!!m.correction
    quality=m.hold?t('P4 漏检，仿真拦截放行。请改用全检。','Missed P4 fault. Release blocked. Choose all 6.'):m.correction?t('P4 超差，模拟校正后复检。','P4 needs simulated correction and recheck.'):t('未注入超差故障。','No out-of-tolerance fault injected.')
    legend=t('黄圈待检，绿圈已检，灰圈未覆盖，红圈为注入的超差点。红绿线放大显示偏差。','Amber pending · green checked · gray skipped · red test fault. Offset lines exaggerated.')
    formula=t('吊装行程合计 4.794 m。定位、移交、扫描移动及准备共 219 s，放行 20 s。P4 偏差大于 2 mm 时模拟返修 90 s 加单点复检，漏检时停留 1 s 后结束。本模型仅注入 P4 故障。','4.794 m of lifting. Setup and scan travel 219 s, release 20 s. P4 above 2 mm adds 90 s plus one check. Missed fault stops after 1 s. Only P4 is simulated.')
  }
  return {name,reason,kpi,quality,formula,legend,warn}
}

export function liveNote(m,u,zh){
  const t=(a,b)=>zh?a:b
  if(m.i===1){
    const n=u<.27?0:u<.407?1:2
    return m.part.id+'　·　'+(u>=.813?t('退刀提取','Retract and lift'):n===2?t('外轮廓最后切，保持孔位稳定','Cut perimeter last to support the bores'):t('先切内孔，当前孔位 ','Support the blank · bore ')+(m.order[n]+1))+'　'+num(m.feed)+' m/min'
  }
  if(m.i===2){
    const v=vehicleAt(m,(u-.272)/.426)
    const what=u<.272?t('对接上料','Dock and load'):u>=.698?t('到站移交','Dock and unload'):v.action==='wait'?t('等待交叉口放行 ','Waiting ')+sec(v.remain):v.action==='turn'?t('轮组换向','Steering'):num(v.speed,2)+' m/s'
    return variant(m,zh)+'　·　'+what+'　'+num(v.distance)+' / '+num(m.length)+' m'
  }
  if(m.i===3){
    const v=weldAt(m,(u-.27)/.54)
    return variant(m,zh)+'　·　'+(u<.27?t('装夹对位','Clamping'):u>=.81?t('焊缝扫描','Inspect seam'):v.turning?t('转位冷却 ','Index and cool ')+sec(v.job.start-v.t):t('施焊段 ','Sectors ')+pair(v.job.n))+'　'+num(m.energy,2)+' kJ/mm'
  }
  if(m.i===4)return (u<.168?t('上料','Feed'):u>=.896?t('炉内停留 ','Oven ')+sec((u-.896)/.104*m.dwell):u>.61?t('移送入炉','Transfer'):u>.389&&m.k?t('回程喷涂','Return pass'):t('首程喷涂','First pass'))+'　·　'+t('目标沉积 ','Planned deposition ')+pct(m.ratio)
  return variant(m,zh)+'　·　'+(u<.675?t('转台就位后落臂','Seat the turntable before lowering the boom'):u<.845?t('装配检测','Inspection'):m.hold?t('P4 漏检，暂停放行','P4 missed · hold'):u<.93&&m.correction?t('P4 校正与复检','Correct and recheck P4')+' · '+num(m.offset)+' mm':t('模拟放行','Simulated release'))
}
function save(m,base,zh){
  const {name,kpi,reason,quality,formula}=report(m,zh)
  const rows=[[zh?'仿真复核，非设备指令':'Simulation only, not machine instructions',titles[m.i][+!zh],name],
    ...fields[m.i].map(([key,c,e,,,,unit])=>[zh?c:e,m[key],unit]),
    [zh?'已应用周期 s':'Applied cycle s',base.total.toFixed(2)],
    [zh?'周期差 s':'Cycle delta s',(m.total-base.total).toFixed(2)],
    [zh?'理论工位产能变化':'Cell rate change',m.hold?'—':sign((base.total/m.total-1)*100)+'%'],
    ...(m.i===3?m.jobs.map(j=>[pair(j.n),zh?'起弧前余热指数':'Residual at start',num(j.residual,3)]):[]),
    ...m.variants.map(v=>[variant(v,zh),v.total.toFixed(2),'s']),
    kpi.slice(0,2),kpi.slice(2),[reason],[quality],[formula]]
  const text=rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')
  const a=document.createElement('a')
  a.download='simulation-0'+(m.i+1)+'.csv'
  a.href=URL.createObjectURL(new Blob(['\uFEFF',text],{type:'text/csv;charset=utf-8'}))
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
}
export function ProcessStudy({line,m,base,edit,close,apply,playing,progress,toggle,seek}){
  const {zh,t}=useLanguage(),en=+!zh
  const {reason,kpi,quality,formula,legend,warn}=report(m,zh)
  const u=phaseAt(m,progress),diff=m.total-base.total
  const i=m.i,title=titles[i][en],fastest=i<=2
  const {job}=i===3?weldAt(m,(u-.27)/.54):{}
  const old=report(base,zh).kpi
  const maxTime=Math.max(...m.variants.map(v=>v.total))
  const summary=zh?'相对已应用方案的单工位理论产能变化，不计工位间等待。演示已压缩，时间轴显示模拟工时。':'Single-station rate relative to applied settings, excluding inter-station queues. Playback is compressed. The timeline displays simulated work time.'
  const [,steps,names]=chapters[i]
  return <section className="nestStudy glass processStudy" aria-label={title}>
    <h2><IconAdjustmentsHorizontal/>{title}<small>{zh?'仿真 · 未接入设备':'Simulation · offline'}</small>
      <button aria-label={zh?'取消试算':'Discard preview'} onClick={close}><IconX/></button></h2>
    <div className="scroll nestBody">
      <div className="procLabel">{zh?'方案对比':'Compare plans'}
        {fastest&&<button aria-pressed={m.choice<0} className={m.choice<0?'on':''} onClick={()=>edit({choice:-1})}>{zh?'自动选时长较短方案':'Auto · shortest time'}</button>}
        <button onClick={()=>edit(recipes[i])}>{zh?'恢复示例':'Defaults'}</button>
      </div>
      <div className="nestChoices">{m.variants.map(v=><button key={v.k} aria-pressed={v.k===m.k} className={v.k===m.k?'on':''} onClick={()=>edit({choice:v.k})}>
        <span>{variant(v,zh)}</span><b>{sec(v.total)}</b>
        <small>{[null,()=>num(v.rapid,2)+' m '+(zh?'空移':'rapid'),()=>num(v.length)+' m · '+(zh?'等待 ':'wait ')+(v.k?0:v.wait)+' s',
          ()=>(zh?'余热指数 ':'Residual ')+num(v.peak,2),()=>(zh?'沉积量 ':'Deposition ')+pct(v.ratio),
          ()=>v.hold?(zh?'拦截放行':'Release blocked'):(zh?'覆盖 ':'Coverage ')+v.sites.length+'/6'][i]()}</small>
        <i className="cycleBar" style={{width:(100*v.total/maxTime)+'%'}}/>
      </button>)}</div>
      <div className="procInputs">{fields[i].map(([key,c,e,min,max,step,unit])=>
        <label key={key}>{zh?c:e}<input type="range" min={min} max={max} step={step} disabled={key==='pause'&&!m.k} value={m[key]} aria-label={zh?c:e} onChange={e=>edit({[key]:+e.target.value},key)}/>
          <output>{key==='pause'&&!m.k?'—':m[key]+' '+unit}</output></label>)}</div>
      <div className="procDelta" title={summary}><span>{zh?'已应用':'Applied'}　{sec(base.total)}</span><b>{m.hold||base.hold?(zh?'含拦截，不比产能':'Hold · no rate comparison'):sign(diff)+' s　'+sign((base.total/m.total-1)*100)+'% '+(zh?'工位产能':'cell rate')}</b></div>
      {line}
      <div className="procStats">{[0,2].map(n=><span key={n}>{kpi[n]} <b>{old[n+1]!==kpi[n+1]&&<em>{old[n+1]} → </em>}{kpi[n+1]}</b></span>)}</div>
      <p className={warn?'nestError':'nestOK'}>{quality}</p>
      <p className="nestReason">{reason}</p>
      <small>{legend}</small>
      <details><summary>{zh?'计算依据与边界':'Model assumptions'}</summary><small>{formula} {summary} {zh?'指标仅供方案比较，不代表实测质量或合格率。':'For comparison only. No measured quality or yield.'}</small></details>
    </div>
    <div className="procPlayer">
      {i===3&&<div className="weldTimes"><span>{zh?'段号 · 按顺序点选':'Sectors · select pair'}</span><span>{zh?'起弧前余热指数 ':'Residual at start '}{num(job.residual,2)}</span></div>}
      {i===3?<div className="procSteps">{m.jobs.map(v=><button key={v.n} className={job===v?'on':''} onClick={()=>seek(.27+.54*(v.start+(v.end-v.start)*.5)/m.arcTime)}>{pair(v.n)}</button>)}</div>:
        <div className="procSteps">{steps.map((s,k)=><button key={s} className={u>=s&&u<(steps[k+1]||1.01)?'on':''} onClick={()=>seek(s+((steps[k+1]||1)-s)*.48)}>{t(names[k])}</button>)}</div>}
      <div className="procScrub"><button onClick={toggle} aria-label={zh?(playing?'暂停试算':'播放试算'):(playing?'Pause trial':'Play trial')}>{playing?<IconPlayerPauseFilled/>:<IconPlayerPlayFilled/>}</button>
        <input aria-label={zh?'试算进度':'Trial progress'} type="range" min="0" max="1" step=".001" value={progress} onChange={e=>seek(phaseAt(m,+e.target.value))}/>
        <output>{num(progress*m.total)} / {sec(m.total)}</output>
        <button onClick={()=>seek(0,true)} title={zh?'重播试算':'Replay trial'}><IconRotateClockwise/></button></div>
    </div>
    <footer><button onClick={()=>save(m,base,zh)}><IconDownload/>{zh?'导出 CSV':'CSV'}</button>
      <button onClick={()=>edit(baseSettings(base))}>{zh?'还原参数':'Revert'}</button>
      <button disabled={m.hold} onClick={apply}>{zh?'应用并演示':'Apply & play'}<IconArrowRight/></button></footer>
  </section>
}
function baseSettings(base){return Object.fromEntries(Object.keys(recipes[base.i]).map(k=>[k,base[k]]))}
