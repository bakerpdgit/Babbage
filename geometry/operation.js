// [CONCEIVED] A four-key selector on the back of the operation press.
// The two cross rails span the guide cheeks. +Z points towards the visitor.
import * as T from 'three'
import {engraving} from './carriage.js'
import {operationGrid} from '../core/operation.js'

export function buildKeys(group,{iron,brass,steel,red,gold}){
  const root=new T.Group(),parts=new Map(),cube=new T.BoxGeometry()
  group.add(root)
  function block(name,material,x,y,z,w,h,d){
    const o=new T.Mesh(cube,material)
    o.position.set(x,y,z)
    o.scale.set(w,h,d)
    o.name=name
    root.add(o)
    parts.set(name,o)
    return o
  }
  for(const side of [-1,1]){
    block('Cheek '+side,iron,side*26.5,-4,57.65,3,10,16.7)
  }
  // Narrow ways let the long pin stems pass beside each key.
  for(const z of [55.7,65]){
    for(const side of [-1,1])block('Guide '+z+' '+side,brass,0,-4+side*1.3,z,50,1,1)
  }
  const keeper=block('Latch bar',red,0,0,58.9,50,1.6,1.4)
  const reset=block('Return comb',steel,0,-2.3,0,50,1.6,.8)
  const keys=operationGrid.slice(6).map(({x,y},i)=>{
    const k=x+3.1
    for(const z of [55.7,65])for(const s of [-1,1]){
      block('Land '+i+' '+z+' '+s,iron,k+s*.95,y,z,.7,1.6,1)
    }
    return [
      block('Key '+i,steel,k,y,61.25,1.2,1.6,19.5),
      block('Wing '+i,brass,x+1.49,y,54.5,2.02,1,1),
      block('Dog '+i,gold,k,y+1.7,60.5,1.2,1.8,1),
      block('Output '+i,brass,k,y,71.6,3,3,1.2)
    ].map(o=>[o,o.position.z])
  })
  // The four caps are engraved on the top and end faces.
  const caps=Array.from('+−×÷',glyph=>{
    const plate=engraving(glyph,128,128)
    const selected=plate.clone()
    selected.color.set(0xff8654)
    return [[brass,brass,plate,brass,plate,brass],[red,red,selected,red,selected,red]]
  })
  function update(f,held,view){
    const lift=f?.lift??0
    keeper.position.y=-2.3+lift*2.2
    reset.position.z=56.8+(f?.reset??0)
    const travel=f?.keys??held?.keys
    keys.forEach((row,i)=>{
      const throwZ=travel?.[i]??0
      for(const [o,z] of row)o.position.z=z-throwZ
      row[3][0].material=caps[i][Number(throwZ>2.79)]
    })
    // Lift the top guides out of the inspection view.
    for(const [name,o] of parts)o.visible=view!=='keys'||!(
      name.startsWith('Guide ')&&name.endsWith(' 1'))
  }
  return {parts,root,update}
}
