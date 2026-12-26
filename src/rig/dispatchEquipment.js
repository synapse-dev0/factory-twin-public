import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {box,mesh,shaft,side} from '../workshop'
import {contactShadow} from './engineeringFinish'

// Build a single bank of keycaps per layout. All consoles reuse it.
function keyboard(columns){
  const caps=[]
  for(let j=0;j<5;j++){
    for(let i=0;i<columns;i++){
      const space=j===4&&i===4
      const w=space?6:1
      const x=(i+w/2-columns/2)*.021
      caps.push(new T.BoxGeometry(.021*w-.0025,.006,.0185).translate(x,0,(j-2)*.022))
      i+=w-1
    }
  }
  const keys=mergeGeometries(caps)
  for(const cap of caps)cap.dispose()
  return keys
}

// A single filtered print avoids thin overlapping boxes shimmering in
// the oblique camera. The form is a blank template, not a live order.
function handoverForm(){
  const canvas=document.createElement('canvas')
  canvas.width=256;canvas.height=352
  const g=canvas.getContext('2d')
  g.fillStyle='#f2eee4';g.fillRect(0,0,256,352)
  g.fillStyle='#25414a';g.fillRect(18,32,104,7)
  g.fillStyle='#639287';g.fillRect(194,31,44,12)
  g.fillStyle='#415763';g.fillRect(18,49,76,3)
  g.fillRect(18,69,220,17)
  for(let i=0;i<8;i++){
    const y=86+i*25
    g.fillStyle='#8b9b9c';g.fillRect(18,y,220,2)
    g.fillStyle='#44555a';g.fillRect(26,y+10,54-(i%3)*8,4)
    g.fillRect(105,y+10,31+(i%4)*7,4)
    g.fillStyle=i===3?'#c58735':'#53857d';g.fillRect(189,y+8,35,8)
  }
  g.fillStyle='#8b9b9c';g.fillRect(18,285,220,2)
  for(const x of [18,93,177,236])g.fillRect(x,85,2,201)
  for(const x of [18,138])g.fillRect(x,318,99,2)
  const map=new T.CanvasTexture(canvas)
  map.name='Shift sheet print';map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return new T.MeshStandardMaterial({map,roughness:.88})
}

export function dispatchEquipment(fine,mats){
  const {frame,dark,rail,teal,fabric,white,amber,ice}=mats
  const form=handoverForm()
  const detail=(...args)=>box(fine,...args)
  const shadows=[]
  function shade(x,y,z,w,d){
    const matrix=new T.Matrix4().makeRotationX(-Math.PI/2)
    matrix.scale(new T.Vector3(w,d,1)).setPosition(x,y+.0009,z)
    shadows.push(matrix)
  }
  function finish(){
    const mat=contactShadow(false,.46)
    mat.opacity=.62
    const surfaces=new T.InstancedMesh(new T.PlaneGeometry(),mat,shadows.length)
    surfaces.name='Worktop contact shadows'
    shadows.forEach((matrix,i)=>surfaces.setMatrixAt(i,matrix))
    fine.add(surfaces)
  }
  const deskKeys=keyboard(20),portable=keyboard(15)
  function keys(x,y,z){
    shade(x,.8175,z,.59,.232)
    mesh(fine,deskKeys,fabric,x,y-.003,z)
  }
  const handle=new T.TorusGeometry(.034,.006,6,16)
  const rim=new T.TorusGeometry(.044,.003,6,24)
  function mug(x,y,z,dir){
    shade(x,y,z,.169,.165)
    shaft(fine,white,x,y+.056,z,.046,.11)
    mesh(fine,handle,white,x+dir*.046,y+.059,z)
    mesh(fine,rim,white,x,y+.112,z).rotation.x=Math.PI/2
    shaft(fine,dark,x,y+.111,z,.041,.003)
  }
  function sheet(x,y,z,angle=0){
    detail(form,x,y,z,.279,.008,.387).rotation.y=angle
  }
  function notes(x,z,dir){
    shade(x,.8325,z,.382,.487)
    detail(teal,x,.838,z,.298,.009,.406)
    sheet(x,.846,z,dir>0?0:Math.PI)
    detail(rail,x,.853,z-dir*.177,.094,.007,.026)
    shaft(fine,dark,x+.176,.841,z,.006,.146,'z')
    shaft(fine,rail,x+.176,.841,z-.049,.007,.012,'z')
  }
  function laptop(x,z,dir){
    shade(x,.8325,z,.51,.377)
    detail(rail,x,.844,z,.413,.019,.29)
    detail(dark,x,.855,z-dir*.035,.346,.005,.13)
    const caps=mesh(fine,portable,fabric,x,.86,z-dir*.035)
    if(dir<0)caps.rotation.y=Math.PI
    detail(frame,x,.855,z+dir*.079,.113,.002,.069)
    for(const k of side)shaft(fine,frame,x+k*.149,.858,z-dir*.145,.012,.062,'x')
  }
  const dock=new RoundedBoxGeometry(.158,.068,.125,1,.011)
  const handset=new RoundedBoxGeometry(.093,.191,.066,1,.012)
  function radio(x,y,z){
    shade(x,y,z,.246,.193)
    mesh(fine,dock,frame,x,y+.034,z)
    detail(rail,x,y+.063,z,.116,.011,.084)
    mesh(fine,handset,dark,x,y+.152,z)
    detail(ice,x-.047,y+.032,z+.063,.019,.006,.002)
    detail(teal,x,y+.189,z+.034,.069,.039,.002)
    detail(ice,x-.008,y+.192,z+.036,.038,.005,.002)
    shaft(fine,dark,x-.026,y+.321,z,.006,.163)
    shaft(fine,rail,x-.026,y+.255,z,.011,.026)
    shaft(fine,amber,x+.025,y+.256,z,.013,.02)
    for(let i=0;i<4;i++)detail(fabric,x,y+.104+i*.013,z+.034,.062,.005,.003)
  }
  // Hard hats are parked at the handover cabinets, outside the aisles.
  const shell=new T.SphereGeometry(1,24,10,0,2*Math.PI,0,Math.PI/2)
  function helmet(x,z,paint){
    shade(x,.8465,z,.4,.449)
    const dome=mesh(fine,shell,paint,x,.872,z)
    dome.scale.set(.122,.141,.146)
    const brim=shaft(fine,paint,x,.868,z+.02,.135,.012)
    brim.scale.z=.179
    const liner=shaft(fine,dark,x,.855,z,.116,.017)
    liner.scale.z=.14
    for(const s of side){
      const rib=mesh(fine,shell,paint,x+s*.038,.878,z)
      rib.scale.set(.011,.137,.14)
      detail(frame,x+s*.121,.893,z-.018,.009,.022,.048)
    }
  }
  return {keys,mug,sheet,notes,laptop,radio,helmet,shade,finish}
}
