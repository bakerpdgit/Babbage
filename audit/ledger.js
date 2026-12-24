// Join the drawn solids, the part register and the removal trials.
import {fixture} from './transmission.js'
import {solids,classify,matching,decided} from './parts.js'
import {cut} from './ablation.js'
import {parts} from '../core/parts.js'

const titles={engine:'Store, Mill, comparator and counters',operation:'Operation reader',variable:'Variable reader',cards:'Card camshaft',
  number:'Number reader',readers:'Reader stand',barrel:'Programme barrel',drive:'Barrel drive and decoder',
  steam:'Steam plant',train:'Crank control train',heads:'Reader camshaft',rear:'Rear probes and barring gear',
  outputs:'Mill output linkages',routing:'Mill clutches',address:'Store selector',backing:'Backing gear and stop',supervisor:'Supervising barrel and command rails',limits:'Feelers of the two limits',countdown:'Countdown wheels',keys:'Keys at the plungers',spacers:'Spacers of the reader shaft',printer:'Printer'}
const kind=id=>id.replace(/\d+/g,'#')
export function survey(){
  const {engine}=fixture(),rows=new Map(),bodies=new Set(),ideal=new Map(),faults=[]
  for(const {group,name,count} of solids(engine)){
    const row=rows.get(group)??{fixed:0,trim:0,working:0,ideal:0,ids:new Set()}
    rows.set(group,row)
    const c=classify(group,name)
    if(!c){faults.push(group+' has no entry for '+name);continue}
    row[c.kind]+=count
    if(c.kind==='ideal')ideal.set(group+' · '+kind(name),(ideal.get(group+' · '+kind(name))??0)+count)
    for(const glob of c.ids){
      const ids=matching(glob)
      if(!ids.length)faults.push(group+' '+name+' answers to unknown part '+glob)
      for(const id of ids){row.ids.add(id);bodies.add(id)}
    }
  }
  return {rows,ideal,faults:[...new Set(faults)],bodiless:[...parts].filter(id=>!bodies.has(id))}
}
export async function ledger(report){
  const {rows,ideal,faults,bodiless}=survey()
  if(faults.length)throw Error(faults.join('\n'))
  const effect=new Map(report.results.map(r=>[r.id,r])),shaped=id=>cut.some(re=>re.test(id))
  const count=(ids,test)=>[...ids].filter(test).length
  const lines=[...rows].map(([g,r])=>[titles[g],r.working+r.ideal,r.fixed,r.trim,r.ids.size,
    count(r.ids,id=>effect.get(id)?.effect==='acts'||shaped(id)),
    count(r.ids,id=>effect.get(id)?.effect==='named'&&!shaped(id)),
    count(r.ids,id=>effect.get(id)?.effect==='silent'),count(r.ids,id=>!effect.has(id))])
  const total=lines.reduce((a,l)=>l.map((v,i)=>i?(a[i]??0)+v:'**Total**'),[])
  const list=ids=>{
    const m=new Map()
    for(const id of ids)m.set(kind(id),[...m.get(kind(id))??[],id])
    return [...m].map(([k,l])=>'`'+(l.length>1?k:l[0])+'`'+(l.length>1?' ×'+l.length:'')).join(', ')||'none'
  }
  return `# Parts ledger

**[CONCEIVED]** This page is written by \`node scripts/parts.js\`. It takes one part out of the engine at a time and records what happens. Do not edit it by hand.

The [register](../core/parts.js) names ${report.parts.toLocaleString('en-GB')} removable parts. A name outside it is refused. The [table of solids](../audit/parts.js) says what each drawn solid is for and which registered parts it stands for. The [trials](../audit/ablation.js) cover the published and bootstrap programmes, eight [small decks](../audit/decks.js) and ten operations whose result does not fit.

| Result | Parts | Meaning |
| --- | ---: | --- |
| Stops the engine | ${report.acts+report.named} | The run ends or gives a wrong result |
| No effect | ${report.silent.length} | The run ends with the right result |
| Not reached | ${report.idle.length} | No trial programme uses the part |

## How the loss is noticed

**By shape** means that the solver reads the part's cut or position, or that the motion goes wrong without the part, so that the engine stops somewhere else or gives a wrong figure. **By name** means that a check on the name alone stops the engine. Those parts are drawn and measured by the audits, but their shape does not yet produce the motion.

A part may appear under two mechanisms, so the columns do not add up to the register.

| Mechanism | Working solids | Fixed | Trim | Parts | By shape | By name | No effect | Not reached |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
${[...lines,total].map(l=>'| '+l.join(' | ')+' |').join('\n')}

## Still ideal

The next card, the Store column, every loop and the final stop are all chosen by drawn hardware. What follows is not complete.

| What | Now | Why it stays | Code |
| --- | --- | --- | --- |
${decided.map(([a,b,c,d])=>`| ${a} | ${b} | ${c} | [${d.split('/').at(-1)}](../${d}) |`).join('\n')}

These working solids answer to no part, so nothing notices their loss: ${[...ideal].map(([k,n])=>k+(n>1?' ×'+n:'')).join(', ')||'none'}.

These parts are in the register without a solid of their own. Most are a function of a drawn assembly, such as its return spring: ${list(bodiless)}.

Removing these parts has no effect: ${list(report.silent)}.

No trial reaches these parts: ${list(report.idle)}.
`
}
