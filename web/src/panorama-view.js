// This viewer is also serialized into an offline tour. Keep it self-contained
// and pass all user-provided text as data, never markup.
export const viewerStyle=`
.orbit,.orbit *{box-sizing:border-box}
.orbit{position:relative;isolation:isolate;overflow:hidden;width:100%;height:100%;min-height:250px;background:#241c18;color:#fffaf5;font-family:Manrope,system-ui,sans-serif;font-size:14px;line-height:1.4;user-select:none}
.orbit [hidden]{display:none!important}
.orbit canvas,.orbit>img,.orbit:after{display:block;position:absolute;inset:0;width:100%;height:100%;z-index:-2;touch-action:none;outline:none;cursor:grab;object-fit:contain}
.orbit canvas:active{cursor:grabbing}
.orbit:after{content:"";z-index:-1;pointer-events:none;background:linear-gradient(180deg,#160d0a94,transparent 28%,transparent 66%,#160d0aa6)}
.orbit header{position:absolute;left:4.5%;top:6.2%;pointer-events:none;max-width:60%;text-shadow:0 1px 15px #1d101282}
.orbit .ov-title{font:400 clamp(30px,4vw,62px)/1.1 Instrument,Georgia,serif;margin:6px 0;overflow-wrap:anywhere;letter-spacing:-.015em}
.orbit .ov-sub{font-size:11px;text-transform:uppercase;font-weight:700;letter-spacing:.15em;color:#ffecd4}
.orbit .ov-detail{font-size:13px;font-weight:560}
.orbit button,.orbit select{cursor:pointer;font-family:inherit;color:inherit;font-size:13px;font-weight:630;line-height:1.25;border:0;background:none;letter-spacing:0;margin:0;display:inline-flex;align-items:center;justify-content:center;gap:8px;white-space:nowrap;min-height:41px;border-radius:30px;padding:0 13px}
.orbit button:hover,.orbit button:focus-visible,.orbit select:focus-visible,.orbit select:hover{background:#ffffff27;outline:none}
.orbit button[aria-pressed=true]{background:#fcf3e5;color:#4e1a2a}
.orbit button:focus-visible,.orbit select:focus-visible,.orbit canvas:focus-visible{outline:2px solid #ffd791;outline-offset:-3px}
.orbit .ov-variants,.orbit .ov-tools,.orbit .ov-switch,.orbit .ov-status,.orbit .ov-vr{background:#281d19bc;border:1px solid #fff4df63;box-shadow:0 3px 21px #2a1a132a;backdrop-filter:blur(15px);padding:5px;border-radius:45px;display:flex;align-items:center}
.orbit .ov-variants{position:absolute;right:80px;top:25px}
.orbit .ov-switch,.orbit .ov-tools{position:absolute;bottom:5%;gap:3px}
.orbit .ov-switch{left:4.5%}
.orbit .ov-tools{left:50%;transform:translateX(-50%)}
.orbit svg{width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round}
.orbit .ov-tools button,.orbit .ov-switch button{width:41px;padding:0}
.orbit .ov-switch select{max-width:200px;background-color:transparent;padding:0 3px}
.orbit option{background:#fff9ef;color:#302620}
.orbit .ov-status{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);font-size:13px;padding:10px 20px;max-width:92%;pointer-events:none}
.orbit .ov-vr{position:absolute;bottom:5%;right:4.5%;padding:0 15px;min-height:52px}
.orbit .ov-vr:hover{background:#563146}
.orbit .ov-hint{position:absolute;bottom:calc(5% + 69px);width:100%;text-align:center;pointer-events:none;font-weight:590;letter-spacing:.015em;font-size:12px;text-shadow:0 1px 5px #000}
@media(max-width:1070px){.orbit .ov-switch{left:20px}.orbit .ov-switch select{max-width:130px}.orbit .ov-tools{left:auto;right:20px;transform:none}.orbit .ov-vr{right:22px;bottom:calc(5% + 65px)}}
@media(max-width:700px){.orbit .ov-title{font-size:34px}.orbit header{max-width:calc(100% - 70px);top:22px;left:22px}.orbit .ov-variants{left:20px;right:auto;top:135px}.orbit .ov-tools{left:50%;bottom:18px;right:auto;transform:translateX(-50%)}.orbit .ov-switch{left:50%;transform:translateX(-50%);bottom:83px}.orbit .ov-switch select{max-width:160px}.orbit .ov-hint{bottom:145px}.orbit .ov-vr{right:18px;bottom:151px}}
@media(max-height:520px){.orbit .ov-hint,.orbit .ov-detail{display:none}.orbit .ov-variants{top:16px;left:auto;right:65px}.orbit .ov-title{font-size:26px}.orbit header{top:15px;left:16px;width:44%}.orbit .ov-switch{bottom:12px;left:10px;transform:none}.orbit .ov-tools{left:auto;right:10px;bottom:12px;transform:none}.orbit .ov-vr{bottom:80px}.orbit button,.orbit select{font-size:12px}}
`

export function sphereView(root,tour){
  const close=new AbortController(),signal=close.signal
  const on=(el,key,fn,extra={})=>el.addEventListener(key,fn,{...extra,signal})
  const find=s=>root.querySelector(s)
  const next=(a,n)=>(a%n+n)%n
  const clamp=(n,l,h)=>Math.min(h,Math.max(l,n))
  const symbols={
    prev:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',more:'M5 12h14M12 5v14',less:'M5 12h14',
    center:'M8 3H3v5M16 3h5v5M3 16v5h5M21 16v5h-5M15 12a3 3 0 1 0-6 0 3 3 0 1 0 6 0',
    spin:'M15 7l3.7 4L22 7M18.5 10A7.9 7.9 0 1 0 18 17',
    wide:'M3 9V3h6M15 3h6v6M3 15v6h6M21 15v6h-6'
  }
  function btn(k,name){
    return '<button type="button" data-ov="'+k+'" aria-label="'+name+'" title="'+name+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+symbols[k]+'"/></svg></button>'
  }
  root.innerHTML='<canvas tabindex="0" aria-label="Panoramic view. Drag or use arrow keys to look around. Zoom with plus and minus."></canvas><img hidden alt="Panorama">'+
    '<header><div class="ov-sub"></div><div class="ov-title" aria-live="polite"></div><div class="ov-detail"></div></header>'+
    '<div class="ov-variants"></div><div class="ov-hint">Drag to look around</div>'+
    '<div class="ov-switch">'+btn('prev','Previous room')+'<select aria-label="Tour room"></select>'+btn('next','Next room')+'</div>'+
    '<div class="ov-tools">'+btn('less','Zoom out')+btn('more','Zoom in')+btn('center','Reset view')+btn('spin','Auto rotate')+btn('wide','Full screen')+'</div>'+
    '<button type="button" class="ov-vr" hidden>Enter VR</button><div class="ov-status" role="status">Loading the room…</div>'
  const button=k=>find('[data-ov="'+k+'"]')
  const canvas=find('canvas'),status=find('.ov-status'),vr=find('.ov-vr'),picker=find('select')
  let gl,program,tex,loc,ready=false,revision=0,frame=0,prev=0,session,layer,space
  let index=clamp(tour.start||0,0,tour.rooms.length-1),variant=0
  let yaw=0,pitch=-.04,zoom=1,spin=false
  const fingers=new Map()
  const hideHint=()=>find('.ov-hint').hidden=true
  const hint=message=>{status.textContent=message;status.hidden=!message}
  function init(){
    gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false})
    if(!gl)return false
    function shader(type,source){
      const sh=gl.createShader(type)
      gl.shaderSource(sh,source)
      gl.compileShader(sh)
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
      gl.attachShader(program,sh);gl.deleteShader(sh)
    }
    program=gl.createProgram()
    shader(gl.VERTEX_SHADER,`#version 300 es
      out highp vec2 xy;
      void main(){
        xy=vec2(gl_VertexID==1?3.0:-1.0,gl_VertexID==2?3.0:-1.0);
        gl_Position=vec4(xy,0.0,1.0);
      }`)
    shader(gl.FRAGMENT_SHADER,`#version 300 es
      precision highp float;
      uniform sampler2D sky;
      uniform mat3 basis;
      uniform vec4 lens;
      in vec2 xy;
      out vec4 color;
      void main(){
        vec3 d=normalize(basis*vec3((xy+lens.zw)*lens.xy,1.0));
        vec2 uv=vec2(0.5+atan(d.x,-d.z)*0.159154943,0.5-asin(clamp(d.y,-1.0,1.0))*0.318309886);
        color=texture(sky,uv);
      }`)
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
    gl.useProgram(program)
    loc={basis:gl.getUniformLocation(program,'basis'),lens:gl.getUniformLocation(program,'lens')}
    tex=gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D,tex)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
    return true
  }
  function setSpin(on){
    spin=on
    button('spin').setAttribute('aria-pressed',String(on))
    if(on)hideHint()
    request()
  }
  function reset(){yaw=0;pitch=-.04;zoom=1;setSpin(false)}
  function draw(matrix,x,y,z=0,w=0){
    gl.uniformMatrix3fv(loc.basis,false,matrix)
    gl.uniform4f(loc.lens,x,y,z,w)
    gl.drawArrays(gl.TRIANGLES,0,3)
  }
  function request(){
    if(!frame&&ready&&!session&&!signal.aborted&&gl)frame=requestAnimationFrame(paint)
  }
  function paint(t){
    frame=0
    if(!ready||session||!gl||signal.aborted)return
    if(spin)yaw+=Math.min(50,t-prev)*.000105
    prev=t
    const {width:w,height:h}=canvas.getBoundingClientRect()
    const ratio=Math.min(devicePixelRatio||1,2,Math.sqrt(3800000/Math.max(1,w*h)))
    const width=Math.max(1,Math.round(w*ratio)),height=Math.max(1,Math.round(h*ratio))
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    gl.viewport(0,0,width,height)
    const s=Math.sin(yaw),c=Math.cos(yaw),a=Math.sin(pitch),b=Math.cos(pitch)
    const hSpread=(width<height?.84:.586)/zoom
    draw([c,0,s,-s*a,b,c*a,s*b,a,-c*b],hSpread*width/height,hSpread)
    if(spin)request()
  }
  function upload(image){
    if(!gl){
      find('img').hidden=false
      find('img').src=image.src
      canvas.hidden=true
      find('.ov-tools').hidden=true
      hideHint()
      return
    }
    gl.bindTexture(gl.TEXTURE_2D,tex)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)
    if(gl.getError())throw Error('Panorama unavailable')
  }
  function load(id,mode,retain=false){
    const stamp=++revision
    index=next(id,tour.rooms.length)
    const room=tour.rooms[index]
    variant=room.sources[mode]?mode:0
    picker.value=String(index)
    root.dataset.room=index
    root.dataset.variant=variant
    find('.ov-sub').textContent='360°  ·  '+tour.title
    find('.ov-title').textContent=room.name
    find('.ov-detail').textContent=room.detail||''
    const controls=find('.ov-variants')
    controls.replaceChildren()
    controls.hidden=room.sources.length<2
    room.sources.forEach((src,i)=>{
      const b=document.createElement('button')
      b.type='button'
      b.textContent=tour.variants[i]
      b.setAttribute('aria-pressed',String(variant===i))
      b.onclick=()=>load(index,i,true)
      controls.appendChild(b)
    })
    if(!retain)reset()
    hint('Loading the room…')
    const photo=new Image()
    photo.onload=()=>{
      if(stamp!==revision||signal.aborted)return
      try{
        upload(photo)
        ready=true
        root.dataset.ready=String(stamp)
        hint('')
        request()
      }catch{hint('This panorama is too large for the device.')}
    }
    photo.onerror=()=>{if(stamp===revision&&!signal.aborted)hint('This view could not load. Try another room.')}
    photo.src=room.sources[variant]
  }
  const jump=n=>load(index+n,variant)
  const scale=n=>{zoom=clamp(zoom*n,.62,2.85);hideHint();request()}
  function angle(dx,dy){
    yaw+=dx
    pitch=clamp(pitch+dy,-1.557,1.557)
    hideHint()
    setSpin(false)
    request()
  }
  tour.rooms.forEach((room,i)=>{
    picker.add(new Option(String(i+1).padStart(2,'0')+'  '+room.name,String(i)))
  })
  find('.ov-switch').hidden=tour.rooms.length<2
  on(picker,'change',()=>load(Number(picker.value),variant))
  on(button('next'),'click',()=>jump(1))
  on(button('prev'),'click',()=>jump(-1))
  on(button('spin'),'click',()=>setSpin(!spin))
  on(button('center'),'click',reset)
  on(button('more'),'click',()=>scale(1.16))
  on(button('less'),'click',()=>scale(1/1.16))
  button('wide').hidden=!document.fullscreenEnabled
  on(button('wide'),'click',async()=>{
    try{if(document.fullscreenElement===root)await document.exitFullscreen();else await root.requestFullscreen()}
    catch{hint('Full screen is unavailable here.')}
  })
  on(canvas,'pointerdown',e=>{
    if(e.button>0)return
    canvas.setPointerCapture(e.pointerId)
    fingers.set(e.pointerId,[e.clientX,e.clientY])
    setSpin(false)
  })
  on(canvas,'lostpointercapture',e=>fingers.delete(e.pointerId))
  on(canvas,'pointermove',e=>{
    if(!fingers.has(e.pointerId))return
    const [x,y]=fingers.get(e.pointerId),u=e.clientX,v=e.clientY
    fingers.set(e.pointerId,[u,v])
    if(fingers.size===2){
      for(const [id,[l,t]] of fingers)if(id!==e.pointerId)scale(Math.hypot(l-u,t-v)/Math.max(1,Math.hypot(l-x,t-y)))
      return
    }
    const k=1.38/(zoom*Math.max(200,canvas.clientHeight))
    angle((x-u)*k,(v-y)*k)
  })
  on(canvas,'wheel',e=>{e.preventDefault();scale(Math.exp(-clamp(e.deltaY,-180,180)*.0015))},{passive:false})
  on(canvas,'keydown',e=>{
    const keys={ArrowLeft:()=>angle(-.15,0),ArrowRight:()=>angle(.15,0),ArrowUp:()=>angle(0,.12),ArrowDown:()=>angle(0,-.12),
      '+':()=>scale(1.2),'=':()=>scale(1.2),'-':()=>scale(.83),Home:()=>reset(),PageUp:()=>jump(-1),PageDown:()=>jump(1)}
    if(Object.hasOwn(keys,e.key)){e.preventDefault();keys[e.key]()}
  })
  try{init()}catch{gl=null}
  on(canvas,'webglcontextlost',e=>{e.preventDefault();ready=false;hint('Restoring the panoramic view…')})
  on(canvas,'webglcontextrestored',()=>{if(!signal.aborted){init();load(index,variant,true)}})
  const observer=new ResizeObserver(request)
  observer.observe(root)
  function immersive(t,f){
    if(!session||signal.aborted)return
    session.requestAnimationFrame(immersive)
    const pose=f.getViewerPose(space)
    if(!pose||!ready)return
    gl.bindFramebuffer(gl.FRAMEBUFFER,layer.framebuffer)
    for(const view of pose.views){
      const vp=layer.getViewport(view),m=view.transform.matrix,p=view.projectionMatrix
      gl.viewport(vp.x,vp.y,vp.width,vp.height)
      draw([m[0],m[1],m[2],m[4],m[5],m[6],-m[8],-m[9],-m[10]],1/p[0],1/p[5],p[8],p[9])
    }
  }
  if(gl&&navigator.xr?.isSessionSupported){
    navigator.xr.isSessionSupported('immersive-vr').then(ok=>{if(!signal.aborted)vr.hidden=!ok}).catch(()=>{})
  }
  on(vr,'click',async()=>{
    if(!ready||session)return
    try{
      setSpin(false)
      const xr=await navigator.xr.requestSession('immersive-vr')
      if(signal.aborted){await xr.end();return}
      session=xr
      xr.addEventListener('end',()=>{session=null;request()},{once:true})
      if(gl.makeXRCompatible)await gl.makeXRCompatible()
      layer=new XRWebGLLayer(xr,gl,{alpha:false,depth:false,stencil:false,antialias:false})
      xr.updateRenderState({baseLayer:layer})
      space=await xr.requestReferenceSpace('local')
      xr.addEventListener('select',e=>jump(e.inputSource.handedness==='left'?-1:1))
      xr.addEventListener('squeeze',()=>load(index,next(variant+1,tour.rooms[index].sources.length),true))
      xr.requestAnimationFrame(immersive)
    }catch{
      session?.end().catch(()=>{})
      hint('The headset could not open this view.')
    }
  })
  load(index,0)
  return ()=>{
    close.abort()
    observer.disconnect()
    cancelAnimationFrame(frame)
    if(session)session.end().catch(()=>{})
    if(gl&&tex)gl.deleteTexture(tex)
    if(gl&&program)gl.deleteProgram(program)
    if(gl)gl.getExtension('WEBGL_lose_context')?.loseContext()
    root.replaceChildren()
  }
}

// '<' must not cross the inline script boundary, even in a project title.
export function tourHTML(tour){
  const data=JSON.stringify(tour).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026')
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Interior Designer VR · 360° portfolio</title>'+
    '<style>html,body{margin:0;height:100%;background:#281d19}'+viewerStyle+'</style></head><body><main class="orbit"></main><script>('+sphereView.toString()+')(document.querySelector("main"),'+data+')<\/script></body></html>'
}
