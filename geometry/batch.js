// Draw the engine's separate parts together. Every part stays in the scene
// graph with its own shape, position and visibility, which the updates and
// audits use. The renderer sees one batch per surface finish instead.
import * as T from 'three'
import {MergedParts} from './merged.js'
import {inRoom} from './room.js'
import {behindStill,cover,every,hidden,moving,pass,settling,still} from './still.js'

// Most settings of a turn repeat the last angle. Work out a new quaternion
// only when the angle has changed.
for(const [axis,own] of [['x','_x'],['y','_y'],['z','_z']]){
  const {get,set}=Object.getOwnPropertyDescriptor(T.Euler.prototype,axis)
  Object.defineProperty(T.Euler.prototype,axis,{configurable:true,get,set(v){if(v!==this[own])set.call(this,v)}})
}

// Largest shape error of the distant copies, in installed mm. They appear
// only once a pixel covers more than `distant` mm of the engine.
const error=.4
export const distant=.5
// A part which has not moved for this many turns of the main shaft may be kept
// with the parts at rest.
const rest=8

const triangles=g=>(g.index?g.index.count:g.attributes.position.count)/3
const plain=m=>m.isMeshStandardMaterial&&!m.transparent&&!m.alphaTest&&!m.vertexColors&&
  !m.map&&!m.alphaMap&&!m.normalMap&&!m.emissiveMap
// Finishes come and go while the engine runs, such as the lit face of a key.
const ready=o=>{
  for(const m of [].concat(o.material))if(!m.userData.behindStill){inRoom(behindStill(m));m.needsUpdate=true}
}
const finish=m=>[m.metalness,m.roughness,m.emissive.getHex(),m.emissiveIntensity,m.envMapIntensity,m.side,m.flatShading].join()

// Extruded shapes list every corner again for each face which meets there, and
// the graphics card works all of them out. The drawn copy lists each corner
// once, unless its faces differ in direction or lettering. The picture stays
// the same.
const shared=new WeakMap()
export function shareCorners(geometry){
  const every=Object.values(geometry.attributes)
  if(geometry.index||geometry.attributes.position.count<100||every.some(a=>!(a.array instanceof Float32Array)))return geometry
  if(!shared.has(geometry)){
    const from=Object.entries(geometry.attributes).map(([name,a])=>({name,size:a.itemSize,array:a.array}))
    const {count}=geometry.attributes.position,first=[],index=new Uint32Array(count)
    // A table of the corners met so far. It has at least twice as many slots.
    const slots=new Int32Array(2**Math.ceil(Math.log2(2*count))).fill(-1),mask=slots.length-1
    const words=from.map(({size,array})=>({size,bits:new Int32Array(array.buffer,array.byteOffset,array.length)}))
    const same=(i,j)=>words.every(({size,bits})=>{
      for(let k=0;k<size;k++)if(bits[size*i+k]!==bits[size*j+k])return false
      return true
    })
    for(let i=0;i<count;i++){
      let h=0
      for(const {size,bits} of words)for(let k=0;k<size;k++)h=Math.imul(h^bits[size*i+k],0x9e3779b1)^h>>>15
      let slot=(h^h>>>13)&mask
      while(slots[slot]>=0&&!same(first[slots[slot]],i))slot=slot+1&mask
      if(slots[slot]<0){slots[slot]=first.length;first.push(i)}
      index[i]=slots[slot]
    }
    const g=new T.BufferGeometry()
    for(const {name,size,array} of from){
      const to=new array.constructor(size*first.length)
      first.forEach((i,at)=>{for(let k=0;k<size;k++)to[size*at+k]=array[size*i+k]})
      g.setAttribute(name,new T.BufferAttribute(to,size))
    }
    g.setIndex(new T.BufferAttribute(first.length<65536?new Uint16Array(index):index,1))
    shared.set(geometry,g)
  }
  return shared.get(geometry)
}

function shapeOf(geometry){
  const g=new T.BufferGeometry(),{attributes,index}=shareCorners(geometry)
  g.setAttribute('position',attributes.position)
  g.setAttribute('normal',attributes.normal)
  g.setIndex(index??Array.from({length:attributes.position.count},(_,i)=>i))
  return g
}

// Most rods share one unit cylinder, so choose its facets for each radius.
const rounds=new Map()
function coarseRod(g,radius,allowed=error){
  const p=g.parameters
  if(g.type!=='CylinderGeometry'||p.radiusTop!==p.radiusBottom||p.heightSegments!==1||p.thetaLength!==2*Math.PI)return null
  const y=g.attributes.position.getY(0),r=g.attributes.position.getZ(0)
  if(Math.abs(y-p.height/2)>1e-6||Math.abs(r-p.radiusTop)>1e-6)return null
  const slack=Math.min(1,allowed/(radius*p.radiusTop))
  const n=[5,6,8,10,12,16,24].find(n=>1-Math.cos(Math.PI/n)<=slack)
  if(!n||n>=p.radialSegments)return null
  const key=[p.radiusTop,p.height,n,p.openEnded].join()
  if(!rounds.has(key))rounds.set(key,new T.CylinderGeometry(p.radiusTop,p.radiusTop,p.height,n,1,p.openEnded))
  return rounds.get(key)
}
const radial=e=>Math.max(Math.hypot(e[0],e[1],e[2]),Math.hypot(e[8],e[9],e[10]))

// One set of batches, holding every part once. Close views use three.js
// batches, which skip parts outside the picture. Distant views merge them.
function buildSet(parts,shape,merge=false,low=()=>null){
  const root=new T.Group(),groups=new Map()
  for(const part of parts){
    const key=finish(part.material)
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(part)
  }
  const places=new Map()
  for(const group of groups.values()){
    const shapes=new Map()
    for(const part of group){
      const g=shape(part)
      if(!shapes.has(g))shapes.set(g,shapeOf(g))
      const l=low(part)
      if(l&&!shapes.has(l))shapes.set(l,shapeOf(l))
    }
    if(merge){
      const batch=new MergedParts(group.map(p=>shapes.get(shape(p))),group[0].material)
      group.forEach((part,id)=>{batch.setColorAt(id,part.material.color);places.set(part,{batch,id})})
      inRoom(behindStill(batch.material))
      root.add(batch,batch.few)
      continue
    }
    let vertices=0,indices=0
    for(const g of shapes.values()){vertices+=g.attributes.position.count;indices+=g.index.count}
    const material=inRoom(behindStill(Object.assign(group[0].material.clone(),{userData:{}})))
    material.color.setHex(0xffffff)
    const batch=new T.BatchedMesh(group.length,vertices,indices,material)
    batch.sortObjects=false
    batch.frustumCulled=false
    const ids=new Map([...shapes].map(([g,s])=>[g,batch.addGeometry(s)]))
    for(const part of group){
      const id=batch.addInstance(ids.get(shape(part)))
      batch.setColorAt(id,part.material.color)
      batch.setVisibleAt(id,false)
      const l=low(part)
      places.set(part,{batch,id,shapes:l&&[ids.get(shape(part)),ids.get(l)],low:false,seen:false})
    }
    for(const layer of [still,moving,settling])batch.layers.enable(layer)
    root.add(batch)
  }
  return {root,places,fresh:true}
}

function inBackground(jobs,done){
  const shapes=[]
  let next=0,left=jobs.length
  const hands=Array.from({length:Math.max(1,Math.min(4,(navigator.hardwareConcurrency??2)>>1))},()=>{
    const worker=new Worker(new URL('./lod-worker.js',import.meta.url),{type:'module'})
    const more=()=>{if(next<jobs.length){const id=next++;worker.postMessage({id,...jobs[id]})}}
    worker.onmessage=({data:{id,...shape}})=>{
      shapes[id]=shape;more()
      if(--left===0){finish();done(shapes)}
    }
    // Full shapes are always correct, so a failure here only costs speed.
    worker.onerror=e=>{finish();console.warn('Distant shapes unavailable',e.message)}
    more();more()
    return worker
  })
  const finish=()=>hands.forEach(worker=>worker.terminate())
}

export function batchParts(root){
  // Parents come before children, so one pass settles inherited visibility.
  const nodes=[],parts=[],instanced=[],index=new Map()
  // Sizes and mirrored parts are judged from where each part stands.
  root.updateMatrixWorld(true)
  root.traverse(o=>{
    const node={o,parent:index.get(o.parent)??-1,part:null}
    index.set(o,nodes.length);nodes.push(node)
    if(o.isInstancedMesh)instanced.push({o,node:nodes.length-1,full:o.geometry,first:o.geometry,low:null,was:null,copies:null,
      layers:new Uint8Array(o.instanceMatrix.count).fill(still),last:new Float64Array(o.instanceMatrix.count).fill(-Infinity),due:[1,1,1]})
    else if(o.isMesh&&plain(o.material)&&o.matrixWorld.determinant()>0){
      node.part={o,geometry:o.geometry,version:o.geometry.attributes.position.version,material:o.material,
        moves:0,shown:null,direct:false,layer:still,last:-Infinity,small:null}
      if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere()
      parts.push(node.part)
      o.layers.set(hidden)
    }else o.layers.enable(moving)
  })
  // The renderer gets a flat list of the parts which are drawn alone. It need
  // not search the whole engine for them.
  const alone=new T.Group(),listed=new Uint8Array(nodes.length)
  alone.children=[];alone.updateMatrixWorld=()=>{}
  // Flat lists keep the walk over some ten thousand nodes short.
  const objects=nodes.map(n=>n.o),parents=Int32Array.from(nodes,n=>n.parent)
  const spots=objects.map(o=>o.position),turned=objects.map(o=>o.quaternion),sizes=objects.map(o=>o.scale)
  // Where every node stood when its place was last worked out.
  const placed=new Float64Array(10*nodes.length).fill(NaN),moved=new Uint8Array(nodes.length)
  function place(){
    for(let i=0,k=0;i<objects.length;i++,k+=10){
      const p=spots[i],q=turned[i],s=sizes[i],parent=parents[i]
      const own=placed[k]!==p.x||placed[k+1]!==p.y||placed[k+2]!==p.z||placed[k+3]!==q._x||placed[k+4]!==q._y||
        placed[k+5]!==q._z||placed[k+6]!==q._w||placed[k+7]!==s.x||placed[k+8]!==s.y||placed[k+9]!==s.z
      if(own){
        placed[k]=p.x;placed[k+1]=p.y;placed[k+2]=p.z;placed[k+3]=q._x;placed[k+4]=q._y
        placed[k+5]=q._z;placed[k+6]=q._w;placed[k+7]=s.x;placed[k+8]=s.y;placed[k+9]=s.z
        objects[i].updateMatrix()
      }
      if(own||parent>=0&&moved[parent]===1){
        const o=objects[i]
        moved[i]=1
        if(parent<0)o.matrixWorld.copy(o.matrix)
        else o.matrixWorld.multiplyMatrices(objects[parent].matrixWorld,o.matrix)
      }else moved[i]=0
    }
  }
  // Everything drawn from here is already in its place.
  const drawing=new T.Group();drawing.updateMatrixWorld=()=>{}
  // three.js works a finish out again whenever its user changes from one part
  // to many. So the copies have finishes of their own.
  const forMany=new Map()
  function manyOf(material,tinted){
    const key=material.uuid+tinted
    if(!forMany.has(key))forMany.set(key,inRoom(behindStill(Object.assign(material.clone(),{userData:{}}))))
    const own=forMany.get(key)
    own.color.copy(material.color);own.emissive.copy(material.emissive);own.emissiveIntensity=material.emissiveIntensity
    return own
  }
  const shown=new Uint8Array(nodes.length),lows=new Map(),rodLows=new Map()
  let near=buildSet(parts,p=>p.geometry),far=null,current=near
  drawing.add(near.root,alone)

  const eye=new T.Vector3(),point=new T.Vector3(),ball=new T.Sphere(),matrix=new T.Matrix4(),frustum=new T.Frustum()
  // Sort one family of instances by distance and leave out those outside the
  // picture. The original keeps its order for the next update. While parts at
  // rest are kept, each layer has copies of its own, and only the layers which
  // are `due` need sorting again.
  const kinds=[still,moving,settling]
  function sortInstances(entry,range,isFar,keep,least){
    const {o,full,due}=entry,shapes=[isFar&&entry.low||full,entry.low??full].map(shareCorners)
    const copies=entry.copies??=[],used=[0,0,0,0,0,0]
    if(!keep)due.fill(1)
    if(!full.boundingSphere)full.computeBoundingSphere()
    for(let i=0;i<o.count;i++){
      const kind=keep?entry.layers[i]-still:0
      if(!due[kind])continue
      matrix.fromArray(o.instanceMatrix.array,16*i).premultiply(o.matrixWorld)
      ball.copy(full.boundingSphere).applyMatrix4(matrix)
      if(!frustum.intersectsSphere(ball))continue
      const away=ball.center.distanceTo(eye)
      if(ball.radius<least*away)continue
      const k=2*kind+(away-ball.radius>range?1:0),at=used[k]++
      let copy=copies[k]
      if(!copy){
        copy=copies[k]=new T.InstancedMesh(full,o.material,o.instanceMatrix.count)
        copy.frustumCulled=false;copy.name=o.name
        if(o.instanceColor)copy.instanceColor=new T.InstancedBufferAttribute(new Float32Array(o.instanceColor.array.length),3)
        drawing.add(copy)
      }
      matrix.toArray(copy.instanceMatrix.array,16*at)
      if(o.instanceColor)for(let c=0;c<3;c++)copy.instanceColor.array[3*at+c]=o.instanceColor.array[3*i+c]
    }
    copies.forEach((copy,k)=>{
      const kind=k>>1
      if(!due[kind])return
      copy.geometry=shapes[k&1];copy.material=manyOf(o.material,!!o.instanceColor)
      copy.count=used[k];copy.visible=used[k]>0
      copy.layers.set(keep?kinds[kind]:every)
      for(const [a,size] of [[copy.instanceMatrix,16],[copy.instanceColor,3]])if(a&&used[k]){a.addUpdateRange(0,size*used[k]);a.needsUpdate=true}
    })
    due.fill(0)
  }

  // The close batches hold every layer in one list, so choose from it.
  function choose(layer){
    for(const [part,place] of near.places){
      const seen=part.shown===true&&(layer===every||part.layer===layer)
      if(seen!==place.seen){place.seen=seen;place.batch.setVisibleAt(place.id,seen)}
    }
  }
  // Make ready for one pass of the renderer.
  let shows=every
  function show(layer,camera){
    camera.layers.set(layer);pass.value=layer
    if(current===far)for(const batch of far.root.children)if(batch.spans){
      if(layer===every||layer===still)batch.commit()
      else batch.commitFew()
    }
    if(current===near&&layer!==shows)choose(layer)
    shows=layer
  }
  // Which instances of a family have changed since the last picture? Their old
  // places are kept, to find what they covered. Answers 0 for none, 1 for some
  // and 2 for the whole family.
  const some=new Uint8Array(Math.max(1,...instanced.map(({o})=>o.instanceMatrix.count)))
  function altered(entry,visible){
    const {o,was}=entry,now=o.instanceMatrix,tint=o.instanceColor
    if(!was||moved[entry.node]||was.visible!==visible||was.material!==o.material||was.full!==entry.full)return 2
    const shifted=was.version!==now.version,tinted=!!tint&&was.tinted!==tint.version
    if(!shifted&&!tinted&&was.count===o.count)return 0
    const a=now.array,b=was.places
    let any=was.count===o.count?0:1
    for(let i=0,k=0;i<o.count;i++,k+=16){
      let own=i>=was.count
      if(shifted&&!own)for(let c=0;c<16;c++)if(a[k+c]!==b[k+c]){own=true;break}
      if(tinted&&!own)for(let c=3*i;c<3*i+3;c++)if(tint.array[c]!==was.tints[c]){own=true;break}
      some[i]=own?1:0
      if(own)any=1
    }
    was.version=now.version;was.tinted=tint?.version
    return any
  }
  function remember(entry,visible){
    const {o}=entry,was=entry.was??={places:new Float32Array(o.instanceMatrix.array.length),tints:o.instanceColor?.array.slice(),world:new T.Matrix4()}
    was.places.set(o.instanceMatrix.array);if(o.instanceColor)was.tints.set(o.instanceColor.array)
    was.world.copy(o.matrixWorld)
    Object.assign(was,{visible,count:o.count,material:o.material,full:entry.full,version:o.instanceMatrix.version,tinted:o.instanceColor?.version})
  }

  // Has a part which is drawn alone changed its looks? Letters are painted
  // again and lamps are lit without the part moving.
  function redressed(lone,o){
    const now=lone.next;now.length=0;now.push(o.material,o.geometry)
    for(const m of Array.isArray(o.material)?o.material:[o.material])now.push(m.version,m.map?.version,m.color?.r,m.color?.g,m.color?.b,m.emissive?.r,m.emissive?.g,m.opacity)
    const same=now.length===lone.dress.length&&now.every((x,i)=>x===lone.dress[i])
    if(!same){lone.next=lone.dress;lone.dress=now}
    return !same
  }

  // Draw what the scene graph shows now. Beyond `range` mm from the camera
  // a distant copy cannot be told from the full shape. `turns` is the age of
  // the engine, or NaN when parts change for another reason than its motion.
  // With `keep` (the size of the picture) the parts at rest are sorted from
  // the moving ones. The answer says which of the kept picture has to be
  // drawn again: everything, or the holes left by parts which have started to
  // move, and whether other parts have come to rest. The simplified engine
  // leaves out parts which look smaller than `least`, the radius of a part
  // over its distance from the eye.
  let sorted=false,checked=0
  const last={least:0,range:0,eye:new T.Vector3()}
  function sync(isFar,camera,range,turns=NaN,keep=null,least=0){
    place()
    camera.updateMatrixWorld()
    eye.setFromMatrixPosition(camera.matrixWorld)
    const looks=least!==last.least||range!==last.range||!eye.equals(last.eye)
    last.least=least;last.range=range;last.eye.copy(eye)
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const next=isFar&&far?far:near
    if(next!==current){current.root.visible=false;next.root.visible=true;current=next;next.fresh=true}
    const all=current.fresh
    current.fresh=false
    alone.children.length=0
    const again=!!(keep&&(!sorted||all||keep.again)),moves=!Number.isNaN(turns),rested=last=>Math.abs(turns-last)>rest
    let settled=0
    const holes=[]
    sorted=!!keep
    if(!keep&&shows!==every)show(every,camera)
    const settle=!!keep&&!again&&Math.abs(turns-checked)>rest/2
    if(settle||again)checked=turns
    const anew=all||again||looks||settle
    // Which layer does a part belong to now?
    const layerOf=(part,changed)=>{
      if(changed&&moves)part.last=turns
      if(!keep)return part.layer
      if(again)return rested(part.last)?still:moving
      if(changed)return moving
      if(settle&&part.layer===moving&&rested(part.last)){settled++;return settling}
      return part.layer
    }
    // A part leaves the kept picture. What it covered must be drawn again.
    const uncover=(g,world)=>{
      if(!g.boundingBox)g.computeBoundingBox()
      cover(holes,g.boundingBox,world,camera,keep.w,keep.h)
    }
    const isNear=current===near
    for(let i=0;i<objects.length;i++){
      const o=objects[i],parent=parents[i],{part}=nodes[i]
      const visible=o.visible&&(parent<0||shown[parent]===1)
      shown[i]=visible?1:0
      // Whatever hangs from a listed part is found through it.
      const under=parent>=0&&listed[parent]===1
      listed[i]=under?1:0
      // A part showing another finish or shape is drawn by itself.
      const direct=!!part&&(o.material!==part.material||o.geometry!==part.geometry||
        o.geometry.attributes.position.version!==part.version)
      if(part&&direct!==part.direct){part.direct=direct;o.layers.set(direct?every:hidden)}
      if(!under&&(part?direct:o.isMesh||o.isLine||o.isPoints||o.isSprite)){
        if(visible){listed[i]=1;alone.children.push(o)}
        if(!o.isInstancedMesh){
          const lone=nodes[i].lone??={layer:moving,last:-Infinity,shown:false,dress:[],next:[],world:new T.Matrix4(),shape:null}
          const changed=redressed(lone,o)||moved[i]===1||visible!==lone.shown
          if(changed||anew){
            const layer=o.isMesh?layerOf(lone,changed):moving
            if(changed){
              if(keep&&!again&&lone.layer===still&&lone.shown)uncover(lone.shape,lone.world)
              ready(o)
              lone.shown=visible;lone.world.copy(o.matrixWorld);lone.shape=o.geometry
            }
            lone.layer=layer
          }
          o.layers.set(every);o.layers.enable(lone.layer)
        }
      }else if(nodes[i].lone?.shown){
        // It is drawn with the others again.
        const {lone}=nodes[i]
        if(keep&&!again&&lone.layer===still)uncover(lone.shape,lone.world)
        lone.shown=false;lone.dress.length=0
      }
      if(!part)continue
      if(moved[i]===1)part.moves++
      if(least&&visible&&(looks||moved[i]===1||part.small===null)){
        const {center,radius}=part.geometry.boundingSphere
        const size=radius*o.matrixWorld.getMaxScaleOnAxis()/point.copy(center).applyMatrix4(o.matrixWorld).distanceTo(eye)
        // A part of about this size must not come and go as it moves.
        part.small=size<(part.small&&!looks?1.2:1)*least
      }
      const use=visible&&!direct&&!(least&&part.small),changed=moved[i]===1||use!==part.shown
      if(!changed&&!anew)continue
      const place=current.places.get(part),layer=layerOf(part,changed)
      if(keep){
        if(changed&&!again&&part.layer===still&&part.shown){
          place.batch.getMatrixAt(place.id,matrix)
          uncover(part.geometry,matrix)
        }
        if(layer!==part.layer||again){part.layer=layer;place.batch.setLayerAt?.(place.id,layer)}
      }
      if(all||use!==part.shown){
        part.shown=use
        if(!isNear)place.batch.setVisibleAt(place.id,use)
      }
      if(isNear){
        const seen=use&&(shows===every||part.layer===shows)
        if(seen!==place.seen){place.seen=seen;place.batch.setVisibleAt(place.id,seen)}
      }
      if(!use)continue
      // Each set knows how far it has followed the part. One hidden until now
      // may have moved while the other set was drawn.
      if(place.moves!==part.moves){place.moves=part.moves;place.batch.setMatrixAt(place.id,o.matrixWorld)}
      if(place.shapes){
        const {center,radius}=part.geometry.boundingSphere
        const low=point.copy(center).applyMatrix4(o.matrixWorld).distanceTo(eye)-radius*o.matrixWorld.getMaxScaleOnAxis()>range
        if(low!==place.low){place.low=low;place.batch.setGeometryIdAt(place.id,place.shapes[Number(low)])}
      }
    }
    if(!keep)show(every,camera)
    for(const entry of instanced){
      const {o}=entry
      // The engine may choose its own close-up shape on any frame.
      if(o.geometry!==entry.low)entry.full=o.geometry
      entry.low=rodLows.get(o)??lows.get(entry.full)??lows.get(entry.first)??null
      const visible=shown[entry.node]===1,chosen=visible&&(!!keep||least>0||!isFar&&triangles(entry.full)*o.count>5000)
      const changed=altered(entry,visible),{layers,due,was}=entry
      const leave=i=>{
        if(layers[i]!==still||!was?.visible||i>=was.count)return
        uncover(was.full,matrix.fromArray(was.places,16*i).premultiply(was.world))
      }
      if(changed||again||settle)for(let i=0;i<o.count;i++){
        const own=changed===2||changed===1&&some[i]===1
        if(own&&moves)entry.last[i]=turns
        if(!keep)continue
        const before=layers[i]
        let layer=before
        if(again)layer=rested(entry.last[i])?still:moving
        else if(own){leave(i);layer=moving;due[1]=1}
        else if(settle&&layer===moving&&rested(entry.last[i])){settled++;layer=settling}
        if(layer!==before){due[before-still]=due[layer-still]=1;layers[i]=layer}
      }
      // The family may have become smaller.
      if(keep&&!again&&was)for(let i=o.count;i<was.count;i++){leave(i);due[layers[i]-still]=1;layers[i]=moving}
      if(changed)remember(entry,visible)
      o.geometry=isFar&&entry.low||entry.full
      if(again||looks||changed===2)due.fill(1)
      if(chosen&&(!keep||due[0]||due[1]||due[2]))sortInstances(entry,range,isFar,!!keep,least)
      else if(!chosen&&entry.copies)for(const copy of entry.copies)if(copy)copy.visible=false
      if(!chosen)due.fill(1)
      o.layers.set(chosen?hidden:every)
    }
    return keep?{all:again,holes,settled}:null
  }
  // What has come to rest now belongs to the kept picture.
  function settle(){
    for(const part of parts)if(part.layer===settling){
      const {batch,id}=current.places.get(part)
      part.layer=still;batch.setLayerAt?.(id,still)
    }
    for(const {lone,o} of nodes)if(lone?.layer===settling){lone.layer=still;o.layers.set(every);o.layers.enable(still)}
    for(const {layers,due} of instanced)for(let i=0;i<layers.length;i++)if(layers[i]===settling){layers[i]=still;due[0]=due[2]=1}
  }

  // Prepare the distant copies in the background, largest saving first.
  function prepare(done,simplifyAll=inBackground){
    const jobs=new Map()
    const request=(g,scale,count)=>{
      const job=jobs.get(g)??{scale:0,count:0}
      job.scale=Math.max(job.scale,scale);job.count+=count
      jobs.set(g,job)
    }
    const rods=new Map()
    for(const part of parts){
      const rod=coarseRod(part.geometry,radial(part.o.matrixWorld.elements))
      if(rod)rods.set(part,rod)
      else request(part.geometry,part.o.matrixWorld.getMaxScaleOnAxis(),1)
    }
    for(const {o,full} of instanced){
      let scale=0,radius=0
      for(let i=0;i<o.count;i++){
        o.getMatrixAt(i,matrix)
        scale=Math.max(scale,matrix.getMaxScaleOnAxis());radius=Math.max(radius,radial(matrix.elements))
      }
      // Facets show sooner under lettering, so keep the figure drums rounder.
      const rod=radius&&coarseRod(full,radius,o.material.map?error/4:error)
      if(rod)rodLows.set(o,rod)
      // Lettering needs its texture positions, so keep other lettered shapes.
      else if(scale&&!o.material.map)request(full,scale,o.count)
    }
    const list=[...jobs].map(([g,j])=>({g,...j,work:triangles(g)*j.count}))
      .filter(j=>triangles(j.g)>12&&j.work>150).sort((a,b)=>b.work-a.work)
    simplifyAll(list.map(({g,scale})=>({position:g.attributes.position.array,index:g.index?.array??null,tolerance:error/scale})),shapes=>{
      shapes.forEach((shape,i)=>{
        const low=new T.BufferGeometry()
        low.setAttribute('position',new T.BufferAttribute(shape.position,3))
        low.setAttribute('normal',new T.BufferAttribute(shape.normal,3))
        low.setIndex(new T.BufferAttribute(shape.index,1))
        // Keep the original if it could not be reduced usefully.
        if(triangles(low)<.8*triangles(list[i].g))lows.set(list[i].g,low)
      })
      const low=p=>rods.get(p)??lows.get(p.geometry)??null
      far=buildSet(parts,p=>low(p)??p.geometry,true)
      far.root.visible=false
      // Give the close batches both shapes, to use whichever suits each part.
      for(const batch of near.root.children)batch.dispose()
      near.root.removeFromParent()
      current=near=buildSet(parts,p=>p.geometry,false,low)
      drawing.add(near.root,far.root)
      done?.()
    })
  }
  return {drawing,sync,show,settle,prepare,get sets(){return {near,far,parts,instanced}}}
}
