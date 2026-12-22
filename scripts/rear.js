import {mkdirSync,writeFileSync} from 'node:fs'
import {auditRear} from '../audit/rear.js'
mkdirSync('test-results',{recursive:true})
const save=result=>writeFileSync('test-results/rear.json',JSON.stringify(result,null,2)+'\n')
try{
  const report={...auditRear(),complete:true}
  save(report)
  console.log(report)
}catch(e){
  save({complete:false,reason:e.message})
  throw e
}
