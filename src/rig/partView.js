import {clearComparison,syncComparison} from './designOverlay.js'
import {teethOf} from './partParameters.js'
import {withFittings} from './rigHardware.js'
import {finishGeometry,finishFor,partMaterial,assemblyPalette} from './productFinish.js'
import {engineeredShape,toothedBlank} from './productGeometry.js'
import {fanPart} from './explodedShot.js'
import {partTargets} from './partFan.js'
import {easeAt} from './explosion.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {assemblyBook,instanceId} from './partBook.js'

const point=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const tau=2*Math.PI
export function shapeOf(row,palette=assemblyPalette()){
  const g=engineeredShape(row,palette)??basicShape(row,palette)
  g.clearGroups() // Paint and exposed metal share a single material.
  if(g.attributes.finish)return withFittings(row,g,palette)
  finishGeometry(g,finishFor(row),palette)
  if(row.shape==='sheet'){
    // Only the mill-cut edges and inner bore show exposed steel.
    const {normal,color,finish}=g.attributes
    const n=new T.Vector3(),tint=new T.Color(0x9facc0)
    for(let j=0;j<normal.count;j++){
      if(Math.abs(n.fromBufferAttribute(normal,j)[row.axis])>.94)continue
      color.setXYZ(j,tint.r,tint.g,tint.b)
      finish.setXY(j,.322,.77)
    }
  }
  return withFittings(row,g,palette)
}
function basicShape(row,palette){
  const [w,h,t]=row.dims
  if(row.shape==='box')return new RoundedBoxGeometry(w,h,t,2,Math.min(22,w*.085,h*.085,t*.085))
  if(row.shape==='rope'){
    const route=new T.CatmullRomCurve3([[0,0,0],[100,800,0],[2900,12900,0],[3400,13130,0],[4300,12650,0],[4380,11630,0],[4220,10700,0]].map(x=>point(...x)),false)
    const length=h/16930
    return new T.TubeGeometry(route,112,w/2,10).scale(length,length,1)
  }
  // Bolt heads face outwards, shanks face the joint. Combine the turned
  // features once per fastener type, then instance the result at every seat.
  if(row.shape==='hex'&&!t){
    const cyl=(a,b,len,centre,n=16)=>{
      const g=new T.CylinderGeometry(a,b,len,n).rotateX(Math.PI/2).translate(0,0,centre)
      return g
    }
    const head=Math.min(w*.35,h*.36),seat=h/2-head
    const solids=[cyl(.47*w,.5*w,head,seat+head/2,6),cyl(.48*w,.48*w,h*.07,seat-.035*h),cyl(.238*w,.25*w,h-head, -head/2)]
    for(let i=0;i<6;i++)solids.push(cyl(.26*w,.23*w,h*.036,-.46*h+i*h*.061,12))
    const g=mergeGeometries(solids)
    if(row.axis==='x')g.rotateY(Math.PI/2)
    if(row.axis==='y')g.rotateX(-Math.PI/2)
    return g
  }
  const sheet=row.shape==='sheet'
  const teeth=teethOf(row)
  const form=new T.Shape()
  const hole=(x,y,r)=>{const path=new T.Path();path.absarc(x,y,r,0,tau,true);form.holes.push(path)}
  if(sheet){
    row.outline.forEach(([x,y],i)=>i?form.lineTo(x-w/2,h/2-y):form.moveTo(x-w/2,h/2-y))
    form.closePath()
    for(const [x,y,r] of row.holes)hole(x-w/2,h/2-y,r)
  }else{
    if(row.shape==='hex'){
      for(let j=0;j<6;j++)form[j?'lineTo':'moveTo'](w*.5*Math.cos(j*tau/6),w*.5*Math.sin(j*tau/6))
      form.closePath()
    }else if(teeth){
      const radius=w/2,root=radius-Math.min(w*.07,w*1.7/teeth)
      for(let j=0;j<teeth;j++)for(const [f,r] of [[0,root],[.18,radius],[.53,radius],[.71,root]]){
        const a=(j+f)*tau/teeth
        form[j||f?'lineTo':'moveTo'](r*Math.cos(a),r*Math.sin(a))
      }
      form.closePath()
    }else form.absarc(0,0,w/2,0,tau,false)
    if(t&&!teeth)hole(0,0,t/2)
  }
  if(teeth)return toothedBlank(row,form,palette)
  const depth=sheet?t:h,b=Math.min(depth*.06,w*.014,3)
  const g=new T.ExtrudeGeometry(form,{depth:depth-b*2,curveSegments:24,bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelSegments:2})
  g.translate(0,0,-depth/2+b)
  if(row.axis==='x')g.rotateY(Math.PI/2)
  if(row.axis==='y')g.rotateX(-Math.PI/2)
  if(sheet&&row.angle===90){
    // Present the plate length vertically on both faces of the mast box.
    if(row.axis==='x')g.rotateX(Math.PI/2)
    else g.rotateZ(Math.PI/2)
  }
  return g
}
// Only replace the edited drawing. Shared occurrences retain their seats
// and instance buffers when previewing, committing or cancelling dimensions.
export function syncGeometry(mesh,book,palette,build){
  const variant=book?.geometry?.get(mesh.name)
  const key=variant?.key||''
  if((mesh.userData.revision||'')===key)return
  const next=build(variant?.row||mesh.userData.row,palette)
  if(!next.boundingBox)next.computeBoundingBox()
  mesh.geometry.dispose()
  mesh.geometry=next
  mesh.boundingBox=mesh.boundingSphere=null
  mesh.userData.revision=key
}
// One reusable group per assembly. Placements with the same drawing
// share a geometry and a single draw call, including in the whole-rig view.
export function partView(scene,palette=assemblyPalette()){
  const root=new T.Group()
  root.name='Detailed assembly'
  scene.add(root);root.visible=false
  const neutral=new T.Color(0xffffff),selectedLight=neutral.clone().multiplyScalar(1.12)
  const temp=new T.Object3D(),bounds=new T.Box3()
  const mid=point(),centre=point(),installed=point(),endpoint=point(),rest=point()
  const outline=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({
    transparent:true,opacity:.39,depthWrite:false,color:0x71d3bf
  }))
  outline.visible=false;outline.name='Original part location';scene.add(outline)
  let key,viewKey,size=1,seat=null,lastSource
  function clear(){
    for(const o of root.children){clearComparison(o);o.geometry.dispose();o.material.dispose();o.dispose()}
    root.clear()
  }
  function build(s){
    clear()
    const rows=assemblyBook(s.selected,s.p)
    for(const [i,row] of rows.entries()){
      const geometry=shapeOf(row,palette)
      geometry.computeBoundingBox()
      const o=new T.InstancedMesh(geometry,partMaterial(row),row.qty)
      o.userData.targets=partTargets(row,i)
      o.userData.alpha=o.material.opacity
      o.userData.row=row;o.userData.order=i;o.name=row.id
      root.add(o)
    }
  }
  function sync(s,enabled){
    root.visible=enabled
    if(!enabled){outline.visible=false;seat=null;viewKey='';return}
    const modelKey=s.selected===4?[s.selected,s.p.length,s.p.hole].join('|'):String(s.selected)
    if(modelKey!==key){
      build(s);key=modelKey;viewKey=''
      // Use one installed datum for every view, also on a deep link or a
      // direct jump to the last frame from the production traveller.
      if(s.drill&&(!s.pack||s.spread))sync({...s,ambient:true,scope:0,pack:true,spread:0},true)
    }
    const k=[s.drawing,s.occurrence,s.scope,s.spread,s.drill,s.ambient,s.lit,s.pack,s.designBook?.scaleKey].join('|')
    if(k===viewKey)return size
    viewKey=k
    const chosen=root.children.find(o=>o.name===s.drawing)?.userData.row||root.children[0].userData.row
    const amount=s.scope===2?0:(s.spread??.56)
    bounds.makeEmpty();seat=null;outline.visible=false
    for(const o of root.children){
      const {row,order}=o.userData,active=!s.ambient&&row===chosen
      o.visible=s.scope===2?active:s.scope===1?row.section===chosen.section:true
      if(!o.visible)continue
      syncGeometry(o,s.designBook,palette,shapeOf)
      const span=[980,980,700,560,560,560,480,580,620,460][s.selected]
      o.count=s.scope===2?1:row.qty
      o.userData.ids=[]
      for(let j=0;j<o.count;j++){
        const i=s.scope===2?Math.min(s.occurrence||0,row.qty-1):j
        const [x,y,z,a=0]=row.positions[i]
        const selected=active&&i===(s.occurrence||0)
        temp.position.set(x,y,z)
        // Pull recurring hardware along its mounting axis. Keep pitch and
        // orientation within a row of bolts, rungs or rollers.
        const axis=row.shape==='box'?(Math.abs(z)>200?'z':'y'):row.axis
        const vector=temp.position[axis],sign=vector===0?(order%2?1:-1):Math.sign(vector)
        // Release fasteners first, then sheet work and internal pieces.
        const lead=row.shape==='hex'?.005:row.outline?.10:.18
        // Release by families: attached hardware, covers, bearings then core.
        // Stagger by drawing, never by bolt, so a bolt circle moves as a unit.
        // In the whole-rig view every group releases together. Keep the
        // workshop's fastener-first sequence when inspecting a section.
        const release=s.pack?0:lead+(order%4)*.045
        const travel=s.drill?easeAt(amount,release,release+.65):amount
        if(s.drill&&s.selected===0){
          // Lift the bearing races in order, slide the wheel sets clear of
          // the frame and expand each track around the two wheel centres.
          const side=Math.sign(z),end=Math.sign(x)
          const outward=order===14?1010:610
          const radialX=outward*(a?-Math.sin(a):0)
          const radialY=outward*(a?Math.cos(a):Math.sign(y-620))
          const [dx,dy,dz]=[[0,-215,0],[0,170,0],[0,550,0],[0,970,0],[0,1370,0],
            [0,0,side*485],[end*640,0,side*1260],[end*640,0,side*1260],
            [end*640,0,side*190],[end*640,0,side*1670],[end*640,0,side*2020],
            [0,-430,side*1140],[0,360,side*1140],
            [radialX,radialY,side*2230],[radialX,radialY,side*2460]][order]
          temp.position.x+=travel*dx;temp.position.y+=travel*dy;temp.position.z+=travel*dz
        }else if(s.drill&&s.selected===1){
          // Pull glazing off its frame, lift the engine cover and separate
          // the flanges on either side of each winch drum.
          const side=Math.sign(z),cabSide=Math.sign(z-1220)
          const [dx,dy,dz]=[[0,-705,0],[-1380,0,0],[-485,115,0],[-485,945,0],
            [-485,115,side*745],[-485,1420,-150],[1480,-140,300],
            [2270,260,300],[1480,260,300+cabSide*700],[1480,260,300+cabSide*190],
            [1480,1010,300],[1480,-450,930],[2200,780,300+cabSide*570],
            [550,50,side*840],[550,50,side*(Math.abs(z)>500?1280:440)],[550,50,-3020]][order]
          temp.position.x+=travel*dx;temp.position.y+=travel*dy;temp.position.z+=travel*dz
        }else if(s.drill&&s.selected===2){
          // Move barrel and rod along their shared inclined axis.
          const side=Math.sign(z)
          const stroke=[-790,850,-80][order-5]||0
          const [dx,dy,dz]=[[0,440,side*760],[0,-445,side*760],
            [Math.sign(x)*310,0,side*1460],[Math.sign(x)*310,0,-340],
            [Math.sign(x)*310,0,side*1940],
            ...Array(3).fill([Math.cos(.97)*stroke,Math.sin(.97)*stroke,side*2230]),
            [740,1090,side*2230],[740,1090,side*2810],[740,1090,side*3060]][order]
          temp.position.x+=travel*dx;temp.position.y+=travel*dy;temp.position.z+=travel*dz
        }else if(s.drill&&s.selected===9){
          // Split the two cable paths and fan each pair of terminal fittings
          // out about its own eye. Washers straddle the clevis pin.
          const side=Math.sign(z)
          const [dx,dy,dz]=[[0,1320,0],[0,1320,0],[0,-210,0],[0,306,0],
            [0,-240,-420],[0,-240,Math.sign(z-side*390)*265],[0,-240,575]][order]
          temp.position.x+=travel*(dx-side*585)
          temp.position.y+=travel*dy
          temp.position.z+=travel*(dz+side*600)
        }else if(s.drill&&s.selected===8){
          // The telescoping sections overlap for most of their length.
          // Split laterally, then lift the cap and separate the bucket stack.
          const [dx,dy,dz]=[[-760,650,0],[760,1140,0],[0,650,Math.sign(z)*1650],
            [-760,1210,0],[0,390,0],[0,250,0],[0,-370,0],[0,65,0],
            [0,-900,0],[x*.72,-370,z*.72],[x*.7,-1370,z*.7]][order]
          temp.position.x+=travel*dx;temp.position.y+=travel*dy;temp.position.z+=travel*dz
        }else if(s.drill&&s.selected===7){
          // Concentric drive. Separate the two races along the output axis.
          const dy=[0,1360,-1360,235,1930,2250,2660,230,920,-430,1300][order]
          const sy=order>=4&&order<=6?Math.sign(y):1
          temp.position.y+=sy*dy*travel
          if(order===0)temp.position.x-=1540*travel
          if(order>=7){
            temp.position.x+=travel*1890
            temp.position.z+=Math.sign(z)*travel*750
          }
        }else if(s.drill&&s.selected===6){
          const sz=z<0?-1:1
          const offsets=[[0,0,sz*1150],[0,-826,0],[-440,-160,sz*1760],[0,y<0?-300:550,0],
            [-220,0,0],[-220,0,sz*240],[220,0,0],[220,0,sz*240],[x<0?-220:220,0,sz*620],
            [x<0?-220:220,0,-100],[x<0?-220:220,0,sz*1810],[x<0?-220:220,0,sz*2190]]
          const [dx,dy,dz]=offsets[order]
          temp.position.x+=travel*dx;temp.position.y+=travel*dy;temp.position.z+=travel*dz
        }else if(s.drill&&s.selected>=3&&s.selected<=5){
          const sx=x<0?-1:1,sz=z<0?-1:1,sy=y<0?-1:1
          const offsets=[[0,0,sz*1370],[sx*980,0,0],[-450,0,0],[0,sy*595,0],
            [0,0,sz*2270],[0,0,sz*2270],[-775,0,-2040],[0,sy*1030,0],
            [1490,0,sz*160],[1830,0,sz*160],[2200,0,sz*160],[-1630,0,sz*255],[-1990,0,0]]
          const [dx,dy,dz]=offsets[order]
          temp.position.x+=travel*dx;temp.position.y+=travel*dy;temp.position.z+=travel*dz
        }else{
          const offset=span*(.55+.28*(order%4))*sign*travel
          temp.position[axis]+=offset
          temp.position.x+=travel*x*.19
          temp.position.z+=travel*z*.31
        }
        temp.rotation.set(0,0,a)
        if(row.shape==='hex'&&!row.dims[2]&&vector<0){
          if(axis==='y')temp.rotateX(Math.PI)
          else temp.rotateY(Math.PI)
        }
        if(s.drill&&travel){
          o.geometry.boundingBox.getCenter(mid).applyQuaternion(temp.quaternion)
          fanPart(temp.position,rest,mid,o.userData.targets[i],easeAt(amount,release+.055,.96+(order%3)*.02))
        }
        temp.scale.setScalar(1)
        const ratio=s.designBook?.scales[row.id]
        if(ratio)temp.scale[row.axis]=ratio
        temp.updateMatrix()
        if(selected&&s.drill&&s.scope!==2&&amount>0){
          o.geometry.boundingBox.getCenter(endpoint).applyMatrix4(temp.matrix)
          installed.copy(endpoint).sub(temp.position).add(point(x,y,z))
          seat=installed
          if(lastSource!==o.geometry){
            outline.geometry.dispose()
            outline.geometry=new T.EdgesGeometry(o.geometry,31)
            lastSource=o.geometry
          }
          outline.position.set(x,y,z);outline.quaternion.copy(temp.quaternion)
          outline.visible=installed.distanceTo(endpoint)>1
        }
        o.setMatrixAt(j,temp.matrix)
        o.setColorAt(j,selected&&s.scope!==2?selectedLight:neutral)
        o.userData.ids.push(i)
      }
      o.material.emissive.set(s.lit?0x282828:0x000000)
      o.material.emissiveIntensity=s.scope===2?0:.18
      syncComparison(o,s.designBook,palette,shapeOf,row.axis)
      o.instanceMatrix.needsUpdate=true;o.instanceColor.needsUpdate=true
      o.computeBoundingBox();o.computeBoundingSphere()
      bounds.union(o.boundingBox)
    }
    bounds.getCenter(centre)
    const ext=bounds.getSize(point())
    size=ext.length()
    if(s.pack){if(!amount)rest.copy(centre)}else dock(point(),10,1)
    return size
  }
  // During a dive both models use a single camera and the same world anchor.
  function dock(anchor,span,alpha,fixedScale=0){
    // The whole-rig animation keeps the assembled datum and scale even
    // when the exploded bounds grow. A nut cannot move the other parts.
    const scale=fixedScale||span/size
    root.scale.setScalar(scale)
    root.position.copy(anchor).addScaledVector(fixedScale?rest:centre,-scale)
    for(const o of root.children){
      const blend=alpha<1||o.userData.alpha<1
      if(blend!==o.material.transparent){
        // OPAQUE is compiled into the shader. Rebind it when a formerly
        // solid module becomes context on a second pick.
        o.material.transparent=blend
        o.material.needsUpdate=true
      }
      o.material.opacity=alpha*o.userData.alpha
      o.material.depthWrite=o.userData.alpha===1&&alpha>.54
    }
    if(seat){
      outline.scale.copy(root.scale)
      const o=root.children.find(o=>o.geometry===lastSource)
      o.geometry.boundingBox.getCenter(outline.position).applyQuaternion(outline.quaternion)
      outline.position.subVectors(seat,outline.position).multiplyScalar(scale).add(root.position)
      outline.material.opacity=alpha*.41
    }
    root.updateMatrixWorld(true)
  }
  function anchor(i,occurrence,out){
    const o=root.children[i]
    if(!o?.visible)return null
    const j=o.userData.ids.indexOf(occurrence)
    if(j<0)return null
    o.getMatrixAt(j,temp.matrix)
    return o.geometry.boundingBox.getCenter(out).applyMatrix4(temp.matrix).applyMatrix4(root.matrixWorld)
  }
  function pick(ray,withDistance=false){
    const hit=ray.intersectObjects(root.children.filter(o=>o.visible),false)[0]
    if(!hit)return
    const {row,ids}=hit.object.userData,i=ids[hit.instanceId]
    const part={drawing:row.id,occurrence:i,id:instanceId(row,i)}
    return withDistance?{...part,index:row.index,distance:hit.distance}:part
  }
  return {root,sync,pick,dock,anchor,get seat(){return seat},endpoint}
}
