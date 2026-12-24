// Compare programme runs with test/golden.json.
//   node scripts/golden.js [published corrected bootstrap bootstrap-corrected]
//   node scripts/golden.js --accept-turns     after a stage adds real strokes
import {Machine} from '../core/machine.js'
import {programmes,compare,acceptTurns} from '../test/golden.js'
const args=process.argv.slice(2),accept=args.includes('--accept-turns')
const names=args.filter(a=>!a.startsWith('--'))
for(const name of names.length?names:Object.keys(programmes)){
  if(!programmes[name])throw Error('No saved programme '+name)
  const m=new Machine(programmes[name]).run();
  (accept?acceptTurns:compare)(name,m)
  console.log(name,m.trace.length+' rows',m.cycle+' turns',accept?'turns recorded':'match')
}
