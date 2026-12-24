import assert from 'node:assert/strict'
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
    await press(1)
    await press(0)
    return page.evaluate(()=>window.labels.join('|'))
  }
}
export async function emulation(run,url,fast){
  for(const [device,spec,mode,hands] of [['Quest 3',quest,'vr',false],['Quest 3S-like',questS,'ar',false],['Android XR-like',android,'vr',true]]){
    await run(device+' in IWER, '+mode+', '+(hands?'tracked hands':'controllers'),async({page,pick,ready,action,shot,sheet})=>{
      await headsetPage(page,spec,hands)
      const input=driver(page,hands)
      await page.goto(url+'#play')
      await ready()
      const before=await sheet()
      await action('xr')
      await pick('button[data-'+mode+']').click()
      await pick('#game[data-immersive="'+mode+'"]').waitFor({state:'attached'})
      await frames(page,6)
      const current=await page.evaluate(()=>({rate:session.frameRate,labels:window.labels.join('|')}))
      if(!hands)assert.equal(current.rate,90)
      assert.match(current.labels,mode==='vr'?/Life size/:/Mixed reality/)
      await shot('xr-'+mode+(hands?'-hands':''))
      assert.match(await input(266,676),/Category/)
      assert.match(await input(139,315),/Precision/)
      assert.match(await input(98,676),/Dollhouse/)
      assert.match(await input(362,240),/Model tools/)
      await page.evaluate(()=>session.end())
      await pick('#game:not([data-immersive])').waitFor()
      assert.equal((await sheet()).value.pieces.length,before.value.pieces.length+1)
    },{viewport:{width:1400,height:738},deviceScaleFactor:fast?1:0.25})
  }
}
