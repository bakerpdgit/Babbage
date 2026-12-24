// One draw for many separately moving parts. Every vertex names its part,
// and the shader looks up where that part is and what colour it has. This
// suits a distant view, where nearly every part is on screen.
import * as T from 'three'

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
    this.frustumCulled=false
    Object.assign(this,{all,spans,data,shown:new Uint8Array(shapes.length),drawn:new Uint8Array(shapes.length),
      drawnCount:0,hidden:0,stale:false})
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
  setVisibleAt(id,visible){
    if(!!this.shown[id]===visible)return
    this.shown[id]=visible?1:0
    this.data.image.data[16*id+15]=visible?1:0
    this.data.needsUpdate=true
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
    index.needsUpdate=true
    this.geometry.setDrawRange(0,n)
    this.drawnCount=n;this.hidden=0;this.stale=false
  }
}

function partMaterial(base,data){
  const material=base.clone();material.userData={}
  material.color.setHex(0xffffff)
  material.customProgramCacheKey=()=>'merged parts'
  material.onBeforeCompile=shader=>{
    shader.uniforms.partData={value:data}
    const add=(stage,chunk,code)=>{
      const at='#include <'+chunk+'>'
      if(!shader[stage].includes(at))throw Error('Shader has no '+chunk)
      shader[stage]=shader[stage].replace(at,at+'\n'+code)
    }
    add('vertexShader','common',`attribute float part;
uniform highp sampler2D partData;
varying vec3 vPartColor;
vec4 partRow(int row){
  int i=int(part)*4+row,w=textureSize(partData,0).x;
  return texelFetch(partData,ivec2(i%w,i/w),0);
}`)
    add('vertexShader','beginnormal_vertex',`vec4 partX=partRow(0),partY=partRow(1),partZ=partRow(2),partTint=partRow(3);
objectNormal/=partX.xyz*partX.xyz+partY.xyz*partY.xyz+partZ.xyz*partZ.xyz;
objectNormal=vec3(dot(partX.xyz,objectNormal),dot(partY.xyz,objectNormal),dot(partZ.xyz,objectNormal));
vPartColor=partTint.rgb;`)
    add('vertexShader','begin_vertex',`transformed=vec3(dot(partX,vec4(position,1.)),dot(partY,vec4(position,1.)),dot(partZ,vec4(position,1.)))*partTint.a;`)
    add('fragmentShader','common','varying vec3 vPartColor;')
    add('fragmentShader','color_fragment','diffuseColor.rgb*=vPartColor;')
  }
  return material
}
