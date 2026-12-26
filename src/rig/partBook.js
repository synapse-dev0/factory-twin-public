// Illustrative engineering breakdown. All dimensions/positions here are in mm.
// A record is a part number. Each placement is a separate, addressable occurrence.
export const idsShort=['TR','UP','LK','LM','MM','UM','SF','DH','KB','WR']
export const stockSteel='Q355B'
export const sourced='外购配套|Purchased'
export const machined='机加工|Machined'
export const cutPlate='板材下料|Plate cutting'
export const standard='标准件|Standard'
const pair=[-1,1]
const series=(n,f)=>Array.from({length:n},(_,i)=>f(i))
const across=(z,f)=>pair.map(s=>f(s*z,s))
const circle=(n,r,y,x=0)=>series(n,i=>[x+r*Math.cos(i*2*Math.PI/n),y,r*Math.sin(i*2*Math.PI/n)])
const spec=(a,b,c)=>a+' × '+b+' × '+c
export const suffix=n=>String(n+1).padStart(2,'0')
export const instanceId=(row,i)=>row.id+'-'+suffix(i)
export function assemblyBook(index,p){
  const rows=[],prefix=idsShort[index]
  let section
  const group=label=>section=label
  function add(label,shape,dims,at,axis='z',material='45',process=machined,extra={}){
    const positions=Array.isArray(at[0])?at:[at]
    const id=prefix+'-'+(extra.code||suffix(rows.length))
    const size=shape==='hex'?'⬡ '+dims[0]+' × '+dims[1]+(dims[2]?' / Ø'+dims[2]:''):shape==='box'||shape==='sheet'?spec(...dims):
      'Ø'+dims[0]+(dims[2]?' / Ø'+dims[2]:'')+' × '+dims[1]
    rows.push({index,id,section,label,shape,dims,size,axis,material,process,positions,qty:positions.length,...extra})
  }
  const box=(name,dims,at,mat=stockSteel,route=sourced)=>add(name,'box',dims,at,'z',mat,route)
  const shaft=(name,dims,at,axis='z',mat='42CrMo',route=machined)=>add(name,'shaft',dims,at,axis,mat,route)
  const bolt=(name,dims,at,axis='z')=>add(name,'hex',name.includes('螺母')?[...dims,Math.round(dims[0]*.73)]:dims,at,axis,'10.9',standard)
  function sheet(code,label,L,B,t,at,axis,angle=0,taper=0,hole=75,diameter=40,material=stockSteel){
    const outline=[[0,0],[L,0],[L-taper,B],[0,B]]
    // The existing mast reference uses the same two link/gusset bores.
    const far={LP:326,GP:270,SC:1360}[code]??L-taper/2-Math.min(120,L/4)
    const holes=[[hole,B/2,diameter/2],[far,B/2,diameter/2]]
    add(label,'sheet',[L,B,t],at,axis,material,cutPlate,{code,angle,outline,holes})
  }
  if(index===0){
    group('底架与回转支承|Frame & bearing')
    box('中央底架|Central frame',[3980,620,2440],[0,780,0])
    shaft('回转内圈|Bearing inner ring',[2200,170,1850],[0,1185,0],'y')
    shaft('回转外圈|Bearing outer ring',[2890,235,2210],[0,1195,0],'y')
    shaft('回转齿圈|Slew gear',[2920,130,1900],[0,1380,0],'y')
    bolt('回转连接螺栓|Bearing bolts',[70,96],circle(36,1335,1493),'y')
    group('行走机构|Travel drive')
    box('履带梁|Track frame',[4470,560,680],across(1540,z=>[0,655,z]))
    for(const [x,title] of [[-2305,'驱动轮|Sprocket'],[2305,'引导轮|Idler']]){
      shaft(title,[1010,740,256],across(1540,z=>[x,620,z]))
    }
    shaft('端轴|End shaft',[248,895],pair.flatMap(x=>across(1540,z=>[2305*x,620,z])))
    shaft('轮毂盖|Hub cap',[540,64],pair.flatMap(x=>across(1985,z=>[2305*x,620,z])))
    bolt('端盖螺栓|Hub bolts',[44,35],pair.flatMap(x=>pair.flatMap(s=>series(10,i=>[2305*x+211*Math.cos(i*Math.PI/5),620+211*Math.sin(i*Math.PI/5),s*2035]))))
    group('履带与支撑|Belt & rollers')
    shaft('支重轮|Track roller',[418,740,98],pair.flatMap(s=>series(9,i=>[(i-4)*461,389,1540*s])))
    shaft('托链轮|Carrier roller',[232,665,70],pair.flatMap(s=>series(7,i=>[(i-3)*660,975,1540*s])))
    const shoes=pair.flatMap(s=>pair.flatMap(k=>[
      ...series(19,i=>[(i-9)*242.5,620+k*566,s*1540]),
      ...series(8,i=>{const a=(i+.5)*Math.PI/8;return [k*(2304+566*Math.sin(a)),620+566*Math.cos(a),s*1540,-k*a]})
    ]))
    box('履带板|Track shoe',[219,96,985],shoes,'35MnB')
    box('防滑筋|Grouser',[69,33,986],shoes.map(([x,y,z,a=0])=>{
      const h=a?64:Math.sign(y-620)*64
      return [x-h*Math.sin(a),y+h*Math.cos(a),z,a]
    }),'35MnB')
  }
  if(index===1){
    group('平台与配重|Deck & ballast')
    box('回转底板|Slew deck',[6020,370,3590],[-690,1720,0])
    box('尾部配重|Counterweight',[1080,1470,3860],[-3450,2260,0],'HT250')
    box('机罩|Engine hood',[2440,1460,3360],[-1770,2510,0])
    box('顶部检修盖|Access cover',[2480,105,2540],[-1780,3293,-220])
    box('散热格栅|Cooling louvre',[1610,26,55],pair.flatMap(s=>series(10,j=>[-1770,2160+83*j,1745*s])),'6061')
    shaft('排气管|Exhaust tube',[208,770,160],[-2280,3600,-890],'y','304')
    group('驾驶室|Operator cab')
    box('驾驶室底座|Cab base',[2030,650,1400],[1100,2150,1220])
    box('前风挡|Windscreen',[24,1550,1280],[2080,3220,1220],'GLASS')
    box('车门玻璃|Side glazing',[1870,1450,22],[[1100,3220,1900],[1100,3220,540]],'GLASS')
    box('门框立柱|Cab pillar',[78,1560,72],[175,762,2050].flatMap(x=>[550,1910].map(z=>[x,3220,z])))
    box('驾驶室顶棚|Roof',[2170,160,1530],[1090,4060,1220])
    box('登车踏板|Access step',[1530,67,254],series(3,j=>[1180,1339+171*j,2150-j*71]))
    box('工作灯|Work lamp',[136,168,276],[[2180,4020,610],[2180,4020,1790]],'LED')
    group('卷扬装置|Winch')
    shaft('卷筒|Winch drum',[1100,675,230],across(416,z=>[-40,2460,z]))
    shaft('卷筒挡板|Drum flange',[1240,70,230],[-790,-42,42,790].map(z=>[-40,2460,z]))
    shaft('卷筒轴|Drum axle',[225,1800],[-40,2460,0])
  }
  if(index===2){
    group('连杆与铰点|Arms & joints')
    box('上连杆|Upper arm',[3850,310,365],across(419,z=>[0,750,z,.85]))
    box('下连杆|Lower arm',[3210,295,365],across(419,z=>[0,-180,z,.61]))
    const ends=[[1280,2196],[-1280,-696],[1315,740],[-1315,-1100]]
    shaft('铰接耳套|Pivot bush',[535,412,256],ends.flatMap(([x,y])=>across(419,z=>[x,y,z])))
    shaft('铰点销轴|Joint pin',[249,1400],ends.map(([x,y])=>[x,y,0]))
    shaft('防松挡圈|Retainer',[332,40,251],ends.flatMap(([x,y])=>across(665,z=>[x,y,z])))
    group('变幅油缸|Lift cylinders')
    shaft('缸筒|Barrel',[330,2350,206],across(858,z=>[-802,-144,z,.97]),'x','27SiMn')
    shaft('活塞杆|Piston rod',[184,2450],across(858,z=>[560,1830,z,.97]),'x')
    shaft('油缸端盖|Gland',[369,167,192],across(858,z=>[-90,900,z,.97]),'x')
    shaft('杆端耳环|Rod eye',[375,315,168],across(858,z=>[1270,2850,z]))
    shaft('耳环销|Clevis pin',[160,436],across(858,z=>[1270,2850,z]))
    bolt('锁紧螺母|Locknut',[211,64],across(1100,z=>[1270,2850,z]))
  }
  if(index>=3&&index<=5){
    const L=[0,0,0,4950,p.length,4300][index]
    group('箱体板件|Box section')
    sheet('SP','侧板|Side plate',L,500,16,across(308,z=>[0,0,z]),'z',90,0,index===4?p.hole:120,50)
    sheet('CP','槽体盖板|Cover plate',L-120,592,16,across(258,x=>[x,0,0]),'x',90,0,96,48)
    sheet('DP','内隔板|Diaphragm',580,450,16,series(4,j=>[0,(j-1.5)*L/5,0]),'y',0,0,84,66)
    group('端部与连接|End connections')
    sheet('EP','端部法兰板|End flange',822,610,32,pair.map(s=>[0,s*(L/2+16),0]),'y',0,0,110,75,'Q460D')
    sheet('LP','连接板|Link plate',600,500,16,across(324,z=>[0,L*.39,z]),'z',0,200,120,78)
    sheet('GP','加强板|Gusset',500,500,16,across(324,z=>[0,-L*.39,z]),'z',0,200,110,72)
    shaft('连接套筒|Joint sleeve',[116,632,78],[-180,.39*L,0])
    bolt('法兰螺栓|Flange bolts',[58,89],pair.flatMap(s=>pair.flatMap(k=>series(4,j=>[-192+j*128,s*(L/2+76),k*348]))),'y')
    group('导轨与检修梯|Guides & access')
    box('导轨基座|Rail base',[126,L,98],across(295,z=>[338,0,z]),'40Cr',machined)
    box('耐磨滑条|Wear strip',[32,L,126],across(295,z=>[417,0,z]),'40Cr',machined)
    bolt('导轨紧固件|Rail screws',[41,35],pair.flatMap(s=>series(8,j=>[448,(j-3.5)*(L-468)/7,295*s])),'x')
    box('爬梯纵梁|Ladder stile',[50,L,44],across(261,z=>[-359,0,z]))
    shaft('爬梯踏棍|Ladder rung',[54,522],series(10,j=>[-359,(j-4.5)*(L-560)/9,0]),'z',stockSteel,sourced)
  }
  if(index===6){
    group('架体与底座|Frame & base')
    sheet('SC','架体侧颊板|Cheek plate',1640,860,16,across(318,z=>[0,0,z]),'z',0,320,290,172)
    sheet('SB','底座连接板|Base plate',1560,745,32,[0,-446,0],'y',0,0,160,76,'Q460D')
    sheet('SG','支撑筋板|Brace',620,440,16,across(334,z=>[-420,-210,z]),'z',0,260,115,64)
    sheet('ST','限位挡板|Keeper',760,280,16,[[0,428,0],[0,-422,0]],'y',0,0,85,36)
    group('主副滑轮|Sheaves')
    for(const [x,r,label] of [[-530,760,'主滑轮|Main sheave'],[540,590,'副滑轮|Auxiliary sheave']]){
      shaft(label,[r,356,220],[x,0,0])
      shaft(label.split('|')[0]+'轮缘|'+label.split('|')[1]+' rim',[r+50,52,220],across(205,z=>[x,0,z]))
    }
    shaft('轴承|Bearing',[220,115,170],[-530,540].flatMap(x=>across(125,z=>[x,0,z])),'z','GCr15',sourced)
    shaft('滑轮轴|Sheave axle',[168,820],[[-530,0,0],[540,0,0]])
    group('轴端锁止|Axle retainers')
    shaft('轴端盖|End cap',[249,38,170],[-530,540].flatMap(x=>across(352,z=>[x,0,z])))
    bolt('轴端螺钉|Cap bolts',[22,32],[-530,540].flatMap(x=>pair.flatMap(s=>series(6,i=>[x+105*Math.cos(i*Math.PI/3),105*Math.sin(i*Math.PI/3),s*387]))))
  }
  if(index===7){
    group('减速箱与输出|Gear housing & spindle')
    box('滑架背板|Guide carriage',[340,2160,1120],[-840,0,0])
    shaft('减速箱体|Gear housing',[1360,780,980],[0,0,0],'y','QT500',sourced)
    shaft('输出套筒|Output sleeve',[690,1760,449],[0,0,0],'y')
    shaft('齿圈|Ring gear',[972,420,703],[0,0,0],'y','20CrMnTi')
    shaft('轴承座|Bearing seat',[1310,202,705],pair.map(s=>[0,499*s,0]),'y')
    shaft('密封环|Seal',[1120,62,703],pair.map(s=>[0,640*s,0]),'y','NBR',sourced)
    bolt('箱盖螺栓|Cover bolts',[68,91],pair.flatMap(s=>circle(16,598,s*645)),'y')
    group('驱动马达|Drive motors')
    shaft('液压马达|Hydraulic motor',[420,560],across(602,z=>[-372,946,z]),'y','HM',sourced)
    shaft('马达端盖|Motor cap',[441,102],across(602,z=>[-372,1277,z]),'y')
    shaft('输入轴|Input shaft',[153,263],across(602,z=>[-372,532,z]),'y')
    shaft('油口接头|Hydraulic fitting',[83,122,45],across(602,z=>[-372,1388,z]),'y','304',standard)
  }
  if(index===8){
    group('钻杆与联接|Kelly bar')
    shaft('外节钻杆|Outer tube',[421,11120,343],[0,7840,0],'y','35CrMo',sourced)
    shaft('内节钻杆|Inner tube',[330,9650,198],[0,6450,0],'y','35CrMo',sourced)
    box('传扭键条|Drive key',[58,8920,36],across(228,z=>[0,8644,z]),'40Cr',machined)
    shaft('提引端盖|Swivel cap',[461,237,130],[0,13520,0],'y')
    shaft('减振环|Buffer ring',[631,210,340],[0,2175,0],'y','NBR',sourced)
    shaft('钻具接头|Bucket adapter',[662,275,271],[0,1890,0],'y')
    group('钻斗与斗齿|Drilling bucket')
    shaft('斗筒|Bucket shell',[1206,1340,1080],[0,902,0],'y',stockSteel,sourced)
    shaft('斗顶盖|Bucket top',[1232,108],[0,1626,0],'y')
    shaft('斗底板|Bucket base',[1260,110],[0,177,0],'y','NM400')
    box('筒体耐磨条|Wear bar',[53,927,58],circle(10,614,903),'NM400')
    shaft('截齿|Pick',[126,211],circle(10,543,16),'y','YG',sourced)
  }
  if(index===9){
    group('卷扬绳组|Wire rope set')
    for(const [s,label] of [[-1,'主卷扬钢丝绳|Main hoist rope'],[1,'副卷扬钢丝绳|Auxiliary rope']])
      add(label,'rope',[50,Math.round(12900+650+1280+2100)],[[0,0,s*390]],'y','6×36',sourced)
    group('绳端连接|Rope terminals')
    shaft('楔形接头|Wedge socket',[155,340,52],across(390,z=>[0,0,z]),'y','35CrMo',sourced)
    shaft('绳端套管|Ferrule',[98,404,51],across(390,z=>[0,400,z]),'y')
    shaft('连接销|Clevis pin',[102,292],across(390,z=>[0,-160,z]))
    shaft('止退垫圈|Lock washer',[161,18,106],pair.flatMap(k=>across(390,z=>[0,-160,z+k*115])))
    bolt('防松螺母|Locknut',[142,76],across(390,z=>[0,-160,z+169]))
  }
  return rows
}
export function plateBook(p){
  return [3,4,5,6].flatMap(i=>assemblyBook(i,p).filter(row=>row.outline))
}
export function assemblies(p){return Array.from({length:10},(_,i)=>assemblyBook(i,p))}
