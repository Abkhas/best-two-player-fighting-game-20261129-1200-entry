// RUINBLOOM — combat.js. Pure scalar simulation (no THREE dependency):
// fighter state machines, hitboxes, hit-stop, block/parry, weapon
// meters, supers, round/match flow. Emits fx events (sparks, damage
// numbers, callouts) into ctx.fx for the renderer/UI to draw.
//
// THE ECONOMY (the lever): there is NO shared meter. Each fighter runs
// their own weapon meter (SNAG / QUAKE / SPORE / HUNT), built by their
// own weapon's moves at their own rates, spent on their own weapon
// special at 100. THORN's whip builds SNAG (+7 whip, +3 jab); IDOL's
// maul builds QUAKE (+9 slam, +2 jab); BLOOM's darts build SPORE (+6
// dart, +3 jab) and plant delayed spores; CLAW's hits build HUNT (+5)
// but HUNT DECAYS (-2 per 30 frames without a hit). Taking a hit builds
// +1 for everyone. The parry still feeds the meter (+20) — a defensive
// read, not an economy. Guard: 100 points, lost 2-for-1 with blocked
// damage, refills when not blocking; empty guard = guard break.
(function () {
  'use strict';
  var DEFS = window.EMBER.fighters.DEFS;
  var ATTACK_STATES = window.EMBER.fighters.ATTACK_STATES;
  var moveFor = window.EMBER.fighters.moveFor;
  var meterBucket = window.EMBER.fighters.meterBucket;
  var clamp = window.EMBER.util.clamp;

  var ARENA_MIN = -5.2, ARENA_MAX = 5.2;
  var PUSH = 0.32; // body push distance
  var SUPER_NAMES = { THORN: 'VINE SNAG', IDOL: 'TEMPLE QUAKE', BLOOM: 'SPORE BLOOM', CLAW: 'HUNT FRENZY' };
  // Perfect parry: the attacker is staggered 30 frames — that is the real
  // punish window, so the advantage shown is +30 ADV (not invented).
  var PARRY_ADV = 30;
  var GUARD_MAX = 100, GUARD_REFILL = 0.15, GUARD_BREAK_STAGGER = 45, GUARD_AFTER_BREAK = 50;
  var COMBO_SCALE = 0.85;
  // SPORE: a planted seed blooms after 120 frames for 6 damage if the
  // victim is still within 0.9m — delayed, stacking, avoidable by walking
  // away. The spore is BLOOM's economy made visible on the floor.
  var SPORE_BLOOM_FRAMES = 120, SPORE_DMG = 6, SPORE_RANGE = 0.9;
  // HUNT FRENZY: 300 frames (5s) of halved recovery — the rushdown payoff.
  var FRENZY_FRAMES = 300;

  function createFighter(defKey, x, facing) {
    var d = DEFS[defKey];
    var maxHp = d.health || 100;
    return {
      defKey: defKey, def: d, x: x, y: 0, vy: 0, facing: facing,
      state: 'idle', stateT: 0, health: maxHp, maxHealth: maxHp, meter: 0, roundsWon: 0,
      blocking: false, parryT: 0, hitId: 0, lastHitBy: -1,
      combo: 0, comboT: 0, counterHits: 0, parries: 0, supersUsed: 0,
      blocks: 0, damageTaken: 0,
      guard: GUARD_MAX, guardBreaks: 0, movesUsed: {}, moveLogged: {},
      // weapon meter: the per-fighter economy. weaponFull counts the
      // times this fighter's meter hit 100 (the winner screen's weapon
      // line). frenzy is CLAW's super buff (frames left). lastHitFrame
      // is the sim frame of this fighter's last landed hit (HUNT decay).
      weaponFull: 0, frenzy: 0, lastHitFrame: -1e9,
      walkPhase: 0, flashT: 0, staggerT: 0, koT: 0,
      specialDone: false, superHits: 0, dmgTotal: 0,
    };
  }

  // The weapon-meter gain for a landed hit: the move's build bucket for
  // this fighter (whip/slam/dart/claw/jab), from the weapon table in
  // fighters.js. When the meter crosses to 100, weaponFull++ (the winner
  // screen's weapon stat).
  function gainMeter(f, moveKey) {
    var w = f.def.weapon;
    var bucket = meterBucket(f.defKey, moveKey);
    var gain = (w.build[bucket] != null ? w.build[bucket] : 3);
    var before = f.meter;
    f.meter = clamp(f.meter + gain, 0, 100);
    if (before < 100 && f.meter >= 100) f.weaponFull++;
  }

  function moveKey(f, input, base) {
    var fwd = (f.facing === 1 && input.right) || (f.facing === -1 && input.left);
    var back = (f.facing === 1 && input.left) || (f.facing === -1 && input.right);
    if (base === 'jab') return fwd ? 'fwdJab' : back ? 'backJab' : 'jab';
    return fwd ? 'fwdHeavy' : back ? 'backHeavy' : 'heavy';
  }

  function startAttack(f, kind) {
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
    if (f.blocking && f.parryT > 0 && !opts.unblockable) {
      f.parries++;
      ctx.fx.push({ type: 'parry', x: f.x, y: 1.3, fighter: f.defKey, text: 'PERFECT PARRY!' });
      // the parry feeds the defender's WEAPON meter (+20) — a defensive
      // read that builds your own economy, not a shared one.
      var before = f.meter;
      f.meter = clamp(f.meter + 20, 0, 100);
      if (before < 100 && f.meter >= 100) f.weaponFull++;
      ctx.fx.push({ type: 'callout', text: 'PERFECT PARRY +20', sub: '+' + PARRY_ADV + ' ADV — free punish' });
      return 'parried';
    }
    if (f.blocking && !opts.unblockable) {
      f.blocks++;
      f.damageTaken += 1;
      f.health = clamp(f.health - 1, 0, 100);
      f.x += (f.facing === 1 ? -1 : 1) * 0.12;
      ctx.fx.push({ type: 'block', x: f.x, y: 1.2 });
      ctx.fx.push({ type: 'dmg', x: f.x, y: 1.7, text: '1', color: '#cfe8ff' });
      f.guard = clamp(f.guard - dmg * 2, 0, GUARD_MAX);
      if (f.guard <= 0) {
        f.guardBreaks++;
        f.guard = GUARD_AFTER_BREAK;
        f.state = 'stagger'; f.stateT = 0; f.staggerT = GUARD_BREAK_STAGGER;
        ctx.fx.push({ type: 'guardbreak', x: f.x, y: 1.3, fighter: f.defKey, text: f.defKey + ' guard broken' });
        ctx.fx.push({ type: 'callout', text: 'GUARD BREAK!', sub: f.defKey + ' guard shattered — punish' });
      }
      return 'blocked';
    }
    f.damageTaken += dmg;
    f.health = clamp(f.health - dmg, 0, 100);
    f.flashT = 6;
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

  // Plant a spore at x (BLOOM's economy, visible on the floor). The spore
  // blooms after SPORE_BLOOM_FRAMES for SPORE_DMG if the victim is still
  // within SPORE_RANGE. Max 6 live spores per BLOOM (oldest replaced).
  function plantSpore(ctx, owner, x, timer, move) {
    var mine = ctx.spores.filter(function (s) { return s.owner === owner; });
    if (mine.length >= 6) {
      var oldest = mine[0];
      var oi = ctx.spores.indexOf(oldest);
      if (oi >= 0) ctx.spores.splice(oi, 1);
    }
    ctx.spores.push({ x: clamp(x, ARENA_MIN, ARENA_MAX), owner: owner, timer: timer || SPORE_BLOOM_FRAMES, dmg: SPORE_DMG, move: move || 'backHeavy' });
    ctx.fx.push({ type: 'spore', x: x, y: 0.1 });
  }

  function update(f, opp, input, ctx) {
    var d = f.def;
    if (f.flashT > 0) f.flashT--;
    if (f.parryT > 0) f.parryT--;
    if (f.frenzy > 0) f.frenzy--;
    if (f.comboT > 0) { f.comboT--; if (f.comboT === 0) f.combo = 0; }
    if (!f.blocking && f.guard < GUARD_MAX) f.guard = clamp(f.guard + GUARD_REFILL, 0, GUARD_MAX);
    // HUNT decay (CLAW only): the frenzy timer — if CLAW lands nothing
    // for 90 frames, the meter starts bleeding -2 per 30 frames. The
    // rushdown must keep hitting or lose the hunt.
    if (f.defKey === 'CLAW' && f.def.weapon.decay) {
      var dc = f.def.weapon.decay;
      var idle = (ctx.frame || 0) - f.lastHitFrame;
      if (idle > dc.idleFrames && f.meter > 0) {
        var steps = Math.floor((idle - dc.idleFrames) / dc.perFrames);
        var target = Math.max(0, 100 - steps * dc.amount);
        // decay toward the target, never below it — a smooth bleed, not a cliff
        if (f.meter > target) f.meter = Math.max(target, f.meter - 0.1);
      }
    }
    if (f.state === 'ko') { f.stateT++; f.koT++; return; }

    f.facing = opp.x > f.x ? 1 : -1;

    var busy = ATTACK_STATES.indexOf(f.state) >= 0 || f.state === 'stagger';
    if (f.state === 'stagger') {
      f.stateT++;
      if (f.stateT >= f.staggerT) { f.state = 'idle'; f.stateT = 0; }
      return;
    }

    if (!busy && input.jab) { startAttack(f, moveKey(f, input, 'jab')); busy = true; }
    else if (!busy && input.heavy) {
      startAttack(f, moveKey(f, input, 'heavy'));
      busy = true;
    }
    else if (!busy && input.super && f.meter >= 100) {
      f.meter = 0; f.supersUsed++;
      startAttack(f, 'super');
      ctx.fx.push({ type: 'callout', text: SUPER_NAMES[f.defKey] || 'SUPER', sub: f.def.weapon.superDesc || 'SUPER' });
      busy = true;
    }

    if (ATTACK_STATES.indexOf(f.state) >= 0) {
      f.stateT++;
      var atk = moveFor(f.defKey, f.state);
      // HUNT FRENZY (CLAW super): while the frenzy lasts, recovery is
      // halved — the total frames of the CURRENT move shrink with it.
      var recovery = atk.recovery;
      if (f.frenzy > 0) recovery = Math.ceil(atk.recovery / 2);
      var total = atk.startup + atk.active + recovery;
      if (f.state === 'super') {
        // --- weapon specials (each fighter's own effect) ---
        if (f.defKey === 'THORN') {
          // VINE SNAG: a long-range grab — at the first active frame, if
          // the opponent is within 3.2m, yank them to point-blank + 18.
          if (f.stateT === atk.startup + 1 && f.superHits < 1) {
            var tdx = opp.x - f.x;
            if (Math.abs(tdx) <= 3.2 && opp.state !== 'ko') {
              var tres = hurt(opp, 18, ctx, { big: true });
              if (tres === 'hit') {
                f.superHits++;
                opp.x = clamp(f.x + f.facing * 0.8, ARENA_MIN, ARENA_MAX);
                ctx.fx.push({ type: 'callout', text: 'VINE SNAG', sub: 'THORN drags ' + opp.defKey + ' in' });
                ctx.shake = Math.max(ctx.shake, 4);
              }
            }
          }
        } else if (f.defKey === 'IDOL') {
          // TEMPLE QUAKE: a shockwave slam — at the first active frame a
          // shockwave goes out; it hits at 3.0m, far past the maul's reach.
          if (f.stateT === atk.startup + 1) {
            ctx.fx.push({ type: 'shockwave', x: f.x, y: 0.1 });
            ctx.shake = Math.max(ctx.shake, 3);
          }
          if (f.stateT > atk.startup && f.stateT <= atk.startup + atk.active && f.superHits < 1) {
            var idx = opp.x - f.x;
            if (Math.abs(idx) <= 3.0 && opp.state !== 'ko') {
              var ires = hurt(opp, 22, ctx, { big: true });
              if (ires === 'hit') { f.superHits++; ctx.hitStop = Math.max(ctx.hitStop, 4); }
            }
          }
        } else if (f.defKey === 'BLOOM') {
          // SPORE BLOOM: at the first active frame, plant 3 spores around
          // the opponent (they bloom after 120 frames for 6 each) + a
          // direct hit if the opponent is close.
          if (f.stateT === atk.startup + 1) {
            plantSpore(ctx, f.defKey, opp.x - 0.8, 90, 'super');
            plantSpore(ctx, f.defKey, opp.x, 90, 'super');
            plantSpore(ctx, f.defKey, opp.x + 0.8, 90, 'super');
            ctx.fx.push({ type: 'burst', x: opp.x, y: 1.2 });
            ctx.shake = Math.max(ctx.shake, 3);
          }
          if (f.stateT > atk.startup && f.stateT <= atk.startup + atk.active && f.superHits < 1) {
            var bdx = opp.x - f.x;
            if (Math.abs(bdx) <= 2.0 && opp.state !== 'ko') {
              var bres = hurt(opp, 12, ctx, { big: true });
              if (bres === 'hit') { f.superHits++; ctx.hitStop = Math.max(ctx.hitStop, 3); }
            }
          }
        } else if (f.defKey === 'CLAW') {
          // HUNT FRENZY: at the first active frame the frenzy starts
          // (300 frames of halved recovery) + a direct hit if in range.
          if (f.stateT === atk.startup + 1 && f.superHits < 1) {
            f.frenzy = FRENZY_FRAMES;
            ctx.fx.push({ type: 'callout', text: 'HUNT FRENZY', sub: 'CLAW recovery halved for 5s' });
            f.superHits++;
          }
          if (f.stateT > atk.startup && f.stateT <= atk.startup + atk.active) {
            var cdx = opp.x - f.x;
            if (Math.abs(cdx) <= 1.8 && opp.state !== 'ko' && f.superHits < 2) {
              var cres = hurt(opp, 18, ctx, { big: true });
              if (cres === 'hit') { f.superHits++; ctx.hitStop = Math.max(ctx.hitStop, 3); }
            }
          }
        }
      }
      // BLOOM's special moves: the special fires once, on the first
      // active frame. DART = a thrown dart (projectile), SPORE LOB = a
      // slower arcing seed (projectile), SEED TRAP = a spore planted on
      // the floor in front of BLOOM.
      if (atk.kind && f.stateT === atk.startup + 1 && !f.specialDone) {
        f.specialDone = true;
        if (atk.kind === 'spore') {
          var tx = clamp(f.x + f.facing * 0.7, ARENA_MIN, ARENA_MAX);
          plantSpore(ctx, f.defKey, tx, SPORE_BLOOM_FRAMES, f.state);
        } else if (atk.kind === 'mortar') {
          ctx.projectiles.push({ x: f.x + f.facing * 0.6, y: 1.25, vx: f.facing * 0.14, vy: 0.12, owner: f.defKey, life: 150, dmg: 9, move: f.state });
          ctx.fx.push({ type: 'toss', x: f.x + f.facing * 0.6, y: 1.25 });
        } else {
          ctx.projectiles.push({ x: f.x + f.facing * 0.6, y: 1.25, vx: f.facing * 0.2, vy: 0.05, owner: f.defKey, life: 150, dmg: 7, move: f.state });
          ctx.fx.push({ type: 'toss', x: f.x + f.facing * 0.6, y: 1.25 });
        }
      }
      // Melee hit (not the super — the super branches above handle their
      // own hits; not projectiles/spores — those fire above).
      if (f.state !== 'super' && !atk.kind && f.stateT > atk.startup && f.stateT <= atk.startup + atk.active && f.lastHitBy !== f.hitId) {
        var dx = opp.x - f.x;
        var inRange = Math.abs(dx) <= atk.range && Math.sign(dx) === f.facing;
        if (inRange && opp.state !== 'ko') {
          var oppAtk = ATTACK_STATES.indexOf(opp.state) >= 0 ? moveFor(opp.defKey, opp.state) : null;
          var oppStartup = oppAtk ? oppAtk.startup : 0;
          var counter = !!oppAtk && opp.stateT <= oppStartup / 2;
          var baseDmg = counter ? Math.round(atk.dmg * 1.5) : atk.dmg;
          var scale = Math.pow(COMBO_SCALE, f.combo);
          var dmg = Math.max(1, Math.round(baseDmg * scale));
          var res = hurt(opp, dmg, ctx, { big: atk.big, counter: counter });
          if (res === 'hit') {
            f.lastHitBy = f.hitId;
            f.combo++; f.comboT = 50;
            f.dmgTotal += dmg;
            f.lastHitFrame = ctx.frame || 0;
            ctx.fx.push({ type: 'landed', fighter: f.defKey, move: f.state, dmg: dmg, scale: scale });
            // the weapon meter builds on THIS fighter's moves, at THIS
            // fighter's rates — the economy is per-fighter, never shared.
            gainMeter(f, f.state);
            // the defender's meter builds +1 for taking the hit.
            var ob = opp.meter;
            opp.meter = clamp(opp.meter + f.def.weapon.taken, 0, 100);
            if (ob < 100 && opp.meter >= 100) opp.weaponFull++;
            // THORN's VINE SNAG is a command grab on the super only (see
            // the super branch above) — the heavy is a whip, not a grab.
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
          } else if (res === 'parried') {
            f.state = 'stagger'; f.stateT = 0; f.staggerT = PARRY_ADV;
            ctx.hitStop = Math.max(ctx.hitStop, 3);
            ctx.fx.push({ type: 'callout', text: 'PUNISH', sub: 'parried — +' + PARRY_ADV + ' ADV, free hit' });
          }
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
      f.state = 'dash'; f.stateT = 0;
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
    if (Math.abs(f.x - opp.x) < 0.7 && f.state !== 'ko' && opp.state !== 'ko') {
      var push = (0.7 - Math.abs(f.x - opp.x)) / 2;
      var s = f.x < opp.x ? -1 : 1;
      f.x += s * push; opp.x -= s * push;
      f.x = clamp(f.x, ARENA_MIN, ARENA_MAX);
      opp.x = clamp(opp.x, ARENA_MIN, ARENA_MAX);
    }
  }

  // Hazards: BLOOM's thrown darts (projectiles) and planted spores.
  // Runs once per sim frame after both fighters update.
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
        res = hurt(hit, pr.dmg || 7, ctx, { big: false });
        if (res === 'hit') {
          // a dart hit feeds the owner's WEAPON meter (SPORE +6) and
          // plants a spore at the hit — the zoner's delayed damage.
          gainMeter(ownerF, pr.move || 'heavy');
          ownerF.lastHitFrame = ctx.frame || 0;
          ownerF.dmgTotal += pr.dmg || 7;
          if (pr.owner === 'BLOOM') plantSpore(ctx, pr.owner, pr.x, SPORE_BLOOM_FRAMES, pr.move || 'heavy');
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
    // Spores: count down, then bloom — delayed damage if the victim is
    // still near. The bloom is a LANDED move for the trial tracker.
    var j, sp, victim;
    for (j = ctx.spores.length - 1; j >= 0; j--) {
      sp = ctx.spores[j];
      sp.timer--;
      if (sp.timer <= 0) {
        victim = sp.owner === p1.defKey ? p2 : p1;
        var sowner = sp.owner === p1.defKey ? p1 : p2;
        ctx.fx.push({ type: 'sporeburst', x: sp.x, y: 0.3 });
        ctx.shake = Math.max(ctx.shake, 2);
        if (victim.state !== 'ko' && Math.abs(victim.x - sp.x) < SPORE_RANGE) {
          var sres = hurt(victim, sp.dmg, ctx, { big: false });
          if (sres === 'hit') {
            gainMeter(sowner, sp.move || 'backHeavy');
            sowner.lastHitFrame = ctx.frame || 0;
            sowner.dmgTotal += sp.dmg;
            ctx.fx.push({ type: 'landed', fighter: sp.owner, move: sp.move || 'backHeavy', dmg: sp.dmg, scale: 1 });
          }
        }
        ctx.spores.splice(j, 1);
      }
    }
  }

  // Apply a staged snapshot (used by capture): set health/meters/round/pips
  // and fighter states directly. health is a PERCENTAGE of maxHealth.
  // meter here IS the weapon meter (SNAG/QUAKE/SPORE/HUNT) — the staged
  // shots set it per fighter so the two sides read differently.
  function applyStage(f, snap) {
    if (snap.health != null) f.health = Math.round(snap.health / 100 * f.maxHealth);
    if (snap.meter != null) f.meter = snap.meter;
    if (snap.guard != null) f.guard = snap.guard;
    if (snap.x != null) f.x = snap.x;
    if (snap.state) { f.state = snap.state; f.stateT = snap.stateT || 0; }
    if (snap.facing) f.facing = snap.facing;
  }

  // ---- adapter: the step / makeCtx / makeFighter API main.js + capture use ----
  // The sim core above is per-fighter update(); this wraps it into one
  // step per frame that returns the events main.js renders (hit / counter /
  // parry / block / guardbreak / super / ko / spore_bloom) and keeps
  // ctx.stats in sync for the record + winner screen.
  function makeFighter(defKey, x, facing) { return createFighter(defKey, x, facing); }

  function makeCtx() {
    return {
      frame: 0, fx: [], projectiles: [], spores: [], hitStop: 0, shake: 0,
      stats: {
        p1: { damage: 0, parries: 0, blocks: 0, counters: 0, supers: 0, weaponFull: 0 },
        p2: { damage: 0, parries: 0, blocks: 0, counters: 0, supers: 0, weaponFull: 0 },
      },
    };
  }

  function syncStats(ctx, p1, p2) {
    var s = ctx.stats;
    s.p1.damage = p1.dmgTotal; s.p1.parries = p1.parries; s.p1.blocks = p1.blocks;
    s.p1.counters = p1.counterHits; s.p1.supers = p1.supersUsed; s.p1.weaponFull = p1.weaponFull;
    s.p2.damage = p2.dmgTotal; s.p2.parries = p2.parries; s.p2.blocks = p2.blocks;
    s.p2.counters = p2.counterHits; s.p2.supers = p2.supersUsed; s.p2.weaponFull = p2.weaponFull;
  }

  function step(ctx, p1, p2, in1, in2) {
    ctx.frame = (ctx.frame || 0) + 1;
    ctx.fx.length = 0;
    var before = {
      p1: { blocks: p1.blocks, guardBreaks: p1.guardBreaks, supers: p1.supersUsed, counterHits: p1.counterHits, ko: p1.state === 'ko' },
      p2: { blocks: p2.blocks, guardBreaks: p2.guardBreaks, supers: p2.supersUsed, counterHits: p2.counterHits, ko: p2.state === 'ko' },
    };
    update(p1, p2, in1, ctx);
    update(p2, p1, in2, ctx);
    updateHazards(ctx, p1, p2);
    syncStats(ctx, p1, p2);
    var events = [];
    function sideOf(defKey) { return defKey === p1.defKey ? 'p1' : 'p2'; }
    function otherSide(s) { return s === 'p1' ? 'p2' : 'p1'; }
    // counter detection: the attacker's counterHits rose this step
    var counterP1 = p1.counterHits > before.p1.counterHits;
    var counterP2 = p2.counterHits > before.p2.counterHits;
    ctx.fx.forEach(function (f) {
      if (f.type === 'landed') {
        var atkSide = sideOf(f.fighter);
        var isCounter = atkSide === 'p1' ? counterP1 : counterP2;
        var atkFighter = atkSide === 'p1' ? p1 : p2;
        events.push({ type: isCounter ? 'counter' : 'hit', actor: atkSide, target: otherSide(atkSide), move: moveFor(atkFighter.defKey, f.move), dmg: f.dmg, counter: isCounter });
      } else if (f.type === 'parry') {
        events.push({ type: 'parry', actor: sideOf(f.fighter) });
      } else if (f.type === 'sporeburst') {
        events.push({ type: 'spore_bloom', x: f.x });
      }
    });
    // blocks / guard breaks / supers / KOs come from counter deltas
    // (their fx entries carry no fighter id).
    if (p1.blocks > before.p1.blocks) events.push({ type: 'block', target: 'p1' });
    if (p2.blocks > before.p2.blocks) events.push({ type: 'block', target: 'p2' });
    if (p1.guardBreaks > before.p1.guardBreaks) events.push({ type: 'guardbreak', target: 'p1' });
    if (p2.guardBreaks > before.p2.guardBreaks) events.push({ type: 'guardbreak', target: 'p2' });
    if (p1.supersUsed > before.p1.supers) events.push({ type: 'super', actor: 'p1' });
    if (p2.supersUsed > before.p2.supers) events.push({ type: 'super', actor: 'p2' });
    if (!before.p1.ko && p1.state === 'ko') events.push({ type: 'ko', target: 'p1' });
    if (!before.p2.ko && p2.state === 'ko') events.push({ type: 'ko', target: 'p2' });
    return events;
  }

  window.EMBER.combat = { createFighter, makeFighter, makeCtx, step, update, hurt, applyStage, updateHazards, plantSpore, ARENA_MIN, ARENA_MAX, ATTACK_STATES, PARRY_ADV, GUARD_MAX, COMBO_SCALE, SPORE_BLOOM_FRAMES, SPORE_DMG, FRENZY_FRAMES };
})();
