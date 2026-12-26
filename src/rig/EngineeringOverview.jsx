import React from 'react'
import {IconChevronRight,IconBuildingFactory2,IconPlayerPlayFilled,IconPlayerPauseFilled,IconAdjustmentsHorizontal,IconCheck,IconBox,IconTool,IconCut,IconAssembly,IconClipboardCheck,IconX} from '@tabler/icons-react'
import {departments} from './engineeringFlow'
export const symbols=[IconBox,IconTool,IconCut,IconAssembly,IconClipboardCheck]

// The floor is a department directory. Only the tour has a sequence.
export const departmentInfo=[
  {name:'产品研发|Product R&D',output:'整机设计与图纸|Design & drawings',
    lead:'从整机需求出发，向工艺工装部签发图纸，向项目管理部提交外购要求。|Issue drawings to Process & Tooling and purchase specifications to Project Management.'},
  {name:'工艺工装|Process & Tooling',output:'工艺规划与工装|Routes & fixtures',
    lead:'根据产品图纸编制工艺卡，向套料编程部提供下料要求，向自动化工程部提供工装方案。|Turn drawings into cutting requirements for Nesting and fixture plans for Automation.'},
  {name:'套料编程|Nesting',output:'排样与切割校验|Layouts & toolpaths',
    lead:'按研发图纸和工艺要求提前试排。收到生产需求后，按材质和板厚跨产品混排，向制造办公室回传切割程序。|Trial drawings before production. Combine compatible orders across products and return programs to the plant office.'},
  {name:'自动化工程|Automation',output:'机器人仿真与节拍|Robots & cycles',
    lead:'根据工艺与工装方案模拟机器人动作，检查焊枪与夹具是否碰撞，向项目管理部提交验证报告。按制造办公室反馈优化工位节拍。|Review tool paths with Project Management and improve cycle times for the plant office.'},
  {name:'项目管理|Project Management',output:'联合评审与发布|Review & release',
    lead:'协调项目进度和工程变更，组织联合评审，向制造办公室发送试制要求并复核工厂回报。|Coordinate changes, review milestones and follow pilot results with the plant office.'}
]
export const officeRole='制造办公室接收工程文件，按生产计划发起下料工单，收到切割程序后组织现场派工。|The plant office receives releases, issues plate orders and dispatches the returned programs.'
export const overviewTitle='五个部门协同完成整机研发，支持工厂生产计划。选择部门，或从工程导览开始。|Five teams develop machines and support production. Select a team or start the guided tour.'
const shortNames=['研发|R&D','工艺|Process','套料|Nesting','自动化|Robots','项目|PM','工厂|Plant']
export function roleEvents(i,inspect){
  return {
    onPointerEnter:e=>{if(e.pointerType!=='touch')inspect(i)},
    onPointerLeave:()=>inspect(-1),onFocus:()=>inspect(i),onBlur:()=>inspect(-1)
  }
}
export function BusinessRoute({tr,lit,plant,tour,playOverview,stopOverview,inspect,navigate,progress}){
  const action=tr(tour?.playing?'暂停导览|Pause tour':tour?'继续导览|Resume tour':'工程导览|Guided tour')
  const exit=tr('退出导览，返回楼层全景|End tour and return to floor overview')
  function entry(i){
    const department=tr(i===5?'工厂 · 制造办公室|Factory · Plant office':departments[i])
    return {...inspect?roleEvents(i,inspect):{},title:department,onClick:()=>navigate(i)}
  }
  return <div className="rdRoute" role="group" aria-label={tr('部门与工厂协同|Departments and plant')}>
    <div className="rdTourControls">
      <button className="rdPlay" ref={progress} aria-label={action} title={action} onClick={playOverview}>
        <span className="rdPlayRing">{tour?.playing?<IconPlayerPauseFilled/>:<IconPlayerPlayFilled/>}</span>
        <b>{action}</b>
      </button>
      {tour&&<button className="rdEnd" aria-label={exit} title={exit} onClick={stopOverview}><IconX/></button>}
    </div>
    <div className="rdTeams">
      {departmentInfo.map((d,i)=>{
        const Icon=symbols[i],litUp=lit.includes(i)
        return <button key={i} {...entry(i)} aria-label={tr(departments[i])+' · '+tr(d.output)}
          className={'rdNode'+(litUp?' lit':'')} aria-current={litUp?'true':undefined}>
          <Icon/><span><b>{tr(d.name)}</b><b className="rdShort">{tr(shortNames[i])}</b><small>{tr(d.output)}</small></span>
        </button>
      })}
    </div>
    <button {...entry(5)} aria-label={tr('前往制造办公室|Go to plant office')} aria-current={plant?'true':undefined}
      className={'rdDelivery'+(plant?' lit':'')}><IconBuildingFactory2/><span><b>{tr('制造办公室|Plant office')}</b>
      <b className="rdShort">{tr(shortNames[5])}</b><small>{tr('工单与现场派工|Orders & dispatch')}</small></span></button>
  </div>
}
export function SceneSettings({s,tr,set}){
  const label=tr('场景设置|Scene settings')
  const motion=tr('模型自转与人员活动|Turntables and staff motion')
  const auto=tr('空闲 5 秒后播放导览|Start tour after 5 s idle')
  return <>
    <button popoverTarget="rdSettings" title={label} aria-label={label}><IconAdjustmentsHorizontal/></button>
    <div id="rdSettings" popover="auto" className="rdSettings">
      <b>{label}</b>
      <button aria-pressed={s.autoMotion} onClick={()=>set({autoMotion:!s.autoMotion})}>{motion}<IconCheck/></button>
      <button disabled={s.reducedMotion} aria-pressed={!s.reducedMotion&&s.autoTour!==false} onClick={()=>set({autoTour:s.autoTour===false})}>{auto}<IconCheck/></button>
      {s.reducedMotion&&<small>{tr('系统已开启减少动态效果|Reduced motion is enabled')}</small>}
    </div>
  </>
}
const designInputs=[
  '钻孔直径、钻孔深度与运输尺寸|Drilling diameter, depth and transport dimensions',
  '作业半径、通过宽度与机尾回转空间|Working radius, access width and tail clearance',
  '挖掘深度、铲斗容量与举升能力|Digging depth, bucket capacity and lift capacity'
]
// Each row pairs the source of an assignment with the team receiving its output.
// Visiting a recipient never approves a drawing, releases a batch or signs a task.
const roles=[
  ['设计流程与成果|Design workflow',[
    ['整机需求与设计变更|Machine requirements and design changes',1,'交付整机配置、零部件图纸与设计物料清单|Deliver the machine configuration, drawings and design BOM'],
    ['外购件选型与供货规格|Purchased part specifications',4,'核对后的外购技术要求|Verified purchasing requirements']
  ]],
  ['工艺流程与成果|Process workflow and deliverables',[
    ['产品研发部 · 自制板件图纸|Product R&D · Plate drawings',2,'下料工艺卡、毛坯尺寸与预孔要求|Cutting card, blank sizes and pilot holes'],
    ['产品研发部 · 焊接结构图|Product R&D · Weldment drawings',3,'装夹基准、工装方案与焊接顺序|Locating datums, fixtures and weld sequence'],
    ['产品研发部 · 外协与机加工图纸|Product R&D · Subcontract and machining drawings',4,'加工与检验要求，提交联合评审|Manufacturing and inspection requirements']
  ]],
  null, // NestingIntake pairs each input with its own destination.
  ['仿真验证与交付|Simulation and handoff',[
    ['制造办公室 · 焊接工位改善|Plant office · Welding request',5,'比选双机分工和输送时序，回传节拍与试运行方案|Compare cell timings and return a trial plan'],
    ['工艺工装部 · 工艺路线与工装方案|Process & Tooling · Routing and fixtures',4,'模拟机器人动作，检查焊枪与夹具是否碰撞，交付机器人程序、干涉报告与工位节拍|Robot programs, collision checks and line cycle times']
  ]],
  ['项目协同与交付|Coordination and delivery',[
    ['工程变更 · 零部件或供货规格调整|Change · Part or supplier revision',1,'分派影响核查任务，收集各专业验证结果|Collect checks from each engineering team'],
    ['车间试制 · 首件检验记录|Pilot · Inspection result',0,'超限时发起整改，合格后复核量产准备条件|Resolve issues or confirm readiness'],
    ['产品研发部与工艺工装部 · 图纸、工艺及外购要求|R&D and Tooling · Drawings, process and purchase specifications',5,'联合评审通过后发布工程文件，供工厂齐套与排产|Release approved files to plan kits and production']
  ]]
]
export function DepartmentRole({tr,k,navigate,model,trial}){
  const [heading,rows]=roles[k]
  return <section className="rdRole rdDesignFlow">
    <h3>{tr(heading)}</h3>
    <div className="rdHandoffHead"><span>{tr('任务来源|Task source')}</span><span>{tr('接收部门|Recipient')}</span></div>
    <ul>{rows.map(([source,i,result],j)=>{
      const name=tr(i===5?'制造办公室|Plant office':departments[i])
      return <li key={i} className={k===3&&trial===(j===1)?'rdActivePath':''}>
        <div className="rdHandoff">
          <span>{tr(source)}</span>
          <button onClick={()=>navigate(i)} title={tr('前往|Go to')+' '+name} aria-label={tr('前往|Go to')+' '+name}>
            {name}<IconChevronRight/>
          </button>
        </div>
        {k===4&&j===2&&<small>{tr('套料编程部与自动化工程部 · 按需提供试排和机器人仿真报告|Nesting and Automation · Layout and robot studies where required')}</small>}
        {k===0&&j===0&&<small>{tr(designInputs[model])}</small>}
        <p>{tr(result)}</p>
      </li>
    })}</ul>
  </section>
}
