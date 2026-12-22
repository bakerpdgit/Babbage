import {mkdirSync,writeFileSync} from 'node:fs'
import {auditReset} from '../audit/reset.js'
mkdirSync('test-results',{recursive:true})
const save=result=>writeFileSync('test-results/reset.json',JSON.stringify(result,null,2)+'\n')
try{
  const report={...auditReset(),complete:true}
  save(report)
  console.log(report)
}catch(e){
  save({complete:false,reason:e.message})
  throw e
}
