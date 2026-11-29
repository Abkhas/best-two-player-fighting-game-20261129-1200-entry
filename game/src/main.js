// EMBERFALL — main.js. Game loop, match flow (menu/intro/fight/roundEnd/
// matchEnd), capture staging (?shot=cover|footsies|parry|super&seed=N),
// and record mode (?record=1: seeded AI vs AI, writes window.__record).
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

  var canvas = document.getElementById('game');
  var view = R.init(canvas);
  var fx = R.makeFx(view.scene);

  var brassView = window.EMBER.fighters.buildBrass();
  var cinderView = window.EMBER.fighters.buildCinder();
  view.scene.add(brassView.root);
  view.scene.add(cinderView.root);

  var hud = UI.buildHUD(document.getElementById('app'));

  var ctx = { hitStop: 0, shake: 0, fx: [] };
  var p1 = C.createFighter('BRASS', -1.4, 1);
  var p2 = C.createFighter('CINDER', 1.4, -1);
  var ai1 = window.EMBER.ai.createAI(SEED);
  var ai2 = window.EMBER.ai.createAI(SEED + 6);
  var p2Human = false;

  var mode = 'menu'; // menu | intro | fight | roundEnd | matchEnd
  var modeT = 0;
  var round = 1;
  var timerFrames = 99 * 60;
  var frame = 0;
  var timeScale = 1;
  var recordEvents = [];
  var recordDone = false;
  var simFrames = 0;
  var trailHist = [];

  function logEvent(type, detail) {
    recordEvents.push({ t: +(simFrames / 60).toFixed(2), round: round, type: type, detail: detail || '' });
  }

  function startMatch() {
    p1 = C.createFighter('BRASS', -1.4, 1);
    p2 = C.createFighter('CINDER', 1.4, -1);
    round = 1;
    hud.menu.style.display = 'none';
    startRound();
  }

  function startRound() {
    p1.x = -1.4; p1.y = 0; p1.state = 'idle'; p1.stateT = 0; p1.health = 100; p1.facing = 1;
    p2.x = 1.4; p2.y = 0; p2.state = 'idle'; p2.stateT = 0; p2.health = 100; p2.facing = -1;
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
      if (RECORD) finishRecord(winner);
    } else {
      round++;
      startRound();
    }
  }

  function finishRecord(winner) {
    if (recordDone) return;
    recordDone = true;
    window.__record = {
      game: 'EMBERFALL', seed: SEED,
      winner: winner.defKey, score: p1.roundsWon + '-' + p2.roundsWon,
      rounds: round, duration_s: +(simFrames / 60).toFixed(1),
      p1: { health: Math.round(p1.health), meter: Math.round(p1.meter), parries: p1.parries, counterHits: p1.counterHits, supers: p1.supersUsed },
      p2: { health: Math.round(p2.health), meter: Math.round(p2.meter), parries: p2.parries, counterHits: p2.counterHits, supers: p2.supersUsed },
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
    // dash trail for CINDER
    trailHist.unshift({ x: p2.x, y: 0.9 + p2.y });
    if (trailHist.length > 6) trailHist.pop();
    if (p2.state === 'dash') {
      for (var i = 0; i < Math.min(3, trailHist.length); i++) {
        var g = fx.ghosts[i];
        if (g) {
          g.mesh.position.set(trailHist[i].x, trailHist[i].y, 0);
          g.mesh.visible = true; g.life = 8;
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
    R.pose(brassView, p1, frame);
    R.pose(cinderView, p2, frame);
    R.updateFx(fx, CAPTURE ? 0 : 1);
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
      p1: { health: p1.health, meter: p1.meter, roundsWon: p1.roundsWon },
      p2: { health: p2.health, meter: p2.meter, roundsWon: p2.roundsWon },
      timer: timerFrames / 60, round: round,
    };
  }

  // ---- capture staging ----
  var SHOTS = {
    cover: function () {
      round = 2; p1.roundsWon = 1; p2.roundsWon = 1; timerFrames = 42 * 60;
      C.applyStage(p1, { health: 70, meter: 100, x: -1.5, state: 'heavy', stateT: 16, facing: 1 });
      C.applyStage(p2, { health: 30, meter: 50, x: 1.5, state: 'block', stateT: 4, facing: -1 });
      p2.parryT = 0; p2.blocking = true;
      // pinned cover pose: arm forward-down, hammer head lands on CINDER's
      // guard at chest height (arm 0.5 + short hammer = head at the spark)
      p1.poseOverride = { armR: 0.65, armL: 0.2, hips: -0.18, head: -0.1, hammer: 0 };
      R.spawnSpark(fx, 0.05, 1.3, 0.3, true);
      R.spawnSpark(fx, -0.15, 1.1, 0.3, false);
      UI.callout(hud, 'COUNTER HIT ×4 · PUNISH', '');
      UI.showCombo(hud, 4);
      hud.ghost1 = 82; hud.ghost2 = 44;
    },
    footsies: function () {
      round = 1; timerFrames = 78 * 60;
      C.applyStage(p1, { health: 88, meter: 50, x: -1.8, state: 'idle', stateT: 0, facing: 1 });
      C.applyStage(p2, { health: 92, meter: 50, x: 1.6, state: 'dash', stateT: 6, facing: -1 });
      fx.arc.position.set(p1.x, 1.25, 0);
      fx.arc.visible = true;
      // dash trail ghosts, frozen mid-trail
      [[1.9, 0.9], [2.2, 0.9], [2.5, 0.9]].forEach(function (pt, i) {
        var g = fx.ghosts[i];
        g.mesh.position.set(pt[0], pt[1], 0);
        g.mesh.visible = true; g.life = 8;
      });
      UI.callout(hud, 'READ THE RANGE', 'hammer reach vs fox dash');
      hud.ghost1 = 88; hud.ghost2 = 92;
    },
    parry: function () {
      round = 2; p1.roundsWon = 1; p2.roundsWon = 0; timerFrames = 55 * 60;
      C.applyStage(p1, { health: 65, meter: 40, x: -0.7, state: 'stagger', stateT: 4, facing: 1 });
      C.applyStage(p2, { health: 74, meter: 70, x: 0.75, state: 'block', stateT: 3, facing: -1 });
      p2.blocking = true;
      // parry flash: a tight gold ring at CINDER's guard, not a giant halo
      fx.parryRing.mesh.position.set(0.35, 1.25, 0.4);
      fx.parryRing.mesh.visible = true; fx.parryRing.life = 7;
      // one spark at the guard, two small ones as BRASS's stagger stars
      R.spawnSpark(fx, 0.35, 1.35, 0.4, false);
      R.spawnSpark(fx, -0.75, 2.25, 0.4, false);
      var sp = R.toScreen(view.camera, 0.15, 1.7, 0);
      UI.damageNumber(hud, sp.x - 40, sp.y - 10, '1', '#cfe8ff');
      UI.damageNumber(hud, sp.x + 10, sp.y - 40, '1', '#cfe8ff');
      UI.callout(hud, 'PERFECT PARRY +20', 'CINDER turns the hammer');
      hud.ghost1 = 65; hud.ghost2 = 74;
    },
    super: function () {
      round = 3; p1.roundsWon = 1; p2.roundsWon = 1; timerFrames = 23 * 60;
      C.applyStage(p1, { health: 80, meter: 0, x: 0.1, state: 'super', stateT: 11, facing: 1 });
      p1.y = 0;
      C.applyStage(p2, { health: 18, meter: 30, x: 1.9, state: 'ko', stateT: 8, facing: -1 });
      fx.shock.position.x = 0.1;
      fx.shock.visible = true; fx.shockLife = 11;
      R.spawnSpark(fx, 0.1, 0.6, 0.3, true);
      UI.callout(hud, 'MOLTEN SLAM', 'BRASS spends the meter');
      hud.ghost1 = 80; hud.ghost2 = 26;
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
    if (CAPTURE) {
      renderFrame();
      return;
    }
    if (mode === 'menu') {
      if (window.EMBER.input.startPressed) {
        SND.unlock(); SND.hum();
        startMatch();
      }
      // idle attract: slow camera drift + fighters idle
      R.pose(brassView, p1, frame);
      R.pose(cinderView, p2, frame);
      R.updateFx(fx, 1);
      view.renderer.render(view.scene, view.camera);
      UI.update(hud, hudState());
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
      if (modeT > 240 && !RECORD) {
        hud.menu.style.display = 'block';
        mode = 'menu';
      }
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
    // record safety: force a finish if the sim runs too long
    if (RECORD && !recordDone && simFrames > 60 * 60 * 6) {
      var w = p1.health >= p2.health ? p1 : p2;
      if (w.roundsWon < 2) w.roundsWon = 2;
      finishRecord(w);
    }
  }

  // ---- boot ----
  if (CAPTURE) {
    if (!SHOTS[SHOT]) { document.body.innerHTML = '<div style="color:#fff">unknown shot ' + SHOT + '</div>'; }
    else { stageShot(SHOT); }
  } else if (RECORD) {
    hud.menu.style.display = 'none';
    startMatch();
  }
  requestAnimationFrame(loop);
})();
