import * as T from 'three'
import {carrierAt,origin,dock,destination,returnPath} from './line.js'
import {lanes} from './process.js'

// The elevated lanes and inventory are a registered data layer, not floor geometry.
export function lineView(scene,positions){
  const layer=new T.Group()
  scene.add(layer)
  const ice=0x8adcfa,green=0x51e7c7,hot=0xff9750,muted=0x88a1b7
  const mat=(color,opacity=1)=>new T.MeshBasicMaterial({color,opacity,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,fog:false})
  const add=(geometry,material,order=3,parent=layer)=>{
    const o=new T.Mesh(geometry,material)
    o.renderOrder=order;parent.add(o)
    return o
  }
  const [nest,, , ,coat,assembly]=positions
  function path(points,color,opacity,wide=.22){
    const curve=new T.CurvePath()
    const vectors=points.map(([x,z])=>new T.Vector3(x,5.6,z))
    for(let i=1;i<vectors.length;i++)curve.add(new T.LineCurve3(vectors[i-1],vectors[i]))
    const line=add(new T.TubeGeometry(curve,128,wide,6,false),mat(color,opacity),2)
    const haze=add(new T.TubeGeometry(curve,128,wide*3,5,false),mat(color,.09),1)
    return {line,haze}
  }
  const routes=lanes.map(lane=>path([origin,...lane.map(([x,z])=>[dock[0]+x,dock[1]+z]),destination],ice,.91,.29))
  path(returnPath,muted,.55,.17)
  const links=[[nest,origin],[destination,coat],[coat,assembly]]
  const sections=links.map(([a,b])=>path([a,b],green,.72))
  const boxes=new T.BoxGeometry()
  const ring=new T.TorusGeometry(1,.043,6,64)
  const units=positions.map(([x,z],i)=>{
    const r=add(ring,mat(ice,.86))
    r.scale.setScalar(5.9);r.rotation.x=Math.PI/2;r.position.set(x,5.68,z)
    const fill=add(new T.CircleGeometry(5.7,36),mat(ice,.17),1)
    fill.rotation.x=-Math.PI/2;fill.position.copy(r.position)
    const outline=add(ring,mat(0xffc585,.95))
    outline.scale.setScalar(7.4);outline.rotation.x=Math.PI/2;outline.position.copy(r.position)
    const advance=add(boxes,mat(green),4)
    advance.position.set(x,5.9,z+7.5);advance.scale.set(12,.36,.78)
    const guide=add(boxes,mat(0x223342,.86))
    guide.position.copy(advance.position);guide.scale.set(12,.32,.88)
    const queue=new T.InstancedMesh(boxes,mat(hot,.96),120)
    queue.frustumCulled=false;queue.renderOrder=5;layer.add(queue)
    const matrix=new T.Matrix4()
    for(let n=0;n<120;n++){
      const col=n%6,row=Math.floor(n/6)%4,lvl=Math.floor(n/24)
      matrix.makeScale(2.83,.8,1.93).setPosition(x-8.5+3.4*col,6+lvl*1.31,z+10.4+row*2.78)
      queue.setMatrixAt(n,matrix)
    }
    return (cell,now,focus,held)=>{
      const e=cell.active[0],count=i===5&&held?held:cell.waiting.length
      const tint=held&&i===5?0xff5c4f:count&&i>1?hot:e?green:muted
      r.material.color.set(tint);fill.material.color.set(tint)
      advance.visible=guide.visible=!!e
      advance.scale.x=e?12*(now-e.start)/(e.end-e.start):0
      advance.position.x=x-6+advance.scale.x/2
      outline.visible=focus===i
      queue.count=i>1?count:0
      queue.material.color.set(i===5&&held?0xff5c4f:hot)
    }
  })
  const vehicles=[0,1,2].map(()=>{
    const car=new T.Group()
    layer.add(car)
    const frame=add(boxes,mat(ice),6,car)
    frame.scale.set(5.8,1,3.46)
    const load=add(boxes,mat(0x182736),7,car)
    load.scale.set(4.76,.89,2.62);load.position.y=.54
    const glint=add(boxes,mat(0xe7ffff),8,car)
    glint.scale.set(3.2,.2,1.12);glint.position.y=1.13
    const circle=add(ring,mat(ice,.86),6,car)
    circle.scale.setScalar(4.5);circle.rotation.x=Math.PI/2
    return (line,cell,now,id)=>{
      const e=cell.active.find(v=>v.machine===id)
      car.visible=!!e
      if(!e)return
      const [x,z]=carrierAt(line,e,now)
      car.position.set(x,6.1,z)
      const [x2,z2]=carrierAt(line,e,now+.08)
      car.rotation.y=Math.atan2(z-z2,x2-x)
      glint.visible=now<e.done
      circle.material.color.set(glint.visible?ice:muted)
      frame.material.color.copy(circle.material.color)
    }
  })
  const dots=links.map(([a,b])=>{
    const o=add(new T.SphereGeometry(.98,12,8),mat(0xd7fff4),6)
    return (e,now)=>{
      o.visible=!!e
      if(!e)return
      const u=(now-e.start)/(e.end-e.start)
      o.position.set(a[0]+(b[0]-a[0])*u,5.7,a[1]+(b[1]-a[1])*u)
    }
  })
  return (line,snapshot,focus)=>{
    layer.visible=!!line
    if(!line)return
    const {cells,now,held}=snapshot
    units.forEach((update,i)=>update(cells[i],now,focus,held))
    routes.forEach(({line:path,haze},k)=>path.visible=haze.visible=k===line.models[2].k)
    vehicles.forEach((update,i)=>update(line,cells[2],now,i))
    dots.forEach((update,i)=>{
      const e=cells[[0,3,4][i]].active[0]
      sections[i].line.material.opacity=e?.82:.28
      update(e,now)
    })
  }
}
