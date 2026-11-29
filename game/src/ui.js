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
    var p1name = el('div', 'fighter-name', p1box); p1name.textContent = 'BRASS';
    var p1bar = el('div', 'hp-bar', p1box);
    var p1ghost = el('div', 'hp-ghost', p1bar);
    var p1fill = el('div', 'hp-fill p1', p1bar);
    var p1guardRow = el('div', 'guard-row', p1box);
    var p1guardLab = el('div', 'guard-label', p1guardRow); p1guardLab.textContent = 'GUARD';
    var p1guardBar = el('div', 'guard-bar', p1guardRow);
    var p1guardFill = el('div', 'guard-fill', p1guardBar);
    var p1pips = el('div', 'pips', p1box);
    var p1pip1 = el('span', 'pip', p1pips), p1pip2 = el('span', 'pip', p1pips);

    var mid = el('div', 'hud-mid', top);
    var timer = el('div', 'timer', mid); timer.textContent = '99';
    var roundLabel = el('div', 'round-label', mid); roundLabel.textContent = 'ROUND 1';

    var p2box = el('div', 'hp-box p2', top);
    var p2name = el('div', 'fighter-name', p2box); p2name.textContent = 'CINDER';
    var p2tag = el('div', 'p2-tag', p2box); p2tag.textContent = 'P2 (CPU)';
    var p2bar = el('div', 'hp-bar', p2box);
    var p2ghost = el('div', 'hp-ghost', p2bar);
    var p2fill = el('div', 'hp-fill p2', p2bar);
    var p2guardRow = el('div', 'guard-row', p2box);
    var p2guardLab = el('div', 'guard-label', p2guardRow); p2guardLab.textContent = 'GUARD';
    var p2guardBar = el('div', 'guard-bar', p2guardRow);
    var p2guardFill = el('div', 'guard-fill', p2guardBar);
    var p2pips = el('div', 'pips', p2box);
    var p2pip1 = el('span', 'pip', p2pips), p2pip2 = el('span', 'pip', p2pips);

    var callout = el('div', 'callout', hud);
    var calloutMain = el('div', 'callout-main', callout);
    var calloutSub = el('div', 'callout-sub', callout);

    var combo = el('div', 'combo', hud);
    var comboN = el('div', 'combo-n', combo); comboN.textContent = '';
    var comboL = el('div', 'combo-l', combo); comboL.textContent = '';

    var meterL = el('div', 'meter-box left', hud);
    var meterLLabel = el('div', 'meter-label', meterL); meterLLabel.textContent = 'BRASS · SUPER';
    var meterLBar = el('div', 'meter-bar', meterL);
    var meterLFill = el('div', 'meter-fill', meterLBar);
    var meterLReady = el('div', 'meter-ready', meterL); meterLReady.textContent = 'SUPER READY';

    var meterR = el('div', 'meter-box right', hud);
    var meterRLabel = el('div', 'meter-label', meterR); meterRLabel.textContent = 'CINDER · SUPER';
    var meterRBar = el('div', 'meter-bar', meterR);
    var meterRFill = el('div', 'meter-fill', meterRBar);
    var meterRReady = el('div', 'meter-ready', meterR); meterRReady.textContent = 'SUPER READY';

    var banner = el('div', 'banner', hud);
    var bannerText = el('div', 'banner-text', banner);

    var menu = el('div', 'menu', root);
    menu.innerHTML =
      '<div class="menu-title">EMBERFALL</div>' +
      '<div class="menu-sub">four fighters settle the last ingot</div>' +
      '<div class="menu-vs"><span class="vs-brass">BRASS</span><span class="vs-x">·</span><span class="vs-cinder">CINDER</span><span class="vs-x">·</span><span class="vs-spark">SPARK</span><span class="vs-x">·</span><span class="vs-vexa">VEXA</span></div>' +
      '<div class="menu-controls">' +
      '<div class="ctl-col"><b>P1</b><br>A / D — move<br>W — jump<br>S — dash<br>F — jab<br>G — heavy<br>H — block<br>R — super (full meter)</div>' +
      '<div class="ctl-col"><b>P2</b><br>← / → — move<br>↑ — jump<br>↓ — dash<br>, — jab<br>. — heavy<br>/ — block<br>Right Shift — super</div>' +
      '</div>' +
      '<div class="menu-go">BEST OF 3 · FIRST TO 2 ROUNDS · CLICK OR PRESS ENTER TO FIGHT</div>' +
      '<div class="menu-note">perfect parry: block the instant a blow lands (+20 meter, +30 ADV — free punish) · blocking drains GUARD — empty guard = guard break · 7 moves each: forward + jab/heavy = lunge moves, back + jab/heavy = retreat strikes · SPARK: heavy = Ember Toss, back + heavy = Spark Trap, forward + heavy = Mortar Lob, dash = Flicker · VEXA: heavy = Chain Snatch grab, super = Iron Maelstrom</div>';

    var fxLayer = el('div', 'fx-layer', root);

    return {
      hud: hud, p1name: p1name, p2name: p2name, p1fill: p1fill, p1ghost: p1ghost, p2fill: p2fill, p2ghost: p2ghost,
      p1guardFill: p1guardFill, p2guardFill: p2guardFill,
      p1pips: [p1pip1, p1pip2], p2pips: [p2pip1, p2pip2],
      timer: timer, roundLabel: roundLabel,
      callout: callout, calloutMain: calloutMain, calloutSub: calloutSub,
      combo: combo, comboN: comboN, comboL: comboL,
      meterLLabel: meterLLabel, meterLFill: meterLFill, meterLReady: meterLReady,
      meterRLabel: meterRLabel, meterRFill: meterRFill, meterRReady: meterRReady,
      banner: banner, bannerText: bannerText, menu: menu, fxLayer: fxLayer, p2tag: p2tag,
      ghost1: 100, ghost2: 100, calloutT: 0, bannerT: 0,
    };
  }

  // Swap the HUD to a fighter pairing (names, meter labels, health-bar colour).
  // SPARK's bar is gold; BRASS orange, CINDER teal, VEXA violet. Layout is untouched.
  function setFighters(h, p1Key, p2Key) {
    var FILL = { BRASS: 'p1', CINDER: 'p2', SPARK: 'spark', VEXA: 'vexa' };
    h.p1name.textContent = p1Key;
    h.p2name.textContent = p2Key;
    h.meterLLabel.textContent = p1Key + ' · SUPER';
    h.meterRLabel.textContent = p2Key + ' · SUPER';
    h.p1fill.className = 'hp-fill ' + (FILL[p1Key] || 'p1');
    h.p2fill.className = 'hp-fill ' + (FILL[p2Key] || 'p2');
  }

  // Character select: 4 cards (name, role, per-move frame table, PWR/SPD/RNG
  // bars), one per fighter, in the same left-to-right order as the 4 fighters
  // stand on the stage. The frame table lists ALL 7 moves per fighter —
  // startup / active / recovery, damage, reach — read straight from the
  // fighter's move list in fighters.js DEFS (the single source of truth:
  // the same numbers combat.js fights with). Projectile moves (SPARK's
  // TOSS / MORTAR / TRAP) have no melee reach, so their range reads PROJ.
  // The first row is the signature move (the old frame-data line, now with
  // damage + reach too).
  var SELECT_DEFS = [
    { key: 'BRASS', role: 'HEAVY — hammer reach', color: '#e8912a', pwr: 90, spd: 40, rng: 60 },
    { key: 'CINDER', role: 'RUSH — fox dash', color: '#2fd8c4', pwr: 55, spd: 90, rng: 45 },
    { key: 'SPARK', role: 'ZONER — firework keep-away', color: '#ffd23e', pwr: 50, spd: 65, rng: 95 },
    { key: 'VEXA', role: 'GRAPPLER — chain grab', color: '#a86ef0', pwr: 95, spd: 35, rng: 70 },
  ];

  var STAGE_DEFS = [
    { key: 'foundry', name: 'FOUNDRY COURTYARD' },
    { key: 'market', name: 'LANTERN LANE' },
  ];

  function buildSelect(root, onPick, onStage) {
    var sel = el('div', 'select', root);
    sel.style.display = 'none';
    var title = el('div', 'select-title', sel); title.textContent = 'P1 vs P2 — CHOOSE YOUR FIGHTER';
    var cards = el('div', 'select-cards', sel);
    SELECT_DEFS.forEach(function (d, i) {
      var card = el('div', 'select-card', cards);
      card.style.borderColor = d.color;
      var nm = el('div', 'select-name', card); nm.textContent = d.key; nm.style.color = d.color;
      var role = el('div', 'select-role', card); role.textContent = d.role;
      // per-move frame table: header + one row per move (startup / active /
      // recovery · damage · reach). The first row is the signature move, in
      // the fighter colour.
      var thd = el('div', 'select-table-hd', card); thd.textContent = 'MOVES · START / ACT / REC · DMG · RNG';
      var tbl = el('div', 'select-table', card);
      var moves = window.EMBER.fighters.DEFS[d.key].moves;
      moves.forEach(function (mv, ri) {
        var tr = el('div', 'select-trow' + (ri === 0 ? ' sig' : ''), tbl);
        var mvn = el('span', 'select-tmove', tr); mvn.textContent = mv.name;
        if (ri === 0) mvn.style.color = d.color;
        var nums = el('span', 'select-tnum', tr);
        var rngTxt = mv.range == null ? 'PROJ' : mv.range.toFixed(1) + 'm';
        nums.textContent = mv.startup + '/' + mv.active + '/' + mv.recovery + ' · ' + mv.dmg + ' · ' + rngTxt;
      });
      [['PWR', d.pwr], ['SPD', d.spd], ['RNG', d.rng]].forEach(function (s) {
        var row = el('div', 'select-stat', card);
        var lab = el('span', 'select-stat-lab', row); lab.textContent = s[0];
        var bar = el('span', 'select-stat-bar', row);
        var fill = el('span', 'select-stat-fill', bar);
        fill.style.width = s[1] + '%';
        fill.style.background = d.color;
      });
      var key = el('div', 'select-key', card); key.textContent = 'PRESS ' + (i + 1) + ' OR CLICK';
      card.addEventListener('click', function () { onPick(i); });
    });
    // stage pick: two arenas, click (or keys 5/6) to switch — the selected
    // one is highlighted; the match starts on the selected stage
    var stageRow = el('div', 'select-stage-row', sel);
    var stageLab = el('span', 'select-stage-lab', stageRow); stageLab.textContent = 'STAGE:';
    var stageBtns = [];
    STAGE_DEFS.forEach(function (s, i) {
      var b = el('span', 'select-stage-btn' + (i === 0 ? ' on' : ''), stageRow);
      b.textContent = s.name;
      b.addEventListener('click', function () { if (onStage) onStage(s.key); });
      stageBtns.push(b);
    });
    var hint = el('div', 'select-hint', sel);
    hint.textContent = 'P2 — press any key to join (AI fights until you do)';
    return { el: sel, stageBtns: stageBtns };
  }

  // Winner screen: shown at match end (best-of-3 decided). The winner's
  // name is the largest text; below it a stats table — parries, blocks,
  // counters, damage dealt, supers landed — per player, from the REAL match
  // stats on the live fighters (parries/counterHits/supersUsed/blocks tracked
  // in combat.js; damage dealt by a player = the damage the opponent took).
  // stats: { winner, winnerColor, score, duration_s, p1: {fighter, parries,
  // blocks, counters, damage, supers}, p2: {...} }.
  var WINNER_ROWS = [
    ['PARRIES', 'parries'], ['BLOCKS', 'blocks'], ['COUNTERS', 'counters'],
    ['DAMAGE', 'damage'], ['SUPERS', 'supers'],
  ];
  function buildWinner(root) {
    var w = el('div', 'winner', root);
    w.style.display = 'none';
    var title = el('div', 'winner-title', w);
    var sub = el('div', 'winner-sub', w);
    var table = el('div', 'winner-table', w);
    var head = el('div', 'winner-row winner-head', table);
    var headLab = el('span', 'winner-lab', head);
    var headP1 = el('span', 'winner-num', head);
    var headP2 = el('span', 'winner-num', head);
    var rows = WINNER_ROWS.map(function (r) {
      var row = el('div', 'winner-row', table);
      var lab = el('span', 'winner-lab', row); lab.textContent = r[0];
      var n1 = el('span', 'winner-num', row);
      var n2 = el('span', 'winner-num', row);
      return { key: r[1], n1: n1, n2: n2, row: row };
    });
    var foot = el('div', 'winner-foot', w);
    foot.textContent = 'PRESS ENTER — REMATCH';
    return { el: w, title: title, sub: sub, headP1: headP1, headP2: headP2, rows: rows };
  }

  function showWinner(w, stats) {
    w.title.textContent = stats.winner + ' WINS';
    w.title.style.color = stats.winnerColor || '#ffd23e';
    w.sub.textContent = stats.score + ' · BEST OF 3 · ' + stats.duration_s + ' S';
    w.headP1.textContent = stats.p1.fighter;
    w.headP2.textContent = stats.p2.fighter;
    w.headP1.style.color = stats.p1.color;
    w.headP2.style.color = stats.p2.color;
    // the winner's column is highlighted so the result reads at a glance
    w.rows.forEach(function (r) {
      r.n1.textContent = String(stats.p1[r.key]);
      r.n2.textContent = String(stats.p2[r.key]);
    });
    w.el.style.display = 'flex';
  }

  function hideWinner(w) {
    w.el.style.display = 'none';
  }

  function setPips(pips, won) {
    for (var i = 0; i < 2; i++) pips[i].classList.toggle('won', i < won);
  }

  function update(h, s) {
    // s: {p1:{health,meter,roundsWon,guard}, p2:{...}, timer, round, p2cpu}
    // p2cpu: P2 is AI-controlled right now — small "P2 (CPU)" tag only, never
    // the main identity; it hides the moment a human P2 presses a key.
    h.p2tag.style.display = s.p2cpu ? 'block' : 'none';
    h.p1fill.style.width = s.p1.health + '%';
    h.p2fill.style.width = s.p2.health + '%';
    // guard meter: drains when a blow is blocked, refills when not blocking;
    // the bar flashes red when the guard is nearly broken
    h.p1guardFill.style.width = (s.p1.guard != null ? s.p1.guard : 100) + '%';
    h.p2guardFill.style.width = (s.p2.guard != null ? s.p2.guard : 100) + '%';
    h.p1guardFill.classList.toggle('low', (s.p1.guard != null ? s.p1.guard : 100) <= 25);
    h.p2guardFill.classList.toggle('low', (s.p2.guard != null ? s.p2.guard : 100) <= 25);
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

  window.EMBER.ui = { buildHUD, setFighters, buildSelect, buildWinner, showWinner, hideWinner, SELECT_DEFS, STAGE_DEFS, update, callout, banner, showCombo, damageNumber };
})();
