import * as T from 'three'
import {partView} from './partView.js'
import {easeAt} from './explosion.js'
import {detailMix} from './rigSequence.js'
import {fineParts} from './fineParts.js'
import {spreadBay} from './explodedShot.js'
export function sceneShift(spread){return easeAt(spread,0,.14)}

export function wholeRig(scene,model){
  const pack=new T.Group()
  pack.name='Whole rig components'
  pack.visible=false
  scene.add(pack)
  const views=model.units.map((_,i)=>{
    const view=partView(pack,model.palette)
    view.root.name='Rig module '+i
    view.root.userData.index=i
    return view
  })
  const fine=fineParts(pack,views)
  const delta=new T.Vector3()
  const keys=[]
  function sync(s,centres,mix=detailMix(s.spread),opacity=null){
    pack.visible=!!s.spread
    if(!pack.visible)return null
    const selection=s.drill?s.selected:-1
    for(const [i,view] of views.entries()){
      const coarse=model.units[i],centre=centres[i]
      spreadBay(i,s.spread,centre,delta)
      centre.add(delta)
      coarse.position.add(delta)
      coarse.visible=mix<1
      const active=i===selection
      const state={p:s.p,designBook:s.designBook,drill:true,selected:i,scope:0,pack:true,ambient:!active||!!s.partFocus,
        drawing:active?s.drawing:null,occurrence:active?s.occurrence:0,
        lit:i===s.spotlight,spread:s.spread}
      // Initialising at the installed pose makes a direct seek to 100%
      // identical to playing every frame from the beginning.
      const key=i===4?[s.p.length,s.p.hole].join('/'):i
      if(keys[i]!==key){
        view.sync({...state,spread:0},true)
        keys[i]=key
      }
      view.sync(state,true)
      view.dock(centre,0,mix*(opacity?.[i]??1),.001)
    }
    return views[selection]?.root.visible&&mix>.5?views[selection]:null
  }
  function pick(ray,preferred=-1){
    if(!pack.visible)return
    let nearest
    for(const view of views){
      if(!view.root.visible||view.root.children[0].material.opacity<.04)continue
      const hit=view.pick(ray,true)
      if(hit&&hit.index===preferred)return hit
      if(hit&&(!nearest||hit.distance<nearest.distance))nearest=hit
    }
    const bolt=fine.nearest(ray)
    return bolt?.index===preferred?bolt:nearest||bolt
  }
  return {pack,views,sync,pick,updateFine:fine.update}
}
