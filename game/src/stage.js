// RUINBLOOM — stage.js. Two arenas, each built into its own Group so the
// game can switch stages without rebuilding the scene:
//  - TEMPLE COURTYARD (temple): a ruined temple courtyard at day — clear
//    warm stone slabs, a GIANT STONE SUN-DISC on the back wall (the single
//    compositional anchor), a shaft of sunlight, vines, broken columns.
//    The background stays dark jungle green and quiet behind the fighters.
//  - SUNKEN SHRINE (shrine): the same temple at dusk — darker mossy
//    stone, the sun-disc half-lit and glowing, fireflies, a still pool.
//    Darker than the courtyard but the fighters stay lit and readable.
//  NO title sign on either stage — a stage sign fought the sprites
//  and the callouts in every TIDEFALL gate. The title reads on the menu, the
//  select screen and the winner screen (DOM), never on the 3D stage.
(function () {
  'use strict';
  var U = window.EMBER.util;

  // ---------------- TEMPLE COURTYARD (day) ----------------
  function buildStageTemple() {
    var g = new THREE.Group();
    var floorTex = U.templeFloorTexture(41);
    floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
    floorTex.repeat.set(10, 7);

    // jungle day sky dome: deep green above, warm gold at the horizon
    var sky = new THREE.Mesh(
      new THREE.SphereGeometry(60, 24, 16),
      new THREE.MeshBasicMaterial({ map: U.jungleSkyTexture(), side: THREE.BackSide, fog: false })
    );
    g.add(sky);

    // floor: clear warm stone slabs — light, so every fighter pops
    var floor = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 30),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.9, metalness: 0.05, flatShading: true })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -4);
    floor.receiveShadow = true;
    g.add(floor);

    // centre arena ring: a sun-gold circle marking the fighting ground
    var ring = new THREE.Mesh(
      new THREE.RingGeometry(3.1, 3.45, 48),
      new THREE.MeshBasicMaterial({ color: 0xffd23e, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.015, 0);
    g.add(ring);
    var ringInner = new THREE.Mesh(
      new THREE.RingGeometry(1.4, 1.5, 40),
      new THREE.MeshBasicMaterial({ color: 0xffd23e, transparent: true, opacity: 0.4, side: THREE.DoubleSide })
    );
    ringInner.rotation.x = -Math.PI / 2;
    ringInner.position.set(0, 0.015, 0);
    g.add(ringInner);

    // THE SUN-DISC: a giant stone disc on the back wall, centred, high —
    // the single compositional anchor (the kangager moon / el-net moon
    // device: one monumental image, not a busy scene). A thick stone
    // cylinder with the carved sun face, gold-rimmed, mounted on the wall
    // at y 5.2 so it hangs ABOVE the fighters' heads and BELOW nothing —
    // it never overlaps the fighters (they top out ~2.2) or the callout
    // band (the DOM callout sits at the top of the screen, the disc is
    // 3D, far behind). No text on it — it is an image, not a sign.
    var discTex = U.sunDiscTexture(7);
    var disc = new THREE.Mesh(
      new THREE.CylinderGeometry(3.4, 3.4, 0.5, 32),
      new THREE.MeshStandardMaterial({ map: discTex, roughness: 0.8, metalness: 0.05, flatShading: true })
    );
    disc.rotation.x = Math.PI / 2;
    disc.position.set(0, 5.4, -13);
    g.add(disc);
    // gold rim around the disc
    var rim = new THREE.Mesh(
      new THREE.TorusGeometry(3.4, 0.14, 8, 48),
      new THREE.MeshStandardMaterial({ color: 0xc8841a, roughness: 0.5, metalness: 0.4, flatShading: true })
    );
    rim.position.set(0, 5.4, -12.7);
    g.add(rim);

    // back wall: low mossy stone blocks under the disc, so the disc does
    // not float on sky — the wall runs the full width, low (2.2 high)
    var wallMat = new THREE.MeshStandardMaterial({ color: 0x8a6a42, roughness: 0.9, flatShading: true });
    var wall = new THREE.Mesh(new THREE.BoxGeometry(30, 2.2, 0.8), wallMat);
    wall.position.set(0, 1.1, -13.5);
    g.add(wall);
    // moss on the wall top
    var wallMoss = new THREE.Mesh(
      new THREE.BoxGeometry(30, 0.3, 0.9),
      new THREE.MeshStandardMaterial({ color: 0x3a6a2a, roughness: 0.95, flatShading: true })
    );
    wallMoss.position.set(0, 2.3, -13.5);
    g.add(wallMoss);

    // broken columns: stone cylinders at the sides, one toppled — the
    // temple's age, kept at the edges (never the centre)
    var colMat = new THREE.MeshStandardMaterial({ color: 0xa8845a, roughness: 0.85, flatShading: true });
    [[-11, -9, 3.2], [11, -9, 2.6], [-13, -4, 2.2], [13, -5, 3.6]].forEach(function (c) {
      var col = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.62, c[2], 10), colMat);
      col.position.set(c[0], c[2] / 2, c[1]);
      g.add(col);
      var cap = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.3, 1.3), colMat);
      cap.position.set(c[0], c[2] + 0.15, c[1]);
      g.add(cap);
    });
    // a toppled column lying on the floor, far left
    var fallen = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.55, 3.4, 10), colMat);
    fallen.rotation.z = Math.PI / 2; fallen.rotation.y = 0.3;
    fallen.position.set(-12.5, 0.5, -2);
    g.add(fallen);

    // vines: green hanging cylinders from the columns + wall, at the
    // sides and top — the jungle reclaiming the temple. Thin, dark green,
    // never in front of the fighters.
    var vineMat = new THREE.MeshStandardMaterial({ color: 0x2a5a22, roughness: 0.95, flatShading: true });
    [[-11, 3.2, -9], [-10.4, 2.6, -9], [11, 2.6, -9], [12.5, 3.0, -4], [-12.5, 2.4, -4], [6, 3.4, -13], [-6, 3.4, -13]].forEach(function (v) {
      var vine = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, v[1], 6), vineMat);
      vine.position.set(v[0], 4.6 - v[1] / 2, v[2]);
      g.add(vine);
      // a leaf cluster at the vine tip
      var leaf = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.5, 5), vineMat);
      leaf.position.set(v[0], 4.6 - v[1], v[2]);
      g.add(leaf);
    });

    // a shaft of sunlight: a translucent gold plane slanting down from
    // above the disc onto the arena — the temple's light, not a prop
    var shaft = new THREE.Mesh(
      new THREE.PlaneGeometry(7, 14),
      new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false })
    );
    shaft.position.set(1.5, 5, -6);
    shaft.rotation.set(0.5, 0, -0.35);
    g.add(shaft);

    // lights: warm day sun + green jungle hemisphere + a gold point light
    // over the arena so the fighters stay bright against the green
    var sun = new THREE.DirectionalLight(0xffe9a8, 2.6);
    sun.position.set(-6, 10, 7);
    g.add(sun);
    var hemi = new THREE.HemisphereLight(0xd8e8b0, 0x2a4a22, 1.3);
    g.add(hemi);
    var arenaLight = new THREE.PointLight(0xffd23e, 26, 18, 1.6);
    arenaLight.position.set(0, 3, 2);
    g.add(arenaLight);

    return { group: g, fogColor: 0x8aa85a, fogNear: 26, fogFar: 55 };
  }

  // ---------------- SUNKEN SHRINE (dusk) ----------------
  function buildStageShrine() {
    var g = new THREE.Group();
    var floorTex = U.shrineFloorTexture(53);
    floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
    floorTex.repeat.set(8, 6);

    // jungle dusk sky dome
    var sky = new THREE.Mesh(
      new THREE.SphereGeometry(60, 24, 16),
      new THREE.MeshBasicMaterial({ map: U.shrineSkyTexture(), side: THREE.BackSide, fog: false })
    );
    g.add(sky);

    // floor: darker mossy stone
    var floor = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 30),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.9, metalness: 0.05, flatShading: true })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -4);
    floor.receiveShadow = true;
    g.add(floor);

    // centre arena ring: a terracotta circle on the dusk floor
    var ring = new THREE.Mesh(
      new THREE.RingGeometry(3.1, 3.45, 48),
      new THREE.MeshBasicMaterial({ color: 0xff7a4a, transparent: true, opacity: 0.6, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.015, 0);
    g.add(ring);
    var ringInner = new THREE.Mesh(
      new THREE.RingGeometry(1.4, 1.5, 40),
      new THREE.MeshBasicMaterial({ color: 0xff7a4a, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
    );
    ringInner.rotation.x = -Math.PI / 2;
    ringInner.position.set(0, 0.015, 0);
    g.add(ringInner);

    // THE SUN-DISC, half-lit: the same disc, smaller and dimmer, glowing
    // gold at dusk — the anchor again, one monumental image
    var discTex = U.sunDiscTexture(19);
    var disc = new THREE.Mesh(
      new THREE.CylinderGeometry(2.8, 2.8, 0.5, 32),
      new THREE.MeshStandardMaterial({ map: discTex, roughness: 0.8, metalness: 0.05, flatShading: true, emissive: 0x664411, emissiveIntensity: 0.5 })
    );
    disc.rotation.x = Math.PI / 2;
    disc.position.set(0, 4.8, -13);
    g.add(disc);
    var rim = new THREE.Mesh(
      new THREE.TorusGeometry(2.8, 0.12, 8, 48),
      new THREE.MeshStandardMaterial({ color: 0xc8841a, roughness: 0.5, metalness: 0.4, flatShading: true, emissive: 0x664411, emissiveIntensity: 0.4 })
    );
    rim.position.set(0, 4.8, -12.7);
    g.add(rim);

    // back wall: darker mossy stone, lower than the courtyard's
    var wallMat = new THREE.MeshStandardMaterial({ color: 0x5a4a32, roughness: 0.9, flatShading: true });
    var wall = new THREE.Mesh(new THREE.BoxGeometry(30, 2.0, 0.8), wallMat);
    wall.position.set(0, 1.0, -13.5);
    g.add(wall);

    // a still pool at the back: a dark reflective plane behind the wall
    // line, catching the disc's gold — the shrine's water, never a play
    // surface (it sits behind the arena, at z -16)
    var pool = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 10),
      new THREE.MeshStandardMaterial({ color: 0x1a3a2a, roughness: 0.15, metalness: 0.4 })
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, -0.3, -18);
    g.add(pool);
    // gold glint on the pool: a pale strip where the disc's light hits
    var glint = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 1.2),
      new THREE.MeshBasicMaterial({ color: 0xffd23e, transparent: true, opacity: 0.35 })
    );
    glint.rotation.x = -Math.PI / 2;
    glint.position.set(0, -0.25, -16);
    g.add(glint);

    // fireflies: small gold dots drifting at the back (static meshes;
    // the capture is a frozen frame, so they read as a firefly field)
    [[-6, 2, -10], [-4.5, 3.5, -10.5], [-5.2, 5, -10], [5, 2.5, -10], [6.5, 4, -10.5], [5.8, 5.5, -10], [0, 3, -11], [1.5, 4.5, -11], [-2, 1.5, -9], [3, 1.8, -9.5]].forEach(function (p) {
      var b = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0xffe9a8 })
      );
      b.position.set(p[0], p[1], p[2]);
      g.add(b);
    });

    // broken columns, mossy and shorter than the courtyard's
    var colMat = new THREE.MeshStandardMaterial({ color: 0x6a5232, roughness: 0.9, flatShading: true });
    [[-11, -9, 2.4], [11, -9, 2.0], [-13, -4, 1.8], [13, -5, 2.6]].forEach(function (c) {
      var col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, c[2], 10), colMat);
      col.position.set(c[0], c[2] / 2, c[1]);
      g.add(col);
    });
    // vines, thicker at dusk
    var vineMat = new THREE.MeshStandardMaterial({ color: 0x1e4018, roughness: 0.95, flatShading: true });
    [[-11, 2.6, -9], [11, 2.2, -9], [6, 2.8, -13], [-6, 2.8, -13]].forEach(function (v) {
      var vine = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, v[1], 6), vineMat);
      vine.position.set(v[0], 4.0 - v[1] / 2, v[2]);
      g.add(vine);
    });

    // lights: dusk directional (warm gold, dimmer than the day sun),
    // deep-green hemisphere, and a big gold glow over the arena so the
    // fighters stay bright against the dusk
    var sun = new THREE.DirectionalLight(0xffd23e, 1.4);
    sun.position.set(5, 9, 6);
    g.add(sun);
    var hemi = new THREE.HemisphereLight(0x4a6a3a, 0x1a2a18, 1.2);
    g.add(hemi);
    var shrineLight = new THREE.PointLight(0xffd23e, 45, 20, 1.5);
    shrineLight.position.set(0, 4.2, -6);
    g.add(shrineLight);
    var fillLight = new THREE.PointLight(0xff7a4a, 18, 14, 1.6);
    fillLight.position.set(0, 3, 3);
    g.add(fillLight);

    return { group: g, fogColor: 0x2a3a22, fogNear: 24, fogFar: 52 };
  }

  window.EMBER.stage = { buildStageTemple, buildStageShrine };
})();
