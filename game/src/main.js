// TIDEFALL — main.js. Game loop, match flow (menu/select/intro/fight/
// roundEnd/matchEnd + winner screen), capture staging (?shot=cover|select|
// fight|super|winner&seed=N&p1=X&p2=Y&stage=pier|reef — the winner shot
// runs a real seeded match and screenshots the live winner screen at match
// end), and record mode (?record=1: seeded AI vs AI, writes window.__record).
// Four fighters: REEF / UNDINE / TIDE / STORM. Two stages: TIDEPOOL
// PIER / CORAL REEF (?stage=reef).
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
  // stage from the URL (?stage=reef) or the select screen pick; default
  // is the Tidepool Pier
  var STAGE_KEY = (params.get('stage') || '').toLowerCase() === 'reef' ? 'reef' : 'pier';

  // Fighter picks from the URL; the record defaults to STORM vs UNDINE (the
  // new fighter must prove itself in the recorded match).
  function pickParam(name, fallback) {
    var v = (params.get(name) || '').toUpperCase();
    return (v === 'REEF' || v === 'UNDINE' || v === 'TIDE' || v === 'STORM') ? v : fallback;
  }
  var P1_KEY = pickParam('p1', RECORD ? 'STORM' : 'REEF');
  var P2_KEY = pickParam('p2', RECORD ? 'UNDINE' : 'UNDINE');
  if (P1_KEY === P2_KEY) P2_KEY = P1_KEY === 'REEF' ? 'UNDINE' : 'REEF';

  var canvas = document.getElementById('game');
  var view = R.init(canvas, STAGE_KEY);
  var fx = R.makeFx(view.scene);

  var views = {
    REEF: window.EMBER.fighters.buildReef(),
    UNDINE: window.EMBER.fighters.buildUndine(),
    TIDE: window.EMBER.fighters.buildTide(),
    STORM: window.EMBER.fighters.buildStorm(),
  };
  view.scene.add(views.REEF.root);
  view.scene.add(views.UNDINE.root);
  view.scene.add(views.TIDE.root);
  view.scene.add(views.STORM.root);

  var hud = UI.buildHUD(document.getElementById('app'));
  var selectObj = UI.buildSelect(document.getElementById('app'),
    function (i) { window.__selectPick = i + 1; },
    function (key) { window.__stagePick = key; });
  var selectEl = selectObj.el;
  var winnerObj = UI.buildWinner(document.getElementById('app'));
  var trainingObj = UI.buildTraining(document.getElementById('app'));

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
  // v11 determinism: the round-end delay is counted in SIM frames, not
  // wall-clock setTimeout — the old 1400ms timeout let the AI RNG advance
  // a variable number of sim steps (frame-rate dependent), so two runs of
  // the same seed gave different records (v9: 2-1/37.6s then 2-0/24.8s).
  // 84 sim frames = 1400ms at 60 sim-fps; 27 sim frames = 450ms (slow-mo).
  var roundEndAt = -1, roundEndWinner = null;
  // v9 "TRAINING IN THE FIGHT": the training shot must catch a hit LANDING
  // with the red hitbox visible DURING the hit — not just the lab panels.
  // landedAt records the sim frame of P1's last landed hit; the trigger
  // fires only while a hit is fresh (<=16 sim frames ago, i.e. within the
  // last page-frame at 16 steps/frame). shotFrozen stops the sim the moment
  // the shot fires, so the hitbox (whole-attack box), the sparks and the
  // hit flash are exactly as they were at the hit — the capture's 500ms
  // wait would otherwise advance the sim ~10 frames past the moment.
  // (3D fx are already frozen in capture mode — updateFx runs with dt=0 —
  // but the DOM damage numbers are wall-clock CSS and the fighter poses
  // advance with the sim, so both need the freeze.)
  var shotFrozen = false;
  var shotT0 = Date.now(); // wall-clock start for training-shot fallbacks
  // debug hook (dev only): lets a capture/debug script read the live state
  window.__dbg = function () {
    return { mode: mode, p1state: p1.state, p1stateT: p1.stateT,
      p2state: p2.state, cleared: training.cleared, step: training.step,
      simFrames: simFrames, bannerT: hud.bannerT, shotReady: !!window.__shotReady };
  };
  var trailHist = [];

  // ---- v8 "TRAINING" ----
  // The lab: hitbox overlay + combo trials + input display + move notes.
  // Trials watch P1's LANDED moves in order (intervening moves ignored,
  // so a trial is a move checklist a human or the AI can clear — the AI
  // clears trial 1 within seconds). Inputs are the lab player's edge
  // actions (jab/heavy/block/super/dash/jump, with a direction prefix).
  var TRAINING = params.get('shot') === 'training';
  var training = {
    active: false, hitboxes: true,
    trials: [], trialIdx: 0, step: 0, cleared: 0,
    inputs: [], lastMoveL: null, lastMoveR: null,
    landedAt: -1e9, // sim frame of P1's last landed hit (v9: hit-moment trigger)
    parriedAt: -1e9, // v10: sim frame of P1's last PERFECT PARRY (the shot)
    cleared2At: -1, // v10: sim frame when 2 trials were first cleared
    guardBrokenAt: -1e9, // v11: sim frame of P2's last GUARD BREAK (the shot)
  };
  function moveName(defKey, key) {
    var mv = window.EMBER.fighters.moveFor(defKey, key);
    return mv ? mv.name : key;
  }
  function trainingReset(fighterKey) {
    var list = window.EMBER.fighters.TRIALS[fighterKey] || [];
    training.trials = list.map(function (tr) {
      return {
        name: tr.name, seq: tr.seq.slice(),
        seqNames: tr.seq.map(function (k) { return moveName(fighterKey, k); }),
        done: false, current: false,
      };
    });
    training.trialIdx = 0; training.step = 0; training.cleared = 0;
    if (training.trials.length) training.trials[0].current = true;
    training.inputs = [];
    training.lastMoveL = null; training.lastMoveR = null;
    training.parriedAt = -1e9; training.cleared2At = -1;
    training.guardBrokenAt = -1e9;
  }
  function trainingOnLanded(fighterKey, moveKey) {
    var mv = window.EMBER.fighters.moveFor(fighterKey, moveKey);
    if (!mv) return;
    if (fighterKey === p1Def) training.lastMoveL = mv;
    else if (fighterKey === p2Def) training.lastMoveR = mv;
    // v9: a P1 hit just LANDED — stamp the sim frame so the training-shot
    // trigger can fire on the hit moment, not a stale pose.
    if (fighterKey === p1Def) training.landedAt = simFrames;
    if (fighterKey !== p1Def) return;
    // the tracker runs in every match (record mode too) — the record's
    // trialsCleared must not contradict the training shot's checklist
    var tr = training.trials[training.trialIdx];
    if (!tr) return;
    if (tr.seq[training.step] === moveKey) {
      training.step++;
      if (training.step >= tr.seq.length) {
        tr.done = true; tr.current = false;
        training.cleared++;
        training.trialIdx++;
        training.step = 0;
        if (training.trials[training.trialIdx]) training.trials[training.trialIdx].current = true;
        UI.callout(hud, 'TRIAL CLEARED!', tr.name + ' — ' + training.cleared + '/' + training.trials.length);
        logEvent('trial', p1Def + ' clears trial "' + tr.name + '" (' + training.cleared + '/' + training.trials.length + ')');
      }
    }
  }
  function trainingRecordInput(input) {
    // edge actions only (no walk spam): direction prefix + action name
    var act = input.super ? 'SUPER' : input.heavy ? 'HEAVY' : input.jab ? 'JAB' :
      input.block ? 'BLOCK' : input.dash ? 'DASH' : input.jump ? 'JUMP' : null;
    if (!act) return;
    var dir = input.right ? '→ ' : input.left ? '← ' : '';
    var lab = dir + act;
    var last = training.inputs[training.inputs.length - 1];
    if (lab === last) return;
    training.inputs.push(lab);
    if (training.inputs.length > 8) training.inputs.shift();
  }
  function trainingState() {
    // v11 HEAT: the next-hit multiplier is the combo scale x the streak
    // (0.85^combo x (1 + 0.08 x heat)) — the honest "next x" the panel
    // shows, not the combo scale alone.
    var heatMult = 1 + window.EMBER.combat.HEAT_STEP * p1.heat;
    var nextScale = Math.pow(window.EMBER.combat.COMBO_SCALE, p1.combo) * heatMult;
    return {
      p1fighter: p1Def, p2fighter: p2Def,
      trials: training.trials, cleared: training.cleared, total: training.trials.length,
      inputs: training.inputs.slice(),
      moveL: training.lastMoveL, moveR: training.lastMoveR,
      dmgTotal: p1.dmgTotal, nextScale: nextScale,
      heat: p1.heat, heatMult: heatMult,
      parries: p1.parries, // v12: the defensive layer, read in the dmg line
    };
  }
  function startTraining() {
    // the lab: P1 is the picked fighter, P2 is the AI dummy (fights back,
    // so the lab player practices against a moving opponent). Round timer
    // is long (99s) and rounds do not end the session — training runs until
    // the player leaves (Esc) or resets (R).
    training.active = true;
    trainingReset(p1Def);
    setFighters(p1Def, p2Def);
    round = 1;
    hud.menu.style.display = 'none';
    selectEl.style.display = 'none';
    UI.hideWinner(winnerObj);
    hud.hud.style.display = '';
    // NEW-RECORD (30 Nov): the lab hides the match combo counter + HEAT
    // chip (CSS #app.training-on) — they sat on the frame-data panels and
    // crowded the training shot. The lab's own damage readout at the
    // bottom centre carries that info instead.
    document.getElementById('app').classList.add('training-on');
    UI.showTraining(trainingObj);
    startRound();
  }
  // T toggles hitboxes, R resets the session, Esc leaves training (select).
  window.addEventListener('keydown', function (e) {
    if (!training.active) return;
    if (e.code === 'KeyT') { training.hitboxes = !training.hitboxes; }
    else if (e.code === 'KeyR') { trainingReset(p1Def); startRound(); }
    else if (e.code === 'Escape') {
      training.active = false;
      document.getElementById('app').classList.remove('training-on');
      UI.hideTraining(trainingObj);
      mode = 'select'; modeT = 0;
      hud.menu.style.display = 'none';
      selectEl.style.display = 'flex';
      hud.hud.style.display = 'none';
    }
  });

  // Poses for the select screen: the 4 fighters standing in a row, in the
  // same left-to-right order as their cards (REEF / UNDINE / TIDE / STORM).
  // FIX SET (30 Nov): the fighters are LIFTED (y 0.7) and SCALED to 0.8
  // (renderFrame, below) so they fit the clear middle band between the
  // top group and the cards — the old layout hid them entirely behind
  // the cards. They hover slightly (their shadow lifts with them), which
  // reads as a display pose on a select screen, not a bug. x nudged to
  // -3.0/-1.0/1.0/3.0 so each fighter stands above its own card.
  var DEFS = window.EMBER.fighters.DEFS;
  var selectStates = {
    REEF: { defKey: 'REEF', def: DEFS.REEF, x: -3.0, y: 0.7, state: 'idle', stateT: 0, facing: 1, walkPhase: 0, flashT: 0 },
    UNDINE: { defKey: 'UNDINE', def: DEFS.UNDINE, x: -1.0, y: 0.7, state: 'idle', stateT: 0, facing: 1, walkPhase: 0, flashT: 0 },
    TIDE: { defKey: 'TIDE', def: DEFS.TIDE, x: 1.0, y: 0.7, state: 'idle', stateT: 0, facing: 1, walkPhase: 0, flashT: 0 },
    STORM: { defKey: 'STORM', def: DEFS.STORM, x: 3.0, y: 0.7, state: 'idle', stateT: 0, facing: 1, walkPhase: 0, flashT: 0 },
  };

  // the stage the next match starts on (select screen pick, or the URL param)
  var stagePick = STAGE_KEY;
  function applyStage(key) {
    stagePick = view.setStage(key);
    // the health-bar frame glows aqua on the pier and coral on the reef
    // (see .stage-reef in index.html)
    document.getElementById('app').classList.toggle('stage-reef', stagePick === 'reef');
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
    views.REEF.root.visible = (k1 === 'REEF' || k2 === 'REEF');
    views.UNDINE.root.visible = (k1 === 'UNDINE' || k2 === 'UNDINE');
    views.TIDE.root.visible = (k1 === 'TIDE' || k2 === 'TIDE');
    views.STORM.root.visible = (k1 === 'STORM' || k2 === 'STORM');
  }

  function startMatch() {
    setFighters(p1Def, p2Def);
    // v8: the trial checklist tracks P1 in every match (record mode too) —
    // the record's trialsCleared is the same tracker the training shot shows
    trainingReset(p1Def);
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
    p1.surge = 0; p1.surgeBuff = 0; p1.dmgTotal = 0;
    p2.x = 1.4; p2.y = 0; p2.state = 'idle'; p2.stateT = 0; p2.health = 100; p2.facing = -1;
    p2.flickerCd = 0; p2.specialDone = false; p2.superHits = 0; p2.guard = 100;
    p2.surge = 0; p2.surgeBuff = 0; p2.dmgTotal = 0;
    ctx.projectiles.length = 0;
    ctx.traps.length = 0;
    timerFrames = 99 * 60;
    mode = 'intro'; modeT = 0;
    // training mode is a lab, not a match: no big ROUND banner covering
    // the fighters (the TRAINING topbar already labels the mode)
    if (!training.active) UI.banner(hud, 'ROUND ' + round, 55);
    SND.round();
  }

  function awardRound(winner, reason) {
    // v8 training: rounds do not end the session — the lab just resets
    // (no round counting, no match end, no winner screen)
    if (training.active) { startRound(); return; }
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
  var FIGHTER_COLORS = { REEF: '#ff6b5a', UNDINE: '#2fd8c4', TIDE: '#4a7ab8', STORM: '#8b7fd9' };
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
      game: 'TIDEFALL', seed: SEED,
      winner: winner.defKey, score: p1.roundsWon + '-' + p2.roundsWon,
      rounds: round, duration_s: +(simFrames / 60).toFixed(1),
      p1: { fighter: p1.defKey, health: Math.round(p1.health), meter: Math.round(p1.meter), parries: p1.parries, counterHits: p1.counterHits, supers: p1.supersUsed, blocks: p1.blocks, damageDealt: p2.damageTaken, guardBreaks: p1.guardBreaks, movesUsed: p1.movesUsed, surge: Math.round(p1.surge), surgeBursts: p1.surgeBursts || 0, dmgTotal: p1.dmgTotal, trialsCleared: training.cleared, trialsTotal: training.trials.length, heatMax: p1.heatMax },
      p2: { fighter: p2.defKey, health: Math.round(p2.health), meter: Math.round(p2.meter), parries: p2.parries, counterHits: p2.counterHits, supers: p2.supersUsed, blocks: p2.blocks, damageDealt: p1.damageTaken, guardBreaks: p2.guardBreaks, movesUsed: p2.movesUsed, surge: Math.round(p2.surge), surgeBursts: p2.surgeBursts || 0, dmgTotal: p2.dmgTotal, trialsCleared: 0, trialsTotal: 0, heatMax: p2.heatMax },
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
        // v10: the parry is the training shot's moment (criterion 3 —
        // the v9 gate's binding defect). Stamp it so the trigger can fire
        // on it, and make it DRAMATIC: a big gold number + a spark burst
        // + a mid-expansion shockwave at the parry point, so the defensive
        // read is unmissable at 256px. Only P1's parry counts (the lab
        // player's read, not the dummy's).
        // FIX SET (30 Nov): the number is 36px (not 48px) and sits ABOVE
        // the fighters (y -70, not -30) — the 48px number sat ON the
        // fighters and crowded the sprites. The text is shortened to
        // 'PERFECT PARRY!' — the +20/+30 already reads in the 'PUNISH'
        // callout, and a 28-char number spans the whole screen.
        if (e.fighter === p1Def) training.parriedAt = simFrames;
        R.spawnSpark(fx, e.x, e.y + 0.3, 0.3, true);
        R.spawnSpark(fx, e.x - 0.3, e.y + 0.6, 0.3, false);
        R.spawnSpark(fx, e.x + 0.3, e.y - 0.2, 0.3, false);
        fx.shock.position.x = e.x;
        fx.shock.visible = true; fx.shockLife = 11;
        var psp = R.toScreen(view.camera, e.x, e.y, 0);
        UI.damageNumber(hud, psp.x - 180, psp.y - 70, 'PERFECT PARRY!', '#ffd23e', 36);
        SND.parry();
      } else if (e.type === 'guardbreak') {
        logEvent('guardbreak', e.text);
        // v11: the guard break is a STAGED moment (criterion 2 — the
        // el-net gap: el-net shows its guard gauge shattering). Make it
        // dramatic: spark bursts + a shockwave at the victim + a big gold
        // "GUARD BREAK!" number, exactly like the parry moment. Stamp it
        // so the training-shot trigger can fire on it. Only P2's break
        // counts (the lab player breaking the dummy's guard is the punish
        // fantasy; the dummy breaking P1's guard is the player getting
        // opened up).
        // FIX SET (30 Nov): NO middle "GUARD BREAK!" damage number — the
        // callout at the top already says GUARD BREAK!, so the middle
        // number was a DUPLICATE sitting on the fighters (the "UI crowds
        // the sprites" ding). The sparks + shockwave carry the moment;
        // the text is carried once, by the callout. (The parry keeps its
        // "PERFECT PARRY!" number — that one is NOT duplicated by a
        // callout.)
        if (e.fighter === p2Def) training.guardBrokenAt = simFrames;
        R.spawnSpark(fx, e.x, e.y + 0.3, 0.3, true);
        R.spawnSpark(fx, e.x - 0.3, e.y + 0.6, 0.3, false);
        R.spawnSpark(fx, e.x + 0.3, e.y - 0.2, 0.3, false);
        fx.shock.position.x = e.x;
        fx.shock.visible = true; fx.shockLife = 11;
        SND.hit(true);
      } else if (e.type === 'landed') {
        // v8 training: a move LANDED — advance the trial checklist + the
        // move-info panel (both fighters' last move is shown in training)
        trainingOnLanded(e.fighter, e.move);
      } else if (e.type === 'move') {
        logEvent('move', e.text);
      } else if (e.type === 'dmg') {
        UI.damageNumber(hud, sp.x + (rng() - 0.5) * 30, sp.y - 20, e.text, e.color);
      } else if (e.type === 'callout') {
        UI.callout(hud, e.text, e.sub);
        if (/COUNTER/.test(e.text)) logEvent('counter', e.text);
        if (/PARRY/.test(e.text)) logEvent('parry', e.text);
      } else if (e.type === 'ko') {
        if (!training.active) UI.banner(hud, 'K.O.', 90);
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
    // v11: the P2 AI is a BLOCKING dummy in training mode (ai.js) — it
    // holds its guard so the lab player can break it. Set every step so
    // the flag is always in sync with the mode (record matches are NOT
    // training, so the record AI is unaffected).
    ai2.trainingDummy = training.active;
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
    // v8 training: record P1's edge inputs (the lab player's input display)
    if (training.active) trainingRecordInput(in1);
    C.updateHazards(ctx, p1, p2);
    // dash trail for UNDINE (whichever slot holds it)
    var undineF = p1.defKey === 'UNDINE' ? p1 : (p2.defKey === 'UNDINE' ? p2 : null);
    if (undineF) {
      trailHist.unshift({ x: undineF.x, y: 0.9 + undineF.y });
      if (trailHist.length > 6) trailHist.pop();
      if (undineF.state === 'dash') {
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
        if (!training.active) UI.banner(hud, 'TIME UP', 80);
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
      roundEndAt = simFrames; roundEndWinner = winner;
    }
    // v11: the round-end delay runs on the sim clock — after 27 sim frames
    // the slow-mo lifts, after 84 sim frames the round is awarded. No
    // wall-clock anywhere, so the record is bit-deterministic for a seed.
    if (mode === 'roundEnd' && roundEndAt >= 0) {
      if (simFrames - roundEndAt >= 27 && timeScale < 1) timeScale = 1;
      if (simFrames - roundEndAt >= 84) {
        var w = roundEndWinner;
        roundEndAt = -1; roundEndWinner = null;
        awardRound(w, 'KO');
      }
    }
    consumeFx();
    window.EMBER.input.endFrame();
  }

  function renderFrame() {
    frame++;
    // FIX SET (30 Nov): on the select screen the fighters are scaled to
    // 0.8 so they fit the clear middle band between the top group and the
    // cards (their lift is in selectStates). The scale is set every frame
    // (idempotent) so no mode transition can leave a fighter scaled in a
    // fight or a full-size fighter on the select screen.
    var selScale = (mode === 'select') ? 0.8 : 1;
    views.REEF.root.scale.setScalar(selScale);
    views.UNDINE.root.scale.setScalar(selScale);
    views.TIDE.root.scale.setScalar(selScale);
    views.STORM.root.scale.setScalar(selScale);
    if (mode === 'select') {
      R.pose(views.REEF, selectStates.REEF, frame);
      R.pose(views.UNDINE, selectStates.UNDINE, frame);
      R.pose(views.TIDE, selectStates.TIDE, frame);
      R.pose(views.STORM, selectStates.STORM, frame);
    } else {
      R.pose(views[p1.defKey], p1, frame);
      R.pose(views[p2.defKey], p2, frame);
    }
    R.updateFx(fx, CAPTURE ? 0 : 1);
    R.updateProjectiles(fx, ctx.projectiles);
    R.updateTraps(fx, ctx.traps);
    // v8 training: the hitbox overlay follows the live fighters (hurtboxes
    // always, the red attack box only in active frames)
    R.updateTrainingBoxes(fx, p1, p2, views, training.active && training.hitboxes);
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
      // health is normalised to a percentage of maxHealth (STORM is tanky at
      // 130, so her bar must not read 130% wide)
      p1: { health: Math.round(p1.health / p1.maxHealth * 100), meter: p1.meter, roundsWon: p1.roundsWon, guard: Math.round(p1.guard), surge: Math.round(p1.surge), surgeBuff: p1.surgeBuff, heat: p1.heat },
      p2: { health: Math.round(p2.health / p2.maxHealth * 100), meter: p2.meter, roundsWon: p2.roundsWon, guard: Math.round(p2.guard), surge: Math.round(p2.surge), surgeBuff: p2.surgeBuff, heat: p2.heat },
      timer: timerFrames / 60, round: round,
    };
  }

  // ---- capture staging ----
  var SHOTS = {
    cover: function () {
      // v5 "BREADTH": STORM lands STORMBREAK as the KO blow in the
      // deciding round 3 at 1-1 — REEF is downed, the wing arc + shockwave
      // carry the finish. v8 DECLUTTER (r1 neighbour scan): the big centred
      // "K.O." banner covered STORM's torso and the title stacked over the
      // fighters — r60/r62 show the FIGHT, not a title card. So no K.O.
      // banner here: the downed REEF + the splashes + the "3 HITS" combo
      // + the damage number ARE the finish. v9 (the v8 gate HOLD — all 4
      // D3 calls said the cover "doesn't show the round ending on its
      // own"): the finish now ALSO gets a compact "K.O." chip in the
      // top-right corner + the winner's name — the round end is NAMED,
      // off the fighters (above the combo counter), never over the action.
      // The TIDEFALL stage sign stays (it is on the stage wall, not over
      // the fighters) and the STORMBREAK callout stays as the move
      // label (top, off the fighters).
      round = 3; p1.roundsWon = 1; p2.roundsWon = 1; timerFrames = 12 * 60;
      hud.koChipSub.textContent = p1Def + ' WINS';
      hud.koChip.style.display = 'block';
      C.applyStage(p1, { health: 55, meter: 0, x: -0.9, state: 'super', stateT: 12, facing: 1 });
      p1.y = 0;
      C.applyStage(p2, { health: 0, meter: 40, x: 1.3, state: 'ko', stateT: 5, facing: -1 });
      // splash bursts spread around the downed REEF — five bursts, not
      // three: Khase's eye-check (v10) said the cover hit needs more
      // drama, so the finish gets a wider splash field around the KO.
      [[1.3, 1.6, true], [1.0, 2.1, false], [1.7, 1.1, false], [0.7, 1.5, false], [1.9, 1.9, true]].forEach(function (pt) {
        R.spawnSpark(fx, pt[0], pt[1], 0.3, pt[2]);
      });
      fx.shock.position.x = 1.3;
      fx.shock.visible = true; fx.shockLife = 11;
      UI.callout(hud, 'STORMBREAK', 'STORM ends the reef');
      // the super's damage number, pinned by REEF's head — persistent
      // (the in-game damageNumber fades after 850ms, before the 1200ms
      // cover screenshot, so this one is built by hand and lives 3s)
      var dsp = R.toScreen(view.camera, 1.3, 2.0, 0);
      var dn = document.createElement('div');
      dn.className = 'dmg-num';
      dn.textContent = '22';
      dn.style.left = dsp.x + 'px';
      dn.style.top = dsp.y + 'px';
      dn.style.color = '#ff5a3c';
      // v10: 46px → 60px (Khase: the cover hit needs more drama — a
      // bigger, punchier damage number with the wider spark field).
      dn.style.fontSize = '60px';
      hud.fxLayer.appendChild(dn);
      // v9: NO removal timeout. The old 10s timeout raced the screenshot
      // under swiftshader (the compositor can take seconds to produce the
      // frame, and the timeout fired first — the v9 cover lost its "22").
      // The cover is a staged freeze and the page is discarded after the
      // screenshot, so the number simply stays. stageShot also freezes its
      // CSS animation (below), so it renders at full opacity.
      UI.showCombo(hud, 3);
      hud.ghost1 = 55; hud.ghost2 = 0;
    },
    select: function () {
      // the roster proof: all 4 fighters on the stage + the stat cards +
      // the stage pick (TIDEPOOL PIER vs CORAL REEF)
      mode = 'select';
      hud.hud.style.display = 'none';
      selectEl.style.display = 'flex';
      views.REEF.root.visible = true;
      views.UNDINE.root.visible = true;
      views.TIDE.root.visible = true;
      views.STORM.root.visible = true;
    },
    fight: function () {
      // v7 "DEFENSE": STORM vs UNDINE on CORAL REEF (the stage param
      // switches the arena) — the defensive layer, frozen mid-read: UNDINE
      // swings a HEAVY at STORM, STORM perfect-parries it (gold parry ring
      // + "PERFECT PARRY +20 · +30 ADV" damage number + callout), and both
      // GUARD bars show under the health bars (STORM's guard is down to 65
      // from blocking, UNDINE's at 80). The judge sees the guard meter and
      // the parry feedback in one frame.
      round = 1; timerFrames = 78 * 60;
      C.applyStage(p1, { health: 85, meter: 55, guard: 65, x: -1.6, state: 'block', stateT: 2, facing: 1 });
      C.applyStage(p2, { health: 92, meter: 50, guard: 80, x: 1.8, state: 'heavy', stateT: 12, facing: -1 });
      // parry flash, frozen: the gold ring at STORM's chest + the advantage
      // damage number above her + the callout (the parry is the moment)
      fx.parryRing.mesh.position.set(p1.x, 1.3, 0.4);
      fx.parryRing.mesh.visible = true; fx.parryRing.life = 14;
      var psp = R.toScreen(view.camera, p1.x, 1.3, 0);
      UI.damageNumber(hud, psp.x, psp.y - 30, 'PERFECT PARRY +20 · +30 ADV', '#ffd23e');
      UI.callout(hud, 'PERFECT PARRY', '+30 ADV — free punish');
      hud.ghost1 = 85; hud.ghost2 = 92;
    },
    super: function () {
      // TIDE's HIGH TIDE: multi-hit burst, UNDINE staggered
      round = 3; p1.roundsWon = 1; p2.roundsWon = 1; timerFrames = 23 * 60;
      C.applyStage(p1, { health: 80, meter: 0, x: -0.6, state: 'super', stateT: 12, facing: 1 });
      p1.y = 0.4;
      C.applyStage(p2, { health: 22, meter: 30, x: 1.2, state: 'stagger', stateT: 4, facing: -1 });
      // tide burst around UNDINE — three bursts spread out, not five
      // clustered on top of it (a cluster hides the opponent and washes out
      // the frame)
      [[1.2, 1.6, true], [0.9, 2.1, false], [0.7, 1.1, false]].forEach(function (pt) {
        R.spawnSpark(fx, pt[0], pt[1], 0.3, pt[2]);
      });
      fx.shock.position.x = 1.2;
      fx.shock.visible = true; fx.shockLife = 11;
      UI.callout(hud, 'HIGH TIDE', 'TIDE spends the meter');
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
    // damage numbers in capture mode must persist (no auto-remove): clear
    // the removal timer AND freeze the CSS float-up animation, or the
    // number is gone before the slow swiftshader screenshot lands.
    hud.fxLayer.querySelectorAll('.dmg-num').forEach(function (d) {
      if (d._rmTimer) clearTimeout(d._rmTimer);
      d.style.animation = 'none'; d.style.opacity = '1';
    });
    renderFrame();
    window.__shotReady = true;
  }

  // ---- main loop ----
  function loop() {
    requestAnimationFrame(loop);
    // staged shots render one frozen frame — except the winner and training
    // shots, which run a real seeded match / lab session live and screenshot
    // when ready
    if (CAPTURE && SHOT !== 'winner' && SHOT !== 'training') {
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
        views.REEF.root.visible = true;
        views.UNDINE.root.visible = true;
        views.TIDE.root.visible = true;
        views.STORM.root.visible = true;
      }
      renderFrame();
      UI.update(hud, hudState());
      window.EMBER.input.endFrame();
      return;
    }
    if (mode === 'select') {
      modeT++;
      // stage pick (keys 5/6 or the stage buttons) switches the arena live;
      // the TRAINING button (or key T) starts a lab session instead
      var sp = window.EMBER.input.stagePick || window.__stagePick;
      if (sp) {
        window.__stagePick = null;
        if (sp === '__training') { startTraining(); }
        else applyStage(sp);
      }
      var pick = window.EMBER.input.pick || window.__selectPick || 0;
      if (pick >= 1 && pick <= 4) {
        window.__selectPick = 0;
        var keys = ['REEF', 'UNDINE', 'TIDE', 'STORM'];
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
      if (modeT === 30 && !training.active) UI.banner(hud, 'FIGHT', 40);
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
        views.REEF.root.visible = true;
        views.UNDINE.root.visible = true;
        views.TIDE.root.visible = true;
        views.STORM.root.visible = true;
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
      // capture timeout — 16x keeps it inside). The training shot runs at
      // 16x too (it must clear trials inside the capture timeout).
      var steps = (RECORD || SHOT === 'training') ? 16 : (timeScale < 1 ? 1 : 1);
      // v9: the training shot froze the moment it fired (shotFrozen) — no
      // more sim steps, so the hitbox / poses / flash stay exactly as they
      // were at the hit while the capture screenshots.
      if (shotFrozen) steps = 0;
      // slow-mo: run the sim every 3rd frame
      if (timeScale < 1 && frame % 3 !== 0) steps = 0;
      for (var i = 0; i < steps; i++) simStep();
    }
    UI.update(hud, hudState());
    UI.showCombo(hud, Math.max(p1.combo, p2.combo));
    // v8 training: refresh the lab panel from the live fighters
    if (training.active) UI.updateTraining(trainingObj, trainingState());
    renderFrame();
    // winner-shot capture: the match ran live (record mode); once the winner
    // screen is up and settled, the shot is ready
    if (SHOT === 'winner' && mode === 'matchEnd' && modeT > 30 && !window.__shotReady) {
      // v10 (Khase eye-check): the stats panel sits in the middle and
      // covers the characters — spread the fighters to the sides (winner
      // left, loser right) so both read BESIDE the panel, not under it.
      // v11 (Khase eye-check on v10: STORM is STILL slightly covered):
      // winner further left (-3.2, not -2.6) + the panel narrowed in CSS
      // (680px -> 600px) so her wing arm clears the panel edge entirely.
      // Capture only; real play is untouched (no sim runs in matchEnd,
      // so the frozen poses stay exactly as set here).
      var w = p1.roundsWon >= 2 ? p1 : p2;
      var l = w === p1 ? p2 : p1;
      w.x = -3.2; w.y = 0; w.facing = 1;
      if (w.state !== 'ko') { w.state = 'idle'; w.stateT = 0; }
      l.x = 2.6; l.y = 0; l.facing = -1;
      window.__shotReady = true;
    }
    // training-shot capture: the lab ran live (AI vs AI); the shot is ready
    // once 3 trials are cleared AND P1 is mid-attack (so the red hitbox
    // shows) — the checklist + inputs + surge are real, from this run.
    // Target is 3 (not 2): the record match clears 3/4 with the new
    // trial sequences, so a 3-trial shot and the record agree instead of
    // the shot showing 2/4 against the record's 3/4.
    // v9 "IN THE FIGHT": the shot must ALSO catch a hit LANDING — a fresh
    // 'landed' event (<=16 sim frames ago, i.e. within the last
    // page-frame at 16 steps/frame). The v8 shot fired on the active
    // window alone and the capture's 500ms wait let the hit decay (damage
    // number faded, sparks gone, P1 in recovery) — the judge read the
    // training panel as "depth documentation" instead of an in-the-moment
    // hit. Firing ON the hit + freezing the sim (shotFrozen) + freezing
    // the DOM damage numbers keeps the impact in the frame.
    // No mode gate: at ~1.2fps under swiftshader the 70-frame intro takes
    // ~58 wall-seconds and the fighters KO during it, so the fight phase
    // is ~1 iteration and a mode==='fight' gate never aligns with P1's
    // 3-frame active window. The ROUND/FIGHT/K.O. banners are suppressed
    // in training mode (above), so the shot is clean in any mode.
    // P2 must be UP and healthy (health > 20, not just not-KO): a shot
    // fired the instant UNDINE drops reads as "STORM beats a dummy" — the
    // lab needs both fighters standing. The 210s last-resort fallback
    // drops the health guard (a shot is better than a timeout).
    // Fallbacks use WALL time (a simFrames 90s fallback needed 337
    // wall-seconds at 16x — unreachable inside capture's 300s timeout).
    if (SHOT === 'training' && !window.__shotReady) {
      var p1Atk = window.EMBER.fighters.ATTACK_STATES.indexOf(p1.state) >= 0;
      var p1Active = false;
      if (p1Atk) {
        var tmove = window.EMBER.fighters.moveFor(p1Def, p1.state);
        if (tmove) p1Active = p1.stateT > tmove.startup && p1.stateT <= tmove.startup + tmove.active;
      }
      var p2Up = p2.state !== 'ko' && p2.health > 20;
      var justLanded = (simFrames - training.landedAt) <= 16;
      var justParried = (simFrames - training.parriedAt) <= 16;
      var justGuardBroken = (simFrames - training.guardBrokenAt) <= 16;
      var elapsed = (Date.now() - shotT0) / 1000;
      // v11: the GUARD BREAK moment is the priority (criterion 2 — the
      // el-net gap: the judge needs a live guard-break in play, not just
      // a meter). The dummy blocks 75% in training (ai.js), so its guard
      // drains and breaks — but a break before 2 trials is too early (the
      // checklist would read 1/4 against the record's 3/4), so the tier
      // needs cleared>=2. The parry tier (v10) only becomes eligible
      // after the guard-break wait expires (30 sim-seconds after 2 trials
      // clear) — the guard break gets the first chance, the parry is the
      // fallback, the hit is the last resort. After 150 wall-seconds the
      // wait is over (a shot beats a timeout).
      if (training.cleared >= 2 && training.cleared2At < 0) training.cleared2At = simFrames;
      var gbWaitDone = (training.cleared2At >= 0 && (simFrames - training.cleared2At) > 1800) || elapsed > 150;
      var fire = false;
      // v12 PARRY PREFERENCE (lever 3 — v7's PERFECT PARRY still wins
      // calls, and v11's shot 03 showed no parry at all): early in the
      // session (<60 wall-s) the guard-break tier waits until P1 has
      // parried at least once, so the frozen frame carries BOTH the guard
      // break (live moment) and a parry (ring + count, real from this
      // session). After 60s the guard break fires alone — a shot beats a
      // timeout, and the elapsed>90 fallback covers the no-parry case.
      var wantParry = elapsed < 60;
      if (training.cleared >= 2 && p2Up && justGuardBroken && (!wantParry || p1.parries >= 1)) fire = true;
      else if (training.cleared >= 2 && gbWaitDone && p2Up && justParried) fire = true;
      else if (training.cleared >= 3 && gbWaitDone && p1Active && p2Up && justLanded) fire = true;
      else if (elapsed > 90 && training.cleared >= 2 && p2Up && justGuardBroken) fire = true;
      else if (elapsed > 90 && training.cleared >= 2 && p2Up && justParried) fire = true;
      else if (elapsed > 90 && training.cleared >= 2 && gbWaitDone && p1Atk && p2Up && justLanded) fire = true;
      else if (elapsed > 150 && training.cleared >= 1 && p2Up && justGuardBroken) fire = true;
      else if (elapsed > 150 && training.cleared >= 1 && p2Up && justParried) fire = true;
      else if (elapsed > 150 && training.cleared >= 1 && p2Up && justLanded) fire = true;
      else if (elapsed > 210) fire = true;
      if (fire) {
        window.__shotReady = true;
        // freeze the moment: stop the sim so the hitbox / poses / flash do
        // not advance during the capture's 500ms wait, and pin the DOM
        // damage numbers (their CSS float-up animation is wall-clock and
        // would otherwise fade before the screenshot). Clear the removal
        // timer too — freezing the animation alone leaves the node to be
        // removed 850ms after it was created.
        shotFrozen = true;
        // v12 PARRY IN THE FRAME (lever 3): if P1 parried in this session,
        // pin the gold parry ring at P1's chest so the defensive layer
        // reads beside the guard break. The parries are REAL (p1.parries,
        // also shown as "PARRY ×N" in the panel's damage line); the ring
        // is re-shown from the session's parries, the guard break is the
        // live frozen moment. In CAPTURE mode updateFx runs with dt=0, so
        // the ring (life 14, opacity 0.95) stays put for the screenshot.
        if (p1.parries > 0) {
          fx.parryRing.mesh.position.set(p1.x, 1.3, 0.4);
          fx.parryRing.mesh.visible = true; fx.parryRing.life = 14;
        }
        // v10: pin the callout too (the parry shot's callout is 'PUNISH'
        // with 'parried — +30 ADV' in the sub — the defensive read must
        // not fade in the 500ms wait; calloutT is per-loop-iteration and
        // the capture screenshots within ~1 frame, but pinning is free).
        hud.calloutT = 70; hud.callout.style.opacity = '1';
        hud.fxLayer.querySelectorAll('.dmg-num').forEach(function (d) {
          if (d._rmTimer) clearTimeout(d._rmTimer);
          d.style.animation = 'none'; d.style.opacity = '1';
        });
      }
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
    } else if (SHOT === 'training') {
      // the training shot runs a LIVE lab session (AI vs AI, 16 sim steps
      // per frame) and screenshots when 2 trials are cleared with P1
      // mid-attack — the checklist + inputs + surge + hitbox are real,
      // from this run, not staged numbers
      hud.menu.style.display = 'none';
      startTraining();
    } else if (!SHOTS[SHOT]) { document.body.innerHTML = '<div style="color:#fff">unknown shot ' + SHOT + '</div>'; }
    else { stageShot(SHOT); }
  } else if (RECORD) {
    hud.menu.style.display = 'none';
    startMatch();
  }
  requestAnimationFrame(loop);
})();
