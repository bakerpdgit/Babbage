import {mkdirSync,writeFileSync} from 'node:fs'
import {auditComparator} from '../audit/comparator.js'
mkdirSync('test-results',{recursive:true})
const save=result=>writeFileSync('test-results/comparator.json',JSON.stringify(result,null,2)+'\n')
try{
  const report={...auditComparator(),complete:true}
  save(report)
  console.log(report)
}catch(e){
  save({complete:false,reason:e.message})
  throw e
}
