// RUINBLOOM — util.js. Seeded RNG + canvas texture helpers. No
// Math.random in simulation code: every factory draws from the seeded RNG
// (mulberry32). All textures are RUINBLOOM's own: jungle green, sun-gold,
// bone white, terracotta — an overgrown temple, not a forge or a tide.
(function () {
  'use strict';

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  // Make a canvas texture from a painter function. The painter draws with
  // the seeded rng so textures are deterministic per seed.
  function makeTexture(w, h, painter, seed) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    var ctx = c.getContext('2d');
    var rng = mulberry32(seed || 1);
    painter(ctx, w, h, rng);
    var tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  // THORN vine: deep jungle green + darker vine streaks + pale leaf dots.
  // A hunter's hide is living vine, never flat.
  function thornTexture(seed) {
    return makeTexture(256, 256, function (ctx, w, h, rng) {
      ctx.fillStyle = '#2a5a22'; ctx.fillRect(0, 0, w, h);
      var vg = ctx.createLinearGradient(0, 0, 0, h);
      vg.addColorStop(0, 'rgba(180,230,140,0.2)');
      vg.addColorStop(0.6, 'rgba(180,230,140,0)');
      vg.addColorStop(1, 'rgba(10,40,10,0.3)');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
      // vine streaks: darker green lines running down the plate
      for (var i = 0; i < 42; i++) {
        var x = Math.floor(rng() * w);
        ctx.strokeStyle = rng() < 0.5 ? 'rgba(20,70,20,0.35)' : 'rgba(120,200,80,0.25)';
        ctx.lineWidth = 2 + rng() * 4;
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + (rng() - 0.5) * 30, h); ctx.stroke();
      }
      // leaf dots: small pale-green dots, the vine's new growth
      for (var p = 0; p < 36; p++) {
        var px = rng() * w, py = rng() * h, pr = 3 + rng() * 6;
        var pg = ctx.createRadialGradient(px, py, 0, px, py, pr);
        pg.addColorStop(0, 'rgba(200,240,170,0.9)');
        pg.addColorStop(1, 'rgba(200,240,170,0)');
        ctx.fillStyle = pg;
        ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
      }
      // gold thorn flecks: tiny sun-gold dots
      for (var g = 0; g < 22; g++) {
        var gx = rng() * w, gy = rng() * h, gr = 2 + rng() * 4;
        var gg = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
        gg.addColorStop(0, 'rgba(255,210,62,0.95)');
        gg.addColorStop(1, 'rgba(255,210,62,0)');
        ctx.fillStyle = gg;
        ctx.beginPath(); ctx.arc(gx, gy, gr, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(10,40,10,0.5)'; ctx.lineWidth = 10;
      ctx.strokeRect(0, 0, w, h);
    }, seed);
  }

  // IDOL stone: warm terracotta + darker cracks + moss flecks.
  // A guardian's hide is old temple stone, never flat.
  function idolTexture(seed) {
    return makeTexture(256, 256, function (ctx, w, h, rng) {
      ctx.fillStyle = '#b06038'; ctx.fillRect(0, 0, w, h);
      var vg = ctx.createLinearGradient(0, 0, 0, h);
      vg.addColorStop(0, 'rgba(255,200,150,0.22)');
      vg.addColorStop(0.6, 'rgba(255,200,150,0)');
      vg.addColorStop(1, 'rgba(60,25,10,0.3)');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
      // cracks: dark jagged lines across the stone
      for (var i = 0; i < 18; i++) {
        var cx = rng() * w, cy = rng() * h;
        ctx.strokeStyle = 'rgba(60,25,10,0.45)';
        ctx.lineWidth = 1 + rng() * 2;
        ctx.beginPath(); ctx.moveTo(cx, cy);
        ctx.lineTo(cx + (rng() - 0.5) * 80, cy + (rng() - 0.5) * 80);
        ctx.lineTo(cx + (rng() - 0.5) * 120, cy + (rng() - 0.5) * 120);
        ctx.stroke();
      }
      // moss flecks: small green patches in the cracks
      for (var m = 0; m < 40; m++) {
        var mx = rng() * w, my = rng() * h, mr = 3 + rng() * 7;
        var mg = ctx.createRadialGradient(mx, my, 0, mx, my, mr);
        mg.addColorStop(0, 'rgba(90,140,60,0.85)');
        mg.addColorStop(1, 'rgba(90,140,60,0)');
        ctx.fillStyle = mg;
        ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
      }
      // gold dust: tiny sun-gold dots in the stone
      for (var d = 0; d < 24; d++) {
        var dx = rng() * w, dy = rng() * h, dr = 2 + rng() * 4;
        var dg = ctx.createRadialGradient(dx, dy, 0, dx, dy, dr);
        dg.addColorStop(0, 'rgba(255,210,62,0.9)');
        dg.addColorStop(1, 'rgba(255,210,62,0)');
        ctx.fillStyle = dg;
        ctx.beginPath(); ctx.arc(dx, dy, dr, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(60,25,10,0.5)'; ctx.lineWidth = 10;
      ctx.strokeRect(0, 0, w, h);
    }, seed);
  }

  // BLOOM bone: bone-white base + leaf veins + terracotta flecks.
  // A shaman's robe is bleached bone with jungle, never flat.
  function bloomTexture(seed) {
    return makeTexture(256, 256, function (ctx, w, h, rng) {
      ctx.fillStyle = '#e8dcc0'; ctx.fillRect(0, 0, w, h);
      var vg = ctx.createLinearGradient(0, 0, 0, h);
      vg.addColorStop(0, 'rgba(255,255,240,0.3)');
      vg.addColorStop(1, 'rgba(90,60,30,0.3)');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
      // leaf veins: pale green curves across the bone
      for (var i = 0; i < 20; i++) {
        var y = Math.floor(rng() * h);
        ctx.strokeStyle = rng() < 0.5 ? 'rgba(80,140,50,0.3)' : 'rgba(120,80,40,0.25)';
        ctx.lineWidth = 1 + rng() * 3;
        ctx.beginPath(); ctx.moveTo(0, y);
        ctx.bezierCurveTo(w * 0.3, y + (rng() - 0.5) * 24, w * 0.7, y + (rng() - 0.5) * 24, w, y);
        ctx.stroke();
      }
      // terracotta flecks: small warm dots, the flower's pollen
      for (var f = 0; f < 48; f++) {
        var fx = rng() * w, fy = rng() * h, fr = 2 + rng() * 5;
        var fg = ctx.createRadialGradient(fx, fy, 0, fx, fy, fr);
        fg.addColorStop(0, 'rgba(255,122,74,0.85)');
        fg.addColorStop(1, 'rgba(255,122,74,0)');
        ctx.fillStyle = fg;
        ctx.beginPath(); ctx.arc(fx, fy, fr, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(90,60,30,0.5)'; ctx.lineWidth = 10;
      ctx.strokeRect(0, 0, w, h);
    }, seed);
  }

  // CLAW jaguar: sun-gold base + dark rosettes + pale belly gradient.
  // A jaguar's hide is spotted gold, never flat.
  function clawTexture(seed) {
    return makeTexture(256, 256, function (ctx, w, h, rng) {
      ctx.fillStyle = '#d8a018'; ctx.fillRect(0, 0, w, h);
      var vg = ctx.createLinearGradient(0, 0, 0, h);
      vg.addColorStop(0, 'rgba(255,230,140,0.25)');
      vg.addColorStop(1, 'rgba(60,35,10,0.32)');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
      // rosettes: dark rings with a gold centre, the jaguar's spots
      for (var i = 0; i < 26; i++) {
        var rx = rng() * w, ry = rng() * h, rr = 6 + rng() * 10;
        ctx.strokeStyle = 'rgba(58,36,16,0.7)';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(rx, ry, rr, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(255,210,62,0.5)';
        ctx.beginPath(); ctx.arc(rx, ry, rr * 0.45, 0, Math.PI * 2); ctx.fill();
      }
      // small solid spots between the rosettes
      for (var s = 0; s < 30; s++) {
        var sx = rng() * w, sy = rng() * h, sr = 2 + rng() * 4;
        ctx.fillStyle = 'rgba(58,36,16,0.6)';
        ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(58,36,16,0.5)'; ctx.lineWidth = 10;
      ctx.strokeRect(0, 0, w, h);
    }, seed);
  }

  // Temple courtyard floor: clear warm stone slabs — the fighters stand on
  // a clean, light floor so every fighter pops against it (the
  // TIDEFALL lesson: a dark busy floor sinks the fighters). Warm sandstone + darker
  // grout lines + moss in the cracks only.
  function templeFloorTexture(seed) {
    return makeTexture(512, 512, function (ctx, w, h, rng) {
      ctx.fillStyle = '#c8a878'; ctx.fillRect(0, 0, w, h);
      var slab = 128;
      for (var row = 0; row < h / slab; row++) {
        var off = (row % 2) * slab / 2;
        for (var col = -1; col < w / slab + 1; col++) {
          var shade = 0.9 + rng() * 0.2;
          ctx.fillStyle = 'rgb(' + Math.floor(200 * shade) + ',' + Math.floor(168 * shade) + ',' + Math.floor(120 * shade) + ')';
          ctx.fillRect(col * slab + off + 3, row * slab + 3, slab - 6, slab - 6);
          // wear speckle on each slab
          for (var p = 0; p < 24; p++) {
            ctx.fillStyle = rng() < 0.5 ? 'rgba(90,60,30,0.18)' : 'rgba(255,245,220,0.18)';
            ctx.fillRect(col * slab + off + 6 + rng() * (slab - 12), row * slab + 6 + rng() * (slab - 12), 3, 3);
          }
          // moss in one corner of some slabs
          if (rng() < 0.35) {
            ctx.fillStyle = 'rgba(80,140,50,0.25)';
            ctx.beginPath(); ctx.arc(col * slab + off + 18, row * slab + slab - 18, 14 + rng() * 10, 0, Math.PI * 2); ctx.fill();
          }
        }
      }
      ctx.strokeStyle = 'rgba(80,55,25,0.7)'; ctx.lineWidth = 4;
      for (var i = 0; i < h / slab + 1; i++) {
        ctx.beginPath(); ctx.moveTo(0, i * slab); ctx.lineTo(w, i * slab); ctx.stroke();
      }
    }, seed);
  }

  // Sunken shrine floor: darker mossy stone, the dusk stage.
  function shrineFloorTexture(seed) {
    return makeTexture(512, 512, function (ctx, w, h, rng) {
      ctx.fillStyle = '#6a5a42'; ctx.fillRect(0, 0, w, h);
      var slab = 128;
      for (var row = 0; row < h / slab; row++) {
        var off = (row % 2) * slab / 2;
        for (var col = -1; col < w / slab + 1; col++) {
          var shade = 0.85 + rng() * 0.25;
          ctx.fillStyle = 'rgb(' + Math.floor(106 * shade) + ',' + Math.floor(90 * shade) + ',' + Math.floor(66 * shade) + ')';
          ctx.fillRect(col * slab + off + 3, row * slab + 3, slab - 6, slab - 6);
          // heavy moss on the dusk floor
          if (rng() < 0.6) {
            ctx.fillStyle = 'rgba(60,110,40,0.35)';
            ctx.beginPath(); ctx.arc(col * slab + off + 20 + rng() * 60, row * slab + 20 + rng() * 60, 16 + rng() * 14, 0, Math.PI * 2); ctx.fill();
          }
          for (var p = 0; p < 20; p++) {
            ctx.fillStyle = rng() < 0.5 ? 'rgba(40,30,15,0.25)' : 'rgba(200,190,160,0.15)';
            ctx.fillRect(col * slab + off + 6 + rng() * (slab - 12), row * slab + 6 + rng() * (slab - 12), 3, 3);
          }
        }
      }
      ctx.strokeStyle = 'rgba(40,30,15,0.7)'; ctx.lineWidth = 4;
      for (var j = 0; j < h / slab + 1; j++) {
        ctx.beginPath(); ctx.moveTo(0, j * slab); ctx.lineTo(w, j * slab); ctx.stroke();
      }
    }, seed);
  }

  // Jungle day gradient for the temple sky dome: warm gold at the horizon,
  // deep green above — a sunlit jungle, not a blue sky.
  function jungleSkyTexture() {
    var c = document.createElement('canvas');
    c.width = 4; c.height = 256;
    var ctx = c.getContext('2d');
    var g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#1a3a1a');
    g.addColorStop(0.45, '#3a6a2a');
    g.addColorStop(0.75, '#c8a85a');
    g.addColorStop(1, '#ffe9a8');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 4, 256);
    var tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // Jungle dusk gradient for the sunken shrine sky dome.
  function shrineSkyTexture() {
    var c = document.createElement('canvas');
    c.width = 4; c.height = 256;
    var ctx = c.getContext('2d');
    var g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#0a1a0a');
    g.addColorStop(0.45, '#1a3a1e');
    g.addColorStop(0.75, '#5a6a2a');
    g.addColorStop(1, '#c8a85a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 4, 256);
    var tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // Sun-disc face: carved stone with a gold sun — the giant disc on the
  // temple wall. Concentric carved rings, ray notches around the rim, a
  // gold centre disc. Painted once per stage (seeded), drawn on a canvas.
  function sunDiscTexture(seed) {
    return makeTexture(512, 512, function (ctx, w, h, rng) {
      ctx.fillStyle = '#a8845a'; ctx.fillRect(0, 0, w, h);
      var cx = 256, cy = 256;
      // carved rings: darker stone circles
      [230, 200, 160, 120].forEach(function (r, i) {
        ctx.strokeStyle = i % 2 ? 'rgba(60,40,15,0.5)' : 'rgba(255,230,170,0.35)';
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      });
      // ray notches around the rim: short gold ticks
      for (var t = 0; t < 24; t++) {
        var a = (t / 24) * Math.PI * 2;
        ctx.strokeStyle = 'rgba(255,210,62,0.8)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 205, cy + Math.sin(a) * 205);
        ctx.lineTo(cx + Math.cos(a) * 232, cy + Math.sin(a) * 232);
        ctx.stroke();
      }
      // gold centre disc with a carved face: two eyes + a smile arc
      var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 110);
      g.addColorStop(0, '#ffe9a8');
      g.addColorStop(0.6, '#ffd23e');
      g.addColorStop(1, '#c8841a');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, cy, 110, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(60,40,15,0.8)';
      ctx.beginPath(); ctx.arc(cx - 38, cy - 20, 12, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + 38, cy - 20, 12, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(60,40,15,0.8)'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.arc(cx, cy + 10, 42, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
      // weathering speckle
      for (var p = 0; p < 300; p++) {
        ctx.fillStyle = rng() < 0.5 ? 'rgba(60,40,15,0.2)' : 'rgba(255,240,200,0.15)';
        ctx.fillRect(rng() * w, rng() * h, 3, 3);
      }
    }, seed);
  }

  // Leaf burst sprite (gold-green leaves + petals + pollen) — the hit
  // burst. No white core, no rays: a soft gold-green leaf cluster, a
  // crown of leaf/petal shapes arcing upward, and a thin gold ring. Under
  // additive blending it glows gold-green, never white.
  function burstTexture() {
    return makeTexture(128, 128, function (ctx, w, h) {
      ctx.clearRect(0, 0, w, h);
      var cx = 64, cy = 74;
      // gold ring: the burst's edge
      ctx.strokeStyle = 'rgba(255,210,62,0.85)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, 50, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(74,138,42,0.6)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, 38, 0, Math.PI * 2); ctx.stroke();
      // leaf crown: small leaf shapes arcing upward, gold and green
      var leaves = [
        [0, -46, 9, 0], [-14, -40, 7, 1], [14, -40, 7, 0], [-26, -28, 6, 1], [26, -28, 6, 0],
        [-36, -12, 5, 1], [36, -12, 5, 0], [-8, -52, 6, 0], [8, -52, 6, 1], [0, -30, 7, 1],
      ];
      leaves.forEach(function (d, i) {
        var dx = cx + d[0], dy = cy + d[1], dr = d[2];
        var col = d[3] ? '74,138,42' : '255,210,62';
        var dg = ctx.createRadialGradient(dx, dy, 0, dx, dy, dr);
        dg.addColorStop(0, 'rgba(' + col + ',0.95)');
        dg.addColorStop(1, 'rgba(' + col + ',0)');
        ctx.fillStyle = dg;
        ctx.beginPath(); ctx.arc(dx, dy, dr, 0, Math.PI * 2); ctx.fill();
      });
      // leaf cluster: soft gold-green centre, NOT pure white
      var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 30);
      g.addColorStop(0, 'rgba(240,230,160,0.95)');
      g.addColorStop(0.45, 'rgba(180,200,80,0.85)');
      g.addColorStop(1, 'rgba(74,138,42,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2); ctx.fill();
      // pollen flecks: tiny gold dots inside the cluster
      ctx.fillStyle = 'rgba(255,230,140,0.9)';
      [[-12, -8, 3], [10, -12, 2.5], [4, 6, 3], [-4, 12, 2], [14, 4, 2]].forEach(function (f) {
        ctx.beginPath(); ctx.arc(cx + f[0], cy + f[1], f[2], 0, Math.PI * 2); ctx.fill();
      });
    }, 5);
  }

  window.EMBER = window.EMBER || {};
  window.EMBER.util = { mulberry32, clamp, lerp, makeTexture, thornTexture, idolTexture, bloomTexture, clawTexture, templeFloorTexture, shrineFloorTexture, jungleSkyTexture, shrineSkyTexture, sunDiscTexture, burstTexture };
})();
