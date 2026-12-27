import {assemblyOrder} from './rigSequence.js'
import * as T from 'three'
import {easeAt,offsetAt} from './explosion.js'

const V=(...a)=>new T.Vector3(...a)
const rail=[-1,-1,-1,1,1,1,1,1,1,-1]
// Park compact numbers in the gaps above and beside the opened groups.
// Coordinates are offsets in metres at the projected scale of the shot.
const labelSpaces=[[7.4,3.65],[1.4,5.25],[-2.8,5.6],[-3.9,3.7],[-3.9,3.7],[-3.9,3.7],
  [6.4,3.15],[2.9,4.65],[2.5,10.65],[1.65,-1.6]]
const samples=[[0,2,5,6,11],[0,1,2,6,9],[0,1,3,5,7],[0,1,2,3,10],[0,1,2,3,10],[0,1,2,3,10],[0,1,4,6,8],[0,1,3,6,7],[0,1,4,6,10],[0,1,2,4,6]]

// Labels follow the actual anchor. Keep a fixed side for each label, push
// nearby neighbours apart, and prioritise the selected instance on phones.
export function placeTags(pins,centres,camera,x,y,w,h,t,s={},detail,turning=false,spaces=labelSpaces){
  const small=w<505||h<330,deep=s.drill&&detail?.root.visible&&(!s.excavator||!!s.spread||s.scope>0),local=s.drill&&s.scope>0
  // At part scale the list provides the names. Leave only matching
  // numbered pins on the rig to avoid covering the fine hardware.
  const condensed=!local&&s.spread>.08
  // Keep the moving parts clear. Bring compact numbers back as they settle.
  const spread=s.spread||0
  const overview=1-easeAt(spread,0,.08)+easeAt(spread,.80,1)
  const candidates=[],placed=[]
  const add=(slot,p,side,alpha,priority,active=false)=>{
    const tag=pins[slot]
    if(!tag)return
    tag.style.visibility='hidden'
    if(!p||alpha<.012||h<125||w<155)return
    const q=p.clone().project(camera)
    if(Math.abs(q.x)>.995||Math.abs(q.y)>.995||Math.abs(q.z)>1)return
    const ax=(q.x+1)*w*.5,ay=(1-q.y)*h*.5
    const badge=condensed&&slot<40
    const dimensions=active&&slot>=40&&!small&&s.designBook?.comparison?.changed
    const width=badge?27:small?46:dimensions?(s.en?222:170):s.en?129:92,ht=badge||small?23:dimensions?62:37
    tag.dataset.module=badge?String((s.excavator?.order||assemblyOrder).indexOf(slot-30)+1).padStart(2,'0'):''
    const offset=small?16:Math.min(59,w*.072)
    // A local clearing around the selected parts keeps the guide from
    // sitting on the circular faces. Avoid a long line across the model.
    const distance=!local?offset:Math.max(offset,Math.min(h*.26,w*.215)-Math.abs(ax-w/2))
    let preferred=ay-9
    if(badge){
      const [u,v]=spaces[slot-30]
      const settle=easeAt(s.spread,.08,.4)
      const scale=Math.min(1.75,camera.zoom)*h/(camera.top-camera.bottom)
      side=Math.sign(u)
      preferred+=settle*(-v*scale+9)
    }
    const dir=side>0&&ax+width+12>w?-1:side<0&&ax<width+12?1:side
    const leading=badge?Math.max(8,Math.abs(spaces[slot-30][0])*Math.min(1.75,camera.zoom)*h/(camera.top-camera.bottom)-width/2):slot===34?Math.max(distance,Math.min(65,w*.09)):distance
    const left=Math.max(3,Math.min(w-3-width,ax+(dir>0?leading:-leading-width)))
    candidates.push({tag,left,ax,ay,side:dir,alpha,priority,active,width,ht,slot,preferred,badge})
  }
  centres.forEach((p,i)=>{
    const active=s.spotlight===i||s.selected===i
    const alpha=active?1:easeAt(t,.35+.045*(i%6),.68+.048*(i%6))*(1-.22*(s.spread||0))
    add(30+i,p,rail[i],local||s.unitFocus||deep&&i===s.selected?0:alpha*(active?1:overview),active?100:10-i,active)
  })
  for(const tag of pins.slice(40))if(tag)tag.style.visibility='hidden'
  // In the close-up the breadcrumb and inspector already name the piece.
  // A tag on its anchor can hide the adjacent fasteners.
  if(deep&&(!s.unitFocus||local)){
    const set=samples[s.selected]
    s.rows?.forEach((r,i)=>{
      const active=r.id===s.drawing
      const review=s.designBook?.comparison
      if(!active&&(!local||(review?.mode==='peers'?!review.peers.includes(r.id):!set.includes(i))))return
      const p=detail.anchor(i,active?s.occurrence:0,V())
      const side=p&&p.clone().project(camera).x<0?-1:1
      const fade=active?1:easeAt(s.spread,.12+(i%4)*.06,.65)
      add(40+i,p,side,fade,active?110:50-i,active)
    })
  }
  candidates.sort((a,b)=>b.priority-a.priority)
  for(const {tag,left,ax,ay,side,alpha,active,width,ht,preferred,badge} of candidates){
    let best=null,score=Infinity
    for(const step of [0,-1,1,-2,2,-3,3,-4,4]){
      const next=Math.max(ht*.55+3,Math.min(h-ht*.55-3,preferred+step*(ht+6)))
      for(const shift of [0,24,50,80]){
        const near=Math.max(3,Math.min(w-width-3,left+side*shift))
        if(placed.some(b=>near<b.left+b.width+4&&near+width+4>b.left&&Math.abs(b.top-next)<(ht+b.ht)/2+4))continue
        const dx=Math.max(0,near-ax,ax-near-width)
        let cost=Math.abs(next-preferred)+Math.abs(step)*.1+shift*.62
        if(dx<6&&Math.abs(ay-next)<ht*.62)cost+=155
        for(const other of candidates){
          const gap=Math.max(0,near-other.ax,other.ax-near-width)
          const vertical=condensed&&!badge&&(other.slot===38||other.slot===39)
          if(gap<(vertical?27:16)&&Math.abs(other.ay-next)<(vertical?h*.28:ht))cost+=85
        }
        if(cost<score){best={top:next,left:near,width,ht};score=cost}
      }
    }
    if(!best||!active&&Math.abs(best.top-ay)>h*.36)continue
    placed.push(best)
    const last=tag._lastAnchor
    if(last&&(s.sequence||turning)&&!s.reducedMotion&&Math.hypot(last.ax-ax,last.ay-ay)<12){
      // Ease out the offsets of close neighbours, while keeping each line
      // tip attached to the live projected position on every frame.
      best.left+=(last.left-best.left)*.68
      best.top+=(last.top-best.top)*.68
    }
    tag._lastAnchor={...best,ax,ay}
    Object.assign(tag.style,{visibility:'visible',opacity:String(alpha),left:(x+best.left)+'px',top:(y+best.top)+'px',width:width+'px'})
    tag.dataset.short=small?'1':'0'
    const start=side>0?0:width
    const [path,point]=tag.querySelector('svg').children
    path.setAttribute('d','M'+start+' 0 L'+(ax-best.left)+' '+(ay-best.top))
    point.setAttribute('cx',ax-best.left);point.setAttribute('cy',ay-best.top)
  }
}
export function tie(parent,index){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(new Float32Array(6),3))
  const path=new T.Line(geo,new T.LineDashedMaterial({
    color:0x7bf4da,dashSize:.16,gapSize:.09,transparent:true,depthWrite:false
  }))
  path.frustumCulled=false
  path.name='Seat axis '+index
  const socket=new T.Mesh(new T.RingGeometry(.094,.132,24),
    new T.MeshBasicMaterial({color:0x8bf8df,transparent:true,depthWrite:false,side:T.DoubleSide}))
  const pin=new T.Mesh(new T.SphereGeometry(.061,10,8),new T.MeshBasicMaterial({color:0xffbf76,transparent:true,depthWrite:false}))
  parent.add(path,socket,pin)
  const distances=new T.BufferAttribute(new Float32Array(2),1)
  geo.setAttribute('lineDistance',distances)
  return (a,b,camera,strength)=>{
    const length=a.distanceTo(b)
    path.visible=socket.visible=pin.visible=strength>.001&&length>.033
    if(!path.visible)return
    const p=geo.attributes.position
    p.setXYZ(0,a.x,a.y,a.z);p.setXYZ(1,b.x,b.y,b.z);p.needsUpdate=true
    distances.setX(1,length);distances.needsUpdate=true
    socket.position.copy(a);socket.quaternion.copy(camera.quaternion)
    pin.position.copy(b)
    path.material.opacity=strength*.72
    socket.material.opacity=strength*.93;pin.material.opacity=strength
  }
}

// Share each line buffer with the projection already drawn in the shop.
// No second copy of the full rig, and no asset loads in the animation loop.
export function revealScene(product,model){
  const root=new T.Group()
  root.name='Assembly references'
  product.add(root)
  const ghosts=[],ties=[]
  const centres=model.units.map(()=>V()),mounted=model.units.map(()=>V())
  const anchors=model.units.map((u,i)=>{
    // The centre of the cable bounding box is empty. Use the sloping run.
    if(i===9)return V(1.19,9.095,.2545)
    const box=new T.Box3()
    for(const o of u.children){
      if(!o.isMesh||o===model.sideplate)continue
      o.updateMatrix()
      if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
      box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrix))
    }
    return box.getCenter(V())
  })
  const partAxis=tie(root,'part')
  const point=V(),origin=V()
  function setup(){
    model.edges()
    for(const [i,wire] of model.outlines.entries()){
      const ghost=new T.LineSegments(wire.geometry,new T.LineBasicMaterial({
        color:0x69d7ca,transparent:true,depthWrite:false,blending:T.AdditiveBlending
      }))
      ghost.name='Installed '+i
      root.add(ghost);ghosts.push(ghost)
      ties.push(tie(root,i))
    }
  }
  function locate(t,together=false){
    for(const [i,o] of model.units.entries()){
      const p=centres[i].copy(anchors[i]).multiply(o.scale).add(o.position)
      const [dx,dy,dz]=offsetAt(i,t,together)
      mounted[i].set(p.x-dx,p.y-dy,p.z-dz)
    }
  }
  function sync(camera,t,dive,breakdown,enabled){
    const local=breakdown.root.visible&&breakdown.seat
    root.visible=enabled&&(t>.005||!!local)
    if(!root.visible)return
    if(!ghosts.length&&t>.005)setup()
    const reveal=easeAt(t,.17,.56)*(1-easeAt(dive,0,.7))
    for(const [i,g] of ghosts.entries()){
      g.visible=reveal>.001
      if(g.visible){
        const u=model.units[i]
        g.scale.copy(u.scale)
        g.position.copy(mounted[i]).sub(centres[i]).add(u.position)
        g.material.opacity=reveal*(i===9?.12:.045)
      }
      ties[i](mounted[i],centres[i],camera,reveal*.43)
    }
    if(local){
      origin.copy(breakdown.seat).multiply(breakdown.root.scale).add(breakdown.root.position)
      point.copy(breakdown.endpoint).multiply(breakdown.root.scale).add(breakdown.root.position)
    }
    partAxis(origin,point,camera,local?easeAt(dive,.6,1):0)
  }
  return {locate,centres,sync}
}
