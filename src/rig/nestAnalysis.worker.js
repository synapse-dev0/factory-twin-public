import {studyGroups} from './nestStudy.js'
self.onmessage=({data:{plan,dedicated}})=>{
  try{self.postMessage({groups:studyGroups(plan,dedicated)})}
  catch{self.postMessage({failed:true})}
}
