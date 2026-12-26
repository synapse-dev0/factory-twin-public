import {WHOLE,parts,breakpoints} from './simulation.js'
import {evaluateWeek,lotInfo,codeOf} from './horizon.js'

// Keep the order fixed across the two trials. A new investigation starts
// from the actual configuration visible in the factory, including local edits.
export const interventions=[1,2]
export function checkOrder(week,unit){
  const due=week.days.length
  const lots=parts.map((_,i)=>lotInfo(week,unit,i,due))
  return {
    ready:lots.filter(l=>l.ready<=due).length,
    fitted:lots[0].finish,
    missing:lots.filter(l=>l.ready>due),
    clearedOn:week.days.find(d=>d.assembled>=week.total)?.d,
    end:week.days.at(-1)
  }
}
export function investigation(week,option,p){
  const unit=week.firstRisk??Math.min(week.total,week.output+1)
  const before=checkOrder(week,unit)
  const choices={
    1:{...option,vehicle:option.vehicle+1},
    2:{...option,extra:option.extra+1}
  }
  const accessible=interventions.filter(i=>i===1?week.vehicles<4:week.teams<4)
  // A drive delay, assembly ceiling or other shortage must not open a
  // scripted welding diagnosis.
  const welding=week.gap>0&&!(week.hold&&week.hold.unit===unit)&&week.issue===4&&before.end.waiting>0&&accessible.length>0
  return {week,unit,orderCode:codeOf(unit),due:week.days.length,before,welding,accessible,
    trials:accessible.map(i=>({i,option:choices[i],week:evaluateWeek(p,choices[i])}))}
}
export function reviewScene(chapter,caseData,choice=0){
  const {unit,due,week}=caseData
  const scene={chapter,choice,day:due,unit,fold:true,selected:WHOLE}
  switch(chapter){
    case 1:return {...scene,page:0}
    case 2:return {...scene,page:1,selected:week.issue,explode:.54}
    case 3:return {...scene,page:3,stage:2,selected:week.issue,shot:'wide',u:breakpoints[2][4],running:true}
    case 4:return {...scene,page:0,flow:true,over:2}
    case 5:{
      const trial=caseData.trials.find(t=>t.i===choice)
      const fit=checkOrder(trial.week,unit).fitted<=due
      return {...scene,option:trial.option,...(fit?
        {page:3,stage:5,u:0,speed:2,running:true}:
        {page:0,flow:true,over:5})}
    }
    default:throw new RangeError('Unknown delivery review')
  }
}
export function segmentBounds(s){
  if(s.chapter===3)return [breakpoints[2][4],breakpoints[2][5]-.0001]
  return [0,1]
}
