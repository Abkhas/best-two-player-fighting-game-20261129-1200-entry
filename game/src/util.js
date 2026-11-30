// EMBERFALL — util.js. Seeded RNG + canvas texture helpers. No Math.random in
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

  // Brushed brass: warm copper bands + darker streaks + rivet dots + dents +
  // heat stains. A golem's plates are hammered and heat-stained, never flat.
  // v12 COLOUR: base deepened '#c8933a'→'#a86e22' (copper, not lemon-gold)
  // so BRASS reads as bronze/copper against SPARK's bright lemon-gold —
  // the two gold fighters were the colour collision. v12 TEXTURE: the hard
  // horizontal band rects are GONE (they were literal stacked rectangles,
  // reinforcing the "stacked cubes" read); a soft vertical gradient
  // (lighter top, darker bottom) replaces them — an illustrated shading
  // cue baked into the plate, not a voxel seam.
  function brassTexture(seed) {
    return makeTexture(256, 256, function (ctx, w, h, rng) {
      ctx.fillStyle = '#a86e22'; ctx.fillRect(0, 0, w, h);
      var vg = ctx.createLinearGradient(0, 0, 0, h);
      vg.addColorStop(0, 'rgba(255,220,140,0.20)');
      vg.addColorStop(0.6, 'rgba(255,220,140,0)');
      vg.addColorStop(1, 'rgba(60,30,5,0.28)');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
      for (var i = 0; i < 90; i++) {
        var y = Math.floor(rng() * h);
        ctx.strokeStyle = rng() < 0.5 ? 'rgba(255,214,120,0.25)' : 'rgba(120,72,10,0.28)';
        ctx.lineWidth = 1 + rng() * 3;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y + (rng() - 0.5) * 8); ctx.stroke();
      }
      // (v12: the hard horizontal band rects are gone — see the header.)
      // heat stains: dark blue-purple + brown blotches, mostly low on the plate
      for (var s = 0; s < 8; s++) {
        var hx = rng() * w, hy = h * (0.45 + rng() * 0.55), hr = 18 + rng() * 34;
        var hg = ctx.createRadialGradient(hx, hy, 0, hx, hy, hr);
        var hot = rng() < 0.5;
        hg.addColorStop(0, hot ? 'rgba(58,42,74,0.5)' : 'rgba(74,42,8,0.5)');
        hg.addColorStop(1, 'rgba(74,42,8,0)');
        ctx.fillStyle = hg;
        ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.fill();
      }
      // dents: dark hammered cups with a light rim on the upper-left
      for (var d = 0; d < 14; d++) {
        var dx = rng() * w, dy = rng() * h, dr = 4 + rng() * 7;
        ctx.fillStyle = 'rgba(90,55,10,0.55)';
        ctx.beginPath(); ctx.arc(dx, dy, dr, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,233,168,0.4)';
        ctx.beginPath(); ctx.arc(dx - dr * 0.3, dy - dr * 0.3, dr * 0.45, 0, Math.PI * 2); ctx.fill();
      }
      // edge patina: darkened plate edges so plates read as separate plates
      ctx.strokeStyle = 'rgba(70,40,8,0.5)'; ctx.lineWidth = 10;
      ctx.strokeRect(0, 0, w, h);
      // rivets
      for (var r = 0; r < 24; r++) {
        var x = Math.floor(rng() * w), yy = Math.floor(rng() * h);
        ctx.fillStyle = '#5e3a08';
        ctx.beginPath(); ctx.arc(x, yy, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffe9a8';
        ctx.beginPath(); ctx.arc(x - 1, yy - 1, 1.6, 0, Math.PI * 2); ctx.fill();
      }
    }, seed);
  }

  // Cinder teal: dark teal base + ember flecks + flame streaks.
  function cinderTexture(seed) {
    return makeTexture(256, 256, function (ctx, w, h, rng) {
      ctx.fillStyle = '#1f7a72'; ctx.fillRect(0, 0, w, h);
      for (var i = 0; i < 60; i++) {
        var x = Math.floor(rng() * w), y = Math.floor(rng() * h);
        var g = ctx.createRadialGradient(x, y, 0, x, y, 3 + rng() * 7);
        var hot = rng() < 0.5;
        g.addColorStop(0, hot ? 'rgba(255,170,40,0.9)' : 'rgba(255,90,30,0.8)');
        g.addColorStop(1, 'rgba(255,120,20,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill();
      }
      for (var s = 0; s < 26; s++) {
        ctx.strokeStyle = 'rgba(12,60,55,0.5)';
        ctx.lineWidth = 2 + rng() * 3;
        var y2 = Math.floor(rng() * h);
        ctx.beginPath(); ctx.moveTo(0, y2); ctx.lineTo(w, y2 + (rng() - 0.5) * 20); ctx.stroke();
      }
    }, seed);
  }

  // SPARK gold: bright lemon-gold base + white spark flecks + warm streaks.
  // A firework sprite must glow against the forge, never wash out to white.
  // v12 COLOUR: base brightened '#f2b705'→'#ffd94d' (pale lemon, almost
  // white-hot) + more white flecks, so SPARK reads as a glowing wisp, not
  // a gold box — and separates from BRASS's deepened copper.
  function goldTexture(seed) {
    return makeTexture(256, 256, function (ctx, w, h, rng) {
      ctx.fillStyle = '#ffd94d'; ctx.fillRect(0, 0, w, h);
      var vg = ctx.createLinearGradient(0, 0, 0, h);
      vg.addColorStop(0, 'rgba(255,255,240,0.25)');
      vg.addColorStop(1, 'rgba(180,110,0,0.22)');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
      for (var i = 0; i < 90; i++) {
        var x = Math.floor(rng() * w), y = Math.floor(rng() * h);
        var g = ctx.createRadialGradient(x, y, 0, x, y, 3 + rng() * 8);
        var hot = rng() < 0.6;
        g.addColorStop(0, hot ? 'rgba(255,255,240,0.95)' : 'rgba(255,140,20,0.85)');
        g.addColorStop(1, 'rgba(255,200,60,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.fill();
      }
      for (var s = 0; s < 20; s++) {
        ctx.strokeStyle = 'rgba(146,90,0,0.45)';
        ctx.lineWidth = 2 + rng() * 3;
        var y2 = Math.floor(rng() * h);
        ctx.beginPath(); ctx.moveTo(0, y2); ctx.lineTo(w, y2 + (rng() - 0.5) * 16); ctx.stroke();
      }
      // darker gold edge so the wisp reads as a body, not a blob of light
      ctx.strokeStyle = 'rgba(120,70,0,0.5)'; ctx.lineWidth = 10;
      ctx.strokeRect(0, 0, w, h);
    }, seed);
  }

  // Foundry stone floor: warm sandstone tiles + cracks + speckle.
  function stoneTexture(seed) {
    return makeTexture(512, 512, function (ctx, w, h, rng) {
      ctx.fillStyle = '#c9a06a'; ctx.fillRect(0, 0, w, h);
      var tile = 128;
      for (var ty = 0; ty < h / tile; ty++) {
        for (var tx = 0; tx < w / tile; tx++) {
          var shade = 0.85 + rng() * 0.3;
          ctx.fillStyle = 'rgb(' + Math.floor(201 * shade) + ',' + Math.floor(160 * shade) + ',' + Math.floor(106 * shade) + ')';
          ctx.fillRect(tx * tile + 2, ty * tile + 2, tile - 4, tile - 4);
        }
      }
      ctx.strokeStyle = 'rgba(90,55,25,0.55)'; ctx.lineWidth = 3;
      for (var i = 0; i < w / tile + 1; i++) {
        ctx.beginPath(); ctx.moveTo(i * tile, 0); ctx.lineTo(i * tile, h); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i * tile); ctx.lineTo(w, i * tile); ctx.stroke();
      }
      // cracks
      for (var c = 0; c < 22; c++) {
        ctx.strokeStyle = 'rgba(70,40,18,0.6)'; ctx.lineWidth = 1.5;
        var x = rng() * w, y = rng() * h;
        ctx.beginPath(); ctx.moveTo(x, y);
        for (var s = 0; s < 5; s++) { x += (rng() - 0.5) * 40; y += (rng() - 0.5) * 40; ctx.lineTo(x, y); }
        ctx.stroke();
      }
      // speckle
      for (var p = 0; p < 900; p++) {
        ctx.fillStyle = rng() < 0.5 ? 'rgba(80,50,20,0.25)' : 'rgba(255,230,180,0.22)';
        ctx.fillRect(rng() * w, rng() * h, 2, 2);
      }
    }, seed);
  }

  // Warm brick wall for the foundry back wall (light enough to stay bright).
  function brickTexture(seed) {
    return makeTexture(512, 256, function (ctx, w, h, rng) {
      ctx.fillStyle = '#a87a4e'; ctx.fillRect(0, 0, w, h);
      var bh = 32, bw = 64;
      for (var row = 0; row < h / bh; row++) {
        var off = (row % 2) * bw / 2;
        for (var col = -1; col < w / bw + 1; col++) {
          var shade = 0.9 + rng() * 0.2;
          ctx.fillStyle = 'rgb(' + Math.floor(196 * shade) + ',' + Math.floor(138 * shade) + ',' + Math.floor(88 * shade) + ')';
          ctx.fillRect(col * bw + off + 2, row * bh + 2, bw - 4, bh - 4);
        }
      }
      ctx.fillStyle = 'rgba(60,32,12,0.3)';
      for (var d = 0; d < 300; d++) ctx.fillRect(rng() * w, rng() * h, 3, 2);
    }, seed);
  }

  // Furnace mouth: radial glow (hot white-yellow core -> orange -> dark red
  // edge), so the furnace reads as a recessed fire, not a flat poster.
  function furnaceTexture() {
    return makeTexture(256, 192, function (ctx, w, h) {
      var g = ctx.createRadialGradient(w / 2, h * 0.62, 8, w / 2, h * 0.62, w * 0.62);
      g.addColorStop(0, '#fff3c0');
      g.addColorStop(0.35, '#ffc23e');
      g.addColorStop(0.65, '#ff7a10');
      g.addColorStop(1, '#7a2408');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      // dark soot at the top edge
      ctx.fillStyle = 'rgba(40,14,4,0.55)';
      ctx.fillRect(0, 0, w, 14);
    }, 3);
  }

  // Vertical warm sky gradient for the sky dome.
  function skyTexture() {
    var c = document.createElement('canvas');
    c.width = 4; c.height = 256;
    var ctx = c.getContext('2d');
    var g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#7ec8f0');
    g.addColorStop(0.45, '#ffd98a');
    g.addColorStop(0.75, '#ffb35c');
    g.addColorStop(1, '#ff9a3d');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 4, 256);
    var tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // Starburst spark sprite (white core, amber rays).
  function sparkTexture() {
    return makeTexture(128, 128, function (ctx, w, h) {
      ctx.clearRect(0, 0, w, h);
      var cx = 64, cy = 64;
      ctx.strokeStyle = 'rgba(255,240,180,0.95)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      for (var i = 0; i < 8; i++) {
        var a = (i / 8) * Math.PI * 2 + 0.2;
        ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 12, cy + Math.sin(a) * 12);
        ctx.lineTo(cx + Math.cos(a) * 58, cy + Math.sin(a) * 58); ctx.stroke();
      }
      var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 30);
      g.addColorStop(0, 'rgba(255,255,240,1)');
      g.addColorStop(0.4, 'rgba(255,200,80,0.9)');
      g.addColorStop(1, 'rgba(255,140,20,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2); ctx.fill();
    }, 5);
  }

  // VEXA violet: deep violet base + darker streaks + lavender flecks +
  // rivets. A grappler's plates are heavy and worn, never flat.
  // v12 TEXTURE: the hard horizontal band rects are GONE (same "stacked
  // plates" read as brass); a soft vertical gradient replaces them.
  function vexaTexture(seed) {
    return makeTexture(256, 256, function (ctx, w, h, rng) {
      ctx.fillStyle = '#5e2a8a'; ctx.fillRect(0, 0, w, h);
      var vg = ctx.createLinearGradient(0, 0, 0, h);
      vg.addColorStop(0, 'rgba(216,170,255,0.18)');
      vg.addColorStop(0.6, 'rgba(216,170,255,0)');
      vg.addColorStop(1, 'rgba(20,5,40,0.30)');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
      for (var i = 0; i < 70; i++) {
        var y = Math.floor(rng() * h);
        ctx.strokeStyle = rng() < 0.5 ? 'rgba(200,150,255,0.22)' : 'rgba(40,10,70,0.3)';
        ctx.lineWidth = 1 + rng() * 3;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y + (rng() - 0.5) * 8); ctx.stroke();
      }
      // (v12: the hard horizontal band rects are gone — see the header.)
      // lavender flecks: worn metal catching light
      for (var f = 0; f < 26; f++) {
        var fx = rng() * w, fy = rng() * h, fr = 3 + rng() * 6;
        var fg = ctx.createRadialGradient(fx, fy, 0, fx, fy, fr);
        fg.addColorStop(0, 'rgba(216,170,255,0.8)');
        fg.addColorStop(1, 'rgba(216,170,255,0)');
        ctx.fillStyle = fg;
        ctx.beginPath(); ctx.arc(fx, fy, fr, 0, Math.PI * 2); ctx.fill();
      }
      // dents
      for (var d = 0; d < 12; d++) {
        var dx = rng() * w, dy = rng() * h, dr = 4 + rng() * 7;
        ctx.fillStyle = 'rgba(35,10,60,0.55)';
        ctx.beginPath(); ctx.arc(dx, dy, dr, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(216,170,255,0.35)';
        ctx.beginPath(); ctx.arc(dx - dr * 0.3, dy - dr * 0.3, dr * 0.45, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(30,8,55,0.5)'; ctx.lineWidth = 10;
      ctx.strokeRect(0, 0, w, h);
      // rivets
      for (var r = 0; r < 24; r++) {
        var x = Math.floor(rng() * w), yy = Math.floor(rng() * h);
        ctx.fillStyle = '#2a0a45';
        ctx.beginPath(); ctx.arc(x, yy, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#d8aaff';
        ctx.beginPath(); ctx.arc(x - 1, yy - 1, 1.6, 0, Math.PI * 2); ctx.fill();
      }
    }, seed);
  }

  // Lantern Lane floor: dark wood planks + grain + wear. Reads as a market
  // lane, not the foundry's sandstone tiles.
  function plankTexture(seed) {
    return makeTexture(512, 512, function (ctx, w, h, rng) {
      ctx.fillStyle = '#4a2c16'; ctx.fillRect(0, 0, w, h);
      var plank = 64;
      for (var row = 0; row < h / plank; row++) {
        var off = (row % 2) * plank;
        for (var col = -1; col < w / plank + 1; col++) {
          var shade = 0.85 + rng() * 0.3;
          ctx.fillStyle = 'rgb(' + Math.floor(96 * shade) + ',' + Math.floor(58 * shade) + ',' + Math.floor(32 * shade) + ')';
          ctx.fillRect(col * plank + off + 2, row * plank + 2, plank - 4, plank - 4);
          // grain lines
          for (var g = 0; g < 5; g++) {
            ctx.strokeStyle = 'rgba(30,16,6,0.4)';
            ctx.lineWidth = 1 + rng() * 1.5;
            var gy = row * plank + 6 + rng() * (plank - 12);
            ctx.beginPath(); ctx.moveTo(col * plank + off + 4, gy);
            ctx.lineTo(col * plank + off + plank - 4, gy + (rng() - 0.5) * 6); ctx.stroke();
          }
        }
      }
      ctx.strokeStyle = 'rgba(20,10,4,0.6)'; ctx.lineWidth = 3;
      for (var i = 0; i < h / plank + 1; i++) {
        ctx.beginPath(); ctx.moveTo(0, i * plank); ctx.lineTo(w, i * plank); ctx.stroke();
      }
      // wear + speckle
      for (var p = 0; p < 500; p++) {
        ctx.fillStyle = rng() < 0.5 ? 'rgba(20,10,4,0.25)' : 'rgba(255,200,140,0.15)';
        ctx.fillRect(rng() * w, rng() * h, 2, 2);
      }
    }, seed);
  }

  // Dusk sky for Lantern Lane: deep purple up top, warm orange at the
  // horizon — a different sky from the foundry's bright golden-hour blue.
  function marketSkyTexture() {
    var c = document.createElement('canvas');
    c.width = 4; c.height = 256;
    var ctx = c.getContext('2d');
    var g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#2a1a4a');
    g.addColorStop(0.45, '#6a3a6a');
    g.addColorStop(0.75, '#c65a4a');
    g.addColorStop(1, '#ff8a3d');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 4, 256);
    var tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  window.EMBER = window.EMBER || {};
  window.EMBER.util = { mulberry32, clamp, lerp, makeTexture, brassTexture, cinderTexture, goldTexture, vexaTexture, plankTexture, stoneTexture, brickTexture, furnaceTexture, skyTexture, marketSkyTexture, sparkTexture };
})();
