import assert from 'node:assert/strict'
import {lines,tools,tracks} from '../web/src/recordings.js'

// Listen at the real audio destination. Record the actual decoded source,
// including the selected cut, without exposing a test API in the player.
export function monitorAudio(page){
  return page.addInitScript(cuts=>{
    const files=new WeakMap(),banks=new WeakMap(),contexts=new Set()
    const audio=window.meter={starts:[],decoded:{},cuts:[],outputs:0,peak:0,syllables:0}
    const read=Response.prototype.arrayBuffer
    Response.prototype.arrayBuffer=async function(...args){
      const bytes=await read.apply(this,args),name=this.url.match(/\/audio\/([^/]+)\.mp3/)
      if(name)files.set(bytes,name[1])
      return bytes
    }
    const decode=AudioContext.prototype.decodeAudioData
    AudioContext.prototype.decodeAudioData=async function(bytes,...callbacks){
      const buffer=await decode.call(this,bytes,...callbacks)
      const name=files.get(bytes)
      if(name){
        banks.set(buffer,name)
        audio.decoded[name]=buffer.duration
        for(const [at,length] of cuts[name]||[]){
          const pcm=buffer.getChannelData(0),hz=buffer.sampleRate
          let peak=0
          for(let i=Math.floor(at*hz);i<(at+length)*hz;i++)peak=Math.max(peak,Math.abs(pcm[i]))
          audio.cuts.push(peak)
        }
      }
      return buffer
    }
    const start=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args){
      if(banks.has(this.buffer)){
        const entry={name:banks.get(this.buffer),offset:args[1]||0,length:args[2],loop:this.loop,ended:false}
        audio.starts.push(entry)
        this.addEventListener('ended',()=>entry.ended=true)
      }
      return start.apply(this,args)
    }
    const tone=OscillatorNode.prototype.start
    OscillatorNode.prototype.start=function(...args){
      if(this.type==='sawtooth')audio.syllables++
      return tone.apply(this,args)
    }
    const connect=AudioNode.prototype.connect
    AudioNode.prototype.connect=function(to,...args){
      if(to===this.context.destination&&!contexts.has(this.context)){
        contexts.add(this.context)
        audio.outputs++
        const meter=this.context.createAnalyser()
        meter.fftSize=4096
        const samples=new Float32Array(meter.fftSize)
        connect.call(this,meter)
        setInterval(()=>{
          meter.getFloatTimeDomainData(samples)
          for(const v of samples)audio.peak=Math.max(audio.peak,Math.abs(v))
        },30)
      }
      return connect.call(this,to,...args)
    }
  },{partner:Object.values(lines),finishing:Object.values(tools).flat()})
}

export async function quietOutput(page){
  await page.waitForFunction(()=>meter.starts.every(s=>s.ended))
  await page.waitForTimeout(175) // compressor release and one full analysis window
  await page.evaluate(()=>meter.peak=0)
  await page.waitForTimeout(160)
  assert.ok(await page.evaluate(()=>meter.peak<.0001),'the real output is silent')
}

export async function audioChecks(run,url){
  await run('Audio voices one earned match, leaves the placement label clear and tolerates a missing audio device',async({page,ready,action,pick})=>{
    await monitorAudio(page)
    await page.goto(url)
    await pick('.hero-buttons [data-play]').click()
    await ready()
    await page.waitForFunction(()=>meter.peak>.001&&meter.decoded.partner)
    // Pick Lena's reproducible Willow Cottage offer through the regular UI.
    await page.evaluate(()=>{window.random=Math.random;Math.random=()=>226.5/14999999})
    await action('new')
    await page.evaluate(()=>Math.random=window.random)
    await pick('[data-accept]').click()
    await page.waitForFunction(()=>meter.starts.some(s=>s.name==='partner'))
    assert.equal(await pick('#partner span').textContent(),lines.drink[2])
    await pick('#partner').waitFor({state:'hidden'})
    for(let i=0;i<3;i++){
      await pick('.goal:not(.satisfied)').click()
      await action('buy','.catalog')
      await pick('.panel.inspect').waitFor()
      if(await pick('#partner').isVisible())break
      await action('brief','.workflow')
    }
    const voice=await page.evaluate(()=>meter.starts.filter(s=>s.name==='partner').map(s=>s.offset))
    assert.equal(voice.length,2)
    assert.equal(voice[0],lines.drink[0])
    const [at,,text]=voice[1]===lines.list[0]?lines.list:lines.detail
    assert.equal(voice[1],at)
    assert.equal(await pick('#partner span').textContent(),text)
    const note=await pick('#partner').boundingBox(),placed=await pick('#notice.visible').boundingBox()
    assert.ok(note.y+note.height<placed.y)
    await action('undo');await action('redo')
    assert.equal(await page.evaluate(()=>meter.starts.filter(s=>s.name==='partner').length),2)
    // The current cue may have reached its last chord on a slow renderer.
    const songs=await page.evaluate(()=>meter.starts.filter(s=>s.name==='window-seat'))
    assert.equal(songs.length,2,'one cue per project')
    assert.ok(songs[0].ended&&!songs.some(s=>s.loop))
    await page.addInitScript(()=>{
      window.AudioContext=class extends AudioContext {constructor(){throw new Error('No audio device')}}
    })
    await page.reload();await ready()
    await action('menu');await action('new','.panel')
    await pick('[data-accept]').click()
    await pick('#partner:not([hidden])').waitFor()
    assert.equal(await page.evaluate(()=>meter.outputs),0)
    await action('surface')
    await pick('[data-action=material][data-id="28"]').click()
    await action('paint')
    assert.ok(await pick('[data-action=undo]').isEnabled())
  })
  await run('Audio starts on a gesture, decodes every bank, pauses, resumes offline and remembers the mix',async({page,ready,action,field,pick,close})=>{
    await monitorAudio(page)
    await page.goto(url+'#play')
    await ready()
    assert.equal(await page.evaluate(()=>meter.outputs),0)
    assert.deepEqual(await page.evaluate(()=>meter.starts),[])
    await action('menu')
    await action('settings')
    await page.waitForFunction(()=>meter.peak>.005)
    await field('ambient').check()
    await page.waitForFunction(n=>Object.keys(meter.decoded).length===n,tracks.length)
    const data=await page.evaluate(()=>meter)
    assert.deepEqual(Object.keys(data.decoded).sort(),[...tracks].sort())
    assert.ok(Math.abs(data.decoded['window-seat']-49.5)<.05)
    assert.equal(data.cuts.length,15)
    assert.ok(data.cuts.every(peak=>peak>.02&&peak<1))
    for(const [at,length] of Object.values(lines))assert.ok(at+length<data.decoded.partner)
    for(const [at,length] of Object.values(tools).flat())assert.ok(at+length<data.decoded.finishing)
    assert.deepEqual(data.starts.map(s=>[s.name,s.loop]),[['window-seat',false],['ambience',true]])
    await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
    await quietOutput(page)
    await page.context().setOffline(true)
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')))
    await page.waitForFunction(()=>meter.peak>.005)
    const resume=await page.evaluate(()=>meter.starts.filter(s=>!s.ended))
    assert.equal(resume.length,2)
    assert.ok(resume.find(s=>s.name==='window-seat').offset>0)
    await field('ambient').uncheck()
    await field('music').fill('0')
    await quietOutput(page)
    await field('music').fill('60')
    await page.waitForFunction(()=>meter.peak>.005)
    await field('voice').fill('0')
    await field('effects').fill('40')
    await action('photos','.top-controls')
    assert.ok(!await page.evaluate(()=>meter.starts.some(s=>s.name==='finishing')),'preview is silent')
    await pick('[data-take]').click()
    await page.waitForFunction(()=>document.querySelector('#modal .notice')?.textContent.includes('library'))
    assert.deepEqual(await page.evaluate(()=>meter.starts.filter(s=>s.name==='finishing').map(s=>[s.offset,s.length])),tools.shutter)
    await close()
    await page.context().setOffline(false)
    if(!await field('sound').count()){await action('menu');await action('settings')}
    await field('sound').uncheck()
    await quietOutput(page)
    await page.reload()
    await ready()
    await action('menu');await action('settings')
    assert.equal(await field('sound').isChecked(),false)
    for(const [key,value] of Object.entries({music:'60',voice:'0',effects:'40'}))assert.equal(await field(key).inputValue(),value)
    assert.equal(await page.evaluate(()=>meter.outputs),0)
    await field('sound').check()
    await page.waitForFunction(()=>meter.peak>.005)
    assert.ok(!await page.evaluate(()=>meter.decoded.partner),'a muted voice needs no download')
    await action('home')
    await quietOutput(page)
  })
  await run('Audio keeps captions and falls back on a phone when the tool recording cannot decode',async({page,ready,action,pick,field})=>{
    await monitorAudio(page)
    await page.route('**/assets/audio/finishing.mp3',route=>route.fulfill({contentType:'audio/mpeg',body:'broken'}))
    await page.goto(url+'#play')
    await ready()
    await action('menu')
    await action('settings')
    await field('voice').fill('0')
    await page.waitForFunction(()=>meter.decoded.paint&&meter.decoded.place)
    await action('close','.panel')
    await action('new')
    await pick('[data-accept]').click()
    const caption=pick('#partner:not([hidden])')
    await caption.waitFor()
    assert.ok(Object.values(lines).map(l=>l[2]).includes(await pick('#partner span').textContent()))
    const rect=await caption.boundingBox(),buttons=await pick('.canvas-tools').boundingBox()
    assert.ok(rect.x>=0&&rect.x+rect.width<buttons.x)
    await action('close','.panel')
    await action('surface')
    await pick('[data-action=material][data-id="28"]').click()
    await action('paint')
    const heard=await page.evaluate(()=>meter)
    assert.ok(!heard.decoded.finishing)
    assert.ok(!heard.starts.some(s=>s.name==='partner'))
    assert.equal(heard.starts.filter(s=>s.name==='paint').length,1)
    assert.ok(heard.peak>0&&heard.peak<1)
    await action('present','.workflow')
    await pick('[data-present]').click()
    await page.waitForFunction(()=>document.querySelector('.partner-note')?.textContent)
    assert.match(await pick('.partner-note').textContent(),/Studio partner/)
    const box=await pick('.partner-note').boundingBox()
    assert.ok(box.y>=0&&box.y+box.height<=844)
    assert.equal(await page.evaluate(()=>meter.starts.filter(s=>s.name==='reveal').length),1)
    assert.ok(!await page.evaluate(()=>meter.starts.some(s=>s.name==='partner')))
  },{viewport:{width:390,height:844},isMobile:true,hasTouch:true})
}
