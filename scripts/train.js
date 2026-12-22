import {mkdirSync,writeFileSync} from 'node:fs'
import {auditTrain} from '../audit/train.js'
mkdirSync('test-results',{recursive:true})
const save=result=>writeFileSync('test-results/train.json',JSON.stringify(result,null,2)+'\n')
try{
  const report={...auditTrain(),complete:true}
  save(report)
  console.log(report)
}catch(e){
  save({complete:false,reason:e.message})
  throw e
}
