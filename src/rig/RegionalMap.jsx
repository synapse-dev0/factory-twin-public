import React from 'react'
import {IconArrowUpRight,IconChevronsRight} from '@tabler/icons-react'

export function SiteControl({ctx}){
  const {s,tr,openRegion}=ctx
  const remote=!!s.lab||!!s.productDesk||!!s.ncDesk
  const destination=tr(remote?'返回工厂厂区|Return to factory':'前往研发中心|Go to R&D')
  return <button className="regionSwitch" aria-label={destination} title={destination} onClick={()=>openRegion()}>
    <svg viewBox="0 0 65 38" fill="none" aria-hidden="true">
      <path d="M1 7 19 1 42 7 64 2V32L45 37 21 31 1 37Z" fill="#163535"/>
      <path d="M1 24 10 16 21 21 32 17 43 24 53 17 65 14M6 31 17 27 19 19 31 3M42 7 36 15 42 22 37 36" stroke="#547470" strokeWidth=".9"/>
      <path d="M49 36Q52 29 57 31L65 21V33Z" fill="#517f91"/>
      <path d="M14 13Q41 2 51 25" stroke="#b3f9df" strokeWidth="1.5" strokeDasharray="3 2"/>
      {[false,true].map((rd,i)=><g key={i} transform={i?'translate(51 25)':'translate(14 13)'} fill={!!remote===rd?'#8bf3d7':'#ffcb86'}>
        <circle r="7" opacity=".21"/><circle r="3.6" stroke="#fff" strokeWidth=".7"/>
      </g>)}
    </svg>
    <b>{destination}</b>{!remote&&!s.onboarding?.done?.rd&&<i className="rdUnreadDot" aria-hidden="true"/>}<IconArrowUpRight/>
  </button>
}

export function CloudTransit({ctx,host}){
  const {tr,s:{region:r},skipTravel,cancelTravel}=ctx
  const sites=['工厂厂区|Factory site','研发与工程中心|R&D and engineering']
  const destination=tr(r.office?'制造办公室|Plant office':sites[r.to])
  return <div className="cloudTrip" ref={host} role="dialog" aria-modal="true" aria-label={tr(sites[r.from])+' → '+destination} tabIndex={-1}
    onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();cancelTravel()}}}>
    <div className="cloudVolume" aria-hidden="true"/>
    <div className="cloudArrival">
      {!r.to&&<small>{tr(r.office?'工厂厂区|Factory site':'现场制造　/　全景|Manufacturing　/　Overview')}</small>}
      <strong>{destination}</strong>
    </div>
    <button className="cloudSkip" onClick={skipTravel}>{tr('跳过|Skip')}<IconChevronsRight/></button>
  </div>
}
