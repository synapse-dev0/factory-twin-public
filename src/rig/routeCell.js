import {box,shaft,group,P,vec,batch,bolts,ease,tube,side} from '../workshop'
import {controlsOperator} from './operators'
import {consoleStand} from '../fixtures'
import {cuttingSpindle,swarf} from './machineTools'
import {arc,robot} from '../arm'
import {rolledSteel} from './weldLine'
import {cell} from './cells'
import {boxSection,fillet,gusset} from './fabrication'
import {welder} from './welder'
import {frameWeld,cellArm} from './simulation'
import {parallelAt,routesByLine} from './productionRoutes'

const modes={
  BL:[['cut','sort','level','bevel','bend'],['saw','sort','bevel'],['store']],
  BX:[['fit','weld'],['cover','weld','bracket'],['fit','weld','bracket','grind','heat']],
  SF:[['fit','weld','repair','grind'],['fit','inside','weld','weld','grind'],['fit','weld','grind'],['fitWheel','spin']],
  MM:[['weld','fit','inside','cover','weld','repair','fit','weld'],['press','grind']]
}
const mast=[['fit','inside','cover','weld','repair','bracket'],['grind','press','grind']]
export function routeOperation(line,b,j){
  const [label,minutes,owner]=routesByLine[line].sections[b].steps[j]
  return {line,b,j,mode:(modes[line]||mast)[b][j],label,minutes,owner,auto:owner===cellArm}
}
export function nextOperation(line,b,j){
  const lanes=routesByLine[line].sections
  return j+1<lanes[b].steps.length?[b,j+1]:b+1<lanes.length?[b+1,0]:null
}
export function benchIndex({line,b,j}){
  if(line==='SF')return -1
  if(line==='MM')return b?8+j:j
  if(line==='BL')return -2
  return line==='BX'?6:line==='UM'?3:line==='LM'?1:2
}
// A route preview lives inside the same workshop and uses its active camera.
// Original MM and frame cells keep their full, authored motion ranges.
export function routeCell(root,m,source,p,plan,op){
  const {line,b,j,mode}=op
  if(line==='MM'||line==='SF'&&b===0){
    const mm=line==='MM',k=mm?benchIndex(op):j
    const stage=cell(2,root,m,source,p,plan,mm?4:6)
    const a=mm?k*.1:frameWeld.times[k],z=mm?a+.1:(frameWeld.times[k+1]??1)
    return {...stage,update(u,t,n,d){stage.update(a+(z-a)*Math.min(.99999,u),t,k,d)}}
  }
  const bed=group(root),steel=rolledSteel(m)
  let manualAim
  const blank=line==='BL',housing=line==='BX',wheel=line==='SF'
  const L=({UM:3.76,LM:3.15,XM:4.56,SF:2.14,BX:2.4,BL:3.84})[line]
  const y=.98
  // Fixture beams, table slots, stops, feet and visible socket screws.
  for(const side of [-1,1]){
    for(const x of [-2.08,0,2.08]){
      box(bed,m.iron,x,.05,side*.52,.43,.1,.38,.014)
      box(bed,m.graphite,x,.45,side*.52,.20,.82,.18)
      for(const k of [-1,1])shaft(bed,m.lathe,x+k*.154,.112,side*.52,.025,.026,'y',true)
    }
    box(bed,m.base,0,.8,side*.52,4.62,.16,.15,.01)
    box(bed,m.caution,0,.815,side*.602,4.31,.027,.009)
    for(let i=-4;i<=4;i++)shaft(bed,m.alloy,i*.5,.79,side*.61,.026,.022,'z',true)
  }
  for(let i=-9;i<=9;i++){
    if(blank){
      shaft(bed,m.lathe,i*.24,y-.065,0,.065,1.24,'z')
      for(const s of side){
        shaft(bed,m.graphite,i*.24,y-.065,s*.616,.053,.049,'z')
        shaft(bed,m.iron,i*.24,y-.065,s*.652,.026,.034,'z',true)
      }
    }
    else box(bed,m.iron,i*.24,.93,0,.222,.1,1.38)
  }
  const work=group(root,0,y,0),moves=[]
  function track(f){moves.push(f)}
  if(blank||['press','heat','spin','fitWheel'].includes(mode)){
    const role=mode==='cut'?'cut':mode==='bevel'?'bevel':wheel?'check':'mill'
    const stand=consoleStand(root,m,2.51,1.38,.49,line+' / '+(b+1)+'-'+(j+1))
    const operator=controlsOperator(stand,m,role)
    track(operator.update)
  }
  const lift=u=>1-ease(u,.12,blank?.57:.31)
  function bridge(){
    for(const side of [-1,1]){
      box(bed,m.base,side*2.54,1.37,0,.28,2.74,1.22,.035)
      box(bed,m.caution,side*2.54,1.59,.616,.22,.28,.015)
      box(bed,m.iron,side*2.54,.08,0,.66,.16,1.55)
      shaft(bed,m.lathe,side*2.31,2,0,.047,1.7)
      for(const z of [-.51,.51]){
        shaft(bed,m.iron,side*2.54,.184,z,.046,.049,'y',true)
        for(let i=0;i<5;i++)shaft(bed,m.alloy,side*2.54,.45+i*.445,.625,.034,.026,'z',true)
      }
      for(let j=0;j<10;j++)box(bed,m.graphite,side*2.688,2.08+j*.044,0,.027,.022,.76)
      tube(bed,m.cable,[[side*2.687,.694,-.47],[side*2.749,2.521,-.47],[side*2.367,3.22,-.47],[side*1.42,3.17,0]],.028)
    }
    box(bed,m.shell,0,2.92,0,5.44,.44,1.27,.03)
    box(bed,m.graphite,0,2.84,.64,4.84,.05,.025)
    const head=group(root)
    for(const x of [-1.42,1.42]){
      shaft(bed,m.graphite,x,2.52,0,.171,.45)
      shaft(head,m.lathe,x,.947,0,.106,1.386)
      for(let i=0;i<3;i++)shaft(bed,m.iron,x,2.31+i*.052,0,.185,.029)
      shaft(head,m.graphite,x,.395,0,.157,.098)
      bolts(head,m.lathe,x,.45,0,.13,8,.016)
    }
    box(head,m.caution,0,.19,0,4.53,.31,.37,.016)
    box(head,m.iron,0,.032,0,4.47,.064,.13)
    for(let i=-8;i<=8;i++){
      box(head,m.iron,i*.258,.152,.193,.221,.154,.029,.005)
      shaft(head,m.lathe,i*.258,.158,.216,.019,.021,'z',true)
    }
    return batch(head)
  }
  if(blank){
    const profile=b===1,bend=mode==='bend',split=mode==='saw'||mode==='cut'
    const plate=(g,w)=>{
      if(profile){
        for(const dy of [.025,.275])box(g,steel,0,dy,0,w,.05,.29)
        box(g,m.iron,0,.15,0,w,.20,.04)
      }else box(g,steel,0,.023,0,w,.046,bend?.44:.88,.005)
    }
    const left=group(work,split?-L*.25:0,0,bend?-.22:0)
    plate(left,split?L*.5-.007:L)
    if(split){
      const right=group(work,L*.25,0,0)
      plate(right,L*.5-.007)
      track(u=>right.position.x=L*.25+.43*ease(u,.8,1))
    }
    if(bend||mode==='level'){
      const head=bridge(),flap=group(work)
      if(bend)box(flap,steel,0,.023,.22,L,.046,.44,.006)
      track(u=>{
        const press=ease(u,.14,.66)-ease(u,.76,1)
        head.position.y=y+.046+.73*(1-press)
        if(bend)flap.rotation.x=-1.18*ease(u,.36,.66)
        else work.position.x=-.42+.84*ease(u,.03,.94)
      })
    }else if(mode==='saw'){
      const head=group(root)
      shaft(head,m.lathe,0,0,0,.41,.013,'x')
      shaft(head,m.graphite,-.21,0,0,.114,.4,'x')
      const pins=group(head,.019,0,0)
      const blade=group(head)
      blade.add(pins)
      for(let i=0;i<56;i++){
        const a=i*Math.PI/28
        box(blade,m.iron,0,.41*Math.cos(a),.41*Math.sin(a),.017,.038,.028).rotation.x=a+.3
      }
      batch(blade)
      for(let j=0;j<7;j++)shaft(head,m.iron,-.368+.041*j,0,0,.128,.014,'x')
      box(head,m.graphite,-.264,0,-.34,.172,.153,.641,.015)
      shaft(bed,m.lathe,-.267,1.55,-.479,.047,1.169)
      pins.rotation.y=Math.PI/2
      bolts(pins,m.iron,0,0,0,.21,8,.012,'z')
      box(head,m.orange,0,.29,0,.12,.35,.91,.03)
      box(bed,m.graphite,-.26,1.31,-.64,.25,1.2,.28)
      track(u=>{blade.rotation.x=92*u;head.position.y=1.99-.63*(ease(u,.14,.73)-ease(u,.79,.99))})
    }else if(mode==='sort'||mode==='store'){
      const y0=y+(profile?.3:.046)
      for(const x of [-3,3])box(bed,m.graphite,x,1.68,-.78,.18,3.36,.18)
      box(bed,m.caution,0,3.28,.169,6.22,.24,2.16)
      const grip=group(root)
      for(const x of [-1.18,1.18]){
        shaft(grip,m.lathe,x,.16,0,.036,.30)
        shaft(grip,m.carbon,x,.028,0,.115,.056)
        for(let j=0;j<4;j++)shaft(grip,m.graphite,x,.052+.015*j,0,.096-j*.01,.009)
        shaft(grip,m.iron,x,.224,0,.076,.052,'y',true)
        tube(grip,m.cable,[[x,.077,0],[x*.88,.19,.13],[x*.77,.412,.12],[x*.39,.417,0]],.017)
      }
      box(grip,m.base,0,.32,0,3.08,.14,.18)
      const stem=shaft(root,m.iron,0,0,0,.058,1)
      track(u=>{
        const h=.76*(ease(u,.21,.46)-ease(u,.69,.91)),z=.94*ease(u,.42,.72)
        work.position.set(0,y+h,z);grip.position.set(0,y0+h+.69*(1-ease(u,0,.2)+ease(u,.91,1)),z)
        stem.scale.y=3.19-grip.position.y-.36;stem.position.set(0,3.19-stem.scale.y/2,z)
      })
      for(let i=-4;i<=4;i++)box(bed,m.graphite,i*.48,.89,1.04,.13,.18,.92)
      box(bed,m.base,0,.737,1.36,4.17,.126,.127)
      for(const s of side){
        box(bed,m.iron,1.91*s,.341,1.36,.129,.68,.127)
        box(bed,m.base,1.91*s,.046,1.36,.32,.092,.256)
        shaft(bed,m.lathe,1.91*s,.743,1.441,.035,.042,'z',true)
        box(bed,m.graphite,2.983*s,3.29,.24,.204,.17,1.96)
        box(bed,m.iron,2.983*s,2.979,.137,.209,.198,1.98)
      }
      for(const z of [-.581,.223])box(bed,m.graphite,0,3.166,z,6.175,.071,.065)
      const trolley=group(root,0,3.122,0)
      box(trolley,m.iron,0,0,0,.55,.152,.48)
      shaft(trolley,m.graphite,0,-.103,0,.118,.12)
      track(()=>trolley.position.z=grip.position.z)
    }else{
      const tool=group(root),cut=mode==='cut'
      const fx=cut?arc(root,m,true):swarf(root,m)
      box(bed,m.graphite,0,2.29,-1,5.17,.22,.22)
      for(const x of [-2.48,2.48])box(bed,m.base,x,1.15,-1,.21,2.3,.3)
      let hub,land
      if(cut){
        box(tool,m.shell,0,.66,0,.29,.67,.27,.019)
        shaft(tool,m.iron,0,.29,0,.094,.31)
        shaft(tool,m.copper,0,.071,0,.049,.132)
        for(let i=0;i<5;i++)shaft(tool,m.lathe,0,.15+.036*i,0,.101,.012)
        tube(tool,m.cable,[[.09,.278,0],[.223,.583,.125],[.218,.935,.126],[0,1.061,-.112]],.018)
        for(const s of side)box(bed,m.iron,0,2.306+s*.082,-.869,5.17,.038,.054)
      }else{
        const head=group(tool)
        head.rotation.x=Math.PI/4
        hub=cuttingSpindle(head,m,false)
        land=box(work,m.lathe,0,profile?.296:.042,profile?.141:.436,1,.015,.003)
        land.rotation.x=Math.PI/4
        box(tool,m.base,0,.936,.611,.318,.451,.316,.012)
      }
      box(tool,m.graphite,0,1.075,cut?-.566:-.51,.248,.196,cut?2.17:2.46)
      for(const s of side)shaft(tool,m.lathe,.091*s,1.201,-.493,.021,2.28,'z')
      track(u=>{
        const k=ease(u,.12,.88),a=vec(cut?0:L*(k-.5),y+(profile?.30:.047),cut?.96*(k-.5):profile?.13:.43)
        tool.position.copy(a);tool.position.y+=.27*(1-ease(u,0,.1)+ease(u,.9,1))
        if(hub){
          hub.rotation.y=399*u
          land.position.x=L*(k-1)/2;land.scale.x=Math.max(.0001,k)*L
        }
        fx(a,8*u,u>.12&&u<.88)
      })
    }
  }else if(mode==='fitWheel'||mode==='spin'){
    box(work,steel,0,.04,0,2.27,.08,1.14,.025)
    for(const k of [-1,1]){
      box(work,steel,0,.49,k*.405,.64,.86,.079,.03)
      shaft(work,m.iron,0,.82,k*.46,.24,.078,'z')
      bolts(work,m.lathe,0,.82,k*.512,.18,8,.024,'z')
    }
    const sheave=group(work,0,.82,0),axle=shaft(work,m.lathe,0,.82,0,.108,1.32,'z')
    for(const k of [-1,1]){
      shaft(sheave,steel,0,0,k*.126,.594,.056,'z')
      shaft(sheave,m.iron,0,0,k*.166,.257,.08,'z')
      bolts(sheave,m.lathe,0,0,k*.224,.195,8,.018,'z')
      for(let i=0;i<8;i++){
        const g=group(sheave,0,0,k*.163);g.rotation.z=i*Math.PI/4
        box(g,m.iron,0,.386,0,.041,.254,.025)
      }
    }
    shaft(sheave,m.lathe,0,0,0,.527,.208,'z')
    box(sheave,m.caution,0,.501,.163,.075,.135,.009)
    track(u=>{
      sheave.position.y=.82+(mode==='fitWheel'?1.26*lift(u):0)
      axle.position.z=mode==='fitWheel'?1.34*(1-ease(u,.62,.96)):0
      sheave.rotation.z=mode==='spin'?Math.PI*5*ease(u,0,1):0
    })
  }else{
    const W=housing?1.04:wheel?.78:.63,H=housing?.604:wheel?.39:.54
    const fit=mode==='fit',inner=mode==='inside',press=mode==='press',grind=mode==='grind'
    const body=group(work)
    box(body,steel,0,.034,0,L,.068,W,.008)
    for(const side of [-1,1]){
      const face=boxSection(body,m,steel,L,H,W,side)
      if(fit)track(u=>face.position.y=.061+.32*lift(u))
    }
    if(!fit&&!inner){
      const cap=box(body,steel,0,H+.089,0,L,.056,W,.005)
      if(mode==='cover')track(u=>cap.position.y=H+.089+.70*lift(u))
    }
    if(!fit&&!inner&&(mode==='bracket'||wheel||housing)){
      const ribs=group(body)
      for(const dir of [-1,1]){
        const x=dir*L*.29
        box(ribs,m.iron,x,H+.136,0,.152,.038,W-.112,.005)
        box(ribs,steel,x,H+.227,0,.03,.15,W-.198,.004)
        for(const k of [-1,1])gusset(ribs,m,steel,x,H+.155,k*(W/2-.097),.096,.145,-k)
      }
      if(mode==='bracket'||mode==='cover')track(u=>ribs.position.y=(mode==='bracket'?.45:.70)*lift(u))
    }
    if(press){
      const ram=bridge()
      track(u=>ram.position.y=y+H+.117+.65*(1-ease(u,.15,.63)+ease(u,.77,1)))
    }else if(mode==='heat'){
      const heat=P(0x57240b,.31,.67,{emissive:0xff4e09})
      for(const k of [-1,1])box(bed,m.graphite,k*1.72,1.28,-.38,.37,2.56,1.77)
      box(bed,heat,0,1.57,-.93,3.18,1.55,.24)
      box(bed,m.graphite,0,2.66,-.38,3.81,.26,1.83)
      const door=box(root,m.base,0,0,.58,3.21,1.83,.25,.026)
      track(u=>{
        const h=ease(u,.13,.37)-ease(u,.66,.92)
        door.position.y=3.31-1.58*h
        heat.emissiveIntensity=.12+1.31*h
        steel.emissive.setRGB(.38*h,.095*h,.022*h)
      })
    }else{
      const fx=arc(root,m,true),auto=op.auto
      const slide=group(root,0,.15,0)
      let arm,operator
      if(auto){
        box(bed,m.graphite,0,.077,-2.19,L+1.22,.154,1.12)
        arm=robot(slide,{...m,gun:true},0,-2.19,false,false,m.shell)
      }else{
        operator=welder(root,m)
        manualAim=operator.aim
      }
      const length=L-.21,sy=y+(inner||fit?.074:H+.063),sz=(auto?-1:1)*(W/2-(inner?.067:0))
      const pass=fillet(root,m,length,grind)
      const start=fit||mode==='cover'||mode==='bracket'?.33:.1
      track(u=>{
        const q=ease(u,start,.91),x=(q-.5)*length
        const target=vec(x,sy,sz)
        if(auto){
          slide.position.x=x*.74
          arm(target.clone().sub(slide.position).add(vec(0,.32*(1-ease(u,0,.11)+ease(u,.91,1)),0)))
        }else{
          const raise=1-ease(u,start-.08,start)+ease(u,.91,1)
          operator.pose(target,grind?'grind':'weld',u*10,raise,sz+.817)
        }
        pass(sy,sz,grind?1:q,!grind&&q>0&&q<1,grind?q:0)
        fx(target,u*10,q>0&&q<1,grind)
      })
    }
  }
  batch(bed)
  return {manualAim,look:[0,1.24,-.15],eye:[-.68,.59,1],span:blank?5.35:4.75,update(u){moves.forEach(f=>f(u))}}
}

// Keep only one station for each visible branch. Scrubbing restores state
// from the clock instead of depending on the order of previous frames.
export function parallelCell(root,m,source,p,plan,work,release){
  const timeline=work.timeline
  const slots=timeline.sections.map((_,i)=>{
    const x=(i%2?1:-1)*4.12,z=i<2?-3:3
    const deck=group(root,x,.019,z)
    box(deck,m.graphite,0,0,0,7.84,.035,5.77,.016)
    for(const sign of side)box(deck,m.iron,sign*3.76,.019,0,.04,.005,5.29)
    for(let k=0;k<=i;k++)box(deck,m.caution,-3.34+k*.19,.02,2.43,.107,.009,.377)
    const bar=box(deck,m.base,0,.025,2.67,6.96,.016,.052)
    const light=box(deck,m.glow,0,.055,2.67,1,.02,.051)
    return {deck,bar,light,j:-1}
  })
  const anchors=slots.map(({deck})=>deck.position.clone().add(vec(0,.34,2.53)))
  return {anchors,look:[0,1,0],eye:[-.18,1.42,1],span:15.6,width:21,update(u){
    parallelAt(timeline,u).forEach(({j,progress,status},i)=>{
      const slot=slots[i]
      if(j!==slot.j){
        if(slot.node){release(slot.node);slot.deck.remove(slot.node)}
        slot.node=group(slot.deck,0,.021,0)
        slot.stage=routeCell(slot.node,m,source,p,plan,routeOperation(work.line,i,j))
        const guide=slot.node.getObjectByName("Cell travel reference")
        if(guide)guide.visible=false
        slot.j=j
      }
      slot.node.visible=status!=='blocked'&&status!=='offline'
      slot.bar.material=status==='waiting'||status==='offline'?m.caution:m.base
      slot.light.visible=slot.node.visible
      slot.light.scale.x=Math.max(.01,6.96*progress)
      slot.light.position.x=(progress-1)*3.48
      slot.stage.update(progress,progress*10,0,9)
    })
  }}
}
