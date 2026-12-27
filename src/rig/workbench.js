// Design changes belong to the engineering record. Factory stock, issued
// drawings and the production traveller keep their own checked-in dimensions.
import {techText,technicalFields,relatedParts} from './designPolicy.js'
import {assemblies} from './partBook.js'
import {parts} from './simulation.js'
import {assemblyOrder} from './rigSequence.js'
import {models} from './engineeringBatch.js'
import {jobList,projectOf,studyProject,chooseJob,changeProject,signProject,saveDrawing,drawingTask} from './engineeringProjects.js'

import {parameters,revisePart,validateSpec,sizeText} from './partParameters.js'

export function productBook(machine,params,engineering,draft){
  const model=machine?.model||0,groups=machine?.groups||assemblies(params)
  const studies=jobList(model,engineering).map((_,job)=>studyProject(projectOf(engineering,model,job),params))
  const changes=new Map(),scales={},geometry=new Map(),byPart=new Map(),keys=[]
  for(const study of studies)if(study.part)byPart.set(study.part.id,study)
  for(const group of groups)for(const base of group){
    const {id}=base,info=parameters(base),{original,fields,stock}=info
    const linked=byPart.get(id)
    const active=draft?.id===id
    // Preview a new plate's weight and toolpath without creating a pending task.
    const study=linked||(active&&stock?studyProject(drawingTask(model,studies.length,base),params):null)
    const current=study?.part||base
    const saved=current===base?original:parameters(current).original
    const values=!active?saved:draft.values??original.map((v,i)=>i===2&&draft.reinforced?v+2:v)
    const error=active?validateSpec(base,fields,values):''
    const options=technicalFields(base)
    const savedTech=options.map((_,i)=>study?.p.tech?.[i]||0)
    const tech=active?draft.tech||savedTech:savedTech
    const changed=active&&!error&&(saved.some((v,i)=>values[i]!==v)||tech.some((v,i)=>v!==savedTech[i]))
    const modified=saved.some((v,i)=>v!==original[i])||savedTech.some(Boolean)
    const proposed=changed&&stock?studyProject({...study.p,spec:values,tech,reinforced:false},params):study
    const preview=changed?(stock?proposed.part:revisePart(base,values)):current
    const shown=changed&&draft.view!=='before'?values:saved
    if(original.some((v,i)=>shown[i]!==v)){
      const key=id+':'+shown.join(',')
      keys.push(key)
      if(stock&&original.every((v,i)=>i===2||shown[i]===v))scales[id]=shown[2]/original[2]
      else geometry.set(id,{key,row:active&&draft.view==='before'?current:preview})
    }
    changes.set(id,{...info,options,savedTech,tech,reason:active?draft.reason:undefined,issueId:active?draft.issueId:undefined,base,study:linked,metrics:study,proposed,active,current,preview,saved,values,changed,modified,error})
  }
  const modified=[...changes.values()].filter(c=>c.modified)
  const active=changes.get(draft?.id)
  const comparison=active?{id:draft.id,mode:draft.view||'after',before:active.current,changed:active.changed,
    peers:relatedParts(active.base,groups[active.base.index]).map(r=>r.id)}:null
  if(comparison)keys.push([comparison.id,comparison.mode,comparison.changed].join('/'))
  return {model,groups,studies,changes,modified,comparison,scales,geometry,byPart,scaleKey:keys.join(';'),
    name:models[model],names:machine?.names||parts,order:machine?.order||assemblyOrder}
}
export function designSize(row,book,preview=false){
  const change=book?.changes.get(row.id)
  if(!change)return row.size
  return sizeText(preview?change.preview:change.current)
}
export function designSpec(row,book,tr){
  const change=book?.changes.get(row.id)
  return change?change.fields.map(({name,unit},i)=>tr(name)+' '+change.saved[i]+(unit?' '+unit:'')).join(' / ')+' / '+techText(change.base,change.savedTech,tr):''
}
export function commitPart(e,model,change){
  if(!change?.active||!change.changed||change.error)return e
  return saveDrawing(e,model,change)
}
export function commitDesign(e,model,job,reinforced){
  const next=chooseJob(e,model,job)
  const changed=changeProject(next,{reinforced})
  return {...changed,assignment:{model,job}}
}
export function issueDesign(e,model,job,params){
  const next=signProject(chooseJob(e,model,job),0,params)
  return {...next,assignment:{model,job}}
}
