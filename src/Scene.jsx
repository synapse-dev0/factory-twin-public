import {LineStudy,LineEntry,LinePin,useSchedule} from './LineStudy'
import {ProcessStudy,liveNote} from './ProcessStudy'
import {recipes,titles,evaluate,fractionAt,phaseAt,playMap,previewPhase} from './process'
import {NestStudy,rationale} from './NestStudy'
import {defaults} from './nesting'
import {useLanguage} from './language'
import {loadColor} from './site'
import {useEffect,useRef,useState,useMemo} from 'react'
import {IconPlus,IconMinus,IconFocusCentered,IconTags,IconBox,IconLayoutGrid,IconPlayerPlayFilled,IconPlayerPauseFilled,IconChevronLeft,IconChevronRight,IconArrowBackUp,IconRotateClockwise,IconStack2,IconBinaryTree2,IconCube,IconListDetails,IconArrowRight,IconRepeat,IconArrowNarrowRight,IconX,IconChevronDown,IconInfoCircle} from '@tabler/icons-react'
import {stages,pad} from './data'
import {mount} from './engine'
import {chapters} from './chapters'
import {components,systems} from './product'

const modes=[['holo','Hologram',IconCube],['explode','Exploded',IconStack2],['trace','Part trace',IconBinaryTree2]]
const stamp=v=>pad(Math.floor(v/60))+':'+pad(Math.floor(v%60))
function demoLength(i,m){
  if(!m)return chapters[i]?.[0]||1
  if(m.playback)return m.playback.total
  const reference=evaluate(i,recipes[i],defaults.compact.parts[4])
  return chapters[i][0]*m.total/reference.total
}
export function Scene({reset,page,onModel,onLine,historyOpen,snapshot,pointed,selected:i,choose,cycle,setCycle,mode,setMode,details,toggleInfo}){
  const {t:tr,zh}=useLanguage()
  const el=useRef(),world=useRef(),marks=useRef([]),controller=useRef()
  const [cutSlot,setCutSlot]=useState(4)
  const [applied,commit]=useState({options:defaults,kind:'compact'})
  const [trial,change]=useState(null),[slot,setSlot]=useState(4)
  const review=i===0&&!!trial
  const state=review&&trial.options[trial.kind].valid?trial:applied
  const plan=state.options[state.kind]
  const beforeStudy=useRef()
  function openStudy(){
    if(review){closeStudy();return}
    if(page)setMode(mode)
    beforeStudy.current={playing,seconds:clock.current.seconds,mode,part,system}
    pause(true);jump(length);setSlot(cutSlot);change(applied);setMode('trace');setPart(cutSlot%3);setSystem(components[cutSlot%3].system)
  }
  function closeStudy(save=false,cut=false){
    const prev=beforeStudy.current
    change(null)
    if(save){
      setCutSlot(slot);commit(trial)
      setMode('work')
      if(cut)choose(1)
      else {jump(length);pause(true)}
    }else{
      setPart(prev.part);setSystem(prev.system);setMode(prev.mode)
      jump(prev.seconds);pause(!prev.playing)
    }
  }
  const [spread,setSpread]=useState(100)
  const [scale,setScale]=useState('exterior')
  const far=scale==='district'||scale==='exterior',flow=scale==='flow'
  const [labels,showLabels]=useState(true),[top,setTop]=useState(false)
  const [sec,setSec]=useState(0),[playing,setPlay]=useState(false),[speed,setSpeed]=useState(1)
  const [part,setPart]=useState(1),[system,setSystem]=useState(-1),[hover,setHover]=useState(-1)
  const clock=useRef({seconds:0,speed:1,playing:false})
  const [plans,savePlans]=useState(recipes)
  const [draft,setDraft]=useState(null)
  const studying=i>0&&draft?.stage===i
  const piece=plan.parts[cutSlot]
  const base=useMemo(()=>i>0?evaluate(i,plans[i],piece):null,[i,plans,piece])
  const model=useMemo(()=>studying?evaluate(i,draft.settings,piece):base,[studying,draft,base,i,piece])
  const length=useMemo(()=>demoLength(i,model),[i,model])
  const cuts=useMemo(()=>(chapters[i]?.[1]||[]).map(u=>fractionAt(playMap(model),u)),[i,model])
  const steps=chapters[i]?.[2]||[]
  const fraction=Math.max(0,Math.min(1,sec/length))
  const phase=phaseAt(playMap(model),fraction)
  const j=cuts.filter(v=>v<=sec/length).length-1
  const overview=i<0
  const sync=mode==='work'
  const visible=!overview&&(studying||mode!=='hidden')
  const view=overview||!visible?'hidden':sync?(i<3?'trace':i===4?'holo':'explode'):mode
  const cutPiece=plan.parts[cutSlot]
  const partId=sync?(i===0?[0,1,2,1,cutPiece.type][j]??1:i===1?cutPiece.type:i===4?0:i===5?2:1):part
  const sys=sync?(i===5?[0,3,4,5][j]??0:components[partId].system):view==='trace'||system<0?components[partId].system:system
  const mapped=components.findIndex(c=>c.system===sys)
  const pause=b=>{clock.current.playing=!b;setPlay(!b);if(b)setSec(clock.current.seconds)}
  const jump=v=>{clock.current.seconds=v;setSec(v)}
  const lineFrame=useRef()
  const schedule=useSchedule({plans,applied,trial,draft,i,slot,cutSlot,playing,pause,jump,savePlans,setCutSlot,commit,setDraft,change,setMode,reset,page,mode,setCycle})
  const linked=!!schedule.state
  const beforeTrial=useRef()
  function seek(u,run=false,next=model){
    pause(true)
    jump(demoLength(i,next)*fractionAt(playMap(next),u))
    if(run)pause(false)
  }
  function edit(patch,key){
    const settings={...(studying?draft.settings:plans[i]),...patch}
    const next=evaluate(i,settings,piece)
    setDraft({stage:i,settings})
    const target=key==='dwell'?.976:key==='lift'?.52:previewPhase(next)
    seek(target,false,next)
  }
  function startTrial(){
    if(studying){finishTrial();return}
    beforeTrial.current={playing,seconds:clock.current.seconds}
    if(page)setMode(mode)
    edit({})
  }
  function finishTrial(save=false){
    setDraft(null)
    if(save){
      savePlans(p=>p.map((v,j)=>j===i?draft.settings:v))
      jump(0);pause(false);setMode('work')
    }else{
      const old=beforeTrial.current
      jump(old.seconds);pause(!old.playing)
    }
  }
  function hit(k,unit,direct=false,slotId){
    if(studying)return
    if(review&&slotId!=null)setSlot(slotId)
    if(direct)setMode("trace")
    if(!unit){setPart(k);setSystem(components[k].system);return}
    const n=components.findIndex(c=>c.system===k)
    setSystem(k)
    if(n>=0)setPart(n)
    if(view==='trace'||sync)setMode(n>=0&&i<3?'trace':'explode')
  }
  function progress(v){
    if(v>=length&&clock.current.playing){
      pause(true)
      if(cycle&&!studying&&!model?.hold){if(i<5)choose(i+1,true);else choose(-1)}
    }
    setSec(v)
  }
  function enter(n,auto=false){
    if(linked){if(n>=0)schedule.patch({tab:n});return}
    if(n===-1){scope('plant');return}
    choose(n,auto)
  }
  function scope(name){
    setHover(-1);setScale(name)
    world.current.scope(name)
  }
  controller.current={choose:enter,hit,progress}
  useEffect(()=>{
    world.current=mount(el.current,marks.current,n=>controller.current.choose(n),(...args)=>controller.current.hit(...args),()=>clock.current,n=>controller.current.progress(n))
    return ()=>world.current.dispose()
  },[])
  useEffect(()=>{
    setDraft(null);change(null);jump(0);pause(i<0);setSpread(100);if(i>=0)setScale('plant');setSystem(-1);setPart(i===4?0:i===5?2:1);setTop(false);setHover(-1)
  },[i])
  useEffect(()=>{
    Object.assign(clock.current,{model,duration:length,study:studying})
  },[model,length,studying])
  useEffect(()=>onModel(base),[base,onModel])
  useEffect(()=>onLine(schedule.base),[schedule.base,onLine])
  useEffect(()=>{if(page&&studying)finishTrial()},[page,studying])
  useEffect(()=>{world.current.setPlan(plan,state.options.straight,cutSlot)},[state,plan,cutSlot])
  useEffect(()=>world.current.review(review?slot:-1),[review,slot])
  useEffect(()=>{if(page&&review)change(null)},[page,review])
  useEffect(()=>world.current.language(zh),[zh])
  useEffect(()=>{
    if(linked)world.current.lineMode(lineFrame.current,'plant')
    world.current.show(linked?-1:i,linked?'hidden':view,partId,sys,top,sync)
    if(!linked)world.current.lineMode(null,scale)
  },[linked,i,view,partId,sys,top,sync])
  useEffect(()=>{
    if(linked)world.current.lineUpdate(schedule.line,schedule.snapshot,schedule.state.tab)
  },[linked,schedule.line,schedule.snapshot,schedule.state?.tab])
  const wasTrial=useRef(false),draftStage=useRef(i)
  useEffect(()=>{
    world.current.processChanged(studying!==wasTrial.current&&i===draftStage.current)
    wasTrial.current=studying
    draftStage.current=i
  },[studying,model,i])
  const active=pointed>=0?pointed:hover
  useEffect(()=>{world.current.highlight(overview&&!linked?active:-1)},[active,overview,linked])
  useEffect(()=>{world.current.flow(flow&&!historyOpen&&!linked)},[flow,historyOpen,linked])
  useEffect(()=>{world.current.separate(spread/100)},[spread])
  useEffect(()=>{world.current.measure(snapshot?.values,snapshot?.fold)},[snapshot])
  const previousReset=useRef(reset)
  useEffect(()=>{
    if(reset!==previousReset.current&&overview){
      setHover(-1);setTop(false);scope('plant')
    }
    previousReset.current=reset
  },[reset])
  useEffect(()=>{if(historyOpen)setScale('plant')},[historyOpen])

  function play(){
    if(sec>=length)jump(0)
    pause(playing)
  }
  function switchMode(k){
    setPart(mapped>=0?mapped:partId)
    setSystem(sys)
    setMode(k===mode?'work':k)
  }
  useEffect(()=>{
    const key=e=>{
      if(linked){
        if(!document.querySelector('dialog[open]')){
          if(e.key==='Escape'){e.stopImmediatePropagation();schedule.close()}
          if(e.code==='Space'&&!e.target.closest('button,select,input,summary')){e.preventDefault();schedule.toggle()}
        }
        return
      }
      if(studying&&!document.querySelector('dialog[open]')&&e.key==='Escape'){
        e.stopImmediatePropagation();finishTrial();return
      }
      if(review){
        if(e.key==='Escape'){e.stopImmediatePropagation();closeStudy()}
        return
      }
      if(e.code==='Space'&&i>=0&&!e.target.closest('button,select,input,dialog')&&!document.querySelector('dialog[open]')){
        e.preventDefault();play()
      }
    }
    window.addEventListener('keydown',key,true);return ()=>window.removeEventListener('keydown',key,true)
  })
  return <section className={linked?'theatre aerial lineMode':'theatre '+(review?'reviewing ':studying?'reviewing trialOpen ':'')+(overview?'aerial':'closeup')+(flow?' tracing':'')+(snapshot?' measuring':'')+(far?' district':'')}>
    <div className="viewport" ref={el} aria-label={tr("Interactive pump truck production line")}>
      <div className="projection" hidden={linked||!visible} aria-label={tr("Linked truck model")} title={tr("Drag to rotate or select a component")}/>
      <svg className="leader" style={{display:visible&&!linked?'block':'none'}}><path/><circle r="3"/><circle className="seat" r="7"/><circle className="seat" r="9"/></svg>
    </div>
    {stages.map((s,n)=><button key={n} className={linked?'pin linePin '+(schedule.state.tab===n?'focus':''):'pin '+(active===n?'chosen':active>=0?'muted':'')} ref={node=>marks.current[n]=node}
      hidden={!linked&&((!labels&&!snapshot)||!overview||far)} onMouseEnter={()=>setHover(n)} onMouseLeave={()=>setHover(-1)} onClick={()=>enter(n)}
      style={snapshot?{'--tone':loadColor(snapshot.values[n])}:undefined}>
      {linked?<><LinePin schedule={schedule} n={n}/><i/><em/></>:<><b>{pad(n+1)}</b>{tr(s.name)}<i/><em/>{snapshot?<strong>{snapshot.values[n]}%</strong>:active===n&&<span>{tr(s.out)} <IconArrowRight/></span>}</>}</button>)}
    {linked?<LineStudy schedule={schedule} frame={lineFrame} top={top} flip={()=>setTop(!top)} resetView={()=>{setTop(false);world.current.frame()}}/>:<>
    <div className="vtitle">
      {overview?<><small>{tr(snapshot?'Simulated load':historyOpen?'Operations':scale==='exterior'?'Factory exterior':far?'Industrial district':flow?'Process flow':'Production line')}</small><h2>{tr(snapshot?tr('Bay load')+' · '+snapshot.time:far?'Pump truck plant':'Concrete pump truck')}</h2></>:
       <button className="glass" onClick={()=>choose(-1)}><IconArrowBackUp/>{tr('Overview')}</button>}
      {i>=0&&<><strong>{pad(i+1)}  {tr(stages[i].name)}</strong><button className={'glass '+(details?'on':'')} onClick={toggleInfo}><IconListDetails/>{tr("Details")}</button></>}
      {i>0&&<button className="glass studyButton" aria-expanded={studying} onClick={startTrial}><IconBinaryTree2/>{titles[i][+!zh]}</button>}
      {i===0&&<button className="glass studyButton" aria-expanded={review} onClick={openStudy}><IconBinaryTree2/>{zh?'套料试算':'Nesting study'}</button>}
      {!overview&&!review&&!studying&&<LineEntry schedule={schedule}/>}
    </div>
    {studying&&<ProcessStudy line={<LineEntry schedule={schedule} compact/>} m={model} base={base} edit={edit} close={()=>finishTrial()} apply={()=>finishTrial(true)} playing={playing} progress={fractionAt(model,phase)} toggle={play} seek={seek}/>}
    {model&&(i!==1||studying)&&<div className="decision">{liveNote(model,phase,zh)}</div>}
    {review&&<NestStudy line={<LineEntry schedule={schedule} compact/>} trial={trial} change={change} idx={slot} select={k=>hit(k%3,false,false,k)} close={()=>closeStudy()} apply={cut=>closeStudy(true,cut)}/>}
    {!review&&!studying&&(i===0||i===1)&&<div className="decision">{i===0?rationale(plan,Math.max(0,j),zh,state.options.straight.valid):<>{cutPiece.id} · {tr(components[cutPiece.type].name)}　{(zh?[
      '以板材左上角定位，X '+cutPiece.left+' / Y '+cutPiece.top+' mm，转角 '+cutPiece.angle+'°。',
      '先切两个内孔，利用周围板材固定工件，减少移位。',
      '内孔完成后再切外轮廓，最后分离板件。',
      '切割头退回后，吸盘提取板件。'
    ]:[
      'Sheet datum · X '+cutPiece.left+' / Y '+cutPiece.top+' mm · '+cutPiece.angle+'°',
      'Cut both bores while the surrounding sheet holds the plate.',
      'Cut the outer profile last to free the plate.',
      'Retract the torch before lifting the plate.'
    ])[Math.max(0,j)]}</>}</div>}
    {snapshot&&<div className="loadKey">{['0–34','35–64','65–84','85–100%'].map((s,n)=><span key={s}><i style={{background:loadColor([0,35,65,85][n])}}/>{tr(s)}</span>)}</div>}
    {overview&&!historyOpen&&<div className="scope glass">{['Exterior','Plant','Flow','District'].map((s,n)=><button key={s} className={scale===s.toLowerCase()?'on':''} onClick={()=>scope(s.toLowerCase())}>{tr(s)}</button>)}<LineEntry schedule={schedule}/></div>}
    {overview&&far&&<button className="facilityPin" onClick={()=>scope('plant')}><IconLayoutGrid/>{tr("Open plant")}<IconArrowRight/></button>}
    {!overview&&<div className="inspect glass">
      <button onClick={()=>setMode(visible?'hidden':'work')} title={tr(visible?'Hide projection':'Show projection')}>{visible?<IconX/>:<IconCube/>}{tr(visible?'Hide':'Projection')}</button>
      {visible&&<><button className={sync?'on':''} onClick={()=>setMode('work')}>{tr("Auto")}</button>
        {modes.map(([k,label,Icon])=><button key={k} className={mode===k?'on':''} onClick={()=>switchMode(k)}><Icon/>{tr(label)}</button>)}</>}
    </div>}
    {visible&&<div className="inContext">
      {mode==='explode'&&<label className="separation">{tr("Separation")}<input type="range" min="0" max="100" value={spread} aria-label={tr("Assembly separation")} onChange={e=>setSpread(+e.target.value)}/><output>{spread}%</output></label>}
      <div className="caption"><span>{tr(view==='trace'?'Part trace':view==='explode'?(sync&&i===5?'Assembly':'Exploded'):'Hologram')}</span>
      {mapped>=0&&<><strong>{components[mapped].id} · {tr(components[mapped].name)}</strong><IconArrowRight/></>}{tr(systems[sys])}</div>
      <div className="selectParts">{view==='trace'?components.map((c,n)=><button key={n} aria-label={c.id+' '+tr(c.name)} className={n===partId?'on':''} onClick={()=>hit(n,false,true)}>{c.id}</button>):<>
      <select aria-label={tr("Assembly group")} value={sys} onChange={e=>hit(+e.target.value,true)}>{systems.map((name,n)=><option value={n} key={n}>{tr(name)}</option>)}</select>
      {mapped>=0&&<button onClick={()=>switchMode('trace')}>{tr("Trace part")}</button>}</>}<small>{tr("Illustrative")}</small></div>
    </div>}
    <div className={"camera glass "+(visible?"shift":"")}>
      {!overview&&!top&&<button title={zh?'跟随作业点':'Follow operation'} onClick={()=>world.current.track()}><IconFocusCentered/></button>}
      {overview&&!far&&<button title={tr("Process labels")} className={labels?'on':''} onClick={()=>showLabels(!labels)}><IconTags/></button>}
      <button title={tr(top?'3D view':'Top view')} className={top?'on':''} onClick={()=>{setTop(!top)}}>{top?<IconBox/>:<IconLayoutGrid/>}</button>
      <button title={tr("Zoom in")} onClick={()=>world.current.zoom(1.23)}><IconPlus/></button>
      <button title={tr("Zoom out")} onClick={()=>world.current.zoom(.813)}><IconMinus/></button>
      <button title={tr("Reset view")} onClick={()=>{setTop(false);setScale('plant');world.current.frame()}}><IconRotateClockwise/></button>
    </div>
    {overview&&<div className="gesture">{tr("Drag to orbit　 /　 Scroll to zoom")}</div>}
    {i>=0&&<div className="playback glass">
      <div className="transport">
        <button title={tr(playing?'Pause':'Play')} className="go" onClick={play}>{playing?<IconPlayerPauseFilled/>:sec>=length?<IconRotateClockwise/>:<IconPlayerPlayFilled/>}</button>
        <div className="action"><select aria-label={tr("Choose step")} value={Math.max(0,j)} onChange={e=>{jump(length*cuts[+e.target.value]+.004);pause(false)}}>{steps.map((s,n)=><option key={s} value={n}>{tr(s)}</option>)}</select><small>{tr("Step ")}{Math.max(1,j+1)} / {steps.length}</small><span>{tr(steps[j]||steps[0])}</span></div>
        <time>{stamp(Math.min(sec,length))} <span>/ {stamp(length)}</span></time>
        <button className="rate" title={tr("Playback speed")} onClick={()=>{let v=speed===1?2:speed===2?.5:1;clock.current.speed=v;setSpeed(v)}}>{speed}×</button>
        <button title={tr("Replay stage")} onClick={()=>{jump(0);pause(false)}}><IconRotateClockwise/></button>
        <button className={'sequence '+(cycle?'on':'')} onClick={()=>{if(!cycle){if(sec>=length)jump(0);pause(false)}setCycle(!cycle)}}><IconRepeat/>{tr("Auto-next")}</button>
      </div>
      <div className="scrub">
        <progress value={Math.min(sec,length)} max={length}/>
        <input aria-label={tr("Progress")} type="range" min="0" max={length} step=".01" value={sec} onChange={e=>{pause(true);jump(+e.target.value)}}/>
        {cuts.slice(1).map(c=><i key={c} style={{left:c*100+'%'}}/>)}
      </div>
      <div className="stepButtons">{steps.map((s,n)=><button key={s} className={j===n?'lit':''} onClick={()=>{jump(length*cuts[n]+.004);pause(false)}}>{pad(n+1)}  {tr(s)}</button>)}</div>
    </div>}
    <div className="dock glass">
      <button className={'startTour '+(i>=0?'return':'')} onClick={()=>i<0?enter(0,true):choose(-1)}>{i<0?<IconPlayerPlayFilled/>:<IconBuilding/>}{tr(i<0?'Play all':'Overview')}</button>
      {stages.map((s,n)=><button key={n} className={i===n?'lit':''} onMouseEnter={()=>setHover(n)} onMouseLeave={()=>setHover(-1)} onClick={()=>{if(i===n){setDraft(null);change(null);jump(0);pause(false);world.current.frame()}else enter(n)}}><b>{pad(n+1)}</b>{tr(s.name)}</button>)}
    </div>
    </>}
  </section>
}
function IconBuilding(){return <IconLayoutGrid/>}
