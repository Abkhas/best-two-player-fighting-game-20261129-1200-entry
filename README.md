# EMBERFALL — two forge-spirits settle the last ingot

**make.fun best-two-player-fighting-game-20261129-1200** — "Make the best two-player fighting game". $100, FREE, top 50 paid, blind 4 rounds (r1 Mon 01:00 / r2 Mon 07:00 / r3 Mon 13:00 / final Mon 19:00 WIB).

## The game

A 3D arena fighter (Three.js, vendored as `game/vendor/three.min.js`) in the Foundry Courtyard at golden hour. Two forge-spirits, two opposite match-ups:

- **BRASS** — a brass blacksmith golem. Slow, heavy, long hammer reach, high damage, slow recovery. Super: **MOLTEN SLAM** (leaping overhead, molten shockwave).
- **CINDER** — a cinder-fox spirit. Fast, short reach, dashes, quick jabs, low damage per hit. Super: **EMBER DASH** (multi-hit dash-through).

Best-of-3 rounds, first to 2 takes the match. Meter builds on hits taken and dealt; spend it on a super or save it for the next round (meter carries between rounds). A parry timed within 6 frames is a **PERFECT PARRY** (+20 meter, opponent staggered). A whiffed heavy is punishable — the game shows **PUNISH** when it happens. Hit-stop on every connect, block flash, input buffer (8 frames), screen shake on heavy connects, spark bursts, damage numbers.

## Controls (two players, one keyboard)

- **P1 · BRASS** — A/D move, W jump, S dash, F jab, G heavy, H block, R super (full meter)
- **P2 · CINDER** — ←/→ move, ↑ jump, ↓ dash, `,` jab, `.` heavy, `/` block, Right Shift super
- Mouse / Enter to start. P2 is AI-driven until a P2 key is pressed (then it becomes human).

## The shots

- **01-cover** — the KO counter-hit moment of round 2 at 1–1: BRASS's hammer connects with CINDER's guard, spark burst, CINDER's health chunked to ~30%, "COUNTER HIT ×4 · PUNISH" as the largest text, BRASS's meter full (SUPER READY).
- **02-footsies** — the neutral game: BRASS's hammer reach arc drawn, CINDER mid-dash with a trail, "READ THE RANGE".
- **03-parry** — CINDER's PERFECT PARRY: gold ring at the guard, "PERFECT PARRY +20", BRASS staggered.
- **04-super** — BRASS's MOLTEN SLAM: leaping overhead, shockwave ring, CINDER knocked down.

## Files

```
main.ts                  stdlib-only entrypoint, writes dossier.json via vendor buildDossier
vendor/makefun-game.ts   kit copy, unchanged (sha256 dc671875…)
game/
  index.html             opens in desktop Chrome, plays offline (no network request)
  vendor/three.min.js    Three.js r160 (UMD build, from unpkg)
  src/util.js            seeded RNG (mulberry32) + canvas texture painters
  src/fighters.js        BRASS / CINDER builders (silhouette-first, outlined)
  src/stage.js           Foundry Courtyard (floor, wall, furnace, anvils, chains, sky)
  src/combat.js          fighter state machines, hitboxes, hit-stop, block/parry, meter, supers
  src/ai.js              spacing-aware AI (seeded, deterministic)
  src/render.js          renderer, camera, posing, sparks, shockwave, reach arc, shake
  src/ui.js              DOM HUD (health, timer, pips, meters, combo, callouts, menu)
  src/sound.js           WebAudio generated sounds (no audio files)
  src/input.js           keyboard (2 players) + mouse
  src/main.js            game loop, match flow, capture staging, record mode
capture.mjs              serves game/, headless-Chrome captures + record run
record.json              seeded AI-vs-AI match (seed 7): CINDER wins 0-2, 27.7 s, 21 events
checks.json              8/8 PASS + known issues
screenshots/            01-cover, 02-footsies, 03-parry, 04-super (1280x800, each ≤256 KiB)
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
- **Silhouette-first:** BRASS is a bulky rectangle (wide shoulders + hammer), CINDER a slim dart (big ears + tail); the black-blob test holds at 256×160.
- **Per-material treatment:** brushed brass + rivets, teal fur + ember flecks, stone cracks + speckle, brick — never a flat colour fill.
- **Bright only:** golden-hour foundry, warm sky, furnace glow. Never a dark cover.
