import { supportedModes, openSession } from '../../host/xr/session.js'
import { createXRInput } from '../../host/xr/input.js'
import { createQuality } from '../../host/xr/adapt.js'
import { IN_TIME, IN_DT, OUT_EVENTS, EVENT_STRIDE, EVENT_HAPTIC, EVENT_SOUND } from '../../host/abi.js'
import { copyView } from '../../host/picture.js'
import { $, modal, closeModal, icon, escape } from './ui.js'
import { savePicture } from './photography.js'
import { XRMenu, startLesson } from './xr-menu.js'
import { Foley } from './foley.js'
import {closeScheme} from './scheme.js'
import { closeOpening } from './openings.js'
import { closeRun } from './fitted.js'

export async function enterXR(a) {
  if(a.xr||a.xrBusy)return
  const el=modal('<div class="kicker">Blood XR</div><h2 id="dialog-heading">Enter your space</h2>'+
    '<p data-info>Checking for immersive sessions…</p><div class="actions" data-sessions></div>'+
    '<p class="fine-print">Use a clear, safe space. Stay seated or stand. Controllers and bare hands both work.</p>'+
    '<label class="lesson"><input type="checkbox" data-lesson'+(a.prefs.lesson?'':' checked')+'><span><strong>Start with the tutorial</strong><small>Renovate one small room in about five minutes. Your current project stays saved.</small></span></label>'+
    '<div class="menu-list"><button data-comfort>'+icon('settings-2')+'Comfort settings</button><button data-guide>'+icon('gamepad-2')+'Controller guide</button></div>','confirm enter-xr')
  $('[data-comfort]',el).onclick=()=>{closeModal();a.tab='settings';a.draw()}
  $('[data-guide]',el).onclick=()=>a.action('help')
  const signal=el.session.signal
  const {vr,ar}=await supportedModes().catch(()=>({vr:false,ar:false}))
  if(signal.aborted)return
  const supported=vr||ar
  $('[data-info]',el).textContent=supported?'Select a session. Mixed reality uses passthrough and can request room surfaces when supported.':
    (!isSecureContext?'WebXR requires HTTPS. Open the published site in your headset browser.':'This browser has no available immersive session. Open the same page in Quest Browser or Chrome on Android XR. Share a link to carry your design across.')
  $('[data-sessions]',el).innerHTML=supported?(vr?'<button class="btn wine" data-vr>'+icon('headset')+'Enter VR</button>':'')+(ar?'<button class="btn secondary" data-ar>'+icon('scan')+'Mixed reality</button>':''):
    '<button class="btn wine" data-close>Continue in 3D</button><button class="btn secondary" data-share>Share</button>'
  if(!supported)$('[data-share]',el).onclick=()=>a.action('share')
  if(vr)$('[data-vr]',el).onclick=()=>start(a,false,$('[data-lesson]',el).checked)
  if(ar)$('[data-ar]',el).onclick=()=>start(a,true,$('[data-lesson]',el).checked)
}

async function start(a,ar,lesson=false){
  if(a.xr||a.xrBusy)return
  closeRun(a)
  closeScheme(a)
  closeOpening(a)
  a.controls.cancel()
  a.controls.keys.clear()
  closeModal()
  a.xrBusy=true
  const {renderer}=a.scene
  const {g}=a,x=g.x
  const alert=a.alert
  a.sound.unlock()
  const foley=new Foley(a.prefs,a.sound)
  foley.open()
  let xr,ended=false,issue
  const leave=()=>{
    if(ended)return
    ended=true
    foley.close()
    a.xrBusy=false
    a.xr?.mood?.close()
    a.xr=null
    a.alert=alert
    a.scene.viewKey=''
    closeRun(a)
    closeScheme(a)
    closeOpening(a)
    g.command('endFitting')
    g.command('guidelines',0)
    g.command('xr',0)
    x.input.fill(0)
    a.read()
    a.save(false)
    a.tab=''
    a.scene.grid=a.prefs.grid&&!a.status.before
    a.scene.guides=!a.status.before
    a.tool='select'
    a.sound.headset(null)
    delete $('#game').dataset.immersive
    delete $('#game').session
    if(a.active)a.setView(a.view)
    if(issue)a.alert(issue.message,'error')
  }
  try{
    xr=await openSession({mode:ar?'immersive-ar':'immersive-vr',wants:x.wants,renderer,targetHz:90,onEnd:leave,onVisibility:visible=>{
      if(!ended)a.sound.headset(visible)
    }})
    if(ended||!a.active){await xr.end();return}
    a.sound.headset(xr.visible)
    const {session,space}=xr
    const input=createXRInput(session,space,xr)
    const quality=createQuality(xr,renderer)
    const menu=new XRMenu(a,xr,quality,ar)
    a.xr=menu
    a.xrBusy=false
    a.alert=(text,type)=>menu.notice(text,type)
    $('#game').dataset.immersive=ar?'ar':'vr'
    // Browser tests ask the running session where things are.
    $('#game').session=menu
    menu.preferences()
    menu.refresh()
    if(lesson)startLesson(a).catch(error=>menu.notice(error.message,'error'))
    else if(!ar)menu.visits.open(false)
    let previous=0
    function tick(now,frame){
      if(ended||xr.ended)return
      try{
        const pose=frame.getViewerPose(space)
        if(pose){
          input.write(frame,pose,x.input)
          x.input[IN_TIME]=now/1000
          x.input[IN_DT]=previous?Math.max(0,Math.min((now-previous)/1000,0.055)):0
          previous=now
          x.frame()
          x.sync(renderer)
          renderer.begin(x)
          quality.reading=!!(x.out[26]&(16|1<<20))
          quality.update(now,pose)
          foley.room(ar?0:(x.out[26]&15)===3?0.05:0.2)
          renderer.drawXR(x,frame,pose)
          for(let i=0,at=0;i<x.out[OUT_EVENTS];i++,at+=EVENT_STRIDE){
            if(x.events[at]===EVENT_HAPTIC)input.pulse(x.events[at+1],x.eventFloats[at+2],x.eventFloats[at+3])
            else if(x.events[at]===EVENT_SOUND)foley.play(x.events[at+1],...x.eventFloats.subarray(at+2,at+7))
          }
          if(menu.shutter){
            menu.shutter=false
            try{
              const image=copyView(renderer,x,a.scene.canvas,{size:1920,shape:1.5})
              a.sound.play('shutter')
              image.convertToBlob({type:'image/jpeg',quality:0.95}).then(blob=>savePicture(a,blob,'headset')).then(()=>menu.notice('Photo in library','ok')).catch(()=>menu.notice('No photo saved','error'))
            }catch{menu.notice('Use the headset capture shortcut','error')}
            finally{g.command('xr',15,0)}
          }
          menu.frame(x.out,now)
        }
        if(!xr.ended)session.requestAnimationFrame(tick)
      }catch(error){
        console.error(error)
        issue=error
        xr.end()
      }
    }
    session.requestAnimationFrame(tick)
  }catch(error){
    issue=error
    if(xr)await xr.end()
    leave()
    if(a.active)modal('<h2 id="dialog-heading">Headset unavailable</h2><p>'+escape(error.message)+'</p><button class="btn wine" data-close>Continue in 3D</button>','confirm')
  }
}
