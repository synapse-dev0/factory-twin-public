import {Matrix4,Vector2,Vector3,MathUtils} from 'three'

const point=(x,y)=>new Vector2(x,y)
const between=(a,b,t=.5)=>a.clone().lerp(b,t)
const step=(a,b,d)=>b.clone().sub(a).setLength(d).add(a)
const fmt=p=>p.x.toFixed(1)+','+p.y.toFixed(1)
const stroke=(a,b)=>'M'+fmt(a)+'L'+fmt(b)
const tip=(a,b)=>{
  const end=step(a,b,8),wing=end.clone().sub(a).rotateAround(point(0,0),Math.PI/2).setLength(2.7)
  return 'M'+fmt(a)+'L'+fmt(end.clone().add(wing))+'L'+fmt(end.sub(wing))+'Z'
}
const clamp=MathUtils.clamp
export const platePitch=holes=>holes.length===2?
  Math.round(Math.hypot(holes[0][0]-holes[1][0],holes[0][1]-holes[1][1])*100)/100:0
export const pitchHalfWidth=pitch=>Math.max(56,44+String(pitch).length*4.5)

// The NC drawing and the installed part share one local frame. Mast drawings
// use a top-left datum, excavator profiles a bottom-left datum.
export const onPlate=(r,u,v,z)=>new Vector3(u-r.L/2,(v-r.W/2)*(r.model?1:-1),z)

// Keep the measured points in model space and all offsets and type in screen
// space. This preserves the drawing values through perspective and zoom.
export function plateLayout(r,matrix,face,w,h,small,bores,canvasW=w,canvasH=h,selected=-1){
  const {L,W,thick}=r
  const project=(x,y,z=face*thick/2)=>{
    const p=onPlate(r,x,y,z).applyMatrix4(matrix)
    return point((p.x+1)*canvasW/2,(1-p.y)*canvasH/2)
  }
  const bounds=r.outline.map(([x,y])=>project(x,y))
  const center=project(L/2,W/2)
  const minX=Math.min(...bounds.map(p=>p.x)),maxX=Math.max(...bounds.map(p=>p.x))
  const minY=Math.min(...bounds.map(p=>p.y)),maxY=Math.max(...bounds.map(p=>p.y))
  const keep=(p,dx,dy)=>{
    p.x=clamp(p.x,dx+9,w-dx-9)
    p.y=clamp(p.y,dy+7,h-dy-7)
    return p
  }
  function dimension(a,b,start,end,halfWidth=52){
    const len=a.distanceTo(b)
    const label=between(a,b)
    const toward=point(b.y-a.y,a.x-b.x).normalize()
    if(toward.dot(label.clone().sub(center))<0)toward.negate()
    // Move short dimensions clear of both arrowheads.
    if(Math.abs(a.x-b.x)<2*halfWidth+21&&Math.abs(a.y-b.y)<52){
      label.addScaledVector(toward,Math.abs(toward.x)*halfWidth+Math.abs(toward.y)*15+7)
    }
    return {a,b,start,end,label:keep(label,halfWidth,15),visible:len>=21}
  }
  if(!bores){
    // For irregular outlines, take the witness lines back to the actual
    // extreme vertices, even where the bounding corner is empty.
    const top=r.model?W:0,opposite=W-top
    const origin=project(0,top),right=project(L,top),bottom=project(0,opposite)
    const pad=small?28:43
    const above=(top-opposite)*Math.min(.6,pad/Math.max(origin.distanceTo(bottom),1))
    const side=-L*Math.min(.6,pad/Math.max(origin.distanceTo(right),1))
    const closest=(i,val,corner)=>{
      const error=Math.min(...r.outline.map(p=>Math.abs(p[i]-val)))
      const choices=bounds.filter((_,j)=>Math.abs(r.outline[j][i]-val)===error)
      return choices.reduce((a,b)=>a.distanceTo(corner)<b.distanceTo(corner)?a:b)
    }
    const length=dimension(project(0,top+above),project(L,top+above),
      closest(0,0,origin),closest(0,L,right))
    const width=dimension(project(side,top),project(side,opposite),
      closest(1,top,origin),closest(1,opposite,bottom))
    // Pick a real side wall halfway through the stock. Keep its callout
    // opposite the length and width lines, including on a rotated sheet.
    const target=project(L,opposite)
    const middle=r.outline.map(([x,y],i)=>{
      const [u,v]=r.outline[(i+1)%r.outline.length]
      return project((x+u)/2,(y+v)/2,0)
    })
    const at=middle.reduce((a,b)=>a.distanceTo(target)<b.distanceTo(target)?a:b)
    const dir=at.clone().sub(center).normalize()
    const label=keep(at.clone().addScaledVector(dir,111),57,16)
    return {length,width,stock:{at,label}}
  }

  const datum=project(0,0)
  let axisLength=small?23:32
  const holes=r.holes.map(([x,y,rad],i)=>{
    const at=project(x,y)
    const cross=[[rad,0],[0,rad]].map(([dx,dy])=>{
      const a=project(x-dx,y-dy),b=project(x+dx,y+dy)
      return stroke(step(a,b,-5),step(b,a,-5))
    }).join('')
    // Follow the actual edge in perspective, including under tilt and zoom.
    const ring=i===selected?'M'+Array.from({length:48},(_,j)=>{
      const a=Math.PI*j/24
      return fmt(project(x+rad*Math.cos(a),y+rad*Math.sin(a)))
    }).join('L')+'Z':null
    return {i,at,cross,ring}
  })
  // Spread out adjacent bores without changing their drawing numbers.
  const order=holes.slice().sort((a,b)=>a.at.x-b.at.x-.18*(a.at.y-b.at.y))
  for(const [i,hole] of order.entries()){
    const {at}=hole
    const single=order.length===1
    const left=single?at.x<center.x:i===0
    const middle=order.length===3&&i===1
    const outside=left?minX-106:maxX+106
    // Avoid jumping between two rows when the hole crosses the centre
    // during orbit. Blend toward the outer margin where space is tight.
    const away=single?2*(at.y-datum.y):at.y-center.y+(left?-42:42)
    const sideY=at.y+clamp(away,-55,55)
    const farY=(single?at.y>datum.y:left&&!middle)?maxY+54:minY-54
    const sideRoom=left?minX:w-maxX
    const y=middle?farY:MathUtils.lerp(farY,sideY,MathUtils.smoothstep(sideRoom,140,172))
    hole.label=keep(point(middle?center.x:outside,y),73,29)
  }
  let pitch
  const distance=platePitch(r.holes)
  if(distance&&!small){
    const a=holes[0].at,b=holes[1].at
    const dir=point(a.y-b.y,b.x-a.x).normalize()
    if(Math.abs(dir.y)<.45?dir.x<0:dir.y<0)dir.negate()
    const along=p=>p.clone().sub(a).dot(dir)
    const shift=Math.max(...bounds.map(along))+42
    const p=a.clone().addScaledVector(dir,shift),q=b.clone().addScaledVector(dir,shift)
    const dx=pitchHalfWidth(distance)
    pitch=dimension(p,q,a,b,dx)
    pitch.visible&&=p.y<h-15&&q.y<h-15&&Math.min(p.y,q.y)>4&&Math.min(p.x,q.x)>4&&Math.max(p.x,q.x)<w-4&&
      holes.every(h=>Math.abs(h.label.x-pitch.label.x)>dx+80||Math.abs(h.label.y-pitch.label.y)>51)
    // On diagonal pairs the datum can sit between the two witness lines.
    if(pitch.visible){
      const axis=b.clone().sub(a).normalize()
      const clearance=Math.min(...holes.map(({at})=>Math.abs(datum.clone().sub(at).dot(axis))))
      axisLength=clamp(clearance*1.2-20,17,axisLength)
    }
  }
  const axisX=step(datum,project(L,0),axisLength)
  const axisY=step(datum,project(0,W),axisLength)
  return {datum,axisX,axisY,holes,pitch}
}

function move(node,p){node.setAttribute('transform','translate('+fmt(p)+')')}
function line(node,path){node.setAttribute('d',path)}
function drawDimension(group,d){
  group.style.display=d?.visible?'':'none'
  if(!d?.visible)return
  const {a,b,start,end,label}=d
  const [witness,ruler,arrows,box]=group.children
  line(witness,stroke(start,step(a,start,-6))+stroke(end,step(b,end,-6)))
  line(ruler,stroke(a,b))
  line(arrows,tip(a,b)+tip(b,a))
  move(box,label)
}
function leader(group,{at,label,cross}){
  const dx=cross?73:57,dy=cross?29:16
  const vertical=Math.abs(label.x-at.x)<dx+16
  const dir=vertical?point(0,Math.sign(at.y-label.y)):point(Math.sign(at.x-label.x),0)
  const from=label.clone().addScaledVector(dir,vertical?dy:dx)
  const bend=from.clone().addScaledVector(dir,16)
  line(group.firstElementChild,stroke(from,bend)+'L'+fmt(at))
  if(cross)line(group.children[1],cross)
  move(group.querySelector('circle'),at)
  move(group.lastElementChild,label)
}

export function plateMarks(r,plane,fullHeight=false){
  const vp=new Matrix4(),previous=new Matrix4(),eye=new Vector3(),inverse=new Matrix4()
  let last=null,canvasW=0,canvasH=0,lastFocus=-1
  return function annotate(svg,cam,w,h,free,ease,bores){
    const small=w<=760,area=small&&!fullHeight?h*.4:h
    const scale=clamp(Math.min(free/660,area/535),small?.74:.82,1.26)
    if(ease<.68){svg.style.visibility='hidden';last=null;return}
    svg.style.visibility='visible'
    svg.style.opacity=String(MathUtils.smoothstep(ease,.68,.96))
    vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).multiply(plane.matrixWorld)
    const group=svg.firstElementChild
    const focus=Number(group.getAttribute('data-focus')??-1)
    if(group===last&&focus===lastFocus&&previous.equals(vp)&&canvasW===w&&canvasH===h&&svg.getAttribute('width')===String(free))return
    previous.copy(vp);last=group;canvasW=w;canvasH=h;lastFocus=focus
    svg.setAttribute('width',free)
    svg.setAttribute('height',area)
    svg.setAttribute('viewBox','0 0 '+free/scale+' '+area/scale)
    eye.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(inverse.copy(plane.matrixWorld).invert())
    // Project to the full canvas, but constrain labels to its unobscured area.
    const d=plateLayout(r,vp,eye.z<0?-1:1,free/scale,area/scale,small,bores,w/scale,h/scale,focus)
    if(!bores){
      drawDimension(group.children[0],d.length)
      drawDimension(group.children[1],d.width)
      leader(group.children[2],d.stock)
    }else{
      const {datum,axisX,axisY}=d
      const [path,origin,x,y,o]=group.firstElementChild.children
      line(path,stroke(datum,axisX)+stroke(datum,axisY)+tip(axisX,datum)+tip(axisY,datum))
      move(origin,datum)
      move(x,step(axisX,datum,-10).add(point(0,4)))
      move(y,step(axisY,datum,-10).add(point(0,4)))
      move(o,step(datum,between(axisX,axisY),-12).add(point(0,4)))
      const pitch=group.querySelector('[data-dim="pitch"]')
      if(pitch)drawDimension(pitch,d.pitch)
      const nodes=group.querySelectorAll('.rdBoreLeader')
      d.holes.forEach(({i,ring,...hole})=>{
        leader(nodes[i],hole)
        if(ring)line(nodes[i].querySelector('.pwBoreOutline'),ring)
      })
    }
  }
}
