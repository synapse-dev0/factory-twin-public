// Local teaching model. All clocks are seconds. Never exports machine instructions.
export const baseline={share:0,overlap:false,clearance:90,interlock:true,reverse:false}
export const suggested={...baseline,share:45,overlap:true}
export const stationId='SF-W02'
export const ticket='WA-01'
export const goal=525
export const batchSize=6
export const tracks=['机器人 A|Robot A','机器人 B|Robot B','回转变位机|Positioner','定位夹具|Clamps','托盘输送|Shuttle','焊枪自检|Torch check']
export const labels={
  ready:'自检|Check',feed:'上料|Load',lock:'夹紧|Clamp',hold:'保持夹紧|Clamped',release:'松夹|Release',out:'出料|Exit',
  approach:'接近|In',back:'退枪|Out',index:'回转 180°|Index 180°',wait:'等待|Wait',weld:'焊接|Weld',idle:'待机|Idle',fixed:'锁止|Locked'
}
export function program(cfg=baseline,trial=false){
  // One continuous groove on each cheek. Split each into two complementary
  // sections, then exchange sides by indexing the work after both tools park.
  const rows=tracks.map(()=>[]),paths=[]
  const put=(i,start,end,key,extra={})=>{
    if(end>start)rows[i].push({i,start,end,key,...extra})
  }
  const load=cfg.overlap?0:45,clamp=load+35,ready=Math.max(clamp+20+(trial?6:0),45)
  put(5,0,45,'ready');put(4,load,clamp,'feed');put(3,clamp,ready,'lock')
  let t=ready
  const a=[220-Math.ceil(cfg.share/2),200-Math.floor(cfg.share/2)]
  const b=[345-a[1],345-a[0]]
  const split=[(a[0]-20)/305,(b[0]-20)/305]
  const edge=(u)=>1.46*((cfg.reverse?1-u:u)-.5)
  for(let pass=0;pass<2;pass++){
    const max=Math.max(a[pass],b[pass])
    for(let i=0;i<2;i++){
      const span=(i?a:b) // opposite tool's share is never counted twice
      const length=(i?b:a)[pass],side=i^pass
      const seam={id:'W0'+(paths.length+1),i,pass,side,start:t+10,end:t+length-10,
        from:edge(pass?split[side]:0),to:edge(pass?1:split[side])}
      paths.push(seam)
      put(i,t,t+10,'approach',{seam})
      put(i,seam.start,seam.end,'weld',{seam})
      put(i,seam.end,t+length,'back',{seam})
      put(i,t+length,t+max,'wait',{for:span[pass]>length?1-i:null})
    }
    put(2,t,t+max,'fixed')
    t+=max
    if(!pass){put(2,t,t+30,'index');t+=30}
  }
  put(3,ready,t,'hold');put(3,t,t+15,'release');put(4,t+15,t+50,'out')
  const waits=rows.slice(0,2).map(row=>row.reduce((n,e)=>n+(e.key==='wait'?e.end-e.start:0),0))
  const index=rows[2][1]
  const issues=[]
  if(cfg.clearance<60)issues.push({time:ready+5,why:'进枪净空不足 60 mm · 调高避让点|Approach below 60 mm · Raise waypoint'})
  if(!cfg.interlock)issues.push({time:index.start,why:'变位缺少双枪退回确认|Missing both-tools-parked interlock'})
  return {cfg,trial,rows,paths,ready,clamp,load,index,release:t,total:t+50,waits,issues}
}
export const ratio=(t,a,b)=>Math.min(1,Math.max(0,(t-a)/(b-a)))
export function atTime(plan,t){
  const {rows,ready,release,index,clamp,load,cfg,total}=plan
  const stalled=!cfg.interlock&&t>=index.start
  if(stalled)t=index.start
  const active=rows.map(row=>row.find(e=>e.start<=t&&e.end>t)||{key:'idle'})
  if(stalled)active[2]={key:"wait"}
  const angle=ratio(t,index.start,index.end)
  const locked=t>=ready&&t<release
  const parked=active.slice(0,2).every(e=>e.key==='wait'||e.key==='idle')
  const grip=ratio(t,clamp,ready)-ratio(t,release,release+15)
  const pallet=ratio(t,load,clamp)+ratio(t,release+15,total)-1
  const signals=[t>=45,locked,parked,locked&&parked&&cfg.interlock,active.slice(0,2).some(e=>e.key==='weld')]
  return {stalled,active,angle,locked,parked,grip,pallet,signals}
}
export function observe(plan){
  return plan.paths.map(p=>({id:p.id,start:p.start,seconds:p.end-p.start,distance:Math.round(Math.abs(p.to-p.from)*1000)}))
}
// Fit travel time per mm from the four observed segments, then rank
// a finite set of validated splits. No network, trained policy or PLC.
export function evaluate(samples,cfg){
  if(!samples?.length)return []
  const rate=samples.reduce((n,x)=>n+x.seconds,0)/samples.reduce((n,x)=>n+x.distance,0)
  return [0,15,30,45].flatMap(share=>[false,true].map(overlap=>{
    const plan=program({...cfg,share,overlap})
    const estimate=plan.paths.map(p=>Math.round(rate*1000*Math.abs(p.to-p.from)))
    const score=plan.ready+120+Math.max(...estimate.slice(0,2))+Math.max(...estimate.slice(2))
    return {score,cfg:plan.cfg,wait:plan.waits[1]}
  })).sort((a,b)=>a.score-b.score||a.wait-b.wait)
}
export const caseLabel=w=>w?.report?'已回报|Reported':w?.dispatched?'试运行中|In trial':w?.packet?'待试运行|Awaiting trial':w?.requested?'工程改善中|In review':'待改善|Open'
export function transition(w={},action,config){
  if(action==='request')return {...w,requested:true}
  if(action==='send'&&!w.packet){
    const p=program(config)
    if(!p.issues.length&&p.total<=goal)return {...w,requested:true,packet:{...config},revision:(w.revision||0)+1}
  }
  if(action==='dispatch'&&w.packet&&!w.dispatched)return {...w,dispatched:true}
  if(action==='report'&&w.dispatched&&!w.report&&config?.elapsed>=program(w.packet,true).total)return {...w,report:program(w.packet,true).total}
  if(action==='revise'&&w.packet&&(!w.dispatched||w.report))return {requested:true,revision:w.revision,previous:w.report,draft:w.packet}
  return w
}
