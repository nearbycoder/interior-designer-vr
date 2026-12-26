# Platform support and test protocol

## Distribution

[Play on the web](https://nearbycoder.github.io/interior-designer-vr/#play) over HTTPS. The desktop and touch interfaces share a Blood simulation and a WebGL 2 renderer with the headset interface. There is no account, install, extension or native bridge required for the web game. A headset can enter an immersive session from **Enter XR** after the browser grants access.

| Target | Entry and input | Verified in development | Still needs a device |
| --- | --- | --- | --- |
| Quest 3 | [Meta Quest Browser and WebXR](https://developers.meta.com/vr/documentation/web/webxr-overview/) with tracked controllers or hands | Chromium, IWER Quest 3 profile, stereo session, controller input, grab and menu tests | Native browser session, controller mapping, optical comfort, thermal and frame timing |
| Quest 3S | Same web build and optional immersive AR | Simulated Quest 3S-like session, Touch Plus, synthetic floor, corrected dimensions and a furnished AR concept | Physical optics, tracking, passthrough and real surface alignment |
| Android XR | [Chrome on Android XR](https://developer.android.com/develop/xr/web), tracked aim and hand pinch when supplied by the runtime | Simulated hand-only immersive session, articulated joint display and pinch tests | Chrome permissions, aim poses, headset-specific comfort and timing |
| Other WebXR | Feature-detected immersive VR and immersive AR | Synthetic room planes and session loss tests | Runtime-specific layers, floor origin, blend modes, capture and input |
| Desktop and touch | WebGL 2, pointer, keyboard and touch | Chromium with hardware acceleration and software rendering, narrow and wide layouts | Safari, Firefox and specific mobile GPUs need separate coverage |

Emulation exercises the actual site, Blood WebAssembly, renderer and XR session code. It cannot measure motion-to-photon latency, lens fit, heat or environmental tracking. The application requests 90 Hz when the runtime offers it. The performance target for a 90 Hz device is a frame every 11.11 ms. Resolution, foveation, available refresh rates and layer paths are runtime-dependent.

## Native feasibility

The project ships the game through WebXR. The [native checker](../native/check.mjs) and [C replay program](../native/replay.c) exercise the same host boundary using a dynamic library. A portable simulation and draw stream are one part of a native headset release. This repository does not ship a store APK or a native headset compositor.

From a normal build environment with a C compiler run the following.

```sh
npm run test:native
export ANDROID_NDK_HOME=/path/to/android-ndk
npm run test:native -- --android
```

1. Generate a C header from the vendored [Blood XR ABI](../engine/abi/abi.blood). Create 270 stereo frames at nominal 90 Hz with animated controller and camera poses.
2. Build WebAssembly and a desktop shared library from the same Blood packages. Open Villa Aurelia, switch between tabletop and full scale, and refinish the ceiling during replay.
3. Compare every frame's instance stream, draw list, output header, environment, head and eyes using rolling checksums. Compare uploaded mesh data and materials separately. A mismatch fails the check.
4. With the Android flag, cross-compile the ARM64 library and the replay binary using the NDK. Inspect architecture, exported entry points and at least 16 KiB alignment on ELF load segments. The NDK build does not execute Android code on the desktop.

The desktop parity test passed locally on Linux x86-64. Android NDK r29 produced `.build/native/libmaison.android.so` and `.build/native/replay.android`. No physical headset run is claimed.

## Path to a native application

- Integrate a lifecycle-aware Android host and the Khronos OpenXR loader. Use the [Meta OpenXR native samples](https://developers.meta.com/vr/documentation/native/native-openxr-sdk-sample/) and [Android XR OpenXR guidance](https://developer.android.com/develop/xr/openxr) for graphics binding, supported extensions and packaging. Query runtime features on each platform.
- Feed predicted eye poses, controller actions, aim, joints, planes, time and floor origin through the same input layout used by the [WebXR adapter](../host/xr/input.js). Keep offsets, multiplication order, axes and metre units compatible. Read back the adjusted rig for rendering.
- Port the GLES rendering path for the returned mesh, material and instance streams. The native host must implement the room light and reflection inputs, transparent layers, panel textures, audio events, haptics, file storage and sharing, or provide equivalents.
- Add per-platform graphics and session lifecycle tests. Check Android backgrounding and tracking interruptions. Run a full contract on each device before producing signed installable packages.

## Headset acceptance run

Start from a seated position in a clear play area. Log the exact browser, device, refresh rate offered, render scale, input profile and any missing optional features.

0. Finish the tutorial once with controllers and once with bare hands, seated and standing. Check that each card is readable, the tray and shelf are within reach, and eye height settles after sitting down or getting up. Walk through every doorway with the stick, and by swinging the arms.
   Check that the gloves line up with your own hands and close naturally on each tool, that a carried chair feels weighted and never late, and that echo, birds and crickets sit behind the other sounds.
   Check **Comfort → Audio mix** with headphones and the built-in speakers. A snapped chair should land once, the roller should follow your hand, and the partner should wait for the client. Mute each layer and check that captions remain readable. Open the system menu mid-sentence, resume and switch jobs. Listen for stale speech or a second score.
1. Open a furnished villa. Enter VR and recenter. Reach the catalog, color controls, time-of-day controls, project browser and studio menu without walking. Test right and left dominant hands.
2. Buy, grab, resize, release, undo and redo furniture. Try a blocked door, an overlapping footprint and a tall cabinet. Verify valid and invalid feedback, scale, wall snaps and floor contact.
3. Toggle the tabletop. Rotate and resize the model, use a tape, apply a finish and return to full scale. Teleport to another room. Exercise snap turning first and smooth movement separately.
4. Test controller disconnect, hands taking over, input loss during a grip, permissions denied, sleep and resume, and exit to a flat saved project. Re-enter without a duplicate sale or fee.
5. Where supported, open immersive AR. Check furniture at measured scale, try a wall sample and reset alignment. Create a concept from a detected floor, correct its dimensions and check the saved room. Revoke plane permission and repeat with manual placement. Verify the exported JSON contains no tracked poses, room scans, real images or plane identifiers.
6. Play a large house for at least 20 minutes after warm-up. Measure application CPU, GPU, compositor misses, available refresh and thermal throttling while painting, dragging and switching models. Report medians, 95th percentile and missed-frame percentage separately from the replay timing. Inspect the seating height, text, depth ordering and input latency through the lenses.
