// Active cut packets, released travellers and pilot reservations draw on one
// stock book. Issued material stays charged even when the traveller is retired.
import {sheetStock} from './mixedCut.js'
import {stockOptions,ncDefaults} from './ncPlan.js'
import {studyProject,taskKey} from './engineeringProjects.js'
import {programs,recordOf} from './projectPlan.js'

export function stockBook(history=[]){
  const book={}
  for(const c of history){
    if(!c.started)continue
    const {material,thick}=c.request
    const key=material+'/'+thick
    const rows=book[key]??=sheetStock.map(s=>({...s}))
    const used=rows.find(s=>s.stock===c.layout.cfg.stock)
    if(used)used.qty=Math.max(0,used.qty-c.layout.boards.length)
    for(const i of c.booked){
      const [w,h]=c.layout.boards[i].remnant
      if(Math.min(w,h)<100)continue
      rows.push({stock:100+c.request.seq*1000+i,id:'RM-'+c.request.id+'-'+(i+1),dims:[w,h],qty:1,offcut:true})
    }
  }
  return book
}

export function inventory(e,skip=null,includePacket=true){
  const book=stockBook(e.cutHistory)
  const change=({key,stock,qty},sign)=>{
    const items=book[key]??=sheetStock.map(x=>({...x}))
    let row=items.find(x=>x.stock===stock)
    if(!row){row={stock,id:'PL-'+stock,qty:0};items.push(row)}
    row.qty=Math.max(0,row.qty+qty*sign)
  }
  for(const move of e.stockMoves||[])change(move,1)
  for(const [id,item] of Object.entries(e.issuedStock||{}))if(id!==skip)change(item,-1)
  for(const [model,r] of Object.entries(e.programs||{})){
    if(+model!==skip&&r.kit?.key&&r.evidence.includes(4)&&['assigned','review','sent','received'].includes(r.phase))change(r.kit,-1)
  }
  const c=e.cutting
  if(includePacket&&c?.layout)change({key:c.request.material+'/'+c.request.thick,stock:c.layout.cfg.stock,qty:c.layout.boards.length},-1)
  return book
}
const balance=(book,key,stock)=>(book[key]||sheetStock).find(a=>a.stock===stock)?.qty??0
export function travellerStock(e,o){
  if(!o?.layout||o.origin==='sheet'||o.origin==='sample')return null
  const key=o.material+'/'+o.thick,stock=o.layout.cfg.stock,qty=o.layout.boards.length
  const available=balance(inventory(e,o.origin==='pilot'?o.i:o.id),key,stock)
  return {key,stock,qty,available,short:Math.max(0,qty-available)}
}
export function kitFor(e,i,params){
  const r=recordOf(e,i),p=e.pilots?.[taskKey(i,programs[i].job)]
  if(!p)return null
  const row=studyProject(p,params)
  if(p.source){
    const qty=row.part?.qty||1
    return {qty,available:r.absent?0:qty,short:r.absent?qty:0,label:row.part.id,source:p.source}
  }
  const stock=p.nc?.stock??ncDefaults(row).stock
  const qty=(p.ncReport?.sheets||1)*Math.ceil(row.part.qty/(p.nc?.qty||row.part.qty))
  const key=row.part.material+'/'+row.thick
  const available=balance(inventory(e,i),key,stock)
  return {key,stock,qty,available,short:Math.max(0,qty-available),label:key+' mm · '+stockOptions[stock].join(' × ')}
}
export function adjustStock(e,item,qty){
  if(!item?.key||!Number.isInteger(qty)||!qty)return e
  return {...e,stockMoves:[...e.stockMoves||[],{key:item.key,stock:item.stock,qty}]}
}
export function issueStock(e,o){
  const item=travellerStock(e,o)
  if(!item)return e
  if(item.short)return null
  return {...e,issuedStock:{...e.issuedStock,[o.id]:item}}
}
