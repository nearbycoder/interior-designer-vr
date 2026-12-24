// A property can omit this entry to use the procedural generator for every seed.
// Links use [parent room, wall, room type, extra depth in metres, opening].
// Walls run clockwise from north. An opening is a doorway (1), an open span (3) or an arch (4).
// Finishes use [face, material, tint, trim]. A star repeats across all four walls.
export const blueprints = {
  'Willow Cottage': {
    rooms:[[0,3,1,4.6,4]], east:5,
    finishes:[[0,31,0xede4ce,1],[4,12,0xb7865e],[5,37,0xeee5d5]]
  },
  'Atelier 6': {
    rooms:[], height:3.18,
    finishes:[[0,0,0xbfc7bd,0],[1,0,0xeeeae2,2],[4,12,0xcdaf8b]]
  },
  'Maple Court': {
    rooms:[[0,2,5,4.2,3],[1,3,1,5.2,4],[0,3,2,5.2,1],[3,3,3,3.8,1]],
    finishes:[[0,0,0x3c5360,2],[4,13,0x966547]]
  },
  'The Meridian': {
    rooms:[[0,3,0,7.1,4],[1,0,4,4.9],[0,2,2,6.2,1],[3,3,3,7.1,1]],height:3.8,
    finishes:[[0,35,0x223b3b,2],[5,28,0xd7bd94],[4,14,0x453123]]
  },
  'Maison Rivoli': {
    rooms:[[0,3,5,6.8,4],[1,3,0,8.2,4],[1,2,10,4.4,4],[3,2,2,6.6],[4,3,3,5.1]],
    height:3.74,east:5,
    finishes:[[0,0,0xe9dfcf,1],[1,0,0xe9dfcf,2],[4,13,0x895435]]
  },
  'Villa Aurelia': {
    rooms:[[0,3,1,5.6],[0,2,2,5.6],[2,3,3,5.6]],
    north:2,finishes:[[3,18,0x825439],[5,4,0x8a5c3f]]
  },
  'Cedar Ridge': {
    rooms:[[0,2,0,6.8],[1,3,1,4.9,3]],height:3.32,
    finishes:[['*',31,0x966541,3],[0,33,0x8a7762,3],[4,12,0x784a31],[5,37,0xaa7855]]
  },
  'Casa Sol': {
    rooms:[[0,3,5,5.9,4],[1,2,2,5.3,4],[0,2,6,5.3,3]],
    north:2,finishes:[['*',0,0xf5e9d7,0],[4,7,0xd2bca2],[5,37,0xf1e5d1]]
  },
  'The Hideaway': {
    rooms:[],east:5,height:2.68,
    finishes:[[0,34,0xc4b197,3],[1,0,0xe2d5c1,3],[4,34,0xbda781],[5,4,0xc39f74]]
  },
  'Café Alba': {
    commercial:true,rooms:[[0,3,1,4.2,4]],
    finishes:[[0,0,0xbf7e60,1],[3,0,0xe7c7a4],[4,36,0x2d5156],[5,0,0xf2e3c7]]
  },
  'Hotel Orla': {
    commercial:true,rooms:[[0,3,10,4.1,4],[1,0,2,5.6],[1,2,2,6.2],[0,2,5,6.2,4]],height:4.08,
    finishes:[[0,18,0x4c7775,2],[4,6,0xe5d9c2],[5,34,0xe0ccb3]]
  },
  'Grid House': {
    commercial:true,rooms:[[0,3,4,5.6,3],[1,3,8,6.1,4],[2,0,5,5.5]],height:3.55,
    finishes:[[0,32,0x914e37,1],[1,0,0x4b4d49,3],[4,19,0xa29c8e],[5,19,0xbfb6a9]]
  },
  'Rue No. 9': {
    commercial:true,rooms:[[0,2,9,5.7,4]],height:3.53,
    finishes:[[0,7,0xcdae94,0],[4,26,0xe1d4bf],[5,0,0xf0e4d5]]
  },
  'Drift House': {
    rooms:[[0,2,2,5.2,1],[0,3,6,4.9,3]],
    north:2,finishes:[[3,31,0xe8dcc8],[4,12,0xbda078],[5,37,0xe9d5b5]]
  },
  'Old Station': {
    rooms:[[0,3,1,6.3,4],[1,0,2,4.5]],height:3.84,
    finishes:[[0,32,0x89462b,1],[4,19,0x978772],[5,37,0x996744]]
  },
  'Linden Hall': {
    rooms:[[0,3,10,3.3,4],[1,3,5,5.7,4],[1,2,2,5.3,1]],east:5,height:3.24,
    finishes:[[0,16,0x8d9c7f,2],[1,0,0xf3e9d9,2],[4,12,0x77533b],[3,38,0x994a39]]
  },
  'Juniper Room': {
    commercial:true,rooms:[[0,2,8,4.6,4],[0,3,1,5.8]],height:3.54,
    finishes:[[0,18,0x62362c,0],[4,26,0xa99380],[3,28,0x3e5b46],[5,28,0xcda779]]
  },
  'The Collector': {
    rooms:[[0,3,0,6.2,3]],height:4.1,
    finishes:[[0,28,0x903443,1],[4,14,0x236164],[5,28,0xdcb083]]
  },
  'Moss House': {
    rooms:[[0,3,3,5.2],[0,2,0,5.8]],height:3.07,
    finishes:[[0,18,0x946d49,1],[4,13,0x986946],[5,0,0xe6ddc8]]
  }
}
