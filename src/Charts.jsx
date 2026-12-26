import {useLanguage} from './language'
import {useEffect,useRef,useState,useMemo} from 'react'
import {init,use,graphic} from 'echarts/core'
import {PieChart,LineChart,BarChart} from 'echarts/charts'
import {GridComponent,TooltipComponent,MarkLineComponent} from 'echarts/components'
import {CanvasRenderer} from 'echarts/renderers'
import {IconPlayerPlayFilled,IconPlayerPauseFilled,IconChevronDown,IconChevronUp,IconChartLine,IconChartDonut} from '@tabler/icons-react'
import {stages,devices,history,statusText,ago,pad} from './data'
use([PieChart,LineChart,BarChart,GridComponent,TooltipComponent,MarkLineComponent,CanvasRenderer])
const axisColor='#98a9c0',border='#344052',sky='#aacce6',teal='#76d8bc',amber='#f6b958'
const tip={backgroundColor:'#182331',borderColor:'#455c73',textStyle:{fontFamily:'Inter',color:'#e5efff',fontSize:12},padding:[6,10],confine:true,transitionDuration:0}
const grad=color=>new graphic.LinearGradient(0,0,0,1,[{offset:0,color:color+'77'},{offset:1,color:color+'08'}])
function Chart({config,click}){
  const dom=useRef(),instance=useRef(),cb=useRef()
  cb.current=click
  useEffect(()=>{
    const chart=instance.current=init(dom.current)
    const observer=new ResizeObserver(()=>chart.resize())
    observer.observe(dom.current)
    chart.on('click',e=>cb.current?.(e))
    return ()=>{observer.disconnect();chart.dispose()}
  },[])
  useEffect(()=>{instance.current.setOption({animation:false,...config},true)},[config])
  return <div className="chart" ref={dom}/>
}
export function StateRing({filter}){
  const {t:tr,zh}=useLanguage()
  const colors=[teal,sky,amber]
  const data=statusText.map((x,i)=>({value:devices.filter(d=>d.status===i).length,name:tr(x),itemStyle:{color:colors[i]}}))
  return <section className="state">
    <h3><IconChartDonut/>{tr("Equipment status")}</h3>
    <div className="stateInfo">
      <div className="ring">
        <Chart config={{tooltip:{...tip,formatter:'{b}　{c} '},series:[{type:'pie',radius:['73%','91%'],padAngle:3,label:{show:false},data,emphasis:{scaleSize:2}}]}} click={e=>filter(e.dataIndex)}/>
        <div><strong>{devices.length}</strong>{tr("Assets")}</div>
      </div>
      <div className="legend">{data.map(({name,value},i)=><button key={i} onClick={()=>filter(i)}><i style={{color:colors[i]}}/>{tr(name)}<b>{value}</b></button>)}</div>
    </div>
  </section>
}
export function Trend({analysis=false}){
  const {t:tr,zh}=useLanguage()
  const [period,set]=useState(0)
  const week=period===1
  const days=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()+i-6);return d.getMonth()+1+'/'+d.getDate()})
  const data=week?[21,23,20,24,23,22,18]:[0,1,3,4,7,8,10,11,13,15,16,18]
  const plan=week?data.map(()=>24):[0,2,4,6,8,10,12,14,16,18,20,22]
  return <section className="trend">
    <h3><IconChartLine/>{tr("Output")}<span className="minor"></span><label className="period"><select value={period} onChange={e=>set(+e.target.value)} aria-label={tr("Date range")}><option value="0">{tr("Last 12 hours")}</option><option value="1">{tr("Last 7 days")}</option></select><IconChevronDown/></label></h3>
    <div className="keys"><span><i/>{tr("Actual")}</span><span><i/>{tr("Target")}</span></div>
    <div className="plot"><Chart config={{grid:{left:27,top:10,right:17,bottom:24},
      tooltip:{...tip,trigger:'axis',valueFormatter:v=>v+' '},
      xAxis:{data:week?days:data.map((_,i)=>pad(new Date(Date.now()-(11-i)*3600000).getHours())+':00'),boundaryGap:week||analysis,axisLine:{show:false},axisTick:{show:false},axisLabel:{color:axisColor,fontSize:11,hideOverlap:true,showMaxLabel:true,interval:week?'auto':2}},
      yAxis:{type:'value',min:0,max:24,interval:6,axisLabel:{color:axisColor,fontSize:11},splitLine:{lineStyle:{color:border,type:'dashed'}}},
      series:[{name:tr('Actual'),data,type:analysis?'bar':'line',barMaxWidth:24,smooth:.22,symbolSize:4,showSymbol:false,lineStyle:{width:2},itemStyle:{color:sky},areaStyle:{color:grad(sky)}},{name:tr('Target'),data:plan,type:'line',showSymbol:false,lineStyle:{width:1.5,type:'dashed'},itemStyle:{color:'#9ba9c2'}}]}}/></div>
  </section>
}
const levels=['#aac2d5','#86a7c5','#abd3da','#afbedc','#adc9df','#90b3c9']
function speed(i,k){
  const noise=n=>Math.sin(n*71+i*19)*.5+.5
  const cutoff=Math.floor(k/21)
  return Math.round(Math.min(99,(noise(cutoff)<.16?.19:.8)*(50+noise(k)*24+noise(k*.09)*27+Math.cos(i+k*.38)*13)))
}
export function Timeline({measure,point,selected,choose,records,setRecords,now}){
  const {t:tr,zh}=useLanguage()
  const [period,setPeriod]=useState(8),[fold,setFold]=useState(false),[index,seek]=useState(144),[running,run]=useState(false)
  const [anchor,setAnchor]=useState(Date.now)
  useEffect(()=>{const id=setInterval(()=>setAnchor(Date.now()),60000);return ()=>clearInterval(id)},[])
  const counts=144
  const start=Math.floor((anchor-period*3600000)/60000)
  const at=j=>new Date((start+Math.round(j*period*60/counts))*60000)
  const label=j=>ago(0,at(j)).slice(0,5)
  useEffect(()=>{if(records)setFold(false)},[records])
  const configs=useMemo(()=>stages.map((s,i)=>({grid:{bottom:1,top:2,left:0,right:0},
    xAxis:{type:'category',data:Array.from({length:counts+1},(_,j)=>j),boundaryGap:false,show:false},
    yAxis:{min:0,max:104,show:false},
    series:[{type:'line',lineStyle:{width:1.2},itemStyle:{color:levels[i]},areaStyle:{color:grad(levels[i])},smooth:.24,symbol:'none',data:Array.from({length:counts+1},(_,j)=>speed(i,Math.round(+at(j)/60000)))}]})),[start,period])
  useEffect(()=>{
    if(records){run(false);point(-1);return}
    measure({values:configs.map(o=>o.series[0].data[index]),time:label(index),fold})
  },[index,records,configs,fold])
  useEffect(()=>()=>{point(-1);measure(null)},[])
  useEffect(()=>{
    if(!running)return
    if(index===counts){run(false);return}
    const id=setTimeout(()=>seek(index+1),155)
    return ()=>clearTimeout(id)
  },[running,index])
  return <div className={'timeline '+(fold?'fold':'')}>
    <div className="timeHead"><button className={!records?'active':''} onClick={()=>{setRecords(false);setFold(false)}}>{tr("Load history")}</button><button className={records?'active':''} onClick={()=>{setRecords(true);setFold(false)}}>{tr("Event log")}</button>
    {!records&&<div className="scanControl"><button title={tr(running?'Pause history':'Replay history')} onClick={()=>{if(index===counts)seek(0);run(!running)}}>{running?<IconPlayerPauseFilled/>:<IconPlayerPlayFilled/>}</button><time>{label(index)}</time></div>}
    {!records&&!fold&&<label className="period"><select aria-label={tr("Load period")} value={period} onChange={e=>setPeriod(+e.target.value)}>{[1,8,24].map(h=><option value={h} key={h}>{tr("Last ")}{h}{tr(" h")}</option>)}</select><IconChevronDown/></label>}
    <button className="foldBtn" title={tr(fold?'Expand':'Collapse')} onClick={()=>setFold(!fold)}>{fold?<IconChevronUp/>:<IconChevronDown/>}</button></div>
    {!fold&&(records?<div className="records scroll"><div><span>{tr("Time")}</span><span>{tr("Process")}</span><span>{tr("Equipment")}</span><span>{tr("Event")}</span></div>{history.map(([i,text,d,m])=><button key={m} onClick={()=>choose(i)}><span>{ago(m,now)}</span><span>{tr(stages[i].name)}</span><span>{tr(d)}</span><span>{tr(text)}</span></button>)}</div>:
      <div className="waves">
      <div className="waveNames">{stages.map(({name},i)=><button key={i} className={i===selected?'selected':''} onMouseEnter={()=>point(i)} onMouseLeave={()=>point(-1)} onClick={()=>choose(i)}><i style={{color:levels[i]}}/>{tr(name)}</button>)}</div>
      <div className="wavePlots">
        {configs.map((config,i)=><div key={i} className={'wave '+(i===selected?'selected':'')}><Chart config={config}/></div>)}
        <div className="axis">{Array.from({length:9},(_,j)=><span key={j}>{label(j*18)}</span>)}</div>
        <input type="range" min="0" max={counts} step="1" value={index} aria-label={tr("Sample time")} aria-valuetext={label(index)}
          onChange={e=>{run(false);seek(+e.target.value)}} onMouseLeave={()=>point(-1)} onMouseMove={e=>{
            const rect=e.currentTarget.getBoundingClientRect()
            point(Math.max(0,Math.min(5,Math.floor((e.clientY-rect.top)/rect.height*6))))
          }}/>
        <div className={'cursor '+(index>130?'flip':'')} style={{left:index/counts*100+'%'}}>{configs.map((o,i)=><span key={i}>{o.series[0].data[index]}%</span>)}<b>{label(index)}</b></div>
      </div></div>)}
  </div>
}
