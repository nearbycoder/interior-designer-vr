// A property can omit this entry to use the procedural generator for every seed.
// Links use [parent room, wall, room type, extra depth in metres, opening].
// Walls run clockwise from north. An opening is a doorway (1), an open span (3) or an arch (4).
// roomFinishes keys are secondary room indices. Windows use [room, outside face, profile].
// Finishes use [face, material, tint, trim]. A star repeats across all four walls.
export const blueprints = {
  'Willow Cottage': {
    roomFinishes:{1:[[0,31,0xdcd3ba],[4,12,0xbf9069],[5,37,0xebdfc6]]},
    rooms:[[0,3,1,4.6,4]], east:5,
    finishes:[[0,31,0xede4ce,1],[4,12,0xb7865e],[5,37,0xeee5d5]]
  },
  'Atelier 6': {
    rooms:[], height:3.18,
    finishes:[[0,0,0xbfc7bd,0],[1,0,0xeeeae2,2],[4,12,0xcdaf8b]]
  },
  'Maple Court': {
    roomFinishes:{
      1:[[2,16,0x848d76,2],[4,13,0x966547]],
      2:[[0,0,0xded5c3],[4,12,0x986f4f]],
      3:[[2,34,0x658080],[3,0,0xd9d8ce],[4,13,0xae8866]],
      4:[[0,15,0x5e8380],[4,45,0xd9caba]]
    },
    rooms:[[0,2,5,4.2,3],[1,3,1,5.2,4],[0,3,2,5.2,1],[3,3,3,3.8,1]],
    finishes:[[0,0,0x3c5360,2],[4,13,0x966547]]
  },
  'The Meridian': {
    roomFinishes:{
      1:[[2,35,0x63454a,2],[3,0,0xeee1d2,2],[4,13,0x533629]],
      2:[[0,18,0x593828,0],[3,0,0x324744,2],[4,13,0x583c2b],[5,28,0xe9cfad]],
      3:[[2,35,0x214540,2],[3,0,0x2a4440,2],[4,13,0x573424],[5,0,0xead9bd]],
      4:[['*',6,0xd5c5ab,0],[0,15,0x1c413b,2],[4,14,0x333d36],[5,0,0xf5cf97]]
    },
    rooms:[[0,3,0,7.1,4],[1,0,4,4.9],[0,2,2,6.2,1],[3,3,3,7.1,1]],height:3.8,
    finishes:[[0,35,0x223b3b,2],[5,28,0xd7bd94],[4,14,0x453123]]
  },
  'Maison Rivoli': {
    roomFinishes:{
      1:[['*',0,0xeadfcd,2],[4,13,0x895435]],
      2:[['*',0,0xeee4d2,2],[0,0,0xd4beab,2],[4,13,0x895435]],
      3:[[3,17,0xccc3aa,2],[4,14,0x796050]],
      4:[[2,16,0x998e73,2],[4,13,0x895435]],
      5:[[0,6,0xecd8bf,2],[3,0,0xd4c1b5,2],[4,36,0x655c4e]]
    },
    rooms:[[0,3,5,6.8,4],[1,3,0,8.2,4],[1,2,10,4.4,4],[3,2,2,6.6],[4,3,3,5.1]],
    height:3.74,east:5,
    finishes:[[0,0,0xe9dfcf,1],[1,0,0xe9dfcf,2],[4,13,0x895435]]
  },
  'Villa Aurelia': {
    roomFinishes:{
      1:[[0,7,0xd9baa0,0],[1,0,0xdacbb9],[4,7,0xd5c1a4],[5,4,0x955e3d]],
      2:[[2,18,0x825439,0],[1,0,0xe2d4c3,0],[4,12,0x906447],[5,0,0xdaccbd]],
      3:[['*',7,0xe4d4bd,0],[0,6,0xd7bdab,0],[4,7,0xc0aa96],[5,4,0x965d42]]
    },
    rooms:[[0,3,1,5.6],[0,2,2,5.6],[2,3,3,5.6]],
    north:2,finishes:[[3,18,0x825439],[5,4,0x8a5c3f]]
  },
  'Cedar Ridge': {
    roomFinishes:{
      1:[[2,33,0x926b50,3],[0,31,0x996241,3],[4,12,0x885236],[5,37,0xb87f4e]],
      2:[[0,31,0xa27751,3],[1,33,0x9d7b5a],[4,12,0x905c3a],[5,37,0xd8bd96]]
    },
    rooms:[[0,2,0,6.8],[1,3,1,4.9,3]],height:3.32,
    finishes:[['*',31,0x966541,3],[0,33,0x8a7762,3],[4,12,0x784a31],[5,37,0xaa7855]]
  },
  'Casa Sol': {
    roomFinishes:{
      1:[['*',0,0xf3e5d4,0],[0,0,0xd08864,0],[4,7,0xd8bda4],[5,37,0xefe5d3]],
      2:[['*',0,0xf5e5d3,0],[2,0,0xce8260,0],[4,7,0xdeccb2],[5,37,0xead9c0]],
      3:[[3,0,0xefdbbe,0],[4,15,0xbd724b]]
    },
    rooms:[[0,3,5,5.9,4],[1,2,2,5.3,4],[0,2,6,5.3,3]],
    north:2,finishes:[['*',0,0xf5e9d7,0],[4,7,0xd2bca2],[5,37,0xf1e5d1]]
  },
  'The Hideaway': {
    rooms:[],east:5,height:2.68,
    finishes:[[0,34,0xc4b197,3],[1,0,0xe2d5c1,3],[4,34,0xbda781],[5,4,0xc39f74]]
  },
  'Café Alba': {
    roomFinishes:{1:[[0,0,0xf4d9bd],[4,36,0x304846],[5,0,0xd88463]]},
    commercial:true,rooms:[[0,3,1,4.2,4]],
    finishes:[[0,0,0xbf7e60,1],[3,0,0xe7c7a4],[4,36,0x2d5156],[5,0,0xf2e3c7]]
  },
  'Hotel Orla': {
    roomFinishes:{
      1:[[1,18,0x417575,0],[4,6,0xe4d3b8],[5,34,0xcbae8c]],
      2:[[0,34,0x558583,0],[4,12,0xb98e65],[5,0,0xe7dbbe]],
      3:[[2,38,0xac7649,2],[4,12,0xae8364],[5,0,0xe7dbbe]],
      4:[[2,18,0x407575,0],[4,6,0xcbbea2],[5,34,0xebd6c0]]
    },
    commercial:true,rooms:[[0,3,10,4.1,4],[1,0,2,5.6],[1,2,2,6.2],[0,2,5,6.2,4]],height:4.08,
    finishes:[[0,18,0x4c7775,2],[4,6,0xe5d9c2],[5,34,0xe0ccb3]]
  },
  'Grid House': {
    roomFinishes:{
      1:[[0,19,0x78716a,0],[4,19,0xa29c8e],[5,19,0xcac3b7]],
      2:[[2,32,0x8f4d34,0],[4,19,0xadab9c],[5,19,0xcac3b7]],
      3:[[0,0,0x455350,0],[4,13,0x775039],[5,37,0xbb997a]]
    },
    commercial:true,rooms:[[0,3,4,5.6,3],[1,3,8,6.1,4],[2,0,5,5.5]],height:3.55,
    finishes:[[0,32,0x914e37,1],[1,0,0x4b4d49,3],[4,19,0xa29c8e],[5,19,0xbfb6a9]]
  },
  'Rue No. 9': {
    roomFinishes:{1:[[2,0,0xc4b2a0,0],[4,26,0xc3aa89]]},
    commercial:true,rooms:[[0,2,9,5.7,4]],height:3.53,
    finishes:[[0,7,0xcdae94,0],[4,26,0xe1d4bf],[5,0,0xf0e4d5]]
  },
  'Drift House': {
    windows:[[1,3,5]],
    roomFinishes:{
      1:[[2,31,0xcddedd],[4,12,0xbda078],[5,37,0xe9d5b5]],
      2:[[4,12,0xc7996f]]
    },
    rooms:[[0,2,2,5.2,1],[0,3,6,4.9,3]],
    north:2,finishes:[[3,31,0xe8dcc8],[4,12,0xbda078],[5,37,0xe9d5b5]]
  },
  'Old Station': {
    roomFinishes:{
      1:[[2,32,0x934b37,0],[4,19,0xb1a394],[5,37,0xa47e62]],
      2:[[0,32,0x7d4533,0],[3,19,0xae9f89,0],[4,12,0x885a40],[5,37,0xa47e62]]
    },
    rooms:[[0,3,1,6.3,4],[1,0,2,4.5]],height:3.84,
    finishes:[[0,32,0x89462b,1],[4,19,0x978772],[5,37,0x996744]]
  },
  'Linden Hall': {
    roomFinishes:{
      1:[['*',16,0xb4ad8a,2],[4,14,0x5f4332]],
      2:[[0,38,0x90554b,2],[4,12,0x895536]],
      3:[[2,16,0x9aab84,2],[4,12,0x7b503a]]
    },
    rooms:[[0,3,10,3.3,4],[1,3,5,5.7,4],[1,2,2,5.3,1]],east:5,height:3.24,
    finishes:[[0,16,0x8d9c7f,2],[1,0,0xf3e9d9,2],[4,12,0x77533b],[3,38,0x994a39]]
  },
  'Juniper Room': {
    roomFinishes:{
      1:[[2,18,0x6f412d,0],[4,26,0xad9f90],[5,28,0xcdaa83]],
      2:[[0,15,0xc9b593],[4,26,0xa89170],[5,0,0xeee1c8]]
    },
    commercial:true,rooms:[[0,2,8,4.6,4],[0,3,1,5.8]],height:3.54,
    finishes:[[0,18,0x62362c,0],[4,26,0xa99380],[3,28,0x3e5b46],[5,28,0xcda779]]
  },
  'The Collector': {
    roomFinishes:{1:[[0,0,0x874047,0],[4,13,0x744337],[5,28,0xe6ca99]]},
    rooms:[[0,3,0,6.2,3]],height:4.1,
    finishes:[[0,28,0x903443,1],[4,14,0x236164],[5,28,0xdcb083]]
  },
  'Moss House': {
    roomFinishes:{
      1:[['*',7,0xd1bfa0,0],[0,33,0x928169,0],[4,7,0xd2b994],[5,4,0x926242]],
      2:[[2,34,0xab8863,0],[4,13,0x986946],[5,0,0xefddc1]]
    },
    rooms:[[0,3,3,5.2],[0,2,0,5.8]],height:3.07,
    finishes:[[0,18,0x946d49,1],[4,13,0x986946],[5,0,0xe6ddc8]]
  }
}
