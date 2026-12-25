# Veylburn Circuit

An original flying-car arena game built with JavaScript and procedural 3D graphics. See [asset provenance and name search](PROVENANCE.md). See [research and limitations](RESEARCH.md). No assets or executable code from the reference game are included.

![Kestrel banking over Sunbreak Basin](evidence/stageFleet3.png)

[See the WebSocket and Blender test report](UPGRADE.md) · [Editable chassis](Fleet.blend)

[Compare the four camera views](evidence/compare.html) after extraction. [Visual research, methods and measurements](FLIGHT.md). This isolated build uses its own save file and does not require either earlier host.

## Launch

1. Use the existing Node 22 runtime on the host PC. Open PowerShell in the extracted folder containing server.mjs. No dependency installation or build is needed.
2. For solo play run `node server.mjs` and open [the local game](http://127.0.0.1:8585/). If the lab is already running there, use the link directly. Join and start a round with bots.
3. For a party use a fresh extraction with its own save. On trusted private Wi-Fi run `$env:PORT=8484` in that terminal, then `node server.mjs --lan`. Keep the terminal open. This listens on all IPv4 interfaces including virtual adapters. Use [the host page](http://127.0.0.1:8484/) on that PC and enter first.
4. Expand Invite over Wi-Fi in match settings. Pick the printed address matching the shared Wi-Fi. Others can scan the local QR or type the full address on their own computers, for example `http://192.168.1.25:8484/` with your actual host address. Guests need keyboard and mouse. No sign-in. A phone can open the link but there are no touch driving controls.
5. Set bots and rules, then start the round. Stop this instance with Ctrl+C in its own terminal after play. The server loads client files at startup. Never run two processes against the same garage file.

Anyone with access can join. HTTP is unencrypted. If guest isolation or inbound TCP policy blocks access, any exception for Node or this private network needs your or your administrator’s approval. No firewall or router changes are automated. Do not forward ports.

## Party flow

Choose a callsign and loadout, then Enter Arena. First connected pilot hosts. The host can set map, mode, score target and 0–9 bots. Start New Round resets everyone's scores. Resume keeps the live match. Esc opens settings without pausing. Leave to change gear. Hosting transfers to the next human when the host leaves. Reloading rejoins as a new player. Idle connections expire after 15 seconds without a request. Browsers may suspend background tabs.

| Input | Action |
|---|---|
| WASD | Accelerate, steer and reverse |
| Space | Lift, double-tap to lock current altitude, tap again to release |
| Ctrl or B | Brake or hold altitude in air. Use B to avoid browser shortcuts such as Ctrl+W |
| Mouse and left click | Aim and fire selected gun. Red lock with Missile launcher equipped |
| E and 1 / 2 | Fire other gun and select active slot respectively |
| Shift | Scope, same latch as flight |
| M | Use selected item. Ground required for mines |
| G | Bail out, drop any flag and redeploy after four seconds |
| R | Release grapple |
| Tab | Standings and round credits |

Green stations repair half missing HP. Gold pads boost speed. Radar is heading-relative. Fly over cover. In Deathmatch everyone can damage one another, including informal allies. Team Deathmatch counts team kills against opponents. In Capture the Flag, fly low through the enemy flag and return to your base. Carriers cannot fire. Death or disconnect drops the flag on the ground. Attackers can pick it up and defenders can return it by contact. The white radar dot marks the flag. Timed matches last five minutes or until the score goal, then restart after eight seconds. Freeplay is untimed and unscored.


## Equipment and progression

- Open rounds give everyone all equipment at base stats. Career rounds enforce ownership. Unowned selections fall back to starter gear. Earn credits in either ruleset outside Freeplay. Leave to shop and rejoin. Rank advances every 500 earned credits.
- Each browser profile begins with 1000 credits. Unlocks and wallet persist in profiles-PORT.json (for example profiles-8585.json) on the host. A private key in browser local storage identifies your garage for that specific address and port. Clearing storage or changing origins loses access. Tabs on the same origin share a wallet. Save writes run approximately once per second. Keep the host file private and backed up. This is a casual trusted-party system with no password recovery or anti-farming enforcement.
- KOs pay 35 times your streak multiplier. Kills increase it by 0.3 and assists by 0.1 to a maximum of 2. Damage shares determine assist rewards. Team Deathmatch awards 100 for first blood and 50 to the top scorer per side. Wins pay 30 and captures 100. Match earnings cap at 700 per pilot session. A six-kill run automatically activates 12 seconds of supporting shots.
- Five primary and six secondary options include rapid fire, spread, short-range flame, charged laser, missiles with aim lock, grenades, EMP, a single grappling tether and precision shots. Hold the laser for 1.1 s. The grapple pulls you toward terrain or another vehicle. Damage or death resets the hook. Most purchased guns support three consecutive 5% damage steps costing 150, 300 and 450 credits. EMP upgrades increase stun duration by 5% per tier.
- Three chassis, four bodykit choices, five armor choices and five item choices. Slipstream gives +12% speed, +10% agility and +15% damage taken. Mend plating reduces incoming damage 35% and restores 1% maximum HP per second after five seconds without damage. Shock plating resists stun and concussion. Hydrofoil removes water drag. Prow cutter deals speed-dependent damage to enemies directly ahead.
- Sunbreak Basin has rolling terrain and palms. Polar Relay has flat sight lines and long barriers. Ember Works favors short passes between industrial structures. Tidecross has water drag and three crossings. Split Mesa has tall canyon walls. All modes run on all five.
- Joining unlocks audio. Volume and mute (under Esc on small screens) control the engine, flight, local firing, damage and nearby blast sounds. Hidden tabs and disconnects clear queued sounds. Catch-up is limited to eight cues per gun per snapshot to avoid replaying a long backlog. No soundtrack.

![Tidecross approach](evidence/stageFleet2.png)

## Verification

Run `node --test game.test.mjs systems.test.mjs lan.test.mjs motion.test.mjs upgrade.test.mjs` with loopback access. See the [current report](UPGRADE.md) for results and limits. Auto starts at native Medium and adjusts to frame times. Manual presets keep native resolution. High adds shadow maps, haze, glow and Tidecross reflections. WebGL 2 is recommended. The Canvas fallback has limited shading and sorting artifacts.
