// TIDEFALL — ai.js. Spacing-aware AI opponent: approaches to its preferred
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
    // direction keys: toward the opponent / away from them (relative to x)
    var toward = self.x < opp.x ? 'right' : 'left';
    var away = self.x < opp.x ? 'left' : 'right';
    var busy = ['jab', 'heavy', 'fwdJab', 'fwdHeavy', 'backJab', 'backHeavy', 'stagger', 'super', 'ko'].indexOf(self.state) >= 0;

    ai.thinkT--;
    if (ai.thinkT <= 0) {
      ai.thinkT = 8 + Math.floor(rng() * 14);
      // re-plan
      // v11: oppAttacking must cover ALL attack states, not just the
      // neutral jab/heavy — the old check missed the directional moves
      // (fwdJab/LASH, backJab/KNEE, fwdHeavy/HOOK...), which are most of
      // what the AI throws. That is why the AI almost never blocked
      // (0 blocks in the v10 record) and why the training dummy never
      // saw an attack to block — the guard break could not trigger.
      // oppWhiffed likewise uses the move's own frames, not the neutral
      // heavy's, so a whiffed directional heavy is punishable too.
      var ATTACK_STATES = window.EMBER.fighters.ATTACK_STATES;
      var oppAttacking = ATTACK_STATES.indexOf(opp.state) >= 0 && opp.stateT <= 6;
      var oppMove = ATTACK_STATES.indexOf(opp.state) >= 0 ? window.EMBER.fighters.moveFor(opp.defKey, opp.state) : null;
      var oppWhiffed = !!oppMove && opp.stateT > oppMove.startup + oppMove.active;
      // v11: the training dummy is a BLOCKING dummy — it holds its guard
      // so the lab player can practise breaking it (75% block when the
      // opponent swings in range, vs ~45% in a real match). Only in
      // training mode (main.js sets ai.trainingDummy); the record match
      // uses the normal AI, so the record is unaffected.
      if (ai.trainingDummy && oppAttacking && dist < 2.6 && rng() < 0.75) ai.plan = 'block';
      else if (self.defKey === 'TIDE') {
        // Zoner: keep the gap, toss bubbles, pool the approach, slip out
        // when cornered. TIDE never walks into range on purpose.
        var cornered = (self.facing === 1 && self.x < -4.2) || (self.facing === -1 && self.x > 4.2);
        if ((cornered || dist < 1.5) && self.flickerCd <= 0 && dist < 2.0) ai.plan = 'flicker';
        else if (oppAttacking && dist < 2.2 && rng() < 0.5) ai.plan = 'block';
        else if (self.meter >= 100 && dist < 2.6 && rng() < 0.55) ai.plan = 'super';
        else if (dist < 1.6) ai.plan = 'retreat';
        else if (dist >= 2.6 && dist <= 4.2 && rng() < 0.35) ai.plan = 'mortar'; // lob a shell over the gap
        else if (dist < 2.6 && rng() < 0.4) ai.plan = 'trap';
        else if (dist >= 2.0 && dist <= 4.6) ai.plan = 'zone';
        else if (dist > 4.6) ai.plan = 'zone';
        else ai.plan = 'space';
      } else if (self.defKey === 'STORM') {
        // Grappler: close the distance at all costs, but NEVER spam the
        // 16f snatch at point-blank — a 4f jab counters it every time (the
        // record proved it: 33 counter hits). The snatch's real advantage is
        // its 2.2 m reach: at 1.1–2.2 m the opponent's jab cannot reach but
        // the snatch can. So: jab up close, snatch from the safe band or on a
        // whiff punish, block when the opponent swings, super in range.
        if (oppAttacking && dist < 2.2 && rng() < 0.5) ai.plan = 'block';
        else if (self.meter >= 100 && dist < 2.4 && rng() < 0.6) ai.plan = 'super';
        else if (oppWhiffed && dist <= self.def.heavyRange) ai.plan = 'grab';
        else if (opp.state === 'stagger' && dist <= self.def.heavyRange) ai.plan = 'grab'; // parry punish: the grappler's free snatch
        else if (dist > 1.2 && dist <= 2.4 && rng() < 0.25) ai.plan = 'hook'; // DIVE: the big wing dive at snatch range
        else if (dist <= self.def.jabRange) ai.plan = 'attack';
        else if (dist > self.def.jabRange && dist <= self.def.heavyRange * 0.95 && rng() < 0.45) ai.plan = 'grab';
        else if (dist > 3.4 && rng() < 0.25) ai.plan = 'chase';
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
      case 'grab': // STORM: the command snatch — heavy at 2.2 range
        out.heavy = true;
        break;
      case 'hook': // STORM: DIVE — forward + heavy, the big wing dive
        out[toward] = true; out.heavy = true;
        break;
      case 'mortar': // TIDE: SHELL — forward + heavy, a lobbed shell
        out[toward] = true; out.heavy = true;
        break;
      case 'chase': // STORM: dash in to close the gap
        if (dirTo === 1) out.right = true; else out.left = true;
        out.dash = true;
        break;
      case 'zone': // TIDE: stand off and toss a bubble BOLT
        out.heavy = true;
        break;
      case 'trap': // TIDE: heavy while moving away plants a tide POOL
        if (dirTo === 1) out.left = true; else out.right = true;
        out.heavy = true;
        break;
      case 'flicker': // TIDE: slip away from the corner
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
      case 'attack': {
        // directional variety: neutral jab/heavy, a forward lunge, or a
        // retreat poke — the four new moves, not just jab/heavy. A heavy
        // at jab range is a real mixup (slow, but the opponent may block),
        // so the AI throws one ~15% of the time instead of only jabbing.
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
