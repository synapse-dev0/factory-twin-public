// The body, carriage, HUD and camera sample the same position, even on seek.
const cap=x=>Math.max(0,Math.min(1,x))
const ease=x=>{x=cap(x);return x*x*(3-2*x)}
export function seamMotion(p,u){
  const f=cap(Math.round((u-.4)*1e10)/1e9)
  const path=p.length/1000-.26
  const run=cap((f-.1)/.78)
  const x=path*(run-.5)
  return {f,path,run,x,y:1.439,z:.246,on:f>=.1&&f<.88,
    lift:.42*(1-ease(f/.1)+ease((f-.88)/.12)),
    dolly:ease((f-.13)/.26)*(1-ease((f-.74)/.22))}
}
