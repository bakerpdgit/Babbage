import {mkdirSync,writeFileSync} from 'node:fs'
import {auditPickup} from '../audit/pickup.js'
mkdirSync('test-results',{recursive:true})
const path='test-results/pickup.json'
try{
  const report={...auditPickup(Number(process.argv[2]??.5)),complete:true}
  writeFileSync(path,JSON.stringify(report,null,2)+'\n')
  console.log(report)
}catch(e){
  writeFileSync(path,JSON.stringify({complete:false,reason:e.message})+'\n')
  throw e
}
