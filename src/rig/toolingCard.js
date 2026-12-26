import {jobName} from './departmentTasks'
import {processRoute} from './processPlan'

// The plotted sheet and the display use the same millimetre coordinates.
// For the setup sketch, use the table's orientation and the actual clamp feet.
const cyan='#68e6d4',amber='#ffc16a',white='#edf6ff',sub='#abc4d6'
function text(c,str,x,y,size,col=white,w=1500,weight=500){
  c.font=weight+' '+size+'px Inter, "Noto Sans CJK SC", "Microsoft YaHei", sans-serif'
  c.fillStyle=col;c.fillText(str,x,y,w)
}
function line(c,x,y,a,b,color,width=1.6){
  c.strokeStyle=color;c.lineWidth=width
  c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke()
}
function disc(c,x,y,r,color){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill()
}
function sketch(c,points,holes,cx,cy,w,h,ink,fill,base){
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
  const dx=Math.min(...xs),dy=Math.min(...ys),W=Math.max(...xs)-dx,H=Math.max(...ys)-dy
  const scale=Math.min(w/W,h/H)
  const xy=([x,y])=>[cx+scale*(x-dx-W/2),cy+scale*(y-dy-H/2)]
  c.beginPath()
  points.forEach((pt,i)=>c[i?'lineTo':'moveTo'](...xy(pt)))
  c.closePath();c.fillStyle=fill;c.fill();c.strokeStyle=ink;c.lineWidth=3;c.stroke()
  for(const hole of holes){
    const [x,y]=xy(hole),r=scale*hole[2]
    disc(c,x,y,r,base);c.stroke()
    line(c,x-r-6,y,x+r+6,y,ink,1.3);line(c,x,y-r-6,x,y+r+6,ink,1.3)
  }
  return {xy,a:scale*W/2,b:scale*H/2}
}

export function plotSheet(c,{r,tr}){
  const ink='#153851',teal='#00786e',page='#f4f4ed'
  c.fillStyle=page;c.fillRect(0,0,1050,742)
  c.strokeStyle=ink;c.lineWidth=3;c.strokeRect(32,29,988,684)
  line(c,32,112,1020,112,ink,3);line(c,32,571,1020,571,ink,3)
  text(c,tr('工艺过程卡|PROCESS PLAN'),58,87,40,ink,470,700)
  text(c,r.part.id,720,87,36,teal,270,700)
  if(r.row){
    const {a,b}=sketch(c,r.outline.map(([x,y])=>[x,-y]),r.row.holes.map(([x,y,z])=>[x,-y,z]),371,332,446,292,ink,'#dce5e6',page)
    for(const s of [-1,1]){
      line(c,371+s*a,332+b+7,371+s*a,540,ink)
      line(c,371-a-8,332+s*b,68,332+s*b,ink)
      line(c,363+s*a,532,379+s*a,516,ink,3)
      line(c,77,340+s*b,93,324+s*b,ink,3)
    }
    line(c,371-a,524,371+a,524,ink);line(c,85,332-b,85,332+b,ink)
    text(c,String(r.L),349,514,24,ink)
    c.save();c.translate(75,357);c.rotate(-Math.PI/2);text(c,String(r.W),0,0,24,ink);c.restore()
  }else{
    text(c,tr(r.part.label),80,242,38,ink,520)
    text(c,r.part.size+' mm',80,322,36,ink,520)
    text(c,r.part.material,80,406,38,teal)
  }
  line(c,645,112,645,571,ink)
  const route=processRoute(r)
  route.forEach(({code,name},i)=>{
    const y=177+Math.min(84,365/(route.length-1))*i
    text(c,code,670,y,27,teal);text(c,tr(name),733,y,25,ink,265)
    line(c,645,y+22,1020,y+22,'#7c8f96')
  })
  text(c,jobName(r,tr),58,633,34,ink,546,700)
  text(c,r.part.material+'    '+r.part.size+' mm',58,685,28,ink,557)
  line(c,645,571,645,713,ink);line(c,645,642,1020,642,ink)
  text(c,tr(r.product),671,620,29,ink,320)
  text(c,tr('图纸版本|Revision')+'    R'+String(r.p.version).padStart(2,'0'),671,689,26,ink)
}

export function paintReview(c,{r,tr,blank,feet},phase){
  const base='#0d2030',panel='#102738',rule='#2c495b'
  const shade=c.createLinearGradient(0,0,0,900)
  shade.addColorStop(0,'#243e53');shade.addColorStop(1,'#0e1d2b')
  c.fillStyle=shade;c.fillRect(0,0,1600,900)
  for(let x=0;x<1120;x+=40)line(c,x,82,x,808,'#abcfe418',1)
  for(let y=88;y<808;y+=40)line(c,0,y,1120,y,'#abcfe418',1)
  c.fillStyle=base;c.fillRect(0,0,1600,84);c.fillRect(0,810,1600,90)
  c.fillStyle=panel;c.fillRect(1120,84,480,816)
  line(c,0,84,1600,84,rule);line(c,1120,84,1120,900,rule)
  c.fillStyle=cyan;c.fillRect(29,24,6,36)
  text(c,tr(blank?'组焊工装试装|Fixture fit study':r.source===1?'外协工艺评审|Subcontract review':'机加工工艺评审|Machining review'),56,55,34,cyan,372,650)
  text(c,jobName(r,tr),458,55,34,white,620,650)
  text(c,r.part.id,1156,55,32,white,288,650)
  text(c,'R'+String(r.p.version).padStart(2,'0'),1496,54,28,sub)
  const field=(y,label,value)=>{
    line(c,1155,y-47,1565,y-47,rule)
    text(c,tr(label),1155,y,24,sub,405)
    text(c,value,1155,y+48,32,white,410,600)
  }
  if(blank){
    const pins=r.p.edgeDatum?0:Math.min(2,blank.bores.length)
    text(c,tr('装夹简图 · 俯视|Setup · plan view'),1155,143,28,white,410,600)
    const {xy}=sketch(c,blank.coords.map(([x,y])=>[x,-y]),blank.bores,1360,299,332,208,'#98b7c9','#243e52',panel)
    blank.bores.slice(0,pins).forEach(h=>{
      const [x,y]=xy(h)
      disc(c,x,y,9,cyan);disc(c,x,y,3,panel)
    })
    for(const foot of feet){
      const [x,y]=xy(foot)
      disc(c,x,y,10,base);disc(c,x,y,7,amber)
    }
    disc(c,1170,452,7,amber)
    text(c,tr('压紧点|Clamps'),1190,460,24,white,144)
    if(pins){
      disc(c,1374,452,7,cyan)
      text(c,tr('定位孔|Locators'),1394,460,24,white,180)
    }
    field(544,'定位基准|Location',tr(pins===2?'底面与两孔|Face and two bores':pins?'底面、单孔与侧边|Face, bore and edge':'底面与两边|Face and edges'))
    field(674,'压紧方式|Clamping',tr('四点旋转压紧|Four swing clamps'))
    field(802,'复核重点|Review',tr('压紧点避开孔口与板边|Check hole and edge clearance'))
    const labels=['定位|Locate','压臂转入|Swing in','压紧|Clamp']
    labels.forEach((label,i)=>{
      const x=44+i*294,col=phase===i?cyan:sub
      if(i)line(c,x-92,853,x-24,853,rule,3)
      text(c,'0'+(i+1),x,865,26,col);text(c,tr(label),x+55,866,30,col,149,600)
    })
    text(c,tr('试装预览|Preview'),902,865,26,sub,195)
  }else{
    text(c,tr('工艺过程卡|Process plan'),1155,150,31,white,410,600)
    const route=processRoute(r)
    route.forEach(({name,code},i)=>{
      const y=241+Math.min(76,269/(route.length-1))*i
      text(c,code,1155,y,26,cyan);text(c,tr(name),1226,y,29,white,345)
    })
    field(583,'材料|Material',r.part.material)
    field(736,'复核重点|Review',tr(r.source===1?'材质证明与尺寸报告|Material and dimensions':'加工余量与配合尺寸|Machining stock and fits'))
    text(c,r.part.size+' mm',39,866,32,white,885)
  }
  for(const [x,y,col] of [[47,10,'#ff927a'],[-23,22,'#7fe4b5'],[0,-46,'#79bbff']])line(c,72,740,72+x,740+y,col,4)
}
