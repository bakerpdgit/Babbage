import {mkdirSync,writeFileSync} from 'node:fs'
import {auditHeads} from '../audit/heads.js'
mkdirSync('test-results',{recursive:true})
const save=result=>writeFileSync('test-results/heads.json',JSON.stringify(result,null,2)+'\n')
try{
  const report={...auditHeads(),complete:true}
  save(report)
  console.log(report)
}catch(e){
  save({complete:false,reason:e.message})
  throw e
}
