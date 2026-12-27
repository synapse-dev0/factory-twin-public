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
// Keep the teaching fixture, trajectory and reach calculation in one scale.
// Find two straight demonstration joints on solid plate, with room for
// each rib and its outward fillet. Run once per drawing, never per frame.
export function studyJoints(r){
  const k=Math.min(1.6/r.L,.79/r.W)
  const profile=r.outline.map(([x,y])=>[(x-r.L/2)*k,(r.W/2-y)*k])
  const holes=(r.holes||[]).map(([x,y,h])=>[(x-r.L/2)*k,(r.W/2-y)*k,h*k])
  function intervals(z){
    const edges=[]
    profile.forEach(([x,y],j)=>{
      const [a,b]=profile[(j+1)%profile.length]
      if((y>z)!==(b>z))edges.push(x+(z-y)*(a-x)/(b-y))
    })
    edges.sort((a,b)=>a-b)
    const runs=[]
    for(let i=0;i+1<edges.length;i+=2)runs.push([edges[i]+.012,edges[i+1]-.012])
    return runs
  }
  const joints=[1,-1].map(sign=>{
    let best
    for(let i=0;i<19;i++){
      const z=sign*r.W*k*(.115+i*.017)
      let runs=intervals(z)
      for(const dz of [-.027,.027,.044]){
        const next=intervals(z+sign*dz)
        runs=runs.flatMap(([x,y])=>next.map(([a,b])=>[Math.max(a,x),Math.min(b,y)])).filter(([a,b])=>b>a)
      }
      for(const [cx,cz,h] of holes){
        const q=(h+.015)**2-Math.max(0,Math.abs(cz-z)-.044)**2
        if(q<=0)continue
        const w=Math.sqrt(q)
        runs=runs.flatMap(([a,b])=>[[a,Math.min(b,cx-w)],[Math.max(a,cx+w),b]]).filter(([a,b])=>b>a)
      }
      for(const [a,b] of runs){
        const x=(a+b)/2,length=b-a,score=length-.24*Math.abs(x)+.24*Math.abs(z)
        if(!best||score>best.score)best={x,z,length,score}
      }
    }
    return best
  })
  return {joints,span:Math.min(1.46,...joints.map(j=>j?.length||0))}
}
export function program(cfg=baseline,trial=false){
  if(cfg.handling)return transferProgram(cfg)
  // One continuous groove on each cheek. Split each into two complementary
  // sections, then exchange sides by indexing the work after both tools park.
  const rows=tracks.map(()=>[]),paths=[]
  const put=(i,start,end,key,extra={})=>{
    if(end>start)rows[i].push({i,start,end,key,...extra})
  }
  const delay=cfg.delay||0,span=cfg.span||1.46
  const load=cfg.overlap?0:45,clamp=load+35,ready=Math.max(clamp+20+delay+(trial?6:0),45)
  put(5,0,45,'ready');put(4,load,clamp,'feed');put(3,clamp,ready,'lock')
  let t=ready
  const extra=cfg.work?Math.round((cfg.work-272)/4):0
  const a=[220+extra-Math.ceil(cfg.share/2),200+extra-Math.floor(cfg.share/2)]
  const b=[345+2*extra-a[1],345+2*extra-a[0]]
  const split=[(a[0]-20)/(305+2*extra),(b[0]-20)/(305+2*extra)]
  const edge=(u)=>span*((cfg.reverse?1-u:u)-.5)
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
  // Simplified torch envelope relative to the most restrictive fixture pad.
  const offsets=cfg.offsets||[0,0,0,0],pad=offsets.indexOf(Math.min(...offsets))
  const gap=cfg.clearance-45+offsets[pad]-(cfg.paired?12:0)-Math.max(0,Math.round(((cfg.thick||16)-16)*.26))
  const reach=Math.round(975-span*500-Math.abs(cfg.shift||0))
  if(cfg.span===0)issues.push({time:0,why:'轮廓内无可用焊段 · 退回工装复核|No supported joint · review tooling'})
  if(gap<15)issues.push({time:ready+5,why:'夹具干涉风险 · 调高避让点或复核压块|Clamp risk · Lift or revise tooling'})
  if(reach<0)issues.push({time:ready+6,why:'超出示例工作范围 · 调整基座|Reach exceeded · Reset base'})
  if(![0,15,30,45].includes(cfg.share)||![40,90,140].includes(cfg.clearance)||!Number.isFinite(gap+reach+t)||t<0)issues.push({time:0,why:'参数无效|Invalid settings'})
  if(!cfg.interlock)issues.push({time:index.start,why:'变位缺少双枪退回确认|Missing both-tools-parked interlock'})
  return {gap,reach,pad,span,cfg,trial,rows,paths,ready,clamp,load,index,release:t,total:t+50,waits,issues}
}
export const ratio=(t,a,b)=>Math.min(1,Math.max(0,(t-a)/(b-a)))
export function atTime(plan,t){
  if(plan.cfg.handling)return transferAt(plan,t)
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
  if(!samples?.length||cfg.handling||program(cfg).issues.length)return []
  const rate=samples.reduce((n,x)=>n+x.seconds,0)/samples.reduce((n,x)=>n+x.distance,0)
  return [0,15,30,45].flatMap(share=>[false,true].map(overlap=>{
    const plan=program({...cfg,share,overlap})
    const estimate=plan.paths.map(p=>Math.round(rate*1000*Math.abs(p.to-p.from)))
    const score=plan.ready+120+Math.max(...estimate.slice(0,2))+Math.max(...estimate.slice(2))
    return {score,cfg:plan.cfg,wait:plan.waits[1]}
  })).filter(x=>!program(x.cfg).issues.length&&Number.isFinite(x.score)).sort((a,b)=>a.score-b.score||a.wait-b.wait)
}
export const caseLabel=w=>w?.report?'已回报|Reported':w?.dispatched?'试运行中|In trial':w?.packet?'待试运行|Awaiting trial':w?.requested?'工程改善中|In review':'待改善|Open'
export function transition(w={},action,config){
  if(action==='request')return {...w,requested:true}
  if(action==='send'&&!w.packet){
    const p=program(config)
    if(!p.issues.length&&p.total<=goal)return {...w,requested:true,packet:{...config},revision:(w.revision||0)+1}
  }
  if(action==='dispatch'&&w.packet&&!w.dispatched)return {...w,dispatched:true}
  if(action==='report'&&w.packet&&w.dispatched&&(config?.revision??w.revision)===w.revision&&!w.report&&config?.elapsed>=program(w.packet,true).total)return {...w,report:program(w.packet,true).total}
  if(action==='revise'&&w.packet&&(!w.dispatched||w.report))return {requested:true,revision:w.revision,previous:w.report,draft:w.packet,
    history:[{revision:w.revision,packet:w.packet,report:w.report},...w.history||[]]}
  return w
}

export const transferTracks=['门架横移|Traverse','升降轴|Lift','工位许可|Permit','末端夹具|Gripper','工件输送|Carrier','到位检查|Inspection']
Object.assign(labels,{reset:'回位|Return',pick:'取件|Pick',move:'横移|Move',lower:'落位|Place',check:'确认|Confirm',process:'作业|Work'})
function transferProgram(cfg){
  const duration={CUT:38,PREP:31,MILL:48,PAINT:61,FIT:52}[cfg.handling]
  const start=cfg.overlap?10:16,ready=start+6+(cfg.delay||0),end=ready+duration,total=end+16
  const row=(i,...items)=>items.map(([key,start,end])=>({i,key,start,end}))
  const rows=[row(0,['move',ready,ready+12],['reset',end+4,total]),
    row(1,['pick',start,ready],['lower',ready+12,ready+18],['reset',end,end+4]),
    row(2,['check',0,ready],['process',ready+18,end]),row(3,['lock',start,ready],['hold',ready,ready+18],['release',ready+18,ready+21]),
    row(4,['feed',start-10,start],['out',end,total]),row(5,['check',0,6],['check',ready+18,ready+21])]
  const issues=[]
  if(!cfg.interlock)issues.push({time:ready,why:'工位许可缺失 · 禁止横移|Missing permit · Travel blocked'})
  return {cfg,rows,total,ready,load:start-10,clamp:start,release:end,waits:[0,start-10],issues,index:{start:ready,end:ready+12},paths:[]}
}
function transferAt(p,t){
  const stalled=!p.cfg.interlock&&t>=p.ready
  if(stalled)t=p.ready
  const active=p.rows.map(row=>row.find(e=>e.start<=t&&t<e.end)||{key:'idle'})
  if(stalled)active[0]={key:'wait'}
  const grip=ratio(t,p.clamp,p.ready)-ratio(t,p.ready+18,p.ready+21)
  return {active,grip,stalled,signals:[t>=6,grip===1,t>=p.ready&&p.cfg.interlock,t>=p.ready+18,t>=p.release],
    slide:ratio(t,p.ready,p.ready+12)-ratio(t,p.release+4,p.total),
    lift:ratio(t,p.clamp,p.ready)-ratio(t,p.ready+12,p.ready+18)+ratio(t,p.release,p.release+4)}
}
