// RUINBLOOM — ai.js. Spacing-aware AI opponent: approaches to its
// preferred range, blocks sometimes, punishes whiffed heavies, dashes out
// of corners. Decisions run on a seeded RNG so a seeded playthrough is
// deterministic. Each fighter has its own plan set — THORN spaces at whip
// range, IDOL closes in to slam, BLOOM zones with darts and spores, CLAW
// rushes down with fast claws.
(function () {
  'use strict';
  var clamp = window.EMBER.util.clamp;

  function createAI(seed) {
    return {
      rng: window.EMBER.util.mulberry32(seed || 7),
      thinkT: 0, plan: 'approach', planT: 0, aggression: 0.5 + (seed % 5) * 0.05,
    };
  }

  function aiInput(ai, self, opp, ctx) {
    var out = { left: false, right: false, jab: false, heavy: false, block: false, super: false, dash: false, jump: false };
    var rng = ai.rng;
    var dx = opp.x - self.x;
    var dist = Math.abs(dx);
    var dirTo = dx > 0 ? 1 : -1;
    var toward = self.x < opp.x ? 'right' : 'left';
    var away = self.x < opp.x ? 'left' : 'right';
    var busy = ['jab', 'heavy', 'fwdJab', 'fwdHeavy', 'backJab', 'backHeavy', 'stagger', 'super', 'ko'].indexOf(self.state) >= 0;

    ai.thinkT--;
    if (ai.thinkT <= 0) {
      ai.thinkT = 8 + Math.floor(rng() * 14);
      var ATTACK_STATES = window.EMBER.fighters.ATTACK_STATES;
      var oppAttacking = ATTACK_STATES.indexOf(opp.state) >= 0 && opp.stateT <= 6;
      var oppMove = ATTACK_STATES.indexOf(opp.state) >= 0 ? window.EMBER.fighters.moveFor(opp.defKey, opp.state) : null;
      var oppWhiffed = !!oppMove && opp.stateT > oppMove.startup + oppMove.active;
      // the training dummy is a BLOCKING dummy — it holds its guard so
      // the lab player can practise breaking it (75% block when the
      // opponent swings in range, vs ~45% in a real match). Only in
      // training mode (main.js sets ai.trainingDummy); the record match
      // uses the normal AI, so the record is unaffected.
      if (ai.trainingDummy && oppAttacking && dist < 2.6 && rng() < 0.75) ai.plan = 'block';
      else if (self.defKey === 'BLOOM') {
        // Zoner: keep the gap, toss darts, plant spores, lob over the
        // approach. BLOOM never walks into range on purpose.
        var cornered = (self.facing === 1 && self.x < -4.2) || (self.facing === -1 && self.x > 4.2);
        if ((cornered || dist < 1.5) && dist < 2.0) ai.plan = 'retreat';
        else if (oppAttacking && dist < 2.2 && rng() < 0.5) ai.plan = 'block';
        else if (self.meter >= 100 && dist < 2.6 && rng() < 0.55) ai.plan = 'super';
        else if (dist < 1.6) ai.plan = 'retreat';
        else if (dist >= 2.6 && dist <= 4.2 && rng() < 0.35) ai.plan = 'mortar'; // lob a spore over the gap
        else if (dist < 2.6 && rng() < 0.4) ai.plan = 'trap'; // plant a seed trap
        else if (dist >= 2.0 && dist <= 4.6) ai.plan = 'zone'; // toss a dart
        else if (dist > 4.6) ai.plan = 'zone';
        else ai.plan = 'space';
      } else if (self.defKey === 'IDOL') {
        // Grappler: close the distance at all costs, slam when in range.
        // The maul's real advantage is armour + damage, not speed — so:
        // jab up close, slam from the safe band or on a whiff punish,
        // block when the opponent swings, super in range (the shockwave
        // hits at 3.0m, past the maul's 1.9m reach).
        if (oppAttacking && dist < 2.2 && rng() < 0.5) ai.plan = 'block';
        else if (self.meter >= 100 && dist < 3.0 && rng() < 0.6) ai.plan = 'super';
        else if (oppWhiffed && dist <= self.def.heavyRange) ai.plan = 'slam';
        else if (opp.state === 'stagger' && dist <= self.def.heavyRange) ai.plan = 'slam';
        else if (dist > 1.2 && dist <= 2.4 && rng() < 0.25) ai.plan = 'hook'; // QUAKE SLAM: the big forward slam
        else if (dist <= self.def.jabRange) ai.plan = 'attack';
        else if (dist > self.def.jabRange && dist <= self.def.heavyRange * 0.95 && rng() < 0.45) ai.plan = 'slam';
        else if (dist > 3.4 && rng() < 0.25) ai.plan = 'chase';
        else ai.plan = 'approach';
      } else if (self.defKey === 'THORN') {
        // Spacing: hold the whip band (2.0–2.6m) — the whip out-ranges
        // everyone, but it is slow to recover, so THORN never walks in.
        // Snag from range, jab if they close, block when they swing,
        // super (VINE SNAG, 3.2m grab) when the meter is full.
        if (oppAttacking && dist < 2.2 && rng() < 0.5) ai.plan = 'block';
        else if (self.meter >= 100 && dist < 3.2 && rng() < 0.6) ai.plan = 'super';
        else if (oppWhiffed && dist <= self.def.heavyRange) ai.plan = 'punish';
        else if (dist > 2.6) ai.plan = 'approach';
        else if (dist < 1.6) ai.plan = 'retreat';
        else if (dist >= 2.0 && dist <= 2.8 && rng() < 0.65) ai.plan = 'whip'; // VINE LASH from the band
        else if (dist <= self.def.jabRange) ai.plan = 'attack';
        else ai.plan = 'space';
      } else if (self.defKey === 'CLAW') {
        // Rushdown: stay on the opponent, claw fast, never let them
        // breathe. HUNT decays if CLAW stops hitting, so the plan is
        // always pressure — jab up close, pounce from mid-range, super
        // (HUNT FRENZY) when the meter is full.
        if (oppAttacking && dist < 2.2 && rng() < 0.4) ai.plan = 'block';
        else if (self.meter >= 100 && dist < 2.4 && rng() < 0.6) ai.plan = 'super';
        else if (oppWhiffed && dist < 2.6) ai.plan = 'punish';
        else if (dist <= self.def.jabRange) ai.plan = 'attack';
        else if (dist > self.def.jabRange && dist <= 2.0 && rng() < 0.5) ai.plan = 'pounce'; // forward + jab, the gap-closer
        else if (dist > 3.4 && rng() < 0.35) ai.plan = 'chase';
        else ai.plan = 'approach';
      } else if (oppAttacking && dist < 2.2 && rng() < 0.45) ai.plan = 'block';
      else if (oppWhiffed && dist < 2.6) ai.plan = 'punish';
      else if (self.meter >= 100 && dist < 2.4 && rng() < 0.5) ai.plan = 'super';
      else if (dist > self.def.heavyRange * 0.9) ai.plan = 'approach';
      else if (rng() < 0.55) ai.plan = 'attack';
      else if (Math.abs(self.x) > 4.4 && rng() < 0.6) ai.plan = 'retreat';
      else ai.plan = 'space';
      ai.planT = 20 + Math.floor(rng() * 30);
    }
    ai.planT--;

    if (busy) return out;
    if (self.state === 'block' && ai.plan !== 'block') { out.block = false; return out; }

    switch (ai.plan) {
      case 'slam': // IDOL: the maul — heavy at 1.9 range
        out.heavy = true;
        break;
      case 'hook': // IDOL: QUAKE SLAM — forward + heavy, the big slam
        out[toward] = true; out.heavy = true;
        break;
      case 'whip': // THORN: VINE LASH or COIL SLAM — the long whip, mixed so IDOL cannot read it
        if (rng() < 0.5) { out[toward] = true; out.heavy = true; }
        else out.heavy = true;
        break;
      case 'pounce': // CLAW: POUNCE — forward + jab, the gap-closer
        out[toward] = true; out.jab = true;
        break;
      case 'mortar': // BLOOM: SPORE LOB — forward + heavy, a lobbed seed
        out[toward] = true; out.heavy = true;
        break;
      case 'chase': // close the gap fast
        if (dirTo === 1) out.right = true; else out.left = true;
        out.dash = true;
        break;
      case 'zone': // BLOOM: stand off and toss a dart
        out.heavy = true;
        break;
      case 'trap': // BLOOM: plant a SEED TRAP — heavy while moving away
        if (dirTo === 1) out.left = true; else out.right = true;
        out.heavy = true;
        break;
      case 'block':
        out.block = true;
        break;
      case 'punish':
        if (dirTo === 1) out.right = true; else out.left = true;
        if (dist < self.def.jabRange + 0.1) out.jab = true;
        break;
      case 'super':
        if (dist < self.def.heavyRange + 0.4) out.super = true;
        else if (dirTo === 1) out.right = true; else out.left = true;
        break;
      case 'approach':
        if (dirTo === 1) out.right = true; else out.left = true;
        if (dist > 3.4 && rng() < 0.06) out.dash = true;
        break;
      case 'attack': {
        var r = rng();
        if (dist <= self.def.jabRange) {
          if (r < 0.35) out.jab = true;
          else if (r < 0.6) { out[toward] = true; out.jab = true; }
          else if (r < 0.85) { out[away] = true; out.jab = true; }
          else if (r < 0.92) { out[toward] = true; out.heavy = true; }
          else { out[away] = true; out.heavy = true; }
        } else if (dist <= self.def.heavyRange) {
          if (r < 0.4) out.heavy = true;
          else if (r < 0.7) { out[toward] = true; out.heavy = true; }
          else { out[away] = true; out.heavy = true; }
        } else if (dirTo === 1) out.right = true; else out.left = true;
        break;
      }
      case 'retreat':
        if (dirTo === 1) out.left = true; else out.right = true;
        if (rng() < 0.05) out.dash = true;
        break;
      default: // space: hold ground, jab if they walk in
        if (dist <= self.def.jabRange && rng() < 0.25) out.jab = true;
        if (rng() < 0.04) out.jump = true;
        break;
    }
    return out;
  }

  window.EMBER.ai = { createAI, aiInput };
})();
