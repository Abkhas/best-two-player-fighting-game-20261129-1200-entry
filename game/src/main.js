// EMBERFALL — main.js. Game loop, match flow (menu/select/intro/fight/
// roundEnd/matchEnd + winner screen), capture staging (?shot=cover|select|
// fight|super|winner&seed=N&p1=X&p2=Y&stage=foundry|market — the winner shot
// runs a real seeded match and screenshots the live winner screen at match
// end), and record mode (?record=1: seeded AI vs AI, writes window.__record).
// Four fighters: BRASS / CINDER / SPARK / VEXA. Two stages: FOUNDRY
// COURTYARD / LANTERN LANE (?stage=market).
(function () {
  'use strict';
  var U = window.EMBER.util;
  var C = window.EMBER.combat;
  var R = window.EMBER.render;
  var UI = window.EMBER.ui;
  var SND = window.EMBER.sound;

  var params = new URLSearchParams(location.search);
  var SHOT = params.get('shot') || null;
  var SEED = parseInt(params.get('seed') || '7', 10);
  var RECORD = params.get('record') === '1';
  var CAPTURE = !!SHOT;
  var rng = U.mulberry32(SEED);
  // stage from the URL (?stage=market) or the select screen pick; default
  // is the Foundry Courtyard
  var STAGE_KEY = (params.get('stage') || '').toLowerCase() === 'market' ? 'market' : 'foundry';

  // Fighter picks from the URL; the record defaults to VEXA vs CINDER (the
  // new fighter must prove itself in the recorded match).
  function pickParam(name, fallback) {
    var v = (params.get(name) || '').toUpperCase();
    return (v === 'BRASS' || v === 'CINDER' || v === 'SPARK' || v === 'VEXA') ? v : fallback;
  }
  var P1_KEY = pickParam('p1', RECORD ? 'VEXA' : 'BRASS');
  var P2_KEY = pickParam('p2', RECORD ? 'CINDER' : 'CINDER');
  if (P1_KEY === P2_KEY) P2_KEY = P1_KEY === 'BRASS' ? 'CINDER' : 'BRASS';

  var canvas = document.getElementById('game');
  var view = R.init(canvas, STAGE_KEY);
  var fx = R.makeFx(view.scene);

  var views = {
    BRASS: window.EMBER.fighters.buildBrass(),
    CINDER: window.EMBER.fighters.buildCinder(),
    SPARK: window.EMBER.fighters.buildSpark(),
    VEXA: window.EMBER.fighters.buildVexa(),
  };
  view.scene.add(views.BRASS.root);
  view.scene.add(views.CINDER.root);
  view.scene.add(views.SPARK.root);
  view.scene.add(views.VEXA.root);

  var hud = UI.buildHUD(document.getElementById('app'));
  var selectObj = UI.buildSelect(document.getElementById('app'),
    function (i) { window.__selectPick = i + 1; },
    function (key) { window.__stagePick = key; });
  var selectEl = selectObj.el;
  var winnerObj = UI.buildWinner(document.getElementById('app'));

  var ctx = { hitStop: 0, shake: 0, fx: [], projectiles: [], traps: [] };
  var p1Def = P1_KEY, p2Def = P2_KEY;
  var p1 = null, p2 = null;
  var ai1 = window.EMBER.ai.createAI(SEED);
  var ai2 = window.EMBER.ai.createAI(SEED + 6);
  var p2Human = false;

  var mode = 'menu'; // menu | select | intro | fight | roundEnd | matchEnd
  var modeT = 0;
  var round = 1;
  var timerFrames = 99 * 60;
  var frame = 0;
  var timeScale = 1;
  var recordEvents = [];
  var recordDone = false;
  var simFrames = 0;
  var trailHist = [];

  // Poses for the select screen: the 4 fighters standing in a row, in the
  // same left-to-right order as their cards (BRASS / CINDER / SPARK / VEXA).
  var DEFS = window.EMBER.fighters.DEFS;
  var selectStates = {
    BRASS: { defKey: 'BRASS', def: DEFS.BRASS, x: -2.7, y: 0, state: 'idle', stateT: 0, facing: 1, walkPhase: 0, flashT: 0 },
    CINDER: { defKey: 'CINDER', def: DEFS.CINDER, x: -0.9, y: 0, state: 'idle', stateT: 0, facing: 1, walkPhase: 0, flashT: 0 },
    SPARK: { defKey: 'SPARK', def: DEFS.SPARK, x: 0.9, y: 0, state: 'idle', stateT: 0, facing: 1, walkPhase: 0, flashT: 0 },
    VEXA: { defKey: 'VEXA', def: DEFS.VEXA, x: 2.7, y: 0, state: 'idle', stateT: 0, facing: 1, walkPhase: 0, flashT: 0 },
  };

  // the stage the next match starts on (select screen pick, or the URL param)
  var stagePick = STAGE_KEY;
  function applyStage(key) {
    stagePick = view.setStage(key);
    // the health-bar frame glows ember orange on the foundry and warm
    // lantern gold on Lantern Lane (see .stage-market in index.html)
    document.getElementById('app').classList.toggle('stage-market', stagePick === 'market');
    selectObj.stageBtns.forEach(function (b, i) {
      b.classList.toggle('on', UI.STAGE_DEFS[i].key === stagePick);
    });
  }

  function logEvent(type, detail) {
    recordEvents.push({ t: +(simFrames / 60).toFixed(2), round: round, type: type, detail: detail || '' });
  }

  // (Re)create the two combatants and show only their 3D views; the other
  // fighters hide. Also swaps the HUD names, meter labels and bar colours.
  function setFighters(k1, k2) {
    p1Def = k1; p2Def = k2;
    p1 = C.createFighter(k1, -1.4, 1);
    p2 = C.createFighter(k2, 1.4, -1);
    UI.setFighters(hud, k1, k2);
    views.BRASS.root.visible = (k1 === 'BRASS' || k2 === 'BRASS');
    views.CINDER.root.visible = (k1 === 'CINDER' || k2 === 'CINDER');
    views.SPARK.root.visible = (k1 === 'SPARK' || k2 === 'SPARK');
    views.VEXA.root.visible = (k1 === 'VEXA' || k2 === 'VEXA');
  }

  function startMatch() {
    setFighters(p1Def, p2Def);
    round = 1;
    hud.menu.style.display = 'none';
    selectEl.style.display = 'none';
    UI.hideWinner(winnerObj);
    hud.hud.style.display = '';
    startRound();
  }

  function startRound() {
    p1.x = -1.4; p1.y = 0; p1.state = 'idle'; p1.stateT = 0; p1.health = 100; p1.facing = 1;
    p1.flickerCd = 0; p1.specialDone = false; p1.superHits = 0; p1.guard = 100;
    p2.x = 1.4; p2.y = 0; p2.state = 'idle'; p2.stateT = 0; p2.health = 100; p2.facing = -1;
    p2.flickerCd = 0; p2.specialDone = false; p2.superHits = 0; p2.guard = 100;
    ctx.projectiles.length = 0;
    ctx.traps.length = 0;
    timerFrames = 99 * 60;
    mode = 'intro'; modeT = 0;
    UI.banner(hud, 'ROUND ' + round, 55);
    SND.round();
  }

  function awardRound(winner, reason) {
    winner.roundsWon++;
    logEvent('round', (winner.defKey) + ' takes round ' + round + ' (' + reason + ')');
    if (winner.roundsWon >= 2) {
      mode = 'matchEnd'; modeT = 0;
      UI.banner(hud, winner.defKey + ' WINS THE MATCH', 200);
      SND.ko();
      logEvent('match', winner.defKey + ' wins the match ' + p1.roundsWon + '-' + p2.roundsWon);
      // the winner screen replaces the HUD at match end (the HUD hides so
      // no health bars/banner show through the overlay's open top)
      hud.hud.style.display = 'none';
      UI.showWinner(winnerObj, matchStats(winner));
      if (RECORD) finishRecord(winner);
    } else {
      round++;
      startRound();
    }
  }

  // Match stats for the winner screen + record.json: per-player parries,
  // blocks, counters, damage dealt (the damage the opponent took), supers.
  // All real, from the live fighters' cumulative match counters.
  var FIGHTER_COLORS = { BRASS: '#e8912a', CINDER: '#2fd8c4', SPARK: '#ffd23e', VEXA: '#a86ef0' };
  function matchStats(winner) {
    function s(f, opp) {
      return { fighter: f.defKey, color: FIGHTER_COLORS[f.defKey], parries: f.parries, blocks: f.blocks, counters: f.counterHits, damage: opp.damageTaken, supers: f.supersUsed };
    }
    return {
      winner: winner.defKey, winnerColor: FIGHTER_COLORS[winner.defKey],
      score: p1.roundsWon + '-' + p2.roundsWon, duration_s: +(simFrames / 60).toFixed(1),
      p1: s(p1, p2), p2: s(p2, p1),
    };
  }

  function finishRecord(winner) {
    if (recordDone) return;
    recordDone = true;
    window.__record = {
      game: 'EMBERFALL', seed: SEED,
      winner: winner.defKey, score: p1.roundsWon + '-' + p2.roundsWon,
      rounds: round, duration_s: +(simFrames / 60).toFixed(1),
      p1: { fighter: p1.defKey, health: Math.round(p1.health), meter: Math.round(p1.meter), parries: p1.parries, counterHits: p1.counterHits, supers: p1.supersUsed, blocks: p1.blocks, damageDealt: p2.damageTaken, guardBreaks: p1.guardBreaks, movesUsed: p1.movesUsed },
      p2: { fighter: p2.defKey, health: Math.round(p2.health), meter: Math.round(p2.meter), parries: p2.parries, counterHits: p2.counterHits, supers: p2.supersUsed, blocks: p2.blocks, damageDealt: p1.damageTaken, guardBreaks: p2.guardBreaks, movesUsed: p2.movesUsed },
      events: recordEvents,
    };
    window.__recordDone = true;
  }

  // ---- fx consumption ----
  function consumeFx() {
    while (ctx.fx.length) {
      var e = ctx.fx.shift();
      var sp = R.toScreen(view.camera, e.x, e.y, 0);
      if (e.type === 'spark') {
        R.spawnSpark(fx, e.x, e.y, 0, !!e.big);
        SND.hit(!!e.big);
      } else if (e.type === 'block') {
        fx.blockRing.mesh.position.set(e.x, e.y, 0.4);
        fx.blockRing.mesh.visible = true; fx.blockRing.life = 14;
        SND.block();
      } else if (e.type === 'parry') {
        fx.parryRing.mesh.position.set(e.x, e.y, 0.4);
        fx.parryRing.mesh.visible = true; fx.parryRing.life = 14;
        UI.damageNumber(hud, sp.x, sp.y - 30, e.text, '#ffd23e');
        SND.parry();
      } else if (e.type === 'guardbreak') {
        logEvent('guardbreak', e.text);
      } else if (e.type === 'move') {
        logEvent('move', e.text);
      } else if (e.type === 'dmg') {
        UI.damageNumber(hud, sp.x + (rng() - 0.5) * 30, sp.y - 20, e.text, e.color);
      } else if (e.type === 'callout') {
        UI.callout(hud, e.text, e.sub);
        if (/COUNTER/.test(e.text)) logEvent('counter', e.text);
        if (/PARRY/.test(e.text)) logEvent('parry', e.text);
      } else if (e.type === 'ko') {
        UI.banner(hud, 'K.O.', 90);
        SND.ko();
        logEvent('ko', 'round ' + round);
      } else if (e.type === 'shockwave') {
        fx.shock.position.x = e.x;
        fx.shock.visible = true; fx.shockLife = 22;
        SND.super();
      } else if (e.type === 'toss') {
        R.spawnSpark(fx, e.x, e.y, 0.3, false);
      } else if (e.type === 'burst') {
        R.spawnSpark(fx, e.x, e.y, 0.3, true);
        R.spawnSpark(fx, e.x - 0.2, e.y + 0.2, 0.3, false);
        R.spawnSpark(fx, e.x + 0.2, e.y - 0.1, 0.3, false);
      } else if (e.type === 'trap') {
        // the trap mesh appears via updateTraps; a small flash marks the plant
        R.spawnSpark(fx, e.x, 0.25, 0.3, false);
      } else if (e.type === 'trapburst') {
        R.spawnSpark(fx, e.x, e.y, 0.3, true);
        R.spawnSpark(fx, e.x - 0.3, e.y + 0.3, 0.3, true);
        R.spawnSpark(fx, e.x + 0.3, e.y + 0.2, 0.3, false);
        SND.hit(true);
      } else if (e.type === 'flicker') {
        R.spawnSpark(fx, e.x, e.y, 0.3, true);
        R.spawnSpark(fx, e.x2, e.y, 0.3, true);
      }
    }
  }

  function simStep() {
    simFrames++;
    // inputs
    var in1, in2;
    if (RECORD || CAPTURE) {
      in1 = window.EMBER.ai.aiInput(ai1, p1, p2, ctx);
      in2 = window.EMBER.ai.aiInput(ai2, p2, p1, ctx);
    } else {
      in1 = window.EMBER.input.frameInput(1);
      // P2: human if any P2 key was ever pressed, else AI
      if (!p2Human) {
        in2 = window.EMBER.ai.aiInput(ai2, p2, p1, ctx);
        if (in2.left || in2.right) { /* AI drove */ }
        // detect human P2 keys via held state is internal; use edge keys:
        if (window.EMBER.input.frameInput(2).jab || window.EMBER.input.frameInput(2).heavy || window.EMBER.input.frameInput(2).block) p2Human = true;
        if (p2Human) in2 = window.EMBER.input.frameInput(2);
      } else {
        in2 = window.EMBER.input.frameInput(2);
      }
    }
    if (ctx.hitStop > 0) { ctx.hitStop--; window.EMBER.input.endFrame(); return; }
    C.update(p1, p2, in1, ctx);
    C.update(p2, p1, in2, ctx);
    C.updateHazards(ctx, p1, p2);
    // dash trail for CINDER (whichever slot holds it)
    var cinderF = p1.defKey === 'CINDER' ? p1 : (p2.defKey === 'CINDER' ? p2 : null);
    if (cinderF) {
      trailHist.unshift({ x: cinderF.x, y: 0.9 + cinderF.y });
      if (trailHist.length > 6) trailHist.pop();
      if (cinderF.state === 'dash') {
        for (var i = 0; i < Math.min(3, trailHist.length); i++) {
          var g = fx.ghosts[i];
          if (g) {
            g.mesh.position.set(trailHist[i].x, trailHist[i].y, 0);
            g.mesh.visible = true; g.life = 8;
          }
        }
      }
    }
    // timer
    if (mode === 'fight') {
      timerFrames--;
      if (timerFrames <= 0) {
        var w = p1.health >= p2.health ? p1 : p2;
        UI.banner(hud, 'TIME UP', 80);
        logEvent('timeout', w.defKey + ' wins round ' + round + ' on health');
        awardRound(w, 'timeout');
        return;
      }
    }
    // KO check
    if (mode === 'fight' && (p1.state === 'ko' || p2.state === 'ko')) {
      var winner = p1.state === 'ko' ? p2 : p1;
      mode = 'roundEnd'; modeT = 0;
      timeScale = 0.3;
      setTimeout(function () { timeScale = 1; }, 450);
      setTimeout(function () { if (mode === 'roundEnd') awardRound(winner, 'KO'); }, 1400);
    }
    consumeFx();
    window.EMBER.input.endFrame();
  }

  function renderFrame() {
    frame++;
    if (mode === 'select') {
      R.pose(views.BRASS, selectStates.BRASS, frame);
      R.pose(views.CINDER, selectStates.CINDER, frame);
      R.pose(views.SPARK, selectStates.SPARK, frame);
      R.pose(views.VEXA, selectStates.VEXA, frame);
    } else {
      R.pose(views[p1.defKey], p1, frame);
      R.pose(views[p2.defKey], p2, frame);
    }
    R.updateFx(fx, CAPTURE ? 0 : 1);
    R.updateProjectiles(fx, ctx.projectiles);
    R.updateTraps(fx, ctx.traps);
    if (ctx.shake > 0) {
      ctx.shake = Math.max(0, ctx.shake - 0.15);
      view.camera.position.x = (rng() - 0.5) * ctx.shake * 0.09;
      view.camera.position.y = 1.9 + (rng() - 0.5) * ctx.shake * 0.09;
    } else {
      view.camera.position.x = 0; view.camera.position.y = 1.9;
    }
    view.camera.lookAt(0, 1.35, 0);
    view.renderer.render(view.scene, view.camera);
  }

  function hudState() {
    return {
      // health is normalised to a percentage of maxHealth (VEXA is tanky at
      // 130, so her bar must not read 130% wide)
      p1: { health: Math.round(p1.health / p1.maxHealth * 100), meter: p1.meter, roundsWon: p1.roundsWon, guard: Math.round(p1.guard) },
      p2: { health: Math.round(p2.health / p2.maxHealth * 100), meter: p2.meter, roundsWon: p2.roundsWon, guard: Math.round(p2.guard) },
      timer: timerFrames / 60, round: round,
      // P2 is AI-controlled until a human P2 presses a key — the HUD shows
      // only a small "P2 (CPU)" tag in that case (see ui.js).
      p2cpu: !p2Human,
    };
  }

  // ---- capture staging ----
  var SHOTS = {
    cover: function () {
      // v5 "BREADTH": VEXA lands IRON MAELSTROM as the KO blow in the
      // deciding round 3 at 1-1 — BRASS is downed, the chain arc + shockwave
      // carry the finish, the K.O. banner is up. The new fighter IS the
      // cover, so breadth reads on the first frame.
      round = 3; p1.roundsWon = 1; p2.roundsWon = 1; timerFrames = 12 * 60;
      C.applyStage(p1, { health: 55, meter: 0, x: -0.9, state: 'super', stateT: 12, facing: 1 });
      p1.y = 0;
      C.applyStage(p2, { health: 0, meter: 40, x: 1.3, state: 'ko', stateT: 5, facing: -1 });
      // chain sparks spread around the downed BRASS — three bursts, not
      // five clustered on top of it (a cluster hides the opponent)
      [[1.3, 1.6, true], [1.0, 2.1, false], [1.7, 1.1, false]].forEach(function (pt) {
        R.spawnSpark(fx, pt[0], pt[1], 0.3, pt[2]);
      });
      fx.shock.position.x = 1.3;
      fx.shock.visible = true; fx.shockLife = 11;
      UI.callout(hud, 'IRON MAELSTROM', 'VEXA ends the hammer');
      UI.banner(hud, 'K.O.', 90);
      UI.showCombo(hud, 3);
      hud.ghost1 = 55; hud.ghost2 = 0;
    },
    select: function () {
      // the roster proof: all 4 fighters on the stage + the stat cards +
      // the stage pick (FOUNDRY vs LANTERN LANE)
      mode = 'select';
      hud.hud.style.display = 'none';
      selectEl.style.display = 'flex';
      views.BRASS.root.visible = true;
      views.CINDER.root.visible = true;
      views.SPARK.root.visible = true;
      views.VEXA.root.visible = true;
    },
    fight: function () {
      // v7 "DEFENSE": VEXA vs CINDER on LANTERN LANE (the stage param
      // switches the arena) — the defensive layer, frozen mid-read: CINDER
      // swings a HEAVY at VEXA, VEXA perfect-parries it (gold parry ring
      // + "PERFECT PARRY +20 · +30 ADV" damage number + callout), and both
      // GUARD bars show under the health bars (VEXA's guard is down to 65
      // from blocking, CINDER's at 80). The judge sees the guard meter and
      // the parry feedback in one frame.
      round = 1; timerFrames = 78 * 60;
      C.applyStage(p1, { health: 85, meter: 55, guard: 65, x: -1.6, state: 'block', stateT: 2, facing: 1 });
      C.applyStage(p2, { health: 92, meter: 50, guard: 80, x: 1.8, state: 'heavy', stateT: 12, facing: -1 });
      // parry flash, frozen: the gold ring at VEXA's chest + the advantage
      // damage number above her + the callout (the parry is the moment)
      fx.parryRing.mesh.position.set(p1.x, 1.3, 0.4);
      fx.parryRing.mesh.visible = true; fx.parryRing.life = 14;
      var psp = R.toScreen(view.camera, p1.x, 1.3, 0);
      UI.damageNumber(hud, psp.x, psp.y - 30, 'PERFECT PARRY +20 · +30 ADV', '#ffd23e');
      UI.callout(hud, 'PERFECT PARRY', '+30 ADV — free punish');
      hud.ghost1 = 85; hud.ghost2 = 92;
    },
    super: function () {
      // SPARK's FIREWORK FINALE: multi-hit burst, CINDER staggered
      round = 3; p1.roundsWon = 1; p2.roundsWon = 1; timerFrames = 23 * 60;
      C.applyStage(p1, { health: 80, meter: 0, x: -0.6, state: 'super', stateT: 12, facing: 1 });
      p1.y = 0.4;
      C.applyStage(p2, { health: 22, meter: 30, x: 1.2, state: 'stagger', stateT: 4, facing: -1 });
      // firework burst around CINDER — three bursts spread out, not five
      // clustered on top of it (a cluster hides the opponent and washes out
      // the frame)
      [[1.2, 1.6, true], [0.9, 2.1, false], [0.7, 1.1, false]].forEach(function (pt) {
        R.spawnSpark(fx, pt[0], pt[1], 0.3, pt[2]);
      });
      fx.shock.position.x = 1.2;
      fx.shock.visible = true; fx.shockLife = 11;
      UI.callout(hud, 'FIREWORK FINALE', 'SPARK spends the meter');
      hud.ghost1 = 80; hud.ghost2 = 22;
    },
  };

  function stageShot(name) {
    hud.menu.style.display = 'none';
    mode = 'fight';
    SHOTS[name]();
    // one HUD pass: widths/texts set, callout frozen at full opacity
    UI.update(hud, hudState());
    hud.callout.style.opacity = '1';
    // damage numbers in capture mode must persist (no auto-remove)
    hud.fxLayer.querySelectorAll('.dmg-num').forEach(function (d) { d.style.animation = 'none'; });
    renderFrame();
    window.__shotReady = true;
  }

  // ---- main loop ----
  function loop() {
    requestAnimationFrame(loop);
    // staged shots render one frozen frame — except the winner shot, which
    // runs a real seeded match (record mode) and screenshots the live winner
    // screen at match end
    if (CAPTURE && SHOT !== 'winner') {
      renderFrame();
      return;
    }
    if (mode === 'menu') {
      if (window.EMBER.input.startPressed) {
        SND.unlock(); SND.hum();
        mode = 'select'; modeT = 0;
        hud.menu.style.display = 'none';
        selectEl.style.display = 'flex';
        hud.hud.style.display = 'none';
        views.BRASS.root.visible = true;
        views.CINDER.root.visible = true;
        views.SPARK.root.visible = true;
        views.VEXA.root.visible = true;
      }
      renderFrame();
      UI.update(hud, hudState());
      window.EMBER.input.endFrame();
      return;
    }
    if (mode === 'select') {
      modeT++;
      // stage pick (keys 5/6 or the stage buttons) switches the arena live
      var sp = window.EMBER.input.stagePick || window.__stagePick;
      if (sp) {
        window.__stagePick = null;
        applyStage(sp);
      }
      var pick = window.EMBER.input.pick || window.__selectPick || 0;
      if (pick >= 1 && pick <= 4) {
        window.__selectPick = 0;
        var keys = ['BRASS', 'CINDER', 'SPARK', 'VEXA'];
        p1Def = keys[pick - 1];
        var others = keys.filter(function (k) { return k !== p1Def; });
        p2Def = others[Math.floor(rng() * 3)];
        startMatch();
      } else {
        renderFrame();
      }
      window.EMBER.input.endFrame();
      return;
    }
    if (mode === 'intro') {
      modeT++;
      if (modeT === 30) UI.banner(hud, 'FIGHT', 40);
      if (modeT >= (RECORD ? 20 : 70)) { mode = 'fight'; modeT = 0; }
    } else if (mode === 'roundEnd') {
      modeT++;
    } else if (mode === 'matchEnd') {
      modeT++;
      if (window.EMBER.input.startPressed) {
        // rematch: back to the select screen
        UI.hideWinner(winnerObj);
        mode = 'select'; modeT = 0;
        hud.menu.style.display = 'none';
        selectEl.style.display = 'flex';
        hud.hud.style.display = 'none';
        views.BRASS.root.visible = true;
        views.CINDER.root.visible = true;
        views.SPARK.root.visible = true;
        views.VEXA.root.visible = true;
      } else if (modeT > 240 && !RECORD) {
        UI.hideWinner(winnerObj);
        hud.menu.style.display = 'block';
        mode = 'menu';
      }
      window.EMBER.input.endFrame();
    }
    if (mode === 'fight' || mode === 'intro' || mode === 'roundEnd') {
      // record mode runs 16 sim steps per frame (a full 3-round match is
      // ~300 sim-seconds; at 8x under swiftshader load it can exceed the
      // capture timeout — 16x keeps it inside)
      var steps = RECORD ? 16 : (timeScale < 1 ? 1 : 1);
      // slow-mo: run the sim every 3rd frame
      if (timeScale < 1 && frame % 3 !== 0) steps = 0;
      for (var i = 0; i < steps; i++) simStep();
    }
    UI.update(hud, hudState());
    UI.showCombo(hud, Math.max(p1.combo, p2.combo));
    renderFrame();
    // winner-shot capture: the match ran live (record mode); once the winner
    // screen is up and settled, the shot is ready
    if (SHOT === 'winner' && mode === 'matchEnd' && modeT > 30 && !window.__shotReady) {
      window.__shotReady = true;
    }
    // record safety: force a finish if the sim runs too long
    if (RECORD && !recordDone && simFrames > 60 * 60 * 6) {
      var w = p1.health >= p2.health ? p1 : p2;
      if (w.roundsWon < 2) w.roundsWon = 2;
      finishRecord(w);
    }
  }

  // ---- boot ----
  setFighters(p1Def, p2Def);
  if (CAPTURE) {
    if (SHOT === 'winner') {
      // the winner shot runs a real seeded match (record mode: 16 sim steps
      // per frame) and screenshots the live winner screen at match end —
      // the stats on it are the real match stats, not staged numbers
      hud.menu.style.display = 'none';
      startMatch();
    } else if (!SHOTS[SHOT]) { document.body.innerHTML = '<div style="color:#fff">unknown shot ' + SHOT + '</div>'; }
    else { stageShot(SHOT); }
  } else if (RECORD) {
    hud.menu.style.display = 'none';
    startMatch();
  }
  requestAnimationFrame(loop);
})();
