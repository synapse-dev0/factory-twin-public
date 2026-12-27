import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {group,mesh} from '../workshop'
import {comparison,seriesLabels,issues,phases,incidentOverview} from './coordination'
import {program,ticket} from './weldStudy'
import {dateOf} from './horizon'

// Reuse the conference furniture as the base of the interactive display.
// The paired bars are actual world geometry. Only the typography is raster.
export function briefingTable(parent,frame){
  const root=group(parent,9,.834,1.17)
  root.name='Production briefing table'
  const bezel=mesh(root,new RoundedBoxGeometry(4.06,.065,1.34,2,.03),frame,0,.033,0)
  bezel.castShadow=false
  const plane=new T.PlaneGeometry(1,1)
  function screen(name,width,height,y,z,w,h,angle){
    const canvas=document.createElement('canvas')
    canvas.width=width;canvas.height=height
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
    const surface=mesh(root,plane,new T.MeshBasicMaterial({map,toneMapped:false,side:T.DoubleSide}),0,y,z)
    surface.scale.set(w,h,1);surface.rotation.x=angle
    surface.castShadow=surface.receiveShadow=false
    surface.name=name
    const ctx=canvas.getContext('2d')
    function rect(x,y,b,d,c){ctx.fillStyle=c;ctx.fillRect(x,y,b,d)}
    function type(text,x,y,size,c,align='left'){
      ctx.font='500 '+size+'px Inter, "Noto SC Twin", sans-serif'
      ctx.textAlign=align;ctx.fillStyle=c;ctx.fillText(text,x,y)
    }
    return {surface,rect,type,map}
  }
  const deck=screen('Seven day tabletop',1260,396,.069,0,3.96,1.25,-Math.PI/2)
  const hud=screen('Coordination comparison',1440,298,1.47,-.74,4.72,.975,-.56)
  hud.surface.material.transparent=true
  hud.surface.material.opacity=.94
  hud.surface.material.depthWrite=false
  hud.surface.renderOrder=4
  const cube=new T.BoxGeometry()
  const ink='#eef8fa',muted='#9dbcca',teal='#6bf4d1',blue='#78acdd',amber='#ffb564'
  const bars=new T.InstancedMesh(cube,new T.MeshBasicMaterial({toneMapped:false,transparent:true,opacity:.78,depthWrite:false}),14)
  const caps=new T.InstancedMesh(cube,new T.MeshBasicMaterial({toneMapped:false}),14)
  for(const o of [bars,caps]){
    o.instanceMatrix.setUsage(T.DynamicDrawUsage)
    o.frustumCulled=false
    root.add(o)
  }
  bars.name='Paired daily outputs'
  const marker=mesh(root,cube,new T.MeshBasicMaterial({color:teal,toneMapped:false,transparent:true,opacity:.76,depthWrite:false}),0,.077,.526)
  marker.castShadow=false;marker.scale.set(.42,.005,.018)
  const temp=new T.Matrix4(),tint=new T.Color()
  const heights=Array(14).fill(0),targets=heights.slice()
  let lastKey=[],lastTime=null,active=false,inMeeting=false
  function paintStandby(s,tr){
    const ov=incidentOverview(s)
    const accent=ov.holds>0||ov.cases.some(c=>c.active)?amber:teal
    const total=Math.max(1,s.week.total||60)
    const {rect,type}=deck
    rect(0,0,1260,396,'#0b212c')
    ov.cases.forEach((c,i)=>{
      const x=24+i*410,w=392,h=368,y=14
      const cardAccent=c.active||c.builtLoss>0||c.receiptLoss>0?amber:teal
      rect(x,y,w,h,i%2?'#102d3a':'#13323f')
      rect(x,y,w,6,cardAccent)
      type('0'+(i+1),x+20,y+52,32,cardAccent,'left')
      type(tr(c.event.short),x+68,y+52,s.en?26:31,ink,'left')
      const badge=c.active?tr('已发生|ACTIVE'):tr('预案|CASE')
      rect(x+w-108,y+24,88,34,'#1b3c4b')
      rect(x+w-108,y+24,4,34,cardAccent)
      type(badge,x+w-62,y+48,18,cardAccent,'center')
      type(tr(c.event.field)+' +'+c.value+' '+tr(c.event.unit),x+20,y+92,19,muted,'left')
      rect(x+20,y+112,w-40,2,'#234857')
      const cx1=x+104,cx2=x+w-104
      rect(x+w/2-1,y+130,2,126,'#234857')
      type(tr('完工影响|Built'),cx1,y+154,19,muted,'center')
      type(c.builtLoss>0?'-'+c.builtLoss:'0',cx1,y+214,52,c.builtLoss>0?amber:teal,'center')
      type(c.beforeOutput+' → '+c.afterOutput,cx1,y+246,19,ink,'center')
      type(tr('签收影响|On time'),cx2,y+154,19,muted,'center')
      type(c.receiptLoss>0?'-'+c.receiptLoss:'0',cx2,y+214,52,c.receiptLoss>0?amber:teal,'center')
      type(c.beforeReceived+' → '+c.afterReceived,cx2,y+246,19,ink,'center')
      const bx=x+22,bw=w-44,by=y+278,bh=18
      const bW=Math.min(1,c.beforeOutput/total)*bw
      const aW=Math.min(1,c.afterOutput/total)*bw
      rect(bx,by,bw,bh,'#1a3947')
      rect(bx,by,bW,bh,amber)
      rect(bx,by,aW,bh,teal)
      type(tr(c.event.team),x+20,y+338,19,blue,'left')
      type(c.impactedCount>0?tr('新增逾期 '+c.impactedCount+' 台|+'+c.impactedCount+' late'):tr('无新增逾期|No added late'),x+w-20,y+338,19,c.impactedCount>0?amber:teal,'right')
    })
    targets.fill(0)
    deck.map.needsUpdate=true
    if(!active)return
    const wc=ov.weldCase,p=wc?.packet&&program(wc.packet),normal=program().total
    const cycle=wc?.report||p?.total||normal
    const weldSub=ov.weldPending?(wc?.report?tr('试运行待采纳|Trial open'):p?tr('待试运行|Pending trial'):tr('待改善|Pending')):tr('已采纳|Applied')
    hud.rect(0,0,1440,298,'#0b202b')
    hud.rect(0,0,1440,6,accent)
    hud.rect(0,291,1440,7,'#28515b')
    hud.rect(35,97,1370,2,'#2a5264')
    hud.type(tr('生产异常协调|Exception response'),40,67,42,ink)
    hud.type(ov.holds>0?tr(ov.holds+' 单待处置|'+ov.holds+' holds open'):tr('待发起会商|Select an incident'),1400,65,36,accent,'right')
    hud.type(tr('异常态势总览|Incident overview'),40,157,31,muted)
    hud.rect(42,188,22,22,amber)
    hud.type(tr('右侧选择异常议题|Pick a case on right'),78,209,28,ink)
    hud.rect(42,238,22,22,teal)
    hud.type(tr('桌面升起七日对比|Table shows 7-day diff'),78,259,28,teal)
    const stats=[
      [tr('现场拦截|Shop holds'),String(ov.holds),ov.holds>0?amber:ink,tr(`待处置 ${ov.blocked} · 复验 ${ov.recheck}|Held ${ov.blocked} · Retest ${ov.recheck}`)],
      [tr('演练预案|Scenarios'),String(ov.cases.length),ink,tr('停机 · 缺料 · 返工|Outage · Delay · Rework')],
      [tr('工程改善|Engineering'),ticket,ov.weldPending?amber:teal,cycle+' s · '+weldSub]
    ]
    stats.forEach(([title,val,col,sub],i)=>{
      const cx=615+i*325
      hud.rect(cx-155,123,2,145,'#284955')
      hud.type(title,cx,157,31,muted,'center')
      hud.type(val,cx,226,i===2?52:60,col,'center')
      hud.type(sub,cx,265,21,i===2&&ov.weldPending?amber:muted,'center')
    })
    hud.map.needsUpdate=true
  }
  function paint(s){
    const tr=label=>label.split('|')[s.en?1:0]
    if(!s.meeting){paintStandby(s,tr);return}
    const [a,b]=comparison(s),[left,right]=seriesLabels(s),m=s.meeting
    const peak=Math.max(1,...[a,b].flatMap(w=>w.days.map(day=>day.done)))
    const accent=m?.phase===0||m?.phase===3&&(!m.passed||!m.resolved)?amber:teal
    const {rect,type}=deck
    rect(0,0,1260,396,'#0b212c')
    for(let i=0;i<7;i++){
      const x=90+i*180
      const l=a.days[i].done,r=b.days[i].done
      rect(x-86,8,172,380,i%2?'#102d3a':'#143541')
      rect(x-86,8,172,4,accent)
      for(let n=0;n<6;n++)rect(x-80,70+n*36,160,2,'#214554')
      type(dateOf(i+1),x,361,37,ink,'center')
      type(String(l),x-33,294,38,blue,'center')
      type(String(r),x+33,294,38,r<l?amber:accent,'center')
      for(let j=0;j<2;j++){
        const idx=i*2+j
        targets[idx]=(j?r:l)/peak*(active?.67:.325)
        tint.set(j?(r<l?amber:accent):blue)
        caps.setColorAt(idx,tint)
        bars.setColorAt(idx,tint.multiplyScalar(.75))
      }
    }
    caps.instanceColor.needsUpdate=bars.instanceColor.needsUpdate=true
    deck.map.needsUpdate=true
    if(!active)return
    const label=m?tr(issues[m.id].name):tr('七日生产协调|Weekly production')
    hud.rect(0,0,1440,298,'#0b202b')
    hud.rect(0,0,1440,6,accent)
    hud.rect(0,291,1440,7,'#28515b')
    hud.rect(35,97,1370,2,'#2a5264')
    hud.type(label,40,67,42,ink)
    hud.type(m?tr(phases[m.phase]):tr('中央会议桌|Briefing table'),1400,65,38,accent,'right')
    hud.type(tr('每日完工|Daily output'),40,157,33,muted)
    for(const [j,caption] of [left,right].entries()){
      const y=205+j*54
      hud.rect(42,y-23,26,26,j?accent:blue)
      hud.type(tr(caption),86,y,35,j?accent:blue)
    }
    const measures=[['七日完工|Built',a.output,b.output],['按期签收|On time',a.promise.received,b.promise.received],['签收缺口|Gap',a.promise.gap,b.promise.gap]]
    measures.forEach(([title,x,y],i)=>{
      const cx=535+i*350
      hud.rect(cx-168,123,2,137,'#284955')
      hud.type(tr(title),cx,159,36,muted,'center')
      hud.type(x+' → '+y,cx,246,61,(i===2?y>x:y<x)?amber:ink,'center')
    })
    hud.map.needsUpdate=true
  }
  return (s,t,d)=>{
    if(!s.week)return
    active=s.office&&s.officeDesk===3
    const prevMeeting=inMeeting
    inMeeting=!!s.meeting
    const key=[s.week,s.appliedWeek,s.meeting,s.floorOrders,s.engineering?.weldCase,s.engineering?.factory?.weld,s.en,!!active]
    const changed=key.some((v,i)=>v!==lastKey[i])
    hud.surface.visible=!!active
    if(changed){
      if(inMeeting!==prevMeeting)heights.fill(0)
      paint(s);lastKey=key
    }
    const moving=s.autoMotion!==false&&!s.reducedMotion&&s.office&&!s.region
    const dt=lastTime===null?0:Math.min(.1,Math.max(0,t-lastTime))
    const factor=!moving||lastTime===null||changed&&dt===0?1:1-Math.exp(-9*dt)
    lastTime=t
    marker.visible=!!active
    if(active)marker.position.x=((moving?Math.sin(t*.83):0)*1.68)
    bars.visible=caps.visible=inMeeting&&d<85
    if(!inMeeting)return
    for(let i=0;i<14;i++){
      if(!changed&&heights[i]===targets[i])continue
      const gap=targets[i]-heights[i]
      heights[i]=Math.abs(gap)<.001?targets[i]:heights[i]+gap*factor
      const h=Math.max(.001,heights[i]),x=(Math.floor(i/2)-3)*3.96/7+(i%2?.098:-.098)
      bars.setMatrixAt(i,temp.makeScale(.159,h,.286).setPosition(x,.071+h*.5,-.085))
      caps.setMatrixAt(i,temp.makeScale(.159,.008,.286).setPosition(x,.073+h,-.085))
      bars.instanceMatrix.needsUpdate=caps.instanceMatrix.needsUpdate=true
    }
  }
}
