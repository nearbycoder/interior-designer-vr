# Contributing to Interior Designer VR

Thanks for helping shape the studio. The public repository accepts issues, playable design submissions, original content and code changes.

## Share a design

Use **Import, export & share → Prepare a public submission**. Check the draft, add an image or a description and submit it on GitHub. Keep the `[Design]` title prefix and the link containing `#play=` for the in-game gallery. Posting is public and voluntary. Avoid personal information, unlicensed assets and identifiable real-world layouts. Save long projects as JSON if a link is too large for your browser.

## Create original furniture

Open the [workshop guide](docs/WORKSHOP.md) for in-game tools and the portable model format. [Example files](examples/furniture) include working lamps, upholstered pieces, storage and an accent mirror. Use **Design board → Import design or piece** to try a file.

## Add a property or scenario

The [content guide](docs/CONTENT.md) covers room layouts, environmental art, material IDs, model generation, client requests, renovation challenges and catalog photography.

## Propose a change

1. Fork the repository, create a branch and follow the [build instructions](README.md#build-and-run).
2. Keep the change focused. Give content stable IDs and preserve older saves. Change the generator inputs in `content` and run `npm run build` to refresh generated Blood tables.
3. Add a regression test. Run the native Blood tests, Wasm and browser suites and static site check in the README. For art changes include a screenshot of the result, ideally with a comparison in daylight and evening lighting.
4. Explain the player benefit, how to reproduce it, your test results, and any hardware or performance limits in the pull request.

Use meters, degrees and integer sRGB colors at the editor bridge. Keep simulation decisions in Blood. Extend the vendored Blood XR packages or browser host directly when engine work is needed. Controller, hand, mouse and touch interactions must leave a seated route to the same outcome. Make content functional on standalone hardware. Avoid network dependencies in the simulation loop.

## Original work

Contribute assets you made or have the right to distribute under the project license. Document the source and license for any allowed dependency. Identify generated artwork and the tools that produced it. Never commit access tokens, personal room scans or local game data. Keep discussion welcoming, constructive and relevant to the project.
