// EMBERFALL — ui.js. DOM HUD: health bars (chunked + damage ghost), timer,
// round pips, meter bars, combo counter, callout banner, menu, damage numbers.
// All HUD text has a dark outline via text-shadow; must-read text is >=24px.
(function () {
  'use strict';

  function el(tag, cls, parent) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (parent) parent.appendChild(e);
    return e;
  }

  function buildHUD(root) {
    var hud = el('div', 'hud', root);

    var top = el('div', 'hud-top', hud);
    var p1box = el('div', 'hp-box p1', top);
    el('div', 'fighter-name', p1box).textContent = 'BRASS';
    var p1bar = el('div', 'hp-bar', p1box);
    var p1ghost = el('div', 'hp-ghost', p1bar);
    var p1fill = el('div', 'hp-fill p1', p1bar);
    var p1pips = el('div', 'pips', p1box);
    var p1pip1 = el('span', 'pip', p1pips), p1pip2 = el('span', 'pip', p1pips);

    var mid = el('div', 'hud-mid', top);
    var timer = el('div', 'timer', mid); timer.textContent = '99';
    var roundLabel = el('div', 'round-label', mid); roundLabel.textContent = 'ROUND 1';

    var p2box = el('div', 'hp-box p2', top);
    el('div', 'fighter-name', p2box).textContent = 'CINDER';
    var p2bar = el('div', 'hp-bar', p2box);
    var p2ghost = el('div', 'hp-ghost', p2bar);
    var p2fill = el('div', 'hp-fill p2', p2bar);
    var p2pips = el('div', 'pips', p2box);
    var p2pip1 = el('span', 'pip', p2pips), p2pip2 = el('span', 'pip', p2pips);

    var callout = el('div', 'callout', hud);
    var calloutMain = el('div', 'callout-main', callout);
    var calloutSub = el('div', 'callout-sub', callout);

    var combo = el('div', 'combo', hud);
    var comboN = el('div', 'combo-n', combo); comboN.textContent = '';
    var comboL = el('div', 'combo-l', combo); comboL.textContent = '';

    var meterL = el('div', 'meter-box left', hud);
    el('div', 'meter-label', meterL).textContent = 'BRASS · SUPER';
    var meterLBar = el('div', 'meter-bar', meterL);
    var meterLFill = el('div', 'meter-fill', meterLBar);
    var meterLReady = el('div', 'meter-ready', meterL); meterLReady.textContent = 'SUPER READY';

    var meterR = el('div', 'meter-box right', hud);
    el('div', 'meter-label', meterR).textContent = 'CINDER · SUPER';
    var meterRBar = el('div', 'meter-bar', meterR);
    var meterRFill = el('div', 'meter-fill', meterRBar);
    var meterRReady = el('div', 'meter-ready', meterR); meterRReady.textContent = 'SUPER READY';

    var banner = el('div', 'banner', hud);
    var bannerText = el('div', 'banner-text', banner);

    var menu = el('div', 'menu', root);
    menu.innerHTML =
      '<div class="menu-title">EMBERFALL</div>' +
      '<div class="menu-sub">two forge-spirits settle the last ingot</div>' +
      '<div class="menu-vs"><span class="vs-brass">BRASS</span><span class="vs-x">VS</span><span class="vs-cinder">CINDER</span></div>' +
      '<div class="menu-controls">' +
      '<div class="ctl-col"><b>P1 · BRASS</b><br>A / D — move<br>W — jump<br>S — dash<br>F — jab<br>G — heavy<br>H — block<br>R — super (full meter)</div>' +
      '<div class="ctl-col"><b>P2 · CINDER</b><br>← / → — move<br>↑ — jump<br>↓ — dash<br>, — jab<br>. — heavy<br>/ — block<br>Right Shift — super</div>' +
      '</div>' +
      '<div class="menu-go">BEST OF 3 · FIRST TO 2 ROUNDS · CLICK OR PRESS ENTER TO FIGHT</div>' +
      '<div class="menu-note">perfect parry: block the instant a blow lands · whiffed heavy = free punish</div>';

    var fxLayer = el('div', 'fx-layer', root);

    return {
      hud: hud, p1fill: p1fill, p1ghost: p1ghost, p2fill: p2fill, p2ghost: p2ghost,
      p1pips: [p1pip1, p1pip2], p2pips: [p2pip1, p2pip2],
      timer: timer, roundLabel: roundLabel,
      callout: callout, calloutMain: calloutMain, calloutSub: calloutSub,
      combo: combo, comboN: comboN, comboL: comboL,
      meterLFill: meterLFill, meterLReady: meterLReady,
      meterRFill: meterRFill, meterRReady: meterRReady,
      banner: banner, bannerText: bannerText, menu: menu, fxLayer: fxLayer,
      ghost1: 100, ghost2: 100, calloutT: 0, bannerT: 0,
    };
  }

  function setPips(pips, won) {
    for (var i = 0; i < 2; i++) pips[i].classList.toggle('won', i < won);
  }

  function update(h, s) {
    // s: {p1:{health,meter,roundsWon}, p2:{...}, timer, round}
    h.p1fill.style.width = s.p1.health + '%';
    h.p2fill.style.width = s.p2.health + '%';
    // damage ghost lags behind the fill
    if (h.ghost1 > s.p1.health) h.ghost1 = Math.max(s.p1.health, h.ghost1 - 0.6);
    else h.ghost1 = s.p1.health;
    if (h.ghost2 > s.p2.health) h.ghost2 = Math.max(s.p2.health, h.ghost2 - 0.6);
    else h.ghost2 = s.p2.health;
    h.p1ghost.style.width = h.ghost1 + '%';
    h.p2ghost.style.width = h.ghost2 + '%';
    h.p1fill.classList.toggle('low', s.p1.health <= 30);
    h.p2fill.classList.toggle('low', s.p2.health <= 30);
    setPips(h.p1pips, s.p1.roundsWon);
    setPips(h.p2pips, s.p2.roundsWon);
    h.timer.textContent = String(Math.max(0, Math.ceil(s.timer)));
    h.roundLabel.textContent = 'ROUND ' + s.round;
    h.meterLFill.style.width = s.p1.meter + '%';
    h.meterRFill.style.width = s.p2.meter + '%';
    h.meterLReady.classList.toggle('on', s.p1.meter >= 100);
    h.meterRReady.classList.toggle('on', s.p2.meter >= 100);
    if (h.calloutT > 0) {
      h.calloutT--;
      h.callout.style.opacity = h.calloutT > 40 ? '1' : String(h.calloutT / 40);
      if (h.calloutT === 0) h.callout.style.opacity = '0';
    }
    if (h.bannerT > 0) {
      h.bannerT--;
      h.banner.style.opacity = h.bannerT > 45 ? '1' : String(h.bannerT / 45);
      if (h.bannerT === 0) h.banner.style.opacity = '0';
    }
  }

  function callout(h, text, sub) {
    h.calloutMain.textContent = text;
    h.calloutSub.textContent = sub || '';
    h.callout.style.opacity = '1';
    h.calloutT = 70;
  }

  function banner(h, text, frames) {
    h.bannerText.textContent = text;
    h.banner.style.opacity = '1';
    h.bannerT = frames || 70;
  }

  function showCombo(h, n) {
    if (n >= 2) {
      h.comboN.textContent = n + ' HITS';
      h.comboL.textContent = 'COMBO';
      h.combo.style.opacity = '1';
    } else {
      h.combo.style.opacity = '0';
    }
  }

  function damageNumber(h, x, y, text, color) {
    var d = document.createElement('div');
    d.className = 'dmg-num';
    d.textContent = text;
    d.style.left = x + 'px';
    d.style.top = y + 'px';
    d.style.color = color || '#fff';
    h.fxLayer.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 850);
  }

  window.EMBER.ui = { buildHUD, update, callout, banner, showCombo, damageNumber };
})();
