// Replays one Willow Cottage commission in the built player with IWER.
//   npm run build && node tools/willow.mjs
import {writeFileSync} from 'node:fs'
import {headset} from './headset.mjs'

/** Use the same catalogue, prices, placement checks and finishes as the tablet. */
function furnish(){
  const {g}=document.querySelector('#game').session.a
  function edit(op,...args){
    const code=g.command(op,...args)
    if(code)throw Error(op+' '+args.join(', ')+' returned '+code)
  }
  function put(kind,x,z,color,accent,finish,angle=0,dimensions=[],bottom=-1){
    const sku=kind*64
    edit('info',sku)
    const [w,h,d,,c,a,metal,f]=g.args
    const [width=w,height=h,depth=d]=dimensions
    edit('buy',sku,x,z,1,color??c,accent??a,metal,finish??f,width,height,depth,angle)
    if(bottom>=0||angle===-90)edit('move',x,z,angle,0,0,0,0,0,bottom)
  }
  // The chest of drawers is the one piece Lena wants to keep.
  for(const v of g.read().pieces.filter(v=>v.room===0&&v.id!==6)){
    edit('select',v.id)
    edit('remove')
  }
  edit('paint',1,0xf4e7d3,0,2)
  edit('paint',3,0xf4e7d3,0,1)
  edit('paint',4,0xc29569,13,0)
  // Seating, rug and a table within reach of the sofa.
  put(4,-.1,-.54,0x984738,0xe4ca97,25,0,[3.86,.02,2.67])
  put(0,-.17,-1.94,0xf0e2c7,0xc2623d,1,0,[2.74,.91,1.04])
  put(1,-2.1,-.12,0xa64627,0xf2d98a,2,125)
  put(2,-.1,-.53,0x815032,0xb27d56,5,0,[1.42,.4,.77])
  put(43,-.38,-.44,0x306265,0xffe4b3,1,-17)
  put(40,.23,-.65,0xf4d5a5,0xe9803e,9,0,[.34,.45,.34])
  // Olive and citrus trees, the landscape, lights and curtains.
  put(5,-2.57,-1.92,0xe6ceaf,0x4f6636,7)
  put(3,-1.95,-1.52,0xaf8449,0xffedc1,8)
  put(6,-.16,-2.76,0xfff7e8,0xc39163,40,0,[1.88,1.14,.07],1.27)
  put(93,-.16,-2.68,0xb58447,0xcead72,8,0,[],2.48)
  put(119,-.16,-.58,0xffefcd,0x7c502f,1,0,[.86,.76,.86])
  put(16,1.66,-1.93,0x976343)
  put(36,1.66,-1.93,0x84594b,0xffe6bc,9)
  put(39,2.84,-2.1,0xd9964d,0x7d9946,9)
  put(17,3.21,0,0xffebcd,0x704121,1,-90,[4.25,2.79,.16])
  put(109,2.5,.67,0xede4d8,0x698043,9)
  edit('select',0)
}

await headset(async(_film,page)=>{
  // Render the left eye at twice the output resolution. Frame it like the
  // other headset pictures and encode directly to WebP.
  const shoot=async(name,zoom=1.4,yaw=.065,pitch=-.09,frames=16)=>{
    const image=await page.evaluate(async({zoom,yaw,pitch,frames})=>{
      const {a}=document.querySelector('#game').session
      player.look(yaw,pitch)
      await player.until(frames)
      const w=1600,h=900,view=film.copyView(a.scene.renderer,a.g.x,a.scene.canvas,{size:Math.round(w*2*zoom),shape:w/h})
      const cut=new OffscreenCanvas(w,h),c=cut.getContext('2d')
      c.imageSmoothingQuality='high'
      c.drawImage(view,view.width/2-w,view.height/2-h,w*2,h*2,0,0,w,h)
      return (await picture.encode(cut,'image/webp',.89)).split(',')[1]
    },{zoom,yaw,pitch,frames})
    return [name,Buffer.from(image,'base64')]
  }
  await page.evaluate(async()=>{
    const m=document.querySelector('#game').session
    film.tracks.clear() // no camera sway between the matching views
    await m.a.start({mode:0,property:0,style:0,variant:0,seed:7,name:'The weekend escape'})
    m.call(2,0)
    await player.until(45)
    m.call(27,2)
    m.setting('eye',1.42)
    m.call(15,1)
    m.a.adjustTime(9.4)
    await player.until(65)
  })
  const shots=[await shoot('before')]
  await page.evaluate(furnish)
  await page.evaluate(()=>{
    const m=document.querySelector('#game').session
    m.a.sync('buy')
    m.call(15,0)
    Object.assign(m.a.brush,{color:0x326263,finish:0,trim:2})
    m.use(1)
    m.call(25,0)
  })
  await page.waitForFunction(()=>!document.querySelector('#game').session.tip)
  await page.evaluate(async()=>{
    const {g}=document.querySelector('#game').session.a
    player.look(.045,-.09)
    headset.controllers.left.position.set(-.235,1.35,-.43)
    headset.controllers.right.position.set(.195,1.455,-.39)
    await player.until(24)
    await player.aim([1.14,1.58,-2.8])
    g.command('xr',22)
    if(g.args[5]!==16000000)throw Error('The roller missed the wall')
    await player.press(1)
    for(const [x,y] of [[1.16,2.51],[1.72,2.51],[1.75,1.23],[2.33,1.23],[2.39,2.15]])await player.sweep([x,y,-2.8])
    g.command('xr',22)
    if(g.args[2]<.1||g.args[6]!==1)throw Error('No wet paint')
  })
  shots.push(await shoot('paint',1.61,.045,-.09,6))
  await page.evaluate(async()=>{
    const m=document.querySelector('#game').session
    m.setting('quickPaint',true)
    await player.until(3)
    await player.press(0)
    await player.until(138)
    player.rest('right');player.rest('left')
    m.use(0)
    m.call(15,1)
    await player.until(30)
    if(m.a.plan.rooms[0].sides[0].color!==0x326263||m.visits.dear?.state!==1||m.a.report.requirements!==100)throw Error('Check the finished room')
  })
  shots.push(await shoot('after'))
  await page.evaluate(async()=>{
    const m=document.querySelector('#game').session
    m.call(15,0)
    m.call(25,1)
    player.look(0,-.025)
    m.a.adjustTime(16.2)
    await player.until(25)
    for(let i=0;i<2;i++)await player.take(player.ITEM.bell,'left')
    player.rest('left')
  })
  await page.waitForFunction(()=>document.querySelector('#game').session.visits.scene===5,null,{timeout:300000})
  shots.push(await shoot('reveal',1.62,.14,-.055,82))
  console.log(await page.evaluate(()=>{
    const m=document.querySelector('#game').session
    if(!m.a.record.settlement||m.visits.scene!==5||m.visits.line!==0)throw Error('Check the reaction')
    return {score:m.a.report.score,cost:m.a.report.cost,tip:m.a.record.settlement.tip}
  }))
  for(const [name,image] of shots){
    const file='web/assets/headset/willow-'+name+'.webp'
    writeFileSync(file,image)
    console.log(file,image.length)
  }
})
