// Minute values are illustrative. Each operation owns an independent station.
// Parallel work starts from the same release. Joins wait for all upstream work.
import {welds,operators,cellArm,humanoid} from './simulation.js'
const section=(name,steps,after=[])=>({name,steps,after})
const mobileUnit=(name,min)=>[name,min,humanoid]
const robot=(name,min)=>[name,min,cellArm]
const machine=(name,min)=>[name,min,'设备|Machine']
const mast=[section('槽体与盖板|Box & cover',[
  mobileUnit('槽体组焊|Box fit-up',21),robot('槽体内焊|Inside weld',24),mobileUnit('盖板组焊|Cover weld',17),
  robot('外焊缝焊接|Outer seam',30),mobileUnit('外焊缝补焊|Seam repair',13),mobileUnit('小件组焊|Bracket weld',14)
]),section('校直与清理|Straighten & clean',[
  mobileUnit('校直与清渣|Align & descale',10),machine('校直|Straighten',14),mobileUnit('打磨清渣|Finish',12)
],[0])]
export const routesByLine={
  SF:{name:'滑轮架|Sheave frame',index:6,sections:[
    section('大、小滑轮架体|Frame pair',[mobileUnit('架体组对|Frame fit-up',24),robot('架体焊接|Frame weld',33),mobileUnit('补焊|Repair',15),mobileUnit('打磨|Grind',9)]),
    section('滑轮架底座|Base',[mobileUnit('底座整体组对|Base fit-up',19),robot('底座内焊|Inner weld',27),robot('底座外焊|Outer weld',36),mobileUnit('整体焊接|Finish weld',14),mobileUnit('打磨|Grind',9)]),
    section('滑轮架体|Frame body',[mobileUnit('架体组对|Fit-up',21),mobileUnit('架体焊接|Weld',38),mobileUnit('打磨|Grind',15)]),
    section('滑轮装配与交接|Fit & hand off',[mobileUnit('滑轮安装|Sheave fit',32),machine('转动检查|Rotation test',8)],[0,1,2])]},
  MM:{name:'中桅杆|Middle mast',index:4,sections:[
    section('主厂房|Main shop',welds.slice(0,8).map((x,i)=>[x,[16,19,25,14,33,12,14,18][i],operators[i]])),
    section('辅助厂房|Annex',[machine(welds[8],15),mobileUnit(welds[9],14)],[0])]},
  LM:{name:'下桅杆|Lower mast',index:3,sections:mast},
  UM:{name:'上桅杆|Upper mast',index:5,sections:mast},
  XM:{name:'加长桅杆|Extension mast',index:5,optional:true,sections:mast},
  BX:{name:'箱体|Housing',index:4,optional:true,sections:[
    section('侧板|Side plates',[mobileUnit('侧板组对|Side fit-up',14),mobileUnit('侧板焊接|Side weld',20)]),
    section('箱盖与底板|Lid & base',[mobileUnit('箱盖底板组对|Cover fit-up',18),robot('箱盖底板焊接|Cover weld',27),mobileUnit('减速机座组焊|Gear seat weld',24)]),
    section('整体组焊|Join',[mobileUnit('整体组对|Fit-up',17),robot('整体焊接|Join weld',28),mobileUnit('小件组焊|Brackets',19),mobileUnit('打磨清渣|Grind',15),machine('退火|Anneal',40)],[0,1])]},
  BL:{name:'下料成形|Blank forming',index:4,optional:true,stage:1,sections:[
    section('板材示例|Plate',[machine('切割|Cut',17),machine('自动分拣|Sort',4),machine('校平|Level',5),robot('坡口|Bevel',6),machine('折弯成形|Bend',8)]),
    section('型材示例|Section',[machine('锯割|Saw',9),mobileUnit('型材分拣|Sort',5),mobileUnit('铣坡口|Mill bevel',7)]),
    section('入库|Put away',[machine('立库交接|Store',3)],[0,1])]}
}
export const lineOf=i=>({3:'LM',4:'MM',5:'UM',6:'SF'}[i]||'SF')
export function lineSchedule(line,p,qty=1){
  const spec=routesByLine[line]
  const sections=[],scale=6/(p.weld||6)
  for(const [i,lane] of spec.sections.entries()){
    const parents=lane.after.map(a=>sections[a])
    const start=Math.max(0,...parents.map(a=>a.end))+(line==='MM'&&i===1?7:0)
    const operations=[]
    let end=start,slowest=0
    for(const [n,[label,base,owner]] of lane.steps.entries()){
      const automated=owner===cellArm
      const duration=Math.ceil(base*(automated?scale:1))
      const step={id:line+'-'+(i+1)+'0'+(n+1),label,owner,automated,start:end,duration,end:end+duration}
      operations.push(step);end=step.end;slowest=Math.max(slowest,duration)
    }
    const stop=line==='SF'&&i===1?p.frameStop||0:0
    const capacity=Math.floor((480-stop)/slowest)
    sections.push({...lane,operations,start,end,slowest,stop,capacity,wait:0})
    parents.forEach(parent=>parent.wait=start-parent.end)
  }
  const capacity=Math.min(...sections.map(v=>v.capacity))
  const limit=sections.find(v=>v.capacity===capacity)
  const minutes=Math.max(...sections.map(s=>s.end))
  return {spec,sections,capacity,limit,minutes,days:capacity?Math.ceil(qty/capacity):Infinity}
}


// First-piece playback only. An outage starts at shift opening. The capacity
// model already charges its lost minutes, so playback never charges it twice.
export function parallelPlan(line,p){
  const source=lineSchedule(line,p),sections=[]
  for(const v of source.sections){
    const transfer=v.start-Math.max(0,...v.after.map(i=>source.sections[i].end))
    const ready=transfer+Math.max(0,...v.after.map(i=>sections[i].end))
    const start=Math.max(v.stop,ready),shift=start-v.start
    const operations=v.operations.map(a=>({...a,start:a.start+shift,end:a.end+shift}))
    sections.push({...v,start,end:v.end+shift,operations,wait:0})
    v.after.forEach(i=>sections[i].wait=start-sections[i].end)
  }
  return {...source,sections,minutes:Math.max(...sections.map(v=>v.end))}
}
export function parallelAt(plan,u){
  const time=plan.minutes*Math.min(1,Math.max(0,u))
  return plan.sections.map(v=>{
    const j=time>=v.end?v.operations.length-1:v.operations.findIndex(a=>a.end>time)
    const op=v.operations[j],progress=Math.min(1,Math.max(0,(time-op.start)/op.duration))
    const status=time<v.start?time<v.stop?'offline':'blocked':time<v.end?'active':time<v.end+v.wait?'waiting':'done'
    return {j,op,status,progress}
  })
}
