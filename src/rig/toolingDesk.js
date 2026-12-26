import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {toolingDisplay} from './engineeringPlan'

// A standing CAD review station. Desk dimensions are metres, including the
// A3 process card, full-size keyboard and 3D navigation controller.
export function toolingDesk(parent,y,{group,box,pod,cyl,obj,texture,contact}){
  const desk=group(parent,0,y,-.094)
  desk.name='Tooling review station'
  const metal=new T.MeshStandardMaterial({color:0xb9c3ca,metalness:.78,roughness:.31})
  const dark=0x13202a,trim=0x384754,cap=0x26333e
  const plane=(p,map,x,h,z,w,d)=>{
    const o=obj(p,new T.PlaneGeometry(w,d),new T.MeshStandardMaterial({map,roughness:.76}),x,h,z)
    o.rotation.x=-Math.PI/2
    return o
  }
  // A plotted process sheet on a thin binder with two leaves and spring clip.
  const folder=group(desk,-.569,0,.177)
  folder.rotation.y=.172
  contact(folder,0,0,.623,.462,false,.0008)
  pod(folder,dark,0,.004,0,.456,.007,.342)
  for(let i=0;i<3;i++)box(folder,i===2?0xeaece7:0xbac6c5,i*.001,.008+i*.001,.006-i*.001,.42,.001,.297)
  const sheet=texture(1050,742,()=>{})
  plane(folder,sheet,.002,.011,.004,.42,.297).name='Process sheet A3'
  pod(folder,metal,0,.013,-.148,.111,.005,.025)
  pod(folder,trim,0,.017,-.154,.087,.007,.016)
  for(const s of [-1,1])cyl(folder,dark,s*.048,.016,-.148,.003,.002)
  const pencil=group(folder,.189,.016,.025)
  pencil.rotation.y=-.196
  contact(pencil,0,0,.023,.21,false,-.004)
  for(const [z,r,h,m] of [[-.012,.0055,.102,0xb14f1b],[.053,.0056,.028,metal],[.069,.003,.005,dark],[-.067,.0057,.009,metal],[-.074,.003,.008,dark]]){
    cyl(pencil,m,0,0,z,r,h).rotation.x=Math.PI/2
  }
  obj(pencil,new T.ConeGeometry(.004,.012,16),metal,0,0,.077).rotation.x=Math.PI/2
  box(pencil,metal,0,.006,-.045,.003,.002,.041)
  for(let i=0;i<6;i++)cyl(pencil,trim,0,0,.043+.004*i,.0059,.001).rotation.x=Math.PI/2

  // Separate rubber, brushed aluminium and moulded parts; keep the caps
  // instanced via the office's shared geometry batch.
  const pad=group(desk,.251,0,.191)
  contact(pad,0,0,1.13,.55,false,.0007)
  pod(pad,0x202f38,0,.002,0,.889,.004,.379)
  pod(pad,0x405058,0,.004,0,.882,.002,.372)
  pod(pad,0x273841,0,.005,0,.876,.002,.366)
  const keys=group(pad,-.038,.006,.012)
  keys.name='CAD keyboard'
  contact(keys,0,0,.571,.212,false,.0006)
  pod(keys,metal,0,.007,0,.451,.013,.154)
  pod(keys,dark,0,.013,0,.448,.009,.151)
  const layout=[[1,1,1,1,1,1,1,1,1,1,1,1,1],[...Array(13).fill(1),2],
    [1.5,...Array(12).fill(1),1.5],[1.75,...Array(11).fill(1),2.25],
    [2.25,...Array(10).fill(1),2.75],[1.25,1.25,1.25,6.25,1.25,1.25,1.25,1.25]]
  const key=(x,z,w=1,color=cap)=>{
    pod(keys,color,x,.021,z,.019*w-.002,.01,.017)
    if(w<3)box(keys,0x99acb5,x-.003,.0262,z-.002,.0035,.0004,.0015)
  }
  layout.forEach((row,i)=>{
    let x=-.217
    const z=i?.054-(5-i)*.019:-.06
    row.forEach((w,j)=>{
      if(!i&&j%4===1)x+=.009
      key(x+.0095*w,z,w,!i&&!j?0x278475:w>1||i===0?trim:cap);x+=.019*w
    })
    for(let j=0;j<3;j++)if(i!==3&&(i!==4||j===1))key(.091+.019*j,z,1,trim)
    for(let j=0;j<4;j++)if(i&&!(i===5&&j===1))key(.155+.019*j+(i===5&&!j?.0095:0),z,i===5&&!j?2:1,i===5&&j===3?0x25786e:cap)
  })
  for(let i=0;i<3;i++)box(keys,i===0?0x52cbb3:trim,.167+i*.016,.018,-.059,.008,.001,.002)
  const mouse=group(pad,.296,.006,.032)
  mouse.rotation.y=-.12
  contact(mouse,0,0,.114,.17,true,.0006)
  const oval=new T.SphereGeometry(1,32,20)
  obj(mouse,oval,dark,0,.01,0,.035,.009,.061)
  obj(mouse,oval,trim,0,.013,0,.034,.023,.059)
  box(mouse,dark,0,.033,-.023,.002,.004,.032).rotation.x=-.22
  cyl(mouse,dark,0,.035,-.023,.007,.005).rotation.z=Math.PI/2
  cyl(mouse,metal,0,.035,-.023,.0072,.001).rotation.z=Math.PI/2
  const puck=group(pad,-.351,.006,.023)
  puck.name='3D navigation controller'
  contact(puck,0,0,.162,.162,true,.0005)
  for(const [h,r,d,c] of [[.005,.054,.01,dark],[.013,.053,.008,metal],[.019,.05,.006,trim],[.024,.036,.004,0x269994],[.033,.029,.018,dark],[.043,.036,.009,trim],[.051,.037,.011,dark],[.057,.034,.003,trim],[.059,.028,.002,dark]]){
    cyl(puck,c,0,h,0,r,d)
  }
  for(const s of [-1,1])pod(puck,dark,s*.044,.022,0,.009,.004,.03)
  for(let j=0;j<24;j++){
    const a=j*Math.PI/12
    cyl(puck,cap,.0367*Math.cos(a),.05,.0367*Math.sin(a),.001,.009)
  }
  for(const s of [-1,1]){
    cyl(desk,trim,s*.734,.002,-.246,.04,.004)
    cyl(desk,dark,s*.734,.004,-.246,.033,.003)
  }
  return sheet
}

// Fixed conference display. Its weight is carried to the floor by two
// extruded uprights, with a recessed toe and an enclosed rear cable chase.
export function floorDisplay(station,{group,box,pod,cyl,obj,contact,face}){
  const {width:w,height:h,centre:y,base:[bw,bd,bh]}=toolingDisplay
  const mount=group(station)
  mount.name='Floor display frame'
  const dark=new T.MeshStandardMaterial({color:0x17202b,roughness:.41,metalness:.54})
  const trim=new T.MeshStandardMaterial({color:0x657482,roughness:.32,metalness:.79})
  const rail=new T.MeshStandardMaterial({color:0x394654,roughness:.38,metalness:.65})
  const gasket=0x080f18
  const bevel=(m,x,y,z,w,h,d,r)=>obj(mount,new RoundedBoxGeometry(w,h,d,3,r),m,x,y,z)
  contact(mount,0,0,bw*1.35,bd*1.65,false,.003)
  const plinth=bevel(dark,0,.018,0,bw-.09,.036,bd-.07,.012)
  plinth.name='Display floor contact'
  bevel(rail,0,.054,0,bw,.043,bd,.016)
  bevel(trim,0,.076,0,bw-.009,.006,bd-.01,.003)
  bevel(dark,0,.083,0,bw-.018,.008,bd-.019,.004)
  for(const k of [-1,1]){
    const x=k*.776
    contact(mount,x,-.14,.457,.363,false,bh+.001)
    bevel(rail,x,bh+.011,-.14,.303,.022,.206,.008)
    for(const a of [-1,1])for(const b of [-1,1]){
      cyl(mount,dark,x+a*.124,bh+.023,-.14+b*.076,.012,.005)
      cyl(mount,trim,x+a*.124,bh+.026,-.14+b*.076,.007,.002)
    }
    box(mount,rail,x,.962,-.154,.163,1.714,.116)
    box(mount,dark,x,.962,-.092,.134,1.714,.011)
    for(const a of [-1,1]){
      box(mount,trim,x+a*.074,.962,-.092,.008,1.714,.012)
      box(mount,gasket,x+a*.052,.962,-.086,.005,1.714,.002)
    }
    pod(mount,dark,x,.145,-.14,.187,.072,.152)
    for(const a of [-1,1])box(mount,dark,x,y+a*.302,-.079,.208,.091,.015)
  }
  for(const a of [-1,1])box(mount,rail,0,y+a*.302,-.059,2.11,.075,.025)
  // Narrow satin edge, inset black surround and bottom sensor strip.
  bevel(rail,0,y,-.001,w+.046,h+.046,.092,.016)
  bevel(trim,0,y,.046,w+.042,h+.042,.008,.004)
  bevel(gasket,0,y,.053,w+.036,h+.036,.012,.006)
  const bar=y-h/2-.026
  bevel(dark,0,bar,.026,w+.02,.028,.06,.006)
  pod(mount,gasket,0,bar,.057,.185,.021,.006)
  cyl(mount,trim,0,bar,.061,.007,.002).rotation.x=Math.PI/2
  cyl(mount,gasket,0,bar,.063,.005,.002).rotation.x=Math.PI/2
  for(const s of [-1,1])for(let j=0;j<22;j++)box(mount,gasket,s*(1.042+.017*j),bar,.057,.009,.008,.002)
  const panel=obj(mount,new T.PlaneGeometry(w,h),face,0,y,.061)
  panel.name='Fixture CAD display'
  return panel
}
