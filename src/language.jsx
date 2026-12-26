import {createContext,useContext,useEffect,useState} from 'react'
import {stages,history,statusText} from './data'
import {chapters} from './chapters'
const terms={
  'Digital Twin':'数字孪生','Overview':'工厂总览','Equipment':'设备管理','Production':'生产概况','Load history':'负载回放',
  'Simulation':'模拟运行','About this simulation':'关于仿真','About':'关于','Fullscreen':'全屏','Exit fullscreen':'退出全屏',
  'Exterior':'厂房外景','Plant':'车间全景','Flow':'工艺流向','District':'周边园区','Open plant':'进入车间',
  'Factory exterior':'厂房外景','Pump truck plant':'混凝土泵车制造工厂','Concrete pump truck':'混凝土泵车',
  'Production line':'生产线','Operations':'运行记录','Simulated load':'模拟负载','Industrial district':'周边园区',
  'Process flow':'生产流程','Bay load':'车间负载','Drag to orbit　 /　 Scroll to zoom':'拖动旋转　 /　 滚轮缩放',
  'Process labels':'工序标记','3D view':'三维视角','Top view':'俯视','Zoom in':'放大','Zoom out':'缩小','Reset view':'重置视角',
  'Play all':'全程演示','Details':'工序详情','Close details':'关闭详情','Hide':'收起','Projection':'整车投影',
  'Auto':'自动联动','Hologram':'整车全息','Exploded':'爆炸分解','Part trace':'套料追踪','Hide projection':'收起整车投影',
  'Show projection':'显示整车投影','Separation':'分解比例','Assembly separation':'总成分解比例','Trace part':'追踪板件',
  'Illustrative':'示意','Assembly group':'总成选择','Chassis & cab':'底盘与驾驶室','Pump unit':'泵送单元','Outriggers':'支腿',
  'Turntable':'回转平台','Boom':'臂架','Delivery line':'输送管路','Gusset':'加强板','Side plate':'侧板','Link plate':'连接板',
  'Interactive pump truck production line':'泵车制造交互场景','Linked truck model':'联动整车模型',
  'Drag to rotate or select a component':'拖动旋转，点击选择部件','Pause':'暂停','Play':'播放','Choose step':'选择步骤',
  'Step':'步骤','Playback speed':'播放速度','Replay stage':'重播工序','Auto-next':'连续播放','Progress':'播放进度',
  'Search equipment':'搜索设备','Search by name or ID':'输入设备名称或编号','Clear search':'清空搜索','All':'全部',
  'No matching equipment':'未找到匹配设备','Clear filters':'清空筛选','assets':'台设备','Output':'产出','units':'台','Target':'目标产量',
  'First pass yield':'一次合格率','Today':'今日','Recent activity':'近期动态','View all':'查看全部','Equipment details':'设备详情',
  'Process details':'工序详情','Process':'工序','Status':'状态','Load':'负载','Input':'输入','Process steps':'工艺步骤',
  'Parameters':'工艺参数','Simulated':'模拟值','About the simulation':'关于仿真','Close':'关闭','Close panel':'关闭面板',
  'Concrete pump truck manufacturing':'混凝土泵车制造','Equipment status':'设备状态','Assets':'设备总数',
  'Date range':'时间范围','Last 12 hours':'近 12 小时','Last 7 days':'近 7 天','Actual':'实际产量','Event log':'事件记录',
  'Load period':'负载周期','Pause history':'暂停回放','Replay history':'播放负载历史','Last':'近','h':'小时','Expand':'展开',
  'Collapse':'折叠','Time':'时间','Event':'事件','Sample time':'采样时间','2.4 m/min':'2.4 米/分钟','16 mm':'16 毫米',
  '0.6 mm':'0.6 毫米','132 s':'132 秒','48 min':'48 分钟','126 kW':'126 千瓦','268 A':'268 安',
  'Follow six stages from steel nesting to final assembly. Select a profile on the sheet or a component on the truck to trace its mounting position. Auto links the projection to the current step.':'从钢板套料到整车总装，共有六道工序。点选钢板轮廓或整车部件即可追踪安装位置。选择自动联动后，投影会跟随当前步骤更新。',
  'District shows the building envelope. Flow shows the sequence of handoffs. In Load history, drag the time marker to compare all six bays. Drag to orbit, scroll to zoom and right-drag to pan. Use the timeline to review a step or choose Play all to follow the full line.':'在外景中选择任一工序，镜头会从厂房外推进至作业设备。拖动旋转，滚轮缩放，右键平移。工艺流向展示工序交接，负载回放可对比六个车间的历史数据。选择全程演示可连续观看所有工序。',
  'The layout, dimensions, parts and cycle times are illustrative. Operating values are simulated. This model has no connection to live equipment.':'场景布局、尺寸、零部件及工时均为示意。运行参数采用模拟数据，未连接现场设备。'
}
const cn=[
 ['智能套料','零件订单与钢板规格','钢板套料图','打开套料试算，比较不同间距、边距和朝向下的整幅余料。应用排版后，切割头沿选中板件的孔位和外轮廓运行。','匹配订单和库存钢板|旋转并排列六个零件轮廓|校核间距与切割路径','零件轮廓|板件种类','套料工作站|排版服务器|板材立体库','钢板上料|预留间距|比较顺排|轮廓套排|复核余料'],
 ['数控切割','钢板与切割路径','切割成形的板件','先切内孔可借助周围板材保持工件定位，再沿外轮廓切割。吸盘提起成形板件，将工件与余料分离。','对准钢板和切割头|先切内孔再切外轮廓|提取零件并分拣余料','切割速度|板材厚度','数控切割机|自动下料机|钢板上料机','切割头定位|切割双孔|切割外轮廓|提取板件'],
 ['AGV 转运','托盘与转运指令','工件送达下一工位','AGV 与辊道对接，接收装有侧板的托盘，再沿通道运至下一工位。','匹配托盘与工单|调度车辆沿通道行驶|卸载并确认交接','转运时间|准时送达率','自动导引车|辊道输送机|缓存料架','对接辊道|装载托盘|转运板件|到站卸载'],
 ['机器人焊接','转台零件与焊接程序','焊接转台底座','变位机带动夹紧的底座旋转，两台机器人从相对位置沿接缝施焊。完成后扫描焊缝。','定位并夹紧转台|双枪对位并环焊|扫描焊缝','焊接电流|焊缝偏差','焊接机器人|焊接变位机|焊缝扫描仪','夹紧工件|双枪对位|旋转环焊|焊缝检测'],
 ['喷涂固化','检验合格的钢结构件','固化后的结构件','工件通过喷房时，双机械臂同步喷涂。辊道随后将工件送入固化炉。','清洁并装载工件|双侧同步喷涂|固化并检查涂层','炉内温度|加热功率','喷涂机器人|固化炉|排风机','工件上料|双侧喷涂|输送入炉|涂层固化'],
 ['整车总装','底盘、泵送单元、回转平台与臂架','混凝土泵车','安装回转平台，吊装折叠臂架并连接输送管路。整车通过检测后驶出工位。','定位底盘和泵送单元|安装转台、臂架和管路|整车检测与放行','总装节拍|本班产量','桥式起重机|总装输送线|整车检测台','底盘和泵送单元定位|安装回转平台|吊装臂架和管路|整车检测与放行']
]
function register(keys,values){
  const words=values.split('|')
  keys.forEach((key,i)=>terms[key]=words[i])
}
stages.forEach((s,i)=>{
  const [name,input,out,text,steps,metrics,devices,actions]=cn[i]
  Object.assign(terms,{[s.name]:name,[s.input]:input,[s.out]:out,[s.text]:text})
  register(s.steps,steps);register(s.metrics.map(m=>m[0]),metrics)
  register(s.devices,devices);register(chapters[i][2],actions)
})
register(statusText,'运行中|待机|检修')
register(history.map(e=>e[1]),'整车检测放行|托盘送达焊接区|扫描仪计划检修|套料图已发送至切割机|固化周期结束|板件等待转运|转台焊接完成|托盘返回缓存区|喷涂完成|臂架安装完成')
export const deviceInfo=[
 '根据待生产订单生成切割方案。','计算板材利用率并检查零件间距。','按钢材牌号和厚度取料。','沿规划路径完成切割。','将切下的板件移出切割台。','向切割台输送原板。','在工位间运送托盘。','在小车与工位间移交零件。','暂存待转运的零件。','沿接缝引导焊枪。','夹持并旋转工件。','检查焊缝位置与连续性。','沿编程路径喷涂。','在固化阶段调节加热功率。','维持炉内空气循环。','吊装回转平台和臂架。','定位进入总装工位的底盘。','检查整车功能并记录结果。'
]
const Language=createContext(null)
export const useLanguage=()=>useContext(Language)
const translate=key=>typeof key==='string'&&Object.hasOwn(terms,key.trim())?key.replace(key.trim(),terms[key.trim()]):key
const original=x=>x
export function LanguageProvider({children}){
  const [zh,setZh]=useState(()=>{try{return localStorage.getItem('pump.locale')!=='en'}catch{return true}})
  useEffect(()=>{
    document.documentElement.lang=zh?'zh-CN':'en'
    document.title=zh?'混凝土泵车制造数字孪生':'Pump Truck Manufacturing'
    try{localStorage.setItem('pump.locale',zh?'zh':'en')}catch{}
  },[zh])
  return <Language.Provider value={{zh,t:zh?translate:original,toggle:()=>setZh(v=>!v)}}>{children}</Language.Provider>
}
