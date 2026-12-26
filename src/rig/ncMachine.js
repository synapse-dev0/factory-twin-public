import * as T from 'three'
import {ncAt} from './ncPlan.js'

// Incoming orders are separate drawing views. Their positions are unrelated
// to stock coordinates. Only the workbench computes a nesting result.
export function drawOrderBrief(g,{lines,id,units,en}){
  const title=id?(en?'PLATE ORDERS':'下料工单'):(en?'DRAWING REVIEW':'图纸核对')
  g.save()
  const background=g.createRadialGradient(595,355,0,595,355,730)
  background.addColorStop(0,'#162938');background.addColorStop(1,'#0b151f')
  g.fillStyle=background;g.fillRect(0,0,1189,841)
  g.strokeStyle='#475c67';g.lineWidth=2;g.strokeRect(18,18,1153,805)
  g.fillStyle='#ffb73e';g.fillRect(37,36,6,33)
  g.fillStyle='#edf6ff';g.font='bold 30px sans-serif'
  g.fillText(title+'     /     '+(id||'CAM'),61,64)
  g.textAlign='right';g.font='23px monospace';g.fillText('03A     /     INPUT      ·      mm',1143,61)
  g.fillStyle='#102839';g.fillRect(34,89,1121,643)
  if(!lines.length){
    g.textAlign='center';g.font='34px sans-serif';g.fillStyle='#cfebe8'
    g.fillText(en?'Choose a drawing':'请选择一张零件图纸',594,425)
  }
  const height=643/lines.length
  lines.forEach((l,i)=>{
    const selected=units.includes(l.unit)
    const y=89+i*height,cy=y+height/2
    const ink=selected?(l.color||'#58d7c4'):'#97acb8'
    g.globalAlpha=selected?1:.48
    g.fillStyle=selected?'#142737':'#101e2b';g.fillRect(35,y+2,1119,height-4)
    g.fillStyle=ink;g.fillRect(35,y+3,7,height-6)
    g.textAlign='left';g.font='bold 36px monospace';g.fillText(l.order,72,cy-14)
    g.fillStyle='#e5f4f6';g.font='29px sans-serif'
    g.fillText(l.part.label.split('|')[+!!en]||l.part.id,72,cy+35,240)
    g.font='26px monospace';g.fillText(l.part.id+'   × '+l.qty,825,cy-24,297)
    g.fillStyle=ink;g.fillText(l.part.material,825,cy+9,290)
    if(!l.row?.outline)return
    const {dims,outline,holes}=l.row
    g.fillText(dims.join(' × '),825,cy+42,297)
    const [w,h]=dims,scale=Math.min(430/w,(height-39)/h)
    g.save()
    g.translate(570-w*scale/2,cy+h*scale/2);g.scale(scale,-scale)
    g.beginPath();for(const [x,y] of outline)g.lineTo(x,y)
    g.closePath()
    for(const [x,y,r] of holes){g.moveTo(x+r,y);g.arc(x,y,r,0,Math.PI*2)}
    g.save();g.globalAlpha*=.8;g.fillStyle=ink;g.fill('evenodd');g.restore()
    g.lineWidth=3/scale;g.strokeStyle=ink;g.stroke()
    g.beginPath()
    for(const [x,y,r] of holes){
      const d=r+7/scale
      g.moveTo(x-d,y);g.lineTo(x+d,y);g.moveTo(x,y-d);g.lineTo(x,y+d)
    }
    g.lineWidth=1.4/scale;g.strokeStyle='#e3f6ff';g.stroke()
    g.restore()
  })
  g.globalAlpha=1;g.textAlign='left';g.font='bold 25px sans-serif';g.fillStyle='#b3c7d5'
  g.fillText(id?(en?'Orders selected   ':'已选工单   ')+units.length+' / '+lines.length:(en?'Part drawing':'单件图纸'),53,787)
  g.textAlign='right';g.fillStyle='#9db2c2'
  g.fillText(en?'Separate part drawings':'零件图纸  /  待排样',1136,787)
  g.restore()
}

// The drafting table and the desktop inspector use exactly the stock coordinates
// and rotation of the 3D study. The A0 page is regenerated only on a job change.
export function drawNcSheet(g,{project:r,layout}){
  const {w,h,boards}=layout,b=boards[0]
  const k=Math.min(859/w,587/h)
  g.fillStyle='#122a39';g.fillRect(21,75,1147,695)
  g.fillStyle='#e6e6de';g.fillRect(22,22,1143,52)
  g.fillStyle='#182e3d';g.font='bold 24px monospace'
  g.fillText('03A   /   CAM      '+(layout.batch?.id||r.part.id)+'     '+(layout.batch?.material||r.part.material)+'    t '+layout.thick,46,56)
  g.save()
  g.translate(49+(859-w*k)/2,423+h*k/2);g.scale(k,-k)
  g.fillStyle='#2b465a';g.fillRect(0,0,w,h)
  g.strokeStyle='#abc6cb';g.lineWidth=2/k;g.strokeRect(0,0,w,h)
  for(const a of b.items){
    g.beginPath();for(const [x,y] of a.poly)g.lineTo(x,y)
    g.closePath()
    for(const [x,y,r] of a.holes){g.moveTo(x+r,y);g.arc(x,y,r,0,2*Math.PI)}
    g.fillStyle=a.line?.color||(a.i?'#558498':'#ba834b');g.fill('evenodd')
    g.strokeStyle=a.i?'#96ebeb':'#ffd099';g.stroke()
  }
  g.setLineDash([7/k,5/k]);g.strokeStyle='#fcce7a'
  for(const s of b.blocks){g.beginPath();g.moveTo(...s.from);g.lineTo(...s.points[0]);g.stroke()}
  g.restore()
  g.font='bold 24px monospace'
  for(const [i,s] of ['SHEET 01',w+' x '+h,b.items.length+' PCS',b.invalid?'--':b.yield.toFixed(1)+' %','',...b.blocks.slice(0,7).map(a=>a.code+' / '+(a.hole?'D'+(2*a.hole[2]).toFixed(1):'EDGE'))].entries()){
    g.fillStyle=i===5?'#ffcd7c':'#ceecf5';g.fillText(s,932,141+i*51)
  }
  g.fillStyle='#1a3844';g.fillText('NC    /    '+(layout.batch?.id||r.part.id)+'       '+b.feed+' mm/min      '+boards.length+' SHEET(S)      SIMULATION',44,805)
}

const tau=Math.PI*2
const span=4.08,deckY=.25
export function ncTarget(nc,point){
  const {w,h,thick}=nc.layout
  const pos=ncAt(nc.board,nc.clock.u)
  return point.set((pos.x/w-.5)*span,.98+deckY+thick*span/w+.09,(h/2-pos.y)*span/w)
}
const face=c=>new T.MeshBasicMaterial({color:c})
const finish=(color,roughness,metalness)=>new T.MeshStandardMaterial({color,roughness,metalness})
function track(points,color,dashed=false){
  const line=new T.Line(new T.BufferGeometry().setFromPoints(points),dashed?
    new T.LineDashedMaterial({color,dashSize:.038,gapSize:.026,transparent:true,opacity:.84}):new T.LineBasicMaterial({color}))
  if(dashed)line.computeLineDistances()
  return line
}
function slot(shape,depth,material,wall){
  const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:24})
  const mesh=new T.Mesh(geo,[material,wall])
  mesh.rotation.x=-Math.PI/2
  mesh.receiveShadow=true
  return mesh
}
export function ncMachine(stage,{group,box,cyl,pod,compact,finishes:m}){
  const root=group(stage)
  root.name='NC sheet cutting station'
  const base=group(root),rails=group(root),bridge=group(root),head=group(bridge),tip=group(head)
  head.name='NC cutting head'
  const flat=group(root,0,deckY,0),vector=group(root,0,deckY+.007,0)
  const material=finish(0x35495e,.68,.43),steel=finish(0x79909f,.54,.44),
    picked=finish(0x357e99,.51,.36),finished=finish(0x5a8384,.59,.48),wall=finish(0x304459,.57,.35)
  const brush=new Uint8Array(256*128*4)
  for(let i=0;i<brush.length;i+=4){
    const c=232+Math.floor(4*Math.sin(Math.floor(i/1024)*7.218)+17*Math.sin(i*49.194))
    brush.set([c,c,c,255],i)
  }
  const grain=new T.DataTexture(brush,256,128)
  grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(1.28,1.65)
  grain.magFilter=T.LinearFilter;grain.minFilter=T.LinearMipMapLinearFilter;grain.generateMipmaps=true;grain.needsUpdate=true
  for(const mat of [steel,picked,finished,material])mat.map=grain
  const orange=face(0xffb454),ice=face(0xb5f8ff)
  // Ribbed flame bed, service panels, rack rails, stops and engraved scales.
  box(base,m.graphite,0,.006,0,4.57,.256,2.35)
  box(base,m.carbon,0,.136,0,4.22,.04,2.13)
  for(let j=0;j<74;j++)box(base,m.iron,-2.066+j*.0566,.198,0,.014,.104,2.1)
  for(const s of [-1,1]){
    box(base,m.base,s*2.228,.172,0,.17,.221,2.35)
    box(base,m.alloy,s*2.221,.286,0,.042,.024,2.32)
    box(base,m.carbon,s*2.154,.285,0,.023,.018,2.32)
    for(let j=0;j<26;j++){
      cyl(base,m.carbon,s*2.274,.285,j*.09-1.125,.009,.009)
      box(base,m.alloy,s*2.154,.296,j*.09-1.125,.023,.005,.013)
    }
    box(rails,m.iron,0,.174,s*1.112,4.238,.169,.12)
    box(rails,m.alloy,0,.263,s*1.108,4.19,.008,.079)
    for(let i=0;i<=100;i++)box(rails,m.graphite,span*(i/100-.5),.268,s*1.106,.003,.002,i%10?.021:.054)
    for(let j=0;j<7;j++){
      const x=(j-3)*.598
      pod(rails,m.base,x,.016,s*1.181,.585,.17,.018)
      for(const z of [-1,1])box(rails,m.graphite,x,.026+z*.02,s*1.193,.336,.012,.008)
      for(const k of [-1,1])cyl(rails,m.alloy,x+.25*k,.029,s*1.194,.009,.01).rotation.x=Math.PI/2
    }
  }
  for(const g of [base,rails])compact(g)
  const beam=group(bridge)
  for(const s of [-1,1]){
    pod(beam,m.paint,s*2.22,-.012,-.2,.221,.322,.407)
    pod(beam,m.amber,s*2.22,.154,-.2,.201,.042,.385)
    for(const z of [-.345,-.05])cyl(beam,m.iron,s*2.22,.179,z,.021,.021)
  }
  box(beam,m.shell,0,.077,-.21,4.39,.162,.141)
  box(beam,m.graphite,0,.16,-.21,4.353,.016,.139)
  box(beam,m.paint,0,.079,-.135,4.39,.062,.019)
  for(const y of [.023,.131])box(beam,m.lathe,0,y,-.131,4.309,.019,.022)
  for(let i=-35;i<=35;i++){
    box(beam,m.carbon,i*.059,.185,-.206,.053,.032,.07)
    box(beam,m.alloy,i*.059,.079,-.123,.009,.011,.008)
  }
  compact(beam)
  // The Z axis retracts on traverses. Only the nozzle is over the contact point.
  const body=group(head)
  pod(body,m.graphite,0,.097,-.083,.294,.327,.105)
  pod(body,m.amber,0,.143,-.006,.245,.287,.182)
  pod(body,m.carbon,0,.103,.083,.192,.132,.017)
  box(body,m.green,0,.128,.094,.119,.012,.006)
  for(let i=-3;i<=3;i++)box(body,m.base,i*.02,.083,.094,.008,.034,.005)
  for(const s of [-1,1]){
    cyl(body,m.alloy,s*.13,.059,-.016,.014,.277)
    cyl(body,m.graphite,s*.082,.292,-.028,.024,.033)
    const curve=new T.CatmullRomCurve3([[s*.082,.29,-.028],[s*.083,.38,-.057],[s*.096,.4,-.17],[s*.116,.204,-.216]].map(a=>new T.Vector3(...a)))
    body.add(new T.Mesh(new T.TubeGeometry(curve,22,.012,8),s===1?m.carbon:m.cable))
  }
  compact(body)
  for(const [y,r,h,mat] of [[.133,.065,.147,m.alloy],[.107,.079,.023,m.graphite],[.086,.071,.016,m.lathe],[.066,.057,.025,m.copper],[.048,.05,.012,m.iron],[.029,.032,.028,m.copper],[.014,.018,.012,m.lathe]])cyl(tip,mat,0,y,0,r,h)
  const arc=group(head),flare=cyl(arc,ice,0,.013,0,.012,.026)
  const glow=new T.Mesh(new T.RingGeometry(.024,.03,48),orange)
  glow.rotation.x=-Math.PI/2;glow.position.y=.012;arc.add(glow)
  const sparks=Array.from({length:25},(_,j)=>box(arc,j%4?orange:ice,0,0,0,.0035,.004,.018))
  const cursor=new T.Mesh(new T.RingGeometry(.042,.05,40),orange)
  cursor.rotation.x=-Math.PI/2;root.add(cursor)
  const toolPos=new T.Vector3()
  let sheet,paths=[],parts=[],owned=[],s=1,depth=.03,d=2,highlight,trace
  const point=([x,y],height=depth)=>new T.Vector3(x*s-span/2,height,d/2-y*s)
  function rebuild(layout,board){
    sheet=board;s=span/layout.w;d=layout.h*s;depth=layout.thick*s
    for(const g of owned)g.dispose()
    for(const o of vector.children)o.material.dispose()
    flat.clear();vector.clear();paths=[];parts=[];owned=[]
    base.scale.z=rails.scale.z=(d+.08)/2.1
    const add=(g,obj)=>{g.add(obj);owned.push(obj.geometry);return obj}
    const poly=pts=>new T.Shape(pts.map(([x,y])=>new T.Vector2(x*s-span/2,y*s-d/2)))
    const outline=poly([[0,0],[layout.w,0],[layout.w,layout.h],[0,layout.h]])
    for(const a of board.items){
      const profile=poly(a.poly),bores=[]
      for(const [x,y,r] of a.holes){
        const hole=new T.Path().absarc(x*s-span/2,y*s-d/2,r*s,0,tau,true)
        profile.holes.push(hole)
        const blank=new T.Shape()
        blank.absarc(x*s-span/2,y*s-d/2,r*s,0,tau,false)
        // Leave the nested part out of the host slug and avoid overlapping
        // cutouts in the parent sheet triangulation.
        for(const child of board.items)if(child.host===a.i&&Math.hypot(child.poly[0][0]-x,child.poly[0][1]-y)<r)
          blank.holes.push(poly(child.poly))
        const slug=add(flat,slot(blank,depth,steel,wall))
        slug.name='NC slug '+a.i+'/'+bores.length
        bores.push(slug)
      }
      if(!board.invalid&&a.host==null)outline.holes.push(poly(a.poly))
      const mesh=add(flat,slot(profile,depth,steel,wall))
      mesh.name='NC blank '+a.id
      if(board.invalid){
        mesh.position.y=.003+.0003*a.i
        add(vector,track([...a.poly,a.poly[0]].map(p=>point(p,depth+.012)),0xff7755))
      }
      parts.push({a,mesh,bores})
    }
    add(flat,slot(outline,depth,material,wall)).name='NC stock'
    for(const b of board.blocks){
      const link=add(vector,track([point(b.from),point(b.points[0])],0xe3f8ff,true))
      const path=add(vector,track(b.points.map(p=>point(p,depth+.002)),0x74e9ff))
      const wire=b.points.map(p=>point(p,depth+.0005))
      const groove=new T.CurvePath()
      for(let i=1;i<wire.length;i++)groove.add(new T.LineCurve3(wire[i-1],wire[i]))
      const slit=add(vector,new T.Mesh(new T.TubeGeometry(groove,Math.max(96,wire.length),Math.max(.004,layout.cfg.kerf*s*.5),5),face(0x1b2a33)))
      const piece=parts.find(q=>q.a===b.item)
      if(!b.hole&&!b.auxiliary)piece.last=b
      paths.push({link,path,piece,b,slit})
    }
    const outlineAt=(e)=>[[e,e],[layout.w-e,e],[layout.w-e,layout.h-e],[e,layout.h-e],[e,e]].map(p=>point(p))
    add(vector,track(outlineAt(layout.edge),0xcee5f2,true))
    const per=Math.max(68,...board.blocks.map(b=>b.points.length))
    trace=add(vector,track(Array.from({length:Math.max(68,per+1)},()=>new T.Vector3()),0xffa73f))
    trace.frustumCulled=false
    const a=trace.geometry.attributes.position
    // A disjoint line strip for the live cut, never through the traverse.
    a.setUsage(T.DynamicDrawUsage)
    highlight=-1
  }
  function update(nc,time,top){
    root.visible=!!nc
    if(!nc)return
    const {layout,board,clock,tab,item,blocked}=nc
    if(sheet!==board)rebuild(layout,board)
    const nesting=tab==='nest'||blocked
    const pose=ncAt(board,nesting?0:clock.u)
    const active=nesting?item?.i:pose?.block.item.i
    const done=pose?.done||0
    const key=[active,nesting,nc.paths,pose?.block.index,done].join('/')
    if(highlight!==key){
      highlight=key
      for(const {a,mesh,bores,last} of parts){
        const complete=last&&last.index<done
        mesh.visible=!(complete&&a.host!=null)
        mesh.material[0]=complete?finished:a.i===active||pose?.block.mate===a.i?picked:steel
        bores.forEach(b=>{b.visible=true;b.material[0]=mesh.material[0]})
      }
      for(const {b,path,link,piece,slit} of paths){
        const passed=b.index<done,selected=b.item.i===active
        path.material.color.set(passed?0xffac4a:selected&&(nesting||b===pose?.block)?0xffdf85:0x7aedff)
        slit.visible=passed||b===pose?.block&&!nesting
        if(passed)slit.geometry.setDrawRange(0,Infinity)
        link.visible=nc.paths&&!nesting&&!passed
        if(b.hole)piece.bores[b.bore].visible=!passed
      }
    }
    const show=!nesting&&!!pose
    bridge.visible=show&&pose.phase!=='end'&&!top
    cursor.visible=show&&pose.phase!=='end'
    trace.visible=show&&pose.phase==='cut'
    if(!show)return
    const {block,vertex,x,y,phase}=pose
    const pickup=phase==='pickup'?(pose.t-block.cutEnd)/(block.end-block.cutEnd):0
    const lift=phase==='pickup'?.145*Math.min(1,pickup*5):phase==='travel'?.056:0
    for(const p of parts)if(p.a.host!=null){
      const rise=p.a===block.item?Math.max(0,Math.min(1,(pickup-.2)/.65)):0
      p.mesh.position.y=.074*rise
    }
    bridge.position.set(0,deckY+depth+.2,d/2-y*s)
    head.position.x=x*s-span/2;tip.position.y=-.2+lift
    arc.position.y=-.2
    cursor.position.set(head.position.x,deckY+depth+.023,bridge.position.z)
    arc.visible=phase==='cut'||phase==='pierce'
    if(phase!=='end'){
      const slit=paths[block.index].slit.geometry
      slit.setDrawRange(0,Math.floor(slit.index.count*pose.fraction/30)*30)
    }
    if(trace.visible){
      const pos=trace.geometry.attributes.position
      for(let i=0;i<=vertex;i++){
        const [px,py]=i===vertex?[x,y]:block.points[i]
        pos.setXYZ(i,px*s-span/2,depth+.013,d/2-py*s)
      }
      trace.geometry.setDrawRange(0,vertex+1);pos.needsUpdate=true
    }
    if(arc.visible){
      const now=nc.playing?time:pose.t
      flare.scale.x=flare.scale.z=.012+.003*Math.sin(now*45)
      sparks.forEach((a,j)=>{
        const q=(now*(1.4+j%6*.2)+j*.79)%1,angle=j*2.4+Math.floor(now*3),radius=.017+q*(.043+j%5*.024)
        a.rotation.y=angle;a.scale.z=.028*(1-q)+.004
        a.position.set(Math.sin(angle)*radius,.014+.04*Math.sin(q*Math.PI),Math.cos(angle)*radius)
      })
    }
  }
  function pick(ray,nc){
    const plane=new T.Plane(new T.Vector3(0,1,0),-(root.getWorldPosition(toolPos).y+deckY+depth))
    if(!ray.ray.intersectPlane(plane,toolPos))return -1
    root.worldToLocal(toolPos)
    const x=(toolPos.x+span/2)/s,y=(d/2-toolPos.z)/s
    const disc=ray.intersectObjects(parts.filter(p=>p.a.host!=null&&p.mesh.visible).map(p=>p.mesh),false)[0]?.object
    if(disc)return nc.board.blocks.findIndex(b=>b.item===parts.find(p=>p.mesh===disc).a)
    for(const b of nc.board.blocks)if(b.hole&&Math.hypot(x-b.hole[0],y-b.hole[1])<=b.hole[2]+.013/s)return b.index
    const hit=ray.intersectObjects(parts.map(p=>p.mesh),false)[0]?.object
    if(hit)return nc.board.blocks.findIndex(b=>!b.hole&&b.item===parts.find(p=>p.mesh===hit).a)
    return -1
  }
  function annotate(el,cam,w,h){
    if(!el)return
    for(let i=0;i<el.children.length;i++){
      const a=sheet.items[i],button=el.children[i]
      if(!a)continue
      const center=a.poly.reduce((v,p)=>[v[0]+p[0]/a.poly.length,v[1]+p[1]/a.poly.length],[0,0])
      const pos=root.localToWorld(point(center,deckY+depth+.01)).project(cam)
      const x=w*(1+pos.x)/2,y=h*(1-pos.y)/2
      button.style.visibility=Math.abs(pos.z)>1||x<15||x>w-15||y<55||y>h-95?'hidden':'visible'
      button.style.transform='translate3d('+Math.round(x)+'px,'+Math.round(y)+'px,0) translate(-50%,-50%)'
    }
  }
  // Not all interchangeable finishes are attached to the last displayed sheet.
  function collectMaterials(set){
    for(const resource of [steel,picked,finished,material,wall,grain])set.add(resource)
  }
  return {update,pick,root,annotate,collectMaterials}
}
