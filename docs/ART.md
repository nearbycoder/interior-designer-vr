# The artwork, models and sound of Interior Designer VR

The art direction uses ivory, charcoal, burgundy and brushed brass for the studio. A property has its own finishes, light and surroundings. The illustrations on the magazine cover and the editorial comparison are concepts. The property browser, catalog and film show real game geometry. The gallery distinguishes studio studies from voluntary community submissions.

## Source assets

The project makes its original work available under the [MIT license](../LICENSE). The two variable typefaces and the display face travel with their [font licenses](../web/assets/fonts). The [notices](../web/assets/licenses) cover the bundled dependencies. Preserve the upstream [Blood XR license](../engine/LICENSE).

The furniture, trims, walls, botanical forms, textiles and house plans are procedural [Blood programs](../game). The [interior shader](../host/gl/interior.js) uses metre-scaled grain, light, noise and supersampled images to finish them. Four quadrants of an original texture sheet provide the gallery paintings. The exterior images are backdrops beyond the windows and appear in reflections. They contain no player data.

## Rebuild the game photographs

Use a recent Chrome or Chromium with WebGL 2. Build once from the repository root. Set `CHROME` to the path to your browser if needed. CPU rendering works for testing. On a Vulkan-capable Linux host, setting `GPU=vulkan` can speed up photography.

```sh
npm run build
node tools/photography.mjs --atlas --homes --force
node tools/film.mjs
npm run build
```

The first photography task creates one atlas per style and form under [catalog](../web/assets/catalog) and renders the [properties](../web/assets/rooms). The [film](../web/assets/film) requires FFmpeg. The committed source images, audio clips, photographs and film are reused in the normal build. Neither an external model nor audio software is needed to serve the site. Exact pixels from a new capture can vary with GPU, timing and browser.

## Editorial concepts

Made with OpenAI ImageGen for this project. The finished lake house was the reference image for the matching renovation study. These are the generation prompts.

### [hero.webp](../web/assets/art/hero.webp)

> Use case: photorealistic-natural. Create a full bleed cinematic, very wide horizontal 16:9 luxury interior architecture editorial photograph for an interior design game. No text or graphics, only this real luminous room. We are inside the salon of a spectacular Italian modernist lakeside villa above Lake Como in late afternoon. A wide, perfectly composed 26mm lens at seated chest height, straight vertical lines. On the RIGHT two thirds of the frame: a beautiful large low-slung curved modular ivory boucle sofa with a few deep oxblood and cocoa cushions, a monumental rounded burgundy veined travertine coffee table with art books and a handmade stone bowl on a soft cream rug on herringbone oak. Large sculptural midcentury modern suspended brass mobile pendant with opal globes over the seating. A tall airy olive tree. Floor to ceiling bronze framed glass and a soft sheer linen curtain with a breathtaking view of the shimmering blue alpine lake and misty layered green mountains. A little leafy garden terrace. A warm plaster and richly grained dark walnut ceiling with concealed details. Soft golden late sun pours from the RIGHT across upholstery, casting long dramatic angled shadows, exquisite details. On the LEFT third, the same spacious room continues naturally into deep shadow with dark rich walnut vertical wall panelling and subtle softly lit built-in bookshelves with studio ceramics, shadowy floor and part of an armchair. The left third should be darker, quiet, subtle detail and no bright windows, to be used as negative space for white overlay text later. Let the magnificent room feel lived-in, inviting, sophisticated and contemporary. Distinct planes and atmospheric depth. High-end art direction of a real architectural design magazine cover shoot, tactile, photorealistic, natural film colors, warm earthy ivory brass and walnut against atmospheric blue water and trees. Make it breathtaking, ultra-detailed. No people, no words, no watermark, no diagrams, no UI, no collage, no borders. 16:9 landscape.

### [before.webp](../web/assets/art/before.webp)

> Use case: precise-object-edit. This is the exact after-renovation reference of a Lake Como villa. Make the matching BEFORE photograph taken twenty years earlier for a renovation magazine slider. Preserve camera, framing, architecture geometry, identical outdoor vista and light, same windows, verticals, ceiling line, same wall shapes and overall brightness. Keep lake and mountains exactly. Replace all expensive furniture, plant, rug, pendant and furnishings with a very worn, dowdy and dated 1980s Italian living room desperately in need of redesign. Slouchy saggy olive patterned floral velour couch, old boxy wooden coffee table with some magazines, dated wall-to-wall beige and brown carpet, blank wallpaper over shelves, an old single sad frosted glass pendant lamp instead of the designer chandelier. Brown varnished pine on left and heavy beige patterned curtains at outer edges. Plausible old home that is still inhabited, no dirt or destruction. Preserve identical aspect ratio. No text, no people, no graphics, no watermark.

### [paris.webp](../web/assets/art/paris.webp)

> Use case: photorealistic-natural. Wide horizontal 16:9 cinematic full bleed photograph of an aspirational luxury interior with art direction for a high end luxury design magazine. It is a real room, inviting, sophisticated, with incredible layered detail in material textures. Strong, natural high-contrast light, film colors, atmospheric depth. 26mm tilt shift lens, straight verticals. Focus the main subject in the right two thirds; the left third continues the beautiful room naturally in deep shadow with no bright highlights so white typography can appear there later. No graphics, text, labels, people, border, or watermark. In a historic Paris apartment on a sunny September morning with very tall French windows and wrought iron balcony railings over 19th century rooftops. A dream chef's kitchen with richly veined pale marble island and a sculptural dark antique brass tap. Tall sculptural oak stools. Herringbone floor, fluted deep forest green fitted cabinets, brass hardware, freshly cut big blush peonies in a glass jug, a bowl of pears, vintage copper, milk glass globe pendants and delicate intricate cream carved plaster moldings on walls and ceiling. The left wall is dark pantry cabinetry in shadow.

### [kyoto.webp](../web/assets/art/kyoto.webp)

> Use case: photorealistic-natural. Wide horizontal 16:9 cinematic full bleed photograph of an aspirational luxury interior with art direction for a high end luxury design magazine. It is a real room, inviting, sophisticated, with incredible layered detail in material textures. Strong, natural high-contrast light, film colors, atmospheric depth. 26mm tilt shift lens, straight verticals. Focus the main subject in the right two thirds; the left third continues the beautiful room naturally in deep shadow with no bright highlights so white typography can appear there later. No graphics, text, labels, people, border, or watermark. A serene modern Japanese bedroom retreat in lush green woods near Kyoto. Dramatic wall to wall windows on the right with a magical shaded Japanese moss and maple garden view. Pale low platform bed with subtly rumpled alabaster luxurious linen bedding, pillows, folded bronze throw, bespoke dark smoked oak headboard and nightstands with handmade ceramics, a huge sculptural warm rice paper lantern above and asymmetrical ikebana branch in a ceramic vase. Light plaster, dark timber beams, smoked oak slatted closet wall on the left in deep shadow. Warm angled light crosses the straw tatami rug in early morning.

### [newyork.webp](../web/assets/art/newyork.webp)

> Use case: photorealistic-natural. Wide horizontal 16:9 cinematic full bleed photograph of an aspirational luxury interior with art direction for a high end luxury design magazine. It is a real room, inviting, sophisticated, with incredible layered detail in material textures. Strong, natural high-contrast light, film colors, atmospheric depth. 26mm tilt shift lens, straight verticals. Focus the main subject in the right two thirds; the left third continues the beautiful room naturally in deep shadow with no bright highlights so white typography can appear there later. No graphics, text, labels, people, border, or watermark. A glamorous art deco New York penthouse in the blue hour just after sunset, intimate jewel box cocktail lounge and dining space with sweeping Manhattan skyline through huge steel grid windows, skyscrapers sparkling. Curved deep burgundy velvet banquette, sculptural black lacquer dining table set with tall candles and wine glasses, graceful glass rod chandelier with brass, cream-and-black checker marble floor bordered brass, walnut and bronze paneled walls, oversized statement abstract artwork, a moody home bar in the left third in shadow. Warm glowing atmosphere.

## Exterior scenery and wall art

These textures were made with OpenAI ImageGen. The WebP files are the runtime masters.

### [lake.webp](../web/assets/art/lake.webp)

> Use case: photorealistic-natural. Wide landscape 2.4:1 panoramic view of the OUTDOORS ONLY to use as a wraparound environmental background looking out of a luxurious residence in a video game. No interior, no house in the foreground, no window frame, no balcony, no railing, no borders, no text, no people. Horizon perfectly level at centre of image. Broad uninterrupted vista with perfect natural daylight, realistic photograph on a professional landscape camera, gentle directional sun from high right, bright, warm and airy, distant atmosphere, subtle detail in highlights, fine detail in foreground. A deep blue Lake Como from across the water at Villa Aurelia, an Italian waterfront garden leading into bright shimmering water with ochre Italian villas, cypress trees, mountains layered beyond in morning haze, summer trees and hydrangeas framing the lower corners only, blue sky above.

### [forest.webp](../web/assets/art/forest.webp)

> Use case: photorealistic-natural. Wide landscape 2.4:1 panoramic view of the OUTDOORS ONLY to use as a wraparound environmental background looking out of a luxurious residence in a video game. No interior, no house in the foreground, no window frame, no balcony, no railing, no borders, no text, no people. Horizon perfectly level at centre of image. Broad uninterrupted vista with perfect natural daylight, realistic photograph on a professional landscape camera, gentle directional sun from high right, bright, warm and airy, distant atmosphere, subtle detail in highlights, fine detail in foreground. A Japanese garden and forest of green maple, tall mature tree trunks, ferns, mossy rocks and a little sliver of pond, dappled sunlight, reminiscent of Kyoto in early autumn. Green layered foliage with some rich golden yellow highlights, no buildings, no ornaments.

### [city.webp](../web/assets/art/city.webp)

> Use case: photorealistic-natural. Wide landscape 2.4:1 panoramic view of the OUTDOORS ONLY to use as a wraparound environmental background looking out of a luxurious residence in a video game. No interior, no house in the foreground, no window frame, no balcony, no railing, no borders, no text, no people. Horizon perfectly level at centre of image. Broad uninterrupted vista with perfect natural daylight, realistic photograph on a professional landscape camera, gentle directional sun from high right, bright, warm and airy, distant atmosphere, subtle detail in highlights, fine detail in foreground. Manhattan skyline in warm sun at dusk looking from high up, close rooftops below on each side and a vista of skyscrapers and their softly glowing windows, a river below in the distance, subtle rose and apricot fading up into a hazy deep cornflower blue sky.

### [coast.webp](../web/assets/art/coast.webp)

> Use case: photorealistic-natural. Wide landscape 2.4:1 panoramic view of the OUTDOORS ONLY to use as a wraparound environmental background looking out of a luxurious residence in a video game. No interior, no house in the foreground, no window frame, no balcony, no railing, no borders, no text, no people. Horizon perfectly level at centre of image. Broad uninterrupted vista with perfect natural daylight, realistic photograph on a professional landscape camera, gentle directional sun from high right, bright, warm and airy, distant atmosphere, subtle detail in highlights, fine detail in foreground. A sublime elevated outdoor Mediterranean vista on Mallorca with turquoise coast and golden sandy coves, dark pine trees, olive trees, agave in bottom corners, hazy mountains along a rocky coastline fading far off in the distance. Blue waves and bright summer sun dappling the water.

### [alpine.webp](../web/assets/art/alpine.webp)

> Use case: photorealistic-natural. A very wide horizontal 2.5:1 photograph for the outdoor scenery beyond a virtual home in an interior design game. A clean uninterrupted full-bleed OUTDOOR view only, a perfectly level horizon halfway up the frame, moderate wide angle panoramic camera, detailed professional architectural and landscape photography with natural perspective, vivid restrained colors, realistic textures, directional sunshine from high right, radiant gentle natural light, long-lens detail. High alpine British Columbia in early winter. A tranquil view slightly above ground across snow-capped cedar and Douglas fir trees across a forested valley to craggy snow-covered mountains caught in golden light against blue sky. Branches dotted with snow lower foreground. Wide, soft, clean snow on the ground, natural calm, no buildings. Whistler. No room or interior, no foreground buildings, no foreground railing, no framing trees or objects blocking the view, no foreground balcony, no foreground windows, no window frame, no overlays, no people, no typography or branding.

### [parisian.webp](../web/assets/art/parisian.webp)

> Use case: photorealistic-natural. A very wide horizontal 2.5:1 photograph for the outdoor scenery beyond a virtual home in an interior design game. A clean uninterrupted full-bleed OUTDOOR view only, a perfectly level horizon halfway up the frame, moderate wide angle panoramic camera, detailed professional architectural and landscape photography with natural perspective, vivid restrained colors, realistic textures, directional sunshine from high right, radiant gentle natural light, long-lens detail. An elegant Parisian Haussmann neighborhood across a green tree-lined boulevard seen from the fourth floor, looking toward beautiful warm honey limestone facades with tall windows, intricate iron balconettes, mansard slate-grey zinc roofs with dormer windows and chimneys, late spring green treetops filling the lower third, distant layers of roofs, pale blue sky, no landmarks, no signs. Gentle late morning light. No room or interior, no foreground buildings, no foreground railing, no framing trees or objects blocking the view, no foreground balcony, no foreground windows, no window frame, no overlays, no people, no typography or branding.

### [meadow.webp](../web/assets/art/meadow.webp)

> Use case: photorealistic-natural. A very wide horizontal 2.5:1 photograph for the outdoor scenery beyond a virtual home in an interior design game. A clean uninterrupted full-bleed OUTDOOR view only, a perfectly level horizon halfway up the frame, moderate wide angle panoramic camera, detailed professional architectural and landscape photography with natural perspective, vivid restrained colors, realistic textures, directional sunshine from high right, radiant gentle natural light, long-lens detail. Sunlit secluded English cottage walled garden as seen standing one step above grass level, golden late afternoon. Layered climbing old English blush pink roses and pale cream ramblers along a distant honey stone garden wall, a broad green lawn and lavender hedges, a small gravel path, mature oak boughs and soft rolling Cotswold meadow hills beyond. No buildings or furniture. No room or interior, no foreground buildings, no foreground railing, no framing trees or objects blocking the view, no foreground balcony, no foreground windows, no window frame, no overlays, no people, no typography or branding.

### [canal.webp](../web/assets/art/canal.webp)

> Use case: photorealistic-natural. A very wide horizontal 2.5:1 photograph for the outdoor scenery beyond a virtual home in an interior design game. A clean uninterrupted full-bleed OUTDOOR view only, a perfectly level horizon halfway up the frame, moderate wide angle panoramic camera, detailed professional architectural and landscape photography with natural perspective, vivid restrained colors, realistic textures, directional sunshine from high right, radiant gentle natural light, long-lens detail. An urban Copenhagen canal view from a second storey apartment. Quiet waters across the lower half, a row of charming pastel plaster and red-brick gabled buildings and slight variations of desaturated warm ochre and clay in the middle distance, tall windows with white frames, trees, simple small wood sailboats moored at the opposite quay, bright clear crisp Scandinavian daylight. No people, posters, letters or signs. No room or interior, no foreground buildings, no foreground railing, no framing trees or objects blocking the view, no foreground balcony, no foreground windows, no window frame, no overlays, no people, no typography or branding.

### [prints.webp](../web/assets/art/prints.webp)

> Use case: stylized-concept. Create one high quality art texture atlas for use inside a luxury interior designer videogame. Single wide horizontal 4:3 image. Four original, exceptional gallery artworks printed edge-to-edge flat on a single sheet arranged in an exact two by two grid, all four rectangles of EXACTLY the same size, all full bleed with no gap, border, frame, margins, text or signature. The four artworks meet precisely at the center at a clean horizontal and vertical seam. Each fills its full quadrant. NO room mockup or montage perspective. TOP LEFT: a museum-quality oil landscape of a lush green summer meadow with blush wildflowers, tall dark cypresses, distant hills and misty sky with pale golden billowing clouds, lively visible brushstrokes. TOP RIGHT: richly pigmented abstract expressionist collage of overlapped torn papers in the colors of rust red, charcoal, ochre, ecru, sienna, carmine with strong black gestural drawn lines over it, bold graphic composition. BOTTOM LEFT: elegant spare Japanese ink wash landscape on cream paper of a pine branch over hazy mountain ridges, tiny distant birds, muted umber and green and a round faded vermilion sun. BOTTOM RIGHT: an expressive midcentury European still life oil painting of yellow lemons, dark olive leaves in a cobalt blue pitcher and red cherries on a table with dramatic stripes, loosely and very beautifully painted, visible broad chunky expressive brush strokes. All four highly distinct high end gallery works. Flat direct print reproductions, exact 2 by 2 grid, no lines between prints. Only the artworks, never photographs of glazings, canvases, walls, or interiors.

## Sound

OpenAI Sound generated the environment and object sounds. They were encoded to MP3 for the browser. There is no musical score. Sound controls and ambience are separate.

### [ambience.mp3](../web/assets/audio/ambience.mp3)

> A tranquil 36 second field recording, the sound outside a beautifully designed lakeside villa through open French doors. Soft steady breeze, leaves stirred gently, two or three delicate birds chirping distantly from different directions, a faint lap of water. Intimate, warm, peaceful, stereo, consistent level end to end for a relaxing video game. Pure natural ambience without human voices or music.

### [place.mp3](../web/assets/audio/place.mp3)

> Single subtle cushioned solid thunk of setting a crafted wooden box down on oak floor, warm premium game interaction sound, crisp small attack and fast soft decay, dry close mic foley.

### [paint.mp3](../web/assets/audio/paint.mp3)

> One smooth satisfying swish of a slightly wet paint roller gliding along plaster wall, short gentle textured foley.

### [select.mp3](../web/assets/audio/select.mp3)

> A single tiny tactile soft metallic click like an elegant brass light switch pressed with a fingertip, one isolated studio foley button sound.

### [reveal.mp3](../web/assets/audio/reveal.mp3)

> Delightful airy short swoosh followed by a tiny cascade of light glass wind chime tinkles fading into silence, restrained and warm, game reveal sound effect.
