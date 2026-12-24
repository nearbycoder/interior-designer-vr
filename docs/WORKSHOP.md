# Furniture workshop

Open **Design board → Design a piece**. In a headset, open **Studio → Board → Workshop**. You can also start with one of the [eight original example files](../examples/furniture). The game can edit these files directly in a browser.

## Build a piece

1. Choose a starting design or **Start from a block**. In the 3D preview, drag to orbit and tap a part to select it. The component list also reaches hidden or overlapping parts.
2. Use the plus, copy and mirror tools to build a frame, add cushions or pair the legs. Mirroring reflects the part across the model's X origin. Change the shape, width, height, depth and edge radius under **Parts**.
3. Enter positions in centimetres or drag the part in one of two planes. The four-way arrow moves it across and up. The three-axis control moves it across and back. Dragging snaps to a centimetre. Use the fields for millimetres. Yaw, pitch and roll are in degrees.
4. Select **Piece** to name the work, set its mounting type and choose main, accent and hardware colours. Under **Parts**, associate individual components with those colours or give them a fixed colour. **Main finish** follows the assembled piece's finish. A part's own finish overrides it.
5. Choose a lamp type and assign the **Lamp** channel to its luminous elements. The first luminous part sets the point light. Additional elements glow at the same temperature. Power, temperature, hardware and dimensions stay adjustable in the room.
6. Save to the board for future projects, download an editable JSON file, or add the design directly to the room. Close an edited draft to pick it up next time. Use the pencil beside a saved piece to make a variation. Use the pencil on a placed piece to update that instance in place. Other copies keep their original model.

Undo and redo in the workshop affect the current draft. An installation or update takes one project undo step. An edit that would move another locked piece, block a door or exceed the available budget leaves the installed furniture untouched.

## In a headset

Choose a starting design and furniture type under **Design**. Select a part with the arrows, then use **Part**, **Position** and **Material**. Set a step from 1 mm to 25 cm. The highlighted part appears amber in the room. Switch to the dollhouse to check clearance. **Preview** hides the panel so you can see the design at full scale. Bring the menu back to continue.

During a preview the working file and the project budget stay unchanged. **Save to board** keeps a reusable version, **Add to room** installs it and **Edit parts** on a custom object opens an instance edit. Leaving the panel or exiting XR cancels an uninstalled trial. Use the browser workshop for file exchange and custom names.

## File format

The format is inert JSON. It references built-in primitive meshes and surface finishes. There are no external scripts, mesh downloads or texture URLs. Each example under [examples/furniture](../examples/furniture) is a complete importable file. This minimal side table is another valid example.

```json
{
  "format": "bloodxr/interior-designer",
  "version": 1,
  "kind": "piece",
  "name": "Reed side table",
  "value": {
    "pieces": [
      {
        "sku": 1032, "model": 1, "w": 0.44, "h": 0.48, "d": 0.44,
        "color": 8940106, "accent": 14934474, "metal": 11963504, "finish": 5
      }
    ],
    "models": [
      {
        "name": "Reed side table",
        "parts": [
          { "shape": 2, "y": 0.22, "w": 0.25, "h": 0.44, "d": 0.25, "radius": 0.01 },
          { "shape": 2, "y": 0.46, "w": 0.44, "h": 0.04, "d": 0.44, "channel": 1, "finish": 7 }
        ]
      }
    ]
  }
}
```

All file dimensions and coordinates are in metres. A part's centre is relative to the model origin. Positive X is right, positive Y is up and positive Z is toward someone looking at the front. The simulation centres the assembled bounds horizontally and sets the lowest point on the support. The enclosing oriented box determines clearance. When resizing a rotated component nonuniformly the renderer conservatively reduces its extent to stay inside that box.

| Field | Meaning |
| --- | --- |
| `sku` | `family × 64 + collection × 4 + form`. The catalog family sets the functional category, mounting rules, price and eligibility. The receiving project recalculates price and checks unlocks. |
| `model` | One-based reference into this document's `models`. Zero or absent uses stock geometry. Many instances can refer to one model. |
| `shape` | 0 block, 1 rounded block, 2 cylinder, 3 sphere, 4 ring, 5 cushion, 6 vase, 7 dish, 8 shade, 9 planter, 10 shell, 11 basin. |
| `x, y, z` | Centre of a part, default zero. Horizontal components allow ±18 m, vertical ±12 m. |
| `w, h, d` | Part dimensions, each at least 2 mm. Maximum 16 × 6 × 16 m. Default 20 cm. |
| `yaw, pitch, roll` | Rotations about Y, X and Z from −360° to 360°. Default zero. |
| `radius` | Edge radius for rounded blocks and cylinders. The renderer limits the radius to slightly below half the smallest dimension. |
| `channel` | 0 main colour, 1 accent, 2 hardware, 3 fixed part colour, 4 light. |
| `color, accent, metal` | Packed 24-bit sRGB values as decimal integers. A fixed-colour part uses its own `color`. |
| `finish` | Index in [the material list](../content/catalog.mjs). For a part, 99 or an omitted value inherits the piece finish. |

One project accepts 12 distinct custom models, 48 parts per model, 1,200 installed custom parts across all copies, and 180 pieces in total. Model names are limited to 96 UTF-8 bytes. The serialized document limit is 512,000 bytes. The [Blood implementation](../game/workshop.blood) checks dimensions and references before drawing. Removing the last copy reclaims a model slot and undo restores it.

## Add a starting design to the source

Add an entry to [content/workshop.mjs](../content/workshop.mjs). Its convenience constructors take centimetres and convert to metres. Use the append-only indices in [content/catalog.mjs](../content/catalog.mjs) for the family, style and finishes. Run `npm run build`, `node tools/examples.mjs` and `npm test`. Import the exported example in a second property and inspect both full scale and dollhouse views. See [the contribution guide](../CONTRIBUTING.md) for how to share it.
