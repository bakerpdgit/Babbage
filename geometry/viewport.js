import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { buildCarriage } from './carriage.js'
import {banks} from '../core/comparator.js'
import { buildEngine } from './engine.js'
import { batchParts, distant } from './batch.js'
import { inRoom, lightRoom } from './room.js'
import { best, pacer, picture } from './picture.js'
import { behindStill, still } from './still.js'
import { height as rowHeight } from '../core/transmission.js'

const speck=6 // points of the page, from the middle of a part to its edge

export function viewport(canvas, onChange){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:false,powerPreference:'high-performance'})
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.04
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const scene=new T.Scene()
  // Parts are read between their update and the drawing, so do it once here.
  scene.matrixWorldAutoUpdate=false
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
  for(const o of scene.children)o.layers.enableAll()
  const camera=new T.PerspectiveCamera(30,1,.5,8000)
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
  floor.layers.enable(still)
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
    engine:[[30,98,30],[.24,.38,1],937,1350],
    steam:[[114,-33,250],[.1,.25,1],295,496],
    shaft:[[24,-47,190],[-1,.05,.55],197,336],
    transfer:[[-238,218,-26],[0,1,.56],320,408],
    selector:[[-336,225,-112],[.94,.48,-.65],35,45],
    returnDrive:[[-310,267,-26],[1,.52,.31],96,160],
    accumulator:[[-237,139,54],[.38,.14,1],319,155],
    product:[[-155,143,82],[-.39,.16,1],337,195],
    millCarry:[[-236,116,58],[.23,.59,-1],55,69],
    camTrain:[[7,-51,354],[-.93,.65,.48],76,118],
    tripValve:[[166,-10,260],[1,.18,.09],19,29],
    barring:[[24,-52,390],[.42,.24,1],33,57],
    rearDrive:[[-228,275,22],[.16,.56,-1],162,374],
    limits:[[-236,277,71],[.42,.25,-1],22,34],
    resetGear:[[-364,230.8,63],[.68,.4,1],34,45],
    signs:[[-336,276,43],[.63,.27,1],55,111],
    resultSign:[[-252,274,54],[.12,.25,1],34,49],
    guard:[[-196,213.5,40],[1,.45,.38],34,54],
    differential:[[-334,282,36],[.14,.72,1],35,78],
    routing:[[-240,300,176],[.34,.16,1],53,108],
    outputDrive:[[-255,300,18],[.54,.12,-1],38,57],
    finishStops:[[-296,9,-60],[.4,.6,1],21,35],
    counter:[[-322,22.8,63],[-.1,.93,1],29,54],
    countWheel:[[-308,18.1,54],[.23,.17,1],58,66],
    countKey:[[-153,12,47],[-.26,.12,1],17,27],
    headDrive:[[-208,273,142],[.41,.78,-1],166,428],
    compare:[[-250,144,91],[.28,.39,1],394,386],
    beam:[[-279,275,149],[.04,1,.26],38,74],
    feeler:[[-364,261.5,65],[-.9,.42,.8],30,44],
    mill:[[-217,141,54],[-.19,.17,1],388,434],
    store:[[312,137,-106],[0,.006,1],389,260],
    pickup:[[-185,143,63],[.22,.17,1],326,503],
    coupling:[[19,79.5,125],[-.28,.08,1],29,43],
    takeup:[[46,275,168],[-1,.14,.28],53,63],
    shuttle:[[-336,303,77],[-.18,.56,1],55,90],
    controls:[[33,135,125],[-.55,.27,1],311,150],
    decade:[[-6,140,68],[-.38,.10,1],306,214],
    barrel:[[138,74,101],[1,.12,.38],150,150],
    decoderCams:[[9,311,74],[.6,1,.49],72,95],
    gauge:[[164,98,188],[1,.27,.36],125,178],
    reels:[[250,420,75],[.77,.25,1],50,56],
    selectorCams:[[9,335,57],[.76,.42,1],35,54],
    pilotDrive:[[212,222,207],[1,.4,.78],88,85],
    changeFork:[[266,420,74],[.25,1,1],52,78],
    pitchLocks:[[157,396.5,71],[.16,.24,1],17,26],
    lockTongue:[[134,314,88],[.35,.3,1],24,32],
    winders:[[12,318,90],[.85,.42,1],36,46],
    distributor:[[217,180,187],[1,.69,.52],34,48],
    barrelCams:[[81,311,75],[.24,1,.67],116,170],
    ratioLever:[[138,352,64],[.22,.17,1],125,123],
    decoder:[[144,74,124],[.23,.1,1],124,85],
    bankLever:[[164,292,128],[.3,.38,1],57,74],
    faceDrive:[[137,311,55],[.72,.21,1],88,90],
    barrelRods:[[138,24,119],[1,.21,.12],56,85],
    entry:[[185,143,112],[-.19,.78,1],84,147],
    cardDrive:[[293,222,72],[.28,.42,1],118,235],
    number:[[361,131,70],[.025,.045,1],48,78],
    numberStops:[[361,142,106],[.12,.13,1],62,80],
    operation:[[221,131,70],[.025,.045,1],48,78],
    keys:[[224,130,115],[-.035,1,.58],44,66],
    variable:[[291,131,70],[.025,.045,1],48,78],
    address:[[290,138,132],[-.42,.62,1],66,92],
    storeSelect:[[-80,328,-110],[-.34,.3,1],84,150],
    digitStops:[[520,150,-60],[.75,.3,1],220,320],
    backing:[[514,140,46],[.35,.3,1],62,96],
    supervisor:[[466,420,66],[.45,.42,1],110,170],
    countdown:[[-150,343,178],[.38,.42,1],52,92],
    beams:[[-116,288,170],[.5,.5,1],44,72],
    printer:[[384,142,-70],[.34,.2,1],300,250],
    pins:[[274,128,83],[-.93,.27,1],42,58],
    cards:[[291,115,63],[.07,.31,1],246,318]
  }
  let current='perspective'
  const pace=pacer(),paper=picture(renderer)
  let drawX=0,receiverZ=0,pacedAt=2,quality='auto'
  scene.add(paper.back)
  // The parts at rest are kept between pictures as long as nobody moves the
  // camera, and while the engine runs without a jump.
  const seen={at:new T.Matrix4(),lens:new T.Matrix4(),size:'',view:'',calm:0,turns:0,ran:0,kept:false}
  function resting(turns,size){
    const same=seen.at.equals(camera.matrixWorld)&&seen.lens.equals(camera.projectionMatrix)&&seen.size===size
    seen.calm=same?seen.calm+1:0
    seen.at.copy(camera.matrixWorld);seen.lens.copy(camera.projectionMatrix);seen.size=size
    const step=turns-seen.turns
    if(!(step>=0&&step<.5))seen.ran=0
    else seen.ran+=step
    seen.moves=seen.ran>0&&seen.view===current
    seen.turns=turns;seen.view=current
    return seen.calm>(seen.kept?0:7)&&seen.ran>0&&seen.moves
  }
  function follow(x,z){
    controls.target.x+=x;controls.target.z+=z
    camera.position.x+=x;camera.position.z+=z
  }
  function focus(name){
    current=name
    const [target,direction,height,width]=views[name]
    const distance=Math.max(height,width/camera.aspect)/(.5359)
    // The whole Engine only fits on a phone from much further away.
    controls.maxDistance=Math.max(2000,1.25*distance)
    controls.target.set(...target)
    camera.position.set(...direction).normalize().multiplyScalar(distance).add(controls.target)
    if(name==='hooks')follow(-drawX,0)
    if(['wires','unit','carriage','latch','trip'].includes(name))follow(0,receiverZ)
    controls.update();onChange()
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h) return
    renderer.setSize(w,h,false);pace.look(current,true,pacedAt,quality)
    camera.aspect=w/h; camera.updateProjectionMatrix();focus(current)
  }
  new ResizeObserver(resize).observe(canvas);resize()
  let engine,batch
  return {focus,get engine(){return engine},setMode(note){
    if(note && !engine){
      engine=buildEngine()
      lightRoom(renderer,scene.environment)
      engine.root.traverse(o=>{if(o.isMesh)for(const m of [].concat(o.material))inRoom(behindStill(m))})
    }
    if(engine)engine.root.visible=note
    paper.drop();seen.kept=false
    if(batch)batch.drawing.visible=note
    model.root.visible=!note
    renderer.shadowMap.enabled=!note
    floor.scale.setScalar(note?4.2:1)
    floor.position.y=note?-136:-20
    scene.updateMatrixWorld()
    focus(note?'engine':'perspective')
  },zoom(factor){
    camera.position.sub(controls.target).multiplyScalar(factor).add(controls.target)
    controls.update()
  },due:now=>pace.due(now),
  // One of the choices in picture.js. The simplified engine leaves out every
  // part which would be a speck.
  setQuality(name){if(name!==quality){quality=name;pace.look(current,true,pacedAt,quality);onChange()}},
  // `speed` is in turns a second, and nothing for an engine at rest.
  draw(frame,dt,row,speed){
    if(speed){
      pacedAt=speed
      pace.look(current,false,speed,quality,seen.kept);pace.frame(dt,performance.now())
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
    if(current==='limits'){
      const p=frame.stroke.axis==='P'
      follow((p?-124:-236)-controls.target.x,(p?117:71)-controls.target.z)
    }
    if(current==='resetGear'&&frame.stroke.reset){
      const port=frame.stroke.reset.input
      const upper=port.id==='P'&&row>=16
      const x=upper?-140:port.x,z=(upper?100:port.z)-port.bank.side*9
      const y=rowHeight(upper?row-16:row)+12.8
      if(Math.sign(controls.target.z)!==Math.sign(z)){
        views.resetGear[1][2]=Math.sign(z)
        focus(current)
      }
      follow(x-controls.target.x,z-controls.target.z)
      camera.position.y+=y-controls.target.y
      controls.target.y=y
    }
    if(['resultSign','guard','finishStops'].includes(current)){
      const s=frame.stroke
      const q=(s.reading?.which??s.rounding?.which)==='Q'
      const [x,y,z]=current==='guard'?(q?[-84,21.5,40]:[-196,213.5,40]):
        current==='finishStops'?(s.stamp?[-271.5,265,-60]:[-296,9,-60]):
        s.kind==='zero'?[-264,230.8,64]:[-252,274,54]
      follow(x-controls.target.x,z-controls.target.z)
      camera.position.y+=y-controls.target.y
      controls.target.y=y
    }
    if((current==='counter'||current==='countWheel')&&frame.stroke.counter){
      const c=frame.stroke.counter
      const close=current==='counter'
      const x=c.axis==='J'?-308-(close?14:0):-84+(close?14:0)
      follow(x-controls.target.x,0)
      const y=(close?22.8:18.1)+16*c.row
      camera.position.y+=y-controls.target.y
      controls.target.y=y
    }
    if(current==='feeler'&&frame.stroke.probe){
      const tip=frame.stroke.probe.a
      const {x,z}=banks[tip.bank]
      follow(x-controls.target.x,z+12-controls.target.z)
      camera.position.y+=tip.y-controls.target.y
      controls.target.y=tip.y
    }
    if(current==='millCarry'){
      const y=rowHeight(row)+5
      camera.position.y+=y-controls.target.y
      controls.target.y=views.millCarry[0][1]=y
    }
    floor.visible=current!=='transfer'&&current!=='selector'
    // Beyond this range one pixel covers more than `distant` installed mm.
    const reach=camera.position.distanceTo(controls.target)
    const range=distant*canvas.clientHeight*Math.min(2,devicePixelRatio)/(2*Math.tan(camera.fov*Math.PI/360)),isFar=reach>range
    const stats=model.root.visible?model.update(frame):engine.update(frame,reach<800&&!isFar,current,row)
    // The engine's own parts are placed by its batches.
    if(model.root.visible)scene.updateMatrixWorld()
    camera.updateMatrixWorld()
    const [samples,scale,ticks]=speed?pace.grade:best
    let work=null
    if(engine?.root.visible){
      const first=!batch
      if(first){
        batch=batchParts(engine.root)
        scene.add(batch.drawing)
        // Until the distant shapes are ready every picture takes longer.
        batch.prepare(()=>{pace.anew();onChange()})
      }
      const {x:w,y:h}=paper.measure(scale),turns=frame.cycle+frame.phi/360
      const keep=resting(turns,[w,h,isFar,quality].join())&&speed<=3
      const least=quality==='simple'?speck*2*Math.tan(camera.fov*Math.PI/360)/canvas.clientHeight:0
      // Prepare the graphics card for moving pictures while the waiting sign is
      // still up, so that Play starts at once.
      if(first)paper.drawMoving(scene,camera,[samples,scale],batch,batch.sync(isFar,camera,range,NaN,{w,h,again:true}))
      work=batch.sync(isFar,camera,range,seen.moves?turns:NaN,keep?{w,h,again:!seen.kept}:null,least)
      seen.kept=keep
    }
    if(work)paper.drawMoving(scene,camera,[samples,scale],batch,work)
    else paper.draw(scene,camera,[samples,scale])
    const record=canvas.picture??={frames:0}
    record.frames++;Object.assign(record,{samples,scale,ticks,kept:!!work})
    return stats
  }}
}
