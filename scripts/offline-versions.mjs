import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

// Preserve the release sequence used by validators and old filenames.
// V49 is followed by V5.0 (50), V5.1 (51), ... V5.9 (59), V6.0 (60).
function releaseLabel(sequence){
  return sequence<50?String(sequence):Math.floor(sequence/10)+'.'+sequence%10
}

export function latestRelease(dir='.'){
  let latest
  for(const name of readdirSync(dir)){
    const match=/^(?:旋挖钻机制造数字孪生|工程装备制造数字孪生)_V([1-9]\d*)(?:\.(\d))?\.html$/.exec(name)
    if(!match)continue
    const major=Number(match[1])
    if(match[2]!==undefined&&major<5)continue
    const version=match[2]===undefined?major:major*10+Number(match[2])
    if(Number.isSafeInteger(version)&&version>(latest?.version??0)){
      latest={version,path:join(dir,name)}
    }
  }
  return latest
}

export function saveRelease(html,dir='.'){
  const latest=latestRelease(dir)
  if(latest&&readFileSync(latest.path,'utf8')===html)return latest.path
  const next=(latest?.version??0)+1
  const file=join(dir,'工程装备制造数字孪生_V'+releaseLabel(next)+'.html')
  writeFileSync(file,html,{flag:'wx'})
  return file
}
