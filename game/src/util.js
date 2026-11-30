// TIDEFALL — util.js. Seeded RNG + canvas texture helpers. No Math.random in
// simulation code: every factory draws from the seeded RNG (mulberry32).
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

  // Make a canvas texture from a painter function. The painter draws with the
  // seeded rng so textures are deterministic per seed.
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

  // REEF coral: coral-pink base + darker branch streaks + pale polyp dots.
  // A golem's hide is rough coral, never flat.
  function reefTexture(seed) {
    return makeTexture(256, 256, function (ctx, w, h, rng) {
      ctx.fillStyle = '#ff6b5a'; ctx.fillRect(0, 0, w, h);
      var vg = ctx.createLinearGradient(0, 0, 0, h);
      vg.addColorStop(0, 'rgba(255,200,180,0.22)');
      vg.addColorStop(0.6, 'rgba(255,200,180,0)');
      vg.addColorStop(1, 'rgba(90,20,10,0.28)');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
      // branch streaks: darker coral lines running down the plate
      for (var i = 0; i < 40; i++) {
        var x = Math.floor(rng() * w);
        ctx.strokeStyle = rng() < 0.5 ? 'rgba(200,60,40,0.3)' : 'rgba(255,150,130,0.25)';
        ctx.lineWidth = 2 + rng() * 4;
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + (rng() - 0.5) * 30, h); ctx.stroke();
      }
      // pale polyps: small bright dots, the coral's living tips
      for (var p = 0; p < 34; p++) {
        var px = rng() * w, py = rng() * h, pr = 3 + rng() * 6;
        var pg = ctx.createRadialGradient(px, py, 0, px, py, pr);
        pg.addColorStop(0, 'rgba(255,230,210,0.9)');
        pg.addColorStop(1, 'rgba(255,230,210,0)');
        ctx.fillStyle = pg;
        ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
      }
      // pits: dark cups with a light rim, the coral's texture
      for (var d = 0; d < 16; d++) {
        var dx = rng() * w, dy = rng() * h, dr = 4 + rng() * 8;
        ctx.fillStyle = 'rgba(120,30,20,0.5)';
        ctx.beginPath(); ctx.arc(dx, dy, dr, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,200,180,0.35)';
        ctx.beginPath(); ctx.arc(dx - dr * 0.3, dy - dr * 0.3, dr * 0.45, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(90,20,10,0.5)'; ctx.lineWidth = 10;
      ctx.strokeRect(0, 0, w, h);
    }, seed);
  }

  // UNDINE aqua: teal base + overlapping scale arcs + foam flecks.
  // A wave-serpent's hide is scaled water, never flat.
  function undineTexture(seed) {
    return makeTexture(256, 256, function (ctx, w, h, rng) {
      ctx.fillStyle = '#2fd8c4'; ctx.fillRect(0, 0, w, h);
      var vg = ctx.createLinearGradient(0, 0, 0, h);
      vg.addColorStop(0, 'rgba(220,255,245,0.2)');
      vg.addColorStop(1, 'rgba(10,60,55,0.3)');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
      // scales: overlapping arcs in rows, darker teal outlines
      var sr = 14;
      for (var row = 0; row < h / sr + 1; row++) {
        for (var col = -1; col < w / sr + 1; col++) {
          var sx = col * sr + (row % 2) * sr / 2, sy = row * sr;
          ctx.strokeStyle = 'rgba(10,90,80,0.4)';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(sx, sy, sr * 0.7, 0, Math.PI); ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.08)';
          ctx.beginPath(); ctx.arc(sx, sy - 2, sr * 0.5, 0, Math.PI); ctx.fill();
        }
      }
      // foam flecks: tiny bright dots on the scales
      for (var f = 0; f < 50; f++) {
        var fx = rng() * w, fy = rng() * h, fr = 2 + rng() * 5;
        var fg = ctx.createRadialGradient(fx, fy, 0, fx, fy, fr);
        fg.addColorStop(0, 'rgba(230,255,250,0.9)');
        fg.addColorStop(1, 'rgba(230,255,250,0)');
        ctx.fillStyle = fg;
        ctx.beginPath(); ctx.arc(fx, fy, fr, 0, Math.PI * 2); ctx.fill();
      }
    }, seed);
  }

  // TIDE navy: deep navy base + foam flecks + wave lines.
  // A tide-mage's robe is deep water with foam, never flat.
  function tideTexture(seed) {
    return makeTexture(256, 256, function (ctx, w, h, rng) {
      ctx.fillStyle = '#4a7ab8'; ctx.fillRect(0, 0, w, h);
      var vg = ctx.createLinearGradient(0, 0, 0, h);
      vg.addColorStop(0, 'rgba(180,220,255,0.18)');
      vg.addColorStop(1, 'rgba(10,25,50,0.35)');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
      // wave lines: pale horizontal curves, the tide's motion
      for (var i = 0; i < 22; i++) {
        var y = Math.floor(rng() * h);
        ctx.strokeStyle = rng() < 0.5 ? 'rgba(200,230,255,0.28)' : 'rgba(20,50,90,0.3)';
        ctx.lineWidth = 1 + rng() * 3;
        ctx.beginPath(); ctx.moveTo(0, y);
        ctx.bezierCurveTo(w * 0.3, y + (rng() - 0.5) * 20, w * 0.7, y + (rng() - 0.5) * 20, w, y);
        ctx.stroke();
      }
      // foam flecks
      for (var f2 = 0; f2 < 60; f2++) {
        var fx2 = rng() * w, fy2 = rng() * h, fr2 = 2 + rng() * 6;
        var fg2 = ctx.createRadialGradient(fx2, fy2, 0, fx2, fy2, fr2);
        fg2.addColorStop(0, 'rgba(230,245,255,0.85)');
        fg2.addColorStop(1, 'rgba(230,245,255,0)');
        ctx.fillStyle = fg2;
        ctx.beginPath(); ctx.arc(fx2, fy2, fr2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(10,25,50,0.5)'; ctx.lineWidth = 10;
      ctx.strokeRect(0, 0, w, h);
    }, seed);
  }

  // STORM slate: blue-grey base + lightning-yellow flecks + feather streaks.
  // A storm-bird's feathers are slate with lightning, never flat.
  function stormTexture(seed) {
    return makeTexture(256, 256, function (ctx, w, h, rng) {
      ctx.fillStyle = '#8b7fd9'; ctx.fillRect(0, 0, w, h);
      var vg = ctx.createLinearGradient(0, 0, 0, h);
      vg.addColorStop(0, 'rgba(220,210,255,0.2)');
      vg.addColorStop(1, 'rgba(30,20,70,0.32)');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
      // feather streaks: darker slate lines running down
      for (var i = 0; i < 46; i++) {
        var x = Math.floor(rng() * w);
        ctx.strokeStyle = rng() < 0.5 ? 'rgba(60,45,140,0.3)' : 'rgba(200,190,255,0.22)';
        ctx.lineWidth = 1 + rng() * 3;
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + (rng() - 0.5) * 16, h); ctx.stroke();
      }
      // lightning flecks: small bright yellow dots
      for (var f3 = 0; f3 < 30; f3++) {
        var fx3 = rng() * w, fy3 = rng() * h, fr3 = 2 + rng() * 5;
        var fg3 = ctx.createRadialGradient(fx3, fy3, 0, fx3, fy3, fr3);
        fg3.addColorStop(0, 'rgba(255,230,100,0.95)');
        fg3.addColorStop(1, 'rgba(255,230,100,0)');
        ctx.fillStyle = fg3;
        ctx.beginPath(); ctx.arc(fx3, fy3, fr3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(30,20,70,0.5)'; ctx.lineWidth = 10;
      ctx.strokeRect(0, 0, w, h);
    }, seed);
  }

  // Tidepool pier floor: weathered wood planks, DARK warm brown + grain.
  // A wave-battered pier, not a foundry floor. The planks are dark and
  // warm on purpose: STORM (blue-violet) must pop against the floor, not
  // sink into it — the old mid grey-brown planks were too close in value
  // to her slate, and the cool light made the floor read teal ("the cooler
  // palette gives the fighters less separation" — the TIDEFALL gate).
  function pierTexture(seed) {
    return makeTexture(512, 512, function (ctx, w, h, rng) {
      ctx.fillStyle = '#3a2a1c'; ctx.fillRect(0, 0, w, h);
      var plank = 64;
      for (var row = 0; row < h / plank; row++) {
        var off = (row % 2) * plank;
        for (var col = -1; col < w / plank + 1; col++) {
          var shade = 0.85 + rng() * 0.3;
          ctx.fillStyle = 'rgb(' + Math.floor(84 * shade) + ',' + Math.floor(62 * shade) + ',' + Math.floor(40 * shade) + ')';
          ctx.fillRect(col * plank + off + 2, row * plank + 2, plank - 4, plank - 4);
          // grain lines
          for (var g = 0; g < 5; g++) {
            ctx.strokeStyle = 'rgba(20,12,6,0.5)';
            ctx.lineWidth = 1 + rng() * 1.5;
            var gy = row * plank + 6 + rng() * (plank - 12);
            ctx.beginPath(); ctx.moveTo(col * plank + off + 4, gy);
            ctx.lineTo(col * plank + off + plank - 4, gy + (rng() - 0.5) * 6); ctx.stroke();
          }
          // salt stains: pale patches where the tide dried
          if (rng() < 0.3) {
            ctx.fillStyle = 'rgba(220,235,240,0.10)';
            ctx.fillRect(col * plank + off + 6, row * plank + 6, plank - 12, plank - 12);
          }
        }
      }
      ctx.strokeStyle = 'rgba(18,12,6,0.7)'; ctx.lineWidth = 3;
      for (var i = 0; i < h / plank + 1; i++) {
        ctx.beginPath(); ctx.moveTo(0, i * plank); ctx.lineTo(w, i * plank); ctx.stroke();
      }
      // wear + speckle
      for (var p = 0; p < 500; p++) {
        ctx.fillStyle = rng() < 0.5 ? 'rgba(30,22,14,0.25)' : 'rgba(220,235,240,0.15)';
        ctx.fillRect(rng() * w, rng() * h, 2, 2);
      }
    }, seed);
  }

  // Coral reef floor: pale sand + coral rubble + shell flecks.
  function reefFloorTexture(seed) {
    return makeTexture(512, 512, function (ctx, w, h, rng) {
      ctx.fillStyle = '#c8b898'; ctx.fillRect(0, 0, w, h);
      // sand speckle
      for (var p = 0; p < 1200; p++) {
        ctx.fillStyle = rng() < 0.5 ? 'rgba(120,100,70,0.3)' : 'rgba(255,245,220,0.25)';
        ctx.fillRect(rng() * w, rng() * h, 2, 2);
      }
      // coral rubble: small pink/orange chunks
      var cols = ['#ff6b5a', '#ff9a7a', '#e8a0b8', '#7fd4c8'];
      for (var c = 0; c < 60; c++) {
        var cx = rng() * w, cy = rng() * h, cr = 4 + rng() * 10;
        ctx.fillStyle = cols[Math.floor(rng() * cols.length)];
        ctx.beginPath(); ctx.arc(cx, cy, cr, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.2)';
        ctx.beginPath(); ctx.arc(cx - cr * 0.3, cy - cr * 0.3, cr * 0.4, 0, Math.PI * 2); ctx.fill();
      }
      // shell flecks: tiny white arcs
      for (var s = 0; s < 40; s++) {
        var sx = rng() * w, sy = rng() * h;
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(sx, sy, 4 + rng() * 5, 0, Math.PI); ctx.stroke();
      }
    }, seed);
  }

  // Cool blue day gradient for the tide-pool sky dome.
  function tideSkyTexture() {
    var c = document.createElement('canvas');
    c.width = 4; c.height = 256;
    var ctx = c.getContext('2d');
    var g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#3a7ab8');
    g.addColorStop(0.45, '#7fc8e8');
    g.addColorStop(0.75, '#c8ecf2');
    g.addColorStop(1, '#e8f8f2');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 4, 256);
    var tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // Deep teal dusk gradient for the coral reef sky dome.
  function reefSkyTexture() {
    var c = document.createElement('canvas');
    c.width = 4; c.height = 256;
    var ctx = c.getContext('2d');
    var g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#0a2a3a');
    g.addColorStop(0.45, '#14586a');
    g.addColorStop(0.75, '#2a8a8a');
    g.addColorStop(1, '#7fd4c8');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 4, 256);
    var tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // Water splash sprite (aqua droplets + foam + ripples) — the water-hit
  // burst. The old version was 8 white rays + a white core, which rendered
  // as blown-out white star flashes under additive blending ("white generic
  // sparks over a water theme" — the TIDEFALL gate). This one is WATER:
  // no white core, no rays — a soft aqua foam blob, a crown of aqua/teal
  // droplets arcing upward, and two thin ripple rings. Under additive
  // blending it glows aqua/teal, never white.
  function splashTexture() {
    return makeTexture(128, 128, function (ctx, w, h) {
      ctx.clearRect(0, 0, w, h);
      var cx = 64, cy = 74;
      // ripple rings: thin aqua circles, the water's surface
      ctx.strokeStyle = 'rgba(127,216,196,0.85)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, 52, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(47,184,168,0.6)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, 40, 0, Math.PI * 2); ctx.stroke();
      // splash crown: droplets arcing upward, aqua/teal, biggest in the
      // middle, smaller at the edges — the shape of a water splash
      var drops = [
        [0, -46, 9], [-14, -40, 7], [14, -40, 7], [-26, -28, 6], [26, -28, 6],
        [-36, -12, 5], [36, -12, 5], [-8, -52, 6], [8, -52, 6], [0, -30, 7],
      ];
      drops.forEach(function (d, i) {
        var dx = cx + d[0], dy = cy + d[1], dr = d[2];
        var col = i % 2 ? '47,184,168' : '127,216,196';
        var dg = ctx.createRadialGradient(dx, dy, 0, dx, dy, dr);
        dg.addColorStop(0, 'rgba(' + col + ',0.95)');
        dg.addColorStop(1, 'rgba(' + col + ',0)');
        ctx.fillStyle = dg;
        ctx.beginPath(); ctx.arc(dx, dy, dr, 0, Math.PI * 2); ctx.fill();
      });
      // foam blob: soft aqua-white centre, NOT pure white — a pale foam
      // core that fades to transparent aqua at the edge
      var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 30);
      g.addColorStop(0, 'rgba(200,242,255,0.95)');
      g.addColorStop(0.45, 'rgba(127,216,196,0.85)');
      g.addColorStop(1, 'rgba(47,184,168,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2); ctx.fill();
      // foam flecks: tiny pale dots inside the blob, the splash's spray
      ctx.fillStyle = 'rgba(220,250,255,0.9)';
      [[-12, -8, 3], [10, -12, 2.5], [4, 6, 3], [-4, 12, 2], [14, 4, 2]].forEach(function (f) {
        ctx.beginPath(); ctx.arc(cx + f[0], cy + f[1], f[2], 0, Math.PI * 2); ctx.fill();
      });
    }, 5);
  }

  window.EMBER = window.EMBER || {};
  window.EMBER.util = { mulberry32, clamp, lerp, makeTexture, reefTexture, undineTexture, tideTexture, stormTexture, pierTexture, reefFloorTexture, tideSkyTexture, reefSkyTexture, splashTexture };
})();
