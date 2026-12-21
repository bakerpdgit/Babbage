// [CONCEIVED] Check installed lengths and contacts independently of
// the nominal states. All measurements are in design millimetres.
import {routes} from '../core/selector-drive.js'
import {spring,wire} from '../core/rigging.js'
const near=(x,y,id)=>{
  if(!(Math.abs(x-y)<.00005))throw Error(id+' expected '+y+' got '+x)
}
const xyz=['x','y','z'],half=['a','b','c']

export function rigJoint(a,b){
  // The overhead frame is a single rigid casting.
  if(a.name==='Control gantry'&&b.name===a.name)return true
  if(a.link?.id&&a.link.id===b.link?.id)
    return a.name!==b.name&&[a,b].some(p=>p.name==='Control wraps')
  // Conservative flange envelope encloses the groove. Only the two
  // independently checked tangent runs may enter it.
  const rim=a.name==='Control sheaves'?a:b,run=a===rim?b:a
  if(rim.name!=='Control sheaves'||run.name!=='Control runs')return false
  const {route,span}=run.link
  return rim.link.id===route+'.'+span||rim.link.id===route+'.'+(span-1)
}

export function checkRig(groups,t,report){
  const all=id=>groups.get('Control '+id)
  const at=(id,i=0)=>all(id)[i]
  const cam=t.selector?.cam??t.bank?.cam
  const drive=cam?.drive
  const lower=at('clutch faces'),upper=at('clutch faces',1)
  const gap1=lower.y-lower.b-at('pack faces').y-.6
  const gap2=at('pack faces',1).y-.6-upper.y-upper.b
  near(gap1,1.4+(drive?.fork??0),'lower clutch')
  near(gap2,1.4-(drive?.fork??0),'upper clutch')
  near(at('clutch neck').y,at('slides').y,'fork')
  for(const [i,side] of ['lower','upper'].entries()){
    const a=at('shaft sleeves',i).angle
    const target=drive?.[side]?at('main spindle').angle:0
    near(Math.cos(a-target),1,side)
    near(Math.sin(a-target),0,side)
  }
  const keyed=id=>new Map(all(id).map(p=>[p.link.id,p]))
  const drums=keyed('sheaves'),pins=keyed('axles'),wraps=keyed('wraps')
  const runs=all('runs')
  const byRoute=new Map()
  for(const p of runs){
    if(!byRoute.has(p.link.route))byRoute.set(p.link.route,[])
    byRoute.get(p.link.route)[p.link.span]=p
  }
  for(const [id,p] of drums){
    const turn=p.link,shaft=pins.get(id),wrap=wraps.get(id)
    const cut=id.lastIndexOf('.'),key=id.slice(0,cut),slot=Number(id.slice(cut+1))
    const pair=byRoute.get(key)
    const rise=key.startsWith('blade.')?304-(at('plungers',key.endsWith('J')?3:2).y+5.5):cam?.[key]??0
    near(Math.sin(p.angle-rise/turn.r),0,id+' rotation')
    near(Math.cos(p.angle-rise/turn.r),1,id+' rotation')
    near(p.bore,shaft.r,id+' journal')
    near(p.axis,shaft.axis,id+' axis')
    for(let j=0;j<3;j++){
      const dim=xyz[j],size=half[j]
      near(p[dim],turn.centre[j],p.id)
      if(p.axis!==j)near(shaft[dim],p[dim],shaft.id)
      const u=turn.u[j],v=turn.v[j]
      const entry=pair[slot],exit=pair[slot+1]
      near(entry[dim]+u*entry[size],turn.entry[j],id+' in')
      near(exit[dim]-v*exit[size],turn.exit[j],id+' out')
      near(wrap[dim],p[dim]+(u-v)*(turn.r+wire)/2,id+' wrap')
    }
  }
  for(const [i,route] of routes.entries()){
    const line=byRoute.get(route.id),first=line[0],arm=at('arms',i)
    near(first.y-first.b,arm.y+arm.b,first.id)
    const lift=cam?.[route.id]??0
    const top=at('adjusters',3*i+2),cup=at('spring seats',i)
    const takeup=at('tension springs',i),ret=at('return springs',i)
    near(takeup.y-takeup.b,top.y+top.b,takeup.id)
    near(takeup.y+takeup.b,cup.y-cup.b,cup.id)
    near(ret.y-ret.b,arm.y+arm.b,ret.id)
    near(ret.b*2,spring.follower.installed-lift,ret.id)
    near(takeup.b*2,spring.takeup.installed+lift,takeup.id)
    const tension=(spring.takeup.free-takeup.b*2)*spring.takeup.rate
    const force=(spring.follower.free-ret.b*2)*spring.follower.rate-tension
    if(!(force>0&&tension>0))throw Error('Unloaded return on '+route.id)
    report.minTension=Math.min(report.minTension??Infinity,tension)
    report.minReaction=Math.min(report.minReaction??Infinity,force)
    const spans=line.reduce((n,p)=>n+2*p[half[p.axis]],0)
    const wraps=route.turns.reduce((n,t)=>n+Math.PI*t.r/2,0)
    const wound=['bail','index','draw'].includes(route.id)?lift:0
    if(Math.abs(spans+wraps+wound-route.length)>.00025)throw Error('Line closure '+route.id)
  }
  for(let i=0;i<4;i++){
    const pad=at('interposers',i),pin=at('plungers',i)
    const spring=at('buffer springs',i)
    near(spring.y-spring.b,at('buffer seats',2*i).y+.3,spring.id)
    near(spring.y+spring.b,at('buffer seats',2*i+1).y-.3,spring.id)
    if(spring.b*2<=8*.22)throw Error('Bound buffer '+i)
    const selected=drive?.branch===(i%2?'J':'I')
    const press=i<2?cam?.seat:cam?.blade
    if(selected&&press>0){
      near(pin.x,pad.x,pin.id)
      near(pin.y+pin.b,pad.y-pad.b,pad.id)
    }
  }
  report.sheaves=(report.sheaves??0)+drums.size
}
