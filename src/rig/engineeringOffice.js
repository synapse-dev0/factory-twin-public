import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {box,shaft,P,lamp,group,batch,mesh,side} from '../workshop'
import {dispatchRoster,dispatchDesk} from './officeActivity'
import {staffGroup} from './officePeople'
import {contactShadow} from './engineeringFinish'
import {briefingTable} from './briefingTable'
import {dispatchFinishes,dispatchLight,lightDispatchRoom} from './dispatchInterior'
import {dispatchEquipment} from './dispatchEquipment'
import {officeDisplays} from './officeDisplays'

// Local metres on the second floor of the front building. The model is
// never swapped for a room image; the same fit-out is visible from the yard.
// Share the real wall extents with hit testing, labels and camera framing.
export const terminals=[[.52,6.68,'kits'],[9,8.05,'schedule'],[17.48,6.68,'shift']]
export function engineeringOffice(fit,plant){
  // Keep the office shader off the campus and workshop material library.
  const m={alloy:plant.alloy.clone(),iron:plant.iron.clone(),amber:plant.amber.clone()}
  const lighting=dispatchLight()
  const deck=group(fit,0,4.33,0),fine=group(deck)
  deck.name='Plant coordination office'
  fine.name='Office furniture details'
  const {maps,sync}=officeDisplays()
  const white=P(0xe1dfd5,.08,.56),frame=P(0x253238,.52,.39)
  const {carpet,oak:wood,ash:cream}=dispatchFinishes()
  const edge=P(0x634b3b,.08,.5)
  const teal=P(0x236361,.07,.76),fabric=P(0x34444d,.025,.93),meshBack=P(0x172328,.05,.72)
  const rail=P(0x86939a,.74,.31),reveal=P(0x14212a,.31,.5)
  const wall=P(0xaab2b5,.1,.69),paper=P(0xf3f1e7,.01,.8)
  const dark=P(0x101a20,.12,.87)
  const panel=P(0x52616d,.18,.56),ice=lamp(0xaeeae7,1.4),warm=lamp(0xfff3dc,1.38)
  const glass=P(0x92bcc1,.18,.16,{transparent:true,opacity:.22,depthWrite:false,side:T.DoubleSide})
  const rect=(...args)=>box(deck,...args)
  const detail=(...args)=>box(fine,...args)
  const shade=lighting.contact
  const planes=new T.PlaneGeometry(1,1)
  const kit=dispatchEquipment(fine,{frame,dark,rail,teal,fabric,white,amber:m.amber,ice})
  function monitor(p,screen,x,y,z,w,h,angle=0){
    const bezel=box(p,dark,x,y,z,w+.045,h+.046,.062)
    bezel.rotation.y=angle
    const face=mesh(p,planes,maps[screen],x+Math.sin(angle)*.033,y,z+Math.cos(angle)*.033)
    face.scale.set(w,h,1);face.rotation.y=angle
    face.name=screen;face.castShadow=false
  }
  // A single continuous surface, including the strip behind the section
  // sill. Tile joints live in the weave, not separate coplanar boxes.
  rect(frame,9,.002,.5,24.8,.01,11.8)
  const rug=rect(carpet,9,.016,.5,24.8,.024,11.8)
  rug.name='Dispatch carpet'
  rug.castShadow=false
  rect(frame,9,-.076,6.45,25,.28,.17)
  rect(rail,9,.034,6.47,25,.055,.135)
  rect(reveal,9,.026,6.31,24.8,.008,.076)
  rect(wall,9,1.81,-5.42,24.9,3.62,.15)
  rect(frame,9,.116,-5.32,24.9,.21,.055)
  rect(frame,9,3.66,-5.19,25,.18,.62)
  rect(warm,9,3.57,-4.87,24.8,.042,.085)
  rect(reveal,9,3.47,-5.04,24.8,.13,.19)
  rect(rail,9,3.73,-4.868,25,.031,.028)
  // Each wing has its own live board. The schedule is readable across the
  // meeting table. Leave a clear sightline through both ends of the aisle.
  const seats=[],briefing=[]
  for(const [x,w,kind] of terminals){
    const central=kind==='schedule',h=central?2.4:2.16
    const trim=central?ice:lamp(0x99bed1,1.06)
    // Recessed return-air slots above the screen, below the cut line.
    rect(frame,x,1.92,-5.24,w+.19,3.57,.19)
    rect(panel,x,4.06,-5.451,w+.15,.723,.111)
    rect(reveal,x,3.983,-5.388,w-.26,.26,.033)
    for(let i=0;i<5;i++)detail(frame,x,3.888+i*.047,-5.365,w-.26,.019,.041)
    for(let i=-2;i<=2;i++)detail(rail,x+i*(w-.26)/5,3.987,-5.337,.015,.254,.022)
    rect(dark,x,2.048,-5.058,w+.12,h+.12,.204)
    monitor(deck,kind,x,2.048,-4.908,w,h)
    rect(trim,x,.818,-4.86,w,.021,.041)
    for(const k of side){
      rect(rail,x,2.048+k*(h/2+.043),-4.89,w+.103,.015,.045)
      rect(rail,x+k*(w/2+.044),2.048,-4.89,.014,h+.083,.045)
    }
    rect(reveal,x,.382,-4.96,w,.721,.734)
    rect(rail,x,.754,-4.577,w,.015,.022)
    rect(reveal,x,.079,-4.619,w,.096,.043)
    for(let slot=-2;slot<=2;slot++)detail(frame,x,.086+slot*.013,-4.591,w-.036,.005,.014)
    rect(wood,x,.778,-4.96,w+.03,.049,.746)
    const n=central?9:7
    for(let j=0;j<n;j++){
      const dx=x+w*((j+.5)/n-.5)
      rect(central?wood:panel,dx,.428,-4.578,w/n-.015,.611,.029)
      detail(m.alloy,dx,.645,-4.556,.134,.016,.02)
    }
    for(const k of side)for(let j=0;j<(central?3:4);j++)
      rect(wood,x+k*(w*.5+.164+.093*j),1.82,-5.155,.052,3.52,.156)
  }
  for(const x of [4.43,13.57]){
    for(const [z,len] of [[-3.31,3.54],[3.35,3.34]]){
      shade(x,z,.12,len,.52,121)
      rect(panel,x,.469,z,.094,.86,len)
      rect(reveal,x,.079,z,.118,.095,len)
      rect(rail,x,1.453,z,.043,.023,len)
      for(const h of [1.106,1.142])detail(rail,x,h,z,.03,.008,len)
      for(const k of side)detail(rail,x,.974,z+len*k*.32,.065,.105,.095)
      rect(wood,x,.914,z,.122,.04,len+.02)
      rect(glass,x,1.192,z,.027,.518,len)
      for(const j of [-1,0,1])rect(frame,x,.744,z+len*j/2,.061,1.415,.046)
    }
    rect(frame,x,.036,.071,.006,.005,2.7)
  }
  // Low office seats on five spokes with mesh backs and arm pads.
  const cushion=new RoundedBoxGeometry(.51,.109,.47,1,.041)
  const backrest=new RoundedBoxGeometry(.488,.506,.084,1,.034)
  const roller=new T.CylinderGeometry(.042,.042,.026,12)
  function chair(x,z,a,cloth){
    const c=Math.cos(a),s=Math.sin(a)
    const at=(dx,dz)=>[x+c*dx+s*dz,z+c*dz-s*dx]
    const part=(mat,dx,y,dz,w,h,d)=>{
      const [px,pz]=at(dx,dz)
      const v=detail(mat,px,y,pz,w,h,d);v.rotation.y=a;return v
    }
    shade(x,z,.17,.17,.54,121)
    const [bx,bz]=at(0,.242)
    mesh(fine,cushion,cloth,x,.497,z).rotation.y=a
    const r=mesh(fine,backrest,meshBack,bx,.788,bz);r.rotation.set(.105,a,0,'YXZ')
    for(let i=0;i<5;i++){
      const turn=a+2*Math.PI*i/5,dx=Math.sin(turn),dz=Math.cos(turn)
      detail(frame,x+.127*dx,.134,z+.127*dz,.036,.036,.28).rotation.y=turn
      detail(frame,x+.264*dx,.115,z+.264*dz,.045,.062,.047).rotation.y=turn
      for(const k of side)mesh(fine,roller,dark,x+.264*dx+k*.019*dz,.071,z+.264*dz-k*.019*dx).rotation.set(0,turn,Math.PI/2,'YXZ')
    }
    shaft(fine,m.alloy,x,.272,z,.041,.321)
    shaft(fine,dark,x,.197,z,.057,.167)
    part(frame,0,.563,.24,.116,.26,.044)
    for(const k of side){
      part(frame,k*.269,.54,.031,.032,.29,.075)
      part(meshBack,k*.269,.683,.02,.076,.04,.27)
    }
    for(let j=0;j<7;j++)part(fabric,0,.629+.05*j,.277+.006*j,.423,.016,.013)
    part(frame,0,.7,.293,.08,.28,.022)
    part(rail,0,.759,.31,.058,.029,.012)
    for(const k of side)part(frame,k*.219,.79,.277,.022,.448,.032).rotation.x=.102
    part(frame,0,1.03,.265,.426,.031,.036)
  }
  // Central planning conference table. Each station has a cable recess.
  const table=new RoundedBoxGeometry(5.9,.097,1.83,2,.047)
  mesh(deck,table,wood,9,.784,1.17)
  shade(9,1.17,5.53,1.42,.83,110)
  mesh(deck,new RoundedBoxGeometry(5.81,.036,1.75,2,.017),edge,9,.722,1.17)
  rect(reveal,9,.608,1.17,5.29,.19,.356)
  for(const k of side)rect(rail,9,.734,1.17+k*.894,5.76,.01,.012)
  for(const x of [6.72,9,11.28]){
    shade(x,1.17,.17,1.41,.3,145)
    rect(frame,x,.405,1.17,.153,.75,1.39)
    detail(rail,x,.061,1.17,.221,.064,1.45)
    rect(edge,x,.404,1.17,.177,.66,1.28)
    detail(frame,x,.837,1.17,.457,.015,.123)
  }
  for(let i=0;i<4;i++)for(const dir of side){
    const x=6.66+i*1.56
    const yaw=dir>0?0:Math.PI,z=1.17+dir*1.237
    chair(x,z,yaw,teal)
    briefing.push({x,z,yaw})
    if(i===1||i===2)continue
    if(i===3){
      kit.notes(x,1.17+dir*.53,dir)
    }else{
      kit.laptop(x,1.17+dir*.52,dir)
      detail(frame,x,1.008,1.17+dir*.356,.414,.291,.017).rotation.x=-dir*.19
      const face=mesh(fine,planes,maps.routing,x,1.012,1.17+dir*.369)
      face.scale.set(.376,.244,1)
      face.rotation.set(-dir*.19,dir>0?0:Math.PI,0)
      face.castShadow=false
    }
    kit.mug(x+(i?.31:-.31),.8325,1.17+dir*.417,i?1:-1)
  }
  // Shift handover binders, speakerphones and push-to-talk sets.
  for(const x of [6.72,11.28]){
    kit.shade(x,.8325,1.17,.361,.303)
    shaft(fine,frame,x,.863,1.17,.116,.05)
    shaft(fine,rail,x,.888,1.17,.105,.006)
    shaft(fine,meshBack,x,.896,1.17,.097,.015)
    for(let j=-4;j<=4;j++)detail(fabric,x,.904,1.17+j*.016,.152-.004*j*j,.002,.006)
    shaft(fine,ice,x,.906,1.17,.024,.003)
  }
  for(const x of [6.35,11.63])kit.radio(x,.833,1.17)
  for(const k of side)kit.shade(9+k*2.018,.8325,1.17,.192,1.51)
  // Two console rows on each side of the shift briefing. Seat origins and
  // keyboard offsets also anchor the operators' inverse-kinematic hand poses.
  function bench(x,z,dispatch){
    shade(x,z,5.88,.94,.82,92)
    rect(rail,x,.741,z+.54,6.1,.017,.016)
    rect(reveal,x,.689,z-.079,6.027,.085,.201)
    rect(cream,x,.788,z,6.12,.059,1.09)
    rect(edge,x,.744,z,6.12,.031,1.086)
    rect(frame,x,.65,z-.29,5.98,.14,.16)
    for(const dx of [-2.934,0,2.934])for(const dz of [-.395,.395]){
      rect(white,x+dx,.409,z+dz,.067,.717,.065)
      detail(frame,x+dx,.059,z+dz,.084,.06,.084)
    }
    rect(dispatch?fabric:panel,x,1.019,z-.489,6.1,.564,.043)
    for(let j=0;j<3;j++){
      const cx=x+(j-1)*1.984
      shade(cx+.658,z,.41,.67,.32,112)
      rect(white,cx+.658,.366,z,.417,.632,.679)
      detail(reveal,cx+.658,.058,z,.378,.054,.62)
      for(const y of [.254,.46,.597]){
        detail(wall,cx+.658,y,z+.346,.396,y<.4?.258:.13,.028)
        detail(frame,cx+.658,y+.03,z+.371,.115,.017,.015)
      }
      chair(cx,z+dispatchDesk.seatZ,0,fabric)
      seats.push({x:cx,z:z+dispatchDesk.seatZ,yaw:0,side:j%2?1:-1})
      if(dispatch&&j!==1)kit.radio(cx-.783,.818,z+.13)
      for(const dir of side){
        const mx=cx+dir*.402
        kit.shade(mx,.8175,z-.137,.39,.275)
        detail(frame,mx,.834,z-.137,.287,.032,.197)
        detail(dark,mx,1.18,z-.201,.125,.12,.068)
        detail(rail,mx,.868,z-.211,.061,.044,.064)
        detail(frame,mx,1.057,z-.236,.047,.426,.047)
        monitor(fine,dir<0?(dispatch?'orders':'materials'):'routing',mx,1.213,z-.132,.74,.424,-dir*.142)
      }
      detail(dark,cx,.837,z+dispatchDesk.keysZ,.471,.032,.156)
      kit.keys(cx,dispatchDesk.keyTop,z+dispatchDesk.keysZ)
      detail(frame,cx+dispatchDesk.padX,dispatchDesk.padTop-.0035,z+dispatchDesk.padZ,.194,.007,.194)
      if(!dispatch&&j!==1){
        detail(teal,cx-.691,.838,z+.219,.314,.032,.384)
        kit.sheet(cx-.691,.858,z+.219,.046)
      }else{
        kit.mug(cx+.773,.8175,z+.262,1)
      }
    }
  }
  for(const z of [-2.21,2.16]){
    bench(.49,z,false)
    bench(17.53,z,true)
  }
  // Low front handover stations keep the cutaway clear. Each foreman has
  // a radio charging position and a slot for the signed shift sheet.
  for(const [x,dispatch] of [[.53,false],[17.47,true]]){
    const c=dispatch?fabric:panel
    kit.helmet(x+(dispatch?-.47:.134),5,dispatch?m.amber:white)
    shade(x,5.017,4.72,.76,.56,166)
    rect(frame,x,.41,5.017,4.72,.752,.76)
    rect(wood,x,.817,5.017,4.78,.059,.812)
    for(let i=-2;i<=2;i++){
      const px=x+.94*i
      detail(c,px,.407,5.41,.924,.683,.029)
      detail(m.alloy,px,.635,5.436,.151,.018,.032)
    }
    if(dispatch){
      for(let i=0;i<5;i++)kit.radio(x-2.04+i*.275,.847,5)
      detail(white,x+.038,1.04,5,.735,.382,.468)
      detail(frame,x+.038,1.108,5.245,.564,.046,.024)
      detail(paper,x+.038,1.083,5.335,.403,.012,.203)
    }else{
      for(let i=0;i<3;i++){
        const a=x-1.72+i*.693
        detail(c,a,.98,5,.589,.26,.493)
        detail(frame,a,1.115,5,.513,.012,.419)
        detail(paper,a,.985,5.254,.241,.116,.01)
        detail(m.amber,a-.11,.984,5.264,.028,.096,.01)
        for(let k=0;k<4;k++)detail(edge,a+.014,.958+.02*k,5.264,.117,.006,.01)
      }
    }
    for(let i=0;i<3;i++){
      const a=x+1.014+i*.398
      detail(i===0?m.amber:teal,a,.871,5.055,.326,.038,.45)
      kit.sheet(a,.894,5.065)
    }
  }
  // Mullions, kick plates and windows remain visible on the cut side.
  for(const x of [-3.26,21.31]){
    rect(white,x,.413,0,.15,.733,11)
    for(let j=0;j<=8;j++)rect(frame,x,1.956,-5.32+j*1.37,.127,3.66,.09)
    for(const y of [.811,3.63])rect(m.alloy,x,y,0,.152,.083,11.03)
    rect(glass,x,2.15,.09,.042,2.77,10.95)
  }
  for(const x of [-3.21,4.43,13.57,21.29]){
    rect(frame,x,1.895,5.8,.207,3.721,.202)
    if(x<0||x>18)rect(m.alloy,x,3.613,.15,.182,.17,11.43)
  }
  // Ceiling fittings leave with the cutaway roof. Fixed console lights
  // stay below the wall displays, clear of the dispatchers' sightlines.
  for(const x of [.49,17.53])for(const z of [-2.21,2.16]){
    rect(frame,x,1.318,z-.49,6.12,.05,.108)
    rect(warm,x,1.286,z-.45,6.03,.013,.026)
  }
  const roster=dispatchRoster(seats,briefing)
  // The operator supplies the moving mouse. Only empty or keyboard-only
  // seats need a parked one, and these can be batched with the furniture.
  for(const seat of seats){
    if(roster.some(a=>a.mouse&&a.x===seat.x&&a.z===seat.z))continue
    detail(wall,seat.x+dispatchDesk.padX,dispatchDesk.padTop+.02,
      seat.z-dispatchDesk.seatZ+dispatchDesk.padZ,.053,.04,.103)
  }
  kit.finish()
  batch(deck);batch(fine)
  deck.traverse(o=>{o.updateMatrix();o.matrixAutoUpdate=false})
  const updateTable=briefingTable(fine,frame)
  const crew=group(fine,0,dispatchDesk.floor,0)
  const contact=contactShadow(true,.08)
  contact.opacity=.68
  const build=staffGroup(crew,roster,p=>mesh(p,planes,contact),'Plant office staff',true)
  let people=build.next()
  while(!people.done)people=build.next()
  // Moving staff have animated contact shadows. Keep them out of the
  // cached light map so their silhouettes never freeze or jump across desks.
  crew.traverse(o=>{o.castShadow=false})
  lightDispatchRoom(deck,lighting.map,carpet)
  const animate=people.value
  return (s,d,open,t=0)=>{
    fine.visible=open&&d<135
    if(!open)return
    sync(s)
    if(fine.visible){
      updateTable(s,t,d)
      animate(t,d<48,s.office&&s.officeDesk===3&&s.meeting?.phase>=1)
    }
  }
}
