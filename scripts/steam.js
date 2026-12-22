import {mkdirSync,writeFileSync} from 'node:fs'
import {auditSteam} from '../audit/steam.js'
mkdirSync('test-results',{recursive:true})
const save=result=>writeFileSync('test-results/steam.json',JSON.stringify(result,null,2)+'\n')
try{
  const result={...auditSteam(),complete:true}
  save(result)
  console.log(result)
}catch(e){
  save({complete:false,reason:e.message})
  throw e
}
