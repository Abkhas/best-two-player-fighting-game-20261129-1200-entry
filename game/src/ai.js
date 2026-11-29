// EMBERFALL — ai.js. Spacing-aware AI opponent: approaches to its preferred
// range, blocks sometimes, punishes whiffed heavies, dashes out of corners.
// Decisions run on a seeded RNG so a seeded playthrough is deterministic.
(function () {
  'use strict';
  var clamp = window.EMBER.util.clamp;

  function createAI(seed) {
    return {
      rng: window.EMBER.util.mulberry32(seed || 7),
      thinkT: 0, plan: 'approach', planT: 0, aggression: 0.5 + (seed % 5) * 0.05,
    };
  }

  // Returns an input object {left,right,jab,heavy,block,super,dash,jump}.
  // Edge-triggered fields are true for exactly one frame.
  function aiInput(ai, self, opp, ctx) {
    var out = { left: false, right: false, jab: false, heavy: false, block: false, super: false, dash: false, jump: false };
    var rng = ai.rng;
    var dx = opp.x - self.x;
    var dist = Math.abs(dx);
    var dirTo = dx > 0 ? 1 : -1;
    var busy = ['jab', 'heavy', 'stagger', 'super', 'ko'].indexOf(self.state) >= 0;

    ai.thinkT--;
    if (ai.thinkT <= 0) {
      ai.thinkT = 8 + Math.floor(rng() * 14);
      // re-plan
      var oppAttacking = (opp.state === 'jab' || opp.state === 'heavy') && opp.stateT <= 6;
      var oppWhiffed = (opp.state === 'heavy' && opp.stateT > opp.def.heavyStartup + opp.def.heavyActive);
      if (self.defKey === 'SPARK') {
        // Zoner: keep the gap, toss fireballs, mine the approach, flicker out
        // when cornered. SPARK never walks into range on purpose.
        var cornered = (self.facing === 1 && self.x < -4.2) || (self.facing === -1 && self.x > 4.2);
        if ((cornered || dist < 1.5) && self.flickerCd <= 0 && dist < 2.0) ai.plan = 'flicker';
        else if (oppAttacking && dist < 2.2 && rng() < 0.5) ai.plan = 'block';
        else if (self.meter >= 100 && dist < 2.6 && rng() < 0.55) ai.plan = 'super';
        else if (dist < 1.6) ai.plan = 'retreat';
        else if (dist < 2.6 && rng() < 0.4) ai.plan = 'trap';
        else if (dist >= 2.0 && dist <= 4.6) ai.plan = 'zone';
        else if (dist > 4.6) ai.plan = 'zone';
        else ai.plan = 'space';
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
      case 'zone': // SPARK: stand off and toss an Ember fireball
        out.heavy = true;
        break;
      case 'trap': // SPARK: heavy while moving away plants a Spark Trap
        if (dirTo === 1) out.left = true; else out.right = true;
        out.heavy = true;
        break;
      case 'flicker': // SPARK: blink away from the corner
        out.dash = true;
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
      case 'attack':
        if (dist <= self.def.jabRange) out.jab = rng() < 0.7;
        else if (dist <= self.def.heavyRange) out.heavy = rng() < 0.6;
        else if (dirTo === 1) out.right = true; else out.left = true;
        break;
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
