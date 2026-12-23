import {mkdirSync,writeFileSync} from 'node:fs'
import {auditNumber} from '../audit/number.js'
mkdirSync('test-results',{recursive:true})
const save=result=>writeFileSync('test-results/number.json',JSON.stringify(result,null,2)+'\n')
try{
  const report={...auditNumber(),complete:true}
  save(report)
  console.log(report)
}catch(e){
  save({complete:false,reason:e.message})
  throw e
}
