import {departments,documents,rowsFor,layoutOf} from './engineeringFlow.js'
import {boardNo} from './engineeringBatch.js'

export const stops=[...departments,'制造办公室|Plant office']
export const transferDuration=4000
const names={assessment:'产能与交期预评估|Capacity forecast',adopt:'试排回执|Trial receipt',send:'制造方案|Release',return:'评审退回|Rework',schedule:'排产回执|Schedule',stock:'板幅变更|Stock change',program:'刀路方案|Cut plan',accept:'接收回执|Receipt'}
function leg(event){
  if(event.action==='engineering'){
    const {from,to,back,code,number}=event
    return {...event,kind:back?'back':from===5||to===5?'remote':'local',key:[code,number,from,to,event.label].join('/')}
  }
  const {action,stage,number,width,priority}=event
  const pair=({assessment:[4,5],adopt:[5,4],return:[4,stage],stock:[5,2],send:[4,5],schedule:[5,4],program:[2,5],accept:[5,2]})[action]||[stage,stage===2?4:stage+1]
  const [from,to]=pair
  const count=action==='send'||action==='handoff'?rowsFor(event).length:0
  const label=names[action]||documents[stage]
  const detail={
    return:documents[stage],stock:width*6+' × 1080 mm',send:count+' 份程序 · 待排产|'+count+' programs · pending',
    schedule:priority?'已优先安排订单 C|C scheduled first':'已按原始顺序排产|Original queue applied',
    program:event.part,accept:event.part,assessment:event.part,adopt:event.part
  }[action]||['6 套 · 24 块板件|6 kits · 24 plates',event.firstCheck?'工艺卡 · 首件确认|Route · First-piece hold':'工艺卡 · 常规检验|Route · Standard checks',
    layoutOf(event).split('|')[0]+' · '+count+' 张|'+layoutOf(event).split('|')[1]+' · '+count+' sheets',
    '左右梁 · 双侧焊缝|Left and right frames · Dual seams'][stage]
  return {from,to,label,detail,number,action,kind:action==='return'||action==='stock'?'back':from===5||to===5?'remote':'local',
    key:[action,from,to,number,width,event.part,event.firstCheck,event.dedicated,event.coversFirst,event.separate,priority].join('/')}
}
// Only signed handoffs and messages sent between the sites are replayable.
export function floorTransfers(e){
  return (e.log||[]).filter(item=>item.action==='engineering'||item.action==='handoff'||Object.hasOwn(names,item.action)).reverse().flatMap(item=>{
    const path=leg(item)
    return item.action==='handoff'&&item.stage===1?[path,{...path,to:3,key:path.key+'/weld',detail:'装夹基准与焊缝要求|Fixture datum and weld requirements'}]:[path]
  })
}
export const packetCode=packet=>(packet.code||(['assessment','adopt'].includes(packet.action)?'7D':packet.action==='program'||packet.action==='accept'?'NC':'MX-03'))+' / R'+boardNo(packet.number-1)
