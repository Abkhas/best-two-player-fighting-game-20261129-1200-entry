// EMBERFALL — stage.js. The Foundry Courtyard at golden hour: bright, warm,
// the world dominating the frame. Stone floor, brick back wall, furnace glow,
// anvils, hanging chains, molten channel, bright sky dome.
(function () {
  'use strict';
  var U = window.EMBER.util;

  function buildStage(scene) {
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
    scene.add(sky);

    // floor
    var floor = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 30),
      new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.9, metalness: 0.05, flatShading: true })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -4);
    floor.receiveShadow = true;
    scene.add(floor);

    // centre arena ring: a darker stone circle marking the fighting ground
    var ring = new THREE.Mesh(
      new THREE.RingGeometry(3.1, 3.45, 48),
      new THREE.MeshBasicMaterial({ color: 0x8a5f36, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.015, 0);
    scene.add(ring);
    var ringInner = new THREE.Mesh(
      new THREE.RingGeometry(1.4, 1.5, 40),
      new THREE.MeshBasicMaterial({ color: 0x8a5f36, transparent: true, opacity: 0.4, side: THREE.DoubleSide })
    );
    ringInner.rotation.x = -Math.PI / 2;
    ringInner.position.set(0, 0.015, 0);
    scene.add(ringInner);

    // back wall (low enough that the bright sky shows above it)
    var wall = new THREE.Mesh(
      new THREE.BoxGeometry(46, 8, 1.2),
      new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.95, metalness: 0, flatShading: true })
    );
    wall.position.set(0, 4, -12);
    scene.add(wall);

    // side pillars
    var pillarMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.9, flatShading: true });
    [-14, 14].forEach(function (x) {
      var p = new THREE.Mesh(new THREE.BoxGeometry(2.2, 8, 2.2), pillarMat);
      p.position.set(x, 4, -10.5);
      scene.add(p);
      var cap = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.8, 2.8), pillarMat);
      cap.position.set(x, 8.2, -10.5);
      scene.add(cap);
    });

    // furnace arch (centre back): recessed glowing mouth with a stone frame
    var furnace = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 4.6, 1.6),
      new THREE.MeshStandardMaterial({ color: 0x4a3423, roughness: 0.9, flatShading: true })
    );
    furnace.position.set(0, 2.3, -11.2);
    scene.add(furnace);
    var mouth = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.0),
      new THREE.MeshBasicMaterial({ map: U.furnaceTexture() })
    );
    mouth.position.set(0, 1.7, -10.35);
    scene.add(mouth);
    // arch stones framing the mouth
    var archTop = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.7, 1.8),
      new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.9, flatShading: true })
    );
    archTop.position.set(0, 3.0, -11.2);
    scene.add(archTop);
    [-1.55, 1.55].forEach(function (x) {
      var jamb = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, 2.4, 1.8),
        new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.9, flatShading: true })
      );
      jamb.position.set(x, 1.2, -11.2);
      scene.add(jamb);
    });

    // molten channel: emissive strip across the floor in front of the wall
    var channel = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 1.6),
      new THREE.MeshBasicMaterial({ color: 0xff7a10 })
    );
    channel.rotation.x = -Math.PI / 2;
    channel.position.set(0, 0.03, -5.8);
    scene.add(channel);
    var channelCrust = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 0.22),
      new THREE.MeshBasicMaterial({ color: 0x4a2410 })
    );
    channelCrust.rotation.x = -Math.PI / 2;
    channelCrust.position.set(0, 0.035, -4.95);
    scene.add(channelCrust);

    // anvils (left and right) — light iron so they read, not black blobs
    function anvil(x, z, s) {
      var g = new THREE.Group();
      var iron = new THREE.MeshStandardMaterial({ color: 0x6a625a, roughness: 0.5, metalness: 0.25, flatShading: true });
      var base = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), iron);
      base.position.y = 0.25; g.add(base);
      var waist = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.35, 0.3), iron);
      waist.position.y = 0.65; g.add(waist);
      var top = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.28, 0.42), iron);
      top.position.y = 0.95; g.add(top);
      var horn = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.55, 8), iron);
      horn.rotation.z = -Math.PI / 2; horn.position.set(0.8, 0.95, 0); g.add(horn);
      g.position.set(x, 0, z); g.scale.setScalar(s);
      g.rotation.y = x < 0 ? 0.5 : -0.5;
      scene.add(g);
      return g;
    }
    anvil(-6.5, -6.0, 1.15);
    anvil(7.2, -6.4, 0.95);

    // hanging chains from the top
    var chainMat = new THREE.MeshStandardMaterial({ color: 0x4a4238, roughness: 0.5, metalness: 0.3, flatShading: true });
    [-9, -3.5, 4, 9.5].forEach(function (x, i) {
      var len = 2.2 + (i % 2) * 1.1;
      var chain = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, len, 6), chainMat);
      chain.position.set(x, 8 - len / 2, -9.6);
      scene.add(chain);
      var hook = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.07, 6, 12), chainMat);
      hook.position.set(x, 8 - len - 0.2, -9.6);
      scene.add(hook);
    });

    // scattered props: ingot stacks and a barrel
    var ingotMat = new THREE.MeshStandardMaterial({ color: 0xc8933a, roughness: 0.45, metalness: 0.3, flatShading: true });
    function ingots(x, z) {
      var g = new THREE.Group();
      for (var r = 0; r < 2; r++) for (var c = 0; c < 3 - r; c++) {
        var b = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.18, 0.28), ingotMat);
        b.position.set(c * 0.6 - (2 - r) * 0.3 + r * 0.3, 0.1 + r * 0.2, 0);
        g.add(b);
      }
      g.position.set(x, 0, z); scene.add(g);
    }
    ingots(-10.5, -5.2);
    ingots(11, -4.6);
    var barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.6, 1.1, 12),
      new THREE.MeshStandardMaterial({ color: 0x7a5230, roughness: 0.85, flatShading: true })
    );
    barrel.position.set(-11.5, 0.55, -2.5);
    scene.add(barrel);

    // warm sun + hemisphere light (bright, never dark)
    var sun = new THREE.DirectionalLight(0xffe0b0, 2.6);
    sun.position.set(-6, 10, 7);
    scene.add(sun);
    var hemi = new THREE.HemisphereLight(0xffe6bb, 0x8a5a34, 1.35);
    scene.add(hemi);
    var furnaceLight = new THREE.PointLight(0xff7a18, 30, 18, 1.6);
    furnaceLight.position.set(0, 2.5, -9.2);
    scene.add(furnaceLight);

    scene.fog = new THREE.Fog(0xffcf90, 26, 55);

    return { sun: sun, furnaceLight: furnaceLight };
  }

  window.EMBER.stage = { buildStage };
})();
