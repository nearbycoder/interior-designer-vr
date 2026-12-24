# Adding rooms, materials and commissions

You can share a room, palette, selection of furniture or original [workshop piece](WORKSHOP.md) from the running game. Those files contain data and need no build tools. For permanent additions to the catalog, new addresses or changes to the simulator, use the source workflow below.

## The content pipeline

Content lives in [content](../content). The editor reads JavaScript data from those files. The [generator](../tools/catalog.mjs) also compiles the same definitions into Blood tables for native and WebAssembly builds. Keep existing IDs stable by appending to the arrays. A saved piece encodes its family, collection and form in one integer.

| Edit | Generated file |
| --- | --- |
| [Catalog](../content/catalog.mjs) | [Models, dimensions and prices](../game/catalog.blood) |
| [World](../content/world.mjs) and [blueprints](../content/blueprints.mjs) | [Property geometry and finishes](../game/addresses.blood) |
| World and [commissions](../content/commissions.mjs) | [Requests, room matches and challenges](../game/scenarios.blood) |

Regenerate and test from the repository root after editing. Commit the generated tables with their inputs. See the [build guide](../README.md#build-and-run) for dependencies.

```sh
npm run build
npm run test:blood
npm test
```

Run asset photography after changing visible models or rooms. The optional `CHROME` setting points to a Chromium binary. The default automation uses software rendering. For a machine with a working Vulkan driver, `GPU=vulkan` enables hardware acceleration. Rebuild after photography to copy the assets and update the file inventory.

```sh
node tools/photography.mjs --atlas --homes --force
npm run build
node tools/check-site.mjs
npm run test:e2e
```

Omit `--atlas` for rooms alone. Omit `--homes` for product images alone. [Art and film production](ART.md) describes the optional panorama and video passes.

## A new address

Append an entry to `properties` in [world.mjs](../content/world.mjs). This example creates a 6.2 × 5.4 m living room with a kitchen and a guest bedroom.

```js
['Rowan Court','Beacon, NY','Courtyard house',0,0,6.2,5.4,3,275000,'meadow']
```

The first three strings are the name, location and property type. The next two numbers are the style ID and principal room type. Width and depth are in metres. The room count includes the principal room. The valuation in fictional dollars sets the offer scale. The final string selects a panorama in [web/assets/art](../web/assets/art).

Add a matching key to `blueprints`. The following plan puts the kitchen west of the living space and the bedroom to its south.

```js
'Rowan Court': {
  height:3.1,
  rooms:[[0,3,1,4.8,4],[0,2,2,5.1,1]],
  east:5,
  windows:[[2,1,2]],
  finishes:[[0,31,0xe8dac1,1],[4,12,0xa87853]],
  roomFinishes:{
    1:[[0,15,0xded5b8,0],[4,36,0x435452]],
    2:[['*',0,0xe6ddcf,1],[2,34,0x627755,2]]
  }
}
```

- Each link holds a previous room index, wall, room type, extension in metres and optional opening. The extension shares the full width of its parent wall. Links use a door (1), open span (3) or arch (4). The simulator mirrors the connection.
- Wall numbers run clockwise from north (0) to west (3). Floor and ceiling are 4 and 5. A wall offset grows toward the right when standing inside the room and looking at the wall.
- `windows` entries choose a room index, exterior wall and profile. Use 0 for solid, 2 for full glazing or 5 for a divided window. Interior links take precedence and the generator tries to provide daylight on an exposed face.
- A finish specifies face, material ID, integer sRGB tint and optional trim. Use `'*'` to repeat across all four walls. Later entries override earlier ones. `roomFinishes` uses the same format indexed by secondary room number. These finishes appear in furnished designs. A fixer-upper starts with its own older surfaces.
- For a business location set `commercial:true`. Omit the blueprint to use seeded generation. A nonzero seed replaces authored secondary links with generated rooms. The current plan supports one level, up to twelve rooms and 180 placed pieces.
- Use [furnish.blood](../game/furnish.blood), [vignettes.blood](../game/vignettes.blood) and [interiors.blood](../game/interiors.blood) for staging. Place a piece in metres around the local room centre. A yaw of zero faces positive Z. The frame turns to keep the focal wall free of doors. The simulator tests every proposed piece against the room and its neighbours. Check which pieces actually survived by loading the plan and reviewing its project report.

## Model families, upholstery and finishes

A family row has a display name, category, unique generator key, width, height and depth in **centimetres**, base price, mount, default finish, palette channel and career tier. For example, the Roman shade uses this declaration.

```js
['Roman shade',9,'roman',176,78,12,239,2,1,0,0]
```

Mounts are freestanding (0), floor textile (1), wall (2), ceiling (3), accessory (4) and architectural partition (5). A finish of -1 reads the collection fabric. The six palette channels are cloth, contrast, wood, hardware, stone and wall paint. The four forms and sixteen collections occupy 64 codes per family. Assign the new key to a renderer in [decor.blood](../game/decor.blood). [atelier.blood](../game/atelier.blood) includes examples using components, curves, lights, upholstery and a cheaper distant view.

Add physical rules in [pieces.blood](../game/pieces.blood) for special hanging heights, support surfaces or window coverings. Avoid allowing a surface to support objects through its bounding box when the top is not level. The [placement tests](../tests/models.test.mjs) walk every product and validate finite transforms.

To add a material, append its name to `finishes`, give it roughness, opacity and flags in [geometry.blood](../game/geometry.blood), then implement the pattern in [interior.js](../host/gl/interior.js). Review the swatch, the palette mapping, daylight, night lighting, small-scale tiling and performance. The shader receives real-world dimensions. The material table reserves one ordinary and one rounded slot per finish, plus six engine slots.

## A client and a challenge

Append a fictional name, role, spoken brief and short project title to `clients`. Add a matching entry at the same index in [commissions.mjs](../content/commissions.mjs). An example for a home office follows.

```js
commission([4],[8,3,6,4],8,3,1.4,
  'Keep a lit lamp within 1.4 m of the desk or desk chair.',
  'Now I can draw after dinner without lighting the whole room.',
  {temperature:3000,venue:'residential'})
```

The first array contains eligible room types. The second lists four category requests. Replace a category with `[id,count]` to ask for several. The two categories after the requests define a relationship measured in the floor plane of the main room. Existing furniture can be one half of a pair. One piece must have been added or restored. A lamp in the second category must be on and within any specified Kelvin range. A portrait is optional. The built-in portrait sheets use four columns and three rows.

Add challenges as `[title,description,metric,target]`. Existing metrics cover reuse, contrast, warm lighting, style count, material count, budget reserve, plants and work time. New kinds of objective also need a scoring rule in [criteria.blood](../game/criteria.blood) and feedback in [advice.js](../web/src/advice.js). For rotating competitions and featured work see [spotlight.mjs](../content/spotlight.mjs). Check that a new brief can be completed with several layouts, including one with entry-level furniture.

## Review before submitting

Inspect both sides of shared openings. Walk through the full property, enter a miniature view, and test an edit, an undo and a saved reload. Confirm a new design opens on a fresh studio account and on a narrow viewport. Keep the sources and permission for every contribution. Omit private photos, room scans and personal addresses.
