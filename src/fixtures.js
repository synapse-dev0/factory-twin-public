import * as T from 'three'
import {box,group,shaft,side,mesh,tube,batch,decal,bolts} from './workshop'

// A folded steel operator pedestal, controls, display glass and three-tier beacon.
export function consoleStand(parent,m,x,z,angle,code){
  const g=group(parent,x,0,z)
  g.rotation.y=angle
  box(g,m.iron,0,.035,0,.59,.07,.5,.014)
  box(g,m.graphite,0,.55,0,.236,1.05,.204,.021)
  for(const s of side){
    box(g,m.alloy,.121*s,.55,0,.009,.92,.133)
    for(const r of side)shaft(g,m.lathe,.23*r,.083,.19*s,.023,.026,'y',true)
  }
  tube(g,m.cable,[[0,.96,-.12],[.13,.53,-.22],[.18,.11,-.18],[0,.028,-.44],[-.23,.02,-.66],[-.84,.02,-.74]],.022)
  const face=group(g,0,1.316,0)
  face.rotation.x=-.24
  box(face,m.paint,0,0,0,.821,.681,.174,.024)
  box(face,m.carbon,0,.062,.095,.74,.473,.033,.01)
  box(face,m.screen,0,.07,.114,.663,.38,.009)
  for(let k=0;k<6;k++){
    box(face,m.base,0,.211-k*.049,.121,.614,.002,.002)
    const len=.083+.139*(.5+.5*Math.cos(k*2.17))
    box(face,k===3?m.amber:m.green,-.294+len/2,.201-k*.049,.122,len,.013,.002)
    for(let n=0;n<2;n++)box(face,m.led,.13+n*.112,.201-k*.049,.123,.05+.019*Math.sin(n+k),.006,.002)
  }
  for(let k=0;k<5;k++){
    shaft(face,m.carbon,-.32+k*.093,-.247,.098,.032,.033,'z')
    shaft(face,[m.green,m.hot,m.shell,m.iron,m.graphite][k],-.32+k*.093,-.247,.126,.021,.03,'z')
  }
  shaft(face,m.caution,.293,-.244,.098,.076,.018,'z')
  shaft(face,m.carbon,.293,-.244,.13,.032,.062,'z')
  shaft(face,m.hot,.293,-.244,.179,.05,.054,'z')
  const tag=decal(face,code,.149,-.238,.094,.119,.05,'#e9ece9','front','#273441')
  tag.name='Console nameplate'
  shaft(g,m.iron,.32,1.74,-.112,.017,.39)
  for(let k=0;k<3;k++){
    shaft(g,m.carbon,.32,1.85+k*.084,-.112,.043,.092)
    shaft(g,[m.green,m.amber,m.hot][k],.32,1.85+k*.084,-.112,.045,.071)
  }
  batch(face);batch(g)
  return g
}

// Replace a flat grate with individual replaceable steel slats and saw teeth.
export function cuttingBed(bed,m){
  const shape=new T.Shape()
  shape.moveTo(-2.17,0);shape.lineTo(2.17,0)
  for(let j=31;j>=0;j--){
    const x=-2.17+j*4.34/32
    shape.lineTo(x+.1356,.193);shape.lineTo(x+.061,.284);shape.lineTo(x,.193)
  }
  shape.closePath()
  const geo=new T.ExtrudeGeometry(shape,{depth:.009,bevelEnabled:false})
  geo.rotateY(Math.PI/2)
  for(let j=-33;j<=33;j++)mesh(bed,geo,m.iron,j*.126,.846,0)
  for(let s of side){
    for(let k=-4;k<=4;k++){
      const a=k*1.005
      box(bed,m.base,a,.245,2.32*s,.736,.25,.265)
      box(bed,m.iron,a,.061,2.31*s,.84,.112,.328)
      for(let r of side){
        shaft(bed,m.lathe,a+.33*r,.134,2.43*s,.033,.051,'y',true)
        shaft(bed,m.lathe,a+.39*r,1.282,2.275*s,.021,.014,'y',true)
      }
      box(bed,m.rubber,a,.922,2.426*s,.018,.419,.019)
    }
    for(let j=0;j<8;j++)box(bed,m.caution,3.33+j*.117,1.049,s*2.429,.062,.13,.013).rotation.z=-.47
    for(let j=0;j<8;j++)box(bed,m.base,-4.2+j*.11,1.14,s*2.446,.019,.105,.021)
    box(bed,m.carbon,-3.79,1.213,s*2.45,.92,.043,.028)
  }
}

export function torchHardware(arch,head,nozzle,m){
  for(const s of side){
    for(const t of side){
      const x=-.38+.41*t,z=2.562*s
      shaft(arch,m.iron,x,1.355,z,.109,.058,'z')
      shaft(arch,m.lathe,x,1.355,z+s*.04,.054,.051,'z',true)
      for(let k=0;k<2;k++)shaft(arch,m.lathe,-.38+.336*t,1.62+.48*k,z,.023,.026,'z',true)
    }
    for(let j=0;j<3;j++)box(head,m.iron,.241,2.53-j*.088,s*.126,.035,.043,.112)
    tube(head,s===1?m.copper:m.cable,[[.095,2.079,s*.239],[.19,2.571,s*.211],[.059,2.934,s*.155],[-.331,2.905,s*.072],[-.493,2.61,s*.085]],.015)
    shaft(nozzle,m.lathe,.127,1.809,s*.121,.031,.112,'z',true)
    tube(nozzle,m.cable,[[.127,1.809,s*.154],[.197,1.75,s*.236],[.123,2.028,s*.295],[-.014,2.343,s*.237]],.013)
  }
  for(let k=0;k<8;k++)shaft(nozzle,k%2?m.lathe:m.graphite,0,1.602+k*.021,0,.139,.014)
  shaft(nozzle,m.copper,0,1.435,0,.108,.04)
  shaft(nozzle,m.lathe,0,1.805,0,.158,.025)
  bolts(nozzle,m.iron,0,1.784,0,.144,10,.012)
  decal(arch,'Z   /   02',-.38,1.636,2.561,.47,.105,'#d9e4e7','front','#2b3238')
  batch(arch);batch(head);batch(nozzle)
}
