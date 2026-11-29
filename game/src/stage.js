// EMBERFALL — stage.js. Two arenas, each built into its own Group so the
// game can switch stages without rebuilding the scene:
//  - FOUNDRY COURTYARD (foundry): golden hour, stone floor, brick wall,
//    furnace glow, anvils, hanging chains, molten channel, bright sky.
//  - LANTERN LANE (market): night-market lane at dusk — deep purple sky,
//    dark wood-plank floor, market stalls with striped awnings, paper
//    lanterns, string lights. A different place at a glance: different
//    palette, different background, different floor — but the fighters
//    stay lit and readable (warm lantern light, HUD untouched).
(function () {
  'use strict';
  var U = window.EMBER.util;

  // EMBERFALL title sign: a canvas texture — the game's name painted in
  // fiery gradient letters on a dark plate, with a riveted gold frame.
  // Just the name, no subtitle: the sign must read at a glance, and the
  // stage name already shows in the select screen's stage buttons.
  // (Khase's eye-check, 29 Nov: "fill the empty space with the
  // EMBERFALL title/logo".)
  function titleSignTexture(plate, glow) {
    return U.makeTexture(1024, 224, function (ctx, w, h) {
      ctx.fillStyle = plate; ctx.fillRect(0, 0, w, h);
      // warm radial glow behind the letters
      var g = ctx.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, 480);
      g.addColorStop(0, glow); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      // riveted frame
      ctx.strokeStyle = '#c8933a'; ctx.lineWidth = 6;
      ctx.strokeRect(14, 14, w - 28, h - 28);
      ctx.fillStyle = '#e8b83a';
      [[34, 34], [w - 34, 34], [34, h - 34], [w - 34, h - 34]].forEach(function (p) {
        ctx.beginPath(); ctx.arc(p[0], p[1], 8, 0, Math.PI * 2); ctx.fill();
      });
      // title: fiery gradient, heavy display face, dark outline + glow,
      // centred on the plate so it sits in the clear band between the
      // health bars and the fight callout
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = "900 128px 'Arial Black', 'Impact', 'Noto Sans Display', 'DejaVu Sans', sans-serif";
      try { ctx.letterSpacing = '10px'; } catch (e) { /* older canvas */ }
      ctx.shadowColor = 'rgba(255,140,30,0.9)'; ctx.shadowBlur = 26;
      var fg = ctx.createLinearGradient(0, 42, 0, 182);
      fg.addColorStop(0, '#fff3a0'); fg.addColorStop(0.45, '#ffd23e');
      fg.addColorStop(0.75, '#ff7a10'); fg.addColorStop(1, '#ff3b1f');
      ctx.fillStyle = fg;
      ctx.strokeStyle = '#1a0d05'; ctx.lineWidth = 8;
      ctx.strokeText('EMBERFALL', w / 2, 112);
      ctx.fillText('EMBERFALL', w / 2, 112);
    }, 7);
  }

  function buildStage() {
    var g = new THREE.Group();
    var stoneTex = U.stoneTexture(41);
    stoneTex.wrapS = stoneTex.wrapT = THREE.RepeatWrapping;
    stoneTex.repeat.set(10, 7);
    var brickTex = U.brickTexture(43);
    brickTex.wrapS = brickTex.wrapT = THREE.RepeatWrapping;
    brickTex.repeat.set(5, 2);

    // sky dome (bright golden-hour gradient)
    var sky = new THREE.Mesh(
      new THREE.SphereGeometry(60, 24, 16),
      new THREE.MeshBasicMaterial({ map: U.skyTexture(), side: THREE.BackSide, fog: false })
    );
    g.add(sky);

    // floor
    var floor = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 30),
      new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.9, metalness: 0.05, flatShading: true })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -4);
    floor.receiveShadow = true;
    g.add(floor);

    // centre arena ring: a darker stone circle marking the fighting ground
    var ring = new THREE.Mesh(
      new THREE.RingGeometry(3.1, 3.45, 48),
      new THREE.MeshBasicMaterial({ color: 0x8a5f36, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.015, 0);
    g.add(ring);
    var ringInner = new THREE.Mesh(
      new THREE.RingGeometry(1.4, 1.5, 40),
      new THREE.MeshBasicMaterial({ color: 0x8a5f36, transparent: true, opacity: 0.4, side: THREE.DoubleSide })
    );
    ringInner.rotation.x = -Math.PI / 2;
    ringInner.position.set(0, 0.015, 0);
    g.add(ringInner);

    // back wall (low enough that the bright sky shows above it)
    var wall = new THREE.Mesh(
      new THREE.BoxGeometry(46, 8, 1.2),
      new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.95, metalness: 0, flatShading: true })
    );
    wall.position.set(0, 4, -12);
    g.add(wall);

    // side pillars
    var pillarMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.9, flatShading: true });
    [-14, 14].forEach(function (x) {
      var p = new THREE.Mesh(new THREE.BoxGeometry(2.2, 8, 2.2), pillarMat);
      p.position.set(x, 4, -10.5);
      g.add(p);
      var cap = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.8, 2.8), pillarMat);
      cap.position.set(x, 8.2, -10.5);
      g.add(cap);
    });

    // furnace arch (centre back): recessed glowing mouth with a stone frame
    var furnace = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 4.6, 1.6),
      new THREE.MeshStandardMaterial({ color: 0x4a3423, roughness: 0.9, flatShading: true })
    );
    furnace.position.set(0, 2.3, -11.2);
    g.add(furnace);
    var mouth = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.0),
      new THREE.MeshBasicMaterial({ map: U.furnaceTexture() })
    );
    mouth.position.set(0, 1.7, -10.35);
    g.add(mouth);
    // arch stones framing the mouth
    var archTop = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.7, 1.8),
      new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.9, flatShading: true })
    );
    archTop.position.set(0, 3.0, -11.2);
    g.add(archTop);
    [-1.55, 1.55].forEach(function (x) {
      var jamb = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, 2.4, 1.8),
        new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.9, flatShading: true })
      );
      jamb.position.set(x, 1.2, -11.2);
      g.add(jamb);
    });

    // EMBERFALL sign: a riveted iron plate on the brick wall above the
    // furnace arch — brands the foundry and fills the empty wall above
    // the action. Mounted at y 6.0 so the title sits in the clear band
    // between the health bars and the fight callout, not behind either.
    var signBack = new THREE.Mesh(
      new THREE.BoxGeometry(8.9, 2.0, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x1e140c, roughness: 0.7, metalness: 0.3, flatShading: true })
    );
    signBack.position.set(0, 6.0, -11.32);
    g.add(signBack);
    var sign = new THREE.Mesh(
      new THREE.PlaneGeometry(8.5, 1.85),
      new THREE.MeshBasicMaterial({ map: titleSignTexture('#2a1e14', 'rgba(255,122,16,0.35)') })
    );
    sign.position.set(0, 6.0, -11.24);
    g.add(sign);

    // molten channel: emissive strip across the floor in front of the wall
    var channel = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 1.6),
      new THREE.MeshBasicMaterial({ color: 0xff7a10 })
    );
    channel.rotation.x = -Math.PI / 2;
    channel.position.set(0, 0.03, -5.8);
    g.add(channel);
    var channelCrust = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 0.22),
      new THREE.MeshBasicMaterial({ color: 0x4a2410 })
    );
    channelCrust.rotation.x = -Math.PI / 2;
    channelCrust.position.set(0, 0.035, -4.95);
    g.add(channelCrust);

    // anvils (left and right) — light iron so they read, not black blobs
    function anvil(x, z, s) {
      var ag = new THREE.Group();
      var iron = new THREE.MeshStandardMaterial({ color: 0x6a625a, roughness: 0.5, metalness: 0.25, flatShading: true });
      var base = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), iron);
      base.position.y = 0.25; ag.add(base);
      var waist = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.35, 0.3), iron);
      waist.position.y = 0.65; ag.add(waist);
      var top = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.28, 0.42), iron);
      top.position.y = 0.95; ag.add(top);
      var horn = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.55, 8), iron);
      horn.rotation.z = -Math.PI / 2; horn.position.set(0.8, 0.95, 0); ag.add(horn);
      ag.position.set(x, 0, z); ag.scale.setScalar(s);
      ag.rotation.y = x < 0 ? 0.5 : -0.5;
      g.add(ag);
      return ag;
    }
    anvil(-6.5, -6.0, 1.15);
    anvil(7.2, -6.4, 0.95);

    // hanging chains from the top
    var chainMat = new THREE.MeshStandardMaterial({ color: 0x4a4238, roughness: 0.5, metalness: 0.3, flatShading: true });
    [-9, -3.5, 4, 9.5].forEach(function (x, i) {
      var len = 2.2 + (i % 2) * 1.1;
      var chain = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, len, 6), chainMat);
      chain.position.set(x, 8 - len / 2, -9.6);
      g.add(chain);
      var hook = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.07, 6, 12), chainMat);
      hook.position.set(x, 8 - len - 0.2, -9.6);
      g.add(hook);
    });

    // scattered props: ingot stacks and a barrel
    var ingotMat = new THREE.MeshStandardMaterial({ color: 0xc8933a, roughness: 0.45, metalness: 0.3, flatShading: true });
    function ingots(x, z) {
      var ig = new THREE.Group();
      for (var r = 0; r < 2; r++) for (var c = 0; c < 3 - r; c++) {
        var b = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.18, 0.28), ingotMat);
        b.position.set(c * 0.6 - (2 - r) * 0.3 + r * 0.3, 0.1 + r * 0.2, 0);
        ig.add(b);
      }
      ig.position.set(x, 0, z); g.add(ig);
    }
    ingots(-10.5, -5.2);
    ingots(11, -4.6);
    var barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.6, 1.1, 12),
      new THREE.MeshStandardMaterial({ color: 0x7a5230, roughness: 0.85, flatShading: true })
    );
    barrel.position.set(-11.5, 0.55, -2.5);
    g.add(barrel);

    // warm sun + hemisphere light (bright, never dark)
    var sun = new THREE.DirectionalLight(0xffe0b0, 2.6);
    sun.position.set(-6, 10, 7);
    g.add(sun);
    var hemi = new THREE.HemisphereLight(0xffe6bb, 0x8a5a34, 1.35);
    g.add(hemi);
    var furnaceLight = new THREE.PointLight(0xff7a18, 30, 18, 1.6);
    furnaceLight.position.set(0, 2.5, -9.2);
    g.add(furnaceLight);

    return { group: g, fogColor: 0xffcf90, fogNear: 26, fogFar: 55 };
  }

  // ---------------- LANTERN LANE (night market) ----------------
  function buildStageMarket() {
    var g = new THREE.Group();
    var plankTex = U.plankTexture(53);
    plankTex.wrapS = plankTex.wrapT = THREE.RepeatWrapping;
    plankTex.repeat.set(8, 6);

    // dusk sky dome (deep purple -> warm orange horizon)
    var sky = new THREE.Mesh(
      new THREE.SphereGeometry(60, 24, 16),
      new THREE.MeshBasicMaterial({ map: U.marketSkyTexture(), side: THREE.BackSide, fog: false })
    );
    g.add(sky);

    // floor: dark wood planks, running along the lane
    var floor = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 30),
      new THREE.MeshStandardMaterial({ map: plankTex, roughness: 0.85, metalness: 0.05, flatShading: true })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -4);
    floor.receiveShadow = true;
    g.add(floor);

    // centre arena ring: a warm red circle marking the fighting ground
    var ring = new THREE.Mesh(
      new THREE.RingGeometry(3.1, 3.45, 48),
      new THREE.MeshBasicMaterial({ color: 0xc23a2a, transparent: true, opacity: 0.6, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.015, 0);
    g.add(ring);
    var ringInner = new THREE.Mesh(
      new THREE.RingGeometry(1.4, 1.5, 40),
      new THREE.MeshBasicMaterial({ color: 0xc23a2a, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
    );
    ringInner.rotation.x = -Math.PI / 2;
    ringInner.position.set(0, 0.015, 0);
    g.add(ringInner);

    // back row: market stalls with striped awnings (left and right of the
    // centre arch, so the centre stays open and the fighters read)
    var awningRed = new THREE.MeshStandardMaterial({ color: 0xc23a2a, roughness: 0.9, flatShading: true });
    var awningCream = new THREE.MeshStandardMaterial({ color: 0xf2e2b8, roughness: 0.9, flatShading: true });
    var woodDark = new THREE.MeshStandardMaterial({ color: 0x4a2c16, roughness: 0.9, flatShading: true });
    function stall(x, z, flip) {
      var sg = new THREE.Group();
      // counter
      var counter = new THREE.Mesh(new THREE.BoxGeometry(5.4, 1.1, 1.6), woodDark);
      counter.position.y = 0.55; sg.add(counter);
      // goods on the counter: jars, fruit crates, folded cloth — small
      // bright boxes so the stall reads as a shop, not a wall
      var goods = [0xd95a2a, 0x7ab83a, 0xe8b83a, 0x4a7ab8, 0xc23a7a];
      for (var i = 0; i < 5; i++) {
        var jar = new THREE.Mesh(
          new THREE.BoxGeometry(0.55, 0.5 + (i % 2) * 0.25, 0.55),
          new THREE.MeshStandardMaterial({ color: goods[i], roughness: 0.8, flatShading: true })
        );
        jar.position.set(-2.1 + i * 1.05, 1.35 + (i % 2) * 0.12, 0);
        sg.add(jar);
      }
      // striped awning: alternating red/cream slats, tilted toward the lane
      for (var s = 0; s < 6; s++) {
        var slat = new THREE.Mesh(
          new THREE.BoxGeometry(0.95, 0.08, 2.2),
          s % 2 === 0 ? awningRed : awningCream
        );
        slat.position.set(-2.4 + s * 0.96, 2.6, 0.5);
        slat.rotation.x = 0.35;
        sg.add(slat);
      }
      // posts
      [-2.6, 2.6].forEach(function (px) {
        var post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.6, 0.18), woodDark);
        post.position.set(px, 1.3, 1.2); sg.add(post);
      });
      sg.position.set(x, 0, z);
      sg.rotation.y = flip ? 0.15 : -0.15;
      g.add(sg);
      return sg;
    }
    stall(-8.5, -10.5, false);
    stall(8.5, -10.5, true);

    // centre arch: two posts + a beam with hanging lanterns, framing the
    // middle of the lane (open underneath — the fighters stay visible)
    var archMat = new THREE.MeshStandardMaterial({ color: 0x5a2a1a, roughness: 0.85, flatShading: true });
    [-3.4, 3.4].forEach(function (x) {
      var post = new THREE.Mesh(new THREE.BoxGeometry(0.35, 5.2, 0.35), archMat);
      post.position.set(x, 2.6, -11);
      g.add(post);
    });
    var beam = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.4, 0.4), archMat);
    beam.position.set(0, 5.3, -11);
    g.add(beam);

    // EMBERFALL banner: a wooden market sign mounted on the arch beam —
    // brands the lane and fills the empty dusk sky above the arch.
    // Mounted at y 5.9 so its title sits between the health bars and the
    // fight callout, not behind either.
    var mSignBack = new THREE.Mesh(
      new THREE.BoxGeometry(7.9, 1.75, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x2a1a0c, roughness: 0.85, flatShading: true })
    );
    mSignBack.position.set(0, 5.9, -10.75);
    g.add(mSignBack);
    var mSign = new THREE.Mesh(
      new THREE.PlaneGeometry(7.5, 1.6),
      new THREE.MeshBasicMaterial({ map: titleSignTexture('#3a2410', 'rgba(255,176,32,0.4)') })
    );
    mSign.position.set(0, 5.9, -10.67);
    g.add(mSign);

    // paper lanterns: glowing spheres (warm red/orange), hung from the arch
    // beam, the stalls, and two side poles — the market's light source
    var lanternCols = [0xff5a2a, 0xffb020, 0xff3a3a, 0xff8a3d];
    function lantern(x, y, z, r, ci) {
      var lg = new THREE.Group();
      var bulb = new THREE.Mesh(
        new THREE.SphereGeometry(r, 12, 10),
        new THREE.MeshBasicMaterial({ color: lanternCols[ci % lanternCols.length] })
      );
      lg.add(bulb);
      var capT = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.45, r * 0.55, 0.12, 8),
        new THREE.MeshStandardMaterial({ color: 0x3a2410, roughness: 0.8 }));
      capT.position.y = r * 0.95; lg.add(capT);
      var capB = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.45, 0.12, 8),
        new THREE.MeshStandardMaterial({ color: 0x3a2410, roughness: 0.8 }));
      capB.position.y = -r * 0.95; lg.add(capB);
      // the string it hangs from
      var str = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 4),
        new THREE.MeshBasicMaterial({ color: 0x2a1a10 }));
      str.position.y = r + 0.45; lg.add(str);
      lg.position.set(x, y, z);
      g.add(lg);
      return lg;
    }
    lantern(-2.2, 4.4, -10.8, 0.42, 0);
    lantern(0, 4.1, -10.8, 0.5, 1);
    lantern(2.2, 4.4, -10.8, 0.42, 2);
    lantern(-8.5, 3.6, -9.6, 0.38, 3);
    lantern(8.5, 3.6, -9.6, 0.38, 1);
    lantern(-12.5, 3.2, -8, 0.45, 2);
    lantern(12.5, 3.2, -8, 0.45, 0);

    // string lights across the top of the lane: a sagging line of small
    // glowing dots (warm gold), two strands
    function stringLights(z, y0, sag) {
      for (var i = 0; i <= 16; i++) {
        var t = i / 16;
        var x = -13 + t * 26;
        var y = y0 - Math.sin(t * Math.PI) * sag;
        var dot = new THREE.Mesh(
          new THREE.SphereGeometry(0.09, 6, 4),
          new THREE.MeshBasicMaterial({ color: 0xffd23e })
        );
        dot.position.set(x, y, z);
        g.add(dot);
      }
    }
    stringLights(-6, 7.2, 1.4);
    stringLights(-9.5, 7.6, 1.2);

    // crates + a barrel at the lane edges (props, never centre)
    function crate(x, z, s) {
      var c = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.9, 0.9),
        new THREE.MeshStandardMaterial({ color: 0x6a4526, roughness: 0.9, flatShading: true })
      );
      c.position.set(x, 0.45, z); c.scale.setScalar(s); c.rotation.y = 0.4;
      g.add(c);
    }
    crate(-11.5, -4.5, 1);
    crate(-11.5, -3.4, 0.7);
    crate(11.8, -4.8, 1.1);
    var barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.6, 1.1, 12),
      new THREE.MeshStandardMaterial({ color: 0x5a3a1a, roughness: 0.85, flatShading: true })
    );
    barrel.position.set(12.2, 0.55, -2.2);
    g.add(barrel);

    // lights: dusk directional (cool violet, dimmer than the foundry sun),
    // warm hemisphere, and a big warm lantern point light over the arena so
    // the fighters stay bright against the dusk
    var sun = new THREE.DirectionalLight(0xb090e0, 1.1);
    sun.position.set(5, 9, 6);
    g.add(sun);
    var hemi = new THREE.HemisphereLight(0x8a5a9a, 0x3a2418, 1.15);
    g.add(hemi);
    var lanternLight = new THREE.PointLight(0xff8a3d, 45, 20, 1.5);
    lanternLight.position.set(0, 4.2, -6);
    g.add(lanternLight);
    var fillLight = new THREE.PointLight(0xffb020, 18, 14, 1.6);
    fillLight.position.set(0, 3, 3);
    g.add(fillLight);

    return { group: g, fogColor: 0x4a2a4a, fogNear: 24, fogFar: 52 };
  }

  window.EMBER.stage = { buildStage, buildStageMarket };
})();
