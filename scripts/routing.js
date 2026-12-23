import {mkdirSync,writeFileSync} from 'node:fs'
import {auditRouting} from '../audit/routing.js'
mkdirSync('test-results',{recursive:true})
const save=r=>writeFileSync('test-results/routing.json',JSON.stringify(r,null,2)+'\n')
try{
  const report={...auditRouting(),complete:true}
  save(report)
  console.log(report)
}catch(e){
  save({complete:false,reason:e.message})
  throw e
}
