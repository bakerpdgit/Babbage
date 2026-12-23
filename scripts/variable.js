import {mkdirSync,writeFileSync} from 'node:fs'
import {auditVariable} from '../audit/variable.js'
mkdirSync('test-results',{recursive:true})
const save=result=>writeFileSync('test-results/variable.json',JSON.stringify(result,null,2)+'\n')
try{
  const report={...auditVariable(),complete:true}
  save(report)
  console.log(report)
}catch(e){
  save({complete:false,reason:e.message})
  throw e
}
