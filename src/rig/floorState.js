// Shift playback follows individual reservations. A day on the forecast
// instead shows the day's work intensity and its closing buffer.
export function plantActivity(s,time,shiftView=false){
  const p=s.p
  const dayView=s.forecast||s.page===0&&!!s.confirmation&&!s.rail||s.rail&&s.day>0||s.chapter!=null
  const plan=s.sceneWeek||s.previewFloor&&s.choice?.w||s.week
  const day=dayView?plan?.days?.[(s.page===0&&s.confirmation&&!s.rail?7:s.day||7)-1]:null
  const at=Math.max(0,s.hours||0)*3600
  const clocks=[],busy=[]
  if(shiftView){
    for(const line of s.sim.lines){
      let elapsed=0,count=0
      for(const e of line){
        if(at>e.start)elapsed+=Math.min(at,e.end)-e.start
        if(e.start<=at&&at<e.end)count++
      }
      clocks.push(elapsed/58)
      busy.push(count)
    }
  }else{
    const n=plan?.teams||p.teams
    for(let i=0;i<6;i++){
      const ratio=day?day.loadPct[i]/100:1
      const qty=i===0?p.beds:i===2?n:1
      clocks.push(time*Math.min(1.6,Math.max(.22,ratio*1.12))*(i===2?p.weld/6:i===0?p.feed/2.4:1))
      busy.push(ratio>0?qty:0)
    }
  }
  const held=shiftView?s.sim.at(at)[2].waiting:day?.waiting
  const minutes=shiftView?at/60:day?480:((time*12+240)%480)
  const frameOn=minutes>=(p.frameStop||0)&&(!shiftView||minutes<480)
  const ready=day?day.assembled-day.shipped:undefined
  return {busy,clocks,held,ready,frameOn,day,shiftView}
}
