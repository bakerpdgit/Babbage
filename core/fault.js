export class MechanicalFault extends Error {
  constructor(phi,part,mate,reason,kind='missing',gap=null){
    super(part+' / '+mate+' at '+Number(phi.toFixed(3))+'° · '+reason)
    Object.assign(this,{phi,part,mate,kind,gap})
  }
}
