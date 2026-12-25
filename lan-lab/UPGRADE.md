# Veylburn Circuit · WebSocket and fleet update

The playable build lives in this directory. [Game guide](README.md) · [Interactive comparisons](evidence/compare.html) · [Earlier measurements](FLIGHT.md).

## Display and fleet

WebGL 2 is the primary renderer. A Canvas fallback remains for unsupported browsers. Backing dimensions follow display pixel density. The HUD stays native. Manual Low, Medium and High draw the world at full resolution within GPU allocation limits. Auto begins at Medium, steps down after two samples under 49 FPS and steps up after six at or above 58. It waits three samples after changing levels. Auto can lower scene scale to 80% then 60% after reaching Low. On narrow or short windows use Esc to access sound and graphics. Labels and HUD layout use CSS coordinates for aiming.

The existing ACES approximation, procedural noise, perturbed surface normals, material roughness, contact occlusion, Fresnel highlights and High bloom remain active. This pass changes exposure, grain-dependent terrain roughness, vehicle shading and glare. Material detail and occlusion are approximations. Shadows, depth haze and water reflections remain High features. No subsurface scattering is needed for these opaque assets.

[Editable Blender source](Fleet.blend) contains three side-by-side bodies. [The generator](build-fleet.py) exports [fleet.glb](expanded/fleet.glb) at a common origin before separating the editable objects. Rebuild with Blender 5.3.1 in background mode in a scratch copy. The script resets its Blender scene and rewrites both asset files. Running the game requires neither Blender nor a package install. The loader expects baked, indexed, uncompressed triangle geometry and the material names in the script. The near model switches to cheaper procedural geometry past 42 units. Wheels, flight actuators and turret remain animated independently. Distance transitions can be visible. The referenced starter pack was unavailable.

## Measurements

The [four new stills](evidence/compare.html) use the same fixed poses, light time and camera as stageNew0 through stageNew3. The new backing images are 1920 × 1080 at 1280 × 720 CSS and 150% scaling. The previous images were 1280 × 720. Browser checks also covered compact gameplay and settings at 640 × 360, the 800 × 540 HUD, chassis selection, audio unlock, mute, Auto and manual selection. Two tabs joined one CTF round with three bots and confirmed host and guest roles. This was loopback only.

For the [scripted render sample](evidence/speedFleet.json), run `node bench.mjs` and open [the local fixture](http://127.0.0.1:8599/bench?review=Fleet&speed). This overwrites the four new stills and timing file. The fixture animates four cars with a repeated turn and climb, measuring 6.5 seconds after 1.5 seconds warmup per preset. The source JSON records CSS viewport size. Each FPS value uses the mean interval between animation frames.

| Single-view preset | Previous WebGL FPS | Fleet FPS | Fleet p95 frame |
|---|---:|---:|---:|
| Medium | 58.5 | 59.6 | 17.0 ms |
| High | 50.7 | 55.6 | 33.2 ms |

Different GPU workloads, background activity and short runs limit comparison. These numbers cannot establish a speedup or guarantee 60 FPS on other laptops. An earlier overlapping game session yielded 49.3 FPS on High. The scripted renderer excludes audio and network processing.

## LAN transport

The interactive browser sends controls and receives state via the same host’s WebSocket at /stream. The host simulates at 40 Hz, coalesces queued button presses, serializes state once per tick and skips backlogged connections. Browsers with gzip stream support get a binary message containing private metadata followed by the compressed shared snapshot. Others get text. The browser keeps only the latest waiting snapshot during decompression. HTTP still handles setup, garage, join and leave. The former /play endpoint remains available to older tests and clients. Local prediction and remote smoothing remain visual only.

Run `node stream-load.mjs` for the compressed test. A worker runs the host. Twenty Node clients in a shared process turn, fly and fire with 25 ms input intervals. Measurements exclude a two-second warmup. A prior uncompressed run used the same movement schedule. Payload excludes transport headers and client inputs.

| Loopback test | Total updates | Host payload | p95 age of echoed input | Errors |
|---|---:|---:|---:|---:|
| [Plain JSON](evidence/stream-raw.json) | 16,003 | 84.8 Mbps | 43.3 ms | 0 |
| [Gzip](evidence/stream-load.json) | 16,002 | 16.4 Mbps | 87.5 ms | 0 |

All 20 moved and fired. Compressed game time advanced 20.000 s over 20.00035 s wall time. Echo age includes the input interval, simulation scheduling and load-generator queues. Twenty synchronous decoders shared one client event loop. It does not measure network-only latency. Bandwidth fell while this timing metric worsened. There is no demonstrated physical Wi-Fi latency improvement. Physical LAN, QR scanning, long sessions and twenty rendering PCs remain unverified.

## Regression coverage

[33 tests passed](evidence/upgrade-tests.txt). Additional cases cover GLB integrity, automatic quality thresholds, native sizes, socket authentication, wallet isolation, compressed and text frames, short input pulses, reconnects, edge separation, collision impulse and bot recovery. Bots sample progress over 36 ticks and can reverse, steer and climb when stalled. This can still fail in a crowd. Axis-aligned walls and circular horizontal vehicle envelopes remain approximate, particularly on slopes and in tight turns.
