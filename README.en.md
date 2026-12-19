<h1 align="center"><img src="src/mark.svg" width="38" alt=""> RUSHLINE</h1>

<p align="center">
  <strong>Find your line. Own the race.</strong><br>
  A single-player 3D arcade racer built with Three.js. The entire game runs offline from one HTML file.
</p>

<p align="center">
  <a href="https://john-1010-cmd.github.io/RUSHLINE/"><strong>Play online</strong></a> ·
  <a href="index.html">Offline game file</a> ·
  <a href="#first-race">First race</a> ·
  <a href="#under-the-hood">Under the hood</a> ·
  <a href="#development">Development</a> ·
  <a href="README.md">简体中文</a>
</p>

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/rushline.jpg">
  <img src="docs/rushline.webp" alt="In-game footage of the red GT drifting through the field from sixth to first on Azure Coast." width="100%">
</picture>

## First race

Download the raw [`index.html`](index.html) file and open it locally in Chrome or Edge with WebGL 2 enabled. That single file includes the cars, tracks, fonts and audio. The game UI is in Simplified Chinese.

Choose a car with **Q / E** and press **Enter**. On the next screen, use **← / →** to choose a circuit, **V** to cycle through three views and **1 / 2 / 3** to set the AI difficulty. Press **Enter** again to race.

Hold **W** to accelerate. Steer with **A / D** and brake with **S**. Keep braking after you stop to engage reverse, then press **W** to drive forward again. Hold **Space** while turning to drift, then straighten out and hit **Shift** for nitro. Press **F** to use an item and **Esc** to pause.

**Chase the field on lap one. Chase your ghost on lap two.** Five AI drivers share the 5.31 km Azure Coast circuit with you. Race through the tunnels and across the bridge to the offshore wind farm. Once you set a lap time, a ghost replays your best run. The delta under the timer shows where you gained or lost time.

### [Night Express](https://john-1010-cmd.github.io/RUSHLINE/?track=night)

[![Streetlights and brake lights reflected on the elevated expressway as the pack heads into a bend](docs/night-express.jpg)](https://john-1010-cmd.github.io/RUSHLINE/?track=night)

Night Express runs for two laps of **6.21 km** each. Stay left for the first nitro refill, then look for the paired boost strips on opposite sides of the cable-stayed bridge.

### Crimson Ridge

[![The starting grid at sunset and the course layout for Crimson Ridge](docs/crimson-ridge.jpg)](docs/crimson-ridge.jpg)

The **8.40 km** main circuit links long sweepers with tight switchbacks. At each [fork](docs/ridge-fork.jpg), weigh a shorter, narrower run against the pickups and boost strips on the main road. Line up before each [jump](docs/ridge-jump.jpg) and use nitro in midair to carry more speed onto the landing straight.

Rookie (新秀) preserves the original pace. Pro (职业) drivers change lanes earlier to challenge for pickups. Master (大师) drivers carry more speed into corners and use the shortcuts more often. All three circuits share a garage and difficulty setting. Each has its own race time, skill score and fastest-lap ghost.

[Listen to TIDELINE](docs/tideline.wav), the original score for Azure Coast. Switching cars brings in soft chords and plucked keys. Drums and bass join at the green light. Tap the music note or press **M** to toggle the music. Pause to adjust its volume.

## Landscape touch controls

[![RUSHLINE in landscape with steering on the left, brake and nitro on the right](docs/mobile.jpg)](docs/mobile.jpg)

Rotate your phone to enter the [showroom](docs/mobile-showroom.jpg). Drag to rotate a car and pinch to zoom. Auto throttle is on by default. Hold either arrow to turn, then slide into the gap to straighten up. Brake while steering at speed to drift. Hold the blue nitro button on the exit. Tap **自动油门** to change throttle, graphics, camera or volume. Leaving the game or rotating into portrait pauses the race. Tap **继续比赛** to resume after a three-second countdown.

[Play online](https://john-1010-cmd.github.io/RUSHLINE/) or try a local build over Wi-Fi. Run `npm run dev:lan` on your computer and open the printed LAN address on your phone. [Mobile test notes (Chinese)](docs/mobile-review.md)

## Cars and racing lines

[![Side profiles of all four models in pearl white under the night showroom lights](docs/lineup.jpg)](docs/lineup.jpg)

All four cars wear pearl white here so you can compare their silhouettes. The [GT](docs/gt-profile.jpg) carries one continuous arc from windshield to rear window. The [R2](docs/r2-profile.jpg) keeps a flat roof and upright hatch. The X has a low wedge profile with sculpted side intakes. The V8 pairs a long hood with a broad-shouldered fastback. Each car gets its own tagline in the showroom.

- **Inspect the cars.** Cycle through the GT, R2, X and V8 with **Q / E**. Drag to rotate, press **V** for close-ups and scroll to zoom up to 5×. Press **5** for a fixed side view, then switch cars to compare profiles.
- **Tune for the circuit.** Press **T** to swap wheels, wings and liveries. Select **纯色** to hide numbers and graphics. Try the mountain setup for more grip and stronger brakes, or the race setup for speed on the bridge. Each car keeps its own configuration.
- **Plan a comeback.** A pulse pickup returns after two seconds. A rival traveling at 200 km/h covers about 278 meters in five seconds, still within the pulse’s 400-meter range. Save some nitro for the pass.

Press **V**, then **2** to compare the [headlights](docs/headlights.jpg) or **4** to inspect the [taillights and exhausts](docs/taillights.jpg). Hold **Shift** on Night Express to see the [nitro flames reflected on wet asphalt](docs/nitro.jpg).

[Coastal showroom](docs/turntable.jpg) · [Brakes and wheels](docs/macro.jpg) · [Workshop](docs/garage.jpg) · [Ghost replay](docs/ghost.jpg)

## Under the hood

| Design question | Implementation |
| --- | --- |
| How does the front axle lead a turn? | The [main loop](src/main.js) advances physics in 1/120-second steps. The [bicycle model](src/driving.js) derives yaw from steering angle, speed and wheelbase. Tracking the direction of travel separately lets the rear tires regain grip gradually after a drift. |
| How do rivals choose a line? | The [track](src/track.js) samples a closed Catmull–Rom spline roughly every half meter. [AI drivers](src/rivals.js) read upcoming curvature and weigh the cost of changing lanes against their inventory and pickup timing. |
| Who wins a contested pickup? | [Pickup detection](src/driving.js) calculates when each car’s nose entered the zone within a simulation step. The first eligible car wins. All six cars share [respawn timers](src/features.js), while boost pads stay on the track. |
| How does the live lap delta work? | [Replay](src/laps.js) captures track distance, lateral offset, heading and wheel angle at 10 Hz. Interpolating by time animates the ghost. A binary search by distance compares the two runs at the same spot on the circuit. |
| How does everything fit in one file? | Code generates [bodywork](src/car.js), [wheels](src/wheels.js) and the [road](src/road.js). Web Audio synthesizes the [effects](src/audio.js) and [soundtrack](src/music.js). The [build script](build.mjs) bundles JavaScript with esbuild and inlines the styles, logo, fonts and third-party notices. |

The [bodywork](src/coachwork.js) bends metal, glass and trim along the same profile. The [showroom](src/studio.js) switches between day and night lighting and uses a mirrored camera for floor reflections. It skips unchanged frames. During a race the [renderer](src/scene.js) adapts resolution to the frame rate and simplifies wheels and distant rivals. A [wet road shader](src/expressway.js) reflects streetlights and tail lights while [tire spray](src/rain.js) follows the cars.

## Development

Run these commands at the project root with Node.js and npm. Tested with Node.js 24.

```sh
npm ci
npm run dev
```

Open the address printed in the terminal, usually [127.0.0.1:4177](http://127.0.0.1:4177/). Set the `PORT` environment variable to use a different port. Changes in `src/` trigger a rebuild. Refresh to see the result. Each build replaces `index.html`.

| Command | Purpose |
| --- | --- |
| `npm run dev:lan` | Serve the game to devices on the same network. Use a trusted network and stop the server with Ctrl+C. |
| `npm test` | Run the [Node.js tests](test), including two-lap simulations for all four cars, collisions, shields, contested pickups, ghost replays, showroom framing, landscape touch controls and music playback. |
| `npm run build` | Regenerate the standalone `index.html`. |

[Showroom validation (Chinese)](docs/showroom-review.md) · [Full driving guide (Chinese)](docs/guide.md)

**Local saves** — Driving preferences, car setups, records and ghost data stay in the current browser. Opening the file directly and using the dev server may give you separate saves.

**Third-party credits** — The build includes the MIT license for Three.js and the SIL Open Font License for Barlow Condensed.
