// EMBERFALL — combat.js. Pure scalar simulation (no THREE dependency):
// fighter state machines, hitboxes, hit-stop, block/parry, meter, supers,
// round/match flow. Emits fx events (sparks, damage numbers, callouts) into
// ctx.fx for the renderer/UI to draw.
(function () {
  'use strict';
  var DEFS = window.EMBER.fighters.DEFS;
  var clamp = window.EMBER.util.clamp;

  var ARENA_MIN = -5.2, ARENA_MAX = 5.2;
  var PUSH = 0.32; // body push distance
  var SUPER_NAMES = { BRASS: 'MOLTEN SLAM', CINDER: 'EMBER DASH', SPARK: 'FIREWORK FINALE', VEXA: 'IRON MAELSTROM' };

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
      walkPhase: 0, flashT: 0, staggerT: 0, koT: 0,
      flickerCd: 0, specialDone: false, specialKind: 'toss', superHits: 0,
    };
  }

  function startAttack(f, kind) {
    var d = f.def;
    f.state = kind;
    f.stateT = 0;
    f.lastHitBy = -1;
    f.hitId++;
    f.specialDone = false;
    f.superHits = 0;
  }

  function hurt(f, dmg, ctx, opts) {
    opts = opts || {};
    if (f.state === 'ko') return;
    // parry window: first 6 frames of block
    if (f.blocking && f.parryT > 0 && !opts.unblockable) {
      f.parries++;
      ctx.fx.push({ type: 'parry', x: f.x, y: 1.3, text: 'PERFECT PARRY +20' });
      f.meter = clamp(f.meter + 20, 0, 100);
      ctx.fx.push({ type: 'callout', text: 'PERFECT PARRY +20', sub: f.defKey + ' turns the blow' });
      return 'parried';
    }
    if (f.blocking && !opts.unblockable) {
      f.blocks++;
      f.damageTaken += 1;
      f.health = clamp(f.health - 1, 0, 100);
      f.x += (f.facing === 1 ? -1 : 1) * 0.12; // pushback
      ctx.fx.push({ type: 'block', x: f.x, y: 1.2 });
      ctx.fx.push({ type: 'dmg', x: f.x, y: 1.7, text: '1', color: '#cfe8ff' });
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

  // One simulation frame (60fps). input: {left,right,jab,heavy,block,super,dash}
  // (jab/heavy/super/dash are edge-triggered booleans, consumed here).
  function update(f, opp, input, ctx) {
    var d = f.def;
    if (f.flashT > 0) f.flashT--;
    if (f.parryT > 0) f.parryT--;
    if (f.flickerCd > 0) f.flickerCd--;
    if (f.comboT > 0) { f.comboT--; if (f.comboT === 0) f.combo = 0; }
    if (f.state === 'ko') { f.stateT++; f.koT++; return; }

    // face the opponent
    f.facing = opp.x > f.x ? 1 : -1;

    var busy = ['jab', 'heavy', 'stagger', 'super'].indexOf(f.state) >= 0;
    if (f.state === 'stagger') {
      f.stateT++;
      if (f.stateT >= f.staggerT) { f.state = 'idle'; f.stateT = 0; }
      return;
    }

    // --- attacks ---
    if (!busy && input.jab) { startAttack(f, 'jab'); busy = true; }
    else if (!busy && input.heavy) {
      startAttack(f, 'heavy');
      // SPARK's heavy is a special, not a swing: heavy while moving away
      // plants a Spark Trap; heavy otherwise tosses an Ember fireball.
      if (f.defKey === 'SPARK') {
        var away = (f.facing === 1 && input.left) || (f.facing === -1 && input.right);
        f.specialKind = away ? 'trap' : 'toss';
      }
      busy = true;
    }
    else if (!busy && input.super && f.meter >= 100) {
      f.meter = 0; f.supersUsed++;
      startAttack(f, 'super');
      ctx.fx.push({ type: 'callout', text: SUPER_NAMES[f.defKey] || 'SUPER', sub: 'SUPER' });
      busy = true;
    }

    if (f.state === 'jab' || f.state === 'heavy' || f.state === 'super') {
      f.stateT++;
      var atk = f.state === 'jab' ? { startup: d.jabStartup, active: d.jabActive, recovery: d.jabRecovery, range: d.jabRange, dmg: d.jabDmg, big: false }
        : f.state === 'heavy' ? { startup: d.heavyStartup, active: d.heavyActive, recovery: d.heavyRecovery, range: d.heavyRange, dmg: d.heavyDmg, big: true }
        : { startup: 10, active: 14, recovery: 20, range: d.heavyRange + 0.4, dmg: d.superDmg, big: true };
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
      // SPARK heavy: the special fires once, on the first active frame
      if (f.state === 'heavy' && f.defKey === 'SPARK' && f.stateT === atk.startup + 1 && !f.specialDone) {
        f.specialDone = true;
        if (f.specialKind === 'trap') {
          // one live trap per SPARK; planting a new one replaces the old.
          // The trap goes BETWEEN SPARK and the chaser (in front, toward the
          // opponent) — that is where the opponent steps, not behind SPARK.
          var tx = clamp(f.x + f.facing * 0.7, ARENA_MIN, ARENA_MAX);
          ctx.traps = ctx.traps.filter(function (t) { return t.owner !== f.defKey; });
          ctx.traps.push({ x: tx, owner: f.defKey, life: 600 });
          ctx.fx.push({ type: 'trap', x: tx, y: 0.1 });
        } else {
          ctx.projectiles.push({ x: f.x + f.facing * 0.6, y: 1.25, vx: f.facing * 0.2, vy: 0.05, owner: f.defKey, life: 150 });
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
      } else if (!(f.state === 'heavy' && f.defKey === 'SPARK') && f.stateT > atk.startup && f.stateT <= atk.startup + atk.active && f.lastHitBy !== f.hitId) {
        var dx = opp.x - f.x;
        var inRange = Math.abs(dx) <= atk.range && Math.sign(dx) === f.facing;
        if (inRange && opp.state !== 'ko') {
          // counter = catching the opponent in the FIRST HALF of their
          // startup (a real read, not every trade — the old check counted
          // any hit during startup and fired on nearly every exchange)
          var oppStartup = opp.state === 'jab' ? opp.def.jabStartup : opp.state === 'heavy' ? opp.def.heavyStartup : 0;
          var counter = (opp.state === 'jab' || opp.state === 'heavy') && opp.stateT <= oppStartup / 2;
          var dmg = counter ? Math.round(atk.dmg * 1.5) : atk.dmg;
          var res = hurt(opp, dmg, ctx, { big: atk.big, counter: counter });
          if (res === 'hit') {
            f.lastHitBy = f.hitId;
            f.combo++; f.comboT = 50;
            // VEXA's heavy is a command grab (CHAIN SNATCH): on a clean hit
            // the opponent is yanked to point-blank range — the grab fantasy,
            // and the reason the grappler wants to be close.
            if (f.defKey === 'VEXA' && f.state === 'heavy') {
              opp.x = clamp(f.x + f.facing * 0.8, ARENA_MIN, ARENA_MAX);
              ctx.fx.push({ type: 'callout', text: 'CHAIN SNATCH', sub: 'VEXA drags ' + opp.defKey + ' in' });
              ctx.shake = Math.max(ctx.shake, 4);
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
            f.state = 'stagger'; f.stateT = 0; f.staggerT = 30;
            ctx.hitStop = Math.max(ctx.hitStop, 3);
            ctx.fx.push({ type: 'callout', text: 'PUNISH', sub: 'parried heavy — free hit' });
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
        res = hurt(hit, 7, ctx, { big: false });
        if (res === 'hit') {
          // zoning builds meter: a clean fireball hit feeds the super
          var ownerF = pr.owner === p1.defKey ? p1 : p2;
          ownerF.meter = clamp(ownerF.meter + 6, 0, 100);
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
        var tres = hurt(victim, 10, ctx, { big: true });
        if (tres === 'hit') {
          var towner = tr.owner === p1.defKey ? p1 : p2;
          towner.meter = clamp(towner.meter + 6, 0, 100);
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
    if (snap.x != null) f.x = snap.x;
    if (snap.state) { f.state = snap.state; f.stateT = snap.stateT || 0; }
    if (snap.facing) f.facing = snap.facing;
  }

  window.EMBER.combat = { createFighter, update, hurt, applyStage, updateHazards, ARENA_MIN, ARENA_MAX };
})();
