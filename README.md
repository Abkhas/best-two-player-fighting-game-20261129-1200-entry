# TIDEFALL — two tide-spirits settle the last pearl

**make.fun best-two-player-fighting-game-20261129-1200** — "Make the best two-player fighting game". $100, FREE, top 50 paid, blind 4 rounds (r1 Mon 01:00 / r2 Mon 07:00 / r3 Mon 13:00 / final Mon 19:00 WIB).

## The game

A 3D arena fighter (Three.js, vendored as `game/vendor/three.min.js`) on the Tidepool Pier by day and the Coral Reef at dusk. Four tide-fighters, four opposite match-ups — pick your fighter on the character select screen (keys 1/2/3/4 or click; P2 is AI-picked from the other three):

- **REEF** — a coral golem. Slow, heavy, long club reach, high damage, slow recovery. Super: **CORAL QUAKE** (leaping overhead, coral shockwave).
- **UNDINE** — a wave-serpent. Fast, short reach, dashes, quick jabs, low damage per hit. Super: **TIDAL DASH** (multi-hit dash-through).
- **TIDE** — a tide-mage. Hovers, keeps the range with **Bubble Toss** (arcing bubble) and **Tide Pool** (a pool on the approach), escapes pressure with **Tide Slip** (a short teleport away). Super: **HIGH TIDE** (a multi-hit tide burst).
- **STORM** — a storm-bird grappler. Tanky (130 health), long talon reach, command grab. Super: **STORMBREAK** (wing-whirl shockwave).

Best-of-3 rounds, first to 2 takes the match. Meter builds on hits taken and dealt; spend it on a super or save it for the next round (meter carries between rounds). A parry timed within 6 frames is a **PERFECT PARRY** (+20 meter, opponent staggered). A whiffed heavy is punishable — the game shows **PUNISH** when it happens. Hit-stop on every connect, block flash, input buffer (8 frames), screen shake on heavy connects, splash bursts, damage numbers. Blocking drains **GUARD** — an empty guard is a **GUARD BREAK** (the victim is opened up). Clean hits build **HEAT** (+8% damage per hit, max +40%); taking a hit resets it. **SURGE** builds on hits and spends on a 5-second ×1.5 damage burst. The **TRAINING LAB** (key T on the select screen) is a live lab: hitbox overlay, combo trials, input display, move info with on-block numbers, damage scaling.

## Controls (two players, one keyboard)

Pick a fighter on the select screen (1/2/3/4 or click), then fight. P2 is AI-driven until a P2 key is pressed (then it becomes human).

- **P1** — A/D move, W jump, S dash, F jab, G heavy, H block, R super (full meter)
- **P2** — ←/→ move, ↑ jump, ↓ dash, `,` jab, `.` heavy, `/` block, Right Shift super
- TIDE's heavy is her special: **Bubble Toss** (a bubble) when facing the opponent, **Tide Pool** (a pool) when moving away; her dash is the **Tide Slip** teleport. STORM's heavy is the **Talon Snatch** command grab. Mouse / Enter to start.

## The shots

- **01-cover** — STORM lands STORMBREAK as the KO blow in the deciding round 3 at 1–1: REEF downed, wing arc + shockwave, splash bursts, "STORMBREAK / STORM ends the reef", damage "22", compact "K.O. / STORM WINS" chip top-right.
- **02-select** — the roster proof: all 4 fighters on the stage (REEF / UNDINE / TIDE / STORM) above their stat cards — "CHOOSE YOUR FIGHTER", per-move frame tables (S/A/R · DMG · RNG · BLK), PWR/SPD/RNG bars, stage pick (TIDEPOOL PIER / CORAL REEF), match-up notes, HEAT + guard-break notes.
- **03-fight** — a LIVE training session: STORM vs UNDINE on CORAL REEF, frozen on a real guard break — hitbox overlay, combo trials, input display, move info, surge meters, damage scaling, all real from the run.
- **04-winner** — the winner screen of a real seeded match (STORM vs UNDINE): the winner stands left, the loser right, the stats table in the middle — real match stats, not staged numbers.

## Files

```
main.ts                  stdlib-only entrypoint, writes dossier.json via vendor buildDossier
vendor/makefun-game.ts   kit copy, unchanged (sha256 dc671875…)
game/
  index.html             opens in desktop Chrome, plays offline (no network request)
  vendor/three.min.js    Three.js r160 (UMD build, from unpkg)
  src/util.js            seeded RNG (mulberry32) + canvas texture painters
  src/fighters.js        REEF / UNDINE / TIDE / STORM builders (silhouette-first, outlined)
  src/stage.js           Tidepool Pier (day) + Coral Reef (dusk) arenas
  src/combat.js          fighter state machines, hitboxes, hit-stop, block/parry, meter, supers,
                         guard break, HEAT, surge, combo trials
  src/ai.js              spacing-aware AI (seeded, deterministic)
  src/render.js          renderer, camera, posing, splashes, shockwave, reach arc, shake
  src/ui.js              DOM HUD (health, timer, pips, meters, combo, callouts, menu,
                         select screen, training lab, winner screen)
  src/sound.js           WebAudio generated sounds (no audio files)
  src/input.js           keyboard (2 players) + mouse
  src/main.js            game loop, match flow, capture staging, record mode
capture.mjs              serves game/, headless-Chrome captures + record run
record.json              seeded AI-vs-AI match (seed 7): STORM vs UNDINE
checks.json              8/8 PASS + known issues
screenshots/            01-cover, 02-select, 03-fight, 04-winner (1280x800, each ≤256 KiB)
```

## Capture

`node capture.mjs --shots` — 4 screenshots (2 staged, 2 live, deterministic per seed).
`node capture.mjs --record` — seeded AI-vs-AI match into `record.json`.
`node capture.mjs --shots --record` — both. Headless Chrome needs the Hatch WebGL
domain-policy flags (`--hatch-webgl-allowed-domains-file` + sha256) and serves the
game from `file://` (Chrome blocks 127.0.0.1 navigation in this environment).

## Run

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```

## Visual doctrine applied (character-model playbook §2)

- **Outline first:** every fighter part carries a 2–3 px dark outline (#0e1a2a, never pure black) via an inverted-hull clone — the fighters read as drawn characters, not assembled primitives.
- **Silhouette-first:** REEF is a broad coral sphere (coral branches + club), UNDINE a tapering serpent S-curve (fin crest + tail), TIDE a big cone robe (floating hood + staff), STORM a swept wing-bird (beak + wings + talons); the black-blob test holds at 256×160 — four distinct fighters, never two alike. The cover pairs the two most distinct: STORM vs REEF.
- **Per-material treatment:** coral branches + polyp dots, scale arcs + foam flecks, wave lines + foam, feather streaks + lightning flecks, weathered pier planks, sand + coral rubble — never a flat colour fill.
- **Cool palette:** deep teal, aqua, foam white, coral accent; gold stays only as the highlight colour (K.O. stamp, callouts, meter-ready, parry ring, HEAT chip).
