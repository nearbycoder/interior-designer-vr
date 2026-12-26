# Interior Designer VR

[Play in your browser](https://nearbycoder.github.io/interior-designer-vr/#play) · [Visit the gallery](https://nearbycoder.github.io/interior-designer-vr/) · [Player guide](docs/PLAYING.md) · [Add content](docs/CONTENT.md) · [Contribute](CONTRIBUTING.md)

Design a house on the lake, run a renovation business or spend a quiet evening trying out furniture. The simulation, contracts, procedural architecture, furniture geometry, placement rules and tracked interactions are written in [Blood](https://github.com/anomalyco/blood) on [Blood XR](https://github.com/nearbycoder/blood-xr). The game runs as WebAssembly in a WebGL 2 browser with WebXR for headsets.

![The Villa Aurelia living room as rendered by the game](web/assets/rooms/5.webp)

| A client says what they want | Paint goes on where your hand goes | They see it for the first time |
| --- | --- | --- |
| ![A client waving beside a card with their request](web/assets/headset/meet.webp) | ![A gloved hand rolling green paint over a panelled wall](web/assets/headset/paint.webp) | ![The client with hands on their cheeks in the finished room](web/assets/headset/gasp.webp) |

[Watch the trailer](https://nearbycoder.github.io/interior-designer-vr/assets/film/rooms.mp4)

## What's here

- Eleven modes, nineteen starting properties, seeded floor plans, twenty-four client profiles, eight challenge themes and daily briefs.
- 120 model families in 16 style collections and four forms, yielding 7,680 catalog configurations. Adjust dimensions, fabrics, wood, hardware, lighting and forty-eight surface treatments.
- A [furniture workshop](docs/WORKSHOP.md) with an in-room XR preview, editable assemblies, working lights and [portable furniture files](examples/furniture).
- A walkable interior, room cutaway, house model and measured SVG plan. Build connected rooms and configure doorways, windows, archways and finishes.
- A studio ledger, time and cost constraints, staff, property purchases, reputation, awards and reusable collections. Prices are fictional.
- Clients you meet. They greet you at the start of a job, wait with their eyes covered while you pull the sheets off the finished room, react to what you chose and leave you three new jobs to pick from.
- A hands-on headset studio: a tray of real tools, a paint palette over your free hand, furniture samples you take off a shelf, a hammer for walls and a sun you drag across the sky.
- Soft leather gloves that bend with your fingers, furniture with weight that lands where you drop it, room echo, and birdsong or crickets from the real windows.
- Daylight that comes in through the actual glass, is blocked by the furniture, bounces off a sunlit floor and changes as you drag the sun.
- A guided first day that teaches it all in one small room, for controllers and for bare hands.
- Walk with the stick, by swinging your arms or by teleporting. Eye height and arm reach adjust to the player, seated or standing.
- Snap or smooth turning and mixed-reality previews on compatible runtimes.
- Measured room and opening schedules, itemized spending and an offline, print-ready project report with CSV export.
- Per-project mood boards with reference photos, palette extraction, material samples, movable cards and full-resolution PNG export.
- IndexedDB saves, editable layout links, import and export, before-and-after photography, guided films, offline 360° tours and portfolio export.

The target devices are Meta Quest 3, Quest 3S and Android XR through their WebXR browsers. The automated headset suite uses IWER. Physical hardware validation is still needed, including sustained frame rate, tracking comfort and real-world room mapping. The [native portability check](docs/PLATFORMS.md) covers desktop replay and an Android ARM64 library. Installable store packages are outside the current distribution.

## Build and run

Use Blood 0.0.19, Clang and LLD 19 or later, Node 22 or later and npm. The optional installer checks pinned hashes on supported Linux and macOS hosts. If you already have Blood on your PATH you can skip it.

```sh
.github/install-blood.sh
npm ci
node tools/blood.mjs pkg fetch
npm run build
npm run dev -- --built
```

Open [localhost on port 4173](http://localhost:4173/). Use HTTPS when testing across a network. The static site is in `dist`. To build and serve with source maps, run `npm run dev` directly. The downloadable site has no server-side application dependency.

## Verify

```sh
npm run test:blood
npm run test:native
npm run test:rebuild
npm test
node tools/check-site.mjs
npx playwright-core install chromium
npm run test:e2e
```

Build first so the tests exercise the same Wasm as the published game. Set `CHROME` to a local Chrome binary to use it instead of the downloaded browser. The browser suite runs real interactions on the built site, including a virtual controller and a tracked pinch. The publishing workflow verifies a clean build, then publishes its artifact to GitHub Pages.

### Reproduce a release

`npm run build` uses a fresh Blood compiler store for the optimized Wasm module, leaving the local development cache intact. `npm run test:rebuild` then builds the sources in another directory using the installed dependencies and compares the SHA-256 inventory of every deployed file against `dist/build.json`. Release assets are checked in. Do not regenerate the catalog, film or tours during verification. For byte-for-byte comparisons use the same Blood toolchain, linker, Node and locked npm packages. The [deployment workflow](.github/workflows/studio.yml) runs this check with LLVM 19 on Ubuntu 24.04. Different linker versions can emit different machine code.

## Source map

| Directory | Responsibility |
| --- | --- |
| [game](game) | Blood simulation, project data, scoring, architecture, model generators, interaction and engine exports |
| [engine](engine) | Blood XR engine packages with local extensions |
| [host](host) | Blood XR browser runtime, WebGL renderer, light and reflection caches, WebXR device support |
| [content](content) | Stable catalog IDs, style palettes, client and property definitions, featured designs |
| [web](web) | Magazine site, flat and immersive menus, camera, persistent storage, sharing and photography |
| [tools](tools) | Project builds, catalog code generation, asset photography, film production and local serving |
| [tests](tests) | Wasm, renderer, persistence, navigation, sharing, mobile and XR regressions |
| [native](native) | Native replay host and Android ARM64 checks |

## License and credits

[MIT](LICENSE). Blood XR is vendored from [5dfcc10](https://github.com/nearbycoder/blood-xr/tree/5dfcc100f41668ed5d7a519832dc43625283fdbc) under [MIT](engine/LICENSE). The [editorial illustrations, wall art and scenic backdrops](docs/ART.md) were made for this project with OpenAI ImageGen. The [original score, studio partner, interaction sounds and ambience](docs/ART.md#sound) were generated with OpenAI Sound. Property photographs, catalog thumbnails and the gallery film come from the game renderer. The [font licenses](web/assets/fonts) and [third-party notices](web/assets/licenses) travel with the site.
