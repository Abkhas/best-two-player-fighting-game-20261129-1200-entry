# EMBERFALL — two forge-spirits settle the last ingot

**make.fun best-two-player-fighting-game-20261129-1200** — "Make the best two-player fighting game". $100, FREE, top 50 paid, blind 4 rounds (r1 Mon 01:00 / r2 Mon 07:00 / r3 Mon 13:00 / final Mon 19:00 WIB).

## The game

A 3D arena fighter (Three.js, vendored as `game/vendor/three.min.js`) in the Foundry Courtyard at golden hour. Three forge-spirits, three opposite match-ups — pick your fighter on the character select screen (keys 1/2/3 or click; P2 is AI-picked from the other two):

- **BRASS** — a brass blacksmith golem. Slow, heavy, long hammer reach, high damage, slow recovery. Super: **MOLTEN SLAM** (leaping overhead, molten shockwave).
- **CINDER** — a cinder-fox spirit. Fast, short reach, dashes, quick jabs, low damage per hit. Super: **EMBER DASH** (multi-hit dash-through).
- **SPARK** — a firework-artificer wisp. Small, floating, bright yellow/gold. Keeps the range with **Ember Toss** (arcing fireball) and **Spark Trap** (a mine on the approach), escapes pressure with **Flicker Dash** (a short teleport away). Super: **FIREWORK FINALE** (a multi-hit firework burst).

Best-of-3 rounds, first to 2 takes the match. Meter builds on hits taken and dealt; spend it on a super or save it for the next round (meter carries between rounds). A parry timed within 6 frames is a **PERFECT PARRY** (+20 meter, opponent staggered). A whiffed heavy is punishable — the game shows **PUNISH** when it happens. Hit-stop on every connect, block flash, input buffer (8 frames), screen shake on heavy connects, spark bursts, damage numbers.

## Controls (two players, one keyboard)

Pick a fighter on the select screen (1/2/3 or click), then fight. P2 is AI-driven until a P2 key is pressed (then it becomes human).

- **P1** — A/D move, W jump, S dash, F jab, G heavy, H block, R super (full meter)
- **P2** — ←/→ move, ↑ jump, ↓ dash, `,` jab, `.` heavy, `/` block, Right Shift super
- SPARK's heavy is his special: **Ember Toss** (a fireball) when facing the opponent, **Spark Trap** (a mine) when moving away; his dash is the **Flicker** teleport. Mouse / Enter to start.

## The shots

- **01-cover** — the EMBER TOSS zoning moment of round 2 at 1–1: SPARK tosses a fireball mid-flight at BRASS, small spark at the mortar, both at ~70%, "EMBER TOSS" as the largest text, SPARK's meter full (SUPER READY).
- **02-select** — the roster proof: all 3 fighters on the stage (BRASS / CINDER / SPARK) above their stat cards — "CHOOSE YOUR FIGHTER", PWR/SPD/RNG bars, "PRESS 1/2/3 OR CLICK".
- **03-fight** — SPARK zoning: fireball + trap cone in play, CINDER dashing in with a trail, "READ THE RANGE / fireball + trap vs fox dash".
- **04-super** — SPARK's FIREWORK FINALE: three firework bursts around a staggered CINDER, "FIREWORK FINALE / SPARK spends the meter".

## Files

```
main.ts                  stdlib-only entrypoint, writes dossier.json via vendor buildDossier
vendor/makefun-game.ts   kit copy, unchanged (sha256 dc671875…)
game/
  index.html             opens in desktop Chrome, plays offline (no network request)
  vendor/three.min.js    Three.js r160 (UMD build, from unpkg)
  src/util.js            seeded RNG (mulberry32) + canvas texture painters
  src/fighters.js        BRASS / CINDER / SPARK builders (silhouette-first, outlined)
  src/stage.js           Foundry Courtyard (floor, wall, furnace, anvils, chains, sky)
  src/combat.js          fighter state machines, hitboxes, hit-stop, block/parry, meter, supers
  src/ai.js              spacing-aware AI (seeded, deterministic)
  src/render.js          renderer, camera, posing, sparks, shockwave, reach arc, shake
  src/ui.js              DOM HUD (health, timer, pips, meters, combo, callouts, menu)
  src/sound.js           WebAudio generated sounds (no audio files)
  src/input.js           keyboard (2 players) + mouse
  src/main.js            game loop, match flow, capture staging, record mode
capture.mjs              serves game/, headless-Chrome captures + record run
record.json              seeded AI-vs-AI match (seed 7): SPARK vs CINDER, CINDER wins 1-2, 47.2 s, 12 events
checks.json              8/8 PASS + known issues
screenshots/            01-cover, 02-select, 03-fight, 04-super (1280x800, each ≤256 KiB)
```

## Capture

`node capture.mjs --shots` — 4 staged screenshots (frozen states, deterministic per seed).
`node capture.mjs --record` — seeded AI-vs-AI match into `record.json`.
`node capture.mjs --shots --record` — both. Headless Chrome needs the Hatch WebGL
domain-policy flags (`--hatch-webgl-allowed-domains-file` + sha256) and serves the
game from `file://` (Chrome blocks 127.0.0.1 navigation in this environment).

## Run

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```

## Visual doctrine applied (character-model playbook §2)

- **Outline first:** every fighter part carries a 2–3 px dark outline (#2a1a12, never pure black) via an inverted-hull clone — the fighters read as drawn characters, not assembled primitives.
- **Silhouette-first:** BRASS is a bulky rectangle (wide shoulders + hammer), CINDER a slim dart (big ears + tail), SPARK a small gold ball with a mortar-tube spike; the black-blob test holds at 256×160 — three distinct fighters.
- **Per-material treatment:** brushed brass + rivets, teal fur + ember flecks, stone cracks + speckle, brick — never a flat colour fill.
- **Bright only:** golden-hour foundry, warm sky, furnace glow. Never a dark cover.
