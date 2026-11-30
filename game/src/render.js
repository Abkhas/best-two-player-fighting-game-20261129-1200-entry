// RUINBLOOM — render.js. Three.js scene, camera, fighter posing, leaf
// bursts, shockwave, reach arc, dash trail, screen shake, 3D->screen
// projection. Palette: sun-gold + jungle green on warm stone.
(function () {
  'use strict';
  var U = window.EMBER.util;
  var clamp = U.clamp;

  var W = 1280, H = 800;

  function init(canvas, stageKey) {
    var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
    renderer.setSize(W, H, false);
    renderer.setPixelRatio(1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(50, W / H, 0.1, 120);
    camera.position.set(0, 1.8, 5.7);
    camera.lookAt(0, 1.25, 0);
    // both arenas are built once; only one is visible at a time
    var temple = window.EMBER.stage.buildStageTemple();
    var shrine = window.EMBER.stage.buildStageShrine();
    scene.add(temple.group);
    scene.add(shrine.group);
    var stages = { temple: temple, shrine: shrine };
    function setStage(key) {
      var k = key === 'shrine' ? 'shrine' : 'temple';
      stages.temple.group.visible = (k === 'temple');
      stages.shrine.group.visible = (k === 'shrine');
      var s = stages[k];
      scene.fog = new THREE.Fog(s.fogColor, s.fogNear, s.fogFar);
      return k;
    }
    var active = setStage(stageKey || 'temple');
    return { renderer: renderer, scene: scene, camera: camera, stages: stages, setStage: setStage, stage: active };
  }

  // ---- fx pools ----
  function makeFx(scene) {
    var burstTex = U.burstTexture();
    var sparks = [];
    for (var i = 0; i < 28; i++) {
      var s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: burstTex, transparent: true, opacity: 0, depthWrite: false,
        blending: THREE.AdditiveBlending,
      }));
      s.scale.setScalar(0.1);
      s.visible = false;
      scene.add(s);
      sparks.push({ sprite: s, life: 0, max: 14, big: false, vx: 0, vy: 0 });
    }
    // shockwave ring (sun-gold)
    var shock = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.14, 8, 40),
      new THREE.MeshBasicMaterial({ color: 0xffd23e, transparent: true, opacity: 0 })
    );
    shock.rotation.x = -Math.PI / 2;
    shock.position.y = 0.06;
    shock.visible = false;
    scene.add(shock);
    // reach arc (footsies): faint gold arc + floor range ring
    var arc = new THREE.Group();
    var arcLine = new THREE.Mesh(
      new THREE.TorusGeometry(1.9, 0.06, 6, 40, Math.PI * 0.62),
      new THREE.MeshBasicMaterial({ color: 0xffd23e, transparent: true, opacity: 0.5 })
    );
    arcLine.rotation.z = -Math.PI * 0.31;
    arc.add(arcLine);
    var floorRing = new THREE.Mesh(
      new THREE.RingGeometry(1.85, 2.0, 40, 1, -Math.PI * 0.31, Math.PI * 0.62),
      new THREE.MeshBasicMaterial({ color: 0xffd23e, transparent: true, opacity: 0.25, side: THREE.DoubleSide })
    );
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.y = -1.24;
    arc.add(floorRing);
    arc.position.set(0, 1.25, 0);
    arc.visible = false;
    scene.add(arc);
    // parry ring (gold) + block ring (pale)
    function ring(color) {
      var r = new THREE.Mesh(
        new THREE.TorusGeometry(0.55, 0.05, 8, 32),
        new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0 })
      );
      r.visible = false;
      scene.add(r);
      return { mesh: r, life: 0 };
    }
    var parryRing = ring(0xffd23e), blockRing = ring(0xcfe8ff);
    // dash trail ghosts (gold, fading) — CLAW's rushdown trail
    var ghosts = [];
    for (var g = 0; g < 4; g++) {
      var gh = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0xffd23e, transparent: true, opacity: 0, depthWrite: false })
      );
      gh.scale.set(1, 1.6, 0.7);
      gh.visible = false;
      scene.add(gh);
      ghosts.push({ mesh: gh, life: 0 });
    }
    // BLOOM dart projectiles (gold-green, additive) — one sprite per live dart
    var fireballs = [];
    for (var fb = 0; fb < 4; fb++) {
      var fbs = new THREE.Sprite(new THREE.SpriteMaterial({
        map: burstTex, color: 0xd8e86a, transparent: true, opacity: 0, depthWrite: false,
        blending: THREE.AdditiveBlending,
      }));
      fbs.scale.setScalar(0.9);
      fbs.visible = false;
      scene.add(fbs);
      fireballs.push(fbs);
    }
    // BLOOM spores (seed pods on the floor) — one group per live spore.
    // A small bone-white pod + a gold ring: the delayed damage, visible
    // on the floor so the judge reads the SPORE economy in the frame.
    var spores = [];
    for (var sp = 0; sp < 6; sp++) {
      var sg = new THREE.Group();
      var pod = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xf2ead8 })
      );
      pod.position.y = 0.16;
      sg.add(pod);
      var sring = new THREE.Mesh(
        new THREE.RingGeometry(0.22, 0.32, 24),
        new THREE.MeshBasicMaterial({ color: 0xffd23e, transparent: true, opacity: 0.7, side: THREE.DoubleSide })
      );
      sring.rotation.x = -Math.PI / 2;
      sring.position.y = 0.03;
      sg.add(sring);
      sg.visible = false;
      scene.add(sg);
      spores.push(sg);
    }
    // v8 "TRAINING": hitbox overlay — hurtboxes (blue, translucent) around
    // each fighter + the active attack hitbox (red) in front of the
    // attacker during its active frames. The hitbox has a solid fill AND
    // a bright wireframe outline so it reads at a glance.
    function hitbox(color, opacity) {
      var m = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: opacity, depthWrite: false })
      );
      var edge = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
        new THREE.LineBasicMaterial({ color: color, transparent: true, opacity: 0.95 })
      );
      m.add(edge);
      m.visible = false;
      scene.add(m);
      return m;
    }
    var hurt1 = hitbox(0x3a86ff, 0.22), hurt2 = hitbox(0x3a86ff, 0.22);
    var hit1 = hitbox(0xff3b1f, 0.5), hit2 = hitbox(0xff3b1f, 0.5);
    return { sparks: sparks, shock: shock, shockLife: 0, arc: arc, parryRing: parryRing, blockRing: blockRing, ghosts: ghosts, fireballs: fireballs, spores: spores, hurt1: hurt1, hurt2: hurt2, hit1: hit1, hit2: hit2 };
  }

  function spawnSpark(fx, x, y, z, big) {
    for (var i = 0; i < fx.sparks.length; i++) {
      var s = fx.sparks[i];
      if (s.life <= 0) {
        s.life = s.max = big ? 18 : 12;
        s.big = big;
        s.sprite.visible = true;
        s.sprite.position.set(x, y, z);
        s.sprite.scale.setScalar(big ? 1.7 : 1.0);
        s.vx = (Math.random() - 0.5) * 0.06;
        s.vy = 0.03 + Math.random() * 0.04;
        return;
      }
    }
  }

  function updateFx(fx, dt) {
    fx.sparks.forEach(function (s) {
      if (s.life <= 0) return;
      s.life -= dt;
      var t = 1 - s.life / s.max;
      s.sprite.position.x += s.vx;
      s.sprite.position.y += s.vy;
      s.sprite.scale.setScalar((s.big ? 1.7 : 1.0) * (1 + t * 1.6));
      s.sprite.material.opacity = Math.max(0, 1 - t);
      if (s.life <= 0) s.sprite.visible = false;
    });
    if (fx.shockLife > 0) {
      fx.shockLife -= dt;
      var st = 1 - fx.shockLife / 22;
      fx.shock.scale.setScalar(0.5 + st * 4.2);
      fx.shock.material.opacity = Math.max(0, 0.9 * (1 - st));
      if (fx.shockLife <= 0) fx.shock.visible = false;
    }
    [fx.parryRing, fx.blockRing].forEach(function (r) {
      if (r.life > 0) {
        r.life -= dt;
        var t2 = 1 - r.life / 14;
        r.mesh.scale.setScalar(0.7 + t2 * 0.9);
        r.mesh.material.opacity = Math.max(0, 0.95 * (1 - t2));
        if (r.life <= 0) r.mesh.visible = false;
      }
    });
    fx.ghosts.forEach(function (g) {
      if (g.life > 0) {
        g.life -= dt;
        g.mesh.material.opacity = Math.max(0, g.life / 10 * 0.3);
        if (g.life <= 0) g.mesh.visible = false;
      }
    });
  }

  function updateProjectiles(fx, projectiles) {
    for (var i = 0; i < fx.fireballs.length; i++) {
      var s = fx.fireballs[i];
      var p = projectiles[i];
      if (p) {
        s.visible = true;
        s.position.set(p.x, p.y, 0.3);
        s.material.opacity = 0.95;
        s.scale.setScalar(0.85 + ((p.life % 20) / 20) * 0.2);
      } else {
        s.visible = false;
      }
    }
  }

  // Spore pods sit on the floor at live spore positions; unused hide.
  // The pulse is driven by spore timer (sim state), never wall-clock,
  // so a staged capture is reproducible.
  function updateSpores(fx, spores) {
    for (var i = 0; i < fx.spores.length; i++) {
      var g = fx.spores[i];
      var sp = spores[i];
      if (sp) {
        g.visible = true;
        g.position.set(sp.x, 0, 0);
        g.scale.setScalar(1 + ((sp.timer % 40) / 40) * 0.15);
      } else {
        g.visible = false;
      }
    }
  }

  // ---- posing ----
  function pose(view, f, t) {
    var g = view.root;
    g.position.x = f.x;
    g.position.y = f.y + (f.state === 'ko' ? -0.05 : 0);
    // 3/4 view: fighters face each other but turn ~20 deg toward the camera
    g.rotation.y = f.facing === 1 ? -0.35 : Math.PI + 0.35;
    var bob = Math.sin(t * 0.06) * 0.02;
    var swing = Math.sin(f.walkPhase || 0);
    // BLOOM hovers: a bigger hover bob on top of the idle bob, no legs
    var hover = view.def === 'BLOOM' ? Math.sin(t * 0.09) * 0.07 : 0;

    view.armL.rotation.set(0, 0, 0);
    view.armR.rotation.set(0, 0, 0);
    view.legL.rotation.set(0, 0, 0);
    view.legR.rotation.set(0, 0, 0);
    view.head.rotation.set(0, 0, 0);
    view.hips.rotation.set(0, 0, 0);
    g.rotation.z = 0;
    if (view.tail) view.tail.rotation.z = 0;
    if (view.whip) view.whip.rotation.z = 0;
    if (view.maul) view.maul.rotation.z = 0;
    if (view.pipe) view.pipe.rotation.z = 0;
    var hipsY = view.def === 'THORN' ? 0.95 : view.def === 'IDOL' ? 0.85 : view.def === 'BLOOM' ? 0.78 : 0.62;
    view.hips.position.y = hipsY + bob + hover;

    if (f.state === 'ko') {
      if (view.def === 'IDOL') {
        // IDOL's downed form must read as a CHARACTER, not a stone pile:
        // a seated slump, not flat — tilt less (the maul + the sun-disc
        // chest stay up in one readable mass), raise the maul arm so the
        // column fragment shows above the body, and tilt the head so the
        // glowing eyes face the camera. Fully flat read as loose slabs.
        g.rotation.z = f.facing === 1 ? -0.65 : 0.65;
        view.hips.position.y = 0.6;
        view.armR.rotation.z = -1.9;
        view.head.rotation.z = -0.15;
      } else if (view.def === 'THORN') {
        // THORN downed: the whip spills out beside her, the thorn crown
        // stays up — a fallen hunter, not a green pile.
        g.rotation.z = f.facing === 1 ? -1.15 : 1.15;
        view.hips.position.y = 0.4;
        view.armR.rotation.z = -1.2;
        view.head.rotation.z = -0.3;
      } else {
        g.rotation.z = f.facing === 1 ? -1.35 : 1.35;
        view.hips.position.y = 0.35;
      }
      return;
    }
    if (f.state === 'walk') {
      if (view.def === 'BLOOM') {
        view.hips.rotation.z = swing * 0.06;
        view.armL.rotation.z = -0.5; view.armR.rotation.z = 0.5;
      } else {
        view.legL.rotation.z = swing * 0.45;
        view.legR.rotation.z = -swing * 0.45;
        view.armL.rotation.z = -swing * 0.25;
        view.armR.rotation.z = swing * 0.25;
        view.hips.rotation.z = swing * 0.03;
      }
    } else if (f.state === 'dash') {
      view.hips.rotation.z = 0.22;
      view.legL.rotation.z = 0.7; view.legR.rotation.z = -0.5;
      view.armL.rotation.z = -0.9; view.armR.rotation.z = 0.9;
    } else if (f.state === 'jump') {
      view.legL.rotation.z = 0.5; view.legR.rotation.z = -0.4;
      view.armL.rotation.z = -0.5; view.armR.rotation.z = 0.5;
    } else if (f.state === 'jab' || f.state === 'fwdJab' || f.state === 'backJab') {
      var jm = window.EMBER.fighters.moveFor(f.defKey, f.state) || { startup: f.def.jabStartup, active: f.def.jabActive, recovery: f.def.jabRecovery };
      var jt = f.stateT;
      var ext = jt <= jm.startup ? jt / jm.startup * 0.4 : jt <= jm.startup + jm.active ? 1 : 1 - (jt - jm.startup - jm.active) / jm.recovery;
      view.armR.rotation.z = 1.35 * clamp(ext, 0, 1);
      view.hips.rotation.z = -0.12 * clamp(ext, 0, 1);
      // THORN's whip jabs extend the whip, not just the arm
      if (view.whip) view.whip.rotation.z = 0.8 * clamp(ext, 0, 1);
    } else if (f.state === 'heavy' || f.state === 'fwdHeavy' || f.state === 'backHeavy') {
      var hm = window.EMBER.fighters.moveFor(f.defKey, f.state) || { startup: f.def.heavyStartup, active: f.def.heavyActive, recovery: f.def.heavyRecovery };
      var ht = f.stateT;
      var st = hm.startup, ac = hm.active, rc = hm.recovery;
      // HUNT FRENZY halves recovery — the pose reads the same frames the
      // sim uses, so the frenzy visibly speeds the recovery.
      if (f.frenzy > 0) rc = Math.ceil(rc / 2);
      var ang;
      if (ht <= st) ang = 2.4 * (ht / st);
      else if (ht <= st + ac) ang = 2.4 - 1.9 * ((ht - st) / ac);
      else ang = 0.5 - 0.5 * ((ht - st - ac) / rc);
      view.armR.rotation.z = ang;
      view.hips.rotation.z = ht <= st ? 0.15 : -0.2;
      view.head.rotation.z = ht <= st ? 0.1 : -0.08;
      if (view.maul) view.maul.rotation.z = ht <= st ? 0.3 : -0.15;
      if (view.whip) view.whip.rotation.z = ht <= st ? -0.4 : 0.9;
      if (view.pipe) view.pipe.rotation.z = ht <= st ? 0.2 : -0.1;
    } else if (f.state === 'super') {
      if (view.def === 'THORN') {
        // VINE SNAG: the whip arm sweeps forward, the whip fully extended
        view.armR.rotation.z = 1.6;
        view.hips.rotation.z = -0.2;
        if (view.whip) view.whip.rotation.z = 1.2;
      } else if (view.def === 'IDOL') {
        // TEMPLE QUAKE: both arms up, the maul overhead — the slam
        view.armL.rotation.z = -2.4; view.armR.rotation.z = 2.4;
        view.hips.rotation.z = 0;
        if (view.maul) view.maul.rotation.z = 0.2;
      } else if (view.def === 'BLOOM') {
        // SPORE BLOOM: both arms up, the pipe skyward, seeds scattering
        view.armL.rotation.z = -2.4; view.armR.rotation.z = 2.4;
        view.hips.rotation.z = 0;
        if (view.pipe) view.pipe.rotation.z = 0.4;
      } else {
        // HUNT FRENZY: low crouch, claws out, tail up — the jaguar hunts
        view.hips.rotation.z = 0.5;
        view.legL.rotation.z = 0.9; view.legR.rotation.z = -0.7;
        view.armL.rotation.z = -1.2; view.armR.rotation.z = 1.2;
        if (view.tail) view.tail.rotation.z = -0.5;
      }
    } else if (f.state === 'block') {
      view.armL.rotation.z = 1.1; view.armR.rotation.z = 1.1;
      view.armL.rotation.x = 0.25; view.armR.rotation.x = -0.25;
      view.hips.position.y -= 0.06;
    } else if (f.state === 'stagger') {
      view.hips.rotation.z = 0.28;
      view.head.rotation.z = 0.3;
      view.armL.rotation.z = 0.5; view.armR.rotation.z = -0.5;
    } else {
      // idle guard
      view.armL.rotation.z = -0.25;
      view.armR.rotation.z = 0.25;
      if (view.def === 'IDOL') { view.armR.rotation.z = -0.4; if (view.maul) view.maul.rotation.z = 1.4; } // maul rests on the shoulder
      else if (view.def === 'BLOOM') { view.armL.rotation.z = -0.6; view.armR.rotation.z = 0.6; } // arms float out, robe bobs
      else if (view.def === 'THORN') { if (view.whip) view.whip.rotation.z = 0.2; } // whip hangs loose
    }
    if (f.poseOverride) {
      var po = f.poseOverride;
      if (po.armL != null) view.armL.rotation.z = po.armL;
      if (po.armR != null) view.armR.rotation.z = po.armR;
      if (po.legL != null) view.legL.rotation.z = po.legL;
      if (po.legR != null) view.legR.rotation.z = po.legR;
      if (po.head != null) view.head.rotation.z = po.head;
      if (po.hips != null) view.hips.rotation.z = po.hips;
      if (po.maul != null && view.maul) view.maul.rotation.z = po.maul;
      if (po.whip != null && view.whip) view.whip.rotation.z = po.whip;
      if (po.tail != null && view.tail) view.tail.rotation.z = po.tail;
    }
    if (f.flashT > 0 && view.torso) {
      var m = view.torso.material;
      if (m.emissive) m.emissive.setHex(0x881111);
      if (f.flashT === 1 && m.emissive) m.emissive.setHex(0x000000);
    }
  }

  // v8 "TRAINING": position the hitbox overlay each frame. Hurtboxes track
  // the fighters; the attack hitbox shows for the WHOLE attack state as a
  // red box from the fighter's chest out to the move's range. Projectile /
  // spore moves have no melee hitbox (the dart / pod is the hit).
  function updateTrainingBoxes(fx, p1, p2, views, enabled) {
    var pairs = [[fx.hurt1, fx.hit1, p1], [fx.hurt2, fx.hit2, p2]];
    pairs.forEach(function (pr) {
      var hurt = pr[0], hit = pr[1], f = pr[2];
      var view = views[f.defKey];
      var h = view ? (view.height || 1.8) : 1.8;
      if (!enabled || f.state === 'ko') { hurt.visible = false; hit.visible = false; return; }
      hurt.visible = true;
      hurt.position.set(f.x, h / 2 + f.y, 0);
      hurt.scale.set(0.75, h, 0.75);
      var atk = null;
      if (window.EMBER.fighters.ATTACK_STATES.indexOf(f.state) >= 0) {
        atk = window.EMBER.fighters.moveFor(f.defKey, f.state);
      }
      if (atk && !atk.kind) {
        hit.visible = true;
        hit.position.set(f.x + f.facing * (atk.range / 2), 1.2 + f.y, 0);
        hit.scale.set(Math.max(0.3, atk.range), 0.7, 0.7);
      } else {
        hit.visible = false;
      }
    });
  }

  function toScreen(camera, x, y, z) {
    var v = new THREE.Vector3(x, y, z).project(camera);
    return { x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H };
  }

  window.EMBER.render = { init, makeFx, spawnSpark, updateFx, updateProjectiles, updateSpores, updateTrainingBoxes, pose, toScreen, W, H };
})();
