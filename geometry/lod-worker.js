import {simplify} from './lod.js'
self.onmessage=({data:{id,position,index,tolerance}})=>{
  const shape=simplify(position,index,tolerance)
  self.postMessage({id,...shape},[shape.position.buffer,shape.normal.buffer,shape.index.buffer])
}
