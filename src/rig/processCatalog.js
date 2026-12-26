// A reference drawing is never inserted into the signed project queue.
// Confirmed revisions replace the reference with the matching drawing ID.
import {assemblies} from './partBook.js'
import {parts} from './simulation.js'
import {assemblyOrder} from './rigSequence.js'
import {excavatorBook} from './excavatorBook.js'
import {drawingSource} from './partParameters.js'
import {drawingTask,studyProject} from './engineeringProjects.js'
import {processFields} from './processPlan.js'

export function processCatalog(model,params,records){
  const tasks=new Map(Array.from(records.values(),r=>[r.part.id,r]))
  const book=model?excavatorBook(model):{groups:assemblies(params),names:parts,order:assemblyOrder}
  const items=[]
  // Follow the design BOM even when a drawing is promoted to an assigned task.
  for(const index of book.order)for(const base of book.groups[index]){
    const task=tasks.get(base.id)
    if(!task&&drawingSource(base)===2)continue
    const item=task||{name:base.label,part:base,model,reference:true}
    items.push({...item,assembly:book.names[index]})
  }
  return items
}
export function processBranches(catalog,query){
  const groups=new Map()
  for(const item of catalog){
    const {assembly,part}=item
    if(query&&![assembly,part.id,part.label,part.section,part.material,item.name].join(' ').toLowerCase().includes(query))continue
    if(!groups.has(part.index))groups.set(part.index,{index:part.index,name:assembly,items:[]})
    groups.get(part.index).items.push(item)
  }
  return Array.from(groups.values())
}
export function referenceStudy(review,params){
  const p=drawingTask(review.model,-1,review.reference)
  for(const key of processFields)if(key in (review.draft||{}))p[key]=review.draft[key]
  return {...studyProject(p,params),key:'reference-'+review.model+'-'+review.reference.id}
}
