// TIDEFALL — stage.js. Two arenas, each built into its own Group so the
// game can switch stages without rebuilding the scene:
//  - TIDEPOOL PIER (pier): a wave-battered pier at day — weathered wood
//    planks, the sea + a cool blue sky behind, wooden posts + ropes, a
//    TIDEFALL sign on a pier arch, crates/barrels. Cool palette.
//  - CORAL REEF (reef): a reef at dusk — deep teal, coral branches,
//    glowing anemones, bubbles, a reef arch with the TIDEFALL sign,
//    bioluminescent light. Darker than the pier but the fighters stay
//    lit and readable (cool white/blue light, HUD untouched).
(function () {
  'use strict';
  var U = window.EMBER.util;

  // TIDEFALL title sign: a canvas texture — the game's name painted in
  // cool gradient letters on a dark plate, with a riveted teal frame.
  // Just the name, no subtitle: the sign must read at a glance, and the
  // stage name already shows in the select screen's stage buttons.
  function titleSignTexture(plate, glow) {
    return U.makeTexture(1024, 224, function (ctx, w, h) {
      ctx.fillStyle = plate; ctx.fillRect(0, 0, w, h);
      // cool radial glow behind the letters
      var g = ctx.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, 480);
      g.addColorStop(0, glow); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      // riveted frame (teal/silver)
      ctx.strokeStyle = '#2f8a8a'; ctx.lineWidth = 6;
      ctx.strokeRect(14, 14, w - 28, h - 28);
      ctx.fillStyle = '#7fd4c8';
      [[34, 34], [w - 34, 34], [34, h - 34], [w - 34, h - 34]].forEach(function (p) {
        ctx.beginPath(); ctx.arc(p[0], p[1], 8, 0, Math.PI * 2); ctx.fill();
      });
      // title: cool gradient, heavy display face, dark outline + glow,
      // centred on the plate so it sits in the clear band between the
      // health bars and the fight callout
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = "900 128px 'Arial Black', 'Impact', 'Noto Sans Display', 'DejaVu Sans', sans-serif";
      try { ctx.letterSpacing = '10px'; } catch (e) { /* older canvas */ }
      ctx.shadowColor = 'rgba(47,216,196,0.9)'; ctx.shadowBlur = 26;
      var fg = ctx.createLinearGradient(0, 42, 0, 182);
      fg.addColorStop(0, '#ffffff'); fg.addColorStop(0.45, '#a8ecf2');
      fg.addColorStop(0.75, '#2fd8c4'); fg.addColorStop(1, '#14586a');
      ctx.fillStyle = fg;
      ctx.strokeStyle = '#0a1e2a'; ctx.lineWidth = 8;
      ctx.strokeText('TIDEFALL', w / 2, 112);
      ctx.fillText('TIDEFALL', w / 2, 112);
    }, 7);
  }

  // ---------------- TIDEPOOL PIER (day) ----------------
  function buildStagePier() {
    var g = new THREE.Group();
    var pierTex = U.pierTexture(41);
    pierTex.wrapS = pierTex.wrapT = THREE.RepeatWrapping;
    pierTex.repeat.set(10, 7);

    // cool blue day sky dome
    var sky = new THREE.Mesh(
      new THREE.SphereGeometry(60, 24, 16),
      new THREE.MeshBasicMaterial({ map: U.tideSkyTexture(), side: THREE.BackSide, fog: false })
    );
    g.add(sky);

    // the sea: a big deep-teal plane beyond the pier, low so the horizon
    // reads behind the railing
    var sea = new THREE.Mesh(
      new THREE.PlaneGeometry(120, 40),
      new THREE.MeshStandardMaterial({ color: 0x14586a, roughness: 0.35, metalness: 0.1 })
    );
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(0, -0.4, -28);
    g.add(sea);
    // sea sparkle: a pale strip where the sun hits the water
    var glint = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 2.2),
      new THREE.MeshBasicMaterial({ color: 0xa8ecf2, transparent: true, opacity: 0.5 })
    );
    glint.rotation.x = -Math.PI / 2;
    glint.position.set(0, -0.35, -18);
    g.add(glint);

    // floor: weathered pier planks
    var floor = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 30),
      new THREE.MeshStandardMaterial({ map: pierTex, roughness: 0.9, metalness: 0.05, flatShading: true })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -4);
    floor.receiveShadow = true;
    g.add(floor);

    // centre arena ring: an aqua circle marking the fighting ground
    var ring = new THREE.Mesh(
      new THREE.RingGeometry(3.1, 3.45, 48),
      new THREE.MeshBasicMaterial({ color: 0x2fd8c4, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.015, 0);
    g.add(ring);
    var ringInner = new THREE.Mesh(
      new THREE.RingGeometry(1.4, 1.5, 40),
      new THREE.MeshBasicMaterial({ color: 0x2fd8c4, transparent: true, opacity: 0.4, side: THREE.DoubleSide })
    );
    ringInner.rotation.x = -Math.PI / 2;
    ringInner.position.set(0, 0.015, 0);
    g.add(ringInner);

    // back railing: wooden posts + two horizontal rails, low so the sea
    // and sky show above it
    var railMat = new THREE.MeshStandardMaterial({ color: 0x5a4a38, roughness: 0.9, flatShading: true });
    [-14, -7, 0, 7, 14].forEach(function (x) {
      var post = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.4, 0.35), railMat);
      post.position.set(x, 0.7, -11);
      g.add(post);
    });
    [0.6, 1.25].forEach(function (y) {
      var rail = new THREE.Mesh(new THREE.BoxGeometry(30, 0.18, 0.18), railMat);
      rail.position.set(0, y, -11);
      g.add(rail);
    });

    // side posts with ropes: tall wooden posts at the pier edges, ropes
    // sagging between them
    var postMat = new THREE.MeshStandardMaterial({ color: 0x4a3a28, roughness: 0.9, flatShading: true });
    var ropeMat = new THREE.MeshStandardMaterial({ color: 0x8a7a5a, roughness: 0.95, flatShading: true });
    [-13, 13].forEach(function (x) {
      var p = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 4.2, 8), postMat);
      p.position.set(x, 2.1, -9);
      g.add(p);
      var cap = new THREE.Mesh(new THREE.SphereGeometry(0.36, 8, 6), postMat);
      cap.position.set(x, 4.3, -9);
      g.add(cap);
    });
    // rope between the two side posts, sagging
    var rope = new THREE.Mesh(new THREE.TorusGeometry(13, 0.07, 6, 32, Math.PI), ropeMat);
    rope.rotation.z = Math.PI; rope.rotation.y = Math.PI / 2;
    rope.position.set(0, 4.4, -9);
    rope.scale.set(1, 0.35, 1);
    g.add(rope);

    // pier arch: two posts + a beam, framing the middle (open underneath
    // — the fighters stay visible). Lowered (beam 4.6, not 5.3) so the
    // sign hangs BELOW the callout band — the old sign at y 6.0 sat in
    // the same band as the big centred callouts and "STORMBREAK" covered
    // its middle on every shot. The beam is still well above the
    // fighters' heads (~2.2), so it frames them.
    var archMat = new THREE.MeshStandardMaterial({ color: 0x4a3a28, roughness: 0.85, flatShading: true });
    [-3.4, 3.4].forEach(function (x) {
      var post = new THREE.Mesh(new THREE.BoxGeometry(0.35, 4.6, 0.35), archMat);
      post.position.set(x, 2.3, -11);
      g.add(post);
    });
    var beam = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.4, 0.4), archMat);
    beam.position.set(0, 4.6, -11);
    g.add(beam);

    // TIDEFALL sign: a riveted plate hanging from the arch beam — brands
    // the pier and fills the empty sky above the arch. Mounted at y 3.3
    // (not 6.0): it now sits in the clear band BELOW the callout (which
    // ends ~y 200px on screen) and ABOVE the fighters' heads (~y 330px),
    // so the title reads whole on the cover, the fight and the select
    // shots instead of fighting the callouts for the same band.
    var signBack = new THREE.Mesh(
      new THREE.BoxGeometry(8.9, 2.0, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x0a1e2a, roughness: 0.7, metalness: 0.3, flatShading: true })
    );
    signBack.position.set(0, 3.3, -11.32);
    g.add(signBack);
    var sign = new THREE.Mesh(
      new THREE.PlaneGeometry(8.5, 1.85),
      new THREE.MeshBasicMaterial({ map: titleSignTexture('#0e2a3a', 'rgba(47,216,196,0.35)') })
    );
    sign.position.set(0, 3.3, -11.24);
    g.add(sign);

    // scattered props: crates + barrels, cool-coloured, at the edges
    var crateMat = new THREE.MeshStandardMaterial({ color: 0x6a5a42, roughness: 0.9, flatShading: true });
    function crate(x, z, s) {
      var c = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), crateMat);
      c.position.set(x, 0.45, z); c.scale.setScalar(s); c.rotation.y = 0.4;
      g.add(c);
    }
    crate(-11.5, -4.5, 1);
    crate(-11.5, -3.4, 0.7);
    crate(11.8, -4.8, 1.1);
    var barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.6, 1.1, 12),
      new THREE.MeshStandardMaterial({ color: 0x4a6a72, roughness: 0.85, flatShading: true })
    );
    barrel.position.set(12.2, 0.55, -2.2);
    g.add(barrel);
    // a coiled rope pile: a torus stack on the floor
    var coil = new THREE.Mesh(
      new THREE.TorusGeometry(0.5, 0.16, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0x8a7a5a, roughness: 0.95, flatShading: true })
    );
    coil.rotation.x = -Math.PI / 2; coil.position.set(-10.5, 0.16, -2.5);
    g.add(coil);

    // lights: cool day sun + pale sky hemisphere + an aqua point light
    // over the arena so the fighters stay bright against the sea
    var sun = new THREE.DirectionalLight(0xd8f2ff, 2.4);
    sun.position.set(-6, 10, 7);
    g.add(sun);
    var hemi = new THREE.HemisphereLight(0xbfe8f2, 0x2a5a5a, 1.3);
    g.add(hemi);
    var arenaLight = new THREE.PointLight(0x2fd8c4, 24, 18, 1.6);
    arenaLight.position.set(0, 3, 2);
    g.add(arenaLight);

    return { group: g, fogColor: 0xa8d8e8, fogNear: 26, fogFar: 55 };
  }

  // ---------------- CORAL REEF (dusk) ----------------
  function buildStageReef() {
    var g = new THREE.Group();
    var floorTex = U.reefFloorTexture(53);
    floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
    floorTex.repeat.set(8, 6);

    // deep teal dusk sky dome
    var sky = new THREE.Mesh(
      new THREE.SphereGeometry(60, 24, 16),
      new THREE.MeshBasicMaterial({ map: U.reefSkyTexture(), side: THREE.BackSide, fog: false })
    );
    g.add(sky);

    // floor: pale sand + coral rubble
    var floor = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 30),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.9, metalness: 0.05, flatShading: true })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -4);
    floor.receiveShadow = true;
    g.add(floor);

    // centre arena ring: a coral circle marking the fighting ground
    var ring = new THREE.Mesh(
      new THREE.RingGeometry(3.1, 3.45, 48),
      new THREE.MeshBasicMaterial({ color: 0xff6b5a, transparent: true, opacity: 0.6, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.015, 0);
    g.add(ring);
    var ringInner = new THREE.Mesh(
      new THREE.RingGeometry(1.4, 1.5, 40),
      new THREE.MeshBasicMaterial({ color: 0xff6b5a, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
    );
    ringInner.rotation.x = -Math.PI / 2;
    ringInner.position.set(0, 0.015, 0);
    g.add(ringInner);

    // coral branches: cones in coral pink/orange, clustered at the back
    // and sides (never the centre — the fighters stay visible)
    var coralCols = [0xff6b5a, 0xff9a7a, 0xe8a0b8, 0xff7a5a];
    // (colours are assigned deterministically by index, not Math.random)
    var branchDefs = [
      [-9, -10, 2.6, 0.5, 0.15], [-7.5, -11, 3.4, 0.6, -0.1], [-11, -8, 1.8, 0.4, 0.2],
      [9, -10, 2.9, 0.55, -0.15], [7.5, -11, 3.6, 0.65, 0.1], [11, -8, 2.0, 0.45, -0.2],
      [-13, -5, 1.6, 0.4, 0.25], [13, -5, 1.7, 0.42, -0.25],
    ];
    branchDefs.forEach(function (b, i) {
      var c = new THREE.Mesh(
        new THREE.ConeGeometry(b[3], b[2], 8),
        new THREE.MeshStandardMaterial({ color: coralCols[i % coralCols.length], roughness: 0.8, flatShading: true })
      );
      c.position.set(b[0], b[2] / 2, b[1]);
      c.rotation.z = b[4];
      g.add(c);
      // a glowing tip on each branch
      var tip = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0xffd23e })
      );
      tip.position.set(b[0] - Math.sin(b[4]) * b[2] / 2, b[2] + 0.1, b[1]);
      g.add(tip);
    });

    // anemones: glowing spheres (aqua/violet) on the floor at the back
    var anemCols = [0x2fd8c4, 0x8b7fd9, 0x7fd4ff, 0xff9a7a];
    [[-5, -9.5, 0.5], [-3, -10.5, 0.42], [4, -9.8, 0.48], [6, -10.8, 0.4], [-12, -6, 0.45], [12, -6.5, 0.45]].forEach(function (p, i) {
      var a = new THREE.Mesh(
        new THREE.SphereGeometry(p[2], 10, 8),
        new THREE.MeshBasicMaterial({ color: anemCols[i % anemCols.length] })
      );
      a.position.set(p[0], p[2] * 0.7, p[1]);
      g.add(a);
      // tentacle spikes: small cones around the anemone
      for (var t = 0; t < 5; t++) {
        var spike = new THREE.Mesh(
          new THREE.ConeGeometry(0.06, 0.35, 5),
          new THREE.MeshBasicMaterial({ color: anemCols[i % anemCols.length] })
        );
        var ang = (t / 5) * Math.PI * 2;
        spike.position.set(p[0] + Math.cos(ang) * p[2] * 0.6, p[2] * 1.1, p[1] + Math.sin(ang) * p[2] * 0.6);
        spike.rotation.z = Math.cos(ang) * 0.4;
        spike.rotation.x = -Math.sin(ang) * 0.4;
        g.add(spike);
      }
    });

    // bubbles: small pale spheres drifting up at the back (static meshes;
    // the capture is a frozen frame, so they read as a bubble column)
    [[-6, 2, -10], [-4.5, 3.5, -10.5], [-5.2, 5, -10], [5, 2.5, -10], [6.5, 4, -10.5], [5.8, 5.5, -10], [0, 3, -11], [1.5, 4.5, -11]].forEach(function (p) {
      var b = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0xc8f2ff, transparent: true, opacity: 0.7 })
      );
      b.position.set(p[0], p[1], p[2]);
      g.add(b);
    });

    // reef arch: two coral pillars + a beam, framing the middle (open
    // underneath — the fighters stay visible). Lowered (beam 4.6, not
    // 5.3) for the same reason as the pier: the sign hangs BELOW the
    // callout band now.
    var archMat = new THREE.MeshStandardMaterial({ color: 0xc85a4a, roughness: 0.8, flatShading: true });
    [-3.4, 3.4].forEach(function (x) {
      var post = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 4.6, 8), archMat);
      post.position.set(x, 2.3, -11);
      g.add(post);
    });
    var beam = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.4, 0.4), archMat);
    beam.position.set(0, 4.6, -11);
    g.add(beam);

    // TIDEFALL sign: a riveted plate hanging from the arch beam — brands
    // the reef and fills the empty dusk sky above the arch. Mounted at
    // y 3.3 (not 5.9): below the callout band, above the fighters' heads,
    // so the title reads whole instead of fighting the callouts.
    var mSignBack = new THREE.Mesh(
      new THREE.BoxGeometry(7.9, 1.75, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x0a1e2a, roughness: 0.85, flatShading: true })
    );
    mSignBack.position.set(0, 3.3, -10.75);
    g.add(mSignBack);
    var mSign = new THREE.Mesh(
      new THREE.PlaneGeometry(7.5, 1.6),
      new THREE.MeshBasicMaterial({ map: titleSignTexture('#0e2a3a', 'rgba(47,216,196,0.4)') })
    );
    mSign.position.set(0, 3.3, -10.67);
    g.add(mSign);

    // lights: dusk directional (cool teal, dimmer than the pier sun),
    // deep-teal hemisphere, and a big aqua bioluminescent point light
    // over the arena so the fighters stay bright against the dusk
    var sun = new THREE.DirectionalLight(0x7fd4c8, 1.2);
    sun.position.set(5, 9, 6);
    g.add(sun);
    var hemi = new THREE.HemisphereLight(0x2a8a8a, 0x1a3a4a, 1.2);
    g.add(hemi);
    var reefLight = new THREE.PointLight(0x2fd8c4, 45, 20, 1.5);
    reefLight.position.set(0, 4.2, -6);
    g.add(reefLight);
    var fillLight = new THREE.PointLight(0x8b7fd9, 18, 14, 1.6);
    fillLight.position.set(0, 3, 3);
    g.add(fillLight);

    return { group: g, fogColor: 0x14586a, fogNear: 24, fogFar: 52 };
  }

  window.EMBER.stage = { buildStagePier, buildStageReef };
})();
