import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { buildCarriage } from './carriage.js'
import { buildEngine } from './engine.js'
import { height as rowHeight } from '../core/transmission.js'

export function viewport(canvas, onChange){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.04
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const scene=new T.Scene()
  const room=new RoomEnvironment(),pmrem=new T.PMREMGenerator(renderer)
  scene.environment=pmrem.fromScene(room,.04).texture
  scene.environmentIntensity=.69
  room.dispose();pmrem.dispose()
  scene.add(new T.HemisphereLight(0xfff8e7,0x878179,.65))
  for(const [x,y,z,color,power] of [[-150,200,80,0xffe2b2,2.25],[90,80,-80,0xffd798,2.8],[40,35,90,0xdaf8ff,.55]]){
    const light=new T.DirectionalLight(color,power)
    if(x<0){
      light.castShadow=true
      light.shadow.mapSize.set(1536,1536)
      Object.assign(light.shadow.camera,{left:-128,right:128,bottom:-102,top:164,near:10,far:490})
      light.shadow.camera.updateProjectionMatrix()
      light.shadow.normalBias=.16;light.shadow.bias=-.00015
    }
    light.position.set(x,y,z);scene.add(light)
  }
  const camera=new T.PerspectiveCamera(30,1,.5,5000)
  const controls=new OrbitControls(camera,canvas)
  controls.enablePan=false;controls.minDistance=44;controls.maxDistance=2000
  controls.maxPolarAngle=1.78;controls.rotateSpeed=.75
  controls.addEventListener('change',onChange)
  const model=buildCarriage()
  model.root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}})
  scene.add(model.root)
  const shadow=document.createElement('canvas')
  shadow.width=shadow.height=256
  const ctx=shadow.getContext('2d')
  const gradient=ctx.createRadialGradient(128,128,20,128,128,127)
  gradient.addColorStop(0,'rgba(0,0,0,.85)');gradient.addColorStop(.62,'rgba(0,0,0,.56)');gradient.addColorStop(1,'rgba(0,0,0,0)')
  ctx.fillStyle=gradient;ctx.fillRect(0,0,256,256)
  const floor=new T.Mesh(new T.PlaneGeometry(325,195),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadow),transparent:true,depthWrite:false}))
  floor.rotation.x=-Math.PI/2;floor.position.y=-20;scene.add(floor)
  const views={
    perspective:[[-12,91,18],[-.36,.31,1],309,333],
    elevation:[[-12,94,0],[0,.04,1],252,284],
    cams:[[-54,177,24],[1,.97,.52],94,122],
    latch:[[53,65,26],[.1,.18,1],50,73],
    trip:[[37,16,19],[1,.14,-.32],34,56],
    carriage:[[40,65,27],[.49,.19,1],114,133],
    racks:[[0,69,5],[.27,1,.55],168,172],
    yoke:[[-75,65,23],[-.54,.14,-1],165,135],
    unit:[[24,22,22],[.31,.5,1],63,108],
    hooks:[[-48,54,5],[-.24,-.14,-1],46,65],
    wires:[[37,53,35],[-.58,.18,1],46,65],
    engine:[[0,113,0],[.18,.4,1],590,1140],
    transfer:[[-238,218,-26],[0,1,.56],320,408],
    selector:[[-336,225,-112],[.94,.48,-.65],35,45],
    returnDrive:[[-310,267,-26],[1,.52,.31],96,160],
    accumulator:[[-237,139,54],[.38,.14,1],319,155],
    product:[[-155,143,82],[-.39,.16,1],337,195],
    millCarry:[[-236,116,58],[.23,.59,-1],55,69],
    mill:[[-217,141,54],[-.19,.17,1],388,434],
    store:[[312,137,-106],[0,.006,1],389,260],
    pickup:[[-185,143,63],[.22,.17,1],326,503],
    coupling:[[19,79.5,125],[-.28,.08,1],29,43],
    takeup:[[46,275,168],[-1,.14,.28],53,63],
    shuttle:[[-336,303,77],[-.18,.56,1],55,90],
    controls:[[33,135,125],[-.55,.27,1],311,150],
    decade:[[-6,140,68],[-.38,.10,1],306,214],
    barrel:[[138,95,55],[.43,.32,1],250,227],
    cards:[[291,115,63],[.07,.31,1],246,318],
    tape:[[291,34,122],[.1,1.2,1],111,248]
  }
  let current='perspective',dpr=Math.min(2,devicePixelRatio),slow=0
  let drawX=0,receiverZ=0
  function follow(x,z){
    controls.target.x+=x;controls.target.z+=z
    camera.position.x+=x;camera.position.z+=z
  }
  function focus(name){
    current=name
    const [target,direction,height,width]=views[name]
    const distance=Math.max(height,width/camera.aspect)/(.5359)
    controls.target.set(...target)
    camera.position.set(...direction).normalize().multiplyScalar(distance).add(controls.target)
    if(name==='hooks')follow(-drawX,0)
    if(['wires','unit','carriage','latch','trip'].includes(name))follow(0,receiverZ)
    controls.update();onChange()
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h) return
    renderer.setPixelRatio(dpr);renderer.setSize(w,h,false)
    camera.aspect=w/h; camera.updateProjectionMatrix();focus(current)
  }
  new ResizeObserver(resize).observe(canvas);resize()
  let engine
  return {focus,setMode(note){
    if(note && !engine){engine=buildEngine();scene.add(engine.root)}
    if(engine)engine.root.visible=note
    model.root.visible=!note
    renderer.shadowMap.enabled=!note
    floor.scale.setScalar(note?4.2:1)
    floor.position.y=note?-28:-20
    focus(note?'engine':'perspective')
  },zoom(factor){
    camera.position.sub(controls.target).multiplyScalar(factor).add(controls.target)
    controls.update()
  },draw(frame,dt,row){
    if(dt>40 && dt<300 && ++slow===20 && dpr>.8){
      dpr=Math.max(.8,dpr*.8);renderer.setPixelRatio(dpr);slow=0
    }
    if(model.root.visible){
      const z=frame.reverse?20:0
      if(current==='hooks')follow(drawX-frame.pull,0)
      if(['wires','unit','carriage','latch','trip'].includes(current))follow(0,z-receiverZ)
      drawX=frame.pull;receiverZ=z
    }
    if(current==='transfer'){
      const route=frame.stroke.route
      const right=route?Math.max(-91,route.input.x,route.output.x):-91
      const x=(right-384)/2
      if(views.transfer[0][0]!==x){
        views.transfer[0][0]=x
        views.transfer[3]=right+490
        focus(current)
      }
      const y=rowHeight(row)
      camera.position.y+=y-controls.target.y
      controls.target.y=views.transfer[0][1]=y
    }
    if(current==='selector'){
      const port=frame.stroke.route?.input
      const [target,direction]=views.selector
      const x=port?.x??-336,z=(port?.z??-106)-(port?.bank.side??1)*6
      if(target[0]!==x||target[2]!==z){
        target[0]=x;target[2]=z
        direction[2]=z>0?.65:-.65
        focus(current)
      }
      const y=rowHeight(row)+7
      camera.position.y+=y-controls.target.y
      controls.target.y=target[1]=y
    }
    if(current==='millCarry'){
      const y=rowHeight(row)+5
      camera.position.y+=y-controls.target.y
      controls.target.y=views.millCarry[0][1]=y
    }
    floor.visible=current!=='transfer'&&current!=='selector'
    const stats=model.root.visible?model.update(frame):engine.update(frame,camera.position.distanceTo(controls.target)<800,current,row)
    renderer.render(scene,camera)
    return stats
  }}
}
