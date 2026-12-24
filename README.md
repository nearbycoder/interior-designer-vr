# Interior Designer VR

An open-source home renovation simulator for seated WebXR, desktop and touch. The game is written in [Blood](https://github.com/anomalyco/blood) and runs on [Blood XR](https://github.com/nearbycoder/blood-xr). Prices and valuations are fictional gameplay values.

![Concept for Villa Aurelia on Lake Como](web/assets/art/hero.webp)

## Building the simulation

Use Blood 0.0.19 with Clang, wasm-ld and Node 22 or later. From the root of the checkout, run

```sh
npm ci
node tools/catalog.mjs
node tools/blood.mjs pkg fetch
npm run test:blood
mkdir -p .build
node tools/blood.mjs build game --target wasm32-unknown-unknown --emit cdylib -o .build/maison.wasm
npm test
```

The simulation lives in [game](game). Its public contract extends the engine with three exports called by the [studio host](web/src/studio.js). The core packages under [engine](engine) and WebXR and WebGL host files under [host](host) are from Blood XR at [5dfcc10](https://github.com/nearbycoder/blood-xr/tree/5dfcc100f41668ed5d7a519832dc43625283fdbc), under the [MIT license](engine/LICENSE).

## License

[MIT](LICENSE). The editorial images in web/assets/art were made for this project with OpenAI ImageGen. The original sound effects and lake ambience in web/assets/audio were made with OpenAI Sound.
