import {mkdirSync,writeFileSync} from 'node:fs'
import {auditOperation} from '../audit/operation.js'
mkdirSync('test-results',{recursive:true})
const save=result=>writeFileSync('test-results/operation.json',JSON.stringify(result,null,2)+'\n')
try{
  const report={...auditOperation(),complete:true}
  save(report)
  console.log(report)
}catch(e){
  save({complete:false,reason:e.message})
  throw e
}
