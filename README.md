# Veylburn Circuit

An original flying-car arena game built with JavaScript and procedural 3D graphics. See [asset provenance and name search](PROVENANCE.md). See [research and limitations](RESEARCH.md). No assets or executable code from the reference game are included.

The live expanded test instance uses [port 8181](http://127.0.0.1:8181). The earlier 8080 MVP is separate. New launches load the expanded client and server together. Each process snapshots its browser assets at startup. Restart that process after editing. Run one expanded host per profile file to avoid concurrent writes.

## Launch

Use PowerShell in this folder. Node 22 was already installed on the development machine. No package install or build step.

- For this computer only, run `node server.mjs` and open [the local game](http://127.0.0.1:8080). Use two tabs or two desktop browsers to test. Opening index.html directly cannot start the server.
- For a trusted private LAN only, stop the local copy with Ctrl+C in its terminal or extract the ZIP to a separate folder and choose a free port with `$env:PORT=8282`. Run `node server.mjs --lan`. This explicitly listens on **all IPv4 interfaces**, including virtual adapters. Join first on the host, then give friends the printed http address matching your shared network. Each guest opens that address in a desktop browser. Loopback addresses only work on the host.
- No firewall changes are automated. If Windows or a managed network blocks inbound TCP on the chosen port, external play needs your own approval or your administrator's authorization for Node on that private LAN. Public access and router port forwarding are unnecessary. Guest Wi-Fi may isolate devices. Leave existing policies in place if unsure. Anyone who can reach the server can join. HTTP is unencrypted, with no sign-in or lobby password. Stop the process after play.
- If 8080 times out despite a startup message, check the terminal and try the server in an ordinary desktop terminal. A restricted execution sandbox held the socket but denied loopback during development. If the port is occupied, choose a free port and use that same port in the browser.

## Party flow

Choose a callsign and loadout, then Enter Arena. First connected pilot hosts. The host can set map, mode, score target and 0–9 bots. Start New Round resets everyone's scores. Resume keeps the live match. Esc opens settings without pausing. Leave to change gear. Hosting transfers to the next human when the host leaves. Reloading rejoins as a new player. Idle connections expire after 15 seconds without a request. Browsers may suspend background tabs.

| Input | Action |
|---|---|
| WASD | Accelerate, steer and reverse |
| Space | Lift, double-tap to latch, tap again to release |
| Ctrl or B | Brake or hold altitude in air. Use B to avoid browser shortcuts such as Ctrl+W |
| Mouse and left click | Aim and fire selected gun. Red lock with Missile launcher equipped |
| E and 1 / 2 | Fire other gun and select active slot respectively |
| Shift | Scope, same latch as flight |
| M | Use selected item. Ground required for mines |
| R | Release grapple |
| Tab | Standings and round credits |

Green stations repair half missing HP. Gold pads boost speed. Radar is heading-relative. Fly over cover. In Deathmatch everyone can damage one another, including informal allies. Team Deathmatch counts team kills against opponents. In Capture the Flag, fly low through the enemy flag and return to your base. Carriers cannot fire. Death or disconnect drops the flag on the ground. Attackers can pick it up and defenders can return it by contact. The white radar dot marks the flag. Timed matches last five minutes or until the score goal, then restart after eight seconds. Freeplay is untimed and unscored.


## Equipment and progression

- Open rounds give everyone all equipment at base stats. Career rounds enforce ownership. Unowned selections fall back to starter gear. Earn credits in either ruleset outside Freeplay. Leave to shop and rejoin. Rank advances every 500 earned credits.
- Each browser profile begins with 1000 credits. Unlocks and wallet persist in profiles.json on the host. A private key in browser local storage identifies your garage for that specific address and port. Clearing storage or changing origins loses access. Tabs on the same origin share a wallet. Save writes run approximately once per second. Keep the host file private and backed up. This is a casual trusted-party system with no password recovery or anti-farming enforcement.
- KOs pay 35 times your streak multiplier. Kills increase it by 0.3 and assists by 0.1 to a maximum of 2. Damage shares determine assist rewards. Team Deathmatch awards 100 for first blood and 50 to the top scorer per side. Wins pay 30 and captures 100. Match earnings cap at 700 per pilot session. A six-kill run automatically activates 12 seconds of supporting shots.
- Five primary and six secondary options include rapid fire, spread, short-range flame, charged laser, missiles with aim lock, grenades, EMP, a single grappling tether and precision shots. Hold the laser for 1.1 s. The grapple pulls you toward terrain or another vehicle. Damage or death resets the hook. Most purchased guns support three consecutive 5% damage steps costing 150, 300 and 450 credits. EMP upgrades increase stun duration by 5% per tier.
- Three chassis, four bodykit choices, five armor choices and five item choices. Slipstream gives +12% speed, +10% agility and +15% damage taken. Mend plating reduces incoming damage 35% and restores 1% maximum HP per second after five seconds without damage. Shock plating resists stun and concussion. Hydrofoil removes water drag. Prow cutter deals speed-dependent damage to enemies directly ahead.
- Sunbreak Basin has rolling terrain and palms. Polar Relay has flat sight lines and long barriers. Ember Works favors short passes between industrial structures. Tidecross has water drag and three crossings. Split Mesa has tall canyon walls. Neon Dubai is a much larger original procedural cyberpunk sand-arena city (580x580, 112-unit ceiling) on a real heightfield — park hills, creek valley, lakes, twin palm islands with fronds/crescents and sail-hotel causeways, marina basins, beaches, dune districts and an enclosing sandstone arena wall with neon gates. Iconic original architecture: buttressed needle spire over a fountain plaza with arena pillars/grandstands, giant hollow frame towers, twin twisted towers, sail towers, dome with minarets, wind-tower souk old town and airport control towers, all with district-coherent facades (lobbies/doors, floor slabs, neon-lit window grids, holographic billboards, balconies, rooftop detail). Roads: highway canyon, avenues, cross highways, elevated ring + diagonal expressways, eye bridges and an elevated metro with stations and a moving train, with neon lane lines and light trails. Neon Chongqing is a second large original procedural cyberpunk mountain city (580x580, 142-unit ceiling): drastic terraced elevation with high-rise clusters seated at wildly different base heights, two converging rivers around a central confluence arena, an east/west bay with port cranes and docks, arch/suspension/double-deck bridges, sky bridges between towers, a monorail loop through buildings, cable cars, switchback cliff roads, stair terraces, stacked cliffside terrace districts and pagoda old town, with finer facade resolution (mullions, AC units, balcony rails, vertical neon signs) and river mist. All modes run on all seven.
- Joining unlocks audio. Top-right volume and mute control the engine, flight, local firing, damage and nearby blast sounds. Hidden tabs and disconnects clear queued sounds. Catch-up is limited to eight cues per gun per snapshot to avoid replaying a long backlog. No soundtrack.

## Verification and current limits

Run `node --test game.test.mjs systems.test.mjs` in a desktop terminal with loopback access. The tests use temporary servers and temporary test profiles. Test coverage includes shared movement, host rights and transfer, 20-seat admission, bot simulation on every arena and mode, CTF drops, grappling, assists, reloads, armor, EMP, progression, motion damping and audio scheduling. The engine runs at a nominal 40 ticks per second and browsers poll at roughly 30 Hz subject to latency.

The user verified two desktop Chrome clients, visible bots, driving, damage and a respawn countdown on the MVP. Expanded browser checks covered two concurrent sessions, Open and Career loadouts, Freeplay, CTF flight, mute, volume, rejoining and sustained fire. The browser displayed Audio ready after decoding. Timed audio checks used a simulated Web Audio clock, including four shots across a reload and clearing stale playback. System speaker output and end-to-end acoustic latency were not measured.

Short 1280×720 browser samples showed 41–46 FPS in a three-bot flag match and 19–24 FPS with two local tabs around a menu and round switch. These are spot checks, not sustained benchmarks. Physical LAN, 20-player throughput and long-session reliability are unverified.

This is an original playable arena game. Simplifications include a 48-unit flight ceiling (112 on Neon Dubai, 142 on Neon Chongqing), visual banking instead of full rigid-body dynamics, no vehicle collision physics beyond the cutter, simple bot steering, and mouse aim assistance. Bots can stick on structures. Labels, terrain, tires and particles may overlap through cover because the software renderer uses depth sorting. Profiles lack competitive protections. On-foot play, world editing, a full historical shop and legacy maps are outside this build.


