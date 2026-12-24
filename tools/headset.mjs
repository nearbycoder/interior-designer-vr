// Films a visit through an emulated headset, a frame at a time, with real controllers' poses and the
// game's own photo camera. Nothing is staged that a player could not do.
//   node tools/headset.mjs            stills for the site
//   node tools/headset.mjs --contact  a quick look at every scene, in .build
import { mkdirSync,readFileSync,writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { serve } from './serve.mjs'
import { launch,errorsIn } from './browser.mjs'
import { installPlayer } from '../tests/headset-player.mjs'

const FPS=24,RATE=3
/** Runs inside the page, before the game. Time moves only when a frame is wanted. */
function director(rate,fps){
  const step=XRSession.prototype.requestAnimationFrame
  const f=window.film={clock:0,busy:null,heard:[],tracks:new Set(),ray:{},take:0,size:1920,zoom:1.3,quality:.95}
  window.frames=0
  XRSession.prototype.requestAnimationFrame=function(fn){
    Promise.resolve(f.busy).then(()=>step.call(this,(_,frame)=>{
      f.clock+=1000/(rate*fps);window.frames++
      for(const t of f.tracks)t(1/(rate*fps))
      fn(f.clock,frame)
      if(f.take>0){
        // What the game asked to be heard, and when.
        const {out,events,eventFloats}=document.querySelector('#game').session.a.g.x,{EVENTS,STRIDE,SOUND}=picture
        for(let i=0;i<out[EVENTS];i++)if(events[i*STRIDE]===SOUND)f.heard.push([f.told/(rate*fps),events[i*STRIDE+1],...eventFloats.slice(i*STRIDE+2,i*STRIDE+7)])
        f.told++
      }
      if(f.take>0&&window.frames%rate===0){f.take--;f.busy=f.shoot().then(b=>window.keep(b))}
    }))
    return 1
  }
  f.shoot=async()=>{
    const a=document.querySelector('#game').session.a
    // Both eyes together see much wider than a screen shows, so the middle is kept.
    const all=film.copyView(a.scene.renderer,a.g.x,a.scene.canvas,{size:Math.round(f.size*f.zoom),shape:16/9})
    const w=f.size,h=Math.round(w*9/16),cut=new OffscreenCanvas(w,h)
    cut.getContext('2d').drawImage(all,(w-all.width)/2,(h-all.height)/2)
    const blob=await cut.convertToBlob({type:'image/jpeg',quality:f.quality})
    return new Promise(done=>{const r=new FileReader();r.onload=()=>done(r.result.split(',')[1]);r.readAsDataURL(blob)})
  }
  /** Eases something from 0 to 1. */
  f.tween=(seconds,move)=>new Promise(done=>{
    let t=0
    const track=dt=>{t+=dt;const k=Math.min(1,t/seconds);move(k*k*(3-2*k));if(k>=1){f.tracks.delete(track);done()}}
    f.tracks.add(track)
  })
  const mix=(a,b,k)=>a+(b-a)*k
  f.head={yaw:0,pitch:0,sway:0}
  f.tracks.add(dt=>{const h=f.head;h.sway+=dt;player?.look(h.yaw+.006*Math.sin(h.sway*1.3),h.pitch+.004*Math.sin(h.sway*1.9))})
  f.look=(yaw,pitch,seconds)=>{const {yaw:a,pitch:b}=f.head;return f.tween(seconds,k=>{f.head.yaw=mix(a,yaw,k);f.head.pitch=mix(b,pitch,k)})}
  f.walk=(to,seconds)=>{const p=headset.position,a=[p.x,p.y,p.z];return f.tween(seconds,k=>p.set(...a.map((v,i)=>mix(v,to[i],k))))}
  // A hand follows its ray to a moving point, the way an arm would.
  f.follow=(side,at)=>{
    const r=f.ray[side]={at,yaw:0,pitch:0,lag:[0,0]}
    const local=player.local(at),q=headset.controllers[side].position
    r.yaw=Math.atan2(q.x-local[0],q.z-local[2]);r.pitch=Math.atan2(local[1]-q.y,Math.hypot(local[0]-q.x,local[2]-q.z))
    if(r.track)return
    r.track=()=>{
      const r=f.ray[side],m=document.querySelector('#game').session,v=m.a.g.x.input,i=m.aimAt+(side==='right'?1:0)*m.handStride
      const [ox,oy,oz,x,y,z,w]=v.slice(i,i+7),fx=-2*(x*z+w*y),fy=-2*(y*z-w*x),fz=-(1-2*(x*x+y*y)),t=player.local(r.at),o=player.local([ox,oy,oz]),d=player.local([ox+fx,oy+fy,oz+fz])
      const e=[t[0]-o[0],t[1]-o[1],t[2]-o[2]],g=[d[0]-o[0],d[1]-o[1],d[2]-o[2]]
      let turn=Math.atan2(-e[0],-e[2])-Math.atan2(-g[0],-g[2])
      turn=Math.atan2(Math.sin(turn),Math.cos(turn))
      r.yaw+=turn*.3;r.pitch+=(Math.atan2(e[1],Math.hypot(e[0],e[2]))-Math.atan2(g[1],Math.hypot(g[0],g[2])))*.3
      const c=headset.controllers[side],a=Math.sin(r.yaw/2),b=Math.cos(r.yaw/2),s=Math.sin(r.pitch/2),k=Math.cos(r.pitch/2)
      c.quaternion.set(b*s,a*k,-a*s,b*k)
    }
    f.tracks.add(r.track)
  }
  f.point=(side,to,seconds)=>{const a=[...f.ray[side].at];return f.tween(seconds,k=>{f.ray[side].at=a.map((v,i)=>mix(v,to[i],k))})}
  // Up beside the shoulder, clear of the tray.
  f.raise=side=>{const p=headset.position,x=side==='right'?.25:-.25,z=-.4,c=Math.cos(f.head.yaw),s=Math.sin(f.head.yaw);headset.controllers[side].position.set(p.x+x*c+z*s,p.y-.17,p.z+z*c-x*s)}
  f.squeeze=(side,on)=>headset.controllers[side].updateButtonValue('trigger',on?1:0)
}

const wait=(page,frames)=>page.evaluate(n=>player.until(n),frames)
const begin=(page,options,settle=90)=>page.evaluate(async([o,n])=>{
  const m=document.querySelector('#game').session
  await m.a.start(o);m.call(2,0);await player.until(n)
},[options,settle])
const until=async(page,scene,line)=>{
  for(let i=0;i<250;i++){
    const v=await page.evaluate(()=>{const v=document.querySelector('#game').session.visits;return [v.scene,v.line]})
    if(v[0]===scene&&(line===undefined||v[1]===line))return
    await wait(page,6)
  }
  throw Error('The visit never reached scene '+scene)
}
const JOB={mode:0,property:0,style:0,variant:0,seed:7,name:'The weekend escape'}

/** Each scene gets ready, then runs its moves while `seconds` of it are filmed. */
export const scenes={
  meet:{seconds:3.5,still:.6,async ready(page){
    await page.evaluate(()=>{film.head.yaw=-.12;film.head.pitch=-.03})
    await begin(page,JOB,6);await until(page,1,0);await wait(page,44)
  },async moves(page){await page.evaluate(async()=>{await film.look(-.2,-.05,3.2)})}},
  hammer:{seconds:3.25,still:1.95,async ready(page){
    await begin(page,{...JOB,mode:1})
    await page.evaluate(async()=>{
      await player.take(player.ITEM.hammer);await player.until(12)
      const p=player.plan(),r=p.rooms[0],v=p.pieces.filter(v=>v.room===0&&v.w>1.4&&v.y<.05&&v.h>.5)[0]
      window.mark=[r.x+v.x,v.h*.75,r.z+v.z]
      film.head.yaw=.1;film.head.pitch=-.12
      film.raise('right');film.follow('right',mark);await player.until(60)
    })
  },async moves(page){await page.evaluate(async()=>{
    for(const x of [-.4,.35,0]){film.squeeze('right',true);await player.until(8);film.squeeze('right',false);await film.point('right',[mark[0]+x,mark[1],mark[2]],.75)}
  })}},
  paint:{seconds:4,still:3.1,async ready(page){
    await begin(page,{...JOB,mode:1})
    await page.evaluate(async()=>{
      headset.controllers.left.position.set(-.3,1.25,-.36)
      await player.take(player.ITEM.roller);await player.until(12);await player.point(player.ITEM.wells+2);await player.press(1);await player.press(0)
      const r=player.plan().rooms[0];window.wall=r.z-r.d/2;window.side=r.x
      film.head.yaw=.12;film.head.pitch=0
      film.raise('right');film.follow('right',[side-1.5,1.2,wall]);await player.until(70)
      film.squeeze('right',true);await player.until(6)
    })
  },async moves(page){await page.evaluate(async()=>{
    let x=side-1.5,up=true
    for(let i=0;i<6;i++){await film.point('right',[x+.05,up?2.3:1.2,wall],.44);x+=.36;await film.point('right',[x,up?2.3:1.2,wall],.16);up=!up}
    film.squeeze('right',false)
  })}},
  sheets:{seconds:2.5,still:.62,async ready(page){
    await begin(page,JOB)
    await page.evaluate(async()=>{
      const m=document.querySelector('#game').session,{a}=m,{g}=a,put=[]
      g.command('xr',27,2)
      // Seating along the far wall, the rest around it, in the first place each one fits.
      for(const [family,x,z,turn] of [[0,-.2,-1.9,0],[1,-1.7,-.6,90],[2,0,-.5,0],[6,1.9,-1.8,0],[3,1.6,-.9,0]]){
        let best=null
        for(let i=0;i<400&&!best;i++){const d=i*.012,X=x+d*Math.cos(i*2.4),Z=z+d*Math.sin(i*2.4);if(!g.command('buy',family*64,X,Z,turn))best=[X,Z]}
        put.push(family,best)
      }
      for(const w of [0,3])g.command('paint',w,0x9ba88b,0,1)
      a.sync('buy');film.head.yaw=0;film.head.pitch=-.12;await player.until(30);m.visits.present()
      console.log(JSON.stringify(put));return put
    })
    await until(page,3);await until(page,4);await wait(page,110)
    await page.evaluate(async()=>{
      const p=player.plan(),r=p.rooms[0],v=p.pieces.filter(v=>!v.original&&v.h>.3&&!v.y).sort((a,b)=>b.w*b.h*b.d-a.w*a.h*a.d)[0]
      window.mark=[r.x+v.x,v.h*.8,r.z+v.z];film.raise('right');film.follow('right',mark);await player.until(60)
    })
  },async moves(page){await page.evaluate(async()=>{
    await player.until(10);film.squeeze('right',true);await player.until(8)
    await film.point('right',[mark[0]+.5,mark[1]+1.5,mark[2]],.7);await player.until(30);film.squeeze('right',false)
  })}},
  gasp:{seconds:2.5,still:1.1,after:'sheets',async ready(page){
    await page.evaluate(()=>{film.head.pitch=-.03;film.head.yaw=.02})
    await until(page,5);await wait(page,12)
  },async moves(page){await wait(page,180)}},
  stars:{seconds:3.5,still:2.6,after:'gasp',async ready(page){
    await page.evaluate(()=>{film.head.pitch=-.03;film.head.yaw=-.02})
    for(let i=0;i<16;i++){
      const scene=await page.evaluate(()=>document.querySelector('#game').session.visits.scene)
      if(scene===6)break
      await wait(page,40)
      if(scene===5)await page.evaluate(async()=>{await player.press(1);await player.press(0)})
    }
    await until(page,6)
  },async moves(page){await wait(page,240)}},
}

/** Plays what was heard through the game's own mixer, faster than time, as a wave file. */
export const soundtrack=(page,heard,seconds)=>page.evaluate(async([heard,seconds])=>{
  const c=new OfflineAudioContext(2,Math.ceil(48000*seconds),48000),foley=new picture.Foley({sound:true})
  c.resume=()=>{};foley.context=c;foley.open()
  // Ears take a moment to load.
  await new Promise(done=>setTimeout(done,400))
  for(const [t,...sound] of heard){Object.defineProperty(c,'currentTime',{value:t,configurable:true});foley.play(...sound)}
  delete c.currentTime
  const b=await c.startRendering(),l=b.getChannelData(0),r=b.getChannelData(1),wave=new DataView(new ArrayBuffer(44+l.length*4))
  const word=(at,text)=>[...text].forEach((v,i)=>wave.setUint8(at+i,v.charCodeAt()))
  word(0,'RIFF');wave.setUint32(4,36+l.length*4,true);word(8,'WAVEfmt ');wave.setUint32(16,16,true);wave.setUint16(20,1,true);wave.setUint16(22,2,true)
  wave.setUint32(24,48000,true);wave.setUint32(28,192000,true);wave.setUint16(32,4,true);wave.setUint16(34,16,true);word(36,'data');wave.setUint32(40,l.length*4,true)
  for(let i=0;i<l.length;i++){wave.setInt16(44+i*4,Math.max(-1,Math.min(1,l[i]))*32767,true);wave.setInt16(46+i*4,Math.max(-1,Math.min(1,r[i]))*32767,true)}
  return new Promise(done=>{const f=new FileReader();f.onload=()=>done(f.result.split(',')[1]);f.readAsDataURL(new Blob([wave]))})
},[heard,seconds]).then(data=>Buffer.from(data,'base64'))

export async function headset(run){
  const iwer=readFileSync(new URL('../node_modules/iwer/build/iwer.min.js',import.meta.url),'utf8')
  const camera=(await build({bundle:true,write:false,format:'iife',globalName:'picture',stdin:{contents:"export * from './host/picture.js';export {OUT_EVENTS as EVENTS,EVENT_STRIDE as STRIDE,EVENT_SOUND as SOUND} from './host/abi.js';export {Foley} from './web/src/foley.js'",resolveDir:fileURLToPath(new URL('..',import.meta.url))}})).outputFiles[0].text
  const {url,server}=await serve()
  const browser=await launch()
  const errors=[]
  try{
    const page=await browser.newPage({viewport:{width:1600,height:900}})
    page.setDefaultTimeout(60000)
    errorsIn(page,errors)
    let keep=()=>{}
    await page.exposeFunction('keep',data=>keep(Buffer.from(data,'base64')))
    await page.addInitScript({content:iwer+';window.headset=new IWER.XRDevice(IWER.metaQuest3);headset.installRuntime({forceInstall:true});headset.position.set(0,1.6,0);window.player=null;'})
    await page.addInitScript({content:'('+director+')('+RATE+','+FPS+');'+camera+';window.picture=picture;film.copyView=picture.copyView'})
    await page.goto(url+'#play')
    await page.locator('#game:not([hidden]) .top-line').waitFor()
    await page.locator('#progress').waitFor({state:'hidden'})
    await page.locator('#interface [data-action="xr"]:visible').first().click()
    await page.locator('[data-lesson]').first().setChecked(false)
    await page.locator('button[data-vr]').first().click()
    await page.locator('#game[data-immersive="vr"]').waitFor({state:'attached'})
    await installPlayer(page)
    /** Films a scene. `each` is given every picture, in order. */
    const film=async(name,each,size=1920)=>{
      const s=scenes[name],total=Math.round(s.seconds*FPS)
      await page.evaluate(size=>{
        film.size=size;film.squeeze('right',false)
        film.head.yaw=film.head.pitch=0
        headset.position.set(0,1.6,0)
        for(const side of ['left','right']){if(film.ray[side]?.track)film.tracks.delete(film.ray[side].track);delete film.ray[side]}
        player.rest('left');player.rest('right')
      },size)
      await s.ready(page)
      const got=[]
      let done
      const all=new Promise(r=>done=r)
      let line=Promise.resolve()
      keep=data=>{const n=got.push(1)-1;line=line.then(()=>each(data,n,total));if(got.length===total)done();return line}
      const moving=page.evaluate(n=>{film.heard=[];film.told=0;film.take=n},total).then(()=>s.moves(page))
      await all;await line;await moving
      if(errors.length)throw Error(errors.slice(0,5).join('\n'))
      return page.evaluate(()=>film.heard)
    }
    // A frame that fails ends the session, and nothing would ever move again.
    const broken=new Promise((_,fail)=>{const watch=setInterval(()=>{if(errors.length){clearInterval(watch);fail(Error(errors.slice(0,5).join('\n')))}},500);watch.unref()})
    await Promise.race([run(film,page),broken])
  }finally{await browser.close();server.close()}
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const contact=process.argv.includes('--contact'),only=process.argv.slice(2).filter(v=>scenes[v])
  mkdirSync('web/assets/headset',{recursive:true})
  await headset(async(film,page)=>{
    for(const [name,s] of Object.entries(scenes)){
      if(only.length&&!only.includes(name))continue
      await film(name,async(data,n,total)=>{
        if(contact){if(n%Math.floor(total/6)===0)writeFileSync('.build/headset-'+name+'-'+String(n).padStart(3,'0')+'.jpg',data)}
        else if(n===Math.round(s.still*FPS)){
          const webp=await page.evaluate(async data=>{
            const image=await createImageBitmap(await (await fetch('data:image/jpeg;base64,'+data)).blob()),c=document.createElement('canvas')
            c.width=1600;c.height=900;const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(image,0,0,1600,900)
            return c.toDataURL('image/webp',.88).split(',')[1]
          },data.toString('base64'))
          writeFileSync('web/assets/headset/'+name+'.webp',Buffer.from(webp,'base64'))
        }
      },contact?832:1920)
      console.log(name)
    }
  })
}
