import * as T from 'three'
import {stations} from './engineeringPlan.js'
const v=(...a)=>new T.Vector3(...a)
const heights=[1.98,2.27,1.15,2.27,1.51,1.35]
// The sixth point is a gateway beyond the chamfer of the building, not an
// additional office in the tower. All others are in floor coordinates.
export const terminals=[...stations,[25.36,10.2]].map(([x,z],i)=>v(x,heights[i],z))
const bends={
  '5-0':[[12,3.2,3.7],[-7,3,2.5]],
  '0-1':[[-3,3.65,-8.6]],
  '1-2':[[6.1,3.1,1.85],[-6.8,2.86,4.3]],
  '2-3':[[0,3.2,9.42]],
  '3-4':[[9.5,3.46,2.15]],
  '4-5':[[8,3.02,6.5],[17.2,2.6,10.8]],
  '5-2':[[11,2.48,11.6],[-6,2.68,9.28]]
}
export function transferCurve(from,to){
  const a=terminals[from],b=terminals[to]
  const inner=bends[from+'-'+to]||bends[to+'-'+from]?.slice().reverse()||[a.clone().lerp(b,.5).setY(3.5).toArray()]
  return new T.CatmullRomCurve3([a,...inner.map(p=>v(...p)),b])
}
export function buildTransferPaths(scene){
  const root=new T.Group()
  root.name='Engineering transfers';scene.add(root);root.visible=false
  const ink=new T.Color()
  function mesh(name,geo,color,opacity,order){
    const material=new T.MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false,depthTest:false,toneMapped:false})
    const m=new T.Mesh(geo,material);m.name=name;m.renderOrder=710+order
    root.add(m);return m
  }
  const base=mesh('Route contrast',new T.BufferGeometry(),0x041019,.69,0)
  const line=mesh('Handoff path',new T.BufferGeometry(),0xffffff,.92,1)
  const tails=Array.from({length:9},(_,i)=>mesh('Pulse',new T.SphereGeometry(.115,8,6),0xffffff,(9-i)/11,2))
  const arrows=[0,1].map(()=>mesh('Transfer arrow',new T.ConeGeometry(.255,.66,10),0xffffff,1,3))
  const rings=[0,1].map(()=>mesh('Terminal pulse',new T.RingGeometry(.64,.73,48),0xffffff,.9,2))
  const dots=[0,1].map(()=>mesh('Transfer port',new T.SphereGeometry(.152,12,8),0xffffff,1,4))
  const ambient=[base,line,...tails,...arrows,...dots].map(m=>[m.material,m.material.opacity])
  const up=v(0,1,0),dir=v(),point=v()
  let curve,last,tagAt=.49
  function update(flow,cam){
    root.visible=!!flow
    if(!flow)return
    const {packet,progress}=flow
    if(last!==packet.key){
      last=packet.key;tagAt=.49
      ink.set(packet.kind==='back'?0xffb15c:packet.kind==='remote'?0x7acbff:0x5fffd5)
      curve=transferCurve(packet.from,packet.to)
      for(const m of [base,line]){
        m.geometry.dispose()
        m.geometry=new T.TubeGeometry(curve,68,m===line?.043:.105,6,false)
      }
      for(const m of [line,...tails,...rings])m.material.color.copy(ink)
      for(const i of [0,1]){
        rings[i].position.copy(terminals[i?packet.to:packet.from])
        dots[i].position.copy(rings[i].position)
      }
    }
    const t=T.MathUtils.clamp(progress,.025,.975)
    const intensity=.4+.6*T.MathUtils.smoothstep(Math.min(t,1-t),.02,.11)
    for(const [mat,alpha] of ambient)mat.opacity=alpha*intensity
    const scale=T.MathUtils.clamp(cam.position.distanceTo(curve.getPointAt(.5,point))*.019,.45,1.65)
    for(const [i,m] of arrows.entries()){
      const f=i?((t+.5)%1):t
      curve.getPointAt(f,m.position);curve.getTangentAt(f,dir)
      m.quaternion.setFromUnitVectors(up,dir)
      m.scale.setScalar(scale*(i?.84:1.16))
    }
    for(const [i,m] of tails.entries()){
      const f=t-(i+1)*.0065
      m.visible=f>=0
      if(m.visible)curve.getPointAt(f,m.position)
      m.scale.setScalar(scale*(1-i/12))
    }
    for(const [i,m] of rings.entries()){
      const phase=(t*2+i*.5)%1
      m.quaternion.copy(cam.quaternion)
      m.scale.setScalar(scale*(.66+phase*.73))
      m.material.opacity=(.98-phase*.72)*intensity
      dots[i].scale.setScalar(scale)
    }
  }
  function project(label,gate,cam,w,h,blocked){
    if(!root.visible)return
    function xy(o){point.copy(o).project(cam);return [(1+point.x)*w/2,(1-point.y)*h/2]}
    if(gate){
      const [x,y]=xy(terminals[5])
      gate.style.left=T.MathUtils.clamp(x,gate.offsetWidth/2+10,w-10-gate.offsetWidth/2)+'px'
      gate.style.top=y+'px'
      gate.style.visibility=y>64&&y<h-59&&x>0&&x<w?'visible':'hidden'
    }
    if(!label)return
    const half=label.offsetWidth/2+8
    label.style.visibility='hidden'
    for(const f of [tagAt,.49,.38,.62,.27,.73]){
      const [x,y]=xy(curve.getPointAt(f,point))
      if(x<half||x>w-half||y<124||y>h-62)continue
      if(blocked.some(r=>Math.abs(x-r.x)<half+r.hw&&y-44<r.y+8&&y>r.y-r.h-6))continue
      tagAt=f
      label.style.left=x+'px';label.style.top=y+'px';label.style.visibility='visible'
      break
    }
  }
  return {update,project}
}
