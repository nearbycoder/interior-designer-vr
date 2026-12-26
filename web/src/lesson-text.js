// What the cards say. `c` is for controllers and `h` for bare hands. A step may change its text
// while it runs, once a tool is in hand.
const say=(title,c,h=c,art='trigger')=>({title,c,h,art})
export const steps=[
  [say('This room is yours','It has seen better days. Reach out, touch the key and pull the trigger.','It has seen better days. Reach out and pinch the key.')],
  [say('Make it fit you','Use the arrows to set your eye height and how far your arms reach. Then ring the bell.','Tap the arrows to set your eye height and how far your arms reach. Then tap the bell.')],
  [say('Move the armchair','Point at the armchair and hold the trigger.','Point at the armchair, then pinch and hold.'),
    say('Move the armchair','Carry it to the glowing ring on the floor and let go.')],
  [say('Now turn it','Hold the chair again and turn your wrist, like a doorknob. Then let go.','Pinch and hold the chair again. Turn your wrist, like a doorknob. Then let go.','twist'),
    say('Now turn it','Turn your wrist, like a doorknob, then let go.','Turn your wrist, like a doorknob, then let go.','twist')],
  [say('Walk over there','Push the left stick and walk into the ring. The right stick turns you.','Point into the ring on the floor and pinch. Or swing your arms to walk.','stick')],
  [say('Your tools','They wait at your lap. Look down and take the hammer.','They wait at your lap. Look down and pinch the hammer.'),
    say('That chest has to go','Swing at it. If you can’t reach it, point and pull the trigger.','Swing at it. If you can’t reach it, point and pinch.','swing')],
  [say('Pick up the roller','The hammer goes back on its own. Take the paint roller.'),
    say('Choose a color','Touch a color with the roller or point at it and tap the trigger.','Touch a color with the roller or point at it and pinch.','dip')],
  [say('Paint a wall','Hold the trigger and sweep the roller across the wall. Cover about half and the rest follows.','Hold a pinch and sweep the roller across the wall. Cover about half and the rest follows.','sweep')],
  [say('Open the catalogue','It is the red book on your tray.'),
    say('Take something you like','Point at a piece on the shelf and hold the trigger. The arrows show more.','Pinch a piece on the shelf and hold. The arrows show more.'),
    say('Find it a place','Point at the floor and let go. Turn your wrist to rotate it.','Point at the floor and let go. Turn your wrist to rotate it.','twist')],
  [say('Make it evening','Take hold of the sun over your tray. Slide it along the arc to the right.','Pinch the sun over your tray. Slide it along the arc to the right.','arc')],
  [say('Light the lamp','Point at the floor lamp and tap the trigger once.','Point at the floor lamp and pinch once.')],
  [say('See it all at once','Take the little house on your tray.')],
  [say('Your room, in miniature','You can move furniture here too. Take the little house again to step back inside.')],
  [say('Before and after','Ring the bell to see how the day began.','Tap the bell to see how the day began.'),
    say('This morning','Remember? Now look at what you made of it.')]
]
export const hints={
  1:'A longer reach helps from a chair.',2:'Can’t see it? Follow the arrow.',4:'You can also point at the floor and select it.',5:'Your tray follows you. Look down to find it.',6:'Look above your free hand or tray for the palette.',
  7:'Any wall will do.',8:'Let go away from the room to put a piece back.',9:'The arc runs from morning to midnight.'
}
export function lessonText(step,phase,hands){
  const entry=steps[step]?.[Math.min(phase,(steps[step]?.length||1)-1)]
  return entry&&{title:entry.title,body:hands?entry.h:entry.c,art:entry.art}
}
