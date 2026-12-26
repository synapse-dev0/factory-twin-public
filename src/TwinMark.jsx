import React from 'react'
import twinMark from './twin-mark.svg?inline'

const LINK='M60 0H219L193 39H82L49 88.5 60 105H102L78 141H34L0 90Z'

export function TwinMark({animated=false}={}){
  if(!animated)return <img className="twinMark" src={twinMark} alt="" width="44" height="28" draggable={false}/>
  return <svg className="twinMark" data-anim="1" viewBox="0 0 288 180" width="80" height="50" aria-hidden="true" focusable="false">
    <g className="tmLink tmA">
      <path className="tmFill" d={LINK} fill="#ecf5fc"/>
      <path className="tmTrace" d={LINK} pathLength="100" fill="none" stroke="#9ff6ff" strokeWidth="3.5" strokeLinejoin="miter"/>
    </g>
    <g transform="rotate(180 144 90)">
      <g className="tmLink tmB">
        <path className="tmFill" d={LINK} fill="#32dbef"/>
        <path className="tmTrace" d={LINK} pathLength="100" fill="none" stroke="#ecf5fc" strokeWidth="3.5" strokeLinejoin="miter"/>
      </g>
    </g>
    <path className="tmCore" d="M108 114 140 66H180L148 114Z" fill="#32dbef"/>
  </svg>
}
