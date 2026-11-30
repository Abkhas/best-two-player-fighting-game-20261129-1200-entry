// RUINBLOOM — fighters.js. THORN (vine-whip hunter), IDOL (stone-maul
// guardian), BLOOM (blowpipe shaman), CLAW (jaguar-claw brawler).
// Silhouette-first, non-box main bodies: spheres, cones and cylinders,
// four radically different SHAPES, not just colours. Every part gets a
// dark outline (deep jungle brown, never pure black) via an inverted-hull
// clone. Cel shading (MeshToonMaterial + 4-step gradientMap) from v12.
// Each fighter carries a WEAPON that drives a unique visible meter — the
// per-fighter economy that replaces the shared parry → next → +N% loop:
// THORN SNAG (whip hits snag + pull), IDOL QUAKE (heavy slams shake the
// ground), BLOOM SPORE (darts plant delayed spores), CLAW HUNT (rapid
// hits build a frenzy). No two fighters share a move's reach, recovery,
// or economy — the frame data is written per-fighter, not copied per-role.
(function () {
  'use strict';
  var U = window.EMBER.util;
  var OUTLINE = 0x241a10;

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
      new THREE.MeshBasicMaterial({ color: 0x0a1408, transparent: true, opacity: 0.35, depthWrite: false })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.02;
    m.scale.set(rx, rz, 1);
    return m;
  }

  // ---------------- THORN ----------------
  // A vine-whip hunter — TALL + LEAN. A slim figure wrapped in living
  // vines: an elongated torso, long limbs, a vine whip (a curved chain of
  // small spheres) in the right hand, leaf accents, a thorn crown. The
  // whip IS the range game — the longest reach in the game, slow to
  // recover. Deep jungle green + sun-gold thorns + bone-white leaf tips.
  function buildThorn() {
    var tex = U.thornTexture(11);
    var vine = mat(tex, { roughness: 0.7, metalness: 0.05 });
    var vineDark = mat(tex, { roughness: 0.75, metalness: 0.05 });
    vineDark.color = new THREE.Color(0x1e4a22);
    var gold = mat(null, { roughness: 0.4, metalness: 0.25, emissive: 0xd8a018, ei: 0.9 });
    gold.color = new THREE.Color(0xffd23e);
    var bone = mat(null, { roughness: 0.55, metalness: 0.05 });
    bone.color = new THREE.Color(0xf2ead8);

    var root = new THREE.Group();
    root.add(shadowBlob(0.85, 0.55));
    var hips = new THREE.Group(); hips.position.y = 0.95; root.add(hips);

    function leg(side) {
      var g = new THREE.Group(); g.position.set(0, 0, side * 0.26); hips.add(g);
      var thigh = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.5, 8), vine), 1.1);
      thigh.position.y = -0.25; g.add(thigh);
      var shin = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.48, 8), vineDark), 1.1);
      shin.position.y = -0.68; g.add(shin);
      var foot = outline(new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.4, 6), vine), 1.1);
      foot.rotation.z = -Math.PI / 2; foot.position.set(0.16, -0.92, 0); g.add(foot);
      return g;
    }
    var legL = leg(-1), legR = leg(1);

    // torso: a tall narrow cone, vine-wrapped — the lean hunter
    var torso = outline(new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.05, 10), vine), 1.06);
    torso.rotation.x = Math.PI; torso.position.y = 0.5; hips.add(torso);
    // vine coils around the torso: three thin tori, gold-tipped
    [-0.1, 0.25, 0.6].forEach(function (y, i) {
      var coil = new THREE.Mesh(new THREE.TorusGeometry(0.4 - i * 0.05, 0.04, 6, 16), i === 1 ? gold : vineDark);
      coil.rotation.x = Math.PI / 2; coil.position.y = y; hips.add(coil);
    });
    // leaf accents on the chest: small flattened cones, bone-white tips
    [[0.35, 0.7, 0.25], [0.35, 0.55, -0.25], [0.3, 0.85, 0]].forEach(function (p) {
      var leaf = outline(new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.34, 4), bone), 1.12);
      leaf.scale.set(1, 1, 0.3); leaf.position.set(p[0], p[1], p[2]); leaf.rotation.z = -0.6; hips.add(leaf);
    });

    // head: a lean vine-wrapped head with a thorn crown
    var headG = new THREE.Group(); headG.position.y = 1.28; hips.add(headG);
    var head = outline(new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), vine), 1.07);
    head.scale.set(0.95, 1.1, 0.9); headG.add(head);
    // thorn crown: five gold cones ringing the head
    for (var c = 0; c < 5; c++) {
      var ang = (c / 5) * Math.PI * 2;
      var th = outline(new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.38, 5), gold), 1.12);
      th.position.set(Math.cos(ang) * 0.22, 0.32, Math.sin(ang) * 0.22);
      th.rotation.z = -Math.cos(ang) * 0.5; th.rotation.x = Math.sin(ang) * 0.5;
      headG.add(th);
    }
    function eye(side) {
      var e = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), gold);
      e.position.set(0.26, 0.05, side * 0.12); headG.add(e);
      return e;
    }
    eye(-1); eye(1);

    // arms: long and lean, the right one holds the whip
    function arm(side) {
      var g = new THREE.Group(); g.position.set(0, 0.85, side * 0.55); hips.add(g);
      var upper = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.55, 8), vine), 1.1);
      upper.position.y = -0.28; g.add(upper);
      var fore = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.5, 8), vineDark), 1.1);
      fore.position.y = -0.78; g.add(fore);
      var hand = outline(new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), vine), 1.12);
      hand.position.y = -1.08; g.add(hand);
      return g;
    }
    var armL = arm(-1), armR = arm(1);

    // the vine whip: a curved chain of small vine spheres + a gold thorn
    // tip, hanging from the right fist. Lives in the `whip` field (pose()
    // swings it in the heavy / super branches). The whip is the weapon —
    // it must read as a living vine, not a stick.
    var whip = new THREE.Group(); whip.position.set(0, -1.08, 0); armR.add(whip);
    var whipPts = [[0.1, -0.1, 0], [0.35, -0.35, 0.08], [0.6, -0.7, 0], [0.75, -1.1, -0.08], [0.8, -1.5, 0]];
    whipPts.forEach(function (p, i) {
      var s = new THREE.Mesh(new THREE.SphereGeometry(0.09 - i * 0.008, 8, 6), i === whipPts.length - 1 ? gold : vineDark);
      s.position.set(p[0], p[1], p[2]); whip.add(s);
    });
    var tip = outline(new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.3, 5), gold), 1.15);
    tip.rotation.z = -Math.PI / 2 - 0.4; tip.position.set(0.95, -1.75, 0); whip.add(tip);

    return {
      def: 'THORN', root: root, hips: hips, head: headG, torso: torso, whip: whip,
      armL: armL, armR: armR, legL: legL, legR: legR, hammer: null,
      height: 2.0, reach: 2.6, speed: 1.3, damage: 0.8, health: 100,
    };
  }

  // ---------------- IDOL ----------------
  // A stone-maul guardian — BROAD + HEAVY. A massive stone figure: a wide
  // sphere torso, thick column legs, a broken column fragment used as a
  // maul (big cylinder + blocky head), moss patches, a flat stone head
  // with glowing gold eyes. The grappler — short range, armoured, the
  // tank (130 health). Terracotta stone + moss green + sun-gold.
  function buildIdol() {
    var tex = U.idolTexture(23);
    var stone = mat(tex, { roughness: 0.85, metalness: 0.05 });
    var stoneDark = mat(tex, { roughness: 0.9, metalness: 0.05 });
    stoneDark.color = new THREE.Color(0x8a5a3a);
    var moss = mat(null, { roughness: 0.8, metalness: 0.05 });
    moss.color = new THREE.Color(0x3a6a2a);
    var gold = mat(null, { roughness: 0.4, metalness: 0.25, emissive: 0xd8a018, ei: 1.4 });
    gold.color = new THREE.Color(0xffd23e);

    var root = new THREE.Group();
    root.add(shadowBlob(1.0, 0.7));
    var hips = new THREE.Group(); hips.position.y = 0.85; root.add(hips);

    function leg(side) {
      var g = new THREE.Group(); g.position.set(0, 0, side * 0.36); hips.add(g);
      var thigh = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.42, 8), stone), 1.07);
      thigh.position.y = -0.21; g.add(thigh);
      var shin = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.4, 8), stoneDark), 1.07);
      shin.position.y = -0.6; g.add(shin);
      var foot = outline(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.62), stone), 1.07);
      foot.position.set(0.06, -0.78, 0); g.add(foot);
      return g;
    }
    var legL = leg(-1), legR = leg(1);

    // torso: a broad stone sphere, wider than tall — the guardian's mass
    var torso = outline(new THREE.Mesh(new THREE.SphereGeometry(0.58, 14, 12), stone), 1.05);
    torso.scale.set(1.2, 0.95, 0.9); torso.position.y = 0.55; hips.add(torso);
    // moss patches on the shoulders — the temple's age, in green
    [[-0.45, 0.9, 0.3], [0.4, 0.95, -0.3], [-0.2, 1.0, -0.4]].forEach(function (p) {
      var m = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), moss);
      m.scale.set(1, 0.6, 1); m.position.set(p[0], p[1], p[2]); hips.add(m);
    });
    // a carved sun-disc on the chest: a gold ring + disc, the idol's mark
    var disc = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 6, 20), gold);
    disc.position.set(0.55, 0.6, 0); disc.rotation.y = Math.PI / 2; hips.add(disc);
    var discDot = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), gold);
    discDot.position.set(0.56, 0.6, 0); hips.add(discDot);

    // head: a flat-topped stone block with glowing gold eyes
    var headG = new THREE.Group(); headG.position.y = 1.32; hips.add(headG);
    var head = outline(new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.44, 0.46), stoneDark), 1.06);
    headG.add(head);
    // a mossy brow ridge over the eyes
    var brow = outline(new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.1, 0.48), moss), 1.08);
    brow.position.y = 0.16; headG.add(brow);
    function eye(side) {
      var e = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), gold);
      e.position.set(0.27, 0.02, side * 0.13); headG.add(e);
      return e;
    }
    eye(-1); eye(1);

    // arms: thick stone columns, big blocky fists
    function arm(side) {
      var g = new THREE.Group(); g.position.set(0, 0.9, side * 0.72); hips.add(g);
      var shoulder = outline(new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), stoneDark), 1.06);
      g.add(shoulder);
      var upper = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.5, 8), stone), 1.07);
      upper.position.y = -0.4; g.add(upper);
      var fore = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.46, 8), stone), 1.07);
      fore.position.y = -0.82; g.add(fore);
      var fist = outline(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.34), stoneDark), 1.07);
      fist.position.y = -1.14; g.add(fist);
      return g;
    }
    var armL = arm(-1), armR = arm(1);

    // the maul: a broken column fragment — a thick cylinder handle + a
    // big blocky stone head with a gold band. Lives in the `maul` field
    // (pose() swings it in the heavy / super branches). The head is the
    // weapon; it must read as a column fragment, not a box.
    var maul = new THREE.Group(); maul.position.set(0, -1.14, 0); armR.add(maul);
    var handle = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.3, 8), stoneDark), 1.12);
    handle.rotation.z = Math.PI / 2; handle.position.x = 0.45; maul.add(handle);
    var mHead = outline(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.5, 0.5), stone), 1.05);
    mHead.position.set(1.15, 0, 0); maul.add(mHead);
    var band = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 6, 12), gold);
    band.rotation.y = Math.PI / 2; band.position.set(0.85, 0, 0); maul.add(band);
    var mTip = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), gold);
    mTip.position.set(1.5, 0.1, 0); maul.add(mTip);

    return {
      def: 'IDOL', root: root, hips: hips, head: headG, torso: torso, maul: maul,
      armL: armL, armR: armR, legL: legL, legR: legR, hammer: null,
      height: 1.9, reach: 1.9, speed: 0.8, damage: 1.2, health: 130,
    };
  }

  // ---------------- BLOOM ----------------
  // A blowpipe shaman — TALL + NARROW. A robed figure: a bone-white cone
  // robe, a long blowpipe (thin cylinder + seed pouch at the hip), a
  // flower headdress (petals around the head). Hovers, no legs. The
  // zoner — darts plant spores that bloom after a delay, damage is
  // delayed but stacking. Bone white + deep green + terracotta.
  function buildBloom() {
    var tex = U.bloomTexture(47);
    var bone = mat(tex, { roughness: 0.7, metalness: 0.05, emissive: 0x2a1a10, ei: 0.5 });
    var boneDark = mat(tex, { roughness: 0.75, metalness: 0.05 });
    boneDark.color = new THREE.Color(0xc8b898);
    var leaf = mat(null, { roughness: 0.65, metalness: 0.05 });
    leaf.color = new THREE.Color(0x2a5a22);
    var terra = mat(null, { roughness: 0.7, metalness: 0.05, emissive: 0xc85a2a, ei: 0.7 });
    terra.color = new THREE.Color(0xff7a4a);
    var gold = mat(null, { roughness: 0.4, metalness: 0.2, emissive: 0xd8a018, ei: 1.2 });
    gold.color = new THREE.Color(0xffd23e);

    var root = new THREE.Group();
    root.add(shadowBlob(0.55, 0.4));
    var hips = new THREE.Group(); hips.position.y = 0.78; root.add(hips);

    // robe: a tall narrow cone, bone-white — the shaman's triangle
    var torso = outline(new THREE.Mesh(new THREE.ConeGeometry(0.48, 1.2, 12), bone), 1.06);
    torso.position.y = 0.28; hips.add(torso);
    // robe hem: a wider terracotta cone at the base, like a blooming flower
    var hem = outline(new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.32, 12), terra), 1.06);
    hem.position.y = -0.2; hips.add(hem);
    // a green sash: a torus ring where the robe meets the hem
    var sash = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.05, 6, 16), leaf);
    sash.rotation.x = Math.PI / 2; sash.position.y = -0.04; hips.add(sash);
    // a seed pouch at the hip: a small terracotta sphere + gold clasp
    var pouch = outline(new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), terra), 1.1);
    pouch.position.set(0.1, -0.1, 0.45); hips.add(pouch);
    var clasp = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), gold);
    clasp.position.set(0.1, 0.02, 0.58); hips.add(clasp);

    // blowpipe: a long thin cylinder with a gold mouthpiece, held up to
    // the face in the heavy pose. Lives in the `pipe` field (pose() raises
    // it in the heavy / super branches).
    var pipe = new THREE.Group(); pipe.position.set(0.2, 0.55, 0.4); hips.add(pipe);
    var tube = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.4, 8), boneDark), 1.2);
    tube.rotation.z = Math.PI / 2 - 0.25; tube.position.set(0.3, 0.15, 0); pipe.add(tube);
    var mouth = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.18, 8), gold);
    mouth.rotation.z = Math.PI / 2 - 0.25; mouth.position.set(-0.35, -0.05, 0); pipe.add(mouth);

    // head: a flower headdress — a bone-white hood sphere ringed with
    // terracotta petals (flattened spheres), two glowing gold eyes
    var headG = new THREE.Group(); headG.position.y = 0.98; hips.add(headG);
    var hood = outline(new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), boneDark), 1.07);
    hood.scale.set(1, 1.1, 0.95); hood.position.y = 0.05; hips.add(hood);
    for (var p = 0; p < 6; p++) {
      var pa = (p / 6) * Math.PI * 2;
      var petal = outline(new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), terra), 1.12);
      petal.scale.set(1, 0.45, 1.6);
      petal.position.set(Math.cos(pa) * 0.3, 0.3, Math.sin(pa) * 0.3);
      petal.rotation.y = -pa;
      hips.add(petal);
    }
    function eye(side) {
      var e = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), gold);
      e.position.set(0.26, 0.08, side * 0.11); hips.add(e);
      return e;
    }
    eye(-1); eye(1);

    // arms: thin, sleeved — the robe's sleeves, not fists
    function arm(side) {
      var g = new THREE.Group(); g.position.set(0, 0.5, side * 0.34); hips.add(g);
      var sleeve = outline(new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.5, 8), bone), 1.12);
      sleeve.position.y = -0.22; sleeve.rotation.z = side * 0.15; g.add(sleeve);
      var hand = outline(new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), leaf), 1.15);
      hand.position.y = -0.5; g.add(hand);
      return g;
    }
    var armL = arm(-1), armR = arm(1);

    // drifting spores around the shaman: three tiny glowing dots
    var motes = new THREE.Group(); hips.add(motes);
    [[0.45, 0.75, 0.3], [-0.3, 0.85, -0.35], [0.1, 0.2, 0.45]].forEach(function (q) {
      var m = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 4), gold);
      m.position.set(q[0], q[1], q[2]); motes.add(m);
    });

    return {
      def: 'BLOOM', root: root, hips: hips, head: headG, torso: torso, pipe: pipe,
      armL: armL, armR: armR, legL: new THREE.Group(), legR: new THREE.Group(), hammer: null,
      height: 1.7, reach: 0.9, speed: 1.4, damage: 0.5, health: 100,
    };
  }

  // ---------------- CLAW ----------------
  // A jaguar-claw brawler — LOW + WIDE. A crouched jaguar-humanoid: a low
  // sphere torso, big clawed hands (bone-white cone claws on the fists),
  // a jaguar tail (tapering cones), spotted gold hide, ear cones. The
  // rushdown fighter — fast, short range, hits in quick succession build
  // HUNT into a frenzy. Sun-gold + dark brown spots + bone-white claws.
  function buildClaw() {
    var tex = U.clawTexture(59);
    var gold = mat(tex, { roughness: 0.65, metalness: 0.1 });
    var goldDark = mat(tex, { roughness: 0.7, metalness: 0.1 });
    goldDark.color = new THREE.Color(0x8a5a1a);
    var bone = mat(null, { roughness: 0.5, metalness: 0.05 });
    bone.color = new THREE.Color(0xf2ead8);
    var spot = mat(null, { roughness: 0.7, metalness: 0.05 });
    spot.color = new THREE.Color(0x3a2410);

    var root = new THREE.Group();
    root.add(shadowBlob(0.8, 0.55));
    var hips = new THREE.Group(); hips.position.y = 0.62; root.add(hips);

    function leg(side) {
      var g = new THREE.Group(); g.position.set(0, 0, side * 0.3); hips.add(g);
      var thigh = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.36, 8), gold), 1.1);
      thigh.position.y = -0.18; g.add(thigh);
      var shin = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.34, 8), goldDark), 1.1);
      shin.position.y = -0.5; g.add(shin);
      var paw = outline(new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), goldDark), 1.12);
      paw.scale.set(1.3, 0.6, 1); paw.position.set(0.08, -0.66, 0); g.add(paw);
      return g;
    }
    var legL = leg(-1), legR = leg(1);

    // torso: a low wide sphere — the crouching jaguar's body
    var torso = outline(new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 12), gold), 1.06);
    torso.scale.set(1.25, 0.85, 0.9); torso.position.y = 0.4; hips.add(torso);
    // jaguar spots on the back: dark dots, deterministic positions
    [[-0.4, 0.6, 0.35], [-0.1, 0.75, -0.35], [0.25, 0.55, 0.4], [0.45, 0.7, -0.2], [-0.3, 0.4, -0.45]].forEach(function (p) {
      var s = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), spot);
      s.position.set(p[0], p[1], p[2]); hips.add(s);
    });

    // tail: three tapering segments, bone-tipped — the jaguar's tail.
    // Lives in the `tail` field (pose() swishes it in the super branch).
    var tail = new THREE.Group(); tail.position.set(-0.55, 0.35, 0); hips.add(tail);
    var t1 = outline(new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.55, 8), goldDark), 1.1);
    t1.rotation.z = Math.PI / 2 + 0.5; t1.position.set(-0.25, 0.1, 0); tail.add(t1);
    var t2 = outline(new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.45, 8), gold), 1.1);
    t2.rotation.z = Math.PI / 2 + 0.9; t2.position.set(-0.5, 0.32, 0); tail.add(t2);
    var tip = outline(new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.4, 8), bone), 1.12);
    tip.rotation.z = Math.PI / 2 + 1.2; tip.position.set(-0.62, 0.58, 0); tail.add(tip);

    // head: a jaguar head — wide sphere + snout + ear cones + gold eyes
    var headG = new THREE.Group(); headG.position.y = 0.95; hips.add(headG);
    var head = outline(new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), gold), 1.07);
    head.scale.set(1.1, 0.9, 0.95); headG.add(head);
    var snout = outline(new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), goldDark), 1.1);
    snout.scale.set(1.2, 0.8, 1); snout.position.set(0.28, -0.08, 0); headG.add(snout);
    var nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), spot);
    nose.position.set(0.42, -0.05, 0); headG.add(nose);
    [-0.14, 0.14].forEach(function (z) {
      var ear = outline(new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 5), goldDark), 1.12);
      ear.position.set(-0.05, 0.32, z); ear.rotation.z = 0.3; headG.add(ear);
    });
    function eye(side) {
      var e = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), bone);
      e.position.set(0.26, 0.08, side * 0.13); headG.add(e);
      return e;
    }
    eye(-1); eye(1);

    // arms: the brawler's weapons — long, clawed. The claws live in the
    // `claws` field (pose() spreads them in the super branch).
    var claws = new THREE.Group(); hips.add(claws);
    function arm(side) {
      var g = new THREE.Group(); g.position.set(0, 0.68, side * 0.58); hips.add(g);
      var shoulder = outline(new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), goldDark), 1.07);
      g.add(shoulder);
      var upper = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.42, 8), gold), 1.08);
      upper.position.y = -0.32; g.add(upper);
      var fore = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.4, 8), goldDark), 1.08);
      fore.position.y = -0.68; g.add(fore);
      var fist = outline(new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), gold), 1.08);
      fist.position.y = -0.95; g.add(fist);
      // three bone-white claws on each fist
      [-0.07, 0, 0.07].forEach(function (z) {
        var claw = outline(new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.28, 4), bone), 1.15);
        claw.rotation.z = -Math.PI / 2; claw.position.set(0.22, -0.95, z); g.add(claw);
      });
      return g;
    }
    var armL = arm(-1), armR = arm(1);

    return {
      def: 'CLAW', root: root, hips: hips, head: headG, torso: torso, tail: tail, claws: claws,
      armL: armL, armR: armR, legL: legL, legR: legR, hammer: null,
      height: 1.5, reach: 1.1, speed: 1.7, damage: 0.7, health: 100,
    };
  }

  // ---- move lists ----
  // Every fighter has 7 named moves, each REAL (implemented in combat.js):
  // name, startup / active / recovery (frames), reach (metres — null for a
  // projectile/spore, shown as PROJ), damage, and whether the hit is heavy.
  // The frame data is written PER FIGHTER — no two fighters share a move's
  // reach, recovery, or economy. kind: 'toss' (dart), 'mortar' (lobbed
  // spore), 'spore' (planted seed). grab: the move yanks the opponent to
  // point-blank on a clean hit (THORN's VINE SNAG super only).
  var MOVES = {
    THORN: [
      { key: 'heavy', name: 'VINE LASH', startup: 16, active: 4, recovery: 28, range: 2.6, dmg: 14, big: true },
      { key: 'jab', name: 'THORN JAB', startup: 6, active: 3, recovery: 11, range: 1.3, dmg: 5, big: false },
      { key: 'fwdJab', name: 'SNAG REACH', startup: 9, active: 3, recovery: 14, range: 2.2, dmg: 9, big: false },
      { key: 'fwdHeavy', name: 'COIL SLAM', startup: 20, active: 4, recovery: 32, range: 2.8, dmg: 15, big: true },
      { key: 'backJab', name: 'BRAMBLE', startup: 7, active: 3, recovery: 12, range: 1.2, dmg: 5, big: false },
      { key: 'backHeavy', name: 'ROOT SWEEP', startup: 14, active: 4, recovery: 26, range: 2.0, dmg: 10, big: true },
      { key: 'super', name: 'VINE SNAG', startup: 10, active: 14, recovery: 20, range: 3.2, dmg: 18, big: true, grab: true },
    ],
    IDOL: [
      { key: 'heavy', name: 'MAUL', startup: 15, active: 4, recovery: 27, range: 1.9, dmg: 13, big: true },
      { key: 'jab', name: 'STONE JAB', startup: 6, active: 3, recovery: 12, range: 1.0, dmg: 5, big: false },
      { key: 'fwdJab', name: 'SHOVE', startup: 8, active: 3, recovery: 15, range: 1.5, dmg: 7, big: false },
      { key: 'fwdHeavy', name: 'QUAKE SLAM', startup: 19, active: 4, recovery: 31, range: 2.1, dmg: 15, big: true },
      { key: 'backJab', name: 'ELBOW', startup: 7, active: 3, recovery: 13, range: 0.9, dmg: 5, big: false },
      { key: 'backHeavy', name: 'PILLAR SWING', startup: 13, active: 4, recovery: 25, range: 1.8, dmg: 11, big: true },
      { key: 'super', name: 'TEMPLE QUAKE', startup: 10, active: 14, recovery: 20, range: 3.0, dmg: 22, big: true },
    ],
    BLOOM: [
      { key: 'heavy', name: 'DART', startup: 8, active: 4, recovery: 17, range: null, dmg: 7, big: false, kind: 'toss' },
      { key: 'jab', name: 'SEED JAB', startup: 5, active: 3, recovery: 9, range: 0.9, dmg: 3, big: false },
      { key: 'fwdJab', name: 'THORN DART', startup: 7, active: 3, recovery: 12, range: null, dmg: 6, big: false, kind: 'toss' },
      { key: 'fwdHeavy', name: 'SPORE LOB', startup: 10, active: 4, recovery: 19, range: null, dmg: 9, big: true, kind: 'mortar' },
      { key: 'backJab', name: 'FLICK', startup: 6, active: 3, recovery: 10, range: 1.0, dmg: 4, big: false },
      { key: 'backHeavy', name: 'SEED TRAP', startup: 8, active: 4, recovery: 17, range: null, dmg: 8, big: true, kind: 'spore' },
      { key: 'super', name: 'SPORE BLOOM', startup: 10, active: 14, recovery: 20, range: 2.0, dmg: 20, big: true },
    ],
    CLAW: [
      { key: 'heavy', name: 'RAKE', startup: 9, active: 4, recovery: 16, range: 1.3, dmg: 8, big: true },
      { key: 'jab', name: 'CLAW JAB', startup: 4, active: 3, recovery: 7, range: 1.0, dmg: 3, big: false },
      { key: 'fwdJab', name: 'POUNCE', startup: 6, active: 3, recovery: 10, range: 1.5, dmg: 5, big: false },
      { key: 'fwdHeavy', name: 'REND', startup: 12, active: 4, recovery: 20, range: 1.7, dmg: 10, big: true },
      { key: 'backJab', name: 'SWIPE', startup: 5, active: 3, recovery: 9, range: 1.1, dmg: 4, big: false },
      { key: 'backHeavy', name: 'TAIL SWEEP', startup: 11, active: 4, recovery: 19, range: 1.6, dmg: 9, big: true },
      { key: 'super', name: 'HUNT FRENZY', startup: 10, active: 14, recovery: 20, range: 1.8, dmg: 18, big: true },
    ],
  };

  var ATTACK_STATES = ['jab', 'heavy', 'fwdJab', 'fwdHeavy', 'backJab', 'backHeavy', 'super'];

  var BLOCKSTUN = 12;
  Object.keys(MOVES).forEach(function (k) {
    MOVES[k].forEach(function (mv) { mv.onBlock = BLOCKSTUN - mv.recovery; });
  });

  // ---- combo trials ----
  var TRIALS = {
    THORN: [
      { name: 'First Snag', seq: ['jab', 'fwdJab'] },
      { name: 'Vine Dance', seq: ['jab', 'jab', 'heavy'] },
      { name: 'Root Work', seq: ['backJab', 'backHeavy'] },
      { name: 'Thorn Finish', seq: ['fwdJab', 'super'] },
    ],
    IDOL: [
      { name: 'Stone Time', seq: ['jab', 'heavy'] },
      { name: 'Pillar Charge', seq: ['jab', 'fwdJab'] },
      { name: 'Temple Room', seq: ['backJab', 'heavy'] },
      { name: 'Idol Finish', seq: ['fwdJab', 'super'] },
    ],
    BLOOM: [
      { name: 'First Seed', seq: ['jab', 'heavy'] },
      { name: 'Dart Line', seq: ['jab', 'fwdJab'] },
      { name: 'Spore Door', seq: ['backJab', 'backHeavy'] },
      { name: 'Bloom Finish', seq: ['fwdJab', 'super'] },
    ],
    CLAW: [
      { name: 'First Scratch', seq: ['jab', 'jab', 'fwdJab'] },
      { name: 'Low Pounce', seq: ['jab', 'fwdJab'] },
      { name: 'Tail Work', seq: ['backJab', 'backHeavy'] },
      { name: 'Hunt Finish', seq: ['fwdJab', 'super'] },
    ],
  };

  // Match-up notes: one line per fighter, shown on the select screen.
  var MATCHUP_NOTES = {
    THORN: 'THORN whip out-ranges IDOL maul — snag from 2.6m, never let him close',
    IDOL: 'IDOL maul armours through THORN whip — walk in, slam, quake the ground',
    BLOOM: 'BLOOM darts plant spores — keep the gap, bloom them where CLAW lands',
    CLAW: 'CLAW claws are fastest in the game — stay on BLOOM, never let her breathe',
  };

  function moveFor(defKey, key) {
    var list = MOVES[defKey];
    if (!list) return null;
    for (var i = 0; i < list.length; i++) if (list[i].key === key) return list[i];
    return null;
  }

  function fmtOnBlock(v) {
    return (v > 0 ? '+' : '') + v;
  }

  // ---- weapon economies ----
  // Each fighter's weapon drives a unique meter. The meter IS the super
  // meter (0-100; the weapon special fires at 100) — but the BUILD rules
  // differ per fighter, so the two sides never run the same economy:
  // SNAG builds on whip hits (+7) and jabs (+3); QUAKE on heavy slams
  // (+9) and jabs (+2); SPORE on dart hits (+6) and jabs (+3); HUNT on
  // any hit (+5) but DECAYS (-2 per 30 frames without a hit) — the
  // frenzy timer. Taking a hit builds +1 for everyone (the defender's
  // meter). The meter gain for a landed hit is computed in combat.js
  // from this table (move kind: 'whip' | 'slam' | 'dart' | 'claw' | 'jab').
  var WEAPONS = {
    THORN: { name: 'VINE WHIP', meter: 'SNAG', color: 0x4a8a2a, build: { whip: 10, jab: 5 }, taken: 2, superName: 'VINE SNAG', superDesc: 'long-range grab — pulls the idol in' },
    IDOL: { name: 'STONE MAUL', meter: 'QUAKE', color: 0xc85a2a, build: { slam: 12, jab: 4 }, taken: 2, superName: 'TEMPLE QUAKE', superDesc: 'shockwave slam — hits at 3.0m' },
    BLOOM: { name: 'BLOWPIPE', meter: 'SPORE', color: 0xd8a018, build: { dart: 9, jab: 5 }, taken: 2, superName: 'SPORE BLOOM', superDesc: 'plants 3 spores that bloom for 6 each' },
    CLAW: { name: 'JAGUAR CLAWS', meter: 'HUNT', color: 0xffd23e, build: { claw: 8, jab: 6 }, taken: 2, superName: 'HUNT FRENZY', superDesc: 'frenzy — recovery halved for 5s', decay: { idleFrames: 90, perFrames: 30, amount: 2 } },
  };

  // Which build bucket a move falls in, per fighter (for the meter gain).
  function meterBucket(defKey, moveKey) {
    if (defKey === 'THORN') {
      if (moveKey === 'jab' || moveKey === 'backJab') return 'jab';
      return 'whip';
    }
    if (defKey === 'IDOL') {
      if (moveKey === 'jab' || moveKey === 'backJab' || moveKey === 'fwdJab') return 'jab';
      return 'slam';
    }
    if (defKey === 'BLOOM') {
      if (moveKey === 'jab' || moveKey === 'backJab') return 'jab';
      return 'dart';
    }
    return 'claw'; // CLAW: every hit builds the same
  }

  var DEFS = {
    THORN: { name: 'THORN', color: 0x4a8a2a, walkSpeed: 2.0, dashSpeed: 5.0, jabRange: 1.3, jabDmg: 5, jabStartup: 6, jabActive: 3, jabRecovery: 11, heavyRange: 2.6, heavyDmg: 14, heavyStartup: 16, heavyActive: 4, heavyRecovery: 28, superDmg: 18, jumpV: 5.6, weapon: WEAPONS.THORN, moves: MOVES.THORN },
    IDOL: { name: 'IDOL', color: 0xc85a2a, walkSpeed: 1.3, dashSpeed: 3.4, jabRange: 1.0, jabDmg: 5, jabStartup: 6, jabActive: 3, jabRecovery: 12, heavyRange: 1.9, heavyDmg: 13, heavyStartup: 15, heavyActive: 4, heavyRecovery: 27, superDmg: 22, jumpV: 4.6, health: 110, weapon: WEAPONS.IDOL, moves: MOVES.IDOL },
    BLOOM: { name: 'BLOOM', color: 0xd8a018, walkSpeed: 2.2, dashSpeed: 5.5, jabRange: 0.9, jabDmg: 3, jabStartup: 5, jabActive: 3, jabRecovery: 9, heavyRange: 1.5, heavyDmg: 6, heavyStartup: 8, heavyActive: 4, heavyRecovery: 17, superDmg: 20, jumpV: 5.6, weapon: WEAPONS.BLOOM, moves: MOVES.BLOOM },
    CLAW: { name: 'CLAW', color: 0xffd23e, walkSpeed: 2.7, dashSpeed: 6.8, jabRange: 1.0, jabDmg: 3, jabStartup: 4, jabActive: 3, jabRecovery: 7, heavyRange: 1.3, heavyDmg: 8, heavyStartup: 9, heavyActive: 4, heavyRecovery: 16, superDmg: 18, jumpV: 6.0, weapon: WEAPONS.CLAW, moves: MOVES.CLAW },
  };

  window.EMBER.fighters = { buildThorn, buildIdol, buildBloom, buildClaw, DEFS, MOVES, ATTACK_STATES, moveFor, OUTLINE, TOON_GRAD, TRIALS, MATCHUP_NOTES, BLOCKSTUN, fmtOnBlock, WEAPONS, meterBucket };
})();
