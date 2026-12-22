import {mkdirSync,writeFileSync} from 'node:fs'
import {auditCounters} from '../audit/counter.js'
mkdirSync('test-results',{recursive:true})
const save=result=>writeFileSync('test-results/counter.json',JSON.stringify(result,null,2)+'\n')
try{
  const report={...auditCounters(),complete:true}
  save(report)
  console.log(report)
}catch(e){
  save({complete:false,reason:e.message})
  throw e
}
