# Veylburn Circuit flight study

Historical measurements from the prior lab. The current [upgrade report](UPGRADE.md) supersedes these figures. The slider now compares the prior lab with the Blender release.

[Drag the divider in four matched views](evidence/compare.html) or open the individual PNGs. The fifth option isolates the intermediate exhaust occlusion problem. All pictures are renders from the lab.

## Reference boundaries

I inspected the [Battle Island image](https://carbontechsoftware.fandom.com/wiki/Battle_Island) and the [Sprinter Bodykit reference page](https://carbontechsoftware.fandom.com/wiki/Sprinter_Bodykit). The airborne image shows a compact coupe seen from behind, outboard wheels, bright warm thrust, a conspicuous roof gun and layered green hills fading into a light horizon. A public preview for [Marvin’s video](https://www.youtube.com/watch?v=EKuT4290b1I) showed separated spans and multiple downward plumes. I could only check stills and previews. Embedded playback failed with error 153. Continuous motion, frame timing and camera parameters could not be measured. Strong banks and following-camera motion in Marvin’s footage and the coastal flight, palms, timer and radar around 2 minutes in [Nico’s video](https://www.youtube.com/watch?v=4J3cI5HTKaA) are user observations.

All mesh sections, vehicle proportions, light shapes, turbine design, industrial buildings, vegetation, terrain, trajectories, spring rates and animation curves were authored for this game. No tracing, game files, video frames or external textures are used. See [provenance and name caveats](PROVENANCE.md) and the [earlier survey](RESEARCH.md). No claim of historical accuracy or legal clearance.

## What changed

- Shaped fenders, separate cockpit glass and bodywork, rear diffuser, blade lights, spoiler, articulated tires and spinning hub fans. Roof weapon turns with replicated aim and recoils as ammunition falls. Round and respawn resets discard old spring state.
- Steering banks the airframe. The camera lags the shortest heading arc, changes framing with altitude, widens slightly at speed and shortens when cover blocks it. Wheels unfold over time and compress on landing. Physical steering and collision remain server-controlled.
- Depth-tested, additive jet ribbons flicker and stretch with boost. Fast turns generate dust and Tidecross produces spray. Rotating pickups, directional shots, burst fragments, stronger material differentiation, lower tire noise, cloud layers, palms, ridgelines, outpost vents and crossing fascia replace the earlier simpler presentation.
- Static geometry stays in a GPU buffer. Far vehicles switch to a simpler silhouette. The prior shader pipeline includes procedural texture detail, tangent perturbations, roughness, approximate contact occlusion, Fresnel, ACES approximation and sRGB conversion. High adds filtered directional shadows, integrated dust haze, bloom and a half-resolution planar reflection at Tidecross. No translucent solid props warrant subsurface scattering. Sky water beyond the play area is a backdrop.

## Reproducing the checks

Use the commands in [README](README.md). All 28 [tests](evidence/tests.txt) passed, including deployment, compression, wraparound banking at three frame rates, recoil, collision clearance, CTF drops and firing restrictions, garage restart, sound scheduling across reload and stale audio on mute, visibility and rejoin. Audio scheduling uses a simulated clock. Browser join reported audio ready with mute enabled. Speaker fidelity and latency were not measured.

Run `node bench.mjs` on loopback only. Open `http://127.0.0.1:8599/bench?review=Old&speed` then change Old to Fleet. Wait for each report before navigating. This rewrites corresponding captures in evidence. The fixed-camera pass composites the game and HUD canvases at 1280 × 720, High, fixed light time, pose and lens. Scene 0 is the menu display without its form. Scene 1 is ground travel, 2 is Tidecross flight and 3 is Sunbreak flight. Live camera changes are excluded from the stills. Old uses the frozen prior WebGL modules under previous. Body is the intermediate vehicle stage. The earlier stage0 through stage10 series covers the preceding Canvas-to-WebGL upgrade.

Single-view scripted flight used four cars, a sinusoidal heading and altitude, an 8-second interval per preset and 1.5 seconds of warmup. Frame rate is the reciprocal of mean animation-frame interval. This is a short observation on one shared PC without controlled background load. It cannot isolate a causal speedup.

| In-app 1280 × 720 | Previous FPS | Revised FPS | Revised p95 frame |
|---|---:|---:|---:|
| Medium | 42.2 | 58.5 | 17.0 ms |
| High | 42.3 | 50.7 | 33.5 ms |

For concurrent browsers use `/bench?name=desktop` in Chrome and `/bench?name=inapp` in the in-app browser at the same benchmark address. Both drive and shoot on Tidecross against three bots. Each preset gets 2 seconds of warmup and 10 seconds sampled. Both clients saw two humans throughout the recorded final frames with zero request errors. The earlier desktop run lost its partner and was discarded. The older Canvas baseline is from a different run and predates the prior WebGL renderer.

| Same PC | Earlier Canvas FPS | Low | Medium | High |
|---|---:|---:|---:|---:|
| Desktop Chrome 1280 × 585 | 47.7 | 58.9 | 57.8 | 49.8 |
| In-app 1280 × 720 | 32.4 | 39.2 | 38.1 | 29.1 |

The scripted pair uses ordinary full snapshots and Motion interpolation. It omits sound and interactive local prediction. Separately I joined the playable loopback build solo with three CTF bots, joined a second tab, confirmed host and guest roles and five total pilots, and left both sessions. Both tabs showed about 33 FPS in a simultaneous Medium spot check. Consistent 60 FPS remains unproven.

## Host load and limits

Run `node load.mjs evidence/flight-load`. A worker runs the real server on a temporary loopback port. Full HTTP clients turn, fly and fire, waiting 32 ms after each response. Measure after 2 seconds for roughly 20 seconds, sampling the first pilot’s game time against request midpoint wall time. The revised scheduler preserves fractional tick time and bounds catch-up physics after stalls. A previous baseline lost roughly 7.7 seconds under 20-client load. The original anecdote alone did not establish this.

| Clients | Wall seconds | Game seconds | p95 request | Errors |
|---:|---:|---:|---:|---:|
| 1 | 19.918 | 19.925 | 22.34 ms | 0 |
| 2 | 19.977 | 19.975 | 21.05 ms | 0 |
| 20 | 19.898 | 19.925 | 52.39 ms | 0 |

All 20 moved and fired. 5,906 measured requests, peak 222 projectiles, maximum observed clock deviation 46 ms. This checks host throughput only. Physical LAN, QR scanning on a separate device, 20 rendering laptops, long sessions and other GPUs remain unverified.

Vehicle separation uses conservative horizontal envelopes with a height cutoff. Tight groups can jitter or stop early. Banked trim can clip slopes. Dust uses projected sprites, so it can overlap objects. Distant detail transitions can pop. The cannon uses one shared visual mount and clamps pitch to avoid clipping. Weapon simulation originates at the car. Bots can get stuck. Foliage is decorative. The horizon, ambient shading, reflections and turbulence are approximations. No on-foot mode or mobile driving controls.
