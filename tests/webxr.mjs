import assert from 'node:assert/strict'
import { finishes } from '../content/catalog.mjs'
import { readFileSync } from 'node:fs'
import { installPlayer } from './headset-player.mjs'
import { monitorAudio, quietOutput } from './audio-player.mjs'
import { lines, tools } from '../web/src/recordings.js'
import { IN_HANDS, HAND_KIND, HAND_TRACKED, HAND_STICK_Y, HAND_CONTROLLER, TRACKED_AIM, TRACKED_GRIP } from '../host/abi.js'

const iwer=readFileSync(new URL('../node_modules/iwer/build/iwer.min.js',import.meta.url),'utf8')
const quest='IWER.metaQuest3'
const questS='{...IWER.metaQuest3,name:"Meta Quest 3S",userAgent:IWER.metaQuest3.userAgent.replace("Quest 3","Quest 3S")}'
const android=`{...IWER.metaQuest3,name:'Android XR',controllerConfig:undefined,
  supportedFrameRates:[],internalNominalFrameRate:72,
  userAgent:'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36'}`

// Emulate the web-facing API shapes. No result of this test is a hardware benchmark.
async function headsetPage(page,spec,hands){
  await page.addInitScript({content:iwer+';window.headset=new IWER.XRDevice('+spec+');headset.installRuntime({forceInstall:true});headset.position.set(0,1.33,0);'})
  await page.addInitScript(hands=>{
    if(hands){
      headset.primaryInputMode='hand'
      for(const side of ['left','right'])headset.hands[side].inputSource.profiles.splice(0,9,
        'generic-hand-select-grasp','generic-hand-select','generic-hand','generic-trigger-squeeze')
      for(const key of ['frameRate','supportedFrameRates','updateTargetFrameRate'])delete XRSession.prototype[key]
      Object.defineProperty(navigator,'userAgentData',{value:{getHighEntropyValues:async()=>({formFactors:['Desktop','XR']})},configurable:true})
    }
    const old=CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText=function(...args){
      if(this.canvas.width===1024&&this.canvas.height===720){
        if(args[1]===31||args[1]===512&&args[2]===145)window.labels=[]
        window.labels?.push(args[0])
        window.interactionText?.push(args[0])
      }else (window.cards??=[]).push(args[0])
      return old.apply(this,args)
    }
    window.frames=0
    const step=XRSession.prototype.requestAnimationFrame
    XRSession.prototype.requestAnimationFrame=function(fn){
      window.session=this
      window.frames++
      return step.call(this,fn)
    }
  },hands)
}
async function frames(page,n=3){
  const t=await page.evaluate(n=>window.frames+n,n)
  await page.waitForFunction(t=>window.frames>=t,t)
}

// Aim at the same pixel a seated player sees on the physical panel. Use actual
// emulated sources rather than injecting clicks directly into our menu code.
function driver(page,hands){
  return async(u,v)=>{
    await page.evaluate(([u,v,hands])=>{
      const q=hands?headset.hands.right:headset.controllers.right
      const ox=(u/1024-0.5)*0.6,oy=(0.5-v/720)*0.421875
      const yaw=17*Math.PI/180,pitch=-15*Math.PI/180
      const x=-0.17+Math.cos(yaw)*ox+Math.sin(yaw)*Math.sin(pitch)*oy
      const y=1.33-0.145+Math.cos(pitch)*oy
      const z=-0.545-Math.sin(yaw)*ox+Math.cos(yaw)*Math.sin(pitch)*oy
      q.quaternion.set(0,0,0,1);q.position.set(x,y,z+0.3)
    },[u,v,hands])
    await frames(page,hands?18:2)
    const press=async value=>{
      await page.evaluate(([hands,t])=>hands?headset.hands.right.updatePinchValue(t):headset.controllers.right.updateButtonValue('trigger',t),[hands,value])
      await frames(page,hands?12:3)
    }
    await page.evaluate(()=>{window.interactionText=[]})
    await press(1)
    await press(0)
    return page.evaluate(()=>window.labels.join('|'))
  }
}
/** The tablet lies on the tray until someone picks it up. */
const openTablet=(page,fast)=>page.evaluate(fast=>{
  // A software renderer draws a few frames a second, too few to reach for it.
  if(fast)return player.take(player.ITEM.tablet)
  document.querySelector('#game').session.call(2,1)
  return player.until(3)
},fast)
async function enter(page,pick,mode,hands,fast,lesson=false){
  await pick('[data-lesson]').setChecked(lesson)
  await pick('button[data-'+mode+']').click()
  await pick('#game[data-immersive="'+mode+'"]').waitFor({state:'attached'})
  await installPlayer(page,hands)
  await frames(page,6)
  if(!lesson)await openTablet(page,fast)
}
async function syntheticFloor(page){
  // An offset floor polygon exercises the host adapter's bounds calculation.
  await page.addInitScript(()=>{
    const space={}
    const floor={semanticLabel:'floor',planeSpace:space,lastChangedTime:5,
      polygon:[{x:-1,z:-3},{x:3.21,z:-3},{x:3.21,z:0.5},{x:-1,z:0.5}]}
    const pose=XRFrame.prototype.getPose
    XRFrame.prototype.getPose=function(target,ref){
      if(target===space)return {transform:new XRRigidTransform({x:0.331,y:0,z:-1.377,w:1})}
      return pose.call(this,target,ref)
    }
    Object.defineProperty(XRFrame.prototype,'detectedPlanes',{configurable:true,get(){return new Set([floor])}})
  })
}

// IWER sizes its stereo canvas from CSS pixels, ignoring deviceScaleFactor.
// Keep both eyes, all shaders and the full interaction script on software CI.
const stereoSize={width:456,height:244}
const desktopSize={width:1400,height:738}
export async function emulation(run,url,fast){
  await run('Audio follows headset focus, the tablet, the shutter and one real furniture landing',async({page,pick,ready,action,shot})=>{
    await headsetPage(page,quest,false)
    await monitorAudio(page)
    await page.goto(url+'#play')
    await ready()
    await action('xr')
    if(!fast)await page.setViewportSize(stereoSize)
    await enter(page,pick,'vr',false,fast)
    const input=driver(page,false)
    await page.waitForFunction(()=>meter.decoded.finishing&&meter.peak>.005)
    assert.match(await input(860,411),/Audio mix/)
    assert.match(await input(857,574),/Mute all sound/)
    assert.match(await input(468,220),/60%/)
    // Use the looping lake for focus checks. A software headset can take
    // longer than the entire opening piece to work through the tablet.
    await input(306,407)
    await page.waitForFunction(()=>meter.decoded.ambience)
    await shot('xr-audio')
    assert.match(await input(758,318),/Enable sound/)
    await quietOutput(page)
    await input(758,318)
    await page.waitForFunction(()=>meter.peak>.005)
    await input(778,566)
    await input(866,328)
    await page.waitForFunction(()=>meter.starts.some(s=>s.name==='finishing'))
    assert.deepEqual(await page.evaluate(()=>meter.starts.filter(s=>s.name==='finishing').map(s=>[s.offset,s.length])),tools.shutter)
    await input(266,676)
    for(const [x,y,sound] of [[143,315,'finishing'],[584,45,'place'],[725,45,'place']]){
      const start=await page.evaluate(()=>meter.starts.length)
      await input(x,y)
      assert.deepEqual(await page.evaluate(start=>meter.starts.slice(start).map(s=>s.name),start),[sound])
    }
    const visibility=state=>page.evaluate(state=>{
      Object.defineProperty(session,'visibilityState',{value:state,configurable:true})
      session.dispatchEvent(new Event('visibilitychange'))
    },state)
    await visibility('visible-blurred')
    await quietOutput(page)
    await visibility('visible')
    await page.waitForFunction(()=>meter.peak>.005)
    // Isolate a single 3.6 s window breeze. A bus that merely turns
    // down and up again will leak the previous room into the new job.
    await page.evaluate(()=>{
      const m=document.querySelector('#game').session
      // The dollhouse has no outdoor sounds of its own. Keep the channel
      // live so a stale breeze is audible, without a new one from a window.
      m.call(4)
      m.setting('music',0)
      m.setting('ambient',false)
      m.setting('air',false)
    })
    await quietOutput(page)
    await page.evaluate(()=>{
      const m=document.querySelector('#game').session
      m.setting('air',true)
      m.a.sound.spatial.play(76,.55,1,0,0,-1)
    })
    await page.waitForFunction(()=>meter.peak>.001)
    await page.evaluate(()=>document.querySelector('#game').session.setting('air',false))
    await quietOutput(page)
    await page.evaluate(()=>{
      const m=document.querySelector('#game').session
      m.setting('air',true)
      m.a.sound.spatial.play(76,.55,1,0,0,-1)
    })
    await page.waitForFunction(()=>meter.peak>.001)
    await page.evaluate(async()=>{
      const m=document.querySelector('#game').session
      await m.a.start({mode:1,property:0,variant:2,style:0})
      m.call(4);m.call(2,0);m.call(25,0)
    })
    await quietOutput(page)
    const landing=await page.evaluate(async()=>{
      const m=document.querySelector('#game').session,{a}=m
      player.rest();player.rest('left')
      m.setting('air',false)
      m.call(3)
      a.op('buy',64,0,0);a.op('select',0)
      await player.until(30);await player.aim([0,.45,0]);await player.press(1)
      await player.aim([.65,.45,0])
      const before=meter.starts.length
      await player.press(0);await player.until(22)
      return {x:a.plan.pieces[0].x,heard:meter.starts.slice(before)}
    })
    assert.ok(landing.x>.4)
    assert.deepEqual(landing.heard.map(s=>s.name),['finishing'])
    assert.ok(tools.snap.some(([at])=>at===landing.heard[0].offset))
    const stopped=await page.evaluate(async()=>{
      const m=document.querySelector('#game').session,{a}=m
      a.sound.play('reveal')
      const playing=a.sound.playing.has('reveal')
      m.setting('sound',false)
      return playing&&!a.sound.playing.has('reveal')
    })
    assert.ok(stopped)
    await quietOutput(page)
    await page.evaluate(()=>{
      const m=document.querySelector('#game').session
      m.setting('music',60)
      m.setting('sound',true)
    })
    await page.waitForFunction(()=>meter.peak>.005)
    await page.evaluate(()=>session.end())
    await pick('#game:not([data-immersive])').waitFor()
    await page.waitForFunction(()=>meter.starts.filter(s=>!s.ended&&s.name==='window-seat').length===1)
    assert.equal(await page.evaluate(()=>meter.outputs),1)
    assert.ok(await page.evaluate(()=>meter.peak<1))
  },{viewport:desktopSize,deviceScaleFactor:fast?1:.25})
  await run('Stereo panoramic visits switch rooms and lighting with Quest input in IWER',async({page,pick,shot,close})=>{
    await headsetPage(page,quest,false)
    await page.goto(url)
    await pick('[data-panorama]').click()
    await pick('.orbit[data-ready="1"]').waitFor()
    await pick('.ov-vr').click()
    await frames(page,5)
    async function press(side,name){
      for(const value of [1,0]){
        await page.evaluate(([side,name,value])=>headset.controllers[side].updateButtonValue(name,value),[side,name,value])
        await frames(page,3)
      }
    }
    await press('right','trigger')
    await pick('.orbit[data-ready="2"]').waitFor()
    assert.equal(await pick('.ov-title').innerText(),'Kitchen')
    await press('left','squeeze')
    await pick('.orbit[data-ready="3"]').waitFor()
    assert.equal(await pick('.orbit').getAttribute('data-variant'),'1')
    await press('left','trigger')
    await pick('.orbit[data-ready="4"]').waitFor()
    await frames(page,2)
    assert.equal(await pick('.ov-title').innerText(),'Living room')
    await page.evaluate(()=>session.end())
    await shot('panoramic-xr-end')
    await close()
  },{viewport:fast?desktopSize:{width:770,height:564}})

  for(const [device,spec,mode,hands] of [['Quest 3',quest,'vr',false],['Quest 3S-like',questS,'ar',false],['Android XR-like',android,'vr',true]]){
    await run(device+' in IWER, '+mode+', '+(hands?'tracked hands':'controllers'),async({page,pick,ready,action,shot,sheet})=>{
      await headsetPage(page,spec,hands)
      if(mode==='ar')await syntheticFloor(page)
      const input=driver(page,hands)
      await page.goto(url+'#play')
      await ready()
      const before=await sheet()
      await action('xr')
      if(!fast)await page.setViewportSize(stereoSize)
      await enter(page,pick,mode,hands,fast)
      const current=await page.evaluate(()=>({rate:session.frameRate,labels:window.labels.join('|')}))
      if(!hands)assert.equal(current.rate,90)
      assert.match(current.labels,mode==='vr'?/Life size/:/Mixed reality/)
      await shot('xr-'+mode+(hands?'-hands':''))
      if(fast&&mode==='vr'&&!hands){
        assert.match(await input(137,490),/Room report/)
        assert.match(await input(831,135),/Net walls/)
        assert.match(await input(951,146),/Kitchen/)
        await shot('xr-report')
        assert.match(await input(156,670),/Dollhouse/)
      }
      if(mode==='ar'){
        assert.match(await input(636,329),/Create from floor/)
        assert.match(await input(163,302),/Review floor estimate/)
        await input(468,219)
        await shot('xr-measured')
        assert.match(await input(771,575),/My room|Room created/)
      }
      assert.match(await input(266,676),/Category/)
      assert.match(await input(139,315),/Precision/)
      if(mode==='vr'&&!hands){
        assert.match(await input(398,312),/Height/)
        assert.match(await input(146,537),/North wall/)
        await shot('xr-spacing')
        assert.match(await input(506,567),/Reference piece/)
        assert.match(await input(751,671),/Edit opening/)
        assert.match(await input(205,582),/Opening/)
        assert.match(await input(463,154),/East wall/)
        assert.match(await input(555,340),/Top height/)
        await shot('xr-elevation')
        assert.match(await input(826,574),/Fitted kitchen/)
      }
      assert.match(await input(98,676),/Dollhouse/)
      assert.match(await input(362,240),/Model tools/)
      if(mode==='ar'){
        assert.match(await input(641,410),/Workshop/)
        if(fast){
          await input(156,222)
          await page.waitForFunction(()=>window.labels?.includes('Pin finish'))
          assert.match(await input(196,292),/Move card/)
          assert.match(await input(845,210),/Choose position/)
          assert.match(await input(367,311),/Move card/)
          await input(582,47)
          await shot('xr-mood')
          await input(879,576)
          assert.match(await input(859,144),/Workshop/)
          assert.match(await input(505,227),/Apply palette/)
          await input(945,153)
          assert.match(await input(160,417),/See preview/)
          assert.match(await input(837,345),/Accent wall/)
          await input(306,334)
          await shot('xr-palette')
          assert.match(await input(305,567),/Apply palette/)
          assert.match(await input(220,567),/Workshop/)
        }
        assert.match(await input(841,217),/Starting design/)
        assert.match(await input(385,136),/Edge radius/)
        await input(469,307)
        await shot('xr-workshop')
        assert.match(await input(836,574),/Edit parts/)
      }
      await page.evaluate(()=>session.end())
      await pick('#game:not([data-immersive])').waitFor()
      if(!fast)await page.setViewportSize(desktopSize)
      const plan=(await sheet()).value
      if(mode==='ar'){
        assert.equal(plan.pieces.length,2)
        assert.equal(plan.models[0].parts[0].w,0.73)
        assert.equal(plan.rooms.length,1)
        assert.ok(Math.abs(plan.rooms[0].w-4.31)<0.005)
        assert.ok(Math.abs(plan.rooms[0].d-3.5)<0.005)
        assert.doesNotMatch(JSON.stringify(plan),/1\.377|planeSpace|anchor/)
      }else{
        assert.equal(plan.pieces.length,before.value.pieces.length+1)
        if(!hands)assert.ok(plan.rooms[0].sides[1].head>1)
      }
    },{viewport:{width:1400,height:738},deviceScaleFactor:fast?1:0.25})
  }
  await run('A connected Quest controller in IWER stops walking when both poses vanish',async({page,pick,ready,action})=>{
    await headsetPage(page,quest,false)
    await page.goto(url+'#play')
    await ready()
    await action('xr')
    if(!fast)await page.setViewportSize(stereoSize)
    await enter(page,pick,'vr',false,fast)
    const result=await page.evaluate(async ([kind,tracked,stick])=>{
      const m=document.querySelector('#game').session
      await m.a.start({mode:1,property:0,variant:2,style:0})
      m.call(2,0)
      m.setting('pace',1.4)
      await player.until(10)
      const source=Array.from(session.inputSources).find(s=>s.handedness==='left')
      const pose=XRFrame.prototype.getPose
      const hidden=new Set([source.gripSpace,source.targetRaySpace])
      XRFrame.prototype.getPose=function(space,ref){return hidden.has(space)?null:pose.call(this,space,ref)}
      const sample=()=>{
        const b=m.a.g.x.input
        return [b[kind],b[tracked],b[stick],player.head()[2]]
      }
      const start=sample()
      headset.controllers.left.updateAxes('thumbstick',0,-1)
      await player.until(16)
      const lost=sample()
      hidden.delete(source.targetRaySpace)
      await player.until(10)
      const aim=sample()
      hidden.add(source.targetRaySpace)
      hidden.delete(source.gripSpace)
      await player.until(10)
      const grip=sample()
      return {start,lost,aim,grip,connected:Array.from(session.inputSources).includes(source)}
    },[IN_HANDS+HAND_KIND,IN_HANDS+HAND_TRACKED,IN_HANDS+HAND_STICK_Y])
    const {start,lost,aim,grip,connected}=result
    assert.ok(connected)
    assert.deepEqual(lost,[HAND_CONTROLLER,0,-1,start[3]])
    assert.equal(aim[1],TRACKED_AIM)
    assert.equal(grip[1],TRACKED_GRIP)
    assert.ok(grip[3]<aim[3]&&aim[3]<start[3])
    await page.evaluate(()=>session.end())
  },{viewport:desktopSize,deviceScaleFactor:fast?1:.25})
  await run('A seated move in IWER warns at a jamb and follows the chair into the next room',async({page,pick,ready,action,shot})=>{
    await headsetPage(page,quest,false)
    await page.goto(url+'#play')
    await ready()
    await action('xr')
    if(!fast)await page.setViewportSize(stereoSize)
    await enter(page,pick,'vr',false,fast)
    await page.evaluate(async()=>{
      const m=document.querySelector('#game').session,{a}=m
      await a.start({mode:1,property:0,variant:2,style:0})
      m.call(2,0);m.call(25,0)
      a.op('buy',64,-1.8,0)
      player.rest('left');player.rest()
      await player.until(20)
      await player.aim([-1.8,.44,0])
      await player.press(1)
      await player.aim([-2.55,.44,0])
      await player.until(6)
    })
    const read=()=>page.evaluate(()=>{
      const m=document.querySelector('#game').session,{a}=m
      return {tip:m.tip,code:m.placement,room:a.plan.pieces[0].room}
    })
    assert.deepEqual(await read(),{code:3,tip:'Slide the piece away from the doorway.',room:0})
    await shot('xr-clearance')
    await page.evaluate(async()=>{await player.aim([-4.51,.44,-.77]);await player.until(8)})
    assert.deepEqual(await read(),{code:0,tip:'',room:0})
    await page.evaluate(async()=>{await player.press(0);await player.until(12)})
    assert.equal((await read()).room,1)
    await page.evaluate(()=>session.end())
  },{viewport:{width:1400,height:738},deviceScaleFactor:fast?1:0.25})
  for(const hands of fast?[false,true]:[false]){
    await run('The first day teaches walking, tools, paint, furniture and light with '+(hands?'bare hands':'controllers'),async({page,pick,ready,action,shot,sheet})=>{
      await headsetPage(page,hands?android:quest,hands)
      await page.goto(url+'#play')
      await ready()
      const before=(await sheet()).value
      await action('xr')
      if(!fast)await page.setViewportSize(stereoSize)
      await enter(page,pick,'vr',hands,fast,true)
      const at=async(step,phase)=>{
        const now=await page.evaluate(()=>player.lesson())
        assert.deepEqual([now.on,now.step,...phase===undefined?[]:[now.phase]],[true,step,...phase===undefined?[]:[phase]])
      }
      const take=item=>page.evaluate(item=>player.take(player.ITEM[item]),item)
      await at(0)
      await take('key');await at(1)
      // Two notches taller. The view rises and the choice is kept for next time.
      const eye=await page.evaluate(async()=>{
        for(let i=0;i<2;i++){await player.point(player.ITEM.arrows+1);await player.press(1);await player.press(0)}
        await player.until(40)
        return player.head()[1]
      })
      assert.ok(Math.abs(eye-1.65)<0.01,'eyes at '+eye)
      await shot('xr-lesson-fit'+(hands?'-hands':''))
      await take('bell');await at(2)
      if(!fast)return page.evaluate(()=>session.end())
      await page.evaluate(async()=>{
        const v=player.plan().pieces[0]
        await player.aim([v.x,.45,v.z]);await player.press(1);await player.aim([-.95,.45,-.7]);await player.press(0)
      })
      await at(3)
      await page.evaluate(async()=>{
        const v=player.plan().pieces[0],at=[v.x,.45,v.z]
        player.rest();await player.aim(at);await player.press(1)
        for(let i=1;i<6;i++)await player.aim(at,'right',i*.17)
        await player.press(0)
      })
      await at(4)
      if(hands)await page.evaluate(async()=>{player.rest();await player.tap([1.1,0,-1.02]);await player.until(40)})
      else{
        // Walks there: ahead first, then to the side.
        await page.evaluate(async()=>{
          const stick=(x,y)=>headset.controllers.left.updateAxes('thumbstick',x,y),end=performance.now()+9000
          player.rest()
          while(player.lesson().step===4&&performance.now()<end){
            const [x,,z]=player.head(),dx=1.1-x,dz=-1.02-z,n=Math.max(.4,Math.hypot(dx,dz))
            stick(dx/n,dz/n);await player.until(2)
          }
          stick(0,0);await player.until(20)
        })
      }
      await at(5,0)
      await page.evaluate(()=>player.look(0,-.3))
      await take('hammer');await at(5,1)
      await shot('xr-lesson-hammer'+(hands?'-hands':''))
      await page.evaluate(async()=>{
        player.rest();const v=player.plan().pieces.find(p=>p.id===2);await player.aim([v.x,.5,v.z])
        for(let i=0;i<5&&player.lesson().step===5;i++){await player.press(1);await player.press(0);await player.until(30)}
        await player.until(40)
      })
      await take('roller');await at(6,1)
      await page.evaluate(async()=>{await player.point(player.ITEM.wells+2);await player.press(1);await player.press(0)})
      await at(7)
      await page.evaluate(async()=>{
        player.rest();await player.aim([-1.8,1.2,-2.3]);await player.press(1)
        for(let row=0;row<5&&player.lesson().step===7;row++)for(let i=0;i<5;i++)await player.sweep([(row%2?1:-1)*(i-2)*1.05,.3+row*.5,-2.3])
        await player.press(0);await player.until(120)
      })
      await at(8,0)
      await take('book');await at(8,1)
      await shot('xr-lesson-shelf'+(hands?'-hands':''))
      await page.evaluate(async()=>{
        player.rest();await player.point(player.ITEM.minis+2);await player.press(1);await player.until(20)
        await player.aim([2.05,0,-1.75]);await player.press(0);await player.until(10)
      })
      await at(9)
      await page.evaluate(async()=>{
        player.rest();await player.point(player.ITEM.sun);await player.press(1)
        const [x,y,z]=player.where(player.ITEM.arc).at
        await player.aim([x+.16,y+.03,z]);await player.press(0)
      })
      await at(10)
      await page.evaluate(async()=>{
        player.rest();const v=player.plan().pieces.find(p=>p.power===0)
        await player.tap([v.x,1.45,v.z]);await player.until(10)
      })
      await at(11)
      await take('house');await at(12);await page.evaluate(()=>player.until(30))
      await shot('xr-lesson-model'+(hands?'-hands':''))
      await take('house');await at(13);await page.evaluate(()=>player.until(30))
      await take('bell')
      await page.waitForFunction(()=>!player.lesson().on)
      await page.waitForFunction(()=>window.labels?.includes('Meet your first client'))
      await page.evaluate(()=>session.end())
      await pick('#game:not([data-immersive])').waitFor()
      const {value}=await sheet()
      assert.equal(value.pieces.length,3)
      assert.notDeepEqual(value.pieces.map(v=>v.id),before.pieces.map(v=>v.id))
      await action('xr')
      assert.equal(await pick('[data-lesson]').isChecked(),false,'the tutorial is offered once')
    },{viewport:{width:1400,height:738},deviceScaleFactor:fast?1:0.25})
  }
  for(const hands of [false,true]){
    await run('A client asks, comes back, reacts to the room and leaves three new jobs, with '+(hands?'bare hands':'controllers'),async({page,pick,ready,action,shot})=>{
      await headsetPage(page,hands?android:quest,hands)
      await monitorAudio(page)
      await page.goto(url+'#play')
      await ready()
      await action('xr')
      if(!fast)await page.setViewportSize(stereoSize)
      await enter(page,pick,'vr',hands,fast)
      const tag=hands?'-hands':''
      const visit=()=>page.evaluate(()=>{const s=document.querySelector('#game').session,v=s.visits;return {scene:v.scene,line:v.line,text:v.lines[v.line]?.text,card:(window.cards||[]).join('|')}})
      const scene=n=>page.waitForFunction(n=>document.querySelector('#game').session.visits.scene===n,n,{timeout:fast?60000:300000})
      const nudge=()=>page.evaluate(async()=>{await player.press(1);await player.press(0);await player.until(8)})
      await page.evaluate(()=>{for(const side of ['left','right'])player.rest(side);window.pace=3.4;window.cards=[]})
      const job=await page.evaluate(async()=>{
        const a=document.querySelector('#game').session.a
        await a.start({mode:0,property:0,style:0,variant:0,seed:7,name:'First'})
        return {client:a.plan.client,cash:a.firm.cash}
      })
      await scene(1)
      await page.waitForFunction(()=>window.cards.length>3)
      await page.evaluate(()=>player.until(60))
      assert.ok(await page.evaluate(()=>meter.syllables>0&&!meter.starts.some(s=>s.name==='partner')))
      await shot('xr-hello'+tag)
      // Whoever would rather work than talk just starts.
      const slot=await page.evaluate(async()=>{const at=player.where(player.ITEM.hammer).at;await player.take(player.ITEM.hammer);return at})
      await scene(2)
      await page.waitForFunction(()=>meter.starts.some(s=>s.name==='partner'))
      assert.ok(await page.evaluate(()=>meter.starts.filter(s=>s.name==='partner').length===1))
      await page.evaluate(at=>player.stow(at),slot)
      assert.equal(await page.evaluate(()=>{const g=document.querySelector('#game').session.a.g;g.command('xr',22);return g.args[6]}),0,'the hammer goes back')
      if(fast){
        // Try a patch with the left hand and the two tray buttons with the right.
        const paint=await page.evaluate(async()=>{
          const menu=document.querySelector('#game').session,g=menu.a.g
          const read=()=>{g.command('xr',22);return g.args[2]}
          const {roller,undo,redo,wells}=player.ITEM
          player.rest()
          await player.take(roller,'left')
          await player.take(wells+2,'left')
          g.command('xr',22)
          const dipped=g.args[1]
          player.rest('left')
          await player.aim([-1.6,1.6,-2.8],'left')
          await player.press(1,'left');await player.press(0,'left')
          const wet=read()
          await player.take(undo)
          const lifted=read(),tip=menu.tip
          await player.take(redo)
          const back=read()
          // Leave the wet roller in hand throughout the double ring.
          player.rest('left')
          return {dipped,wet,lifted,tip,back,edits:menu.a.plan.changes}
        })
        assert.equal(paint.dipped,2)
        assert.ok(paint.wet>0)
        assert.equal(paint.lifted,0)
        assert.match(paint.tip,/Wet paint lifted/)
        assert.equal(paint.back,paint.wet)
        assert.equal(paint.edits,0)
        const strokes=await page.evaluate(()=>meter.starts.filter(s=>s.name==='finishing').map(s=>s.offset))
        assert.ok(strokes.some(offset=>tools.roller.some(([at])=>at===offset)))
      }
      const bought=await page.evaluate(()=>{
        const a=document.querySelector('#game').session.a,g=a.g
        for(let i=0;i<200;i++)if(!g.command('buy',0,Math.sin(i*2.3)*2.4,Math.cos(i*1.7)*2,[0,90,180,270][i%4])){a.sync('buy');return a.plan.pieces.find(p=>!p.original).id}
      })
      assert.ok(bought)
      // The first ring asks, the second one means it.
      const bell=()=>page.evaluate(async()=>{await player.until(20);await player.take(player.ITEM.bell);await player.until(12)})
      await bell();assert.equal((await visit()).scene,2)
      if(fast)assert.match(await page.evaluate(()=>document.querySelector('#game').session.tip),/wet paint/i)
      await bell();await scene(3)
      assert.deepEqual(await page.evaluate(()=>{
        const {roller,palette,toast}=player.ITEM
        const {a}=document.querySelector('#game').session
        a.g.command('xr',22)
        return [a.g.args[2],a.g.args[6],...[roller,palette,toast].map(item=>player.where(item).shown)]
      }),[0,0,false,false,false])
      await scene(4)
      const sheets=await page.evaluate(()=>document.querySelector('#game').session.a.g.status().room>=0)
      assert.ok(sheets)
      await page.evaluate(async id=>{
        await player.until(50)
        const p=player.plan(),r=p.rooms[0],v=p.pieces.find(v=>v.id===id)
        await player.aim([r.x+v.x,v.h*.8,r.z+v.z]);await player.press(1)
      },bought)
      await shot('xr-sheets'+tag)
      await page.evaluate(async()=>{const h=player.head();await player.aim([h[0]+.4,h[1]+1.2,h[2]-1]);await player.until(24);await player.press(0)})
      await scene(5)
      const heard=[]
      for(let i=0;i<40;i++){
        const v=await visit()
        if(v.scene!==5)break
        if(v.text&&heard.at(-1)!==v.text)heard.push(v.text)
        await nudge()
      }
      assert.ok(heard.length>=3,heard.join('|'))
      await scene(6)
      await page.waitForFunction(()=>meter.starts.some(s=>s.name==='partner'&&s.offset>=36),null,{timeout:fast?15000:300000})
      await page.evaluate(()=>player.until(80))
      await shot('xr-verdict'+tag)
      assert.match((await visit()).card,/out of 100/)
      const review=await page.evaluate(()=>meter.starts.find(s=>s.name==='partner'&&s.offset>=36))
      const line=review.offset===lines.delighted[0]?lines.delighted:lines.review
      assert.ok((await visit()).card.includes(line[2]))
      const paid=await page.evaluate(()=>{const a=document.querySelector('#game').session.a;return {cash:a.firm.cash,tip:a.record.settlement.tip,done:a.plan.complete}})
      assert.equal(paid.done,true)
      assert.ok(paid.cash>job.cash)
      for(let i=0;i<30&&(await visit()).scene===6;i++)await nudge()
      await scene(7)
      await page.evaluate(()=>player.until(30))
      await shot('xr-offers'+tag)
      const wanted=await page.evaluate(()=>document.querySelector('#game').session.visits.offers[1].client.id)
      assert.notEqual(wanted,job.client)
      await page.evaluate(()=>player.take(player.ITEM.folders+1))
      await scene(1)
      const next=await page.evaluate(()=>{const {a,visits}=document.querySelector('#game').session;return [a.plan.client,a.plan.complete,a.plan.changes,visits.offers.length,!!visits.result]})
      assert.deepEqual(next,[wanted,false,0,0,false])
      if(fast&&!hands){
        await page.evaluate(async()=>{await document.querySelector('#game').session.a.save();await session.end()})
        await pick('#game:not([data-immersive])').waitFor()
        await page.reload()
        await ready()
        await action('xr')
        await enter(page,pick,'vr',false,fast)
        await driver(page,false)(949,41) // put the tablet away to see the tray
        const resumed=await page.evaluate(()=>{
          const {a,visits}=document.querySelector('#game').session
          return [a.plan.client,visits.scene,player.where(player.ITEM.job).shown,a.vault.list().filter(d=>d.plan.complete).length,a.firm.projects]
        })
        assert.deepEqual(resumed,[wanted,2,true,1,1],'resume the next brief without replaying the greeting or paying twice')
      }
    },{viewport:{width:1400,height:738},deviceScaleFactor:fast?1:0.25})
  }
  await run('A seated player reviews a career offer, paints, presents and reopens the portfolio',async({page,ready,action,pick,shot,sheet})=>{
    await headsetPage(page,quest,false)
    await page.goto(url+'#play')
    await ready()
    await action('xr')
    if(!fast)await page.setViewportSize(stereoSize)
    await enter(page,pick,'vr',false,fast)
    const input=driver(page,false)
    assert.match(await input(148,410),/New project/)
    assert.match(await input(243,217),/Review brief/)
    assert.match(await input(860,557),/Accept brief/)
    await shot('xr-offer')
    // Accepting puts the tablet away, because the client is at the door.
    await input(790,558)
    await page.waitForFunction(()=>{const v=document.querySelector('#game').session.visits;return v.scene===1&&v.lines.length>2&&window.cards?.includes(v.client.name)&&window.cards.some(t=>v.lines[0].text.startsWith(t))})
    await shot('xr-client')
    await openTablet(page,fast)
    await page.waitForFunction(()=>window.labels.includes('Personal touch'))
    assert.match(await input(518,552),/Back to brief/)
    assert.match(await input(582,669),/Use roller/)
    await input(949,148)
    const finish=await page.evaluate(()=>window.labels[window.labels.indexOf('Finish')+1])
    assert.ok(finishes.includes(finish))
    await input(162,517)
    // On a software renderer the toast can expire before the controller
    // releases. Check the frames it actually appeared in and the saved wall.
    assert.match(await page.evaluate(()=>window.interactionText.join('|')),/refinished/)
    assert.match(await input(113,675),/Client brief/)
    assert.match(await input(144,405),/Design review/)
    assert.match(await input(179,556),/Present/)
    await shot('xr-review')
    assert.match(await input(737,555),/Present this design/)
    assert.match(await input(732,493),/Portfolio/)
    assert.match(await input(490,553),/Saved projects/)
    await page.evaluate(()=>session.end())
    await pick('#game:not([data-immersive])').waitFor()
    if(!fast)await page.setViewportSize(desktopSize)
    await page.reload()
    await ready()
    const record=(await sheet()).value
    assert.equal(record.mode,0)
    assert.equal(record.complete,true)
    assert.equal(record.changes,1)
    assert.equal(finishes[record.rooms[0].sides[0].finish],finish)
  },{viewport:{width:1400,height:738},deviceScaleFactor:fast?1:0.25})
}
