import {mkdirSync,writeFileSync} from 'node:fs'
import {auditDecade} from '../audit/decade.js'

mkdirSync('test-results',{recursive:true})
const path='test-results/decade.json'
try{
  const report={...auditDecade(Number(process.argv[2]??.5)),complete:true}
  writeFileSync(path,JSON.stringify(report,null,2)+'\n')
  console.log(report)
}catch(error){
  writeFileSync(path,JSON.stringify({complete:false,reason:error.message})+'\n')
  throw error
}
