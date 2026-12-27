import * as T from 'three'
import {releasedRows} from './engineeringFlow'
import {trial,stamp,labelFor,boardNo} from './engineeringBatch'
import {desks} from './coordination'
import {parts,stages} from './simulation'
import {dateOf,codeOf,lotInfo} from './horizon'

// Maps are shared by all screens of a given type. Repaint on a plan,
// selection or language change, never on orbit frames.
export function officeDisplays(){
  const maps={}
  for(const kind of ['schedule','kits','shift','materials','orders','routing']){
    const canvas=document.createElement('canvas')
    const wall=['schedule','kits','shift'].includes(kind)
    canvas.width=wall?1280:640
    canvas.height=wall?416:360
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
    maps[kind]=new T.MeshBasicMaterial({map,toneMapped:false})
  }
  let last
  function sync(s){
    if(!s.week||!s.sim)return
    const key=[s.week,s.sim,s.reported,s.officeTask,s.meeting,s.floorOrders,s.en,s.officeDesk,s.revision,s.unit,s.day,s.changed,s.engineering?.release,s.engineering?.applied]
    if(last&&last.every((v,i)=>key[i]===v))return
    last=key
    for(const [kind,mat] of Object.entries(maps)){
      const canvas=mat.map.image,ctx=canvas.getContext('2d')
      const rect=(x,y,w,h,fill)=>{ctx.fillStyle=fill;ctx.fillRect(x,y,w,h)}
      const text=(label,x,y,size,color='#dbeaf0')=>{
        ctx.fillStyle=color;ctx.font='500 '+size+'px Inter, "Noto SC Twin", sans-serif';ctx.fillText(label,x,y)
      }
      const mint='#70dbc5',blue='#70b1da',muted='#93aebd'
      const tr=(cn,en)=>s.en?en:cn
      const amber='#ffba6a',ink='#f3f7f9',thin='#385564'
      const local=word=>word.split('|')[Number(!!s.en)]
      const impact=s.officeTask==='impact'&&s.meeting
      const view=impact?impact.disrupted:s.week
      const {days,total,output,promise,teams,vehicles}=view
      const end=days.at(-1)
      const chip=(x,y,w,label,color)=>{
        rect(x,y,w,49,'#1d3947')
        rect(x,y,5,49,color)
        text(label,x+20,y+34,26,color)
      }
      rect(0,0,canvas.width,canvas.height,'#11242f')
      const board=['kits','schedule','shift'].indexOf(kind)
      const selected=board>=0&&board===s.officeDesk
      rect(0,0,canvas.width,selected?12:6,selected?'#ffbc6a':mint)
      if(kind==='schedule'){
        text(local(desks[1]),32,68,43,selected?amber:ink)
        chip(932,22,318,impact?tr('异常推演','INCIDENT'):s.changed?tr('模拟排产','TRIAL PLAN'):tr('当前排产','ACTIVE PLAN'),s.changed?amber:mint)
        text(tr('七日完工预测','SEVEN-DAY OUTPUT'),32,131,30,muted)
        text(String(output),29,219,86,mint)
        text('/ '+total,179,216,50,ink)
        text(tr('按期签收','ON TIME'),34,274,32,muted)
        text(String(promise.received),32,340,56,promise.gap?amber:mint)
        const feedback=!impact&&(s.meeting?.observed||Object.keys(s.floorOrders||{}).length)&&s.reported
        text(feedback?tr('回报预测 ','UPDATED ')+feedback.received:tr('缺口 ','GAP ')+promise.gap,146,334,26,promise.gap?amber:mint)
        rect(368,94,2,285,thin)
        text(tr('每日预计完工','DAILY OUTPUT'),409,120,25,muted)
        text(dateOf(1)+'  –  '+dateOf(7),1046,120,25,muted)
        const peak=Math.max(1,...days.map(d=>d.done))
        for(let j=0;j<4;j++)rect(410,175+51*j,832,2,'#2b4553')
        days.forEach(({d,done},i)=>{
          const x=430+i*121,h=139*done/peak
          rect(x,328-h,68,h,i+1===s.day?blue:mint)
          text(String(done),x+14,315-h,32)
          text(dateOf(d),x-7,378,25,muted)
        })
      }else if(kind==='kits'){
        text(local(desks[0]),30,65,42,selected?amber:ink)
        text(tr('七日累计','7 DAYS'),905,60,26,muted)
        text(end.kits+' / '+total,1080,65,38,mint)
        rect(32,89,1215,2,thin)
        parts.forEach((name,i)=>{
          const x=32+Math.floor(i/5)*626,y=143+(i%5)*57,n=end.available[i]
          const col=n>=total?mint:amber
          text(local(name),x,y,s.en?24:28)
          rect(x+265,y-22,220,17,thin)
          rect(x+265,y-22,Math.min(1,n/total)*220,17,col)
          text(String(n),x+512,y,32,col)
        })
      }else if(kind==='shift'){
        text(local(desks[2]),31,64,42,selected?amber:ink)
        text(teams+tr(' 个焊接班组',' WELD TEAMS')+'    /    '+vehicles+' AGV',827,60,29,blue)
        rect(32,86,1216,2,thin)
        text(tr('工序负荷','LOAD'),32,129,24,muted)
        days.forEach(({d},j)=>{
          const current=selected&&d===s.day
          if(current)rect(272+j*137,95,128,46,'#344c5b')
          text(dateOf(d),310+j*137,129,24,current?amber:muted)
        })
        stages.forEach((name,i)=>{
          const y=148+i*42
          text(local(name),32,y+26,s.en?22:26)
          days.forEach(({loadPct},j)=>{
            const value=loadPct[i],x=272+j*137
            const col=value>=95?amber:mint
            rect(x,y,128,35,value>=95?'#513a29':'#1e4149')
            rect(x,y+31,128*value/100,4,col)
            text(value+'%',x+35,y+25,23,col)
          })
        })
      }else{
        const batch=s.engineering?.release
        if(batch&&kind==='orders'){
          const rows=releasedRows(batch)
          const applied=s.engineering.applied
          const schedule=trial(rows,applied?.priority??batch.priority,batch.firstCheck)
          text('MX-03   /   R'+boardNo(batch.number-1),23,50,26,mint)
          text(applied?tr('切割调度','CUT QUEUE'):tr('待排产','PENDING'),415,50,22)
          const pitch=Math.min(63,274/schedule.queue.length)
          schedule.queue.forEach(({row,id,start,end},i)=>{
            const y=109+i*pitch
            rect(22,y-29,596,Math.min(49,pitch-4),'#203c4c')
            text('NC-'+boardNo(id),39,y,21,mint)
            text(labelFor(row),178,y,21)
            text(applied?stamp(start)+' – '+stamp(end):row.length+tr(' 件',' PCS'),371,y,21,blue)
          })
          mat.map.needsUpdate=true
          continue
        }
        text(codeOf(s.unit)+'   /   '+(s.revision||'R01'),18,40,18)
        text(kind==='materials'?tr('零件备齐','KITS'):kind==='orders'?tr('工单进度','ORDERS'):tr('单班调度','SHIFT'),495,40,17,mint)
        for(let x=19;x<630;x+=25)rect(x,64,1,275,'#1d3948')
        for(let y=65;y<340;y+=25)rect(18,y,604,1,'#1d3948')
        if(kind==='routing'){
          const job=s.floorOrders?.[s.unit]
          if(job)stages.forEach((stage,i)=>{
            const r=job.reports[i],next=i===job.reports.length,y=100+i*43
            text(local(stage),23,y,19)
            rect(260,y-19,325,22,'#213846')
            if(r||next)rect(260,y-19,r?325:32,22,r?mint:amber)
            text(r?dateOf(r.day):next?job.blocked?tr('暂停','HOLD'):job.recheck?tr('复验','RETEST'):tr('待报工','OPEN'):'—',344,y,17,r?'#09252d':ink)
          })
          else s.sim.lines.slice(0,6).forEach((line,i)=>{
            text('0'+(i+1),22,100+i*43,17,muted)
            for(const e of line){
              if(e.start>=28800)continue
              const x=70+e.start/54
              rect(x,84+i*43,(Math.min(e.end,28800)-e.start)/54-1,20,i===2?mint:blue)
            }
          })
        }else if(kind==='materials'){
          const lots=Array.from({length:10},(_,i)=>lotInfo(view,s.unit,i,7))
          for(const [i,lot] of lots.entries()){
            const x=25+(i%2)*302,y=99+Math.floor(i/2)*52
            rect(x,y-23,277,37,'#193543')
            text(lot.lot,x+9,y,18)
            text(lot.ready<=7?dateOf(lot.ready):tr('未齐套','WAIT'),x+165,y,18,lot.ready<=7?mint:'#fac179')
          }
        }else{
          const peak=Math.max(1,...s.week.days.map(d=>d.assembled))
          for(const [i,day] of s.week.days.entries()){
            const y=91+i*38
            text(dateOf(day.d),26,y,16,muted)
            rect(99,y-16,415,17,'#304652')
            rect(99,y-16,415*day.assembled/peak,17,i+1===s.day?mint:blue)
            text(day.assembled+' / '+s.week.total,530,y,17)
          }
        }
      }
      mat.map.needsUpdate=true
    }
  }
  return {maps,sync}
}
