// EMBERFALL — render.js. Three.js scene, camera, fighter posing, sparks,
// shockwave, reach arc, dash trail, screen shake, 3D->screen projection.
(function () {
  'use strict';
  var U = window.EMBER.util;
  var clamp = U.clamp;

  var W = 1280, H = 800;

  function init(canvas) {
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
    var stage = window.EMBER.stage.buildStage(scene);
    return { renderer: renderer, scene: scene, camera: camera, stage: stage };
  }

  // ---- fx pools ----
  function makeFx(scene) {
    var sparkTex = U.sparkTexture();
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
    // shockwave ring
    var shock = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.14, 8, 40),
      new THREE.MeshBasicMaterial({ color: 0xffa028, transparent: true, opacity: 0 })
    );
    shock.rotation.x = -Math.PI / 2;
    shock.position.y = 0.06;
    shock.visible = false;
    scene.add(shock);
    // reach arc (footsies): faint amber arc + floor range ring
    var arc = new THREE.Group();
    var arcLine = new THREE.Mesh(
      new THREE.TorusGeometry(1.9, 0.06, 6, 40, Math.PI * 0.62),
      new THREE.MeshBasicMaterial({ color: 0xffd23e, transparent: true, opacity: 0.75 })
    );
    arcLine.rotation.z = -Math.PI * 0.31;
    arc.add(arcLine);
    var floorRing = new THREE.Mesh(
      new THREE.RingGeometry(1.85, 2.0, 40, 1, -Math.PI * 0.31, Math.PI * 0.62),
      new THREE.MeshBasicMaterial({ color: 0xffd23e, transparent: true, opacity: 0.5, side: THREE.DoubleSide })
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
    return { sparks: sparks, shock: shock, shockLife: 0, arc: arc, parryRing: parryRing, blockRing: blockRing, ghosts: ghosts };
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

    // reset
    view.armL.rotation.set(0, 0, 0);
    view.armR.rotation.set(0, 0, 0);
    view.legL.rotation.set(0, 0, 0);
    view.legR.rotation.set(0, 0, 0);
    view.head.rotation.set(0, 0, 0);
    view.hips.rotation.set(0, 0, 0);
    g.rotation.z = 0;
    view.hips.position.y = (view.def === 'BRASS' ? 0.82 : 0.58) + bob;

    if (f.state === 'ko') {
      g.rotation.z = f.facing === 1 ? -1.35 : 1.35;
      view.hips.position.y = 0.35;
      return;
    }
    if (f.state === 'walk') {
      view.legL.rotation.z = swing * 0.45;
      view.legR.rotation.z = -swing * 0.45;
      view.armL.rotation.z = -swing * 0.25;
      view.armR.rotation.z = swing * 0.25;
      view.hips.rotation.z = swing * 0.03;
    } else if (f.state === 'dash') {
      view.hips.rotation.z = 0.22;
      view.legL.rotation.z = 0.7; view.legR.rotation.z = -0.5;
      view.armL.rotation.z = -0.9; view.armR.rotation.z = 0.9;
    } else if (f.state === 'jump') {
      view.legL.rotation.z = 0.5; view.legR.rotation.z = -0.4;
      view.armL.rotation.z = -0.5; view.armR.rotation.z = 0.5;
    } else if (f.state === 'jab') {
      var jt = f.stateT;
      var ext = jt <= f.def.jabStartup ? jt / f.def.jabStartup * 0.4 : jt <= f.def.jabStartup + f.def.jabActive ? 1 : 1 - (jt - f.def.jabStartup - f.def.jabActive) / f.def.jabRecovery;
      // arm rotates +z = forward (fist (0,-1.12) maps to (+1.12,0) at +PI/2)
      view.armR.rotation.z = 1.35 * clamp(ext, 0, 1);
      view.hips.rotation.z = -0.12 * clamp(ext, 0, 1);
    } else if (f.state === 'heavy') {
      var ht = f.stateT;
      var st = f.def.heavyStartup, ac = f.def.heavyActive, rc = f.def.heavyRecovery;
      var ang;
      if (ht <= st) ang = 2.4 * (ht / st);                    // wind up: hammer raised overhead
      else if (ht <= st + ac) ang = 2.4 - 1.9 * ((ht - st) / ac); // swing down-forward
      else ang = 0.5 - 0.5 * ((ht - st - ac) / rc);            // recover
      view.armR.rotation.z = ang;
      view.hips.rotation.z = ht <= st ? 0.15 : -0.2;
      view.head.rotation.z = ht <= st ? 0.1 : -0.08;
      if (view.hammer) view.hammer.rotation.z = ht <= st ? 0.3 : -0.15;
    } else if (f.state === 'super') {
      if (view.def === 'BRASS') {
        view.armR.rotation.z = 2.4; // hammer overhead
        view.hips.rotation.z = -0.15;
        if (view.hammer) view.hammer.rotation.z = 0.2;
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
      if (view.def === 'BRASS') { view.armR.rotation.z = -0.4; if (view.hammer) view.hammer.rotation.z = 1.4; } // hammer rests on the shoulder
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
    }
    // hit flash: tint the torso material briefly
    if (f.flashT > 0 && view.torso) {
      var m = view.torso.material;
      if (m.emissive) m.emissive.setHex(0x881111);
      if (f.flashT === 1 && m.emissive) m.emissive.setHex(0x000000);
    }
  }

  function toScreen(camera, x, y, z) {
    var v = new THREE.Vector3(x, y, z).project(camera);
    return { x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H };
  }

  window.EMBER.render = { init, makeFx, spawnSpark, updateFx, pose, toScreen, W, H };
})();
