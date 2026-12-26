import React from 'react'

// Keep the hatch pitch independent of sheet size and drawing scale.
export function Scrap({id,unit}){
  return <pattern id={id} width={12*unit} height={12*unit} patternUnits="userSpaceOnUse">
    <rect width={12*unit} height={12*unit} fill="#273744"/>
    <path d={'M0 0L'+12*unit+' '+12*unit} stroke="#465664" strokeWidth={unit}/>
  </pattern>
}

export function Torch({pose,unit}){
  const {phase,x,y,t}=pose
  if(phase==='end')return null
  if(phase==='travel'||phase==='pickup')return <circle cx={x} cy={y} r={14*unit} fill="#ffc66955" stroke="#ffcf87" strokeWidth={3*unit}/>
  return <g transform={'translate('+x+' '+y+') scale('+unit+')'}>
    <defs><radialGradient id="mixGlow">
      <stop stopColor="#fff"/><stop offset=".2" stopColor="#ffe691"/>
      <stop offset="1" stopColor="#ff7d00" stopOpacity="0"/>
    </radialGradient></defs>
    <circle r={phase==='pierce'?58:44} fill="url(#mixGlow)"/>
    {Array.from({length:15},(_,i)=>{
      const angle=i*2.4,length=12+36*Math.abs(Math.sin(i*73+t*3.2))
      return <line key={i} x2={length*Math.cos(angle)} y2={length*Math.sin(angle)} stroke="#ffcc72" strokeWidth="2"/>
    })}
    <circle r="7" fill="white"/>
  </g>
}
