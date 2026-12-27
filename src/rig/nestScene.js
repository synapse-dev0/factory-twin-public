import * as T from 'three'
import {form,stockOf,heightOf,sheetYield,sheetSize,unit,gap,kerfMm,commonEdge,serial} from './plateNesting.js'
import {colours} from './engineeringBatch.js'
import {sheetId,partKey} from './batchOrders.js'
import {bindContextGuard} from './webglGuard.js'

// Local coordinates match the nest, with only the drawing Y axis inverted.
// Moving between layouts interpolates the visual poses, never the NC data.
const instances=new WeakMap()
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const ease=t=>t*t*(3-2*t)
const steel=16/unit, mint=0x69f5dc, gold=0xffbc50
export function nestScene(config){
  // React 19 detaches and reattaches callback refs on state changes. Reuse
  // the renderer on the same DOM node and release it on a real unmount.
  return node=>{
    if(!node)return
    if(!instances.has(node))instances.set(node,createStage(node))
    const stage=instances.get(node)
    stage.update(config)
    return ()=>queueMicrotask(()=>{
      if(!node.isConnected){stage.dispose();instances.delete(node)}
    })
  }
}

function createStage(host){
  const canvas=document.createElement('canvas')
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true})
  if(!gl)return {update:()=>host.classList.add('mxNoGL'),dispose(){}}
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true})
  let lost=false,hiddenAt=0
  const unbindContext=bindContextGuard(canvas,{
    onLost:()=>{lost=true},
    onRestored:()=>{lost=false;invalidate()}
  })
  const onVisibility=()=>{
    if(document.hidden){hiddenAt=performance.now();return}
    if(hiddenAt){started+=performance.now()-hiddenAt;hiddenAt=0}
    invalidate()
  }
  document.addEventListener?.('visibilitychange',onVisibility)
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.75))
  const labels=document.createElement('div')
  labels.className='mxPins'
  host.append(canvas,labels)
  const world=new T.Scene(),root=new T.Group(),cam=new T.OrthographicCamera(-1,1,1,-1,1,10000)
  cam.position.z=4000
  const light=new T.DirectionalLight(0xfff8ef,2.35),rim=new T.DirectionalLight(0xd8edff,1.26)
  light.position.set(-1,-1,2);rim.position.set(1,2,.7)
  world.add(root,new T.HemisphereLight(0xf4f7fc,0x616a75,1.5),light,rim)
  const pick=new T.Raycaster()
  let cfg,stamp,w=0,h=0,frame,started,spanX,spanY,pitch,yaw,zoom,drag,restPitch,restYaw
  let pins=[],hits=[],motions=[],poses=new Map()
  const grain=document.createElement('canvas')
  grain.width=512;grain.height=256
  const ink=grain.getContext('2d')
  let seed=7
  const random=()=>((seed=seed*16807%2147483647)/2147483647)
  ink.fillStyle='#ebedf2';ink.fillRect(0,0,512,256)
  for(let i=0;i<12000;i++){
    ink.fillStyle=random()>.5?'#ffffff24':'#2037520c'
    ink.fillRect(random()*512,random()*256,2+random()*40,1)
  }
  const mill=new T.CanvasTexture(grain)
  mill.wrapS=mill.wrapT=T.RepeatWrapping;mill.repeat.set(.012,.04)
  mill.anisotropy=4
  const mats=new Map()
  function metal(color){
    const id=String(color)
    if(!mats.has(id))mats.set(id,new T.MeshStandardMaterial({color,metalness:.35,roughness:.54,map:mill}))
    return mats.get(id)
  }
  function flat(color,line=false){
    const id=(line?'line':'flat')+color
    if(!mats.has(id))mats.set(id,line?new T.LineBasicMaterial({color}):new T.MeshBasicMaterial({color}))
    return mats.get(id)
  }
  function group(x=0,y=0,z=0){
    const g=new T.Group();root.add(g);g.position.set(x,y,z);return g
  }
  function tag(parent,x,y,z,text,style=''){
    const el=document.createElement('span')
    el.textContent=text;el.className=style;labels.append(el)
    pins.push({parent,point:new T.Vector3(x,y,z),el})
    return el
  }
  function mesh(parent,geometry,mat,x,y,z,outline,id){
    const body=new T.Mesh(geometry,mat)
    body.position.set(x,y,z);parent.add(body)
    if(outline)body.add(new T.LineSegments(new T.EdgesGeometry(geometry,24),flat(outline,true)))
    if(id!=null){body.userData.id=id;hits.push(body)}
    return body
  }
  const box=(parent,x,y,z,a,b,c,color,outline,id)=>mesh(parent,new T.BoxGeometry(a,b,c),metal(color),x,y,z,outline,id)
  function line(parent,points,color){
    const path=new T.Line(new T.BufferGeometry().setFromPoints(points.map(pt=>new T.Vector3(...pt))),flat(color,true))
    parent.add(path);return path
  }
  function blank(parent,p,x,y,z,tone,edge,id){
    const {poly,holes}=form(p)
    const shape=new T.Shape(poly.map(([a,b])=>new T.Vector2(a,-b)))
    for(const [cx,cy,r] of holes){
      const ring=new T.Path();ring.absarc(cx,-cy,r,0,Math.PI*2,false);shape.holes.push(ring)
    }
    const geo=new T.ExtrudeGeometry(shape,{depth:steel,bevelEnabled:false,curveSegments:24})
    return mesh(parent,geo,[metal(tone),metal(0x607d92)],x,y,z,edge,id)
  }
  function datumGrid(sx,sy,step,z){
    const pts=[]
    for(let a=-Math.ceil(sx/step);a<=sx/step;a++)pts.push(a*step,-sy,z,a*step,sy,z)
    for(let a=-Math.ceil(sy/step);a<=sy/step;a++)pts.push(-sx,a*step,z,sx,a*step,z)
    const mat=new T.LineBasicMaterial({color:0x6fa1b9,transparent:true,opacity:.12})
    mats.set('grid',mat)
    root.add(new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pts,3)),mat))
  }
  function boards(prior){
    const {rows,width,highlight,focus,tr}=cfg
    const close=focus!=null,cols=close?1:2,nRows=close?1:Math.ceil(rows.length/cols)
    const dx=width+70,dy=285
    spanX=close?width*1.12:2*dx+45
    spanY=nRows*dy+65
    restPitch=close?-.56:-.37;restYaw=close?-.12:-.056
    datumGrid(1800,1400,50,-24)
    rows.forEach((row,n)=>{
      if(close&&focus!==n)return
      const sw=stockOf(row,width),sh=heightOf(row)
      const x=close?0:((n%cols)-.5)*dx,y=close?0:((nRows-1)*.5-Math.floor(n/cols))*dy
      const frame=group(x,y)
      const extra=sh<180
      box(frame,0,0,-6,sw,sh,11,0x243e50,extra?mint:0x7090a4,n)
      for(const sign of [-1,1])box(frame,sign*sw*.35,0,-14,sw*.045,sh+5,6,0x344e61)
      tag(frame,0,sh/2+30,0,sheetId(n)+'   ·   '+sheetSize(row,width)+'   /   '+sheetYield(row,width)+'%',extra?'narrow':'')
      for(const p of row){
        const lit=highlight==null||p.i===highlight
        const colour=lit?colours[p.i]:'#334d5c'
        const {w:a,h:b}=form(p),angle=-(p.angle||0)*Math.PI/180
        const tx=x-sw/2+p.x+a/2,ty=y+sh/2-p.y-b/2
        const holder=group(tx,ty)
        const origin=form({...p,angle:0})
        const body=blank(holder,{...p,angle:0},-origin.w/2,origin.h/2,0,colour,lit?0xc3e0e5:0x466473,n)
        const tz=highlight===p.i?10:0
        holder.rotation.z=angle
        const before=prior.get(serial(p))
        poses.set(serial(p),{x:tx,y:ty,z:tz,angle})
        motions.push(t=>{
          const r=ease(clamp(t/720))
          if(before){
            const d=before.angle-angle
            holder.rotation.z=angle+Math.atan2(Math.sin(d),Math.cos(d))*(1-r)
            holder.position.set(tx+(before.x-tx)*(1-r),ty+(before.y-ty)*(1-r),tz+(before.z-tz)*(1-r)+Math.sin(r*Math.PI)*32)
          }else holder.position.z=tz+(1-r)*36
        })
        if(p.share!=null&&!p.side){
          const cut=mesh(holder,new T.BoxGeometry(a,.8,.25),flat(gold),0,-b/2-kerfMm/(2*unit),steel+.4)
          cut.scale.y=close?1.2:2.2
        }
        if(p.host!=null)body.add(new T.Mesh(new T.RingGeometry(a/2,a/2+.8,48),flat(gold))).children.at(-1).position.set(a/2,-b/2,steel+.2)
        if(close&&lit&&p.i!==6){
          const s=form(p),cx=p.i===3&&p.side?18:s.w/2,cy=p.i===3&&p.side?16:s.h/2
          const pt=new T.Vector3(cx-s.w/2,s.h/2-cy,steel+1).applyAxisAngle(new T.Vector3(0,0,1),-angle)
          tag(holder,pt.x,pt.y,pt.z,partKey(p),'piece')
        }
      }
    })
  }
  function racks(){
    const {stock,expanded,tr}=cfg
    spanX=1530;spanY=1040;restPitch=-.79;restYaw=-.16
    datumGrid(2000,1400,65,-38)
    const banks=[stock.filter(s=>s.id==='M'),stock.filter(s=>s.id==='S'),stock.filter(s=>!s.extra&&s.id!=='M'),stock.filter(s=>s.extra&&s.id!=='S')]
    const names=['标准整板|Primary sheets','窄幅整板|Narrow sheets','原有余板|Remnants','扩展余板|Extra remnants']
    banks.forEach((bank,j)=>{
      const extra=!!(j%2),eligible=!extra||expanded
      const g=group(extra?357:-357,j<2?184:-224,0)
      const accent=!eligible?0x4a6673:extra?mint:0x8dbed8
      const total=bank.reduce((v,s)=>v+s.used,0)
      box(g,0,0,-28,650,228,10,0x1a2c39,accent,j)
      for(let l=-2;l<=2;l++){
        box(g,l*145,0,-15,16,219,18,0x526c80,0x6a8896)
        for(const sign of [-1,1]){
          box(g,l*145,sign*105,10,9,10,67,0x405768)
          box(g,l*145,sign*105,44,10,11,4,accent)
        }
      }
      // Remnant stacks contain only the lengths actually available, once each.
      const layers=bank.flatMap(s=>Array.from({length:isFinite(s.qty)?s.qty:Math.max(1,s.used)},(_,i)=>({...s,issued:i<s.used})))
      layers.sort((a,b)=>Number(a.issued)-Number(b.issued)||b.w-a.w)
      layers.forEach(({w,h,issued},i)=>{
        const slab=group()
        g.add(slab)
        const z=i*7-3
        box(slab,0,0,0,w,h,5,!eligible?0x304858:issued?0x7ea9bc:0x587388,issued?mint:accent,j)
        box(slab,0,-h/2-.2,0,w*.97,.5,2.7,0xb5cddd)
        for(const sign of [-1,1]){
          box(slab,sign*w*.342,0,2.9,4,h,.8,0x304a5c)
          box(slab,sign*w*.342,0,3.4,.8,h,.2,0x8eb4bf)
        }
        if(i===layers.length-1){
          const badge=box(slab,-w*.25,-h*.27,3,Math.min(65,w*.25),h*.18,.6,0xb5cbd1)
          for(let l=-6;l<=6;l++)box(slab,badge.position.x+l*2,-h*.27,3.4,l%3===0?1.5:.55,h*.12,.24,0x233d4d)
        }
        motions.push(t=>{
          const r=ease(clamp((t-i*35)/680))
          slab.position.set(0,issued?-48*r:0,z+(issued?52*r:0)+(eligible?0:-4))
        })
      })
      tag(g,0,-170,-8,tr(names[j])+'   ·   '+(!bank.length?tr('不适用|N/A'):!eligible?tr('未启用|Inactive'):tr('领用 |Used ')+total+(j===0?'':' / '+layers.length)),!eligible?'off':total?'narrow':'')
    })
  }
  function process(){
    const {example,kind,tr,enabled}=cfg
    const {part,mate}=example
    const close=cfg.focus!=null
    const shared=kind===commonEdge
    const {w:a,h:b,holes}=form(mate)
    spanX=shared?a*1.24:a*1.85;spanY=shared?160:b*1.68
    restPitch=shared?-.62:-.71;restYaw=shared?-.19:-.29
    datumGrid(a*2,b*6,shared?16:8,-6)
    const amber=flat(gold)
    if(shared){
      const ordinary=gap,kerf=kerfMm/unit
      const top=blank(root,part,-a/2,b+kerf/2,0,0x7aa8b9,0xbae4f2,0)
      const lower=blank(root,mate,-a/2,-kerf/2,0,0x7191a7,0x9ccfe4,0)
      const mark=tag(root,0,b+15,2,'','narrow')
      tag(root,0,-b-14,2,partKey(part)+' / '+partKey(mate)+'   ·   '+a*unit+' mm')
      const strokes=[-1,1].map(()=>mesh(root,new T.BoxGeometry(a,.48,.2),amber,0,0,steel+.1))
      const spark=mesh(root,new T.SphereGeometry(1.28,16,10),flat(0xffffdd),0,0,steel+.7)
      motions.push(t=>{
        const r=enabled?ease(clamp((t-360)/860)):0
        const distance=ordinary*(1-r)+kerf*r
        top.position.y=b+distance/2;lower.position.y=-distance/2
        const f=clamp((t-1220)/1430)
        strokes.forEach((l,j)=>{
          l.position.y=(j-.5)*(distance-kerf)
          l.scale.x=f;l.position.x=-(1-f)*a/2
        })
        spark.visible=f>0&&f<1;spark.position.x=(f-.5)*a;spark.position.y=(distance-kerf)/2
        mark.textContent=(r===1?tr('共用切缝|Shared kerf'):tr('板件间距|Part spacing'))+'   '+(distance*unit).toFixed(r>0&&r<1?1:0)+' mm'
      })
      if(close){spanX=a*.48;spanY=106}
    }else{
      const [cx,cy,r]=holes[0]
      const x=cx-a/2,y=b/2-cy
      blank(root,mate,-a/2,b/2,0,0x739db0,0xd4f3ff,0)
      const ring=mesh(root,new T.RingGeometry(r-.26,r+.26,80),amber,x,y,steel+.3)
      const msg=tag(root,0,b/2+15,0,partKey(mate)+'   ·   Ø'+r*unit*2+' mm')
      if(part){
        const d=form(part).radius
        const disc=blank(root,part,x-d,y+d,0,0xf3b659,0xffedbd,0)
        const inner=mesh(root,new T.RingGeometry(d-.32,d+.32,64),flat(mint),x,y,steel+.25)
        const label=tag(root,0,-b/2-12,0,'','narrow')
        motions.push(t=>{
          const drop=ease(clamp(t/880))
          const lift=enabled?ease(clamp((t-2100)/850)):0
          disc.position.z=(1-drop)*22+lift*22
          disc.position.x=x-d+(1-drop+lift)*a*.52
          inner.visible=drop===1&&lift===0;ring.visible=!enabled||lift===1
          label.textContent=partKey(part)+'   Ø'+d*unit*2+' mm   ·   '+tr(!enabled?'尺寸试配|Fit only':t<900?'孔内定位|Locate':t<2100?'先切圆坯|Cut disc':t<2950?'停弧取件|Remove disc':'再切母孔|Cut bore')
        })
      }else msg.className='narrow'
      if(close){spanX=a*.86;spanY=b*1.18}
    }
  }
  function draw(now){
    frame=0
    if(lost||document.hidden||!w||!h||!cfg)return
    const duration=cfg.mode==='process'?3550:1120
    const t=cfg.static?duration:Math.min(duration,Math.max(0,now-started))
    for(const move of motions)move(t)
    const size=Math.max(spanX/w,spanY/h)/zoom
    Object.assign(cam,{left:-w*size/2,right:w*size/2,top:h*size/2,bottom:-h*size/2})
    cam.updateProjectionMatrix()
    root.rotation.set(pitch,0,yaw,'XYZ')
    renderer.render(world,cam)
    for(const {parent,point,el} of pins){
      const pos=parent.localToWorld(point.clone()).project(cam)
      el.style.left=(pos.x+1)*50+'%';el.style.top=(1-pos.y)*50+'%'
    }
    if(t<duration)invalidate()
  }
  function invalidate(){if(!frame)frame=requestAnimationFrame(draw)}
  function reset(){zoom=1;pitch=restPitch;yaw=restYaw;invalidate()}
  function clear(){
    root.traverse(o=>o.geometry?.dispose())
    root.clear();labels.replaceChildren()
    for(const m of mats.values())m.dispose()
    mats.clear();motions=[];pins=[];hits=[]
  }
  function update(next){
    const key=next.key
    cfg=next
    if(key===stamp)return
    stamp=key
    const prior=poses
    poses=new Map()
    clear()
    if(cfg.mode==='stock')racks()
    else if(cfg.mode==='process')process()
    else boards(prior)
    started=performance.now();reset()
  }
  const resize=new ResizeObserver(()=>{
    w=host.clientWidth;h=host.clientHeight
    if(w&&h){renderer.setSize(w,h,false);invalidate()}
  })
  resize.observe(host)
  function hit(ev){
    const rect=canvas.getBoundingClientRect()
    pick.setFromCamera({x:2*(ev.clientX-rect.left)/rect.width-1,y:1-2*(ev.clientY-rect.top)/rect.height},cam)
    return pick.intersectObjects(hits,false)[0]?.object.userData.id
  }
  canvas.onpointerdown=e=>{
    e.stopPropagation();canvas.setPointerCapture(e.pointerId)
    drag={x:e.clientX,y:e.clientY,pitch,yaw}
  }
  canvas.onpointermove=e=>{
    if(!drag){canvas.style.cursor=hit(e)!=null?'pointer':'grab';return}
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(Math.abs(dx)+Math.abs(dy)>4)drag.moved=true
    if(drag.moved){
      yaw=drag.yaw+dx*.005;pitch=clamp(drag.pitch+dy*.006,-1.33,-.02)
      invalidate()
    }
  }
  canvas.onpointerup=e=>{
    if(drag&&!drag.moved){const id=hit(e);cfg.select(id);if(id==null)reset()}
    drag=null
  }
  canvas.onpointercancel=()=>{drag=null}
  canvas.onwheel=e=>{e.preventDefault();e.stopPropagation();zoom=clamp(zoom*Math.exp(-e.deltaY*.001),.55,3.25);invalidate()}
  return {update,dispose(){
    cancelAnimationFrame(frame);document.removeEventListener?.('visibilitychange',onVisibility);unbindContext();resize.disconnect();clear();mill.dispose();renderer.dispose();renderer.forceContextLoss?.()
    canvas.remove();labels.remove()
  }}
}
