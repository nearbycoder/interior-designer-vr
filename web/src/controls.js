import {clamp,rad,scaledAdd,difference} from './camera.js'
import {angle,typeOf,SURFACE,length} from './workspace.js'
import {tourFrame} from './tour.js'
import { $,icon } from './ui.js'
import {drawSpacing} from './spacing.js'
import {messages} from './studio.js'

export class Controls {
  constructor(app,canvas){
    this.app=app
    this.canvas=canvas
    this.pointers=new Map()
    this.keys=new Set()
    this.reset()
    this.pending=0
    this.previous=0
    this.reducedMotion=matchMedia("(prefers-reduced-motion: reduce)")
    this.tick=this.tick.bind(this)
    canvas.addEventListener('pointerdown',e=>this.down(e))
    canvas.addEventListener('pointermove',e=>this.move(e))
    canvas.addEventListener('pointerup',e=>this.up(e))
    canvas.addEventListener('pointercancel',()=>this.cancel())
    canvas.addEventListener('lostpointercapture',e=>{if(this.pointers.has(e.pointerId))this.cancel()})
    canvas.addEventListener('contextmenu',e=>e.preventDefault())
    canvas.addEventListener('wheel',e=>{e.preventDefault();this.zoom(e.deltaY*0.00125)},{passive:false})
    canvas.addEventListener('dblclick',e=>{
      if(this.app.view==='walk')this.teleport(...this.point(e))
      else this.app.setView('walk')
    })
    window.addEventListener('keydown',e=>this.key(e))
    window.addEventListener('keyup',e=>this.keys.delete(e.code))
    window.addEventListener('blur',()=>{this.keys.clear();this.cancel()})
    document.addEventListener('visibilitychange',()=>{
      this.app.sound.update(this.app.active)
      if(!document.hidden)this.request()
    })
    canvas.addEventListener('webglcontextlost',()=>app.alert('Graphics paused. Waiting for the browser to restore the scene.','error'))
    canvas.addEventListener('webglcontextrestored',()=>this.request())
  }
  reset(){
    this.keys.clear()
    this.pointers.clear()
    this.drag=null
    this.pinch=null
    this.tour=null
    this.lastTap=0
    this.walkStick=null
    this.recording=false
    this.hoverAt=0
    this.lastHit=null
  }
  get camera(){return this.app.scene.camera}
  get span(){
    const [a,b]=Array.from(this.pointers.values())
    return a&&b?Math.hypot(b.x-a.x,b.y-a.y):0
  }
  request(){
    if(!this.pending&&this.app.active&&!this.app.xr&&!this.app.xrBusy)this.pending=requestAnimationFrame(this.tick)
  }
  tick(now){
    this.pending=0
    const a=this.app
    if(!a.active||a.xr||a.xrBusy||!a.plan||a.captureBusy)return
    if(a.view==='plan'&&!this.tour)return
    const dt=Math.min(0.061,(now-this.previous)*0.001)
    this.previous=now
    const idle=!this.tour&&!this.keys.size&&!this.drag&&!this.walkStick&&!this.recording
    if(this.tour){
      const t=this.tour
      if(t.started===null)t.started=now
      const elapsed=now-t.started
      const f=Math.min(0.999999,elapsed/t.duration)
      const n=f*t.path.length
      tourFrame(a.camera,a.viewRoom,a.scope,t.path[Math.floor(n)],n%1)
      const progress=$('#tour-time')
      if(progress)progress.style.width=(f*100)+'%'
      if(elapsed>=t.duration){this.stopTour();return}
    } else if(!$('#modal').open) {
      const active=code=>Number(this.keys.has(code))
      const forward=active('KeyW')-active('KeyS')+(this.walkStick?.z||0)
      const right=active('KeyD')-active('KeyA')+(this.walkStick?.x||0)
      if(forward||right)this.walk(right,forward,dt)
      const turn=active('ArrowRight')-active('ArrowLeft')
      const tilt=active('ArrowUp')-active('ArrowDown')
      if(turn||tilt)this.look(turn*dt*1.47,tilt*dt)
    }
    a.scene.draw(now)
    if(a.measure)this.drawMeasure()
    else if(a.tab==='spacing'||this.drag?.piece&&this.drag.did&&a.view!=='walk')drawSpacing(a,this.canvas,!!this.drag?.did)
    else if($('#tape-overlay .clearance-hud'))$('#tape-overlay').innerHTML=''
    clearTimeout(this.emberTimer)
    if(!idle||a.scene.renderer.stats.compiling>0||a.scene.renderer.programs.waiting.length)this.request()
    else if(a.view==='walk'&&!this.reducedMotion.matches&&!document.hidden&&!$('#modal').open&&
        a.scope.pieces.some(v=>v.room===a.status.room&&v.power>0&&['fireplace','stove'].includes(typeOf(v).model))){
      this.emberTimer=setTimeout(()=>this.request(),54)
    }
  }
  tourStart(recording=false){
    const a=this.app
    this.cancel()
    this.keys.clear()
    this.tour={started:null,duration:recording?16000:28000,path:recording?[0,1,2,4]:[0,1,4,2,3],return:a.view}
    this.recording=recording
    a.tab=''
    a.tool='select'
    a.showHelp=false
    a.scene.grid=false
    a.scene.guides=false
    a.view='walk'
    a.draw()
    this.request()
  }
  stopTour(silent=false){
    if(!this.tour)return
    const a=this.app
    const mode=this.tour.return
    this.tour=null
    this.recording=false
    a.scene.guides=!a.status.before
    a.scene.grid=!a.status.before&&a.prefs.grid
    this.onEnd?.()
    this.onEnd=null
    a.setView(mode,!silent)
  }
  point(e){
    const rect=this.canvas.getBoundingClientRect()
    return [(e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height]
  }
  down(e){
    if(e.button>2)return
    const a=this.app
    if(this.tour){this.stopTour();return}
    if(a.captureBusy||a.xr)return
    e.preventDefault()
    this.canvas.focus({preventScroll:true})
    this.canvas.setPointerCapture(e.pointerId)
    this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
    if(this.pointers.size>=2){
      this.pinch=this.span
      if(this.drag?.piece)a.g.command('cancel')
      this.drag=null
      this.request()
      return
    }
    const [u,v]=this.point(e)
    const hit=a.scene.hit(u,v)
    const piece=hit&&hit.id<SURFACE?a.plan.pieces.find(p=>p.id===hit.id):null
    const movePiece=!['opening','fitted','scheme'].includes(a.tab)&&a.editable&&a.tool==='select'&&e.button===0&&!e.shiftKey&&piece&&!piece.locked&&!a.linkOrigin
    this.drag={fromX:e.clientX,fromY:e.clientY,x:e.clientX,y:e.clientY,id:e.pointerId,hit,piece:movePiece?piece:null,did:false,
      start:this.camera.floor(u,v,hit?.y||0),button:e.button,pan:e.shiftKey||e.button===1,
      u,v,angle:piece?.angle||0,invalid:0}
    this.request()
  }
  move(e){
    const a=this.app
    if(!this.pointers.has(e.pointerId)){
      if(e.pointerType==='touch'||this.drag||a.captureBusy||this.tour||!a.active||performance.now()-this.hoverAt<34)return
      this.hoverAt=performance.now()
      const pos=this.point(e),hit=a.scene.hit(...pos)
      this.canvas.style.cursor=a.tool==='measure'||a.tool==='eyedropper'?'crosshair':a.tool==='paint'?'cell':hit?.id&&hit.id<SURFACE?'grab':a.view==='walk'?'default':'grab'
      if(a.tool==='measure'&&a.measure?.drawing&&hit){
        a.measure.b=[hit.x,hit.y,hit.z]
        this.request()
      }
      return
    }
    this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
    if(this.pinch!==null&&this.pointers.size>=2){
      const span=this.span
      this.zoom(Math.log(Math.max(this.pinch,1)/Math.max(span,1)))
      this.pinch=span
      return
    }
    const d=this.drag
    if(!d||e.pointerId!==d.id)return
    const dx=e.clientX-d.x,dy=e.clientY-d.y
    if(!d.did&&Math.hypot(e.clientX-d.fromX,e.clientY-d.fromY)<(e.pointerType==='touch'?8:4))return
    if(!d.did&&d.piece){
      if(a.g.command('select',d.piece.id))return
      a.status=a.g.status()
      this.canvas.style.cursor='grabbing'
    }
    d.did=true;d.x=e.clientX;d.y=e.clientY
    if(d.piece){
      this.preview(...this.point(e))
    }else {
      this.canvas.style.cursor='grabbing'
      if(d.pan&&this.camera.orbit)this.pan(dx,dy)
      else{
        const scale=e.pointerType==='touch'?0.0055:0.004
        this.look(-dx*scale,dy*scale)
      }
    }
    this.request()
  }
  preview(u,v) {
    const a=this.app,d=this.drag,c=this.camera,p=d.piece
    const r=a.plan.rooms[p.room]
    let pos=c.floor(u,v,d.hit.y)
    let start=d.start
    if(typeOf(p).mount===2) {
      // Intersect the wall under the cursor so art can move vertically or around corners.
      const dir=c.ray(u,v),origin=c.pos
      let t=Infinity
      for(const [i,center,extent] of [[0,r.x,r.w],[2,r.z,r.d]]){
        if(Math.abs(dir[i])<0.00001)continue
        for(const sign of [1,-1]){
          const at=(center+sign*extent/2-origin[i])/dir[i]
          const q=scaledAdd(origin,dir,at)
          if(at>0&&at<t&&Math.abs(q[0]-r.x)<=r.w/2+0.01&&Math.abs(q[2]-r.z)<=r.d/2+0.01)t=at
        }
      }
      if(Number.isFinite(t)){
        const target=scaledAdd(origin,dir,t)
        pos=target
        start=[d.hit.x,d.hit.y,d.hit.z]
        d.yOffset=clamp(p.y+target[1]-d.hit.y,0,r.h-p.h)
      }
    }
    if(!pos||!start){
      const dir=c.ray(u,v)
      pos=scaledAdd(c.pos,dir,d.hit.distance)
      start=[d.hit.x,d.hit.y,d.hit.z]
    }
    const [dx,,dz]=difference(pos,start)
    const target={x:p.x+dx,z:p.z+dz,angle:d.angle}
    if(d.yOffset!==undefined)target.y=d.yOffset
    if(a.view==='house'&&typeOf(p).mount!==2){
      const index=a.plan.rooms.findIndex(b=>Math.abs(pos[0]-b.x)<=b.w/2&&Math.abs(pos[2]-b.z)<=b.d/2)
      if(index!==-1){
        target.room=index
        target.x+=r.x-a.plan.rooms[index].x
        target.z+=r.z-a.plan.rooms[index].z
      }
    }
    d.invalid=a.move(target,'preview',true)
    const hint=$('#drag-tip')
    if(hint){
      hint.hidden=false
      hint.classList.toggle('bad',!!d.invalid)
      const [x,z]=a.g.args
      hint.textContent=d.invalid?messages[d.invalid]:length(x,a.prefs)+' · '+length(z,a.prefs)+' · '+Math.round(d.angle)+'°'
      hint.style.left=clamp(d.x,130,innerWidth-130)+'px'
      hint.style.top=Math.max(78,d.y-56)+'px'
    }
  }
  up(e){
    this.pointers.delete(e.pointerId)
    if(!this.pointers.size)this.pinch=null
    const d=this.drag,a=this.app
    this.drag=null
    if(!d||d.id!==e.pointerId)return
    this.canvas.style.cursor='default'
    if(d.did&&d.piece){
      const code=a.g.command('drop')
      if(a.tab!=='spacing')a.tab='inspect'
      a.showHelp=false
      if(code){a.fail(code);a.sync('select')}
      else a.sync('drop')
    }else if(!d.did&&d.button===0){
      if(['opening','fitted','scheme'].includes(a.tab))return
      const hit=d.hit
      if(a.tool==='eyedropper'){a.sampleAt(hit?.id);return}
      if(a.tool==='measure'){this.measurePoint(hit);return}
      if(a.tool==='teleport'){this.teleport(d.u,d.v);a.setTool('select');return}
      if(!hit){a.pick(0);return}
      if(hit.id>=SURFACE) {
        const floor=(hit.id-SURFACE)%8===4
        if(floor&&a.view==='walk'&&a.tool!=='paint'&&a.tab!=='surface'){
          if(performance.now()-this.lastTap<340)this.teleport(d.u,d.v)
          else if(a.selected)a.pick(0)
          else if(a.tab)a.setTab(a.tab)
          else this.teleport(d.u,d.v)
          this.lastTap=performance.now()
        }else if(a.view==='house'&&a.tool!=='paint')a.op('room',Math.floor((hit.id-SURFACE)/8))
        else a.inspectSurface(hit.id)
      }else if(a.tool==='paint'&&a.editable){
        a.pick(hit.id,false)
        a.finish({color:a.brush.color,finish:a.brush.finish})
      }else if(a.status.before||a.plan.mode===10){a.setView(a.view==='walk'?'room':'walk')}
      else a.pick(hit.id)
    }
    this.request()
  }
  cancel(){
    if(this.drag?.piece)this.app.g.command('cancel')
    this.drag=null
    this.pinch=null
    this.pointers.clear()
    if(this.app.active){
      const hint=$('#drag-tip')
      if(hint)hint.hidden=true
      this.request()
    }
  }
  measurePoint(hit){
    const a=this.app
    if(!hit){a.alert('Choose a point on a surface.');return}
    const p=[hit.x,hit.y,hit.z]
    if(!a.measure?.drawing)a.measure={a:p,b:p,drawing:true}
    else {a.measure.b=p;a.measure.drawing=false;a.sound.play('select')}
    a.draw()
  }
  drawMeasure(){
    const a=this.app,svg=$('#tape-overlay')
    if(!svg||!a.measure||a.tool!=='measure')return
    const {a:p,b:q}=a.measure,c=this.camera
    const [x0,y0,d0]=c.project(p),[x1,y1,d1]=c.project(q)
    if(d0<0||d1<0){svg.innerHTML='';return}
    const w=this.canvas.clientWidth,h=this.canvas.clientHeight
    const x=(x0+x1)*w/2,y=(y0+y1)*h/2
    const value=length(Math.hypot(...difference(p,q)),a.prefs)
    svg.innerHTML='<line x1="'+x0*w+'" y1="'+y0*h+'" x2="'+x1*w+'" y2="'+y1*h+'"></line><circle cx="'+x0*w+'" cy="'+y0*h+'" r="5"></circle><circle cx="'+x1*w+'" cy="'+y1*h+'" r="5"></circle><rect x="'+(x-46)+'" y="'+(y-16)+'" width="92" height="32" rx="9"></rect><text x="'+x+'" y="'+(y+5)+'">'+value+'</text>'
  }
  teleport(u,v){
    const a=this.app
    if(a.view!=='walk'||a.status.before)return
    const p=this.camera.floor(u,v)
    if(!p)return a.alert('Point at the floor to move.')
    const code=a.g.command('teleport',p[0],p[2])
    if(code)return a.fail(code)
    this.camera.pos[0]=p[0]
    this.camera.pos[2]=p[2]
    a.sync('teleport')
  }
  walk(right,forward,dt){
    const a=this.app,c=this.camera
    const speed=Math.max(1.35,a.prefs.speed)*(this.keys.has('ShiftLeft')?1.73:1)*dt
    const sx=speed/(Math.max(1,Math.hypot(right,forward)))
    const x=sx*(right*Math.cos(c.yaw)+forward*Math.sin(c.yaw)),z=sx*(right*Math.sin(c.yaw)-forward*Math.cos(c.yaw))
    if(c.orbit){c.center[0]+=x*3;c.center[2]+=z*3;return}
    const before=a.status.room
    a.g.command('walk',c.pos[0],c.pos[2],x,z)
    const [px,pz,room]=a.g.args
    c.pos[0]=px
    c.pos[2]=pz
    if(room&&room-1!==before&&!a.status.before)a.sync('walk')
  }
  pan(dx,dy){
    const c=this.camera
    const speed=c.radius*this.camera.spread*2/this.canvas.clientHeight
    c.center=scaledAdd(scaledAdd(c.center,c.right,-dx*speed),c.up,dy*speed)
    c.axes()
  }
  look(yaw,pitch){
    const c=this.camera
    c.yaw+=yaw
    c.pitch=clamp(c.pitch+pitch,-1.553,c.orbit?-0.105:1.382)
    c.axes()
  }
  zoom(amount){
    const c=this.camera
    if(this.tour)return
    if(c.orbit)c.radius=clamp(c.radius*Math.exp(amount),1.1,124)
    else c.fov=clamp(c.fov*Math.exp(amount*0.67),28,96)
    this.request()
  }
  key(e){
    const a=this.app
    if(!a.active||a.xr||$('#modal').open||e.target.closest('input,textarea,select,[contenteditable=true]'))return
    if(this.tour){if(e.code==='Escape')this.stopTour();return}
    const cmd=e.ctrlKey||e.metaKey
    if(cmd&&e.code==='KeyZ'){e.preventDefault();a.op(e.shiftKey?'redo':'undo');return}
    if(cmd&&e.code==='KeyY'){e.preventDefault();a.op('redo');return}
    if(cmd&&e.code==='KeyS'){e.preventDefault();a.action('save');return}
    if(cmd&&e.code==='KeyD'){e.preventDefault();a.op('copy');return}
    if(cmd||e.altKey)return
    if(e.code==='Escape'){
      this.cancel()
      if(a.tool!=='select')a.setTool('select')
      else if(a.tab)a.setTab(a.tab)
      else a.pick(0)
      return
    }
    if(['Delete','Backspace'].includes(e.code)&&a.selected){e.preventDefault();a.op('remove');return}
    if(e.code==='KeyR'&&a.selected){
      e.preventDefault()
      const change=e.shiftKey?-15:15
      if(this.drag?.piece){this.drag.angle=angle(this.drag.angle+change);this.preview(...this.point({clientX:this.drag.x,clientY:this.drag.y}))}
      else a.move({angle:a.selected.angle+change})
      return
    }
    if(e.code==='KeyG')a.action('snap')
    if(e.code==='KeyB')a.action('before')
    if(e.code==='KeyM')a.action('measure')
    if(e.code==='KeyF')a.action('catalog')
    if(e.code==='KeyP')a.action('photos')
    if(e.code==='KeyH')a.action('help')
    if(e.code==='KeyC')a.action('reset')
    if(/^Digit[1-4]$/.test(e.code))a.setView(['walk','room','house','plan'][Number(e.code.slice(-1))-1])
    if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){
      e.preventDefault()
      if(e.shiftKey&&a.selected&&e.code.startsWith('Arrow')){
        const step=a.prefs.snap||0.01
        a.move({x:a.selected.x+(e.code==='ArrowRight'?step:e.code==='ArrowLeft'?-step:0),z:a.selected.z+(e.code==='ArrowDown'?step:e.code==='ArrowUp'?-step:0)})
      }else{
        this.keys.add(e.code)
        this.request()
      }
    }
  }
}
