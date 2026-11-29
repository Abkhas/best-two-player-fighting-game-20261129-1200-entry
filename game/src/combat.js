// EMBERFALL — combat.js. Pure scalar simulation (no THREE dependency):
// fighter state machines, hitboxes, hit-stop, block/parry, meter, supers,
// round/match flow. Emits fx events (sparks, damage numbers, callouts) into
// ctx.fx for the renderer/UI to draw.
(function () {
  'use strict';
  var DEFS = window.EMBER.fighters.DEFS;
  var ATTACK_STATES = window.EMBER.fighters.ATTACK_STATES;
  var moveFor = window.EMBER.fighters.moveFor;
  var clamp = window.EMBER.util.clamp;

  var ARENA_MIN = -5.2, ARENA_MAX = 5.2;
  var PUSH = 0.32; // body push distance
  var SUPER_NAMES = { BRASS: 'MOLTEN SLAM', CINDER: 'EMBER DASH', SPARK: 'FIREWORK FINALE', VEXA: 'IRON MAELSTROM' };
  // Perfect parry: the attacker is staggered 30 frames — that is the real
  // punish window, so the advantage shown is +30 ADV (not invented).
  var PARRY_ADV = 30;
  // Guard: 100 points, lost 2-for-1 with blocked damage (v11 — was 1-for-1,
  // see hurt()), refills when not blocking. Empty guard = guard break
  // (45f stagger, guard back to 50).
  // v11: refill 0.4 -> 0.15 per frame (~11 s from empty to full, not ~4 s).
  // At 0.4 the guard refilled 24/s — faster than the AI's blocked-hit
  // rate, so the guard break could NEVER trigger in AI play (0 breaks in
  // the v7/v8/v9/v10 records, 0 blocks in v10): a core system that never
  // fires is a dead system. At 0.15 a sustained blocking dummy still
  // breaks (blocked hits drain 5-15 each, ~1/s), but a player who stops
  // blocking recovers in ~11 s. The break is now a real, reachable system.
  var GUARD_MAX = 100, GUARD_REFILL = 0.15, GUARD_BREAK_STAGGER = 45, GUARD_AFTER_BREAK = 50;
  // v11 "HEAT": clean-offense streak. Each landed hit (without taking one)
  // builds +1 HEAT (cap 5); each HEAT is +8% damage on the NEXT hit
  // (max +40%, x1.40). Taking a hit — or having your guard broken — resets
  // HEAT to 0. It is a rhythm the player can learn ("don't get hit, keep
  // the heat") and it reads on the sheet as HEAT xN +P% next to the damage.
  // It stacks on top of the v8 combo scaling (0.85 per combo hit) and the
  // surge buff (x1.5): the next-hit multiplier is 0.85^combo x heatMult.
  var COMBO_SCALE = 0.85, SURGE_MAX = 100, SURGE_GAIN_HIT = 8, SURGE_GAIN_TAKEN = 4, SURGE_BUFF_FRAMES = 300, SURGE_MULT = 1.5;
  var HEAT_MAX = 5, HEAT_STEP = 0.08;

  function createFighter(defKey, x, facing) {
    var d = DEFS[defKey];
    var maxHp = d.health || 100;
    return {
      defKey: defKey, def: d, x: x, y: 0, vy: 0, facing: facing,
      state: 'idle', stateT: 0, health: maxHp, maxHealth: maxHp, meter: 0, roundsWon: 0,
      blocking: false, parryT: 0, hitId: 0, lastHitBy: -1,
      combo: 0, comboT: 0, counterHits: 0, parries: 0, supersUsed: 0,
      // match stats for the winner screen (cumulative across rounds):
      // blocks = blows blocked (chip 1 each), damageTaken = health lost to
      // hits + chip — the opponent's damage DEALT is this fighter's taken.
      blocks: 0, damageTaken: 0,
      // v7 "DEFENSE": guard meter + per-move usage (for the record).
      guard: GUARD_MAX, guardBreaks: 0, movesUsed: {}, moveLogged: {},
      // v8 "TRAINING": surge meter (0-100) + surge buff frames left +
      // damage dealt this round (for the "DMG · next ×" training readout).
      // v11 HEAT: clean-offense streak (see HEAT_STEP above).
      surge: 0, surgeBuff: 0, surgeBursts: 0, dmgTotal: 0, heat: 0, heatMax: 0,
      walkPhase: 0, flashT: 0, staggerT: 0, koT: 0,
      flickerCd: 0, specialDone: false, superHits: 0,
    };
  }

  // Directional move key: forward+jab/heavy = the fwd variant, back+jab/heavy
  // = the back variant, neutral = the base move. Forward is toward the
  // opponent (relative to facing), back is away from them.
  function moveKey(f, input, base) {
    var fwd = (f.facing === 1 && input.right) || (f.facing === -1 && input.left);
    var back = (f.facing === 1 && input.left) || (f.facing === -1 && input.right);
    if (base === 'jab') return fwd ? 'fwdJab' : back ? 'backJab' : 'jab';
    return fwd ? 'fwdHeavy' : back ? 'backHeavy' : 'heavy';
  }

  function startAttack(f, kind) {
    var d = f.def;
    f.state = kind;
    f.stateT = 0;
    f.lastHitBy = -1;
    f.hitId++;
    f.specialDone = false;
    f.superHits = 0;
    f.movesUsed[kind] = (f.movesUsed[kind] || 0) + 1;
  }

  function hurt(f, dmg, ctx, opts) {
    opts = opts || {};
    if (f.state === 'ko') return;
    // parry window: first 6 frames of block
    if (f.blocking && f.parryT > 0 && !opts.unblockable) {
      f.parries++;
      // v10: the damage number is short and punchy ('PERFECT PARRY!') —
      // the +20 meter / +30 ADV numbers live in the callout, not in a
      // 600px-wide damage string. fighter: so the training-shot trigger
      // knows WHO parried (the lab player's parry is the shot).
      ctx.fx.push({ type: 'parry', x: f.x, y: 1.3, fighter: f.defKey, text: 'PERFECT PARRY!' });
      f.meter = clamp(f.meter + 20, 0, 100);
      ctx.fx.push({ type: 'callout', text: 'PERFECT PARRY +20', sub: '+' + PARRY_ADV + ' ADV — free punish' });
      return 'parried';
    }
    if (f.blocking && !opts.unblockable) {
      f.blocks++;
      f.damageTaken += 1;
      f.health = clamp(f.health - 1, 0, 100);
      f.x += (f.facing === 1 ? -1 : 1) * 0.12; // pushback
      ctx.fx.push({ type: 'block', x: f.x, y: 1.2 });
      ctx.fx.push({ type: 'dmg', x: f.x, y: 1.7, text: '1', color: '#cfe8ff' });
      // guard meter: a blocked blow eats guard 2-FOR-1 with its damage
      // (v11 — was 1-for-1). At 1-for-1 the guard refilled faster than
      // the AI's blocked-hit rate, so the break could never trigger in
      // AI play even with the v11 dummy blocking 75% and the slower
      // refill (the first v11 capture still fired on the parry — no
      // break in 30 sim-seconds after 2 trials). At 2-for-1 a blocked
      // jab eats 10 guard and a blocked heavy 30, so a sustained
      // blocking dummy breaks in ~15 sim-seconds — the break is a real,
      // reachable threat in play, not just a meter. Chip damage stays 1.
      f.guard = clamp(f.guard - dmg * 2, 0, GUARD_MAX);
      if (f.guard <= 0) {
        f.guardBreaks++;
        f.guard = GUARD_AFTER_BREAK;
        f.state = 'stagger'; f.stateT = 0; f.staggerT = GUARD_BREAK_STAGGER;
        // v11: getting opened up resets HEAT (the streak is clean offense,
        // a guard break ends it) and the break carries its position so the
        // UI can stage the moment (sparks + shockwave + big number at the
        // victim, like the parry moment).
        f.heat = 0;
        ctx.fx.push({ type: 'guardbreak', x: f.x, y: 1.3, fighter: f.defKey, text: f.defKey + ' guard broken' });
        ctx.fx.push({ type: 'callout', text: 'GUARD BREAK!', sub: f.defKey + ' guard shattered — punish' });
      }
      return 'blocked';
    }
    f.damageTaken += dmg;
    f.health = clamp(f.health - dmg, 0, 100);
    f.flashT = 6;
    // v8 surge: taking a hit builds +4 surge (the attacker's +8 is in update)
    f.surge = clamp(f.surge + SURGE_GAIN_TAKEN, 0, SURGE_MAX);
    // v11 HEAT: taking a hit ends the clean-offense streak.
    f.heat = 0;
    if (opts.counter) { f.combo = 0; }
    ctx.fx.push({ type: 'spark', x: (f.x), y: 1.25, big: opts.big });
    ctx.fx.push({ type: 'dmg', x: f.x, y: 1.8, text: String(dmg), color: opts.counter ? '#ffd23e' : '#ffffff' });
    if (f.health <= 0) {
      f.state = 'ko'; f.stateT = 0; f.koT = 0;
      ctx.fx.push({ type: 'ko', x: f.x, y: 1.5 });
    } else {
      f.state = 'stagger'; f.stateT = 0; f.staggerT = opts.big ? 16 : 9;
    }
    return 'hit';
  }

  // One simulation frame (60fps). input: {left,right,jab,heavy,block,super,dash}
  // (jab/heavy/super/dash are edge-triggered booleans, consumed here).
  function update(f, opp, input, ctx) {
    var d = f.def;
    if (f.flashT > 0) f.flashT--;
    if (f.parryT > 0) f.parryT--;
    if (f.flickerCd > 0) f.flickerCd--;
    if (f.surgeBuff > 0) f.surgeBuff--;
    if (f.comboT > 0) { f.comboT--; if (f.comboT === 0) f.combo = 0; }
    // guard refills when not blocking (~4 s from empty to full)
    if (!f.blocking && f.guard < GUARD_MAX) f.guard = clamp(f.guard + GUARD_REFILL, 0, GUARD_MAX);
    if (f.state === 'ko') { f.stateT++; f.koT++; return; }

    // face the opponent
    f.facing = opp.x > f.x ? 1 : -1;

    var busy = ATTACK_STATES.indexOf(f.state) >= 0 || f.state === 'stagger';
    if (f.state === 'stagger') {
      f.stateT++;
      if (f.stateT >= f.staggerT) { f.state = 'idle'; f.stateT = 0; }
      return;
    }

    // --- attacks (directional: forward/back + button picks the variant) ---
    if (!busy && input.jab) { startAttack(f, moveKey(f, input, 'jab')); busy = true; }
    else if (!busy && input.heavy) {
      startAttack(f, moveKey(f, input, 'heavy'));
      busy = true;
    }
    else if (!busy && input.super && f.meter >= 100) {
      f.meter = 0; f.supersUsed++;
      startAttack(f, 'super');
      ctx.fx.push({ type: 'callout', text: SUPER_NAMES[f.defKey] || 'SUPER', sub: 'SUPER' });
      busy = true;
    }

    if (ATTACK_STATES.indexOf(f.state) >= 0) {
      f.stateT++;
      // the move table is the single source of truth for frames/range/dmg —
      // the super reads its own row (10/14/20, heavyRange + 0.4, superDmg)
      var atk = moveFor(f.defKey, f.state);
      var total = atk.startup + atk.active + atk.recovery;
      // super: BRASS leaps, CINDER dashes through, SPARK hovers and fires,
      // VEXA plants her feet and whirls the chain (the arc is the hit)
      if (f.state === 'super') {
        if (f.defKey === 'BRASS') {
          if (f.stateT <= 10) { f.y = Math.sin((f.stateT / 10) * Math.PI) * 1.4; }
          else { f.y = Math.max(0, f.y - 0.35); if (f.y === 0 && f.stateT === 11) ctx.fx.push({ type: 'shockwave', x: f.x, y: 0.1 }); }
          f.x += f.facing * 0.06;
        } else if (f.defKey === 'VEXA') {
          if (f.stateT === 11) ctx.fx.push({ type: 'shockwave', x: f.x, y: 0.1 });
          ctx.shake = Math.max(ctx.shake, 2);
        } else if (f.defKey === 'CINDER') {
          f.x += f.facing * 0.22;
          f.x = clamp(f.x, ARENA_MIN, ARENA_MAX);
        } else {
          // SPARK: rises on a firework lift, mortar up — the burst is the hit
          if (f.stateT <= 8) { f.y = Math.sin((f.stateT / 8) * Math.PI) * 0.5; }
          else { f.y = Math.max(0, f.y - 0.15); }
        }
      }
      // SPARK's projectile moves: the special fires once, on the first
      // active frame. TOSS = Ember fireball, TRAP = Spark Trap mine,
      // MORTAR = a slower arcing shell that hits harder (10 dmg).
      if (atk.kind && f.stateT === atk.startup + 1 && !f.specialDone) {
        f.specialDone = true;
        if (atk.kind === 'trap') {
          // one live trap per SPARK; planting a new one replaces the old.
          // The trap goes BETWEEN SPARK and the chaser (in front, toward the
          // opponent) — that is where the opponent steps, not behind SPARK.
          var tx = clamp(f.x + f.facing * 0.7, ARENA_MIN, ARENA_MAX);
          ctx.traps = ctx.traps.filter(function (t) { return t.owner !== f.defKey; });
          ctx.traps.push({ x: tx, owner: f.defKey, life: 600, move: f.state });
          ctx.fx.push({ type: 'trap', x: tx, y: 0.1 });
        } else if (atk.kind === 'mortar') {
          ctx.projectiles.push({ x: f.x + f.facing * 0.6, y: 1.25, vx: f.facing * 0.14, vy: 0.12, owner: f.defKey, life: 150, dmg: 10, move: f.state });
          ctx.fx.push({ type: 'toss', x: f.x + f.facing * 0.6, y: 1.25 });
        } else {
          ctx.projectiles.push({ x: f.x + f.facing * 0.6, y: 1.25, vx: f.facing * 0.2, vy: 0.05, owner: f.defKey, life: 150, dmg: 7, move: f.state });
          ctx.fx.push({ type: 'toss', x: f.x + f.facing * 0.6, y: 1.25 });
        }
      }
      // SPARK super: FIREWORK FINALE — up to 5 bursts across the active window
      if (f.state === 'super' && f.defKey === 'SPARK') {
        if (f.stateT === atk.startup + 1) {
          for (var bi = 0; bi < 5; bi++) ctx.fx.push({ type: 'burst', x: f.x + (bi - 2) * 0.5, y: 1.2 + (bi % 2) * 0.4 });
          ctx.shake = Math.max(ctx.shake, 3);
        }
        if (f.stateT > atk.startup && f.stateT <= atk.startup + atk.active && f.superHits < 5 && (f.stateT - atk.startup) % 3 === 1) {
          var sdx = opp.x - f.x;
          if (Math.abs(sdx) <= 2.8 && opp.state !== 'ko') {
            var sres = hurt(opp, 4, ctx, { big: false });
            if (sres === 'hit') {
              f.superHits++;
              ctx.hitStop = Math.max(ctx.hitStop, 2);
              ctx.shake = Math.max(ctx.shake, 2);
              ctx.fx.push({ type: 'burst', x: opp.x, y: 1.4 });
            }
          }
        }
      } else if (atk.kind !== 'toss' && atk.kind !== 'trap' && atk.kind !== 'mortar' && f.stateT > atk.startup && f.stateT <= atk.startup + atk.active && f.lastHitBy !== f.hitId) {
        var dx = opp.x - f.x;
        var inRange = Math.abs(dx) <= atk.range && Math.sign(dx) === f.facing;
        if (inRange && opp.state !== 'ko') {
          // counter = catching the opponent in the FIRST HALF of their
          // startup (a real read, not every trade — the old check counted
          // any hit during startup and fired on nearly every exchange)
          var oppAtk = ATTACK_STATES.indexOf(opp.state) >= 0 ? moveFor(opp.defKey, opp.state) : null;
          var oppStartup = oppAtk ? oppAtk.startup : 0;
          var counter = !!oppAtk && opp.stateT <= oppStartup / 2;
          // v8 damage scaling: the combo scales this hit by 0.85 per hit
          // already landed (first hit x1.00, second x0.85, third x0.72).
          // A surge buff multiplies on top (x1.5 while the buff lasts).
          var baseDmg = counter ? Math.round(atk.dmg * 1.5) : atk.dmg;
          var scale = Math.pow(COMBO_SCALE, f.combo);
          // v11 HEAT: the clean-offense streak multiplies this hit (+8%
          // per HEAT built, max +40%) — the multiplier the training panel
          // shows as "next x" is scale x heatMult.
          var heatMult = 1 + HEAT_STEP * f.heat;
          var dmg = Math.max(1, Math.round(baseDmg * scale * heatMult * (f.surgeBuff > 0 ? SURGE_MULT : 1)));
          var res = hurt(opp, dmg, ctx, { big: atk.big, counter: counter });
          if (res === 'hit') {
            f.lastHitBy = f.hitId;
            f.combo++; f.comboT = 50;
            f.dmgTotal += dmg;
            // v11: the streak grows — the NEXT hit is hotter.
            f.heat = Math.min(f.heat + 1, HEAT_MAX);
            f.heatMax = Math.max(f.heatMax, f.heat);
            // trial tracker: this move LANDED (for the training checklist)
            ctx.fx.push({ type: 'landed', fighter: f.defKey, move: f.state, dmg: dmg, scale: scale });
            // surge: landing builds +8, taking builds +4 (the defender's
            // surge is fed in hurt() via opts — see below); at 100 the
            // fighter spends it on a 5-second SURGE BURST (x1.5 damage).
            f.surge = clamp(f.surge + SURGE_GAIN_HIT, 0, SURGE_MAX);
            if (f.surge >= SURGE_MAX) {
              f.surge = 0; f.surgeBuff = SURGE_BUFF_FRAMES; f.surgeBursts++;
              ctx.fx.push({ type: 'callout', text: 'SURGE BURST!', sub: f.defKey + ' damage x1.5 for 5s' });
            }
            // VEXA's GRAB is a command grab (CHAIN SNATCH): on a clean hit
            // the opponent is yanked to point-blank range — the grab fantasy,
            // and the reason the grappler wants to be close.
            if (atk.grab) {
              opp.x = clamp(f.x + f.facing * 0.8, ARENA_MIN, ARENA_MAX);
              ctx.fx.push({ type: 'callout', text: 'CHAIN SNATCH', sub: 'VEXA drags ' + opp.defKey + ' in' });
              ctx.shake = Math.max(ctx.shake, 4);
            }
            // first time this fighter lands one of the four NEW moves, the
            // record notes it (bounded: one event per fighter per new move)
            var NEW_MOVES = ['fwdJab', 'fwdHeavy', 'backJab', 'backHeavy'];
            if (NEW_MOVES.indexOf(f.state) >= 0 && !f.moveLogged[f.state]) {
              f.moveLogged[f.state] = true;
              ctx.fx.push({ type: 'move', text: f.defKey + ' lands ' + atk.name });
            }
            if (counter) {
              f.counterHits++;
              ctx.fx.push({ type: 'callout', text: 'COUNTER HIT ×' + Math.max(2, f.combo + 1) + ' · PUNISH', sub: '' });
              ctx.hitStop = Math.max(ctx.hitStop, 5);
            } else {
              ctx.hitStop = Math.max(ctx.hitStop, atk.big ? 4 : 2);
            }
            ctx.shake = Math.max(ctx.shake, atk.big ? 3 : 1);
            // meter: a super costs 100; ~25 clean hits to fill (AI-vs-AI
            // mashing lands ~50 hits a match, so +6/hit was still a super
            // every few seconds — +4/+2 gives ~2-3 supers per fighter)
            f.meter = clamp(f.meter + 4, 0, 100);
            opp.meter = clamp(opp.meter + 2, 0, 100);
          } else if (res === 'parried') {
            // attacker is staggered by the parry
            f.state = 'stagger'; f.stateT = 0; f.staggerT = PARRY_ADV;
            ctx.hitStop = Math.max(ctx.hitStop, 3);
            ctx.fx.push({ type: 'callout', text: 'PUNISH', sub: 'parried — +' + PARRY_ADV + ' ADV, free hit' });
          }
          // blocked: no hit-stop, small chip already applied
        }
      }
      if (f.stateT >= total) { f.state = 'idle'; f.stateT = 0; f.y = 0; }
      return;
    }

    // --- movement / block ---
    f.blocking = !!input.block && f.y === 0;
    if (input.block && f.y === 0 && f.state !== 'block') {
      f.state = 'block'; f.stateT = 0; f.parryT = 6;
    } else if (!input.block && f.state === 'block') {
      f.state = 'idle'; f.stateT = 0;
    }
    if (f.state === 'block') { f.stateT++; return; }

    if (f.state === 'dash') {
      f.stateT++;
      f.x += f.facing * (input.left ? -1 : 1) * f.def.dashSpeed * 0.016 * 2.2;
      if (f.stateT >= 12) { f.state = 'idle'; f.stateT = 0; }
    } else if (input.dash && f.y === 0) {
      if (f.defKey === 'SPARK') {
        // Flicker Dash: a short teleport AWAY from the opponent (escape, not
        // a rushdown dash). 90-frame cooldown; on cooldown the dash does nothing.
        if (f.flickerCd <= 0) {
          var oldX = f.x;
          f.x = clamp(f.x - f.facing * 1.8, ARENA_MIN, ARENA_MAX);
          f.flickerCd = 90;
          ctx.fx.push({ type: 'flicker', x: oldX, x2: f.x, y: 1.1 });
        }
      } else {
        f.state = 'dash'; f.stateT = 0;
      }
    } else if (input.left || input.right) {
      f.state = 'walk'; f.stateT++;
      var dir = input.left ? -1 : 1;
      f.x += dir * f.def.walkSpeed * 0.016;
      f.walkPhase += 0.35;
    } else if (input.jump && f.y === 0) {
      f.vy = f.def.jumpV; f.y += 0.1; f.state = 'jump';
    } else if (f.state !== 'jump') {
      f.state = 'idle'; f.stateT++;
    }
    if (f.state === 'jump') {
      f.vy -= 0.35;
      f.y += f.vy * 0.016 * 3;
      if (input.left) f.x -= f.def.walkSpeed * 0.016;
      if (input.right) f.x += f.def.walkSpeed * 0.016;
      if (f.y <= 0) { f.y = 0; f.vy = 0; f.state = 'idle'; f.stateT = 0; }
    }
    f.x = clamp(f.x, ARENA_MIN, ARENA_MAX);
    // body push: fighters cannot overlap
    if (Math.abs(f.x - opp.x) < 0.7 && f.state !== 'ko' && opp.state !== 'ko') {
      var push = (0.7 - Math.abs(f.x - opp.x)) / 2;
      var s = f.x < opp.x ? -1 : 1;
      f.x += s * push; opp.x -= s * push;
      f.x = clamp(f.x, ARENA_MIN, ARENA_MAX);
      opp.x = clamp(opp.x, ARENA_MIN, ARENA_MAX);
    }
  }

  // Hazards: SPARK's arcing Ember Toss fireballs and Spark Traps. Runs once
  // per sim frame after both fighters update. Projectiles arc (gravity),
  // fizzle on the floor, and can be blocked or parried like any hit.
  function updateHazards(ctx, p1, p2) {
    var i, pr, hit, res;
    for (i = ctx.projectiles.length - 1; i >= 0; i--) {
      pr = ctx.projectiles[i];
      pr.vy -= 0.003;
      pr.x += pr.vx;
      pr.y += pr.vy;
      pr.life--;
      hit = pr.owner === p1.defKey ? p2 : p1;
      if (hit.state !== 'ko' && Math.abs(pr.x - hit.x) < 0.55 && pr.y > 0.2 && pr.y < 2.2) {
        var ownerF = pr.owner === p1.defKey ? p1 : p2;
        // v11 HEAT: projectiles carry the owner's streak too (same rule as
        // melee — the multiplier is the streak before this hit lands).
        var pHeatMult = 1 + HEAT_STEP * ownerF.heat;
        res = hurt(hit, Math.max(1, Math.round((pr.dmg || 7) * pHeatMult)), ctx, { big: false });
        if (res === 'hit') {
          // zoning builds meter: a clean fireball hit feeds the super
          ownerF.meter = clamp(ownerF.meter + 6, 0, 100);
          // v8: a projectile hit is a LANDED move (trial tracker) + surge
          ownerF.surge = clamp(ownerF.surge + SURGE_GAIN_HIT, 0, SURGE_MAX);
          ownerF.dmgTotal += pr.dmg || 7;
          ownerF.heat = Math.min(ownerF.heat + 1, HEAT_MAX);
          ownerF.heatMax = Math.max(ownerF.heatMax, ownerF.heat);
          ctx.fx.push({ type: 'landed', fighter: pr.owner, move: pr.move || 'heavy', dmg: pr.dmg || 7, scale: 1 });
          ctx.fx.push({ type: 'burst', x: pr.x, y: pr.y });
        }
        ctx.projectiles.splice(i, 1);
        continue;
      }
      if (pr.y <= 0.05 || pr.life <= 0) {
        ctx.fx.push({ type: 'burst', x: pr.x, y: Math.max(0.1, pr.y) });
        ctx.projectiles.splice(i, 1);
      }
    }
    var j, tr, victim;
    for (j = ctx.traps.length - 1; j >= 0; j--) {
      tr = ctx.traps[j];
      tr.life--;
      if (tr.life <= 0) { ctx.traps.splice(j, 1); continue; }
      victim = tr.owner === p1.defKey ? p2 : p1;
      if (victim.state !== 'ko' && victim.y < 0.3 && Math.abs(victim.x - tr.x) < 0.55) {
        var towner = tr.owner === p1.defKey ? p1 : p2;
        // v11 HEAT: traps carry the owner's streak too.
        var tHeatMult = 1 + HEAT_STEP * towner.heat;
        var tres = hurt(victim, Math.max(1, Math.round(10 * tHeatMult)), ctx, { big: true });
        if (tres === 'hit') {
          towner.meter = clamp(towner.meter + 6, 0, 100);
          // v8: a trap hit is a LANDED move (trial tracker) + surge
          towner.surge = clamp(towner.surge + SURGE_GAIN_HIT, 0, SURGE_MAX);
          towner.dmgTotal += 10;
          towner.heat = Math.min(towner.heat + 1, HEAT_MAX);
          towner.heatMax = Math.max(towner.heatMax, towner.heat);
          ctx.fx.push({ type: 'landed', fighter: tr.owner, move: tr.move || 'backHeavy', dmg: 10, scale: 1 });
        }
        ctx.fx.push({ type: 'trapburst', x: tr.x, y: 0.3 });
        ctx.shake = Math.max(ctx.shake, 3);
        ctx.traps.splice(j, 1);
      }
    }
  }

  // Apply a staged snapshot (used by capture): set health/meters/round/pips
  // and fighter states directly. health is a PERCENTAGE of maxHealth (so a
  // staged 55 means 55% on the bar for any fighter, including tanky VEXA).
  function applyStage(f, snap) {
    if (snap.health != null) f.health = Math.round(snap.health / 100 * f.maxHealth);
    if (snap.meter != null) f.meter = snap.meter;
    if (snap.guard != null) f.guard = snap.guard;
    if (snap.x != null) f.x = snap.x;
    if (snap.state) { f.state = snap.state; f.stateT = snap.stateT || 0; }
    if (snap.facing) f.facing = snap.facing;
  }

  window.EMBER.combat = { createFighter, update, hurt, applyStage, updateHazards, ARENA_MIN, ARENA_MAX, ATTACK_STATES, PARRY_ADV, GUARD_MAX, COMBO_SCALE, SURGE_MAX, SURGE_BUFF_FRAMES, SURGE_MULT, HEAT_MAX, HEAT_STEP };
})();
