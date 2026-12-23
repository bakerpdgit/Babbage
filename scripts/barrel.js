import {mkdirSync,writeFileSync} from 'node:fs'
import {auditBarrel} from '../audit/barrel.js'
mkdirSync('test-results',{recursive:true})
const save=result=>writeFileSync('test-results/barrel.json',JSON.stringify(result,null,2)+'\n')
try{
  const report={...auditBarrel(),complete:true}
  save(report)
  console.log(report)
}catch(e){
  save({complete:false,reason:e.message})
  throw e
}
