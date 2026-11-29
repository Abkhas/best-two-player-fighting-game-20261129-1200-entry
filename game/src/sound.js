// EMBERFALL — sound.js. WebAudio sounds generated in code (no audio files):
// swing whoosh, connect thud, block clang, parry chime, KO boom, super roar,
// furnace hum. Silent until the first user gesture (capture runs silent).
(function () {
  'use strict';

  var ctx = null, master = null, humOsc = null;
  function ac() {
    if (ctx) return ctx;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.25;
      master.connect(ctx.destination);
    } catch (e) { ctx = null; }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ac()) return;
    try {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
      g.gain.setValueAtTime(vol || 0.5, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      o.connect(g); g.connect(master);
      o.start(); o.stop(ctx.currentTime + dur);
    } catch (e) {}
  }

  function noise(dur, vol, filterFreq) {
    if (!ac()) return;
    try {
      var len = Math.floor(ctx.sampleRate * dur);
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      var src = ctx.createBufferSource();
      src.buffer = buf;
      var f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = filterFreq || 1200;
      var g = ctx.createGain();
      g.gain.value = vol || 0.5;
      src.connect(f); f.connect(g); g.connect(master);
      src.start();
    } catch (e) {}
  }

  var S = {
    unlock: function () { ac(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    swing: function () { noise(0.12, 0.25, 900); },
    jab: function () { noise(0.07, 0.35, 1600); tone(180, 0.07, 'square', 0.2, 90); },
    hit: function (big) { noise(big ? 0.22 : 0.12, big ? 0.8 : 0.5, big ? 700 : 1100); tone(big ? 90 : 140, big ? 0.25 : 0.12, 'sine', 0.7, 45); },
    block: function () { tone(520, 0.12, 'square', 0.3, 380); noise(0.08, 0.25, 2400); },
    parry: function () { tone(880, 0.18, 'sine', 0.45, 1320); tone(1320, 0.22, 'sine', 0.3, 1760); },
    ko: function () { tone(70, 0.7, 'sine', 0.9, 30); noise(0.5, 0.7, 400); },
    super: function () { tone(110, 0.5, 'sawtooth', 0.5, 440); noise(0.4, 0.4, 800); },
    round: function () { tone(660, 0.12, 'square', 0.3); setTimeout(function () { tone(880, 0.2, 'square', 0.3); }, 120); },
    hum: function () {
      if (!ac() || humOsc) return;
      try {
        humOsc = ctx.createOscillator();
        humOsc.type = 'sawtooth'; humOsc.frequency.value = 55;
        var g = ctx.createGain(); g.gain.value = 0.04;
        var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 220;
        humOsc.connect(f); f.connect(g); g.connect(master);
        humOsc.start();
      } catch (e) {}
    },
  };

  window.EMBER.sound = S;
})();
