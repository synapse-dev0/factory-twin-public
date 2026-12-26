import {layoutKey,validate as inspectLayout} from './plateNesting.js'
export {inspectLayout}
import {locked} from './batchOrders.js'
import {codes,solve} from './engineeringBatch.js'

export const departments=['产品研发部|Product R&D','工艺工装部|Process & Tooling','套料编程部|Nesting & Cutting','自动化工程部|Automation','项目管理部|Project Management']
export const documents=['物料清单|BOM','工艺卡|Routing','排样与切割程序|Nests & NC','焊接验证记录|Weld review','制造方案|Release']
export const routeOf=record=>record.coversFirst?[2,3,0,1]:[0,1,2,3]
export const sequenceOf=record=>record.coversFirst?'盖板先切|Covers first':'侧板先切|Walls first'
export const layoutOf=record=>record.separate?'分单排版|Separate':'联合排版|Combined'
export const dedicatedJobs=record=>codes.filter((_,i)=>record.dedicated&(1<<i)).join(' · ')
const settings=e=>({width:e.width,rules:e.rules||0,fill:e.fill||0,dedicated:e.dedicated||0,coversFirst:!!e.coversFirst,firstCheck:!!e.firstCheck,separate:!!e.separate,priority:!!e.priority})
export function isSent(e){
  if(!e.release)return false
  const a=settings(e),b=settings(e.release)
  return Object.keys(a).every(key=>a[key]===b[key])&&
    (a.separate||!e.nestRows||layoutKey(e.nestRows)===layoutKey(e.release.rows))
}
export const approved=e=>isSent(e)?4:e.approved??(e.release?2:0)
export const revision=e=>(e.release?.number||0)+(isSent(e)?0:1)
export function rowsFor(e,plan){
  if(!e.separate&&e.nestRows)return e.nestRows
  const study=plan||solve(e.width,e.dedicated,false,e.fill,e.rules)
  return e.separate?study.base:study.best
}
export const releasedRows=r=>r.rows||rowsFor(r)

function logged(e,action,stage){
  const entry={action,stage,number:revision(e),...settings(e)}
  return {...e,log:[entry,...(e.log||[])].slice(0,12)}
}
// UI focus, scrubbing, comparing layouts and the tour never sign off work.
export function changePlan(e,patch,source='edit'){
  const next={...e,...patch}
  const a=settings(e),b=settings(next)
  if(!('nestRows' in patch)&&(a.width!==b.width||a.rules!==b.rules||a.fill!==b.fill||a.dedicated!==b.dedicated||a.separate!==b.separate)){
    const issue=e.release
    next.nestRows=!b.separate&&issue&&!issue.separate&&issue.width===b.width&&(issue.rules||0)===b.rules&&(issue.fill||0)===b.fill&&(issue.dedicated||0)===b.dedicated?issue.rows:null
  }
  const owner={rules:2,fill:2,nestRows:2,dedicated:2,coversFirst:2,firstCheck:1,width:2,separate:2,priority:4}
  const affected=Object.keys(a).filter(k=>a[k]!==b[k])
  if(!affected.length&&'nestRows' in patch&&!next.separate&&layoutKey(rowsFor(e))!==layoutKey(rowsFor(next)))affected.push('nestRows')
  if(!affected.length)return e
  const stage=Math.min(...affected.map(k=>owner[k]))
  next.approved=isSent(next)?4:Math.min(approved(e),stage)
  next.weldReady=isSent(next)||stage>=2&&signed(e,3)
  next.feedback=isSent(next)?null:source==='stock'?'stock':e.feedback
  return logged(next,source==='stock'?source:affected[0],stage)
}
// The process plan feeds two independent teams. Nesting changes do not
// invalidate a robot study when the frame geometry and fixture are unchanged.
export function signed(e,k){
  if(k===4)return isSent(e)
  if(k===3)return approved(e)>=4||approved(e)>=2&&!!e.weldReady
  return approved(e)>k
}
export function waitingFor(e,k){
  const needs=[[],[0],[1],[1],[2,3]][k]
  return needs.filter(i=>!signed(e,i))
}
export function handoff(e,stage){
  if(!Number.isInteger(stage)||stage<0||stage>3||signed(e,stage)||waitingFor(e,stage).length)return e
  if(stage===2&&!inspectLayout(rowsFor(e),e).ok)return e
  const feedback=(stage===2&&e.feedback==='stock'||stage===e.feedback)?null:e.feedback
  const weldReady=stage===3||signed(e,3)
  const ncReady=stage===2||signed(e,2)
  const level=stage<2?stage+1:ncReady?(weldReady?4:3):2
  return logged({...e,approved:level,weldReady,feedback},'handoff',stage)
}
export function requestRevision(e,stage){
  if(isSent(e)||approved(e)!==4||![0,1,2,3].includes(stage))return e
  return logged({...e,approved:stage,weldReady:stage===2,feedback:stage},'return',stage)
}
export function publishPlan(e){
  if(locked(e)||isSent(e)||approved(e)!==4)return e
  const rows=rowsFor(e)
  if(!inspectLayout(rows,e).ok)return e
  const release={...settings(e),number:revision(e),rows}
  return logged({...e,release,applied:null,approved:4,feedback:null},'send',4)
}
export function applyQueue(e,priority){
  if(locked(e)||!e.release||e.mxRun?.release.number===e.release.number||e.applied?.priority===priority)return e
  const item={...settings(e.release),number:e.release.number,stage:5,action:'schedule',priority}
  return {...e,applied:{priority},log:[item,...(e.log||[])].slice(0,12)}
}
