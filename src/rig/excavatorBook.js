// Illustrative design drawings. Installed coordinates are in millimetres, and
// each target is the centre of one part in its assembly's service plane (m).
import {assemblyBook,machined,sourced,standard,suffix} from './partBook.js'
import {partTargets} from './partFan.js'
import {models,projectCodes} from './engineeringBatch.js'

const labels=['履带底盘|Undercarriage','回转平台|Upper structure','驾驶室|Operator cab','动臂|Boom','斗杆|Stick',
  '铲斗与连杆|Bucket & linkage','液压油缸|Hydraulic cylinders','液压管路|Hydraulic lines','铰接销轴|Pivot joints','推土铲|Dozer blade']
const codes=['TR','UP','CB','BM','ST','BK','CY','HY','PJ','DB']
const pair=[-1,1]
const series=(n,f)=>Array.from({length:n},(_,i)=>f(i))
const mm=a=>a.map(x=>Math.round(1000*x))
const cache=new Map()
export function excavatorBook(model){
  if(cache.has(model))return cache.get(model)
  if(model!==1&&model!==2)throw new Error('Invalid excavator model')
  const mini=model===1,code=projectCodes[model],names=labels.slice(0,mini?10:9)
  const groups=names.map(()=>[])
  const reach=mini?5.52:6.68,wrist=reach+1.10
  // Only the common travel, deck and cab drawings are shared with the rig.
  // The digging platform has a slew motor in place of the hoisting winches.
  for(const [index,rows] of [assemblyBook(0),assemblyBook(1).slice(0,13)].entries()){
    for(const [n,row] of rows.entries()){
      const group=index===1&&n>=6?2:index
      let targets
      if(!index){
        targets=partTargets(row,n).map(([u,v])=>[u*.001,v*.001])
        // Reserve a clear lane for the slew ring and both track loops.
        if(n===10)targets=targets.map(([u,v])=>[u+Math.sign(u)*(Math.abs(u)>5?1.48:1.15),v+.32])
        if(n>=5)targets=targets.map(([u,v],i)=>[u-Math.sign(row.positions[i][2])*.72,v])
      }
      if(group===1)targets=[[[2.35,-2.2]],[[-5.7,-2.05]],[[-2.4,.73]],[[-2.4,3.05]],
        series(20,i=>[i<10?-5.7:.44,(i%10-4.5)*.31+.75]),[[1.3,3.05]]][n]
      if(group===2)targets=[[[0,-2.08]],[[4.52,.5]],[[2.58,.5],[-2.58,.5]],
        series(6,i=>[(i-2.5)*.39,.5]),[[0,2.66]],series(3,i=>[3.5,i*.47-2.75]),[[-3.1,2.65],[3.1,2.65]]][n-6]
      groups[group].push({...row,index:group,targets,base:true})
    }
  }
  function add(group,section,label,finish,shape,dims,positions,targets,options={}){
    const id=code+'-'+codes[group]+suffix(groups[group].length)
    const size=shape==='ring'?'Ø'+dims[0]+' / Ø'+dims[2]+' × '+dims[1]:shape==='hose'?'Ø'+dims[0]:(shape==='rod'?'Ø':'')+dims.join(' × ')
    const material=({bodyPaint:'Q355B',rubber:'NBR',wire:'304',steel:'40Cr',wear:'NM400',zinc:'45',chrome:'42CrMo',cast:'ZG35',bronze:'CuSn10',aluminium:'6061'})[finish]||'Q355B'
    groups[group].push({index:group,id,section,label,shape,finish,dims,size,material,process:machined,
      positions:positions.map(([x,y,z,a=0])=>[...mm([x,y,z]),a]),qty:positions.length,targets,...options})
  }
  const frame='回转驱动|Swing drive'
  const travel='行走驱动|Travel motors'
  add(0,travel,'行走马达|Travel motor','cast','rod',[518,440],pair.map(s=>[-2.305,.62,s*.945]),[[-3.28,3.32],[3.28,3.32]],{axis:'z',process:sourced,motor:'travel'})
  add(1,frame,'回转马达|Swing motor','cast','rod',[544,890],[[.12,2.35,-.84]],[[4.1,1.1]],{axis:'y',process:sourced,motor:'swing'})
  add(1,frame,'减速机壳体|Reducer housing','gunmetal','ring',[705,390,320],[[.12,2.08,-.84]],[[4.1,-.06]],{axis:'y'})
  add(1,frame,'输出轴|Output shaft','steel','rod',[236,746],[[.12,1.76,-.84]],[[5.35,.72]],{axis:'y'})
  add(1,frame,'安装螺栓|Mounting bolts','zinc','rod',[80,164],series(8,i=>[.12+.31*Math.sin(i*Math.PI/4),2.32,-.84+.31*Math.cos(i*Math.PI/4)]),
    series(8,i=>[4.1+.94*Math.cos(i*Math.PI/4),2.66+.45*Math.sin(i*Math.PI/4)]),{axis:'y',sides:6,process:standard,material:'10.9'})
  const arm=[[.11,2.21],[.36,2.01],[.83,2.08],[3.27,5.58],[3.6,5.78],[reach-.05,5.02],[reach+.30,5.18],[reach+.27,5.57],[3.87,6.64],[3.24,6.69],[2.79,6.34]]
  const stick=[[reach-.42,5.64],[reach-.28,5.93],[reach+.35,5.9],[reach+.55,5.56],[wrist+.28,1.04],[wrist-.05,.81],[wrist-.39,1.07],[reach-.29,4.92]]
  function plate(i,section,label,finish,points,thick,zs,targets,bores=[]){
    const axis=k=>points.map(p=>p[k]),lo=k=>Math.min(...axis(k)),hi=k=>Math.max(...axis(k))
    const x=(hi(0)+lo(0))/2,y=(hi(1)+lo(1))/2
    add(i,section,label,finish,'profile',mm([hi(0)-lo(0),hi(1)-lo(1),thick]),zs.map(z=>[x,y,z]),targets,
      {points:points.map(([a,b])=>mm([a-x,b-y])),bores:bores.map(([a,b,r])=>mm([a-x,b-y,r]))})
  }
  // The arms are welded boxes. Both cheeks, each web and every stiffener
  // separate at the second level. The same cut profiles form the desk models.
  function girder(i,points,w,thick,bores,edge,section,side,web,centres,targets){
    plate(i,section,side,'bodyPaint',points,thick,pair.map(s=>s*(w-thick)/2),centres,bores)
    edge.forEach(([a,b],k)=>{
      const [x,y]=points[a],[X,Y]=points[b],len=Math.hypot(X-x,Y-y)
      add(i,section,web[k],'bodyPaint','box',mm([len,thick,w-2*thick]),[[(x+X)/2,(y+Y)/2,0,Math.atan2(Y-y,X-x)]],[targets[k]])
    })
  }
  const bm='动臂箱体|Boom structure',st='斗杆箱体|Stick structure',reinforce='铰点加强|Pivot reinforcement'
  girder(3,arm,.57,.036,[[.52,2.39,.2],[3.12,5.93,.17],[reach,5.32,.17]],[[2,3],[10,0],[4,5],[7,8]],bm,
    '动臂侧板|Boom side plate',['下盖板|Lower web','上盖板|Upper web','前段底板|Nose web','前段盖板|Nose cover'],
    [[-3.68,.1],[3.68,.1]],[[-.75,.2],[.75,.2],[-3.9,-3.34],[3.9,-3.34]])
  plate(3,reinforce,'动臂耳板|Boom lug','bodyPaint',[[.09,2.23],[.49,2.05],[1,2.19],[2.05,3.93],[1.62,4.28]],.067,[-.318,.318],[[-7.45,-1.66],[7.45,-1.66]],[[.52,2.39,.19]])
  plate(3,reinforce,'动臂加强板|Boom doubler','bodyPaint',[[2.33,5.57],[2.89,6.33],[3.26,6.5],[3.73,6.51],[3.52,5.72],[2.8,5.46]],.045,[-.307,.307],[[-7.45,1.65],[7.45,1.65]],[[3.12,5.93,.17]])
  girder(4,stick,.4,.035,[[reach,5.32,.17],[wrist,1.08,.11]],[[3,4],[6,7]],st,
    '斗杆侧板|Stick side plate',['前腹板|Front web','后腹板|Rear web'],[[-2.95,0],[2.95,0]],[[-.9,0],[.9,0]])
  plate(4,reinforce,'斗杆连接板|Stick link','bodyPaint',[[reach-.36,5.1],[reach-.29,5.91],[reach+.31,6.08],[reach+.38,5.31],[reach+.18,4.94]],.045,[-.222,.222],[[-2.95,3.43],[2.95,3.43]],[[reach,5.32,.17],[reach+.06,5.84,.095]])
  const bucket='斗体与耐磨件|Bucket shell & wear kit',link='铲斗连杆|Bucket linkage'
  plate(5,bucket,'铲斗侧板|Bucket side plate','wear',[[wrist-.78,.12],[wrist-.31,.43],[wrist-.21,1.25],[wrist+.36,1.38],[wrist+.66,1.04],[wrist+.74,.57],[wrist+.58,.25],[wrist+.31,.08]],.094,[-.59,.59],[[-2.85,.3],[2.85,.3]],[[wrist,1.08,.119],[wrist+.24,.87,.07]])
  plate(5,bucket,'铲斗弧底板|Bucket shell','gunmetal',[[wrist-.83,.045],[wrist+.29,.04],[wrist+.56,.14],[wrist+.74,.48],[wrist+.7,.89],[wrist+.54,1.18],[wrist+.34,1.19],[wrist+.54,.81],[wrist+.53,.44],[wrist+.25,.23],[wrist-.79,.17]],1.15,[0],[[0,.3]])
  add(5,bucket,'主切削刃|Cutting edge','wear','box',[260,79,1290],[[wrist-.786,.077,0]],[[0,-1.22]])
  plate(5,bucket,'斗齿|Bucket teeth','wear',[[wrist-1.22,.033],[wrist-.73,.044],[wrist-.73,.204]],.126,series(5,i=>.274*(i-2)),series(5,i=>[(i-2)*.93,-2.25]))
  add(5,bucket,'底部耐磨条|Wear bars','wear','box',[310,50,56],series(5,i=>[wrist+.133,.054,(i-2)*.243]),series(5,i=>[(i-2)*.73,-3.08]))
  function along(i,section,label,finish,r,a,b,zs,targets,options={}){
    const dx=b[0]-a[0],dy=b[1]-a[1]
    add(i,section,label,finish,options.bore?'ring':'rod',mm([2*r,Math.hypot(dx,dy),...(options.bore?[options.bore]:[])]),
      zs.map(z=>[(a[0]+b[0])/2,(a[1]+b[1])/2,z,Math.atan2(dy,dx)]),targets,{axis:'x',...options})
  }
  along(5,link,'摇臂|Bell crank','bodyPaint',.076,[wrist-.06,1.79],[wrist+.46,1.34],[-.26,.26],[[-2.35,2.5],[2.35,2.5]])
  along(5,link,'连杆|Link bar','cast',.078,[wrist+.46,1.34],[wrist+.24,.87],[-.26,.26],[[-.79,2.5],[.79,2.5]])
  const cylinders=[
    ['动臂油缸|Boom cylinder',[1.45,1.98],[3.12,5.93],.136,[-.435,.435]],
    ['斗杆油缸|Stick cylinder',[3.25,6.78],[reach+.06,5.84],.152,[0]],
    ['铲斗油缸|Bucket cylinder',[reach+.59,5.48],[wrist+.46,1.34],.117,[0]]]
  for(const [i,[section,a,b,r,zs]] of cylinders.entries()){
    const pt=(f,h=0)=>a.map((x,j)=>x+(b[j]-x)*f+(j?h:0))
    const col=zs.map((z,k)=>[-4.42,-1.98,1.52,4.72][i?i+1:k])
    const coords=(h,shift=0)=>col.map(x=>[x+shift,h])
    const part=(name,finish,R,f,g,target,opts)=>along(6,section,name,finish,R,pt(f),pt(g),zs,target,opts)
    part('缸筒|Cylinder barrel','bodyPaint',r,0,.61,coords(-1.65),{bore:r*1.24,material:'27SiMn'})
    part('活塞杆|Piston rod','chrome',r*.54,.42,1,coords(1.88))
    part('导向套|Rod guide','aluminium',r*.91,.609,.638,coords(.05),{bore:r*1.1})
    for(const [n,t] of [.035,.53,.58].entries())part(['缸底箍|End collar','缸口箍|Head collar','防尘圈|Wiper'][n],n===2?'rubber':'cast',r*1.09,t,t+.025,coords(n===0?-3.41:n===1?-.66:.7,i===1?0:n===0?0:-.76),{bore:r*1.85})
    along(6,section,'油管|Feed pipe','wire',.026,pt(.05),pt(.58),zs.map(z=>z+r),coords(i===1?-2.75:-1.6,i===1?0:1.02),{process:sourced})
  }
  add(3,reinforce,'油缸支座|Ram support','gunmetal','box',[1250,180,160],pair.map(s=>[.98,1.83,.435*s]),[[-3.68,3.25],[3.68,3.25]])
  const lines='高压管路|Pressure lines'
  const path=[[.09,2.52],[.92,3.98],[2.56,6.37],[3.28,6.94],[3.91,6.83],[reach-.62,5.94],[reach+.15,6.22],[reach+.53,5.53],[wrist+.19,2.8]]
  add(7,lines,'液压软管|Hydraulic hose','rubber','hose',mm([.082,reach+1.2,4.42]),[-.162,-.06,.06,.162].map(z=>[wrist/2,4.73,z]),series(4,i=>[(i-1.5)*.14,(i-1.5)*1.48]),{path:path.map(([x,y])=>mm([x-wrist/2,y-4.73,0])),process:sourced})
  add(7,lines,'油管压板|Hose clamp','steel','box',[57,196,220],pair.flatMap(s=>series(4,i=>{
    const x=3.78+(reach-4.6)*i/4
    return [x,6.74-(x-3.8)*1.16/(reach-3.8),.146*s]
  })),series(8,i=>[(i-3.5)*.72,-5.78]))
  for(const [i,[x,y,r,d]] of [[.52,2.39,.26,.43],[1.45,1.98,.17,.598],[3.12,5.93,.206,.6],[reach,5.32,.205,.355],[reach+.06,5.84,.14,.3],[wrist,1.08,.153,.69],[wrist+.46,1.34,.102,.39]].entries()){
    const section=['动臂根部|Boom foot','动臂缸下铰点|Boom ram base','动臂缸上铰点|Boom ram head','斗杆铰点|Stick pivot','斗杆缸铰点|Stick ram','铲斗铰点|Bucket pivot','连杆铰点|Link pivot'][i]
    const u=(i-3)*2.22
    add(8,section,'铰接销|Pivot pin','steel','rod',mm([1.32*r,2*d]),[[x,y,0]],[[u,0]],{axis:'z',material:'42CrMo'})
    for(const [j,[name,finish,R,len,start,bore]] of [['自润滑轴套|Pivot bush','bronze',r,.14,d-.14,1.35*r],['销轴挡板|End cap','zinc',r*.76,.035,d,0],['止动垫片|Stop washer','gunmetal',r*.46,.025,d+.035,.5*r]].entries()){
      add(8,section,name,finish,bore?'ring':'rod',mm([2*R,len,...(bore?[bore]:[])]),pair.map(s=>[x,y,s*(start+len/2)]),pair.map(s=>[u,s*(.94+j*.62)]),{axis:'z'})
    }
    add(8,section,'挡板螺栓|Retaining bolts','steel','rod',[34,32],pair.flatMap(s=>series(6,j=>[x+r*.59*Math.cos(j*Math.PI/3),y+r*.59*Math.sin(j*Math.PI/3),s*(d+.052)])),
      pair.flatMap(s=>series(6,j=>[u+.45*Math.cos(j*Math.PI/3),s*2.89+.28*Math.sin(j*Math.PI/3)])),{axis:'z',sides:6,process:standard,material:'10.9'})
  }
  if(mini){
    const section='推土装置|Grading attachment'
    along(9,section,'推土铲支臂|Blade arm','frame',.127,[1.86,.71],[3.33,.46],[-1.37,1.37],[[-1.24,1.97],[1.24,1.97]])
    plate(9,section,'铲板|Mouldboard','cast',[[3.29,.035],[3.5,.024],[3.36,.52],[3.39,1.09],[3.14,1.09],[3.21,.45]],4.05,[0],[[0,0]])
    add(9,section,'铲刃|Blade cutting edge','wear','box',[260,120,4160],[[3.41,.066,0]],[[0,-1.85]])
  }
  const spec=groups.map(rows=>({qty:rows.reduce((sum,row)=>sum+row.qty,0),ids:rows.length}))
  const book={model,code,cylinderCount:cylinders.reduce((n,c)=>n+c[4].length,0),name:models[model],names,groups,spec,order:groups.map((_,i)=>i),codes:codes.slice(0,names.length)}
  cache.set(model,book)
  return book
}
