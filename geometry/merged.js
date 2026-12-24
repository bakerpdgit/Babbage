// One draw for many separately moving parts. Every vertex names its part,
// and the shader looks up where that part is and what colour it has. This
// suits a distant view, where nearly every part is on screen.
import * as T from 'three'
import {every,moving,pass,settling,still} from './still.js'

export class MergedParts extends T.Mesh{
  // shapes[i] is an indexed geometry for part i.
  constructor(shapes,base){
    let vertices=0,indices=0
    for(const g of shapes){vertices+=g.attributes.position.count;indices+=g.index.count}
    const position=new Float32Array(3*vertices),normal=new Float32Array(3*vertices)
    const owner=new Uint16Array(vertices),all=new Uint32Array(indices),spans=[]
    if(shapes.length>65535)throw Error('Too many parts in one draw')
    let v=0,k=0
    shapes.forEach((g,part)=>{
      const n=g.attributes.position.count,index=g.index
      position.set(g.attributes.position.array,3*v);normal.set(g.attributes.normal.array,3*v)
      owner.fill(part,v,v+n)
      spans.push([k,index.count])
      for(let i=0;i<index.count;i++)all[k+i]=v+index.getX(i)
      v+=n;k+=index.count
    })
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.BufferAttribute(position,3))
    geometry.setAttribute('normal',new T.BufferAttribute(normal,3))
    geometry.setAttribute('part',new T.BufferAttribute(owner,1))
    geometry.setIndex(new T.BufferAttribute(new Uint32Array(indices),1).setUsage(T.DynamicDrawUsage))
    geometry.setDrawRange(0,0)
    // Three rows of the part's matrix, then its colour and visibility.
    const width=Math.min(4096,4*Math.ceil(Math.sqrt(shapes.length)))
    const height=Math.ceil(4*shapes.length/width)
    const data=new T.DataTexture(new Float32Array(4*width*height),width,height,T.RGBAFormat,T.FloatType)
    super(geometry,partMaterial(base,data))
    // The moving parts have a short list of their own.
    const few=new T.BufferGeometry()
    for(const name of ['position','normal','part'])few.setAttribute(name,geometry.attributes[name])
    few.setIndex(new T.BufferAttribute(new Uint32Array(indices),1).setUsage(T.DynamicDrawUsage))
    few.setDrawRange(0,0)
    this.few=new T.Mesh(few,this.material)
    this.layers.set(every);this.layers.enable(still)
    this.few.layers.set(moving);this.few.layers.enable(settling)
    this.frustumCulled=this.few.frustumCulled=false
    Object.assign(this,{all,spans,data,shown:new Uint8Array(shapes.length),drawn:new Uint8Array(shapes.length),
      drawnCount:0,hidden:0,stale:false,layer:new Uint8Array(shapes.length).fill(still),listed:new Uint8Array(shapes.length),fewStale:false})
  }
  setColorAt(id,color){
    this.data.image.data.set([color.r,color.g,color.b],16*id+12)
    this.data.needsUpdate=true
  }
  setMatrixAt(id,matrix){
    const e=matrix.elements,out=this.data.image.data
    for(let row=0;row<3;row++)for(let c=0;c<4;c++)out[16*id+4*row+c]=e[4*c+row]
    this.data.needsUpdate=true
  }
  getMatrixAt(id,matrix){
    const d=this.data.image.data,k=16*id
    return matrix.set(d[k],d[k+1],d[k+2],d[k+3],d[k+4],d[k+5],d[k+6],d[k+7],d[k+8],d[k+9],d[k+10],d[k+11],0,0,0,1)
  }
  setLayerAt(id,layer){
    if(this.layer[id]===layer)return
    this.layer[id]=layer
    if(this.shown[id]){this.data.image.data[16*id+15]=layer;this.data.needsUpdate=true}
    if(!this.listed[id]!==(layer===still||!this.shown[id]))this.fewStale=true
  }
  setVisibleAt(id,visible){
    if(!!this.shown[id]===visible)return
    this.shown[id]=visible?1:0
    this.data.image.data[16*id+15]=visible?this.layer[id]:0
    this.data.needsUpdate=true
    if(visible&&this.layer[id]!==still&&!this.listed[id])this.fewStale=true
    // A hidden part shrinks to nothing at once. Leave it in the draw until
    // enough are hidden to be worth listing the triangles again.
    if(!this.drawn[id])this.stale=true
    else this.hidden+=visible?-this.spans[id][1]:this.spans[id][1]
  }
  commit(){
    if(!this.stale&&this.hidden<=.25*this.drawnCount)return
    const index=this.geometry.index
    let n=0
    this.spans.forEach(([start,count],id)=>{
      this.drawn[id]=this.shown[id]
      if(!this.shown[id])return
      index.array.set(this.all.subarray(start,start+count),n)
      n+=count
    })
    index.addUpdateRange(0,n);index.needsUpdate=true
    this.geometry.setDrawRange(0,n)
    this.drawnCount=n;this.hidden=0;this.stale=false
  }
  commitFew(){
    if(!this.fewStale)return
    const {index}=this.few.geometry
    let n=0
    this.spans.forEach(([start,count],id)=>{
      this.listed[id]=this.shown[id]&&this.layer[id]!==still?1:0
      if(!this.listed[id])return
      index.array.set(this.all.subarray(start,start+count),n)
      n+=count
    })
    index.addUpdateRange(0,n);index.needsUpdate=true
    this.few.geometry.setDrawRange(0,n)
    this.fewStale=false
  }
}

function partMaterial(base,data){
  const material=base.clone();material.userData={}
  material.color.setHex(0xffffff)
  material.customProgramCacheKey=()=>'merged parts'
  material.onBeforeCompile=shader=>{
    shader.uniforms.partData={value:data}
    shader.uniforms.partPass=pass
    const add=(stage,chunk,code)=>{
      const at='#include <'+chunk+'>'
      if(!shader[stage].includes(at))throw Error('Shader has no '+chunk)
      shader[stage]=shader[stage].replace(at,at+'\n'+code)
    }
    add('vertexShader','common',`attribute float part;
uniform highp sampler2D partData;
uniform float partPass;
varying vec3 vPartColor;
vec4 partRow(int row){
  int i=int(part)*4+row,w=textureSize(partData,0).x;
  return texelFetch(partData,ivec2(i%w,i/w),0);
}`)
    add('vertexShader','beginnormal_vertex',`vec4 partX=partRow(0),partY=partRow(1),partZ=partRow(2),partTint=partRow(3);
objectNormal/=partX.xyz*partX.xyz+partY.xyz*partY.xyz+partZ.xyz*partZ.xyz;
objectNormal=vec3(dot(partX.xyz,objectNormal),dot(partY.xyz,objectNormal),dot(partZ.xyz,objectNormal));
vPartColor=partTint.rgb;`)
    add('vertexShader','begin_vertex',`transformed=vec3(dot(partX,vec4(position,1.)),dot(partY,vec4(position,1.)),dot(partZ,vec4(position,1.)))*(partTint.a>0.&&(partPass==0.||partPass==partTint.a)?1.:0.);`)
    add('fragmentShader','common','varying vec3 vPartColor;')
    add('fragmentShader','color_fragment','diffuseColor.rgb*=vPartColor;')
  }
  return material
}
