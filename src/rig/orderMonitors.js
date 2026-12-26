import {signed,documents} from './engineeringFlow'
import * as T from 'three'
import {orderWeld} from './orderCells'
import {orders,frameId,sheetId} from './batchOrders'
import {colours,models,boardNo,trial,slots,stamp} from './engineeringBatch'


// Use the cell's real fixture and workpiece geometry on both room displays.
// Models are built on first focus only. The normal department scenes remain
// untouched and can be restored without another GL context.
export function orderMonitor(scene,weld,m,texture){
  // Keep the elbow at full reach below the drawn header and clear the
  // fixture base from the bottom line of the monitor.
  const k=weld?1.52:1.1
  const camera=new T.OrthographicCamera(-2.48*k,4.38*k,1.93*k,-1.93*k,.1,40)
  const target=new T.Vector3(0,weld?1.64:1.24,weld?-.62:0)
  camera.position.copy(target).add(new T.Vector3(...(weld?[3,4,10]:[4,6,10])))
  camera.lookAt(target)
  const map=texture(1280,720,()=>{}),modelsById=new Map()
  let last='',active,opened=0,previousTime
  function draw(s,t){
    const i=s.model,side=s.weldSide??0
    const phase=s.u<.32?0:s.u<.59?1:s.u<.65?2:s.u<.92?3:4
    const id=frameId(i,side)
    if(!modelsById.has(id)){
      const group=new T.Group()
      const cell=orderWeld(group,m,{index:i,side},weld?'robot':'fixture')
      scene.add(group)
      modelsById.set(id,{cell,group})
    }
    if(active)active.group.visible=false
    active=modelsById.get(id)
    active.group.visible=true
    const move=s.open?1:0
    opened=s.reduced||!s.motion||previousTime==null?move:T.MathUtils.damp(opened,move,9,Math.max(0,t-previousTime))
    previousTime=t
    const u=weld?s.u:.32*(1-Math.round(opened*36)/36)
    active.cell.update(u,u*10)
    const key=[id,s.en,s.open,s.orderRevision,phase].join('/')
    if(key!==last){
      last=key
      const tr=v=>v.split('|')[s.en?1:0],c=map.image.getContext('2d')
      const fill=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
      const label=(v,x,y,size,col='#edf6ff',width=400)=>{
        c.font='600 '+size+'px sans-serif';c.fillStyle=col;c.fillText(v,x,y,width)
      }
      fill(0,0,1280,720,'#10202e')
      for(let x=0;x<840;x+=40)fill(x,80,1,570,'#233341')
      for(let y=80;y<644;y+=40)fill(0,y,844,1,'#233341')
      fill(0,0,1280,80,'#08151f');fill(0,641,1280,79,'#08151f')
      label(id,35,54,36,colours[i])
      label(tr(weld?'履带梁组焊验证|Frame weld check':'履带梁定位装夹|Frame fixture'),396,54,34)
      label(weld?'OP 40':'R'+boardNo(s.orderRevision-1),1050,54,32,'#8be4d8')
      label(tr(models[i]),865,154,34,colours[i],375)
      label(tr(weld?'动作序列|Motion sequence':'装配基准|Datum & parts'),865,218,27,'#aad0dc')
      if(weld){
        ;['定位夹紧|Clamp','第一侧焊缝|Seam 1','转移焊枪|Reposition','第二侧焊缝|Seam 2','退枪|Retract'].forEach((v,n)=>{
          const y=264+64*n
          fill(863,y-32,370,53,n===phase?'#245a64':'#1d3546')
          label('0'+(n+1)+'    '+tr(v),882,y+4,27,n===phase?'#80f3da':'#ccdee7')
        })
      }else{
        ;[3,0,1,2].forEach((k,n)=>{
          const p=orders[i].kits[side][k],y=265+68*n
          fill(863,y-32,370,53,n===0?'#285769':'#1d3546')
          label(p.key,880,y+4,28,colours[i])
          label(tr(['外侧板|Outer','内侧板|Inner','上盖板|Upper','下盖板|Lower'][k]),1068,y+4,25)
        })
        label(tr('定位 → 点固 → 组焊|Locate · tack · weld'),866,575,28,'#8be4d8')
      }
      label(weld?tr('虚拟工位 · 双侧焊缝|Virtual weld cell'):tr('下盖板定位 · 两侧各三点夹紧|Base datum · 3 clamps per side'),35,691,29,'#cedbe7',780)
      label(tr(weld?'同步预演|Simulation':s.open?'展开检查|Inspect':'定位装夹|Clamp'),875,691,31,'#8be4d8')
      map.needsUpdate=true
    }
    scene.background=map
    return {camera,key:key+'/'+u}
  }
  function hide(){
    if(active)active.group.visible=false
    previousTime=null
  }
  return {draw,hide,dispose:()=>map.dispose()}
}

export function reviewOrders(map,s){
  const e=s.orderPlan,en=!!s.en
  const tr=v=>v.split('|')[en?1:0]
  const priority=e.priority
  const sim=trial(s.rows,priority,e.firstCheck)
  const c=map.image.getContext('2d')
  const label=(v,x,y,col='#dfebf5',size=30,w=320)=>{
    c.fillStyle=col;c.font='600 '+size+'px sans-serif';c.fillText(v,x,y,w)
  }
  const mint='#75e4d0',gold='#ffbe55'
  c.fillStyle='#0a1824';c.fillRect(0,0,1280,576)
  c.fillStyle='#152f40';c.fillRect(0,0,1280,96)
  label('MX-03  /  R'+boardNo(s.orderRevision-1),36,62,gold,38)
  label(tr('三笔订单到料评审|Material readiness'),381,62,'#e3f4ff',38,500)
  if(!signed(e,2)&&!e.rows){
    label(tr('待接收排样|Awaiting NC'),993,62,mint,32)
    for(let i=0;i<4;i++){
      const y=185+i*92
      label(tr(documents[i]),65,y,'#c8dce3',32,580)
      label(tr(signed(e,i)?'已提交|Submitted':'待提交|Pending'),946,y,signed(e,i)?mint:'#9fb8ca')
    }
    map.needsUpdate=true
    return
  }
  label(tr(priority?'优先保障 C|C first':'原始顺序|Original'),993,62,mint,32)
  label(tr('机型及来源|Machine / sheet'),39,159,'#aac1cb')
  label(tr('需料|Due'),870,159,'#aac1cb');label(tr('预计到料|Arrival'),1057,159,'#aac1cb')
  const scale=420/Math.max(50,...sim.ready)
  orders.forEach(({model:i,name,code,color},n)=>{
    const y=225+n*99
    if(i===s.model){c.fillStyle='#1b3546';c.fillRect(16,y-39,1248,92)}
    label(code+'   '+tr(name),39,y,color,32)
    label(s.rows.flatMap((r,j)=>r.some(p=>p.i===i)?[sheetId(j)]:[]).join(' / '),39,y+36,'#a7bcce',23)
    c.fillStyle='#223b50';c.fillRect(366,y,420,22)
    c.fillStyle=color;c.fillRect(366,y,scale*sim.ready[i],22)
    c.fillStyle='#edf5fa';c.fillRect(366+scale*slots[i],y-10,4,42)
    label(stamp(slots[i]),867,y+20);label(stamp(sim.ready[i]),1057,y+20,sim.delay[i]?gold:mint,34)
  })
  label(sim.queue.map(q=>sheetId(q.id)).join('  →  '),39,540,'#d0e5ee',29,810)
  label(tr('准时到料|On time')+'  '+(3-sim.late)+' / 3',874,540,sim.late?gold:mint,31)
  map.needsUpdate=true
}
