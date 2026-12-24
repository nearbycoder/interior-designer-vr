// These example rooms ship with the game. Accepted community contributions can also
// point at a checked-in JSON file and its corresponding render in web/assets.
export const features = [
  {title:'A house above the cove',author:'Blood XR Studio',property:7,style:12,tag:'Daylight'},
  {title:'A hideaway for two',author:'Blood XR Studio',property:6,style:3,tag:'Small spaces'},
  {title:'The neighborhood table',author:'Blood XR Studio',property:16,style:1,tag:'Hospitality'}
]
export const competitions = [
  ['Room for reading',0,2,0,'Give a small living room a generous reading corner. Pair a comfortable seat with a light.'],
  ['An evening in Kyoto',18,3,2,'Design a quiet bedroom in the woods using two contrasting natural materials.'],
  ['Dinner at eight',16,9,5,'Set the scene for an intimate dinner with a pendant, a table and light at two heights.'],
  ['Breakfast on the coast',7,12,1,'Make the most of morning light in a kitchen with a sea view.'],
  ['The creative office',11,8,4,'Turn a working desk into a place for inspiration and concentration.'],
  ['A gallery at home',17,14,9,'Display art with a clear sightline, generous seating and a bold accent.']
]
export function competition(now=new Date()){
  const month=now.getUTCFullYear()*12+now.getUTCMonth()
  const [title,property,style,use,description]=competitions[month%competitions.length]
  const stamp=now.toISOString().slice(0,7)
  return {title,stamp,description,settings:{property,style,use,seed:month,mode:4,variant:0,name:title}}
}
