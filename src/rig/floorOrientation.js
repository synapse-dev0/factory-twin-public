// A single pass after arrival. Reading a department, dragging or starting work
// leaves control with the visitor. No engineering state enters this clock.
export const idleDelay=5000
export const phaseMs=5400
export const links=[[1,4],[0,2,3,4],[1,4],[1,4],[0,1,2,3],[2,4]]
export function waitForIdle(start,win=window,doc=document){
  let id
  function arm(){
    clearTimeout(id)
    if(!doc.hidden)id=setTimeout(start,idleDelay)
  }
  arm()
  win.addEventListener('pointermove',arm,{passive:true})
  doc.addEventListener('visibilitychange',arm)
  return ()=>{
    clearTimeout(id)
    win.removeEventListener('pointermove',arm)
    doc.removeEventListener('visibilitychange',arm)
  }
}

// Advance the same clock for the projected objects and the highlighted
// department. Only phase changes require a React render.
export function playPhases(clock,count,change,doc=document){
  let last=performance.now()
  function reset(){last=performance.now()}
  function tick(){
    const now=performance.now()
    if(!doc.hidden){
      clock.elapsed+=now-last
      if(clock.elapsed>=phaseMs){
        clock.elapsed=0
        clock.index++
        change(clock.index<count?clock.index:null)
      }
    }
    last=now
  }
  doc.addEventListener('visibilitychange',reset)
  const id=setInterval(tick,40)
  return ()=>{clearInterval(id);doc.removeEventListener('visibilitychange',reset)}
}

// The same stops drive the camera, desk lights, transfer strokes and narration.
// A tour samples a plan. It never issues a work order or changes a sign-off.
export const overviewSteps=[
  {desks:[0],paths:[[0,1]],line:'产品研发部根据整机需求签发图纸，外购技术要求可直接提交联合评审。|Product R&D issues drawings. Purchase specifications go directly to review.'},
  {desks:[1],paths:[[1,2],[1,3]],line:'工艺工装部确定下料尺寸和工装方案，分别交给编程和自动化工程师。|Process & Tooling supplies cutting dimensions to Nesting and fixture plans to Automation.'},
  {desks:[2,3],paths:[[2,4],[3,4]],line:'自制件可并行验证。套料编程部按图试排，自动化工程部检查机器人路径与节拍。|For in-house parts, nesting trials and robot path checks can run in parallel.'},
  {desks:[4],paths:[[4,5]],line:'项目管理部汇总图纸、工艺和验证结果，组织联合评审。|Project Management brings drawings, process plans and verification results to joint review.'},
  {desks:[],gate:'release',line:'制造办公室接收评审通过的工程文件，安排齐套与生产计划。|The plant office receives approved files and plans kits and production.'},
  {desks:[],gate:'orders',production:true,paths:[[5,2]],line:'工厂按生产计划向套料编程部发出下料工单，沿用已发布的图纸和工艺。|The plant sends plate orders to Nesting against the released drawings and process plans.'},
  {desks:[2],production:true,screen:'nest',line:'套料编程部按材质和板厚分组，在同一张钢板上混排不同工单的零件。|Nesting groups compatible orders by grade and thickness and nests their parts together.'},
  {desks:[2],production:true,screen:'cut',line:'按同一张套料图编排刀路，仿真检查预孔、外轮廓与切割顺序。|Simulate the programmed sheet to check pilot holes, contours and cut order.'},
  {desks:[],gate:'return',production:true,paths:[[2,5]],line:'校验后将套料图、程序和预计工时交回制造办公室，由工厂派工并按板报工。|The plant uses verified layouts, programs and time estimates to dispatch and report each sheet.'}
]
