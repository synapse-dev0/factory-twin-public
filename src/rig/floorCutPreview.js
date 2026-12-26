import * as T from 'three'
import {overviewSteps,phaseMs} from './floorOrientation.js'

// A read-only projection of the same sheet that the NC desk will open.
// The simulation borrows the workbench machine only while its stage is hidden.
export function floorCutPreview(workspace,environment,texture){
  let target,planMap,scene,camera,last,frame
  function build(){
    scene=new T.Scene()
    scene.name='Plant order cutting preview'
    scene.environment=environment;scene.environmentIntensity=.82
    scene.background=new T.Color(0x0d2031)
    const key=new T.DirectionalLight(0xfff6ea,3.45)
    key.position.set(-3,6,5)
    scene.add(key,new T.HemisphereLight(0xecf8ff,0x7694ac,1.75))
    const width=5.78,h=width*9/16
    camera=new T.OrthographicCamera(-width/2,width/2,h/2,-h/2,.1,35)
    camera.position.set(1.25,9,6.6);camera.lookAt(0,.32,0)
    target=new T.WebGLRenderTarget(960,540,{samples:2})
    target.texture.name=scene.name
  }
  function projection(renderer,state){
    const clock=state.overviewClock,mode=overviewSteps[clock?.index]?.screen,layout=state.tourPlan
    if(!mode||!layout?.valid||!layout.boards[0]?.blocks.length)return null
    const board=layout.boards[0],u=state.reduced?1:T.MathUtils.clamp((clock.elapsed/phaseMs-.22)/.57,0,1)
    const stamp=mode+'/'+Math.round(u*52)+'/'+state.en
    if(last!==layout||stamp!==frame){
      if(mode==='nest'){
        planMap??=texture(960,540,()=>{})
        drawPlan(planMap.image.getContext('2d'),layout,board,u,state.en)
        planMap.needsUpdate=true
      }else{
        if(!target)build()
        const machine=workspace.previewMachine({layout,board,clock:{u},paths:true,tab:'sim',playing:true},u*3)
        const previous=renderer.getRenderTarget(),shadows=renderer.shadowMap.enabled
        try{
          scene.add(machine)
          renderer.shadowMap.enabled=false
          renderer.setRenderTarget(target)
          renderer.render(scene,camera)
        }finally{
          workspace.stage.add(machine);machine.visible=false
          renderer.setRenderTarget(previous);renderer.shadowMap.enabled=shadows
        }
      }
      last=layout;frame=stamp
    }
    return mode==='nest'?planMap:target.texture
  }
  return {projection,dispose(resources){
    resources.delete(target?.texture);resources.delete(planMap)
    target?.dispose();planMap?.dispose()
  }}
}

function drawPlan(g,layout,b,u,en){
  const {w,h,batch}=layout
  const k=Math.min(655/w,406/h)
  g.fillStyle='#091b29';g.fillRect(0,0,960,540)
  g.fillStyle='#143041';g.fillRect(0,0,960,68)
  g.font='600 25px sans-serif';g.fillStyle='#9afbe1'
  const mixed=new Set(b.items.map(a=>a.line.order)).size>1
  g.fillText((en?'PLATE ORDERS':mixed?'工单混排':'工单排版')+'    /    '+batch.id,25,44)
  g.font='22px monospace';g.fillStyle='#c2dce9'
  g.fillText(batch.material+'   '+batch.thick+' mm    '+w+' × '+h,485,44)
  g.save();g.translate(355-w*k/2,305+h*k/2);g.scale(k,-k)
  g.fillStyle='#1b3548';g.fillRect(0,0,w,h)
  g.strokeStyle='#7193a7';g.lineWidth=2/k;g.strokeRect(0,0,w,h)
  for(const [i,a] of b.items.entries()){
    const t=T.MathUtils.smoothstep(u*b.items.length*1.64-i,0,1)
    g.globalAlpha=.1+.78*t
    g.beginPath()
    for(const [x,y] of a.poly)g.lineTo(x,y)
    g.closePath()
    for(const [x,y,r] of a.holes){g.moveTo(x+r,y);g.arc(x,y,r,0,Math.PI*2)}
    g.fillStyle=a.line.color;g.fill('evenodd')
    g.strokeStyle=a.line.color;g.stroke()
  }
  g.globalAlpha=1
  g.strokeStyle='#ffd385';g.lineWidth=2.1/k
  for(const s of b.blocks.slice(0,Math.floor(Math.max(0,u-.61)/.39*b.blocks.length))){
    g.setLineDash([7/k,5/k]);g.beginPath();g.moveTo(...s.from);g.lineTo(...s.points[0]);g.stroke()
    g.setLineDash([]);g.beginPath();for(const pt of s.points)g.lineTo(...pt);g.stroke()
  }
  g.restore()
  g.font='600 22px sans-serif';g.fillStyle='#dbeef8'
  g.fillText((en?'Sheet ':'钢板 ')+('0'+(b.n+1)).slice(-2)+' / '+layout.boards.length,725,128)
  g.font='bold 41px monospace';g.fillStyle='#a2f8e2';g.fillText(b.yield.toFixed(1)+'%',725,189)
  g.fillStyle='#abc4d3';g.font='20px sans-serif';g.fillText(en?'Sheet utilisation':'本板利用率',725,223)
  for(const [i,line] of batch.lines.entries()){
    const qty=b.items.filter(a=>a.line===line).length
    const y=284+i*55
    g.fillStyle=line.color;g.fillRect(725,y-17,6,19)
    g.font='bold 23px monospace';g.fillText(line.order+'  × '+qty,746,y)
  }
}
