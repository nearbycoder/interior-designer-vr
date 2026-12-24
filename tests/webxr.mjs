import assert from 'node:assert/strict'
import { finishes } from '../content/catalog.mjs'
import { readFileSync } from 'node:fs'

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
      }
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
      const ox=(u/1024-0.5)*1.07,oy=(0.5-v/720)*0.75234375
      const yaw=24*Math.PI/180,pitch=-4*Math.PI/180
      const x=-0.485+Math.cos(yaw)*ox+Math.sin(yaw)*Math.sin(pitch)*oy
      const y=1.33-0.08+Math.cos(pitch)*oy
      const z=-1.079-Math.sin(yaw)*ox+Math.cos(yaw)*Math.sin(pitch)*oy
      q.quaternion.set(0,0,0,1);q.position.set(x,y,z+0.48)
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
      await pick('button[data-'+mode+']').click()
      await pick('#game[data-immersive="'+mode+'"]').waitFor({state:'attached'})
      await frames(page,6)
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
  await run('A seated player reviews a career offer, paints, presents and reopens the portfolio',async({page,ready,action,pick,shot,sheet})=>{
    await headsetPage(page,quest,false)
    await page.goto(url+'#play')
    await ready()
    await action('xr')
    if(!fast)await page.setViewportSize(stereoSize)
    await pick('button[data-vr]').click()
    await pick('#game[data-immersive="vr"]').waitFor({state:'attached'})
    await frames(page,5)
    const input=driver(page,false)
    assert.match(await input(148,410),/New project/)
    assert.match(await input(243,217),/Review brief/)
    assert.match(await input(860,557),/Accept brief/)
    await shot('xr-offer')
    assert.match(await input(790,558),/Personal touch/)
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
