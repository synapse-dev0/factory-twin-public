import {TwinMark} from './TwinMark'
import {useLanguage,deviceInfo} from './language'
import {useState,useEffect,useRef} from 'react'
import {IconBuildingFactory2,IconSettingsAutomation,IconChartHistogram,IconActivity,IconSearch,IconChevronRight,IconExternalLink,IconCpu,IconArrowRight,IconClockHour4,IconChartLine,IconRoute,IconX,IconMaximize,IconMinimize,IconLayoutDashboard,IconInfoCircle,IconPackage,IconBox,IconPlayerPlay,IconCircleCheck,IconCalendarEvent,IconGauge,IconBolt,IconTargetArrow,IconTool,IconAlertTriangle} from '@tabler/icons-react'
import {duration} from './line'
import {report} from './ProcessStudy'
import {fields} from './process'
import {Scene} from './Scene'
import {StateRing,Timeline,Trend} from './Charts'
import {stages,devices,statusText,history,ago,pad,clock} from './data'

function Clock(){
  const [d,set]=useState(new Date())
  useEffect(()=>{const id=setInterval(()=>set(new Date()),1000);return ()=>clearInterval(id)},[])
  return <time><span>{d.getFullYear()}-{pad(d.getMonth()+1)}-{pad(d.getDate())}</span>{clock(d)}</time>
}
const sections=['Overview','Equipment','Production','Load history']
function Header({page,navigate,about}){
  const {t:tr,zh,toggle}=useLanguage()
  const [full,setFull]=useState(false)
  useEffect(()=>{
    const change=()=>setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange',change);return ()=>document.removeEventListener('fullscreenchange',change)
  },[])
  return <header>
    <div className="brand"><TwinMark/><h1>{tr("Digital Twin")}</h1></div>
    <nav>{[IconBuildingFactory2,IconSettingsAutomation,IconChartHistogram,IconActivity].map((Icon,i)=><button key={i} className={page===i?'active':''} onClick={()=>navigate(i)}><Icon/>{tr(sections[i])}</button>)}</nav>
    <div className="utilities"><button className="language" aria-label={zh?"Switch to English":"切换至中文"} onClick={toggle}><span className={zh?"current":""}>中</span><i/><span className={!zh?"current":""}>EN</span></button><button className="sim" onClick={about} title={tr("About this simulation")}><i/>{tr("Simulation")}</button><Clock/><button aria-label={tr("About")} onClick={about}><IconInfoCircle/></button><button title={tr(full?'Exit fullscreen':'Fullscreen')} onClick={()=>full?document.exitFullscreen():document.documentElement.requestFullscreen()}>{full?<IconMinimize/>:<IconMaximize/>}</button></div>
  </header>
}
function Left({point,device,selectDevice,filter,setFilter}){
  const {t:tr,zh}=useLanguage()
  const [q,setQ]=useState('')
  const query=q.trim().toLowerCase()
  const filtered=devices.filter(d=>(filter===-1||d.status===filter)&&(d.name+d.code+stages[d.stage].name+tr(d.name)+tr(stages[d.stage].name)).toLowerCase().includes(query))
  return <aside className="left"><section className="index">
    <h2><IconCpu/>{tr("Equipment")}<small>{filtered.length}{tr(" assets")}</small></h2>
    <div className="search"><IconSearch/><input aria-label={tr("Search equipment")} placeholder={tr("Search by name or ID")} value={q} onChange={e=>setQ(e.target.value)}/>{q&&<button aria-label={tr("Clear search")} onClick={()=>setQ('')}><IconX/></button>}</div>
    <div className="filters">{['All',...statusText].map((s,i)=><button onClick={()=>setFilter(i-1)} className={filter===i-1?'current':''} key={s}>{tr(s)}</button>)}</div>
    <div className="tree scroll">
      {filtered.map(d=><button key={d.id} className={'row device '+(device===d.id?'current':'')} onMouseEnter={()=>point(d.stage)} onMouseLeave={()=>point(-1)} onFocus={()=>point(d.stage)} onBlur={()=>point(-1)} onClick={()=>selectDevice(d.id)}><i className={'status s'+d.status}/>{tr(d.name)}<small>{d.code}</small></button>)}
      {!filtered.length&&<div className="empty">{tr("No matching equipment")}<button onClick={()=>{setQ('');setFilter(-1)}}>{tr("Clear filters")}</button></div>}
    </div>
  </section></aside>
}
function Stats({line}){
  const {t:tr,zh}=useLanguage()
  const data=[['Output','18','units'],['Target','24','units'],['OEE','86.4','%'],['First pass yield','99.6','%']]
  return <section className="stats"><h2><IconActivity/>{tr("Production")}<small>{tr("Today")}</small></h2>
    {line&&<div className="lineForecast">
      <span>{zh?'已应用方案 · 8 h 预测':'Applied plan · 8 h forecast'}<b>{line.output} {zh?'台':'trucks'}</b></span>
      <span>{zh?'首车下线':'First release'}<b>{duration(line.first)}</b></span>
      <span>{zh?'末车下线':'Last release'}<b>{duration(line.last)}</b></span>
    </div>}
    <p className="sampleLabel">{zh?'以下为独立示例记录':'Separate sample records below'}</p>
    <div className="tiles">{data.map(([label,n,unit],i)=><div key={label}>{tr(label)}<div><strong>{n}</strong><span>{tr(unit)}</span></div></div>)}</div>
  </section>
}
function Feed({choose,show,now}){
  const {t:tr,zh}=useLanguage()
  return <section className="feed">
    <h3><IconClockHour4/>{tr("Recent activity")}<button onClick={show}>{tr("View all")}<IconChevronRight/></button></h3>
    <div className="scroll">{history.slice(0,3).map(([i,text,d,m])=><button key={m} onClick={()=>choose(i)}><i className={'status s'+(m===12?2:0)}/><time>{ago(m,now).slice(0,5)}</time><span>{tr(text)}</span></button>)}</div>
  </section>
}
function Details({index,device,selectDevice,close,model}){
  const {t:tr,zh}=useLanguage()
  const s=stages[index],dev=devices[device]
  const live=model?.i===index?report(model,zh):null
  const params=live?[[zh?'应用方案':'Applied plan',live.name],...fields[index].filter(([k])=>k!=='pause'||model.k).map(([k,c,e,,,,unit])=>[zh?c:e,model[k]+' '+unit]),[zh?'模拟周期':'Simulated cycle',model.total.toFixed(1)+' s']]:s.metrics
  return <aside key={index+':'+device} className="detail scroll">
    <section>
      <h2><IconBox/>{tr(dev?'Equipment details':'Process details')}<button title={tr("Close details")} onClick={close}><IconX/></button></h2>
      <div className="detailTitle"><b>{dev?dev.code:pad(index+1)}</b>{tr(dev?dev.name:s.name)}</div>
      <p>{dev?zh?deviceInfo[device]:['Creates a cutting plan from open orders.','Evaluates sheet utilization and part spacing.','Retrieves steel by grade and thickness.','Follows the programmed cutting path.','Lifts separated plates from the cutting bed.','Feeds stock to the cutting table.','Transports pallets between stations.','Transfers parts between the carrier and dock.','Holds parts until a carrier is available.','Guides the torch along the joint.','Clamps and rotates the workpiece.','Checks seam location and continuity.','Applies paint along the programmed path.','Regulates heating power during curing.','Circulates air through the oven.','Lifts the turntable and boom into position.','Positions the chassis at the assembly station.','Verifies truck functions and records results.'][device]:tr(s.text)}</p>
      {dev&&<div className="io"><span>{tr("Process")}</span>{tr(s.name)}<span>{tr("Status")}</span><span className={'s'+dev.status}>{tr(statusText[dev.status])}</span><span>{tr("Load")}</span>{dev.load}%</div>}
      <div className="io"><span>{tr("Input")}</span>{tr(s.input)}<span>{tr("Output")}</span>{tr(s.out)}</div>
    </section>
    <section><h3>{tr("Process steps")}</h3>{s.steps.map((t,i)=><div className="step" key={i}><span>{i+1}</span>{tr(t)}</div>)}</section>
    <section><h3>{tr("Parameters")}<small>{tr("Simulated")}</small></h3>{params.map(([k,v])=><div className="kv" key={k}>{tr(k)}<b>{tr(v)}</b></div>)}</section>
    <section><h3>{tr("Equipment")}</h3>{devices.filter(d=>d.stage===index).map(d=><button className={'row '+(device===d.id?'current':'')} key={d.name} onClick={()=>selectDevice(d.id)}><i className={'status s'+d.status}/>{tr(d.name)}<small>{tr(statusText[d.status])}</small><IconChevronRight/></button>)}</section>
  </aside>
}
function About({close}){
  const {t:tr,zh}=useLanguage()
  const ref=useRef()
  useEffect(()=>{ref.current.showModal()},[])
  return <dialog ref={ref} onCancel={close} onClick={e=>{if(e.target===ref.current)close()}}>
    <article><h2><IconBuildingFactory2/>{tr("About the simulation")}<button aria-label={tr("Close")} onClick={close}><IconX/></button></h2>
    <h3>{tr("Concrete pump truck manufacturing")}</h3>
    <p>{tr("Follow six stages from steel nesting to final assembly. Select a profile on the sheet or a component on the truck to trace its mounting position. Auto links the projection to the current step.")}</p>
    <p>{tr("District shows the building envelope. Flow shows the sequence of handoffs. In Load history, drag the time marker to compare all six bays. Drag to orbit, scroll to zoom and right-drag to pan. Use the timeline to review a step or choose Play all to follow the full line.")}</p>
    <p>{tr("The layout, dimensions, parts and cycle times are illustrative. Operating values are simulated. This model has no connection to live equipment.")}</p></article>
  </dialog>
}
export function App(){
  const {t:tr,zh}=useLanguage()
  const [model,onModel]=useState(null),[line,onLine]=useState(null)
  const [page,setPage]=useState(0),[selected,set]=useState(-1),[device,setDevice]=useState(-1),[filter,setFilter]=useState(-1)
  const [cycle,setCycle]=useState(false),[records,setRecords]=useState(false),[about,setAbout]=useState(false)
  const [mode,changeMode]=useState('work')
  const [now]=useState(Date.now)
  const [snapshot,measure]=useState(null),[pointed,point]=useState(-1)
  const [reset,refresh]=useState(0)
  function choose(i,auto=false){setCycle(auto===true);set(i);setDevice(-1);changeMode('work');setPage(0)}
  function setMode(k){setPage(0);changeMode(k)}
  function selectDevice(id){choose(devices[id].stage);setDevice(id);setPage(4)}
  function navigate(i){
    refresh(v=>v+1)
    if(i===0){choose(-1);return}
    if(i===3&&selected>=0)choose(-1)
    setPage(page===i?0:i);setFilter(-1);setRecords(false)
  }
  useEffect(()=>{
    const key=e=>{if(e.key==='Escape'&&!about){
      refresh(v=>v+1)
      if(page)setPage(0)
      else if(mode!=='work')setMode('work')
      else choose(-1)
    }}
    window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key)
  },[about,mode,page])
  useEffect(()=>{point(-1)},[page,filter])
  const close=()=>setPage(0)
  return <main>
    <Header page={page===4?0:page} navigate={navigate} about={()=>setAbout(true)}/>
    <div className={'stageArea '+(page===3?'historyOpen':page?'panelOpen':'')}>
      <Scene {...{reset,page,onModel,onLine}} historyOpen={page===3} snapshot={page===3&&!records?snapshot:null} pointed={page===3||page===1?pointed:-1} {...{selected,choose,cycle,setCycle,mode,setMode}} details={page===4} toggleInfo={()=>navigate(4)}/>
      {!!page&&<div className={'drawer glass '+(page===3?'historyDrawer':'')}>
        {page!==4&&<button className="exit" title={tr("Close panel")} onClick={close}><IconX/></button>}
        {page===1&&<Left {...{point,selected,choose,device,selectDevice,page,filter,setFilter}}/>}
        {page===2&&<aside className="overview scroll">
          <Stats line={line}/><StateRing filter={i=>{navigate(1);setFilter(i)}}/><Trend/>
          <Feed {...{choose,now}} show={()=>{choose(-1);setPage(3);setRecords(true)}}/>
        </aside>}
        {page===3&&<Timeline {...{measure,point,selected,choose,records,setRecords,now}}/>}
        {page===4&&selected>=0&&<Details model={model} index={selected} device={device} selectDevice={selectDevice} close={close}/>}
      </div>}
    </div>
    {about&&<About close={()=>setAbout(false)}/>}
  </main>
}
