// One projection per bay; move cards and leaders together. At close range
// the office is the only card offset away from its neighbouring hall.
export const bayMarkers=[[-76,12,22],[-6,14,33],[-6,14,-32],[-76,14,-39],[66,14,-32],[74,14,33]]
const cap=(v,min,max)=>Math.min(max,Math.max(min,v))
export function layoutLabels(points,width,height,en){
  const scale=Math.min(width/334,height/194)
  const small=scale<2.95,tiny=scale<1.77
  const portrait=width<530||width<790&&height>width*.91
  const head=height<355?34:height<500?43:60
  const foot=width<790&&height>610?150:height<355?37:height<=520?44:height<=660?69:88
  const bayW=tiny?20:small?66:en?110:100,bayH=tiny?19:small?24:30
  const officeW=portrait?172:tiny||width<680?80:small?100:scale<3.5?135:172
  const officeH=portrait?(height<480?32:54):tiny?28:small?35:52
  const neighbour=points.find(p=>p.i===0),labels={}
  for(const {i,x,y} of points){
    const office=i===6,w=office?officeW:bayW,h=office?officeH:bayH
    let cx=x,cy=y-(tiny?12:small?18:26)
    if(office&&portrait){
      cy=Math.min(...points.map(p=>p.y))-65
    }else if(office&&neighbour){
      const dx=x-neighbour.x,dy=y-neighbour.y,d=Math.max(1,Math.hypot(dx,dy))
      cx+=dx/d*(w/2+26)
      cy=y+dy/d*(h/2+26)
    }
    // In portrait the office tracks across the sky above the bays.
    // Keep that track clear of the information layer controls.
    const l=cap(cx-w/2,office&&portrait?60:8,width-8-w),t=cap(cy-h/2,head,height-foot-h)
    labels[i]={a:l+w/2-x,b:t+h/2-y,rect:{l,t,r:l+w,b:t+h}}
  }
  return labels
}

export function updateLabels(pins,width,height,en){
  const points=[]
  for(const i of [6,0,1,2,3,4,5]){
    // Retain offscreen neighbours so a pan can't flip another label.
    const style=pins[i]?.style
    if(style?.setProperty&&style.left&&style.top)
      points.push({i,x:parseFloat(style.left),y:parseFloat(style.top)})
  }
  const layout=layoutLabels(points,width,height,en)
  for(const {i} of points){
    const {rect}=layout[i],w=rect.r-rect.l,h=rect.b-rect.t
    const density=i===6?(h<40?'slim':w<150?'small':'normal'):w<29?'dot':w<90?'small':'normal'
    const el=pins[i]
    if(el.dataset&&el.dataset.density!==density)el.dataset.density=density
    place(el.style,layout[i])
  }
}

function place(style,{a,b,rect}){
  const w=Math.round(rect.r-rect.l),h=Math.round(rect.b-rect.t)
  // Intersect the leader with the same rectangle used for placement.
  const length=Math.hypot(a,b)*(1-1/Math.max(1,2*Math.abs(a)/w,2*Math.abs(b)/h))
  style.setProperty('--tag-w',w+'px')
  style.setProperty('--tag-h',h+'px')
  style.setProperty('--tx',a.toFixed(2)+'px')
  style.setProperty('--ty',b.toFixed(2)+'px')
  style.setProperty('--angle',Math.atan2(b,a).toFixed(5)+'rad')
  style.setProperty('--distance',length.toFixed(2)+'px')
}

// Keep one action on either side of the assembled model. Use the product
// viewport, not the window, so the open desk never covers an action.
export function rigLabel(pin,side,left,top,width,height){
  const style=pin?.style
  if(!style?.setProperty)return
  const x=parseFloat(style.left),y=parseFloat(style.top)
  const small=width<500||height<350
  const w=small?78:120,h=small?28:36
  const gap=small?12:30
  const mid=left+width/2
  const l=cap(x+side*(gap+w/2)-w/2,side>0?mid+5:left+8,side>0?left+width-w-8:mid-5-w)
  const t=cap(y-h/2,top+Math.min(68,height*.25),top+height-h-Math.min(52,height*.28))
  place(style,{a:l+w/2-x,b:t+h/2-y,rect:{l,t,r:l+w,b:t+h}})
}
