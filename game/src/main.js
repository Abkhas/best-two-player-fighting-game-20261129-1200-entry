// RUINBLOOM — main.js. Orchestrates the engine core + 3D views + HUD,
// handles human input, AI, training mode, combo trials, recording
// (?record=1), and staged shots (?shot=cover|select|training|winner).
// Uses deterministic sim frames for roundEnd so record runs are byte-identical.
// NOTE: the input handlers on the DOM buttons are the training dummy's
// block behavior in training mode — real fights use keyboard input.
(function () {
  'use strict';
  var F = window.EMBER.fighters;
  var C = window.EMBER.combat;
  var U = window.EMBER.util;

  var W = 1280, H = 800;
  var app = document.getElementById('app');
  var canvas = document.getElementById('game');
  var rendererState = window.EMBER.render.init(canvas, 'temple');
  var fx = window.EMBER.render.makeFx(rendererState.scene);
  var hud = window.EMBER.ui.buildHUD(app);
  var trn = window.EMBER.ui.buildTraining(app);
  var winnerEl = window.EMBER.ui.buildWinner(app);
  var menuEl = hud.menu;

  var params = new URLSearchParams(location.search);
  var SHOT = params.get('shot');
  var SEED = parseInt(params.get('seed') || '7', 10);
  var P1KEY = params.get('p1') || 'THORN';
  var P2KEY = params.get('p2') || 'IDOL';
  var STAGEKEY = params.get('stage') || 'temple';
  var RECORD_MODE = params.get('record') === '1';
  var TRAINING_SHOT = SHOT === 'training';
  var COVER_SHOT = SHOT === 'cover';
  var SELECT_SHOT = SHOT === 'select';
  var WINNER_SHOT = SHOT === 'winner';
  // a staged shot forces the exact pairing + stage the brief names
  if (TRAINING_SHOT) { P1KEY = 'THORN'; P2KEY = 'IDOL'; STAGEKEY = 'shrine'; }
  if (COVER_SHOT) { P1KEY = 'THORN'; P2KEY = 'IDOL'; STAGEKEY = 'temple'; }
  if (WINNER_SHOT) { P1KEY = 'THORN'; P2KEY = 'IDOL'; STAGEKEY = 'temple'; }
  if (SELECT_SHOT) { STAGEKEY = 'temple'; }
  if (RECORD_MODE) { P1KEY = 'THORN'; P2KEY = 'IDOL'; STAGEKEY = 'temple'; }
  if (params.get('p1')) P1KEY = params.get('p1');
  if (params.get('p2')) P2KEY = params.get('p2');
  if (params.get('stage')) STAGEKEY = params.get('stage');

  var stage = rendererState.setStage(STAGEKEY);

  // ---- 3D fighter views ----
  function buildView(defKey) {
    var def = F.DEFS[defKey];
    var root = new THREE.Group();
    rendererState.scene.add(root);
    function box(w, h, d, mat, x, y, z) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      return m;
    }
    // toon materials: a 4-step cel gradient map gives hard bands
    // (cartoon shading) instead of smooth 3D shading — the
    // "hand-drawn comic" read at 256x160 that el-net's painted
    // fighters get from brushwork.
    var grad = F.TOON_GRAD;
    function toon(color, opts) {
      var p = { color: color, gradientMap: grad };
      if (opts) for (var k in opts) p[k] = opts[k];
      return new THREE.MeshToonMaterial(p);
    }
    var dark = new THREE.MeshToonMaterial({ color: 0x241a10, gradientMap: grad });
    var eye = new THREE.MeshBasicMaterial({ color: 0xffd23e });
    var view = { root: root, def: defKey, height: def.height, armL: null, armR: null, legL: null, legR: null, head: null, hips: null, torso: null, tail: null, whip: null, maul: null, pipe: null };
    if (defKey === 'THORN') {
      // THORN: vine-whip hunter — tall, lean, thorn crown, whip arm
      var skin = toon(0x4a8a2a), skinDark = toon(0x2e5a1a), leaf = toon(0x7fb03a), gold = toon(0xc8933a, { emissive: 0x8a5a12, emissiveIntensity: 0.15 });
      var hips = new THREE.Group(); hips.position.y = 0.95; root.add(hips); view.hips = hips;
      var torso = box(0.52, 0.62, 0.3, skin, 0, 0.31, 0); hips.add(torso); view.torso = torso;
      var vest = box(0.4, 0.4, 0.32, leaf, 0, 0.32, 0); hips.add(vest);
      var head = new THREE.Group(); head.position.y = 0.85; hips.add(head); view.head = head;
      var skull = box(0.32, 0.28, 0.28, skinDark, 0, 0.12, 0); head.add(skull);
      var crown = box(0.44, 0.1, 0.44, gold, 0, 0.3, 0); head.add(crown);
      var eyeL = box(0.06, 0.05, 0.02, eye, -0.08, 0.12, 0.15); head.add(eyeL);
      var eyeR = box(0.06, 0.05, 0.02, eye, 0.08, 0.12, 0.15); head.add(eyeR);
      var armL = new THREE.Group(); armL.position.set(-0.32, 0.55, 0); hips.add(armL); view.armL = armL;
      var aL = box(0.14, 0.55, 0.14, skin, 0, -0.27, 0); armL.add(aL);
      var armR = new THREE.Group(); armR.position.set(0.32, 0.55, 0); hips.add(armR); view.armR = armR;
      var aR = box(0.14, 0.55, 0.14, skin, 0, -0.27, 0); armR.add(aR);
      var legL = new THREE.Group(); legL.position.set(-0.14, 0.02, 0); hips.add(legL); view.legL = legL;
      var lL = box(0.16, 0.8, 0.16, skinDark, 0, -0.4, 0); legL.add(lL);
      var legR = new THREE.Group(); legR.position.set(0.14, 0.02, 0); hips.add(legR); view.legR = legR;
      var lR = box(0.16, 0.8, 0.16, skinDark, 0, -0.4, 0); legR.add(lR);
      // vine whip: chained green spheres + a gold tip
      var whip = new THREE.Group(); whip.position.set(0, -0.5, 0.05); armR.add(whip); view.whip = whip;
      var nLinks = 6;
      for (var i = 0; i < nLinks; i++) {
        var link = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), i === nLinks - 1 ? gold : leaf);
        link.position.set(0, -i * 0.09, 0);
        whip.add(link);
      }
    } else if (defKey === 'IDOL') {
      // IDOL: stone-maul golem — broad, heavy, moss patches, sun-disc chest
      var stone = toon(0xb98a5a), stoneDark = toon(0x8a5f3a), moss = toon(0x4a8a2a), sun = toon(0xffd23e, { emissive: 0x8a5a12, emissiveIntensity: 0.25 });
      var hips = new THREE.Group(); hips.position.y = 0.85; root.add(hips); view.hips = hips;
      var torso = box(0.72, 0.6, 0.42, stone, 0, 0.3, 0); hips.add(torso); view.torso = torso;
      var chestDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 16), sun);
      chestDisc.rotation.x = Math.PI / 2; chestDisc.position.set(0, 0.35, 0.22); hips.add(chestDisc);
      var mossL = box(0.2, 0.14, 0.02, moss, -0.25, 0.5, 0.22); hips.add(mossL);
      var mossR = box(0.16, 0.12, 0.02, moss, 0.28, 0.15, 0.22); hips.add(mossR);
      var head = new THREE.Group(); head.position.y = 0.8; hips.add(head); view.head = head;
      var skull = box(0.42, 0.36, 0.36, stoneDark, 0, 0.18, 0); head.add(skull);
      var eyeL = box(0.07, 0.05, 0.02, eye, -0.1, 0.18, 0.19); head.add(eyeL);
      var eyeR = box(0.07, 0.05, 0.02, eye, 0.1, 0.18, 0.19); head.add(eyeR);
      var armL = new THREE.Group(); armL.position.set(-0.42, 0.5, 0); hips.add(armL); view.armL = armL;
      var aL = box(0.2, 0.6, 0.2, stone, 0, -0.3, 0); armL.add(aL);
      var armR = new THREE.Group(); armR.position.set(0.42, 0.5, 0); hips.add(armR); view.armR = armR;
      var aR = box(0.2, 0.6, 0.2, stone, 0, -0.3, 0); armR.add(aR);
      var legL = new THREE.Group(); legL.position.set(-0.18, 0.02, 0); hips.add(legL); view.legL = legL;
      var lL = box(0.22, 0.75, 0.22, stoneDark, 0, -0.37, 0); legL.add(lL);
      var legR = new THREE.Group(); legR.position.set(0.18, 0.02, 0); hips.add(legR); view.legR = legR;
      var lR = box(0.22, 0.75, 0.22, stoneDark, 0, -0.37, 0); legR.add(lR);
      // stone maul: a broken column fragment on a handle
      var maul = new THREE.Group(); maul.position.set(0, -0.55, 0.05); armR.add(maul); view.maul = maul;
      var handle = box(0.08, 0.7, 0.08, dark, 0, -0.2, 0); maul.add(handle);
      var headStone = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.5, 8), stone);
      headStone.position.y = -0.7; maul.add(headStone);
      var maulGold = box(0.34, 0.08, 0.34, sun, 0, -0.5, 0); maul.add(maulGold);
    } else if (defKey === 'BLOOM') {
      // BLOOM: blowpipe zoner — tall, narrow cone robe, flower headdress, hovers
      var bone = toon(0xf2ead8), leaf = toon(0x4a8a2a), petal = toon(0xe85a8a), gold = toon(0xd8a018);
      var hips = new THREE.Group(); hips.position.y = 0.78; root.add(hips); view.hips = hips;
      var robe = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.5, 1.1, 12), bone);
      robe.position.y = -0.15; hips.add(robe); view.torso = robe;
      var sash = box(0.5, 0.12, 0.3, petal, 0, 0.4, 0); hips.add(sash);
      var head = new THREE.Group(); head.position.y = 0.85; hips.add(head); view.head = head;
      var skull = box(0.3, 0.28, 0.28, bone, 0, 0.12, 0); head.add(skull);
      var eyeL = box(0.06, 0.05, 0.02, eye, -0.07, 0.12, 0.15); head.add(eyeL);
      var eyeR = box(0.06, 0.05, 0.02, eye, 0.07, 0.12, 0.15); head.add(eyeR);
      // flower headdress: a ring of petal spheres
      for (var pi = 0; pi < 6; pi++) {
        var a = pi / 6 * Math.PI * 2;
        var pet = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), petal);
        pet.position.set(Math.cos(a) * 0.18, 0.3, Math.sin(a) * 0.18);
        head.add(pet);
      }
      var center = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), gold);
      center.position.y = 0.32; head.add(center);
      var armL = new THREE.Group(); armL.position.set(-0.3, 0.5, 0); hips.add(armL); view.armL = armL;
      var aL = box(0.13, 0.5, 0.13, bone, 0, -0.25, 0); armL.add(aL);
      var armR = new THREE.Group(); armR.position.set(0.3, 0.5, 0); hips.add(armR); view.armR = armR;
      var aR = box(0.13, 0.5, 0.13, bone, 0, -0.25, 0); armR.add(aR);
      var legL = new THREE.Group(); legL.position.set(-0.12, -0.7, 0); hips.add(legL); view.legL = legL;
      var legR = new THREE.Group(); legR.position.set(0.12, -0.7, 0); hips.add(legR); view.legR = legR;
      // blowpipe: a long slim tube held across the body
      var pipe = new THREE.Group(); pipe.position.set(0, -0.45, 0.1); armR.add(pipe); view.pipe = pipe;
      var tube = box(0.07, 0.9, 0.07, leaf, 0, 0, 0); pipe.add(tube);
      var mouthpiece = box(0.1, 0.1, 0.1, gold, 0, 0.45, 0); pipe.add(mouthpiece);
    } else {
      // CLAW: jaguar-claws rushdown — low, wide, spotted gold hide, tail, ear cones
      var gold = toon(0xd8a018), spot = toon(0x4a2a10), cream = toon(0xf2ead8);
      var hips = new THREE.Group(); hips.position.y = 0.62; root.add(hips); view.hips = hips;
      var torso = box(0.6, 0.5, 0.32, gold, 0, 0.25, 0); hips.add(torso); view.torso = torso;
      // rosette spots on the torso
      [[-0.15, 0.35], [0.18, 0.15], [-0.05, 0.05]].forEach(function (p) {
        var s = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), spot);
        s.position.set(p[0], p[1], 0.17); hips.add(s);
      });
      var head = new THREE.Group(); head.position.y = 0.7; hips.add(head); view.head = head;
      var skull = box(0.34, 0.3, 0.3, gold, 0, 0.15, 0); head.add(skull);
      var eyeL = box(0.06, 0.05, 0.02, eye, -0.08, 0.15, 0.16); head.add(eyeL);
      var eyeR = box(0.06, 0.05, 0.02, eye, 0.08, 0.15, 0.16); head.add(eyeR);
      var earL = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.2, 4), spot);
      earL.position.set(-0.12, 0.36, 0); head.add(earL);
      var earR = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.2, 4), spot);
      earR.position.set(0.12, 0.36, 0); head.add(earR);
      var snout = box(0.2, 0.12, 0.12, cream, 0, 0.05, 0.16); head.add(snout);
      var armL = new THREE.Group(); armL.position.set(-0.34, 0.42, 0); hips.add(armL); view.armL = armL;
      var aL = box(0.15, 0.5, 0.15, gold, 0, -0.25, 0); armL.add(aL);
      var armR = new THREE.Group(); armR.position.set(0.34, 0.42, 0); hips.add(armR); view.armR = armR;
      var aR = box(0.15, 0.5, 0.15, gold, 0, -0.25, 0); armR.add(aR);
      // bone claws on both hands
      [-0.05, 0.05].forEach(function (dx) {
        var c1 = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.22, 6), cream);
        c1.position.set(dx, -0.6, 0.05); c1.rotation.x = Math.PI;
        armL.add(c1);
        var c2 = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.22, 6), cream);
        c2.position.set(dx, -0.6, 0.05); c2.rotation.x = Math.PI;
        armR.add(c2);
      });
      var legL = new THREE.Group(); legL.position.set(-0.16, 0.02, 0); hips.add(legL); view.legL = legL;
      var lL = box(0.17, 0.55, 0.17, gold, 0, -0.27, 0); legL.add(lL);
      var legR = new THREE.Group(); legR.position.set(0.16, 0.02, 0); hips.add(legR); view.legR = legR;
      var lR = box(0.17, 0.55, 0.17, gold, 0, -0.27, 0); legR.add(lR);
      // jaguar tail — a tapering cone swept back
      var tail = new THREE.Group(); tail.position.set(0, 0.3, -0.18); hips.add(tail); view.tail = tail;
      var tailMesh = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.7, 8), gold);
      tailMesh.rotation.x = Math.PI / 2 + 0.6; tailMesh.position.set(0, 0.1, -0.25); tail.add(tailMesh);
    }
    // hit flash material (shared with the sim's flashT)
    if (view.torso && view.torso.material) {
      view.torso.material = view.torso.material.clone();
    }
    root.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
    return view;
  }

  // ---- engine state ----
  var views = {};
  var p1View = null, p2View = null;
  function rebuildViews() {
    if (p1View) rendererState.scene.remove(p1View.root);
    if (p2View) rendererState.scene.remove(p2View.root);
    p1View = buildView(P1KEY);
    p2View = buildView(P2KEY);
    views = {};
    views[P1KEY] = p1View;
    views[P2KEY] = p2View;
  }

  var ctx, p1, p2;
  var simFrame = 0;
  var roundNumber = 1;
  var roundsWon = [0, 0];
  var roundActive = false;
  var roundEndAt = -1; // sim frame the round ends at (freeze frames + slow-mo)
  var roundEndAwardAt = -1;
  var roundEndState = null; // 'ko' | 'timeout'
  var matchOver = false;
  var matchDuration = 0;
  var ai1 = null, ai2 = null;
  var p1Human = false;
  var p2Human = false;
  var hitStopT = 0;
  var shakeT = 0, shakeMag = 0;
  var lastHits = { p1: null, p2: null };
  var damageThisRound = 0;
  var trainingMode = false;
  var trainingDummy = false;
  var trainingStart = null; // sim frame the training shot was staged at
  var trainingTrials = null;
  var trainingTrialIdx = 0;
  var trainingInputs = [];
  var showHitboxes = false;
  var recordEvents = [];
  var recordStats = null;

  // combo trials: 4 per fighter — each is a short input sequence the lab
  // player must perform; the list shows the current one highlighted.
  function buildTrials(defKey) {
    var d = F.DEFS[defKey];
    var sig = d.moves[0];
    return [
      { name: 'jab jab jab', seq: ['jab', 'jab', 'jab'], seqNames: ['JAB', 'JAB', 'JAB'], progress: 0, done: false },
      { name: 'forward jab, heavy', seq: ['fwdJab', 'heavy'], seqNames: ['FWD JAB', 'HEAVY'], progress: 0, done: false },
      { name: sig.name + ' (super, full meter)', seq: ['super'], seqNames: [sig.name], progress: 0, done: false },
      { name: 'block, then punish with jab', seq: ['block', 'jab'], seqNames: ['BLOCK', 'JAB'], progress: 0, done: false },
    ];
  }

  function resetRound() {
    // the weapon meter carries across rounds (see runRecordMatch) — the
    // first round starts at 0, later rounds keep what was built.
    var keepM1 = p1 ? p1.meter : 0, keepM2 = p2 ? p2.meter : 0;
    var keepW1 = p1 ? p1.weaponFull : 0, keepW2 = p2 ? p2.weaponFull : 0;
    p1 = C.makeFighter(P1KEY, -1.6, 1);
    p2 = C.makeFighter(P2KEY, 1.6, -1);
    p1.meter = keepM1; p1.weaponFull = keepW1;
    p2.meter = keepM2; p2.weaponFull = keepW2;
    ctx = C.makeCtx();
    simFrame = 0;
    roundEndAt = -1; roundEndAwardAt = -1; roundEndState = null;
    roundActive = true;
    damageThisRound = 0;
    lastHits = { p1: null, p2: null };
    ai1 = window.EMBER.ai.createAI(SEED + 11 + roundNumber * 7);
    ai2 = window.EMBER.ai.createAI(SEED + 23 + roundNumber * 13);
    if (trainingMode) {
      ai2.trainingDummy = true;
      trainingDummy = true;
    }
    window.EMBER.ui.setFighters(hud, P1KEY, P2KEY);
    window.EMBER.ui.update(hud, hudState());
    window.EMBER.ui.callout(hud, 'ROUND ' + roundNumber, 'FIRST TO 2 ROUNDS WINS');
  }

  function hudState() {
    return {
      p1: { health: Math.max(0, p1.health), meter: Math.floor(p1.meter), roundsWon: roundsWon[0], guard: Math.floor(p1.guard) },
      p2: { health: Math.max(0, p2.health), meter: Math.floor(p2.meter), roundsWon: roundsWon[1], guard: Math.floor(p2.guard) },
      timer: Math.max(0, (99 * 60 - simFrame) / 60),
      round: roundNumber,
    };
  }

  function winnerStats() {
    var winnerKey = roundsWon[0] > roundsWon[1] ? P1KEY : P2KEY;
    var stats = recordStats || { p1: {}, p2: {} };
    var w1 = F.WEAPONS[P1KEY], w2 = F.WEAPONS[P2KEY];
    return {
      winner: winnerKey,
      winnerColor: '#' + F.DEFS[winnerKey].color.toString(16).padStart(6, '0'),
      score: roundsWon[0] + ' - ' + roundsWon[1],
      duration_s: (matchDuration / 60).toFixed(1),
      p1: {
        fighter: P1KEY, meterName: w1.meter,
        parries: stats.p1.parries || 0, blocks: stats.p1.blocks || 0,
        counters: stats.p1.counters || 0, damage: stats.p1.damage || 0,
        supers: stats.p1.supers || 0, weaponFull: stats.p1.weaponFull || 0,
      },
      p2: {
        fighter: P2KEY, meterName: w2.meter,
        parries: stats.p2.parries || 0, blocks: stats.p2.blocks || 0,
        counters: stats.p2.counters || 0, damage: stats.p2.damage || 0,
        supers: stats.p2.supers || 0, weaponFull: stats.p2.weaponFull || 0,
      },
    };
  }

  // ---- record mode ----
  function recordEvent(type, data) {
    if (!RECORD_MODE) return;
    recordEvents.push(Object.assign({ t: +(simFrame / 60).toFixed(2), round: roundNumber, type: type }, data));
  }

  function runRecordMatch() {
    // runs the whole match headlessly (no rendering) — the record is the
    // sim only, so it is byte-identical every run for a given seed.
    var rec = { seed: SEED, p1: P1KEY, p2: P2KEY, stage: STAGEKEY, rounds: [], winner: null, score: null, duration_s: 0, events: 0, totalFrames: 0 };
    var frames = 0;
    // the weapon meter CARRIES across rounds (like a real fighting game's
    // super meter) — otherwise a ~10s round never fills it and the
    // special never fires in the record. weaponFull carries too.
    var carry = { p1meter: 0, p2meter: 0, p1wf: 0, p2wf: 0 };
    for (var r = 1; r <= 3; r++) {
      var c = C.makeCtx();
      var a = C.makeFighter(P1KEY, -1.6, 1);
      var b = C.makeFighter(P2KEY, 1.6, -1);
      a.meter = carry.p1meter; a.weaponFull = carry.p1wf;
      b.meter = carry.p2meter; b.weaponFull = carry.p2wf;
      var wfBefore = { p1: carry.p1wf, p2: carry.p2wf };
      var aiA = window.EMBER.ai.createAI(SEED + 11 + r * 7);
      var aiB = window.EMBER.ai.createAI(SEED + 23 + r * 13);
      var round = { round: r, events: [], winner: null, duration_s: 0, frames: 0 };
      var roundFrames = 0;
      var winner = null;
      while (roundFrames < 99 * 60) {
        var inA = window.EMBER.ai.aiInput(aiA, a, b, c);
        var inB = window.EMBER.ai.aiInput(aiB, b, a, c);
        var evs = C.step(c, a, b, inA, inB);
        evs.forEach(function (e) {
          round.events.push(Object.assign({ t: +(roundFrames / 60).toFixed(2), round: r }, e));
        });
        roundFrames++;
        if (a.health <= 0 || b.health <= 0) {
          winner = a.health <= 0 ? P2KEY : P1KEY;
          break;
        }
      }
      if (!winner) winner = a.health >= b.health ? P1KEY : P2KEY;
      round.winner = winner;
      round.duration_s = +(roundFrames / 60).toFixed(1);
      round.frames = roundFrames;
      // per-round stats from the sim (damage, parries, blocks, counters,
      // supers, weaponFull) — the winner screen + dossier read these.
      // weaponFull is the DELTA this round (the meter carries, so the
      // raw count is cumulative — the match total sums the deltas).
      round.stats = {
        p1: { damage: c.stats.p1.damage, parries: c.stats.p1.parries, blocks: c.stats.p1.blocks, counters: c.stats.p1.counters, supers: c.stats.p1.supers, weaponFull: c.stats.p1.weaponFull - wfBefore.p1 },
        p2: { damage: c.stats.p2.damage, parries: c.stats.p2.parries, blocks: c.stats.p2.blocks, counters: c.stats.p2.counters, supers: c.stats.p2.supers, weaponFull: c.stats.p2.weaponFull - wfBefore.p2 },
      };
      carry.p1meter = a.meter; carry.p2meter = b.meter;
      carry.p1wf = c.stats.p1.weaponFull; carry.p2wf = c.stats.p2.weaponFull;
      rec.rounds.push(round);
      frames += roundFrames;
      var wins = rec.rounds.filter(function (x) { return x.winner === P1KEY; }).length;
      var wins2 = rec.rounds.filter(function (x) { return x.winner === P2KEY; }).length;
      if (wins === 2 || wins2 === 2) break;
    }
    var w1 = rec.rounds.filter(function (x) { return x.winner === P1KEY; }).length;
    var w2 = rec.rounds.filter(function (x) { return x.winner === P2KEY; }).length;
    rec.winner = w1 > w2 ? P1KEY : P2KEY;
    rec.score = w1 + '-' + w2;
    rec.duration_s = +(frames / 60).toFixed(1);
    rec.totalFrames = frames;
    rec.events = rec.rounds.reduce(function (n, x) { return n + x.events.length; }, 0);
    // match totals
    rec.stats = { p1: { damage: 0, parries: 0, blocks: 0, counters: 0, supers: 0, weaponFull: 0 }, p2: { damage: 0, parries: 0, blocks: 0, counters: 0, supers: 0, weaponFull: 0 } };
    rec.rounds.forEach(function (rd) {
      ['p1', 'p2'].forEach(function (k) {
        ['damage', 'parries', 'blocks', 'counters', 'supers', 'weaponFull'].forEach(function (f) {
          rec.stats[k][f] += rd.stats[k][f];
        });
      });
    });
    return rec;
  }

  // ---- input ----
  var keys = {};
  window.addEventListener('keydown', function (e) {
    keys[e.code] = true;
    if (e.code === 'Enter') {
      if (menuEl.style.display !== 'none') startMatch();
      else if (matchOver) rematch();
    }
    if (e.code === 'KeyT' && (trainingMode || SHOT)) { showHitboxes = !showHitboxes; }
    if (e.code === 'KeyR' && trainingMode) { resetRound(); }
    if (e.code === 'KeyT' && !trainingMode && !SHOT && roundActive) { enterTraining(); }
    // P1 join: any P1 key makes P1 human (until then the AI fights both sides)
    if (['KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyF', 'KeyG', 'KeyH', 'KeyR'].indexOf(e.code) >= 0) p1Human = true;
    // P2 join: any P2 key makes P2 human
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Comma', 'Period', 'Slash', 'ShiftRight'].indexOf(e.code) >= 0) p2Human = true;
  });
  window.addEventListener('keyup', function (e) { keys[e.code] = false; });
  menuEl.addEventListener('click', function () { startMatch(); });

  function p1Input() {
    return {
      left: !!keys['KeyA'], right: !!keys['KeyD'],
      jab: !!keys['KeyF'], heavy: !!keys['KeyG'],
      block: !!keys['KeyH'], super: !!keys['KeyR'],
      dash: !!keys['KeyS'], jump: !!keys['KeyW'],
    };
  }
  function p2Input() {
    return {
      left: !!keys['ArrowLeft'], right: !!keys['ArrowRight'],
      jab: !!keys['Comma'], heavy: !!keys['Period'],
      block: !!keys['Slash'], super: !!keys['ShiftRight'],
      dash: !!keys['ArrowDown'], jump: !!keys['ArrowUp'],
    };
  }

  function enterTraining() {
    trainingMode = true;
    trainingTrials = buildTrials(P1KEY);
    trainingTrialIdx = 0;
    trainingTrials[0].current = true;
    window.EMBER.ui.showTraining(trn);
    resetRound();
  }

  function startMatch() {
    menuEl.style.display = 'none';
    rebuildViews();
    roundNumber = 1;
    roundsWon = [0, 0];
    matchOver = false;
    matchDuration = 0;
    recordStats = null;
    resetRound();
  }

  function rematch() {
    window.EMBER.ui.hideWinner(winnerEl);
    startMatch();
  }

  // ---- staging for screenshots ----
  // Each staged shot freezes the sim at a chosen moment so the dossier
  // screenshots are reproducible: cover = a KO moment (round 3, 1-1),
  // training = a live guard break, winner = the record match's winner.
  function stageShot() {
    if (COVER_SHOT) {
      // cover: round 3 at 1-1, the KO moment — the winner's name is the
      // largest text, the K.O. chip is unmissable, the sun-disc anchors
      // the frame.
      rebuildViews();
      roundNumber = 3;
      roundsWon = [1, 1];
      p1 = C.makeFighter(P1KEY, -1.6, 1);
      p2 = C.makeFighter(P2KEY, 1.6, -1);
      ctx = C.makeCtx();
      // stage the KO: run the record match, replay round 3's inputs to
      // the KO frame, then freeze at the KO frame + the award delay so
      // the K.O. chip reads.
      var rec = runRecordMatch();
      var koRound = rec.rounds[2];
      // replay rounds 1-2 first (same per-round AI seeds runRecordMatch
      // used) to accumulate the carried weapon meter, then replay round 3
      // with that meter — so the cover HUD shows the real round-3 meters.
      var carryM = { p1: 0, p2: 0, wf1: 0, wf2: 0 };
      for (var rr = 1; rr <= 2; rr++) {
        var cc = C.makeCtx();
        var aa = C.makeFighter(P1KEY, -1.6, 1);
        var bb = C.makeFighter(P2KEY, 1.6, -1);
        aa.meter = carryM.p1; aa.weaponFull = carryM.wf1;
        bb.meter = carryM.p2; bb.weaponFull = carryM.wf2;
        var aiAa = window.EMBER.ai.createAI(SEED + 11 + rr * 7);
        var aiBb = window.EMBER.ai.createAI(SEED + 23 + rr * 13);
        var ff = 0;
        while (ff < rec.rounds[rr - 1].frames) {
          var inAa = window.EMBER.ai.aiInput(aiAa, aa, bb, cc);
          var inBb = window.EMBER.ai.aiInput(aiBb, bb, aa, cc);
          C.step(cc, aa, bb, inAa, inBb);
          ff++;
        }
        carryM.p1 = aa.meter; carryM.p2 = bb.meter;
        carryM.wf1 = cc.stats.p1.weaponFull; carryM.wf2 = cc.stats.p2.weaponFull;
      }
      // replay round 3's inputs to the KO frame — round 3's AI seeds are
      // SEED+11+3*7 / SEED+23+3*13, the same streams runRecordMatch used
      var c2 = C.makeCtx();
      var a = C.makeFighter(P1KEY, -1.6, 1);
      var b = C.makeFighter(P2KEY, 1.6, -1);
      a.meter = carryM.p1; a.weaponFull = carryM.wf1;
      b.meter = carryM.p2; b.weaponFull = carryM.wf2;
      var aiA = window.EMBER.ai.createAI(SEED + 11 + 3 * 7);
      var aiB = window.EMBER.ai.createAI(SEED + 23 + 3 * 13);
      var f = 0;
      while (f < koRound.frames) {
        var inA = window.EMBER.ai.aiInput(aiA, a, b, c2);
        var inB = window.EMBER.ai.aiInput(aiB, b, a, c2);
        C.step(c2, a, b, inA, inB);
        f++;
      }
      p1 = a; p2 = b; ctx = c2;
      simFrame = koRound.frames;
      roundActive = false;
      roundEndState = 'ko';
      roundEndAwardAt = simFrame + 27;
      roundEndAt = simFrame + 84;
      // the KO'd fighter is the loser; the winner stands
      var winnerKey = koRound.winner;
      if (winnerKey === P1KEY) { p2.state = 'ko'; p2.stateT = 30; p1.state = 'idle'; }
      else { p1.state = 'ko'; p1.stateT = 30; p2.state = 'idle'; }
      hud.koChip.style.display = 'block';
      hud.koChipSub.textContent = winnerKey + ' WINS';
      window.EMBER.ui.setFighters(hud, P1KEY, P2KEY);
      window.EMBER.ui.callout(hud, 'K.O.', winnerKey + ' WINS THE ROUND');
      window.EMBER.ui.update(hud, hudState());
      window.__shotReady = true;
      return;
    }
    if (SELECT_SHOT) {
      // select: the weapon-first select screen, P1 = THORN highlighted
      rebuildViews();
      window.__shotReady = true;
      return;
    }
    if (TRAINING_SHOT) {
      // training: live training on the shrine stage, frozen on a real
      // guard break — the guard bar is empty, the GUARD BREAK! callout
      // is up, the bottom strip shows the frame data, trials 2/4.
      trainingMode = true;
      trainingTrials = buildTrials(P1KEY);
      trainingTrials[0].done = true; trainingTrials[1].done = true;
      trainingTrials[2].current = true;
      trainingTrialIdx = 2;
      window.EMBER.ui.showTraining(trn);
      rebuildViews();
      roundNumber = 1;
      roundsWon = [0, 0];
      p1 = C.makeFighter(P1KEY, -1.6, 1);
      p2 = C.makeFighter(P2KEY, 1.6, -1);
      ctx = C.makeCtx();
      simFrame = 0;
      roundActive = true;
      ai1 = window.EMBER.ai.createAI(SEED + 11);
      ai2 = window.EMBER.ai.createAI(SEED + 23);
      ai2.trainingDummy = true;
      trainingDummy = true;
      // run the sim forward until a guard break happens (or a cap)
      var guardBroke = false;
      var cap = 60 * 60 * 3; // 3 minutes of sim max
      while (simFrame < cap && !guardBroke) {
        var inA = window.EMBER.ai.aiInput(ai1, p1, p2, ctx);
        var inB = window.EMBER.ai.aiInput(ai2, p2, p1, ctx);
        var evs = C.step(ctx, p1, p2, inA, inB);
        evs.forEach(function (e) {
          if (e.type === 'guardbreak') guardBroke = true;
        });
        simFrame++;
      }
      // freeze at the guard-break moment: the callout is up, the guard
      // bar is empty, the frame-data strip shows the breaking move.
      // Separate the fighters to ~1.8m so they read as a fight, not a clinch.
      p1.x = -0.9; p2.x = 0.9; p1.facing = 1; p2.facing = -1;
      p2.state = 'stagger'; p2.stateT = 10;
      p1.state = 'idle';
      trainingStart = simFrame;
      window.EMBER.ui.setFighters(hud, P1KEY, P2KEY);
      window.EMBER.ui.callout(hud, 'GUARD BREAK!', 'GUARD SHATTERED — PUNISH NOW');
      window.EMBER.ui.update(hud, hudState());
      window.__shotReady = true;
      return;
    }
    if (WINNER_SHOT) {
      // winner: the record match's winner screen — the winner's name is
      // the largest text, the stats table reads the real match stats,
      // the WEAPON row shows each fighter's meter line.
      var rec2 = runRecordMatch();
      recordStats = rec2.stats;
      rebuildViews();
      roundNumber = rec2.rounds.length;
      roundsWon = [rec2.rounds.filter(function (x) { return x.winner === P1KEY; }).length, rec2.rounds.filter(function (x) { return x.winner === P2KEY; }).length];
      p1 = C.makeFighter(P1KEY, -1.6, 1);
      p2 = C.makeFighter(P2KEY, 1.6, -1);
      ctx = C.makeCtx();
      // pose the winner standing, the loser down
      if (rec2.winner === P1KEY) { p2.state = 'ko'; p2.stateT = 30; p1.state = 'idle'; }
      else { p1.state = 'ko'; p1.stateT = 30; p2.state = 'idle'; }
      p1.health = 100; p2.health = 100;
      window.EMBER.ui.setFighters(hud, P1KEY, P2KEY);
      window.EMBER.ui.update(hud, hudState());
      window.EMBER.ui.showWinner(winnerEl, winnerStats());
      window.__shotReady = true;
      return;
    }
  }

  // ---- per-frame update ----
  var frameCount = 0;
  var lastTime = performance.now();
  var acc = 0;

  function stepFrame() {
    if (!roundActive || matchOver) return;
    var in1 = p1Human ? p1Input() : window.EMBER.ai.aiInput(ai1, p1, p2, ctx);
    var in2 = p2Human ? p2Input() : window.EMBER.ai.aiInput(ai2, p2, p1, ctx);
    if (trainingMode) {
      // training: P1 is the lab player (keyboard), P2 is the dummy
      in1 = p1Input();
      in2 = window.EMBER.ai.aiInput(ai2, p2, p1, ctx);
      // trial tracking: the lab player's inputs advance the current trial
      var cur = trainingTrials[trainingTrialIdx];
      if (cur && !cur.done) {
        var want = cur.seq[cur.progress];
        var got = false;
        if (want === 'jab' && in1.jab) got = true;
        if (want === 'heavy' && in1.heavy) got = true;
        if (want === 'fwdJab' && in1.jab && in1.right) got = true;
        if (want === 'super' && in1.super) got = true;
        if (want === 'block' && in1.block) got = true;
        if (got) {
          cur.progress++;
          if (cur.progress >= cur.seq.length) {
            cur.done = true;
            cur.current = false;
            trainingTrialIdx++;
            if (trainingTrialIdx < trainingTrials.length) trainingTrials[trainingTrialIdx].current = true;
          }
        }
      }
      trainingInputs.push((in1.jab ? 'JAB ' : '') + (in1.heavy ? 'HVY ' : '') + (in1.block ? 'BLK ' : '') + (in1.super ? 'SPC ' : ''));
      if (trainingInputs.length > 8) trainingInputs.shift();
    }
    var evs = C.step(ctx, p1, p2, in1, in2);
    simFrame++;
    matchDuration++;
    // events -> FX + HUD
    evs.forEach(function (e) {
      recordEvent(e.type, e);
      if (e.type === 'hit' || e.type === 'counter') {
        var victim = e.target === 'p1' ? p1 : p2;
        var attacker = e.target === 'p1' ? p2 : p1;
        var fxY = 1.2 + victim.y;
        window.EMBER.render.spawnSpark(fx, victim.x + victim.facing * -0.3, fxY, 0.4, e.type === 'counter');
        hitStopT = e.type === 'counter' ? 5 : 3;
        shakeT = 4; shakeMag = e.type === 'counter' ? 0.12 : 0.06;
        var scr = window.EMBER.render.toScreen(rendererState.camera, victim.x, fxY, 0.4);
        window.EMBER.ui.damageNumber(hud, scr.x, scr.y, String(e.dmg), e.type === 'counter' ? '#ffd23e' : '#fff', e.type === 'counter' ? 34 : 28);
        damageThisRound += e.dmg;
        if (e.target === 'p1') lastHits.p1 = e.move; else lastHits.p2 = e.move;
        if (e.counter) window.EMBER.ui.showCombo(hud, attacker.combo);
      } else if (e.type === 'parry') {
        var parrier = e.actor === 'p1' ? p1 : p2;
        var ring = fx.parryRing;
        ring.mesh.position.set(parrier.x, 1.3 + parrier.y, 0.4);
        ring.mesh.visible = true;
        ring.life = 14;
        var scr2 = window.EMBER.render.toScreen(rendererState.camera, parrier.x, 1.6 + parrier.y, 0.4);
        window.EMBER.ui.damageNumber(hud, scr2.x, scr2.y, 'PARRY ×1', '#ffd23e', 30);
        window.EMBER.ui.callout(hud, 'PARRY!', 'DMG 0 · PARRY ×1');
      } else if (e.type === 'block') {
        var blocker = e.target === 'p1' ? p1 : p2;
        var bRing = fx.blockRing;
        bRing.mesh.position.set(blocker.x, 1.3 + blocker.y, 0.4);
        bRing.mesh.visible = true;
        bRing.life = 10;
      } else if (e.type === 'guardbreak') {
        var gb = e.target === 'p1' ? p1 : p2;
        window.EMBER.ui.callout(hud, 'GUARD BREAK!', 'GUARD SHATTERED — PUNISH NOW');
        var scr3 = window.EMBER.render.toScreen(rendererState.camera, gb.x, 2.0 + gb.y, 0.4);
        window.EMBER.ui.damageNumber(hud, scr3.x, scr3.y, 'GUARD BREAK!', '#ffd23e', 36);
      } else if (e.type === 'super') {
        var sup = e.actor === 'p1' ? p1 : p2;
        fx.shock.position.set(sup.x, 0.06, 0);
        fx.shock.visible = true;
        fx.shockLife = 22;
        shakeT = 8; shakeMag = 0.15;
        window.EMBER.ui.callout(hud, F.WEAPONS[sup.defKey].name + '!', F.WEAPONS[sup.defKey].meter + ' FULL — WEAPON SPECIAL');
      } else if (e.type === 'ko') {
        roundEndState = 'ko';
        roundEndAwardAt = simFrame + 27;
        roundEndAt = simFrame + 84;
        var winner = e.target === 'p1' ? P2KEY : P1KEY;
        hud.koChip.style.display = 'block';
        hud.koChipSub.textContent = winner + ' WINS';
        window.EMBER.ui.callout(hud, 'K.O.', winner + ' WINS THE ROUND');
        recordEvent('round_end', { winner: winner, reason: 'ko' });
      } else if (e.type === 'spore_bloom') {
        var bx = e.x != null ? e.x : 0;
        window.EMBER.render.spawnSpark(fx, bx, 0.6, 0.4, false);
      }
    });
    // round timer
    if (simFrame >= 99 * 60 && roundEndAt < 0) {
      roundEndState = 'timeout';
      roundEndAwardAt = simFrame + 27;
      roundEndAt = simFrame + 84;
      var tw = p1.health >= p2.health ? P1KEY : P2KEY;
      window.EMBER.ui.callout(hud, 'TIME UP', tw + ' WINS THE ROUND');
      recordEvent('round_end', { winner: tw, reason: 'timeout' });
    }
    // round end (sim frames — deterministic)
    if (roundEndAt > 0 && simFrame >= roundEndAwardAt && roundEndState) {
      var rw = roundEndState === 'ko' ? (p1.health <= 0 ? P2KEY : P1KEY) : (p1.health >= p2.health ? P1KEY : P2KEY);
      if (simFrame === roundEndAwardAt) {
        if (rw === P1KEY) roundsWon[0]++; else roundsWon[1]++;
        if (roundsWon[0] === 2 || roundsWon[1] === 2) {
          matchOver = true;
          recordStats = {
            p1: { damage: ctx.stats.p1.damage, parries: ctx.stats.p1.parries, blocks: ctx.stats.p1.blocks, counters: ctx.stats.p1.counters, supers: ctx.stats.p1.supers, weaponFull: ctx.stats.p1.weaponFull },
            p2: { damage: ctx.stats.p2.damage, parries: ctx.stats.p2.parries, blocks: ctx.stats.p2.blocks, counters: ctx.stats.p2.counters, supers: ctx.stats.p2.supers, weaponFull: ctx.stats.p2.weaponFull },
          };
          window.EMBER.ui.showWinner(winnerEl, winnerStats());
          recordEvent('match_end', { winner: rw, score: roundsWon[0] + '-' + roundsWon[1] });
        }
      }
      if (simFrame >= roundEndAt && !matchOver) {
        roundNumber++;
        resetRound();
      }
    }
    // training HUD update
    if (trainingMode) {
      var cleared = trainingTrials.filter(function (t) { return t.done; }).length;
      var meterL = { name: F.WEAPONS[P1KEY].meter, value: Math.floor(p1.meter) };
      window.EMBER.ui.updateTraining(trn, {
        p1fighter: P1KEY, p2fighter: P2KEY,
        trials: trainingTrials, cleared: cleared, total: trainingTrials.length,
        inputs: trainingInputs,
        moveL: lastHits.p1, moveR: lastHits.p2,
        dmgTotal: damageThisRound, parries: ctx.stats.p1.parries,
        meterL: meterL,
      });
    }
    window.EMBER.ui.update(hud, hudState());
  }

  function renderFrame(t) {
    // posing
    window.EMBER.render.pose(p1View, p1, t);
    window.EMBER.render.pose(p2View, p2, t);
    window.EMBER.render.updateFx(fx, 1);
    window.EMBER.render.updateProjectiles(fx, ctx.projectiles);
    window.EMBER.render.updateSpores(fx, ctx.spores);
    window.EMBER.render.updateTrainingBoxes(fx, p1, p2, views, showHitboxes || TRAINING_SHOT);
    // reach arc: shows when the fighters are at footsies range
    var dist = Math.abs(p2.x - p1.x);
    if (dist > 1.2 && dist < 3.4 && roundActive) {
      fx.arc.visible = true;
      fx.arc.position.x = (p1.x + p2.x) / 2;
      fx.arc.position.y = 1.25;
      fx.arc.rotation.y = p1.x < p2.x ? 0 : Math.PI;
    } else {
      fx.arc.visible = false;
    }
    // camera shake
    var cam = rendererState.camera;
    if (shakeT > 0) {
      shakeT--;
      cam.position.x = (Math.random() - 0.5) * shakeMag;
      cam.position.y = 1.8 + (Math.random() - 0.5) * shakeMag;
    } else {
      cam.position.x = 0;
      cam.position.y = 1.8;
    }
    cam.lookAt(0, 1.25, 0);
    rendererState.renderer.render(rendererState.scene, cam);
  }

  function loop(now) {
    requestAnimationFrame(loop);
    var dt = Math.min(100, now - lastTime);
    lastTime = now;
    if (hitStopT > 0) { hitStopT--; renderFrame(frameCount++); return; }
    acc += dt;
    var steps = 0;
    while (acc >= 1000 / 60 && steps < 4) {
      stepFrame();
      acc -= 1000 / 60;
      steps++;
    }
    renderFrame(frameCount++);
  }

  // ---- boot ----
  if (RECORD_MODE) {
    // headless record: run the match, write the record to window.__record
    menuEl.style.display = 'none';
    var rec = runRecordMatch();
    window.__record = rec;
    window.__recordDone = true;
    // the winner screen's duration line reads matchDuration — the
    // headless record never advances it, so set it from the record.
    matchDuration = Math.round(rec.duration_s * 60);
    // also render the winner screen so the dossier can capture it
    recordStats = rec.stats;
    rebuildViews();
    roundNumber = rec.rounds.length;
    roundsWon = [rec.rounds.filter(function (x) { return x.winner === P1KEY; }).length, rec.rounds.filter(function (x) { return x.winner === P2KEY; }).length];
    p1 = C.makeFighter(P1KEY, -1.6, 1);
    p2 = C.makeFighter(P2KEY, 1.6, -1);
    ctx = C.makeCtx();
    if (rec.winner === P1KEY) { p2.state = 'ko'; p2.stateT = 30; p1.state = 'idle'; }
    else { p1.state = 'ko'; p1.stateT = 30; p2.state = 'idle'; }
    window.EMBER.ui.setFighters(hud, P1KEY, P2KEY);
    window.EMBER.ui.update(hud, hudState());
    window.EMBER.ui.showWinner(winnerEl, winnerStats());
    // the winner shot loads with &record=1 — it waits on __shotReady,
    // not __recordDone, so set both here.
    window.__shotReady = true;
    requestAnimationFrame(loop);
    return;
  }
  if (SHOT) {
    menuEl.style.display = 'none';
    if (SELECT_SHOT) {
      // select shot: the weapon-first select screen over the stage
      var sel = window.EMBER.ui.buildSelect(app, function (i) { }, function (k) { });
      sel.el.style.display = 'block';
      rebuildViews();
      // pose the four fighters behind the cards (one per card, centred
      // on its card) — lifted + scaled so their heads + shoulders stand
      // ABOVE the card tops in the clear band under the title (a display
      // pose); the cards alone hide them entirely.
      var selectX = [-3.2, -1.1, 1.1, 3.2];
      ['THORN', 'IDOL', 'BLOOM', 'CLAW'].forEach(function (k, i) {
        var v = buildView(k);
        v.root.position.set(selectX[i], 1.1, -0.5);
        v.root.scale.setScalar(1.15);
      });
      p1 = C.makeFighter(P1KEY, -1.6, 1);
      p2 = C.makeFighter(P2KEY, 1.6, -1);
      ctx = C.makeCtx();
      window.EMBER.ui.setFighters(hud, P1KEY, P2KEY);
      window.EMBER.ui.update(hud, hudState());
      // hide the HUD for the select shot (the select screen is the shot)
      hud.hud.style.display = 'none';
      window.__shotReady = true;
      requestAnimationFrame(loop);
      return;
    }
    stageShot();
    requestAnimationFrame(loop);
    return;
  }
  // normal interactive boot: menu -> select -> fight
  menuEl.style.display = 'none';
  var sel2 = window.EMBER.ui.buildSelect(app, function (i) {
    P1KEY = window.EMBER.ui.SELECT_DEFS[i].key;
    sel2.el.style.display = 'none';
    startMatch();
  }, function (k) {
    if (k === '__training') {
      sel2.el.style.display = 'none';
      enterTraining();
      return;
    }
    stage = rendererState.setStage(k);
    STAGEKEY = k;
    sel2.stageBtns.forEach(function (b, bi) {
      b.classList.toggle('on', window.EMBER.ui.STAGE_DEFS[bi].key === k);
    });
  });
  sel2.el.style.display = 'block';
  rebuildViews();
  p1 = C.makeFighter(P1KEY, -1.6, 1);
  p2 = C.makeFighter(P2KEY, 1.6, -1);
  ctx = C.makeCtx();
  window.EMBER.ui.setFighters(hud, P1KEY, P2KEY);
  window.EMBER.ui.update(hud, hudState());
  requestAnimationFrame(loop);
})();
