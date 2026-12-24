// Original designs for the furniture workshop. Use centimetres here for readability.
// The file format, the simulator and the XR renderer all use metres.
export const shapes=['Block','Rounded block','Cylinder','Sphere','Ring','Cushion','Vase','Dish','Shade','Planter','Shell','Basin']
export const channels=['Main','Accent','Hardware','Fixed colour','Lamp']
export const blankPart=()=>({shape:1,x:0,y:0,z:0,w:0.2,h:0.2,d:0.2,radius:0.015,yaw:0,pitch:0,roll:0,channel:0,color:0xe4dbca,finish:99})
const metres=cm=>Math.round(cm*1000)/100000||0
const pt=(shape,x,y,z,w,h,d,channel=0,finish=99,radius=0,extra={})=>({
  shape,x:metres(x),y:metres(y),z:metres(z),w:metres(w),h:metres(h),d:metres(d),channel,finish,radius:metres(radius),...extra
})
const both=fn=>[-1,1].flatMap(fn)
const many=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).flat()
const pine=0x99806a,bronze=0xb88c50

export const templates=[
  {
    name:'Pia lounge chair',family:1,style:11,color:0xe7d9bd,accent:0x73452c,metal:bronze,finish:30,
    parts:[
      pt(5,0,34,3,72,21,71),
      pt(5,0,60,-25,76,51,21,0,99,0,{pitch:-10}),
      pt(1,0,22,1,74,7,66,1,5,3),
      ...both(s=>[
        pt(1,37*s,37,2,9,38,10,1,5,3,{pitch:8}),
        pt(1,37*s,55,0,12,8,65,1,5,3.6),
        ...both(t=>pt(2,31*s,11,25*t,9,23,9,1,5,1,{roll:s*7,pitch:-t*6})),
        pt(2,41.6*s,47,3,3,1,3,2,8,0.2,{roll:90})
      ]),
      pt(5,0,54,-9,52,22,15,3,11,0,{color:0xae6339,pitch:-8,roll:-4}),
    ]
  },
  {
    name:'Fold console',family:75,style:3,color:0x98654c,accent:0xead8be,metal:0x4a3c33,finish:5,
    parts:[
      pt(1,0,78,0,160,8,42,1,7,2.1),
      pt(1,0,72,0,148,4,35,2,23,1),
      ...both(s=>[
        pt(1,s*54,35,0,21,70,34,0,99,3,{roll:7*s}),
        ...many(6,i=>pt(2,s*54+(i-2.5)*3.2,35-(i-2.5)*0.4*s,17,3.25,69,3.25,0,99,0.3,{roll:7*s})),
        pt(1,s*58,2,0,24,4,36,2,23,1),
      ])
    ]
  },
  {
    name:'Sélène lamp',family:36,style:9,color:0xdeccb3,accent:0xe5c9a2,metal:bronze,finish:6,
    parts:[
      pt(2,0,1.5,0,24,3,24,2,8,0.7),
      pt(2,0,14,0,18,24,18,0,99,2),
      ...many(20,i=>pt(2,Math.cos(i*Math.PI/10)*8.5,14,Math.sin(i*Math.PI/10)*8.5,2.6,22,2.6,0,99,1.1)),
      pt(2,0,26,0,14,1.5,14,2,8,0.4),
      pt(2,0,31,0,2,10,2,2,8,0.4),
      pt(3,0,39,0,16,16,16,4),
      pt(8,0,41,0,43,21,43,1,1),
      pt(4,0,30.6,0,43,0.6,43,2,8),
      pt(3,0,52.4,0,2.4,2.4,2.4,2,8)
    ]
  },
  {
    name:'Intervals bookcase',family:9,style:1,color:pine,accent:0x593626,metal:bronze,finish:4,
    parts:[
      ...many(6,i=>pt(1,0,7+i*39,0,156,4,32,0,99,0.7)),
      ...both(s=>[
        ...both(t=>pt(2,s*67,2.5,t*11,5,5,5,2,8,0.6)),
        pt(1,s*76,104,0,4,194,32,0,99,0.6)
      ]),
      ...many(5,i=>[
        pt(1,i%2?38:-36,26.5+i*39,0,3.6,35,31,0,99,0.4),
        pt(1,i%2?-24:15,26.5+i*39,0,3.6,35,31,0,99,0.4),
        pt(0,i%2?57:-56,26.5+i*39,-15,34,35,2,1,27)
      ])
    ]
  },
  {
    name:'Orbit chandelier',family:18,style:4,color:0x49392f,accent:0xf3d5ab,metal:bronze,finish:23,
    parts:[
      pt(2,0,97,0,18,5,18,0,99,0.8),
      pt(2,0,56,0,2,85,2,2,8),
      pt(2,0,22,0,10,26,10,0,99,1),
      ...many(3,i=>[
        pt(1,0,14+i*8,0,114-i*14,2.6,2.6,2,8,1,{yaw:60*i}),
        ...both(s=>pt(3,s*(54-i*7)*Math.cos(i*Math.PI/3),14+i*8,-s*(54-i*7)*Math.sin(i*Math.PI/3),19,19,19,4))
      ])
    ]
  },
  {
    name:'Marais dining table',family:10,style:6,color:0x8d5842,accent:0xd9c2a5,metal:bronze,finish:5,
    parts:[
      pt(2,0,74,0,157,6,157,1,6,2),
      pt(2,0,70,0,145,3,145,0,99,1),
      pt(2,0,3,0,72,6,72,2,8,2),
      ...many(22,i=>pt(2,Math.cos(i*Math.PI/11)*27,37,Math.sin(i*Math.PI/11)*27,8.6,64,8.6,0,99,1.2))
    ]
  },
  {
    name:'Arc daybed',family:64,style:10,color:0xbc6d45,accent:0xe6cbb2,metal:0x714a32,finish:2,
    parts:[
      pt(1,0,21,0,190,12,80,2,5,4),
      pt(1,0,35,0,190,22,80,0,99,10),
      ...both(s=>[
        ...both(t=>pt(2,s*78,8,t*31,9,16,9,2,5,1)),
        pt(2,s*79,57,0,23,76,23,1,1,3,{pitch:90}),
        ...both(t=>pt(2,s*79,57,t*38.5,4,1.4,4,2,5,0.6,{pitch:90}))
      ]),
      pt(5,-56,59,-10,18,34,42,3,30,0,{roll:-15,color:0x738067})
    ]
  },
  {
    name:'Moss wall mirror',family:19,style:7,color:0x768272,accent:0xeddecc,metal:bronze,finish:28,
    parts:[
      pt(2,0,0,0,94,5,94,0,99,2,{pitch:90}),
      pt(2,0,0,2.5,82,2,82,3,24,0.5,{pitch:90,color:0xf8f6e9}),
      pt(4,0,0,3.4,84,1.3,84,2,8,0,{pitch:90}),
      pt(4,0,0,1.8,94,1,94,1,4,0,{pitch:90})
    ]
  },
  {
    name:'Start from a block',title:'Untitled piece',family:16,style:2,color:0xd5b799,accent:0x776553,metal:bronze,finish:4,
    parts:[pt(1,0,21,0,42,42,42,0,99,2)]
  }
]
