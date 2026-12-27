// Derive every lit desk and progress segment from the selected engineering
// record. Browsing the building, replaying history or touring never signs it.
import {needed,dependencies,done} from './engineeringProjects.js'

export const workspaces=['design','route','program','robot','review']

export function projectGuide(r,inbox){
  const {p,key,source,row}=r
  const steps=needed(p)
  const signed=steps.filter(k=>done(p,k))
  const ready=steps.filter(k=>!done(p,k)&&!dependencies(p,k).length)
  const sent=done(p,4)
  const receipt=inbox?.[key]
  const accepted=!!(sent&&receipt?.version===p.version&&receipt.ack)
  const returned=ready.includes(p.returned)?p.returned:null
  const actions=[
    source===2?'核对外购要求|Check purchasing spec':row?'核对图纸|Check drawing':'核对加工尺寸|Check dimensions',
    source===3?'确认加工要求|Check machining':source?'确认配套要求|Supply requirements':'确认工艺路线|Check routing',
    '校验数控程序|Check NC program','验证机器人路径|Check robot path','联合评审|Review release'
  ]
  const context=accepted?'制造办公室已签收|Accepted by plant':
    sent?'待制造办公室签收|Awaiting plant receipt':
    returned!=null?'评审退回 · 待修订|Returned for revision':
    ready.length>1?'两项验证可并行|Two parallel checks':
    ready[0]===0?(row?'待确认设计|Design pending':'待确认接口|Check interfaces'):
    ready[0]===1?'设计已签发|Design signed':
    ready[0]===4?(source===2?'外购要求已核对|Purchase spec checked':source===3?'加工要求已确认|Machining approved':source?'配套要求已确认|Supply spec ready':steps.includes(3)?'两项验证已通过|Both checks passed':'程序已校验|NC verified'):
    ready[0]===2&&!steps.includes(3)?'待校验程序|NC pending':ready[0]===2?'工位已验证|Cell verified':'程序已校验|NC verified'
  return {steps,signed,ready,accepted,sent,returned,actions,context}
}
