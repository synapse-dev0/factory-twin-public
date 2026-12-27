// Only learning preferences are persisted. No drawing, project or order data.
export const learningKey='factory-twin.rd.explore.v1'
export const lessons=[
  {goal:'定位一个零件|Find a part',role:'整机与图纸|Machine and drawings',
    start:'打开产品设计工作台，试着从整机找到一个零件。|Open the design workbench and find a part on the machine.',
    hint:'在物料清单中展开一个总成，查看它包含哪些零件。|Expand an assembly in the BOM to see its parts.',
    result:'模型已定位。右侧可查看设计参数，图纸交给工艺工装部。|The part is in focus. Its drawing informs process planning.'},
  {goal:'检查工艺方案|Check a process plan',role:'加工路线与工装|Routing and tooling',
    start:'打开工艺与工装工作台，看看图纸如何变成加工步骤。|Open the workbench to see how a drawing becomes a route.',
    hint:'点「方案验证」，检查工序、装夹和检验要求。|Choose Validation to check operations, clamping and inspections.',
    result:'下料尺寸用于套料，装夹方案用于机器人验证。|Nesting uses blank sizes. Robot studies use the fixture plan.'},
  {goal:'试一次智能套料|Try automatic nesting',role:'排样与切割|Nesting and cutting',
    start:'选择同材质、同板厚的工单，打开工作台模拟排样。|Choose orders of the same grade and thickness, then open the workbench.',
    hint:'点「组合寻优」，观察零件重排和材料利用率。|Start Optimize layout to see placement and yield change.',
    result:'模拟排样可比较用料。正式切割程序需校验后再交制造办公室。|Compare yield here. Verify the program before sending it to the plant.'},
  {goal:'验证机器人动作|Check robot motion',role:'动作轨迹与耗时|Robot paths and timing',
    start:'打开自动化工程工作台，查看机器人与工装的配合。|Open the workbench to see the robots interact with the fixture.',
    hint:'点击验证按钮，检查焊枪避让和工作站耗时。|Run validation to check torch clearance and cycle time.',
    result:'仿真用于发现干涉和等待，实际耗时以车间试运行为准。|Simulation reveals collisions and waiting. A shop trial confirms timing.'},
  {goal:'比较交付方案|Compare delivery plans',role:'工程变更与试制|Changes and pilots',
    start:'打开项目管理工作台，看看哪些工作会影响交付。|Open the project workbench to see what affects delivery.',
    hint:'选择「AI 协调」，比较完工日期和追加成本。|Select AI plans to compare finish dates and added costs.',
    result:'方案只供比较。通过评审后，制造办公室才能安排试制。|These are estimates. Review is required before the plant schedules a pilot.'}
]
const clean=x=>({done:Number.isInteger(x?.done)?x.done&31:0,hidden:Number.isInteger(x?.hidden)?x.hidden&1023:0,muted:x?.muted===true})
export function loadLearning(){
  try{return clean(JSON.parse(localStorage.getItem(learningKey)))}catch{return clean()}
}
export function saveLearning(state){
  try{localStorage.setItem(learningKey,JSON.stringify(clean(state)))}catch{/* Session only. */}
}
export function progressOf(state){
  const next=lessons.findIndex((_,i)=>!(state.done&(1<<i)))
  const count=lessons.filter((_,i)=>state.done&(1<<i)).length
  return {next,count,total:lessons.length}
}
export function learn(state,type,id){
  if(type==='reset')return clean()
  if(type==='mute')return {...state,muted:!state.muted,receipt:null}
  if(type==='clear')return state.receipt?{...state,receipt:null}:state
  if(!Number.isInteger(id)||id<0||id>=lessons.length)return state
  const bit=1<<id
  if(type==='again')return {...state,hidden:state.hidden&~(bit|(bit<<5)),repeat:id,receipt:null}
  if(type==='hide'||type==='skip')return {...state,hidden:state.hidden|(type==='hide'?bit:bit<<5),receipt:null}
  if(type!=='done'||(state.done&bit)&&state.repeat!==id)return state
  return {...state,done:state.done|bit,repeat:null,receipt:state.muted||state.hidden&(bit<<5)?null:{id}}
}
export function cueFor(state,id,bench){
  if(!lessons[id]||state.muted)return null
  if(bench&&state.receipt?.id===id)return 'result'
  if(state.done&(1<<id)&&state.repeat!==id)return null
  return state.hidden&(1<<(id+(bench?5:0)))?null:bench?'hint':'start'
}
