import {blueprints} from './blueprints.mjs'
import {commissions} from './commissions.mjs'

export const modes = [
 ['Career','Start your own firm. Take on commissions, hire a team and earn a place on the design circuit.','briefcase-business'],
 ['Creative','Every piece, every finish and an open budget. Start furnished or bring your own vision.','armchair'],
 ['House Flipper','Buy a fixer-upper, make a plan and sell when the valuation works in your favor.','house-plus'],
 ['Luxury Designer','Take the keys to a penthouse, a lake villa or a historic estate. Go all out on the details.','gem'],
 ['Design Challenges','Solve a tight brief with a limited spend, a style to follow and a deadline.','trophy'],
 ['Dream Home Builder','Start with an empty footprint. Add rooms, open up walls and draw a new home.','pencil-ruler'],
 ['Room Makeover','One room, a short list and a quick reveal.','paint-roller'],
 ['Commercial Design','Design a restaurant, a hotel, an office or a shop around its daily life.','store'],
 ['Daily Design Challenge','The same new room for everyone at midnight UTC. Compare your score with the community.','calendar-days'],
 ['Relaxation','A quiet space to experiment without a budget, a deadline or a score.','leaf'],
 ['Showcase','Walk through finished designs and compose photographs for your portfolio.','aperture']
].map(([name,description,icon],id)=>({id,name,description,icon}))

// Name, area, category, style, starting room, nominal dimensions, rooms, investment, view
export const properties = [
 ['Willow Cottage','Hudson, NY','Starter home',0,0,6.2,5.1,2,89500,'meadow'],
 ['Atelier 6','Copenhagen, Denmark','Studio apartment',2,0,5.6,5.2,1,129000,'canal'],
 ['Maple Court','Portland, OR','Family home',6,0,6.6,5.4,5,349000,'forest'],
 ['The Meridian','New York, NY','Luxury penthouse',9,5,8.2,6.4,5,3450000,'city'],
 ['Maison Rivoli','Paris, France','Historic mansion',5,1,7.6,5.6,6,4150000,'parisian'],
 ['Villa Aurelia','Lake Como, Italy','Lake house',4,0,8.4,6.6,4,2250000,'lake'],
 ['Cedar Ridge','Whistler, Canada','Mountain cabin',3,2,6.4,5.6,3,510000,'alpine'],
 ['Casa Sol','Mallorca, Spain','Beachfront villa',12,0,7.8,6.2,4,1940000,'coast'],
 ['The Hideaway','Kyoto, Japan','Tiny home',3,2,4.5,4.8,1,103000,'forest'],
 ['Café Alba','Lisbon, Portugal','Café',10,5,6.4,5.4,2,185000,'coast'],
 ['Hotel Orla','Nice, France','Boutique hotel',7,8,7.2,6.2,5,2860000,'coast'],
 ['Grid House','Berlin, Germany','Corporate office',8,4,7.5,5.9,4,790000,'city'],
 ['Rue No. 9','Brussels, Belgium','Retail store',15,7,6.2,6.6,2,349000,'canal'],
 ['Drift House','Big Sur, CA','Vacation rental',11,0,6.3,5.7,3,476000,'coast'],
 ['Old Station','Beacon, NY','Abandoned property',8,0,6.2,5.6,3,58000,'meadow'],
 ['Linden Hall','Bath, England','Country house',13,0,7,5.7,4,825000,'meadow'],
 ['Juniper Room','Brooklyn, NY','Restaurant',1,5,8,6,3,540000,'city'],
 ['The Collector','Mexico City, Mexico','Gallery loft',14,9,7,6,2,590000,'city'],
 ['Moss House','Kyoto, Japan','Garden retreat',3,2,7.2,5.6,3,976000,'forest']
].map(([name,place,type,style,room,w,d,count,value,view],id)=>({id,name,place,type,style,room,w,d,count,value,view,blueprint:blueprints[name],commercial:!!blueprints[name]?.commercial}))

export const clients = [
 ['Amara & Eli','A growing family','We read together on the sofa every night. Give us room to curl up and a place for the toys before friends drop by.','Family nights'],
 ['Jon & Matteo','First-time homeowners','We cook for friends more than we cook for ourselves. Can you make a place to linger over Sunday lunch?','Sunday lunch'],
 ['Ren Ishikawa','Ceramic artist','I wake early to work with clay. In the evening I want a restful bedroom, a little reading light and soft textures.','A softer landing'],
 ['Salma Noor','Restaurateur','I want diners to feel welcome from the street. Make the tables intimate and leave a clear route for service.','Dinner service'],
 ['Frankie Chen','Film editor','I work from home, often after dark. Make a desk feel intentional and give my collection of art books a proper home.','After hours'],
 ['Lena Martín','Holiday host','It should feel like a getaway the moment the guests open the door. A touch of green, real comfort and somewhere to put a drink.','The weekend escape'],
 ['Ada Cole','Art collector','I collect large prints. I want to see them in good light and sit comfortably to look at them.','A private gallery'],
 ['Ivy Bell','Florist','I love a bold accent and as many leaves as you can fit. I can spend a little if you make it count.','Wild at heart'],
 ['Pilar Costa','Hotelier','A guest should see where to check in and where to rest. Keep the entrance bright and inviting.','A warm welcome'],
 ['Dev Mehra','Shop owner','Let the objects I sell be the stars. We need display space, directional lighting and a welcoming counter.','Opening day'],
 ['Celia Grant','Pastry chef','I need useful prep space, a proper appliance and enough light to follow my grandmother’s recipes.','The working kitchen'],
 ['Etta Jameson','Landscape designer','My mornings start with a bath and a good view. I want a mirror, soft lighting and a feeling of calm.','Morning ritual'],
 ['Noura Haddad','Architect','My scale models take up most of the desk. Give my sample boxes a home close enough to reach between sketches.','Material library'],
 ['Leo & Marisol','Dinner hosts','People drift into our living room after dinner. I’d love somewhere everyone can sit and talk over drinks.','Stay for one more'],
 ['Vera Brook','Retired conservator','I swim every morning. I want dry towels within reach of the bath and somewhere to set my glasses.','After the pool'],
 ['Saskia de Vries','Ceramics dealer','I sell pieces by independent potters. A little bit of air around a beautifully lit object is worth more than a packed shelf.','The new showroom'],
 ['Owen Price','Chef and founder','It’s a neighborhood place. I want people to come in for a coffee and end up staying for a late lunch.','The long lunch'],
 ['Anika Desai','Hotel developer','This is my own suite, the one place I can switch off. Keep the bed restful and the light warm.','Off the clock'],
 ['Kofi Mensah','Novelist','I do my best thinking away from my desk. Give me a seat where I can read with the light low.','Just one chapter'],
 ['June Park','Recipe developer','I shoot recipes as I cook. I need my equipment under a good light and a clean run of worktop for plating.','Kitchen on camera'],
 ['Rae Ellis','Exhibition curator','I’d like two very different works to start a conversation. Give viewers enough room to sit back and take them in.','In dialogue'],
 ['Hugo Silva','Innkeeper','Some guests arrive before their room is ready. I’d like a seat and a side table waiting for them in the lobby.','Early check-in'],
 ['Tasha Green','Illustrator','I work on children’s books. I want to see the color on the page when I work late, and have my prints close by.','The drawing table'],
 ['Carmen Soto','Retired teacher','I take my morning coffee outside. A comfortable place to sit, a table and some real greenery would make me very happy.','Outside together']
].map(([name,role,brief,title],id)=>({id,name,role,brief,title,...commissions[id]}))

export const projects = [
 {property:5, art:'hero', style:4, title:'Villa Aurelia',location:'Lake Como, Italy', room:'Lakeside salon', spots:[[82,69,32],[68,24,18],[54,77,2]]},
 {property:4, art:'paris',style:5,title:'Maison Rivoli',location:'Paris, France',room:'The marble kitchen',spots:[[74,72,22],[67,19,7],[48,80,35]]},
 {property:18,art:'kyoto',style:3,title:'Moss House',location:'Kyoto, Japan',room:'Garden suite',spots:[[66,71,12],[65,22,7],[50,84,4]]},
 {property:3,art:'newyork',style:9,title:'The Meridian',location:'New York, NY',room:'City dining room',spots:[[73,62,10],[69,19,18],[85,77,11]]}
]
