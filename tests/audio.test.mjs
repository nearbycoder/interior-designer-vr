import test from 'node:test'
import assert from 'node:assert/strict'
import {clients} from '../content/world.mjs'
import {defaults} from '../web/src/storage.js'
import {Sound} from '../web/src/sound.js'
import {briefLine,matchLine,reviewLine,editSound,lines,tools} from '../web/src/recordings.js'
import {SCENE,Visits} from '../web/src/visit.js'

const job={mode:0,budget:7000,client:0,needs:[{}]}
const partial={personal:75,requirements:75,score:80}
const full={personal:100,requirements:100,score:80}

test('partner advice matches the commission and never speaks for a free build, flip or portfolio entry',()=>{
  const advice={'1,6':'toys','2,16':'dining','7,3':'bedside','8,3':'desk','1,2':'drink'}
  const heard=new Set()
  for(const c of clients){
    const key=briefLine({...job,client:c.id})
    if(key!=='brief')assert.equal(key,advice[[c.anchor,c.nearby]])
    if(key==='dining')assert.equal(c.count,2)
    assert.ok(lines[key][2])
    heard.add(key)
  }
  assert.equal(heard.size,6)
  for(const opts of [{budget:0},{mode:2},{complete:true},{needs:[]}]){
    const plan={...job,...opts}
    assert.equal(briefLine(plan),undefined)
    assert.equal(matchLine(plan,partial,full,'buy'),undefined)
  }
})
test('comments are earned, shopping and personal wishes are distinct, and a reveal respects the final score',()=>{
  assert.equal(matchLine(job,partial,full,'buy'),'detail')
  assert.equal(matchLine(job,partial,{...partial,requirements:100},'buy'),'list')
  assert.equal(matchLine(job,full,full,'paint'),undefined)
  for(const op of ['undo','redo'])assert.equal(matchLine(job,partial,full,op),undefined)
  for(const report of [partial,{...full,personal:50},{...full,requirements:99},{...full,score:79}])assert.equal(reviewLine(report),'review')
  assert.equal(reviewLine(full),'delighted')
  assert.equal(editSound('paint',defaults),'roller')
  assert.equal(editSound('drop',defaults),'snap')
  assert.equal(editSound('drop',{snap:0,align:false}),'place')
  assert.equal(editSound('buy',defaults,true),'select')
  assert.equal(editSound('present',defaults),'reveal')
})
test('spoken lines and tactile takes have non-overlapping cuts and a guard on either side',()=>{
  for(const bank of [Object.values(lines),Object.values(tools).flat()]){
    let end=0
    for(const [at,length] of bank){
      assert.ok(at-end>=.09&&length>0)
      end=at+length
    }
  }
})
// Simulate only the clock and node lifetimes. The browser suite also decodes
// the MP3s, plays them through Chromium and measures the mixed output.
function mixer(t){
  const s=new Sound({...defaults})
  const gain={setTargetAtTime(){},setValueAtTime(){},linearRampToValueAtTime(){},cancelScheduledValues(){}}
  const node=()=>({connect:target=>target,disconnect(){},gain,playbackRate:{},
    start(...args){this.args=args},stop(){this.stopped=true}})
  s.context={state:'running',currentTime:2,createGain:node,createBufferSource:node}
  s.channels={music:node(),voice:node(),effects:node(),ambient:node()}
  s.active=s.unlocked=true
  for(const key of ['window-seat','partner','finishing','select','reveal'])s.buffers.set(key,{duration:49.5})
  s.load=async key=>s.buffers.get(key)
  s.begin('one')
  t.after(()=>s.pause())
  return s
}
test('a run has one musical ending, one match, alternating tools and no stale source ownership',async t=>{
  const s=mixer(t)
  const song=s.playing.get('window-seat').source
  s.context.currentTime+=6
  s.focused=false;s.update()
  assert.equal(s.playing.size,0)
  s.focused=true;s.update()
  const next=s.playing.get('window-seat').source
  assert.equal(next.args[1],6)
  assert.equal(song.stopped,true)
  song.onended()
  assert.equal(s.playing.get('window-seat').source,next)
  next.onended();s.update()
  assert.ok(!s.playing.has('window-seat'),'the last chord ends the cue')
  s.play('roller')
  const pass=s.playing.get('roller').source
  s.context.currentTime+=.2
  s.play('roller')
  assert.equal(s.playing.get('roller').source,pass)
  pass.onended();s.play('roller')
  assert.notEqual(s.playing.get('roller').source.args[1],pass.args[1])
  s.progress(job,partial,full,'buy')
  await Promise.resolve()
  assert.equal(s.line.key,'detail')
  const voice=s.playing.get('partner').source
  s.progress(job,full,partial,'undo')
  assert.ok(voice.stopped&&!s.line)
  s.progress(job,partial,full,'buy')
  assert.ok(!s.line,'no praise loop')
  s.begin('two')
  assert.deepEqual([...s.playing.keys()],['window-seat'])
  assert.equal(s.playing.get('window-seat').source.args[1],0)
  assert.equal(s.matched,false)
})
test('muting, leaving and changing projects cancel late speech, scheduled reveals and ringing effects',async t=>{
  const s=mixer(t)
  const captions=[]
  s.show=text=>captions.push(text)
  for(const interrupt of [
    ()=>{s.prefs.voice=0;s.update();s.prefs.voice=70;s.update()},
    ()=>{s.prefs.sound=false;s.update();s.prefs.sound=true;s.update()},
    ()=>{s.headset(false);s.headset(true)},
    ()=>s.begin('next'),
    ()=>{s.line.when-=1200},
  ]){
    s.say('brief')
    assert.equal(captions.at(-1),lines.brief[2])
    interrupt()
    await Promise.resolve()
    assert.ok(!s.playing.has('partner'))
    s.stopSpeech()
  }
  s.play('reveal')
  const chime=s.playing.get('reveal').source
  s.review(full,2)
  s.update(false);s.update(true)
  await new Promise(done=>setTimeout(done,10))
  assert.ok(chime.stopped&&!s.line&&!s.playing.has('partner'))
})
test('speech stays captioned with no audio device, and respects greetings, focus and the star sequence',()=>{
  const s=new Sound({...defaults})
  s.active=true
  const captions=[]
  s.show=text=>captions.push(text)
  const visits=new Visits({a:{plan:job,sound:s,report:full}})
  try{
    s.headset(true)
    s.dialogue(true);s.headset(false);s.headset(true)
    s.say('brief')
    assert.equal(captions.length,0)
    visits.reach(SCENE.hello,0);visits.reach(SCENE.work,0)
    assert.equal(captions.at(-1),lines.toys[2])
    s.dialogue(true);visits.reach(SCENE.verdict,0)
    visits.pass(3.4)
    assert.equal(captions.at(-1),'')
    visits.pass(.2)
    assert.equal(captions.at(-1),lines.delighted[2])
    s.headset(null)
    assert.equal(captions.at(-1),'')
  }finally{s.stopSpeech()}
})
