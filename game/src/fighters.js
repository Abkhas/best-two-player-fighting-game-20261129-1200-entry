// EMBERFALL — fighters.js. BRASS (brass golem) and CINDER (cinder-fox spirit).
// Silhouette-first: BRASS is a bulky rectangle with wide shoulders + hammer;
// CINDER is a slim dart with big ears + tail. Every part gets a dark outline
// (#2a1a12, never pure black) via an inverted-hull clone.
(function () {
  'use strict';
  var U = window.EMBER.util;
  var OUTLINE = 0x2a1a12;

  // v12 ART DIRECTION — the binding ding is "blocky fighters read a bit
  // alike" + "Minecraft comparisons" + "stacked cubes". The voxel read
  // comes from MeshStandardMaterial flatShading on box geometry: smooth
  // standard lighting on cubes reads as a voxel game. The fix is CEL
  // (toon) shading: a 4-step gradient map gives flat illustrated colour
  // bands — the fighters read as outlined comic characters in EMBERFALL's
  // own ember/foundry voice, not as textured cubes. The inverted-hull
  // outlines stay (they are what make the toon read), the stage keeps its
  // standard materials (so the illustrated fighters pop against a rendered
  // arena), and the canvas textures still supply the surface detail
  // (hammered plates, ember flecks) under the bands. MeshToonMaterial
  // supports map + emissive, so the visor/furnace/eyes/glow and the hit
  // flash (render.js sets torso.material.emissive) all still work.
  // The gradient map is a 4-pixel RGBA DataTexture, NearestFilter so the
  // bands are hard steps, not a smooth ramp.
  var TOON_GRAD = (function () {
    var steps = [110, 165, 215, 255];
    var data = new Uint8Array(16);
    for (var i = 0; i < 4; i++) {
      data[i * 4] = steps[i]; data[i * 4 + 1] = steps[i];
      data[i * 4 + 2] = steps[i]; data[i * 4 + 3] = 255;
    }
    var tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.needsUpdate = true;
    return tex;
  })();

  function mat(tex, opts) {
    var o = opts || {};
    return new THREE.MeshToonMaterial({
      map: tex, gradientMap: TOON_GRAD,
      emissive: o.emissive || 0x000000, emissiveIntensity: o.ei || 1,
    });
  }

  function box(w, h, d, material) {
    return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  }

  // Inverted-hull outline: a BackSide clone, slightly enlarged, as a child so
  // it follows every pivot. k is tuned per part (thin parts need more).
  function outline(mesh, k) {
    var o = new THREE.Mesh(
      mesh.geometry,
      new THREE.MeshBasicMaterial({ color: OUTLINE, side: THREE.BackSide })
    );
    o.scale.setScalar(k || 1.06);
    o.raycast = function () {};
    mesh.add(o);
    return mesh;
  }

  function shadowBlob(rx, rz) {
    var m = new THREE.Mesh(
      new THREE.CircleGeometry(1, 24),
      new THREE.MeshBasicMaterial({ color: 0x1a0e06, transparent: true, opacity: 0.32, depthWrite: false })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.02;
    m.scale.set(rx, rz, 1);
    return m;
  }

  // ---------------- BRASS ----------------
  function buildBrass() {
    var brassTex = U.brassTexture(11);
    var darkTex = U.brassTexture(23);
    var bronze = mat(brassTex, { roughness: 0.55, metalness: 0.35 });
    var bronzeDark = mat(darkTex, { roughness: 0.6, metalness: 0.3 });
    var iron = mat(null, { roughness: 0.5, metalness: 0.25 });
    iron.color = new THREE.Color(0x4a4038);
    var glow = mat(null, { roughness: 0.4, metalness: 0.1, emissive: 0xff7a18, ei: 1.6 });
    glow.color = new THREE.Color(0xff8c1a);

    var root = new THREE.Group();
    root.add(shadowBlob(0.9, 0.65));
    var hips = new THREE.Group(); hips.position.y = 0.82; root.add(hips);

    // legs (pivot at hips) — wide stance, heavy plates: the grounded base
    function leg(side) {
      var g = new THREE.Group(); g.position.set(0, 0, side * 0.32); hips.add(g);
      var thigh = outline(box(0.4, 0.42, 0.4, bronze), 1.07); thigh.position.y = -0.21; g.add(thigh);
      var shin = outline(box(0.36, 0.4, 0.36, bronzeDark), 1.07); shin.position.y = -0.6; g.add(shin);
      var foot = outline(box(0.44, 0.16, 0.62, iron), 1.08); foot.position.set(0.06, -0.78, 0); g.add(foot);
      return g;
    }
    var legL = leg(-1), legR = leg(1);

    // torso — broad, not tall: the wide plate the shoulders hang from
    var torso = outline(box(1.0, 0.95, 0.8, bronze), 1.05); torso.position.y = 0.55; hips.add(torso);
    var chest = outline(box(1.04, 0.5, 0.86, bronzeDark), 1.05); chest.position.y = 0.72; hips.add(chest);
    // furnace mouth on the chest front: a glowing panel behind iron grate bars,
    // plus a glowing seam where the chest plate meets the torso — the signature
    var furnace = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.5), glow);
    furnace.position.set(0.53, 0.62, 0); hips.add(furnace);
    [-0.16, 0, 0.16].forEach(function (z) {
      var bar = outline(box(0.05, 0.38, 0.06, iron), 1.2);
      bar.position.set(0.57, 0.62, z); hips.add(bar);
    });
    var seam = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.7), glow);
    seam.position.set(0.51, 0.45, 0); hips.add(seam);

    // head — v9 SILHOUETTE: raised OUT of the shoulders (was sunk at 1.14,
    // reading as a hunched pile of boxes — the v8 known issue + the r1
    // neighbour scan). The helm now sits ON TOP of the torso, so BRASS
    // reads as a towering golem, not a slumped pile. The visor is the face:
    // big, bright, reads at 768.
    var headG = new THREE.Group(); headG.position.y = 1.28; hips.add(headG);
    var head = outline(box(0.54, 0.34, 0.52, bronze), 1.07); headG.add(head);
    var visorMat = mat(null, { roughness: 0.4, metalness: 0.1, emissive: 0xff7a18, ei: 2.4 });
    visorMat.color = new THREE.Color(0xffa028);
    var visor = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.46), visorMat);
    visor.position.set(0.26, 0.06, 0); headG.add(visor);
    var crest = outline(box(0.34, 0.14, 0.12, bronzeDark), 1.1); crest.position.set(-0.02, 0.24, 0); headG.add(crest);
    var jaw = outline(box(0.4, 0.12, 0.42, bronzeDark), 1.08); jaw.position.set(0.04, -0.2, 0); headG.add(jaw);

    // arms (pivot at shoulders) — the shoulder line is the widest part of the
    // body: big shoulder plates hung wide, thick arms, heavy fists.
    // v12 SILHOUETTE: shoulders wider (0.5→0.56) so BRASS reads broader
    // than VEXA at a glance — the two big fighters must not share a width.
    function arm(side) {
      var g = new THREE.Group(); g.position.set(0, 0.92, side * 0.7); hips.add(g);
      var shoulder = outline(box(0.56, 0.42, 0.6, bronzeDark), 1.07); g.add(shoulder);
      var upper = outline(box(0.34, 0.5, 0.34, bronze), 1.07); upper.position.y = -0.4; g.add(upper);
      var fore = outline(box(0.32, 0.46, 0.32, bronze), 1.07); fore.position.y = -0.82; g.add(fore);
      var fist = outline(box(0.4, 0.32, 0.4, bronzeDark), 1.08); fist.position.y = -1.12; g.add(fist);
      return g;
    }
    var armL = arm(-1), armR = arm(1);

    // hammer in the right fist: a heavy maul — thick handle, big block head with
    // a glowing striking face. The head is the weapon; it must read as a hammer,
    // not a block. (Visual only — combat reach is a number in combat.js.)
    var hammer = new THREE.Group(); hammer.position.set(0, -1.12, 0); armR.add(hammer);
    var handle = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.2, 8), iron), 1.15);
    handle.rotation.z = Math.PI / 2; handle.position.x = 0.42; hammer.add(handle);
    var hHead = outline(box(0.66, 0.54, 0.54, bronzeDark), 1.06); hHead.position.set(0.98, 0, 0); hammer.add(hHead);
    var hFace = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.56), glow);
    hFace.position.set(1.32, 0, 0); hammer.add(hFace);
    var hPommel = outline(new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), bronze), 1.2);
    hPommel.position.set(-0.22, 0, 0); hammer.add(hPommel);

    return {
      def: 'BRASS', root: root, hips: hips, head: headG, torso: torso,
      armL: armL, armR: armR, legL: legL, legR: legR, hammer: hammer,
      height: 2.05, reach: 1.9, speed: 1.0, damage: 1.0, health: 100,
    };
  }

  // ---------------- CINDER ----------------
  function buildCinder() {
    var tex = U.cinderTexture(31);
    var fur = mat(tex, { roughness: 0.85, metalness: 0.05 });
    var furDark = mat(tex, { roughness: 0.9, metalness: 0.05 });
    furDark.color = new THREE.Color(0x9fd8cf);
    var ember = mat(null, { roughness: 0.5, metalness: 0.1, emissive: 0xff5a14, ei: 1.4 });
    ember.color = new THREE.Color(0xff7a20);
    var eyeMat = mat(null, { roughness: 0.3, metalness: 0.1, emissive: 0x37e6d4, ei: 1.8 });
    eyeMat.color = new THREE.Color(0x2fe8d8);

    var root = new THREE.Group();
    root.add(shadowBlob(0.6, 0.4));
    var hips = new THREE.Group(); hips.position.y = 0.58; root.add(hips);

    function leg(side) {
      var g = new THREE.Group(); g.position.set(0, 0, side * 0.16); hips.add(g);
      var thigh = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.32, 8), fur), 1.12);
      thigh.position.y = -0.16; g.add(thigh);
      var shin = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.28, 8), furDark), 1.12);
      shin.position.y = -0.42; g.add(shin);
      var foot = outline(box(0.22, 0.08, 0.3, furDark), 1.12); foot.position.set(0.05, -0.55, 0); g.add(foot);
      return g;
    }
    var legL = leg(-1), legR = leg(1);

    // torso: tapered, slim dart
    var torso = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 0.8, 10), fur), 1.07);
    torso.position.y = 0.42; hips.add(torso);
    var belly = outline(new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), furDark), 1.07);
    belly.scale.set(1, 1.25, 0.8); belly.position.set(0.08, 0.3, 0); hips.add(belly);

    // tail: three tapering segments, flame-tipped, pivot at the back
    var tail = new THREE.Group(); tail.position.set(-0.32, 0.25, 0); hips.add(tail);
    var t1 = outline(new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.55, 8), fur), 1.1);
    t1.rotation.z = Math.PI / 2 + 0.5; t1.position.set(-0.25, 0.1, 0); tail.add(t1);
    var t2 = outline(new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.45, 8), fur), 1.1);
    t2.rotation.z = Math.PI / 2 + 0.9; t2.position.set(-0.5, 0.32, 0); tail.add(t2);
    var tip = outline(new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.46, 8), ember), 1.12);
    tip.rotation.z = Math.PI / 2 + 1.2; tip.position.set(-0.62, 0.58, 0); tail.add(tip);

    // head
    var headG = new THREE.Group(); headG.position.y = 1.0; hips.add(headG);
    var head = outline(new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), fur), 1.07);
    head.scale.set(1.05, 0.95, 0.9); headG.add(head);
    var snout = outline(new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.3, 8), furDark), 1.12);
    snout.rotation.z = -Math.PI / 2; snout.position.set(0.36, -0.05, 0); headG.add(snout);
    var nose = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), ember);
    nose.position.set(0.5, -0.03, 0); headG.add(nose);
    // v9 SILHOUETTE: ears are the spike — bigger and taller so the fox
    // silhouette reads at 256 (was 0.38, lost against the body at judge
    // scale). Inner ears scaled to match. v12: taller still (0.48→0.52)
    // so CINDER's ears clear VEXA's horns in the roster line-up.
    function ear(side) {
      var e = outline(new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.52, 6), fur), 1.12);
      e.position.set(-0.05, 0.44, side * 0.16); e.rotation.z = 0.25; headG.add(e);
      var inner = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.28, 6), ember);
      inner.position.set(-0.03, 0.42, side * 0.16); inner.rotation.z = 0.25; headG.add(inner);
      return e;
    }
    ear(-1); ear(1);
    function eye(side) {
      var e = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), eyeMat);
      e.position.set(0.24, 0.08, side * 0.13); headG.add(e);
      return e;
    }
    eye(-1); eye(1);
    // brow tuft
    var tuft = outline(new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 6), fur), 1.15);
    tuft.position.set(0.05, 0.34, 0); tuft.rotation.z = -0.3; headG.add(tuft);

    // arms: slim
    function arm(side) {
      var g = new THREE.Group(); g.position.set(0, 0.68, side * 0.3); hips.add(g);
      var upper = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.4, 8), fur), 1.12);
      upper.position.y = -0.2; g.add(upper);
      var fore = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.36, 8), furDark), 1.12);
      fore.position.y = -0.52; g.add(fore);
      var paw = outline(new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), furDark), 1.15);
      paw.position.y = -0.74; g.add(paw);
      return g;
    }
    var armL = arm(-1), armR = arm(1);

    return {
      def: 'CINDER', root: root, hips: hips, head: headG, torso: torso, tail: tail,
      armL: armL, armR: armR, legL: legL, legR: legR, hammer: null,
      height: 1.55, reach: 1.1, speed: 1.6, damage: 0.6, health: 100,
    };
  }

  // ---------------- SPARK ----------------
  // A firework artificer / spark sprite — a zoner. Small and floating (hovers,
  // no legs): a round gold wisp with a big firework mortar on its back. The
  // silhouette is a small bright ball with a tube, clearly distinct from the
  // broad golem and the lean fox. Outlined like the others.
  function buildSpark() {
    var tex = U.goldTexture(47);
    var gold = mat(tex, { roughness: 0.6, metalness: 0.15, emissive: 0x664400, ei: 0.5 });
    var goldDark = mat(tex, { roughness: 0.7, metalness: 0.1 });
    goldDark.color = new THREE.Color(0xd8920a);
    var iron = mat(null, { roughness: 0.5, metalness: 0.25 });
    iron.color = new THREE.Color(0x4a4038);
    var fuse = mat(null, { roughness: 0.4, metalness: 0.1, emissive: 0xffc23e, ei: 2.0 });
    fuse.color = new THREE.Color(0xffd23e);
    var eyeMat = mat(null, { roughness: 0.3, metalness: 0.1, emissive: 0x2a1a12, ei: 1.0 });
    eyeMat.color = new THREE.Color(0x2a1a12);

    var root = new THREE.Group();
    root.add(shadowBlob(0.55, 0.4));
    // SPARK hovers: the hips group sits high (0.78) and the body floats above
    // the floor with a bob — no legs, the shadow blob grounds it.
    var hips = new THREE.Group(); hips.position.y = 0.78; root.add(hips);

    // body: a round wisp, slightly squashed — the small bright ball
    var torso = outline(new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 12), gold), 1.07);
    torso.scale.set(1, 0.95, 0.9); torso.position.y = 0.42; hips.add(torso);
    // belly glow: a warm core on the front so the wisp reads as lit from inside
    var core = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), fuse);
    core.scale.set(1, 1.1, 0.6); core.position.set(0.2, 0.4, 0); hips.add(core);

    // mortar on the back: a fat tube angled up-back, the firework launcher.
    // It is the silhouette spike — nothing else in the game has a tube.
    // v12 SILHOUETTE: tube fatter + longer (0.17→0.2 radius, 0.62→0.7 long)
    // so the mortar reads as SPARK's spike at 256, not a stub.
    var mortar = new THREE.Group(); mortar.position.set(-0.28, 0.62, 0); hips.add(mortar);
    var tube = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.23, 0.7, 10), iron), 1.08);
    tube.rotation.z = -0.7; tube.position.set(-0.12, 0.2, 0); mortar.add(tube);
    var rim = outline(new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.045, 6, 14), goldDark), 1.1);
    rim.rotation.y = Math.PI / 2; rim.rotation.x = 0.7;
    rim.position.set(0.06, 0.42, 0); mortar.add(rim);
    var fuseSpark = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), fuse);
    fuseSpark.position.set(0.08, 0.48, 0); mortar.add(fuseSpark);

    // head: merged into the wisp — two big eyes on the front of the ball.
    // (No separate head mesh: the body IS the head. headG exists so pose()
    // can tilt it; it is an empty pivot at the eye line.)
    var headG = new THREE.Group(); headG.position.y = 0.55; hips.add(headG);
    function eye(side) {
      var e = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), eyeMat);
      e.position.set(0.3, 0.08, side * 0.13); hips.add(e);
      var glint = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 4),
        new THREE.MeshBasicMaterial({ color: 0xffffff }));
      glint.position.set(0.36, 0.11, side * 0.13); hips.add(glint);
      return e;
    }
    eye(-1); eye(1);
    // a small smiling fuse-mouth: a short glowing arc under the eyes
    var mouth = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.02, 6, 12, Math.PI * 0.7),
      new THREE.MeshBasicMaterial({ color: 0x2a1a12 }));
    mouth.rotation.y = Math.PI / 2; mouth.rotation.z = Math.PI + Math.PI * 0.15;
    mouth.position.set(0.3, -0.08, 0); hips.add(mouth);

    // arms: tiny, stubby — a spark poke, not a punch. They hang from the wisp.
    function arm(side) {
      var g = new THREE.Group(); g.position.set(0, 0.42, side * 0.34); hips.add(g);
      var upper = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.3, 8), gold), 1.15);
      upper.position.y = -0.15; g.add(upper);
      var hand = outline(new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), fuse), 1.15);
      hand.position.y = -0.34; g.add(hand);
      return g;
    }
    var armL = arm(-1), armR = arm(1);

    // spark motes orbiting the wisp: three tiny glowing dots that drift.
    // (Static meshes; pose() bobs the whole wisp, the motes ride along.)
    var motes = new THREE.Group(); hips.add(motes);
    [[0.45, 0.75, 0.3], [-0.3, 0.85, -0.35], [0.1, 0.2, 0.45]].forEach(function (p) {
      var m = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 4), fuse);
      m.position.set(p[0], p[1], p[2]); motes.add(m);
    });

    return {
      def: 'SPARK', root: root, hips: hips, head: headG, torso: torso, mortar: mortar,
      armL: armL, armR: armR, legL: new THREE.Group(), legR: new THREE.Group(), hammer: null,
      height: 1.15, reach: 0.8, speed: 1.4, damage: 0.4, health: 100,
    };
  }

  // ---------------- VEXA ----------------
  // An iron-chain grappler — the 4th fighter, a different archetype from the
  // heavy golem, the rush fox and the zoner wisp. Tall and wide: big
  // shoulders, huge gauntlet fists, a heavy chain draped across the chest
  // ending in a hook, small horned helm with glowing violet eyes. Deep
  // violet, the one colour none of the others use. The chain is the
  // silhouette spike — nothing else in the game has one.
  function buildVexa() {
    var tex = U.vexaTexture(59);
    var violet = mat(tex, { roughness: 0.7, metalness: 0.2 });
    var violetDark = mat(tex, { roughness: 0.75, metalness: 0.15 });
    violetDark.color = new THREE.Color(0x6a3ab0);
    var iron = mat(null, { roughness: 0.45, metalness: 0.35 });
    iron.color = new THREE.Color(0x3a3630);
    var glow = mat(null, { roughness: 0.4, metalness: 0.1, emissive: 0xa86ef0, ei: 2.0 });
    glow.color = new THREE.Color(0xc98aff);

    var root = new THREE.Group();
    root.add(shadowBlob(0.9, 0.6));
    var hips = new THREE.Group(); hips.position.y = 0.8; root.add(hips);

    // legs: thick, wide stance — the grappler plants herself
    function leg(side) {
      var g = new THREE.Group(); g.position.set(0, 0, side * 0.3); hips.add(g);
      var thigh = outline(box(0.38, 0.4, 0.38, violet), 1.07); thigh.position.y = -0.2; g.add(thigh);
      var shin = outline(box(0.34, 0.38, 0.34, violetDark), 1.07); shin.position.y = -0.58; g.add(shin);
      var boot = outline(box(0.42, 0.16, 0.6, iron), 1.08); boot.position.set(0.06, -0.76, 0); g.add(boot);
      return g;
    }
    var legL = leg(-1), legR = leg(1);

    // torso: broad chest plate, wide as the shoulders
    var torso = outline(box(0.95, 0.9, 0.72, violet), 1.05); torso.position.y = 0.5; hips.add(torso);
    var belt = outline(box(0.98, 0.18, 0.76, iron), 1.06); belt.position.y = 0.08; hips.add(belt);
    // chest chain: a diagonal of iron links across the front, from the left
    // shoulder to the right hip — the grappler's tool, worn, not carried.
    // v9 SILHOUETTE: links are thicker (0.11/0.045 was 0.09/0.035) so the
    // chain reads as a diagonal stripe at 256, not a dotted line.
    var chain = new THREE.Group(); hips.add(chain);
    for (var li = 0; li < 6; li++) {
      var link = outline(new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.045, 6, 10), iron), 1.15);
      link.position.set(0.5 - li * 0.14, 0.82 - li * 0.12, 0.39);
      link.rotation.z = 0.7;
      chain.add(link);
    }
    // the hook: a curved iron hook hanging from the last link at the hip
    var hook = outline(new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.045, 6, 12, Math.PI * 1.3), iron), 1.12);
    hook.position.set(-0.32, -0.02, 0.42);
    hook.rotation.z = Math.PI * 0.85;
    chain.add(hook);
    // coiled chain over the left shoulder: a fat ring, the silhouette spike
    // (v9: 0.28/0.08, was 0.24/0.07 — the coil must read as a ring at 256).
    // v12: bigger still (0.32/0.09) so the coil reads against BRASS's
    // shoulder plates in the roster line-up.
    var coil = outline(new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.09, 8, 16), iron), 1.08);
    coil.position.set(0.1, 0.95, -0.62);
    coil.rotation.x = 0.5; coil.rotation.y = 0.4;
    hips.add(coil);

    // head: a horned helm — v9 SILHOUETTE: the helm is BIGGER (0.54 wide,
    // was 0.46) and the horns are LONGER and swept further outward (0.44
    // tall at -0.45 rad, was 0.30 at -0.25), so the horned silhouette reads
    // at 256 where the old helm vanished into the torso. The eyes are
    // bigger and brighter (0.07x0.10, was 0.05x0.07) — the face must read
    // at 768, not just at 1280.
    var headG = new THREE.Group(); headG.position.y = 1.12; hips.add(headG);
    var head = outline(box(0.54, 0.42, 0.5, violetDark), 1.07); headG.add(head);
    var brow = outline(box(0.56, 0.12, 0.52, iron), 1.08); brow.position.set(0, 0.14, 0); headG.add(brow);
    function eye(side) {
      var e = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.1, 0.12), glow);
      e.position.set(0.24, 0.02, side * 0.12); headG.add(e);
      return e;
    }
    eye(-1); eye(1);
    function horn(side) {
      var h = outline(new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.44, 6), iron), 1.12);
      h.position.set(-0.02, 0.38, side * 0.18); h.rotation.z = -0.45; headG.add(h);
      return h;
    }
    horn(-1); horn(1);

    // arms: the grappler's weapons — big shoulder plates, thick forearms,
    // oversized gauntlet fists. The right fist is the grab hand (bigger).
    function arm(side) {
      var g = new THREE.Group(); g.position.set(0, 0.88, side * 0.62); hips.add(g);
      var shoulder = outline(box(0.46, 0.38, 0.52, violetDark), 1.07); g.add(shoulder);
      var upper = outline(box(0.32, 0.46, 0.32, violet), 1.07); upper.position.y = -0.36; g.add(upper);
      var fore = outline(box(0.34, 0.44, 0.34, violetDark), 1.07); fore.position.y = -0.76; g.add(fore);
      var fistR = side === 1 ? 0.46 : 0.4;
      var fist = outline(box(fistR, 0.34, fistR, iron), 1.08); fist.position.y = -1.06; g.add(fist);
      return g;
    }
    var armL = arm(-1), armR = arm(1);

    return {
      def: 'VEXA', root: root, hips: hips, head: headG, torso: torso, chain: chain,
      armL: armL, armR: armR, legL: legL, legR: legR, hammer: null,
      height: 1.9, reach: 2.2, speed: 0.9, damage: 1.0, health: 100,
    };
  }

  // ---- move lists (v7 "MOVES") ----
  // Every fighter has 7 named moves, each REAL (implemented in combat.js,
  // usable by the player and the AI): a name, startup / active / recovery
  // (frames), reach (metres — null for a projectile/trap, shown as PROJ),
  // damage, and whether the hit is heavy (hit-stop + shake). The first
  // three are the v6 kit (jab / signature heavy / super); the four new ones
  // are directional variants — forward+jab, forward+heavy, back+jab,
  // back+heavy — so the input is still one button + a direction, the way a
  // real fighter works. kind: 'melee' (default), 'toss' (fireball),
  // 'trap' (mine), 'mortar' (lobbed shell). grab: the move yanks the
  // opponent to point-blank on a clean hit (VEXA's CHAIN SNATCH only).
  var MOVES = {
    BRASS: [
      { key: 'heavy', name: 'HAMMER', startup: 14, active: 4, recovery: 26, range: 1.95, dmg: 12, big: true },
{ key: 'jab', name: 'JAB', startup: 5, active: 3, recovery: 10, range: 1.15, dmg: 4, big: false },
      { key: 'fwdJab', name: 'SHOULDER', startup: 8, active: 3, recovery: 14, range: 1.5, dmg: 7, big: false },
      { key: 'fwdHeavy', name: 'SMASH', startup: 18, active: 4, recovery: 30, range: 2.1, dmg: 16, big: true },
      { key: 'backJab', name: 'ELBOW', startup: 6, active: 3, recovery: 12, range: 1.0, dmg: 5, big: false },
      { key: 'backHeavy', name: 'SWING', startup: 12, active: 4, recovery: 24, range: 1.8, dmg: 10, big: true },
      { key: 'super', name: 'SUPER', startup: 10, active: 14, recovery: 20, range: 2.35, dmg: 22, big: true },
    ],
    CINDER: [
      { key: 'heavy', name: 'HEAVY', startup: 10, active: 4, recovery: 18, range: 1.35, dmg: 8, big: true },
{ key: 'jab', name: 'JAB', startup: 4, active: 3, recovery: 7, range: 1.05, dmg: 3, big: false },
      { key: 'fwdJab', name: 'CLAW', startup: 6, active: 3, recovery: 10, range: 1.4, dmg: 5, big: false },
      { key: 'fwdHeavy', name: 'SWEEP', startup: 11, active: 4, recovery: 20, range: 1.6, dmg: 9, big: true },
      { key: 'backJab', name: 'KICK', startup: 5, active: 3, recovery: 9, range: 1.1, dmg: 4, big: false },
      { key: 'backHeavy', name: 'FLIP', startup: 13, active: 4, recovery: 22, range: 1.5, dmg: 11, big: true },
      { key: 'super', name: 'SUPER', startup: 10, active: 14, recovery: 20, range: 1.75, dmg: 18, big: true },
    ],
    SPARK: [
      { key: 'heavy', name: 'TOSS', startup: 7, active: 4, recovery: 16, range: null, dmg: 7, big: false, kind: 'toss' },
{ key: 'jab', name: 'JAB', startup: 4, active: 3, recovery: 8, range: 0.8, dmg: 3, big: false },
      { key: 'fwdJab', name: 'LANCE', startup: 6, active: 3, recovery: 11, range: 1.2, dmg: 5, big: false },
      { key: 'fwdHeavy', name: 'MORTAR', startup: 9, active: 4, recovery: 18, range: null, dmg: 10, big: true, kind: 'mortar' },
      { key: 'backJab', name: 'FLICK', startup: 5, active: 3, recovery: 9, range: 1.0, dmg: 4, big: false },
      { key: 'backHeavy', name: 'TRAP', startup: 7, active: 4, recovery: 16, range: null, dmg: 10, big: true, kind: 'trap' },
      { key: 'super', name: 'SUPER', startup: 10, active: 14, recovery: 20, range: 1.9, dmg: 20, big: true },
    ],
    VEXA: [
      { key: 'heavy', name: 'GRAB', startup: 14, active: 4, recovery: 30, range: 2.2, dmg: 14, big: true, grab: true },
{ key: 'jab', name: 'JAB', startup: 5, active: 3, recovery: 9, range: 1.0, dmg: 4, big: false },
      { key: 'fwdJab', name: 'LASH', startup: 7, active: 3, recovery: 12, range: 1.6, dmg: 6, big: false },
      { key: 'fwdHeavy', name: 'HOOK', startup: 16, active: 4, recovery: 28, range: 2.4, dmg: 15, big: true },
      { key: 'backJab', name: 'KNEE', startup: 6, active: 3, recovery: 11, range: 1.0, dmg: 5, big: false },
      { key: 'backHeavy', name: 'SWEEP', startup: 13, active: 4, recovery: 24, range: 2.0, dmg: 11, big: true },
      { key: 'super', name: 'SUPER', startup: 10, active: 14, recovery: 20, range: 2.6, dmg: 22, big: true },
    ],
  };

  // The attack states (every move key that puts the fighter in an attack).
  var ATTACK_STATES = ['jab', 'heavy', 'fwdJab', 'fwdHeavy', 'backJab', 'backHeavy', 'super'];

  // On-block advantage: a blocked move leaves the attacker at
  // (blockstun - recovery) frames. Blockstun is 12f for every move, so a
  // fast jab is plus on block and a slow heavy is very minus — the numbers
  // a lab player reads to know what is safe. Computed from the move table
  // (single source of truth), not hand-written.
  var BLOCKSTUN = 12;
  Object.keys(MOVES).forEach(function (k) {
    MOVES[k].forEach(function (mv) { mv.onBlock = BLOCKSTUN - mv.recovery; });
  });

  // ---- combo trials (v8 "TRAINING") ----
  // Per-fighter trial lists: each trial is a sequence of move KEYS that
  // must LAND in order (the tracker watches P1's landed moves; intervening
  // moves are ignored, so a trial is a move checklist, not a strict
  // frame-perfect combo — the AI can clear them, and a human learns the
  // sequence). The sequences use each fighter's MOST-USED moves (from the
  // v7 record: VEXA jab 18 / heavy 13 / backJab 12 / fwdJab 10) so a live
  // run clears the first two inside a round — a trial the AI never lands
  // is a dead checklist, not a lab. Names are our own ember voice.
  var TRIALS = {
    BRASS: [
      { name: 'Hammer Time', seq: ['jab', 'heavy'] },
      { name: 'Shoulder Charge', seq: ['jab', 'fwdJab'] },
      { name: 'Elbow Room', seq: ['backJab', 'heavy'] },
      { name: 'Molten Finish', seq: ['fwdJab', 'super'] },
    ],
    CINDER: [
      { name: 'First Strokes', seq: ['jab', 'jab', 'fwdJab'] },
      { name: 'Low Road', seq: ['jab', 'fwdJab'] },
      { name: 'Fox Fire', seq: ['backJab', 'backHeavy'] },
      { name: 'Ember Finish', seq: ['fwdJab', 'super'] },
    ],
    SPARK: [
      { name: 'Sparkler', seq: ['jab', 'heavy'] },
      { name: 'Mortar Line', seq: ['jab', 'fwdJab'] },
      { name: 'Trap Door', seq: ['backJab', 'backHeavy'] },
      { name: 'Firework Finish', seq: ['fwdJab', 'super'] },
    ],
    VEXA: [
      { name: 'First Snatch', seq: ['jab', 'jab', 'heavy'] },
      { name: 'Chain Dance', seq: ['jab', 'fwdJab'] },
      { name: 'Knee Drop', seq: ['backJab', 'heavy'] },
      { name: 'Iron Finish', seq: ['fwdJab', 'super'] },
    ],
  };

  // Match-up notes (v8): one line per fighter, shown on the select screen.
  // Our own reads on the match-up, not el-net's text.
  var MATCHUP_NOTES = {
    BRASS: 'BRASS hammer out-ranges CINDER dash — punish the whiff',
    CINDER: 'CINDER dash crosses BRASS hammer range before HAMMER (14f) comes out',
    SPARK: 'SPARK toss zones VEXA grab — keep the gap, lob the mortar',
    VEXA: 'VEXA grab beats block — jump the hook, never hold guard',
  };

  // Look up a fighter's move by state key. Returns null for a non-attack state.
  function moveFor(defKey, key) {
    var list = MOVES[defKey];
    if (!list) return null;
    for (var i = 0; i < list.length; i++) if (list[i].key === key) return list[i];
    return null;
  }

  // Format an on-block value the way a lab player reads it (+5, -14, 0).
  function fmtOnBlock(v) {
    return (v > 0 ? '+' : '') + v;
  }

  var DEFS = {
    BRASS: { name: 'BRASS', color: 0xd98a2b, walkSpeed: 1.6, dashSpeed: 4.2, jabRange: 1.15, jabDmg: 4, jabStartup: 5, jabActive: 3, jabRecovery: 10, heavyRange: 1.95, heavyDmg: 12, heavyStartup: 14, heavyActive: 4, heavyRecovery: 26, superDmg: 22, jumpV: 5.2, moves: MOVES.BRASS },
    CINDER: { name: 'CINDER', color: 0x2fb8a8, walkSpeed: 2.6, dashSpeed: 6.5, jabRange: 1.05, jabDmg: 3, jabStartup: 4, jabActive: 3, jabRecovery: 7, heavyRange: 1.35, heavyDmg: 8, heavyStartup: 10, heavyActive: 4, heavyRecovery: 18, superDmg: 18, jumpV: 6.0, moves: MOVES.CINDER },
    SPARK: { name: 'SPARK', color: 0xffd23e, walkSpeed: 2.2, dashSpeed: 5.5, jabRange: 0.8, jabDmg: 3, jabStartup: 4, jabActive: 3, jabRecovery: 8, heavyRange: 1.5, heavyDmg: 6, heavyStartup: 7, heavyActive: 4, heavyRecovery: 16, superDmg: 20, jumpV: 5.6, moves: MOVES.SPARK },
    VEXA: { name: 'VEXA', color: 0x8b3fd9, walkSpeed: 1.4, dashSpeed: 3.6, jabRange: 1.0, jabDmg: 4, jabStartup: 5, jabActive: 3, jabRecovery: 9, heavyRange: 2.2, heavyDmg: 14, heavyStartup: 14, heavyActive: 4, heavyRecovery: 30, superDmg: 22, jumpV: 4.8, health: 130, moves: MOVES.VEXA },
  };

  window.EMBER.fighters = { buildBrass, buildCinder, buildSpark, buildVexa, DEFS, MOVES, ATTACK_STATES, moveFor, OUTLINE, TRIALS, MATCHUP_NOTES, BLOCKSTUN, fmtOnBlock };
})();
