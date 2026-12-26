import {weldPool} from './weldPool'
import * as T from 'three'
import {mesh,box,shaft,vec,group,side,ease,batch} from '../workshop'
import {robot} from '../arm'
import {rolledSteel,shopfloor} from './weldLine'
import {frameDetails,bearingSeat,fillet,clamp,gusset} from './fabrication'
import {welderSteps} from './welder'
import {datumBench} from './weldBench'
import {frameWeld} from './simulation'

// Fabrication, before the separate sheave fitting operation. The two cheeks
// share the rig crown's unequal axle heights and 636 mm transverse spacing.
export function frameCell(root,m){
  const build=frameCellSteps(root,m)
  let result
  do{result=build.next()}while(!result.done)
  return result.value
}
export function* frameCellSteps(root,m){
  root.name='Sheave frame cell'
  datumBench(root,m)
  yield
  const worker=yield* welderSteps(root,m)
  shopfloor(root,m)
  yield
  const steel=rolledSteel(m,true),jig=group(root)
  const shoe=1.165,span=1.46
  for(const x of [-.74,.74]){
    box(jig,m.graphite,x,.871,0,.39,.208,1.4,.01)
    for(const z of [-.64,.64])shaft(jig,m.lathe,x,.991,z,.046,.032,'y',true)
  }
  box(jig,m.iron,0,1.024,0,2.38,.098,.978,.01)
  box(jig,steel,0,shoe-.046,0,1.84,.092,.89,.004)
  for(const sign of side){
    for(const front of side){
      const x=sign*.82,z=front*.299
      shaft(jig,m.carbon,x,shoe,z,.044,.006)
      shaft(jig,m.lathe,x,shoe+.016,z,.033,.032,'y',true)
      box(jig,m.graphite,sign*1.029,1.122,z,.19,.11,.17,.005)
      box(jig,m.amber,sign*.967,1.203,z,.245,.046,.13,.006)
      shaft(jig,m.iron,sign*1.039,1.22,z,.028,.134)
      shaft(jig,m.lathe,sign*1.039,1.276,z,.039,.044,'y',true)
    }
  }
  const cheeks=sheaveCheeks(root,m,rolledSteel(m,true,true))
  yield
  // Keep the two cheek plates supported while the fitter guides the front
  // one. Independent lifting yokes clear the machined shoulders on release.
  const yokes=cheeks.map(()=>{
    const yoke=group(root)
    yoke.name='Lifting yoke'
    box(yoke,m.caution,0,1.27,0,1.19,.078,.094,.007)
    for(const s of side){
      const x=s*.398,h=.86-.354*x
      for(const d of side){
        box(yoke,m.graphite,x,h+.03,d*.048,.073,.164,.022,.005)
        shaft(yoke,m.alloy,x,h-.018,d*.061,.023,.012,'z',true)
      }
      box(yoke,m.amber,x,h+.094,0,.114,.062,.116,.006)
      shaft(yoke,m.iron,x,(h+1.35)/2,0,.012,1.14-h)
      shaft(yoke,m.cable,x,2.48,0,.011,2.37)
      shaft(yoke,m.alloy,x,1.319,0,.027,.035)
    }
    return batch(yoke)
  })
  const brace=group(root)
  for(const [x,h] of [[-.647,.45],[.475,.22]]){
    box(brace,steel,x,shoe+h/2,0,.054,h,.572,.004)
    box(brace,m.alloy,x+.033,shoe+.008,0,.013,.019,.575)
  }
  for(const s of side){
    for(const x of [-.43,.305])gusset(brace,m,steel,x,shoe,-s*.284,.14,.137,s)
    box(jig,m.graphite,s*1.02,shoe-.046,.016,.199,.092,.156,.003)
    clamp(jig,m,s*.899,shoe,.016,s*Math.PI/2)
    for(let i=-7;i<=7;i++){
      const x=i*.112
      shaft(jig,m.carbon,x,1.075,s*.468,.014,.004)
      shaft(jig,m.iron,x,1.078,s*.468,.009,.005,'y',true)
    }
  }
  yield
  const base=group(root,0,.196,0)
  const arm=robot(base,{...m,gun:true,weldBay:true},0,-2.2,false,false,m.weldEnamel||m.amber)
  // Batch only the static workstation, never the arm joints.
  box(jig,m.graphite,0,.098,-2.2,1.18,.196,1.06,.021)
  batch(jig)
  yield
  const seam=side.map(()=>fillet(root,m,span))
  const fx=weldPool(root,m)
  const tip=group(root)
  tip.name='Frame tool tip'
  return {manualAim:worker.aim,look:[0,1.58,-.32],eye:[-.92,.61,1],span:3.68,tip,update(u,t){
    const k=frameWeld.times.findLastIndex(v=>u>=v),a=frameWeld.times[k],b=frameWeld.times[k+1]??1
    const f=(u-a)/(b-a),pass=ease(f,.1,.91)
    const auto=k===1,grind=k===3
    cheeks.forEach((o,i)=>{
      const seated=k?1:ease(f,i*.34,i*.34+.43)
      o.position.set(0,shoe+.004+.48*(1-seated),side[i]*(.318+.17*(1-seated)))
      const away=ease(f,i*.34+.45,i*.34+.65)
      yokes[i].visible=k===0&&away<1
      yokes[i].position.copy(o.position)
      yokes[i].position.y+=1.6*away
    })
    // The cross members are located against stops before the cheeks land.
    brace.position.y=0
    const x=(pass-.5)*span*(grind?-1:1)
    tip.position.set(x,shoe+.008,auto?-.353:.353)
    const lift=.43*(1-ease(f,0,.1)+ease(f,.91,1))
    const rest=vec(-.74,1.84,-1.07)
    const target=auto?tip.position.clone().add(vec(0,lift,-lift*.5)):rest.clone()
    if(auto)target.lerp(rest,1-ease(f,0,.09)+ease(f,.91,1))
    arm(target.sub(vec(0,.196,0)))
    worker.actor.visible=!auto
    if(k===0){
      const front=cheeks[1].position
      worker.pose(vec(-.23+.17*pass,front.y+.099,front.z+.036),'guide',t,0,1.3)
    }else if(!auto)worker.pose(tip.position,grind?'grind':'weld',t,lift/.43)
    seam.forEach((draw,i)=>{
      const amount=k>i+1?1:k===i+1?pass:0
      draw(shoe+.008,.353*side[i],amount,k===i+1&&f>.1&&f<.91,i===1&&grind?pass:0)
    })
    fx(tip.position,t,k>0&&f>.1&&f<.91,grind)
  }}
}

export function sheaveCheeks(root,m,steel){
  // Through bores and the triangular relief are voids in the plate.
  const vertices=[[-.73,0],[-.75,.82],[-.665,1.014],[-.48,1.03],[.65,.63],[.764,.49],[.73,0]]
  const outline=new T.Shape(vertices.map(([x,y])=>new T.Vector2(x,y)))
  outline.closePath()
  const window=new T.Path()
  window.moveTo(-.488,.16)
  window.quadraticCurveTo(-.54,.16,-.527,.212)
  window.lineTo(-.424,.597);window.quadraticCurveTo(-.41,.65,-.358,.629)
  window.lineTo(.329,.362);window.quadraticCurveTo(.38,.342,.355,.29)
  window.lineTo(.315,.207);window.quadraticCurveTo(.293,.16,.24,.16)
  window.closePath();outline.holes.push(window)
  const centers=[[-.57,.856],[.57,.438]]
  for(const [x,y] of centers){
    const bore=new T.Path()
    bore.absarc(x,y,.088,0,Math.PI*2,false);outline.holes.push(bore)
  }
  const plate=new T.ExtrudeGeometry(outline,{depth:.056,bevelSegments:2,bevelThickness:.004,bevelSize:.004,curveSegments:32})
  plate.translate(0,0,-.028)
  const cheeks=side.map(sign=>{
    const cheek=group(root)
    cheek.name=sign<0?'Rear cheek':'Front cheek'
    mesh(cheek,plate,steel)
    frameDetails(cheek,m,steel,sign,vertices)
    for(const [x,y] of centers)bearingSeat(cheek,m,x,y,.032*sign,sign)
    return cheek
  })
  return cheeks
}
