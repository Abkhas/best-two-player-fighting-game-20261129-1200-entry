// TIDEFALL — render.js. Three.js scene, camera, fighter posing, sparks,
// shockwave, reach arc, dash trail, screen shake, 3D->screen projection.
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
    camera.position.set(0, 1.9, 6.4);
    camera.lookAt(0, 1.35, 0);
    // both arenas are built once; only one is visible at a time (switching
    // is a visibility toggle + fog swap, never a rebuild)
    var pier = window.EMBER.stage.buildStagePier();
    var reef = window.EMBER.stage.buildStageReef();
    scene.add(pier.group);
    scene.add(reef.group);
    var stages = { pier: pier, reef: reef };
    function setStage(key) {
      var k = key === 'reef' ? 'reef' : 'pier';
      stages.pier.group.visible = (k === 'pier');
      stages.reef.group.visible = (k === 'reef');
      var s = stages[k];
      scene.fog = new THREE.Fog(s.fogColor, s.fogNear, s.fogFar);
      return k;
    }
    var active = setStage(stageKey || 'pier');
    return { renderer: renderer, scene: scene, camera: camera, stages: stages, setStage: setStage, stage: active };
  }

  // ---- fx pools ----
  function makeFx(scene) {
    var sparkTex = U.splashTexture();
    var sparks = [];
    for (var i = 0; i < 28; i++) {
      var s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: sparkTex, transparent: true, opacity: 0, depthWrite: false,
        blending: THREE.AdditiveBlending,
      }));
      s.scale.setScalar(0.1);
      s.visible = false;
      scene.add(s);
      sparks.push({ sprite: s, life: 0, max: 14, big: false, vx: 0, vy: 0 });
    }
    // shockwave ring (aqua)
    var shock = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.14, 8, 40),
      new THREE.MeshBasicMaterial({ color: 0x2fd8c4, transparent: true, opacity: 0 })
    );
    shock.rotation.x = -Math.PI / 2;
    shock.position.y = 0.06;
    shock.visible = false;
    scene.add(shock);
    // reach arc (footsies): faint aqua arc + floor range ring
    var arc = new THREE.Group();
    var arcLine = new THREE.Mesh(
      new THREE.TorusGeometry(1.9, 0.06, 6, 40, Math.PI * 0.62),
      new THREE.MeshBasicMaterial({ color: 0x2fd8c4, transparent: true, opacity: 0.75 })
    );
    arcLine.rotation.z = -Math.PI * 0.31;
    arc.add(arcLine);
    var floorRing = new THREE.Mesh(
      new THREE.RingGeometry(1.85, 2.0, 40, 1, -Math.PI * 0.31, Math.PI * 0.62),
      new THREE.MeshBasicMaterial({ color: 0x2fd8c4, transparent: true, opacity: 0.5, side: THREE.DoubleSide })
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
    // dash trail ghosts (teal, fading)
    var ghosts = [];
    for (var g = 0; g < 4; g++) {
      var gh = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0x2fb8a8, transparent: true, opacity: 0, depthWrite: false })
      );
      gh.scale.set(1, 1.6, 0.7);
      gh.visible = false;
      scene.add(gh);
      ghosts.push({ mesh: gh, life: 0 });
    }
    // TIDE bubble BOLTs (aqua, additive) — one sprite per live projectile
    var fireballs = [];
    for (var fb = 0; fb < 4; fb++) {
      var fbs = new THREE.Sprite(new THREE.SpriteMaterial({
        map: sparkTex, color: 0x2fd8c4, transparent: true, opacity: 0, depthWrite: false,
        blending: THREE.AdditiveBlending,
      }));
      fbs.scale.setScalar(0.9);
      fbs.visible = false;
      scene.add(fbs);
      fireballs.push(fbs);
    }
    // Tide POOL traps (aqua pools on the floor) — one group per live trap
    var traps = [];
    for (var tp = 0; tp < 2; tp++) {
      var tg = new THREE.Group();
      var mine = new THREE.Mesh(
        new THREE.ConeGeometry(0.22, 0.3, 8),
        new THREE.MeshBasicMaterial({ color: 0x2fd8c4 })
      );
      mine.position.y = 0.15;
      tg.add(mine);
      var tring = new THREE.Mesh(
        new THREE.RingGeometry(0.3, 0.42, 24),
        new THREE.MeshBasicMaterial({ color: 0x2fd8c4, transparent: true, opacity: 0.7, side: THREE.DoubleSide })
      );
      tring.rotation.x = -Math.PI / 2;
      tring.position.y = 0.03;
      tg.add(tring);
      tg.visible = false;
      scene.add(tg);
      traps.push(tg);
    }
    // v8 "TRAINING": hitbox overlay — hurtboxes (blue, translucent) around
    // each fighter + the active attack hitbox (red) in front of the
    // attacker during its active frames. Unit boxes, scaled per frame.
    // The hitbox has a solid fill AND a bright wireframe outline: a fill
    // alone washes out against the orange stage (the r62 BRAWLBOUND scan
    // showed the hitbox must read at a glance), the outline is what the
    // eye catches. The outline is a child of the fill mesh so it scales
    // with the box.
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
    return { sparks: sparks, shock: shock, shockLife: 0, arc: arc, parryRing: parryRing, blockRing: blockRing, ghosts: ghosts, fireballs: fireballs, traps: traps, hurt1: hurt1, hurt2: hurt2, hit1: hit1, hit2: hit2 };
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

  // Fireball sprites track live projectiles; unused sprites hide.
  // The shimmer is driven by projectile life (sim state), never wall-clock,
  // so a staged capture is reproducible.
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

  // Trap mines sit on the floor at live trap positions; unused hide.
  // The pulse is driven by trap life (sim state), never wall-clock.
  function updateTraps(fx, traps) {
    for (var i = 0; i < fx.traps.length; i++) {
      var g = fx.traps[i];
      var t = traps[i];
      if (t) {
        g.visible = true;
        g.position.set(t.x, 0, 0);
        g.scale.setScalar(1 + ((t.life % 40) / 40) * 0.15);
      } else {
        g.visible = false;
      }
    }
  }

  // ---- posing ----
  // Apply a combat fighter state to its 3D view. t is a global frame counter
  // (drives idle bob / walk cycle).
  function pose(view, f, t) {
    var g = view.root;
    g.position.x = f.x;
    g.position.y = f.y + (f.state === 'ko' ? -0.05 : 0);
    // 3/4 view: fighters face each other but turn ~20 deg toward the camera
    // so faces, chests and weapons read (pure profile hides the face).
    g.rotation.y = f.facing === 1 ? -0.35 : Math.PI + 0.35;
    var bob = Math.sin(t * 0.06) * 0.02;
    var swing = Math.sin(f.walkPhase || 0);
    // TIDE hovers: a bigger hover bob on top of the idle bob, no legs
    var hover = view.def === 'TIDE' ? Math.sin(t * 0.09) * 0.07 : 0;

    // reset
    view.armL.rotation.set(0, 0, 0);
    view.armR.rotation.set(0, 0, 0);
    view.legL.rotation.set(0, 0, 0);
    view.legR.rotation.set(0, 0, 0);
    view.head.rotation.set(0, 0, 0);
    view.hips.rotation.set(0, 0, 0);
    g.rotation.z = 0;
    if (view.wings) view.wings.rotation.z = 0;
    view.hips.position.y = (view.def === 'REEF' ? 0.82 : view.def === 'TIDE' ? 0.78 : view.def === 'STORM' ? 0.8 : 0.58) + bob + hover;

    if (f.state === 'ko') {
      if (view.def === 'REEF') {
        // REEF's downed form must read as a CHARACTER, not a blob pile:
        // the old flat 1.35 rad lie buried the branches, the crown and
        // the club under the body ("a loose pile of red blobs" — the
        // TIDEFALL gate). Tilt less (the shoulder branches + head crown
        // stay up, pointing out of the pile), raise the club arm so the
        // coral club + glowing tip show above the body, and tilt the head
        // so the glowing eyes face the camera. The body still reads as
        // downed — the pose is a lying figure, not a standing one.
        g.rotation.z = f.facing === 1 ? -1.05 : 1.05;
        view.hips.position.y = 0.45;
        view.armR.rotation.z = -1.6;
        view.head.rotation.z = -0.35;
      } else {
        g.rotation.z = f.facing === 1 ? -1.35 : 1.35;
        view.hips.position.y = 0.35;
      }
      return;
    }
    if (f.state === 'walk') {
      if (view.def === 'TIDE') {
        // hover-glide: no legs to swing, the robe tilts and drifts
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
      // jab family: quick arm extension, driven by the MOVE's frames (the
      // directional variants are real moves with their own startups)
      var jm = window.EMBER.fighters.moveFor(f.defKey, f.state) || { startup: f.def.jabStartup, active: f.def.jabActive, recovery: f.def.jabRecovery };
      var jt = f.stateT;
      var ext = jt <= jm.startup ? jt / jm.startup * 0.4 : jt <= jm.startup + jm.active ? 1 : 1 - (jt - jm.startup - jm.active) / jm.recovery;
      // arm rotates +z = forward (fist (0,-1.12) maps to (+1.12,0) at +PI/2)
      view.armR.rotation.z = 1.35 * clamp(ext, 0, 1);
      view.hips.rotation.z = -0.12 * clamp(ext, 0, 1);
    } else if (f.state === 'heavy' || f.state === 'fwdHeavy' || f.state === 'backHeavy') {
      // heavy family: wind up overhead, swing down-forward, recover — driven
      // by the MOVE's frames
      var hm = window.EMBER.fighters.moveFor(f.defKey, f.state) || { startup: f.def.heavyStartup, active: f.def.heavyActive, recovery: f.def.heavyRecovery };
      var ht = f.stateT;
      var st = hm.startup, ac = hm.active, rc = hm.recovery;
      var ang;
      if (ht <= st) ang = 2.4 * (ht / st);                    // wind up: hammer raised overhead
      else if (ht <= st + ac) ang = 2.4 - 1.9 * ((ht - st) / ac); // swing down-forward
      else ang = 0.5 - 0.5 * ((ht - st - ac) / rc);            // recover
      view.armR.rotation.z = ang;
      view.hips.rotation.z = ht <= st ? 0.15 : -0.2;
      view.head.rotation.z = ht <= st ? 0.1 : -0.08;
      if (view.hammer) view.hammer.rotation.z = ht <= st ? 0.3 : -0.15;
    } else if (f.state === 'super') {
      if (view.def === 'REEF') {
        view.armR.rotation.z = 2.4; // club overhead
        view.hips.rotation.z = -0.15;
        if (view.hammer) view.hammer.rotation.z = 0.2;
      } else if (view.def === 'STORM') {
        // STORMBREAK: both arms up, wings spread overhead — the
        // grappler whirls the wings in a wide arc, feet planted
        view.armL.rotation.z = -2.4; view.armR.rotation.z = 2.4;
        view.hips.rotation.z = 0;
        if (view.wings) view.wings.rotation.z = 0.6;
      } else if (view.def === 'TIDE') {
        // HIGH TIDE: both arms up, staff skyward, robe rises
        view.armL.rotation.z = -2.4; view.armR.rotation.z = 2.4;
        view.hips.rotation.z = 0;
        if (view.staff) view.staff.rotation.z = 0.3;
      } else {
        view.hips.rotation.z = 0.5; // low dash
        view.legL.rotation.z = 0.9; view.legR.rotation.z = -0.7;
        view.armL.rotation.z = -1.2; view.armR.rotation.z = 1.2;
        if (view.tail) view.tail.rotation.z = -0.4;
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
      if (view.def === 'REEF') { view.armR.rotation.z = -0.4; if (view.hammer) view.hammer.rotation.z = 1.4; } // club rests on the shoulder
      else if (view.def === 'TIDE') { view.armL.rotation.z = -0.6; view.armR.rotation.z = 0.6; } // arms float out, robe bobs
    }
    // Staged shots may pin an exact pose (cover swing, etc.) — override wins.
    if (f.poseOverride) {
      var po = f.poseOverride;
      if (po.armL != null) view.armL.rotation.z = po.armL;
      if (po.armR != null) view.armR.rotation.z = po.armR;
      if (po.legL != null) view.legL.rotation.z = po.legL;
      if (po.legR != null) view.legR.rotation.z = po.legR;
      if (po.head != null) view.head.rotation.z = po.head;
      if (po.hips != null) view.hips.rotation.z = po.hips;
      if (po.hammer != null && view.hammer) view.hammer.rotation.z = po.hammer;
      if (po.wings != null && view.wings) view.wings.rotation.z = po.wings;
    }
    // hit flash: tint the torso material briefly
    if (f.flashT > 0 && view.torso) {
      var m = view.torso.material;
      if (m.emissive) m.emissive.setHex(0x881111);
      if (f.flashT === 1 && m.emissive) m.emissive.setHex(0x000000);
    }
  }

  // v8 "TRAINING": position the hitbox overlay each frame. Hurtboxes track
  // the fighters (height from the 3D view, width 0.7). The attack hitbox
  // shows for the WHOLE attack state (startup + active + recovery), as a
  // red box from the fighter's chest out to the move's range in the facing
  // direction — the box IS the move's reach, read from the move table.
  // It is NOT limited to the 3–4 active frames: the capture screenshot
  // lands ~1 page-frame (~19 sim-frames) after __shotReady, so an
  // active-only box is already gone by the screenshot — the whole-attack
  // box is what actually reads. A training overlay shows reach; the exact
  // active window is in the move panel (startup/active/recovery numbers).
  // Projectile moves have no melee hitbox (the fireball/trap is the hit).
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
        // the box spans from the fighter's centre out to the move's range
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

  window.EMBER.render = { init, makeFx, spawnSpark, updateFx, updateProjectiles, updateTraps, updateTrainingBoxes, pose, toScreen, W, H };
})();
