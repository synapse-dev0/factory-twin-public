export const STORAGE_KEY='factory-campus-onboarding-v1'

export const onboardingSteps=[
  {id:'layers',title:'切换厂区图层|Switch site layers',desc:'切至工序负荷或物料流向，点击载货 AGV 追溯工单|Switch to Load or Flow, or click a loaded AGV to trace'},
  {id:'office',title:'协调交付与异常|Coordinate delivery & holds',desc:'进入制造办公室试调排产，或在中央会议桌会商异常|Adjust weekly plans or convene an incident meeting in the office'},
  {id:'cell',title:'车间工位模拟|Run work-cell trial',desc:'进入生产工位并打开「参数模拟」体验工艺参数调节|Open a shop work cell and launch Process trial'},
  {id:'map',title:'视角与全厂导航|Views & factory map',desc:'切换车间剖视 / 总平面，或打开「全厂导航」全局跳转|Toggle Cutaway / Site plan or open Factory map'},
  {id:'rd',title:'认识研发中心|Visit R&D center',desc:'点击顶部「前往研发中心」了解上游设计与工程仿真|Click Go to R&D in the header to explore upstream engineering'}
]

export const contextualTips=[
  {id:'overview',anchor:'layers',text:'点左侧切换负荷或物料流向，悬停建筑看实时状态|Switch Load or Flow on the left; hover buildings for live status'},
  {id:'office',anchor:'topLeft',text:'点选四大席位或三维桌台，所有模拟调整均可随时撤销|Pick any console or 3D desk — all trial edits are reversible'},
  {id:'briefing',anchor:'topLeft',text:'右侧任选一条异常议题，中央桌将升起七日双柱对比|Pick an incident on the right to raise 7-day table bars'},
  {id:'cell',anchor:'workCell',text:'点「参数模拟」调参数看耗时与产量变化，本地模拟可随时撤销|Click Trial to tune parameters and check cycle time & output — reversible'},
  {id:'daily',anchor:'topLeft',text:'拖动右侧目标或班组滑条模拟排产，确认前不影响正式排产|Drag sliders on the right to simulate — active plan stays safe'}
]

export function dismissTip(ob,id){
  const cur=ob||emptyOnboarding()
  if(cur.dismissed?.[id])return cur
  const next={...cur,dismissed:{...cur.dismissed,[id]:true}}
  saveOnboarding(next)
  return next
}

export function activeTipFor(state){
  if(!state||state.lab||state.chapter!=null||state.productDesk||state.ncDesk||state.rail||state.track||state.guideOpen||state.campusTour||state.causalToast||state.mxJob||state.floorTask)return null
  let id=null
  if(state.page===0&&!state.top&&!state.flow&&!state.layer)id='overview'
  else if(state.page===2&&state.tab===2&&state.officeDesk<0)id='office'
  else if(state.page===2&&state.tab===2&&state.officeDesk===3&&!state.meeting)id='briefing'
  else if(state.page===3&&state.stage>=0&&!state.pop&&!(state.stage===0&&state.cutJob))id='cell'
  else if(state.page===2&&state.tab===1&&!state.changed)id='daily'
  if(!id||state.onboarding?.dismissed?.[id])return null
  return contextualTips.find(t=>t.id===id)||null
}

export function emptyOnboarding(){
  return {done:{},dismissed:{}}
}

function normalize(raw){
  const done={},dismissed={}
  if(raw&&typeof raw==='object'){
    if(raw.done&&typeof raw.done==='object'){
      for(const step of onboardingSteps){
        if(raw.done[step.id])done[step.id]=true
      }
    }
    if(raw.dismissed&&typeof raw.dismissed==='object'){
      for(const [k,v] of Object.entries(raw.dismissed)){
        if(v)dismissed[k]=true
      }
    }
  }
  return {done,dismissed}
}

export function loadOnboarding(){
  if(typeof localStorage==='undefined')return emptyOnboarding()
  try{
    const text=localStorage.getItem(STORAGE_KEY)
    if(!text)return emptyOnboarding()
    return normalize(JSON.parse(text))
  }catch{
    return emptyOnboarding()
  }
}

export function saveOnboarding(ob){
  if(typeof localStorage==='undefined')return
  try{localStorage.setItem(STORAGE_KEY,JSON.stringify(ob))}catch{}
}

export function clearOnboarding(){
  if(typeof localStorage!=='undefined'){
    try{localStorage.removeItem(STORAGE_KEY)}catch{}
  }
  return emptyOnboarding()
}

export function detectOnboarding(state){
  const ob=state?.onboarding||emptyOnboarding()
  if(!state||state.chapter!=null)return ob
  const hit={},dismiss={}
  if(state.layer===1||state.layer===2||state.passport){hit.layers=true;dismiss.overview=true}
  if(state.page===2&&state.tab===2)dismiss.officeBeacon=true
  if(state.page===2&&state.tab===2&&state.officeDesk>=0)dismiss.office=true
  if(state.meeting){hit.office=true;dismiss.briefing=true}
  if(state.page===2&&state.tab===2&&(state.officeDesk>=0||state.option!==state.appliedOption||state.p!==state.applied))hit.office=true
  if(state.page===2&&state.tab===1&&(state.option!==state.appliedOption||state.p!==state.applied))dismiss.daily=true
  if(state.page===3&&state.stage===2)dismiss.weldBeacon=true
  if(state.page===3&&state.stage>=0&&state.pop){hit.cell=true;dismiss.cell=true}
  if(state.atlas||(state.page===0&&(state.flow||state.top)))hit.map=true
  if(state.lab||state.region?.to===1)hit.rd=true
  let added=false
  const done={...ob.done},dismissed={...ob.dismissed}
  for(const key of Object.keys(hit)){
    if(!done[key]){done[key]=true;added=true}
  }
  for(const key of Object.keys(dismiss)){
    if(!dismissed[key]){dismissed[key]=true;added=true}
  }
  if(!added)return ob
  const next={...ob,done,dismissed}
  saveOnboarding(next)
  return next
}

export function onboardingSummary(ob){
  const done=ob?.done||{}
  const completed=onboardingSteps.filter(s=>done[s.id]).length
  const total=onboardingSteps.length
  const nextStep=onboardingSteps.find(s=>!done[s.id])||null
  return {completed,total,allDone:completed===total,nextStep}
}
