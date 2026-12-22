import {mkdirSync,writeFileSync} from 'node:fs'
import {auditFinish} from '../audit/finish.js'
mkdirSync('test-results',{recursive:true})
const save=result=>writeFileSync('test-results/finish.json',JSON.stringify(result,null,2)+'\n')
try{
  const report={...auditFinish(),complete:true}
  save(report)
  console.log(report)
}catch(e){
  save({complete:false,reason:e.message})
  throw e
}
