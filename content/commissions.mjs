// The index matches the client portrait and biography in world.mjs. Requests refer to
// category IDs. Pairs express spatial intentions, so players can solve them many ways.
function commission(rooms, requests, anchor, nearby, radius, detail, thanks, options={}) {
  return {rooms,requests:requests.map(v=>Array.isArray(v)?v:[v,1]),anchor,nearby,radius,detail,thanks,
    count:1,temperature:7000,venue:'any',...options}
}
export const commissions=[
  commission([0],[1,6,9,3],1,6,2.4,'Keep storage within 2.4 m of a seat.','We can put the toys away and still have space for a bedtime story.'),
  commission([5],[2,[16,2],3,4],2,16,1.6,'Pull two dining chairs within 1.6 m of a table.','The two of us will still be here talking at midnight.',{count:2,venue:'residential'}),
  commission([2],[7,3,9,4],7,3,1.7,'Bring a light within 1.7 m of a bedroom piece.','I can already picture my first quiet morning here.'),
  commission([5],[2,[16,2],3,4],2,16,1.65,'Group two dining chairs within 1.65 m of a table.','I know which table my regulars will book first.',{count:2,venue:'commercial'}),
  commission([4],[8,6,3,5],8,3,1.5,'Put a working light within 1.5 m of office furniture.','For once I’m looking forward to a late edit.'),
  commission([0],[4,1,2,9],1,2,1.55,'Keep a table within 1.55 m of a seat.','This will make a wonderful spot for a welcome drink.'),
  commission([0,9],[[5,2],3,1,4],5,3,1.65,'Light a piece of wall art from within 1.65 m.','The light brings out details I never noticed in these works.'),
  commission([0,10],[[4,2],1,9,5],1,4,1.65,'Set a plant within 1.65 m of a seat.','This is exactly the little indoor garden I had in mind.',{cap:4400}),
  commission([8],[8,1,3,4],8,3,1.7,'Light the office furniture within 1.7 m.','Travelers will know just where to go, even after dark.'),
  commission([7],[6,8,3,13],6,13,0.9,'Keep an object within 90 cm of the storage display.','I can change the display each week without losing the character of the shop.'),
  commission([1],[10,11,3,13],10,11,1.35,'Place an appliance within 1.35 m of a kitchen unit.','There’s a spot for every step of my grandmother’s recipe.'),
  commission([3],[12,5,3,9],12,5,1.7,'Place a mirror or artwork within 1.7 m of a bathroom fixture.','You made my early morning routine feel like a small holiday.'),
  commission([4],[8,6,5,3],8,6,1.9,'Set storage within 1.9 m of office furniture.','The whole material library is right here at my elbow.'),
  commission([0],[[1,2],2,3,13],2,1,1.9,'Put two seats within 1.9 m of the same table.','There’s a seat at the table for everyone we love.',{count:2}),
  commission([3],[12,9,2,4],12,9,1.4,'Keep textiles within 1.4 m of a bathroom fixture.','I could get used to this after a cold swim.'),
  commission([7],[6,3,13,8],6,3,1.6,'Put a light within 1.6 m of storage.','You gave every pot just the right amount of attention.'),
  commission([5],[2,[16,2],3,13],2,3,1.3,'Illuminate a table from within 1.3 m.','We’ll be full for Sunday lunch.',{venue:'commercial'}),
  commission([2],[7,[3,2],9,6],7,3,1.9,'Use a light at 3000 K or warmer within 1.9 m of a bedroom piece.','The evening light makes all the difference after a long day.',{temperature:3000}),
  commission([0,4],[1,3,6,9],1,3,1.35,'Add a lamp within 1.35 m of a seat.','I’ll settle in here for a chapter or two.'),
  commission([1],[10,3,11,4],10,3,1.35,'Light a kitchen unit from within 1.35 m.','The light is just right for filming the next recipe.'),
  commission([9],[[5,2],1,3,13],1,5,2.8,'Leave a seat within 2.8 m of two artworks.','You put the visitor right in the middle of the conversation.',{count:2}),
  commission([8],[1,2,8,3],1,2,1.5,'Keep a table within 1.5 m of a seat.','Even an early arrival feels like an invitation.'),
  commission([4,2],[8,3,5,6],8,3,1.4,'Use a 3500 K or cooler light within 1.4 m of an office piece.','I can see every color on the page, all the way to the last brushstroke.',{minimum:3500}),
  commission([6,10],[15,2,4,3],15,2,1.8,'Put a table within 1.8 m of an outdoor piece.','Here’s where I’ll read the morning paper.')
]

// A challenge adds a measured constraint worth fifteen percent of the score.
export const challenges=[
  ['Second life','Refinish two pieces that came with the space.','reuse',2],
  ['Accent study','Give two walls different colors or finishes.','contrast',1],
  ['Warm welcome','Place two switched-on lights set to 3000 K or warmer.','warm',2],
  ['Collected over time','Combine new or restored pieces from three collections.','styles',3],
  ['Material library','Use three different finishes on new work or surfaces.','materials',3],
  ['Breathing room','Complete the requests with at least 15% of the budget left.','reserve',15],
  ['In bloom','Use three pieces of greenery.','green',3],
  ['Turnkey','Make at least four changes and finish within 12 work hours.','speed',12]
].map(([title,detail,metric,target],id)=>({id,title,detail,metric,target}))
