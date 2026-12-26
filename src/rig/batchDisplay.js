import {boardNo,batchCodes,colours,labelFor} from './engineeringBatch.js'

import {geometry,form,stockOf,heightOf,sheetSize} from './plateNesting.js'

// The MX-03 table is fed by the current engineering study, including narrower
// stock and traceability constraints. The desk and HUD share the same search position.
export function batchDisplay(){
  let previous,lastStudy,lastSheet,locale
  return function draw(map,state){
    const plan=state.study
    if(!plan){previous=null;return}
    const {width}=plan,current=state.nestTrial,exploring=!!current&&!current.done
    const rows=current?.rows||state.rows
    if(previous===rows&&lastStudy===plan&&lastSheet===state.row&&locale===state.en)return
    previous=rows;lastStudy=plan;lastSheet=state.row;locale=state.en
    const tr=(zh,en)=>state.en?en:zh
    const g=map.image.getContext('2d')
    map.needsUpdate=true
    g.save()
    g.fillStyle='#0b151f';g.fillRect(0,0,1189,841)
    g.fillStyle='#162938';g.fillRect(0,88,1189,674)
    g.strokeStyle='#223847';g.lineWidth=1;g.beginPath()
    for(let x=0;x<1189;x+=36){g.moveTo(x,88);g.lineTo(x,762)}
    for(let y=89;y<762;y+=36){g.moveTo(0,y);g.lineTo(1189,y)}
    g.stroke()
    g.fillStyle=colours[0];g.fillRect(37,28,7,32)
    g.textAlign='left'
    g.fillStyle='#edf6ff';g.font='bold 32px sans-serif'
    g.fillText('MX-03     /     '+(exploring?tr('组合寻优','Layout search'):rows===plan.base?tr('按订单分排','Separate orders'):tr('跨订单混排','Combined orders')),64,56)
    g.fillStyle=colours[0];g.textAlign='right';g.font='bold 31px monospace'
    g.fillText(exploring?tr('已比较 ','Compared ')+current.alternatives:sheetSize(rows[state.row]||[],width),1145,56)
    const pitch=643/rows.length,scale=Math.min(775/width,(pitch-15)/180)
    for(const [j,row] of rows.entries()){
      const stock=stockOf(row,width),h=heightOf(row),y=102+j*pitch,active=!exploring&&state.row===j
      g.save();g.translate(45,y+7);g.scale(scale,scale)
      g.fillStyle='#273744';g.fillRect(0,0,stock,h)
      g.save();g.beginPath();g.rect(0,0,stock,h);g.clip()
      g.strokeStyle='#465664';g.beginPath()
      for(let x=-180;x<stock;x+=9){g.moveTo(x,180);g.lineTo(x+180,0)}
      g.stroke();g.restore()
      g.strokeStyle=active?'#ffb73e':'#758493';g.lineWidth=active?3:1
      g.strokeRect(0,0,stock,h)
      for(const p of row){
        const {i,x,y,side,k,angle}=p,{poly,holes}=geometry(p)
        g.beginPath()
        for(const pt of poly)g.lineTo(...pt)
        g.closePath();g.fillStyle=colours[i];g.fill()
        g.fillStyle='#111c25'
        for(const [a,b,r] of holes){g.beginPath();g.arc(a,b,r,0,2*Math.PI);g.fill()}
        if(row.some(q=>q.host===i*8+side*4+k))continue
        g.textAlign='center';g.font=i===6?'bold 9px monospace':'bold 15px monospace'
        g.fillText(i>=3?batchCodes[i]+(side*4+k+1):batchCodes[i]+'-'+'LR'[side]+'-'+(k+1),x+form(p).w/2,y+(i>=3?form(p).h/2+5:k>=2?18:angle?58:22))
      }
      g.restore()
      g.fillStyle=active?colours[0]:'#edf6ff';g.font='bold 28px monospace'
      g.fillText((exploring?'#':'NC-')+boardNo(j)+'   '+labelFor(row),1136,y+pitch*.45,300)
      g.font='24px sans-serif';g.fillStyle='#a6c0d2'
      g.fillText(sheetSize(row,width)+' · '+row.length+tr(' 件',' parts'),1136,y+pitch*.45+37)
    }
    g.textAlign='left';g.fillStyle='#edf6ff';g.font='bold 29px sans-serif'
    g.fillText(rows.length+tr(' 张钢板',' sheets')+'     /     '+plan.rate(rows)+'%',43,812)
    g.textAlign='right';g.fillStyle=colours[1]
    g.fillText(exploring?tr('本轮最佳   ','Best   ')+plan.rate(plan.best)+'%':
      tr('分单基准   ','Baseline   ')+plan.base.length+tr(' 张',' sheets')+'     /     '+plan.rate(plan.base)+'%',1144,812)
    g.restore()
  }
}
