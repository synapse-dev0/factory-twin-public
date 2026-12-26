import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {group,mesh} from '../workshop'
import {comparison,seriesLabels,issues,phases} from './coordination'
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
  let lastKey=[],lastTime=null,active=false
  function paint(s){
    const [a,b]=comparison(s),[left,right]=seriesLabels(s),m=s.meeting
    const tr=label=>label.split('|')[s.en?1:0]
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
    const key=[s.week,s.appliedWeek,s.meeting,s.en,!!active]
    const changed=key.some((v,i)=>v!==lastKey[i])
    hud.surface.visible=!!active
    if(changed){paint(s);lastKey=key}
    const moving=s.autoMotion!==false&&!s.reducedMotion&&s.office&&!s.region
    const dt=lastTime===null?0:Math.min(.1,Math.max(0,t-lastTime))
    const factor=!moving||lastTime===null||changed&&dt===0?1:1-Math.exp(-9*dt)
    lastTime=t
    marker.visible=!!active
    if(active)marker.position.x=((moving?Math.sin(t*.83):0)*1.68)
    bars.visible=caps.visible=d<85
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
