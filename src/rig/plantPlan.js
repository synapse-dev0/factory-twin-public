import {processCard} from './processReview.js'
import {processPlan} from './processPlan.js'
import {deviceNames,coatNames,prepNames,fitNames,clampShift} from './manufacturing.js'

// One route feeds the traveller and the scheduling calendar. Keep execution
// overhead (logistics, machine setup and handling) separate from touch times.
export function releasePlan(r,qty,times,layout,cell){
  const p=r.p,plate=p.source===0,sub=p.source===1
  if(p.source===2)return null
  const translate=i=>v=>v.split('|')[i]??v
  const plan=processPlan(r)
  const [card,en]=[0,1].map(i=>processCard(r,plan,translate(i)))
  const byId=Object.fromEntries(card.rows.map((a,i)=>[a.id,{...a,text:a.detail+'|'+en.rows[i].detail}]))
  const rows=[]
  function add(code,a,instruction,minutes,extra={}){
    const row=byId[a]
    rows.push({code,minutes:minutes??times[code],instruction:instruction||row?.text,
      operation:row?.code,seconds:row?.seconds,...extra})
  }
  const run=(id,count=qty)=>Math.ceil((byId[id]?.seconds||0)*count/60)
  const gate=id=>{
    if(!byId.gate||p.gateAfter!==id)return
    add('IPQC','gate',null,run('gate'),{control:true,stage:id==='rough'?1:3})
  }
  const finish=()=>{
    if(p.semi){
      add('SEMI','semi',null,run('semi'))
      gate('semi')
    }
    const key=plate?'finish':'size',external=p.device===2
    add(external?'OUT':'MILL',key,null,run(key)+(external?45:4),{resource:deviceNames[p.device||0]})
    gate(key)
  }
  const weld=()=>{
    add('BUF',null,'工装与在制件签收|Receive tooling and WIP')
    const fixture=byId.fixture
    const seconds=cell||p.robotReport?.seconds||fixture.seconds
    const batches=Math.ceil(qty/(p.parallel?2:1))
    add('WELD','fixture',null,Math.ceil(batches*seconds/60),{seconds,
      offsets:[0,1,2,3].map(i=>clampShift(p,i)),validated:!!cell})
  }
  if(sub){
    add('GATE','receive',null,12+run('receive'),{owner:1})
  }else{
    if(plate){
      add('STOCK','stock',null,times.STOCK+run('stock'))
      add('CUT','profile',null,times.CUT,{resource:'数控切割机|CNC cutter',seconds:layout?Math.round(layout.seconds/qty):r.cut})
      add('SORT')
      gate('rough')
      add('PREP',null,prepNames[p.prepOp||0],times.PREP+(p.prepOp?qty*2:0))
      if(p.afterWeld)weld()
    }else{
      add('PICK','raw',null,times.PICK+run('raw'))
      add('ROUGH','machine',null,run('machine'))
      gate('machine')
    }
    finish()
    if(plate&&!p.afterWeld)weld()
    add('QC','check',null,run('check')+2)
    if(plate)add('PAINT',null,coatNames[p.coating||0],times.PAINT+(p.coating?5:0))
  }
  if(p.first){
    const at=rows.findIndex(a=>['CUT','ROUGH','GATE'].includes(a.code))
    rows.splice(at+(plate?2:1),0,{code:'FIRST',control:true,minutes:4,stage:plate?1:3,
      instruction:'首件停检 · 对照工艺卡确认后放行|Hold for first article approval'})
  }
  add('KIT')
  add('FIT',null,fitNames[p.fitCheck||0],times.FIT+(p.fitCheck?8:0))
  return {rows,seconds:card.seconds,minutes:rows.reduce((sum,s)=>sum+s.minutes,0)}
}
