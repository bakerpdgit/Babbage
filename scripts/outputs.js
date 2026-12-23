import {mkdirSync,writeFileSync} from 'node:fs'
import {auditOutputs} from '../audit/outputs.js'
mkdirSync('test-results',{recursive:true})
const save=result=>writeFileSync('test-results/outputs.json',JSON.stringify(result,null,2)+'\n')
try{
  const report={...auditOutputs(),complete:true}
  save(report)
  console.log(report)
}catch(e){
  save({complete:false,reason:e.message})
  throw e
}
