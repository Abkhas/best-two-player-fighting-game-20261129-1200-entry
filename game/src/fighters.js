// TIDEFALL — fighters.js. REEF (coral golem), UNDINE (wave-serpent),
// TIDE (tide-mage), STORM (storm-bird). Silhouette-first, non-box main
// body shapes: the v12 panel's binding ding was "near-uniform in
// silhouette (rounded rectangles with limbs)" — so every fighter's main
// body is built from spheres, cones and cylinders, never a box, and the
// four are radically different in SHAPE, not just colour. Every part gets
// a dark outline (#0e1a2a, cool navy, never pure black) via an inverted-
// hull clone. Cel shading (MeshToonMaterial + 4-step gradientMap) from
// v12 stays — it is what makes the flat illustrated read.
(function () {
  'use strict';
  var U = window.EMBER.util;
  var OUTLINE = 0x0e1a2a;

  // v12 ART DIRECTION (kept): a 4-step gradient map gives flat illustrated
  // colour bands — the fighters read as outlined comic characters. The
  // gradient map is a 4-pixel RGBA DataTexture, NearestFilter so the bands
  // are hard steps, not a smooth ramp.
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
      new THREE.MeshBasicMaterial({ color: 0x0a1a24, transparent: true, opacity: 0.32, depthWrite: false })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.02;
    m.scale.set(rx, rz, 1);
    return m;
  }

  // ---------------- REEF ----------------
  // A coral golem — the heavy. BROAD + BRANCHING: a wide sphere body,
  // coral branches (cones) sprouting up and out, a crown of branches on
  // the head, a thick coral club as the weapon. Coral pink/orange, the
  // warmest fighter in a cool game. The club lives in the `hammer` field
  // (pose() uses view.hammer for the heavy swing / idle rest).
  function buildReef() {
    var reefTex = U.reefTexture(11);
    var darkTex = U.reefTexture(23);
    var coral = mat(reefTex, { roughness: 0.7, metalness: 0.05 });
    var coralDark = mat(darkTex, { roughness: 0.75, metalness: 0.05 });
    coralDark.color = new THREE.Color(0xd8553f);
    var stone = mat(null, { roughness: 0.8, metalness: 0.05 });
    stone.color = new THREE.Color(0x8a7a6a);
    var glow = mat(null, { roughness: 0.4, metalness: 0.1, emissive: 0xff6b5a, ei: 1.6 });
    glow.color = new THREE.Color(0xff8a70);

    var root = new THREE.Group();
    root.add(shadowBlob(0.95, 0.65));
    var hips = new THREE.Group(); hips.position.y = 0.82; root.add(hips);

    // legs (pivot at hips) — thick coral columns, wide stance
    function leg(side) {
      var g = new THREE.Group(); g.position.set(0, 0, side * 0.32); hips.add(g);
      var thigh = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.42, 10), coral), 1.08);
      thigh.position.y = -0.21; g.add(thigh);
      var shin = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.4, 10), coralDark), 1.08);
      shin.position.y = -0.6; g.add(shin);
      var foot = outline(box(0.44, 0.16, 0.6, stone), 1.08); foot.position.set(0.06, -0.78, 0); g.add(foot);
      return g;
    }
    var legL = leg(-1), legR = leg(1);

    // torso — a broad sphere, wider than tall: the branching base
    var torso = outline(new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 12), coral), 1.05);
    torso.scale.set(1.15, 0.95, 0.85); torso.position.y = 0.55; hips.add(torso);
    var chest = outline(new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), coralDark), 1.05);
    chest.scale.set(1.1, 0.8, 0.8); chest.position.set(0.1, 0.72, 0); hips.add(chest);
    // coral branches sprouting from the shoulders — the silhouette spike:
    // nothing else in the game has branches. Cones, angled up and out.
    function branch(x, y, z, rx, rz, len, r) {
      var b = outline(new THREE.Mesh(new THREE.ConeGeometry(r, len, 8), coralDark), 1.1);
      b.position.set(x, y, z); b.rotation.z = rz; b.rotation.x = rx; hips.add(b);
      return b;
    }
    branch(-0.5, 1.05, 0.35, 0.2, 0.5, 0.55, 0.1);
    branch(-0.5, 1.05, -0.35, -0.2, 0.5, 0.5, 0.09);
    branch(0.35, 1.0, 0.45, 0.3, -0.4, 0.45, 0.08);
    branch(0.35, 1.0, -0.45, -0.3, -0.4, 0.42, 0.08);
    // glowing polyp tips on the branches — small bright dots
    [[-0.72, 1.28, 0.35], [-0.7, 1.26, -0.35], [0.5, 1.2, 0.45], [0.5, 1.18, -0.45]].forEach(function (p) {
      var polyp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), glow);
      polyp.position.set(p[0], p[1], p[2]); hips.add(polyp);
    });

    // head — a round coral boulder with a crown of branches
    var headG = new THREE.Group(); headG.position.y = 1.3; hips.add(headG);
    var head = outline(new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), coral), 1.07);
    head.scale.set(1.05, 0.95, 0.9); headG.add(head);
    // branch crown: three cones on top of the head
    [-0.16, 0, 0.16].forEach(function (z, i) {
      var c = outline(new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.42, 6), coralDark), 1.12);
      c.position.set(-0.02, 0.5, z); c.rotation.z = (i - 1) * 0.25; headG.add(c);
    });
    // eyes: two glowing coral dots on the front
    function eye(side) {
      var e = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), glow);
      e.position.set(0.3, 0.06, side * 0.13); headG.add(e);
      return e;
    }
    eye(-1); eye(1);
    // a wide mouth slit — a dark crescent under the eyes
    var mouth = outline(new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.03, 6, 12, Math.PI * 0.8), stone), 1.1);
    mouth.rotation.y = Math.PI / 2; mouth.rotation.z = Math.PI + Math.PI * 0.1;
    mouth.position.set(0.3, -0.12, 0); headG.add(mouth);

    // arms (pivot at shoulders) — thick coral columns, big fists
    function arm(side) {
      var g = new THREE.Group(); g.position.set(0, 0.92, side * 0.68); hips.add(g);
      var shoulder = outline(new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), coralDark), 1.07);
      shoulder.scale.set(1, 0.9, 1); g.add(shoulder);
      var upper = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.5, 10), coral), 1.08);
      upper.position.y = -0.4; g.add(upper);
      var fore = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.46, 10), coral), 1.08);
      fore.position.y = -0.82; g.add(fore);
      var fist = outline(new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), coralDark), 1.08);
      fist.position.y = -1.12; g.add(fist);
      return g;
    }
    var armL = arm(-1), armR = arm(1);

    // coral club in the right fist: a thick knotted branch — cylinder
    // handle, a big knobbly sphere head with branch nubs, a glowing tip.
    // The head is the weapon; it must read as a club, not a block.
    var hammer = new THREE.Group(); hammer.position.set(0, -1.12, 0); armR.add(hammer);
    var handle = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.2, 8), stone), 1.15);
    handle.rotation.z = Math.PI / 2; handle.position.x = 0.42; hammer.add(handle);
    var hHead = outline(new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), coralDark), 1.06);
    hHead.scale.set(1.2, 0.9, 0.9); hHead.position.set(1.0, 0, 0); hammer.add(hHead);
    var hNub = outline(new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.35, 6), coral), 1.1);
    hNub.rotation.z = -Math.PI / 2; hNub.position.set(1.3, 0.15, 0); hammer.add(hNub);
    var hTip = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), glow);
    hTip.position.set(1.32, 0, 0); hammer.add(hTip);

    return {
      def: 'REEF', root: root, hips: hips, head: headG, torso: torso,
      armL: armL, armR: armR, legL: legL, legR: legR, hammer: hammer,
      height: 2.05, reach: 1.9, speed: 1.0, damage: 1.0, health: 100,
    };
  }

  // ---------------- UNDINE ----------------
  // A wave-serpent — the rush fighter. LONG + LOW + HORIZONTAL: a
  // serpentine body of tapering spheres in an S-curve, a fin crest, a
  // wave-like head. The only horizontal fighter — nothing else in the
  // game lies low and long. Aqua/teal, the coolest colour in the game.
  function buildUndine() {
    var tex = U.undineTexture(31);
    var aqua = mat(tex, { roughness: 0.6, metalness: 0.05 });
    var aquaDark = mat(tex, { roughness: 0.65, metalness: 0.05 });
    aquaDark.color = new THREE.Color(0x1a8a80);
    var foam = mat(null, { roughness: 0.5, metalness: 0.05, emissive: 0x2fd8c4, ei: 0.8 });
    foam.color = new THREE.Color(0xbfFFF2);
    var eyeMat = mat(null, { roughness: 0.3, metalness: 0.1, emissive: 0x37e6d4, ei: 1.8 });
    eyeMat.color = new THREE.Color(0x2fe8d8);

    var root = new THREE.Group();
    root.add(shadowBlob(0.7, 0.4));
    var hips = new THREE.Group(); hips.position.y = 0.58; root.add(hips);

    function leg(side) {
      var g = new THREE.Group(); g.position.set(0, 0, side * 0.16); hips.add(g);
      var thigh = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.32, 8), aqua), 1.12);
      thigh.position.y = -0.16; g.add(thigh);
      var shin = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.28, 8), aquaDark), 1.12);
      shin.position.y = -0.42; g.add(shin);
      var foot = outline(box(0.22, 0.08, 0.3, aquaDark), 1.12); foot.position.set(0.05, -0.55, 0); g.add(foot);
      return g;
    }
    var legL = leg(-1), legR = leg(1);

    // torso: a tapered wave — a cone leaning forward, plus a belly sphere,
    // so the body reads as a curling wave, not a dart
    var torso = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, 0.8, 10), aqua), 1.07);
    torso.position.y = 0.42; torso.rotation.z = 0.15; hips.add(torso);
    var belly = outline(new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), aquaDark), 1.07);
    belly.scale.set(1, 1.25, 0.8); belly.position.set(0.08, 0.3, 0); hips.add(belly);
    // fin crest along the spine: three flattened cones, the wave's crest
    [-0.1, 0.18, 0.46].forEach(function (y, i) {
      var fin = outline(new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.3 - i * 0.05, 4), foam), 1.15);
      fin.scale.set(1, 1, 0.35); fin.position.set(-0.28 + i * 0.06, y, 0); fin.rotation.z = 0.5; hips.add(fin);
    });

    // tail: three tapering segments, foam-tipped, pivot at the back — the
    // serpent's tail, kept in the `tail` field (pose() uses view.tail in
    // the super branch).
    var tail = new THREE.Group(); tail.position.set(-0.32, 0.25, 0); hips.add(tail);
    var t1 = outline(new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.55, 8), aqua), 1.1);
    t1.rotation.z = Math.PI / 2 + 0.5; t1.position.set(-0.25, 0.1, 0); tail.add(t1);
    var t2 = outline(new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.45, 8), aqua), 1.1);
    t2.rotation.z = Math.PI / 2 + 0.9; t2.position.set(-0.5, 0.32, 0); tail.add(t2);
    var tip = outline(new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.46, 8), foam), 1.12);
    tip.rotation.z = Math.PI / 2 + 1.2; tip.position.set(-0.62, 0.58, 0); tail.add(tip);

    // head: a wave-like sphere with a crest fin on top
    var headG = new THREE.Group(); headG.position.y = 1.0; hips.add(headG);
    var head = outline(new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), aqua), 1.07);
    head.scale.set(1.05, 0.95, 0.9); headG.add(head);
    var snout = outline(new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 8), aquaDark), 1.12);
    snout.rotation.z = -Math.PI / 2; snout.position.set(0.36, -0.05, 0); headG.add(snout);
    var nose = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), foam);
    nose.position.set(0.5, -0.03, 0); headG.add(nose);
    // crest fin on the head — the wave's peak
    var crest = outline(new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.42, 4), foam), 1.12);
    crest.scale.set(1, 1, 0.3); crest.position.set(-0.05, 0.42, 0); crest.rotation.z = 0.2; headG.add(crest);
    function eye(side) {
      var e = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), eyeMat);
      e.position.set(0.24, 0.08, side * 0.13); headG.add(e);
      return e;
    }
    eye(-1); eye(1);

    // arms: slim, finned
    function arm(side) {
      var g = new THREE.Group(); g.position.set(0, 0.68, side * 0.3); hips.add(g);
      var upper = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.4, 8), aqua), 1.12);
      upper.position.y = -0.2; g.add(upper);
      var fore = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.36, 8), aquaDark), 1.12);
      fore.position.y = -0.52; g.add(fore);
      var paw = outline(new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), aquaDark), 1.15);
      paw.position.y = -0.74; g.add(paw);
      return g;
    }
    var armL = arm(-1), armR = arm(1);

    return {
      def: 'UNDINE', root: root, hips: hips, head: headG, torso: torso, tail: tail,
      armL: armL, armR: armR, legL: legL, legR: legR, hammer: null,
      height: 1.55, reach: 1.1, speed: 1.6, damage: 0.6, health: 100,
    };
  }

  // ---------------- TIDE ----------------
  // A tide-mage — the zoner. TALL + NARROW TRIANGLE: a big cone robe,
  // a floating hood sphere, a long staff (thin cylinder + glowing orb);
  // hovers, no legs. The only robed fighter — nothing else in the game
  // is a triangle. Deep navy + seafoam.
  function buildTide() {
    var tex = U.tideTexture(47);
    // FIX SET (30 Nov): a subtle blue emissive on the robe so TIDE reads
    // against the dark sign plate on the select screen — her deep navy
    // vanished into it. The robe is still navy; it just lifts out of the
    // dark now.
    var navy = mat(tex, { roughness: 0.7, metalness: 0.05, emissive: 0x0e2a4a, ei: 0.7 });
    var navyDark = mat(tex, { roughness: 0.75, metalness: 0.05 });
    navyDark.color = new THREE.Color(0x2a4a72);
    var foam = mat(null, { roughness: 0.5, metalness: 0.05, emissive: 0x7fd4ff, ei: 0.9 });
    foam.color = new THREE.Color(0xd8f2ff);
    var orbMat = mat(null, { roughness: 0.3, metalness: 0.1, emissive: 0x2fd8c4, ei: 2.2 });
    orbMat.color = new THREE.Color(0x7fe8d8);
    var eyeMat = mat(null, { roughness: 0.3, metalness: 0.1, emissive: 0x7fd4ff, ei: 1.8 });
    eyeMat.color = new THREE.Color(0x9fd8ff);

    var root = new THREE.Group();
    root.add(shadowBlob(0.55, 0.4));
    // TIDE hovers: the hips group sits high (0.78) and the body floats above
    // the floor with a bob — no legs, the shadow blob grounds it.
    var hips = new THREE.Group(); hips.position.y = 0.78; root.add(hips);

    // robe: a big cone, wide at the hem, narrow at the shoulders — the
    // tall narrow triangle. The silhouette spike.
    var torso = outline(new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.15, 12), navy), 1.06);
    torso.position.y = 0.28; hips.add(torso);
    // robe hem: a wider, darker cone at the base, like a breaking wave
    var hem = outline(new THREE.Mesh(new THREE.ConeGeometry(0.58, 0.3, 12), navyDark), 1.06);
    hem.position.y = -0.18; hips.add(hem);
    // foam trim: a pale ring where the robe meets the hem
    var trim = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.05, 6, 16), foam);
    trim.rotation.x = Math.PI / 2; trim.position.y = -0.05; hips.add(trim);
    // a glowing tide-rune on the chest: a small aqua disc on the front
    var rune = new THREE.Mesh(new THREE.CircleGeometry(0.14, 16), orbMat);
    rune.position.set(0.42, 0.45, 0); rune.rotation.y = Math.PI / 2; hips.add(rune);

    // staff: a long thin cylinder with a glowing orb on top, held in the
    // right arm's grip — the zoner's tool. Lives in the `staff` field
    // (pose() uses view.staff in the super branch).
    var staff = new THREE.Group(); staff.position.set(0.15, 0.5, 0.45); hips.add(staff);
    var shaft = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.5, 8), navyDark), 1.2);
    shaft.position.y = 0.1; staff.add(shaft);
    var orb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), orbMat);
    orb.position.y = 0.95; staff.add(orb);
    var orbRing = outline(new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 6, 16), foam), 1.15);
    orbRing.position.y = 0.95; staff.add(orbRing);

    // hood: a floating sphere with two glowing eyes — the face under the
    // hood. (headG is an empty pivot at the eye line so pose() can tilt it.)
    var headG = new THREE.Group(); headG.position.y = 0.95; hips.add(headG);
    var hood = outline(new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), navyDark), 1.07);
    hood.scale.set(1, 1.1, 0.95); hood.position.y = 0.05; hips.add(hood);
    function eye(side) {
      var e = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), eyeMat);
      e.position.set(0.26, 0.08, side * 0.11); hips.add(e);
      return e;
    }
    eye(-1); eye(1);

    // arms: thin, sleeved — the robe's sleeves, not fists
    function arm(side) {
      var g = new THREE.Group(); g.position.set(0, 0.5, side * 0.34); hips.add(g);
      var sleeve = outline(new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.5, 8), navy), 1.12);
      sleeve.position.y = -0.22; sleeve.rotation.z = side * 0.15; g.add(sleeve);
      var hand = outline(new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), foam), 1.15);
      hand.position.y = -0.5; g.add(hand);
      return g;
    }
    var armL = arm(-1), armR = arm(1);

    // tide motes orbiting the mage: three tiny glowing dots that drift.
    var motes = new THREE.Group(); hips.add(motes);
    [[0.45, 0.75, 0.3], [-0.3, 0.85, -0.35], [0.1, 0.2, 0.45]].forEach(function (p) {
      var m = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 4), orbMat);
      m.position.set(p[0], p[1], p[2]); motes.add(m);
    });

    return {
      def: 'TIDE', root: root, hips: hips, head: headG, torso: torso, staff: staff,
      armL: armL, armR: armR, legL: new THREE.Group(), legR: new THREE.Group(), hammer: null,
      height: 1.15, reach: 0.8, speed: 1.4, damage: 0.4, health: 100,
    };
  }

  // ---------------- STORM ----------------
  // A storm-bird — the grappler. TALL + WIDE WINGS: swept wing planes
  // (flattened cones), a sharp beak cone, talon feet. The only winged
  // fighter — nothing else in the game has wings. Storm slate-violet +
  // lightning yellow. The wings live in the `wings` field (pose() uses
  // view.wings in the super branch).
  function buildStorm() {
    var tex = U.stormTexture(59);
    var slate = mat(tex, { roughness: 0.65, metalness: 0.15 });
    var slateDark = mat(tex, { roughness: 0.7, metalness: 0.1 });
    slateDark.color = new THREE.Color(0x5a4a9a);
    var iron = mat(null, { roughness: 0.45, metalness: 0.35 });
    iron.color = new THREE.Color(0x3a3630);
    var bolt = mat(null, { roughness: 0.4, metalness: 0.1, emissive: 0xffd23e, ei: 2.0 });
    bolt.color = new THREE.Color(0xffe066);

    var root = new THREE.Group();
    root.add(shadowBlob(0.9, 0.6));
    var hips = new THREE.Group(); hips.position.y = 0.8; root.add(hips);

    // legs: thin, wide stance — the bird plants herself, talons out
    function leg(side) {
      var g = new THREE.Group(); g.position.set(0, 0, side * 0.3); hips.add(g);
      var thigh = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.4, 8), slate), 1.1);
      thigh.position.y = -0.2; g.add(thigh);
      var shin = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.38, 8), slateDark), 1.1);
      shin.position.y = -0.58; g.add(shin);
      // talon foot: a flattened cone pointing forward + two claw cones
      var foot = outline(new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.4, 6), iron), 1.12);
      foot.rotation.z = -Math.PI / 2; foot.position.set(0.18, -0.76, 0); g.add(foot);
      return g;
    }
    var legL = leg(-1), legR = leg(1);

    // torso: a sleek cone, narrow at the waist, broad at the chest — a
    // bird's body, not a box. The outline is a touch thicker here (1.08,
    // not 1.05) so STORM separates from the teal floor — the TIDEFALL
    // gate read her as sinking into it.
    var torso = outline(new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.0, 12), slate), 1.08);
    torso.rotation.x = Math.PI; torso.position.y = 0.5; hips.add(torso);
    var belt = outline(new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.06, 6, 16), iron), 1.06);
    belt.rotation.x = Math.PI / 2; belt.position.y = 0.08; hips.add(belt);
    // lightning bolt on the chest: a small glowing zigzag (two thin boxes,
    // a small part — the only boxes on the body, and they are a symbol)
    var boltMark = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.12), bolt);
    boltMark.position.set(0.4, 0.55, 0); boltMark.rotation.z = 0.4; hips.add(boltMark);

    // wings: two big swept planes (flattened cones) on the back — the
    // silhouette spike. They fold back at rest and spread in the super.
    var wings = new THREE.Group(); hips.add(wings);
    function wing(side) {
      var w = new THREE.Group(); w.position.set(-0.1, 0.85, side * 0.3); wings.add(w);
      var plane = outline(new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.5, 4), slateDark), 1.08);
      plane.scale.set(1, 1, 0.18); plane.rotation.z = -0.9; plane.position.set(-0.5, 0.35, 0); w.add(plane);
      var tip = outline(new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 4), bolt), 1.1);
      tip.scale.set(1, 1, 0.3); tip.rotation.z = -0.9; tip.position.set(-1.1, 0.75, 0); w.add(tip);
      return w;
    }
    wing(-1); wing(1);

    // head: a sharp bird head — sphere + long beak cone + crest
    var headG = new THREE.Group(); headG.position.y = 1.15; hips.add(headG);
    var head = outline(new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), slateDark), 1.07);
    head.scale.set(1.05, 0.95, 0.9); headG.add(head);
    var beak = outline(new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.5, 6), bolt), 1.12);
    beak.rotation.z = -Math.PI / 2; beak.position.set(0.45, -0.02, 0); headG.add(beak);
    // crest: three swept feathers (flattened cones) on the back of the head
    [-0.14, 0, 0.14].forEach(function (z, i) {
      var f = outline(new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.4, 4), slate), 1.12);
      f.scale.set(1, 1, 0.3); f.position.set(-0.2, 0.32, z); f.rotation.z = 0.7 + (i - 1) * 0.15; headG.add(f);
    });
    function eye(side) {
      var e = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), bolt);
      e.position.set(0.24, 0.06, side * 0.12); headG.add(e);
      return e;
    }
    eye(-1); eye(1);

    // arms: the grappler's weapons — long, taloned, the right hand bigger
    function arm(side) {
      var g = new THREE.Group(); g.position.set(0, 0.88, side * 0.62); hips.add(g);
      var shoulder = outline(new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), slateDark), 1.07);
      g.add(shoulder);
      var upper = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.46, 8), slate), 1.08);
      upper.position.y = -0.36; g.add(upper);
      var fore = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.44, 8), slateDark), 1.08);
      fore.position.y = -0.76; g.add(fore);
      var fistR = side === 1 ? 0.24 : 0.2;
      var fist = outline(new THREE.Mesh(new THREE.SphereGeometry(fistR, 10, 8), iron), 1.08);
      fist.position.y = -1.06; g.add(fist);
      // talon claws on the fist: three small cones
      [-0.08, 0, 0.08].forEach(function (z) {
        var claw = outline(new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.2, 4), bolt), 1.15);
        claw.rotation.z = -Math.PI / 2; claw.position.set(0.22, -1.06, z); g.add(claw);
      });
      return g;
    }
    var armL = arm(-1), armR = arm(1);

    return {
      def: 'STORM', root: root, hips: hips, head: headG, torso: torso, wings: wings,
      armL: armL, armR: armR, legL: legL, legR: legR, hammer: null,
      height: 1.9, reach: 2.2, speed: 0.9, damage: 1.0, health: 130,
    };
  }

  // ---- move lists ----
  // Every fighter has 7 named moves, each REAL (implemented in combat.js,
  // usable by the player and the AI): a name, startup / active / recovery
  // (frames), reach (metres — null for a projectile/trap, shown as PROJ),
  // damage, and whether the hit is heavy (hit-stop + shake). Frame data is
  // copied per-role from EMBERFALL (only the names change) so the sim's
  // balance is unchanged. kind: 'melee' (default), 'toss' (bubble),
  // 'trap' (tide pool), 'mortar' (lobbed shell). grab: the move yanks the
  // opponent to point-blank on a clean hit (STORM's TALON SNATCH only).
  var MOVES = {
    REEF: [
      { key: 'heavy', name: 'CLUB', startup: 14, active: 4, recovery: 26, range: 1.95, dmg: 12, big: true },
      { key: 'jab', name: 'JAB', startup: 5, active: 3, recovery: 10, range: 1.15, dmg: 4, big: false },
      { key: 'fwdJab', name: 'BRANCH', startup: 8, active: 3, recovery: 14, range: 1.5, dmg: 7, big: false },
      { key: 'fwdHeavy', name: 'CRUSH', startup: 18, active: 4, recovery: 30, range: 2.1, dmg: 16, big: true },
      { key: 'backJab', name: 'ELBOW', startup: 6, active: 3, recovery: 12, range: 1.0, dmg: 5, big: false },
      { key: 'backHeavy', name: 'SWING', startup: 12, active: 4, recovery: 24, range: 1.8, dmg: 10, big: true },
      { key: 'super', name: 'CORAL QUAKE', startup: 10, active: 14, recovery: 20, range: 2.35, dmg: 22, big: true },
    ],
    UNDINE: [
      { key: 'heavy', name: 'SURGE', startup: 10, active: 4, recovery: 18, range: 1.35, dmg: 8, big: true },
      { key: 'jab', name: 'JAB', startup: 4, active: 3, recovery: 7, range: 1.05, dmg: 3, big: false },
      { key: 'fwdJab', name: 'RIP', startup: 6, active: 3, recovery: 10, range: 1.4, dmg: 5, big: false },
      { key: 'fwdHeavy', name: 'UNDERCUT', startup: 11, active: 4, recovery: 20, range: 1.6, dmg: 9, big: true },
      { key: 'backJab', name: 'FLICK', startup: 5, active: 3, recovery: 9, range: 1.1, dmg: 4, big: false },
      { key: 'backHeavy', name: 'SPIN', startup: 13, active: 4, recovery: 22, range: 1.5, dmg: 11, big: true },
      { key: 'super', name: 'TIDAL DASH', startup: 10, active: 14, recovery: 20, range: 1.75, dmg: 18, big: true },
    ],
    TIDE: [
      { key: 'heavy', name: 'BOLT', startup: 7, active: 4, recovery: 16, range: null, dmg: 7, big: false, kind: 'toss' },
      { key: 'jab', name: 'JAB', startup: 4, active: 3, recovery: 8, range: 0.8, dmg: 3, big: false },
      { key: 'fwdJab', name: 'LANCE', startup: 6, active: 3, recovery: 11, range: 1.2, dmg: 5, big: false },
      { key: 'fwdHeavy', name: 'SHELL', startup: 9, active: 4, recovery: 18, range: null, dmg: 10, big: true, kind: 'mortar' },
      { key: 'backJab', name: 'FLICK', startup: 5, active: 3, recovery: 9, range: 1.0, dmg: 4, big: false },
      { key: 'backHeavy', name: 'POOL', startup: 7, active: 4, recovery: 16, range: null, dmg: 10, big: true, kind: 'trap' },
      { key: 'super', name: 'HIGH TIDE', startup: 10, active: 14, recovery: 20, range: 1.9, dmg: 20, big: true },
    ],
    STORM: [
      { key: 'heavy', name: 'SNATCH', startup: 14, active: 4, recovery: 30, range: 2.2, dmg: 14, big: true, grab: true },
      { key: 'jab', name: 'JAB', startup: 5, active: 3, recovery: 9, range: 1.0, dmg: 4, big: false },
      { key: 'fwdJab', name: 'TALON', startup: 7, active: 3, recovery: 12, range: 1.6, dmg: 6, big: false },
      { key: 'fwdHeavy', name: 'DIVE', startup: 16, active: 4, recovery: 28, range: 2.4, dmg: 15, big: true },
      { key: 'backJab', name: 'KNEE', startup: 6, active: 3, recovery: 11, range: 1.0, dmg: 5, big: false },
      { key: 'backHeavy', name: 'SWEEP', startup: 13, active: 4, recovery: 24, range: 2.0, dmg: 11, big: true },
      { key: 'super', name: 'STORMBREAK', startup: 10, active: 14, recovery: 20, range: 2.6, dmg: 22, big: true },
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

  // ---- combo trials ----
  // Per-fighter trial lists: each trial is a sequence of move KEYS that
  // must LAND in order (the tracker watches P1's landed moves; intervening
  // moves are ignored, so a trial is a move checklist, not a strict
  // frame-perfect combo — the AI can clear them, and a human learns the
  // sequence). The sequences are copied per-role from EMBERFALL (only the
  // names change) so a live run clears the first two inside a round.
  var TRIALS = {
    REEF: [
      { name: 'Coral Time', seq: ['jab', 'heavy'] },
      { name: 'Branch Charge', seq: ['jab', 'fwdJab'] },
      { name: 'Polyp Room', seq: ['backJab', 'heavy'] },
      { name: 'Reef Finish', seq: ['fwdJab', 'super'] },
    ],
    UNDINE: [
      { name: 'First Ripple', seq: ['jab', 'jab', 'fwdJab'] },
      { name: 'Low Tide', seq: ['jab', 'fwdJab'] },
      { name: 'Sea Foam', seq: ['backJab', 'backHeavy'] },
      { name: 'Tidal Finish', seq: ['fwdJab', 'super'] },
    ],
    TIDE: [
      { name: 'Bubble Up', seq: ['jab', 'heavy'] },
      { name: 'Shell Line', seq: ['jab', 'fwdJab'] },
      { name: 'Pool Door', seq: ['backJab', 'backHeavy'] },
      { name: 'High-Tide Finish', seq: ['fwdJab', 'super'] },
    ],
    STORM: [
      { name: 'First Snatch', seq: ['jab', 'jab', 'heavy'] },
      { name: 'Wing Dance', seq: ['jab', 'fwdJab'] },
      { name: 'Talon Drop', seq: ['backJab', 'heavy'] },
      { name: 'Storm Finish', seq: ['fwdJab', 'super'] },
    ],
  };

  // Match-up notes: one line per fighter, shown on the select screen.
  // Our own reads on the match-up, not el-net's text.
  var MATCHUP_NOTES = {
    REEF: 'REEF club out-ranges UNDINE rip — punish the whiff',
    UNDINE: 'UNDINE rip crosses REEF club range before CLUB (14f) comes out',
    TIDE: 'TIDE bolt zones STORM snatch — keep the gap, lob the shell',
    STORM: 'STORM snatch beats block — jump the dive, never hold guard',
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
    REEF: { name: 'REEF', color: 0xff6b5a, walkSpeed: 1.6, dashSpeed: 4.2, jabRange: 1.15, jabDmg: 4, jabStartup: 5, jabActive: 3, jabRecovery: 10, heavyRange: 1.95, heavyDmg: 12, heavyStartup: 14, heavyActive: 4, heavyRecovery: 26, superDmg: 22, jumpV: 5.2, moves: MOVES.REEF },
    UNDINE: { name: 'UNDINE', color: 0x2fd8c4, walkSpeed: 2.6, dashSpeed: 6.5, jabRange: 1.05, jabDmg: 3, jabStartup: 4, jabActive: 3, jabRecovery: 7, heavyRange: 1.35, heavyDmg: 8, heavyStartup: 10, heavyActive: 4, heavyRecovery: 18, superDmg: 18, jumpV: 6.0, moves: MOVES.UNDINE },
    TIDE: { name: 'TIDE', color: 0x4a7ab8, walkSpeed: 2.2, dashSpeed: 5.5, jabRange: 0.8, jabDmg: 3, jabStartup: 4, jabActive: 3, jabRecovery: 8, heavyRange: 1.5, heavyDmg: 6, heavyStartup: 7, heavyActive: 4, heavyRecovery: 16, superDmg: 20, jumpV: 5.6, moves: MOVES.TIDE },
    STORM: { name: 'STORM', color: 0x8b7fd9, walkSpeed: 1.4, dashSpeed: 3.6, jabRange: 1.0, jabDmg: 4, jabStartup: 5, jabActive: 3, jabRecovery: 9, heavyRange: 2.2, heavyDmg: 14, heavyStartup: 14, heavyActive: 4, heavyRecovery: 30, superDmg: 22, jumpV: 4.8, health: 130, moves: MOVES.STORM },
  };

  window.EMBER.fighters = { buildReef, buildUndine, buildTide, buildStorm, DEFS, MOVES, ATTACK_STATES, moveFor, OUTLINE, TRIALS, MATCHUP_NOTES, BLOCKSTUN, fmtOnBlock };
})();
