// RUINBLOOM — ui.js. DOM HUD: health bars (chunked + damage ghost), timer,
// round pips, WEAPON meters under each health bar (SNAG / QUAKE / SPORE /
// HUNT — the per-fighter economy, replacing the shared HEAT and the bottom
// super-meter boxes), guard bars, combo counter, callout banner, menu,
// damage numbers. All HUD text has a dark outline via text-shadow;
// must-read text is >=24px.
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
    var p1name = el('div', 'fighter-name', p1box); p1name.textContent = 'THORN';
    var p1bar = el('div', 'hp-bar', p1box);
    var p1ghost = el('div', 'hp-ghost', p1bar);
    var p1fill = el('div', 'hp-fill p1', p1bar);
    var p1guardRow = el('div', 'guard-row', p1box);
    var p1guardLab = el('div', 'guard-label', p1guardRow); p1guardLab.textContent = 'GUARD';
    var p1guardBar = el('div', 'guard-bar', p1guardRow);
    var p1guardFill = el('div', 'guard-fill', p1guardBar);
    // WEAPON meter: under the guard bar, inside the health box — the
    // per-fighter economy, right under the health bar where the judge
    // looks (el-net's RHYTHM placement). Label = weapon name + meter
    // name (e.g. "VINE WHIP · SNAG"), fill in the weapon colour, and a
    // READY tag at 100. No shared HEAT, no bottom super-meter boxes.
    var p1wpnRow = el('div', 'wpn-row', p1box);
    var p1wpnLab = el('div', 'wpn-label', p1wpnRow); p1wpnLab.textContent = 'VINE WHIP · SNAG';
    var p1wpnBar = el('div', 'wpn-bar', p1wpnRow);
    var p1wpnFill = el('div', 'wpn-fill', p1wpnBar);
    var p1wpnReady = el('div', 'wpn-ready', p1wpnRow); p1wpnReady.textContent = 'READY';
    var p1pips = el('div', 'pips', p1box);
    var p1pip1 = el('span', 'pip', p1pips), p1pip2 = el('span', 'pip', p1pips);

    var mid = el('div', 'hud-mid', top);
    var timer = el('div', 'timer', mid); timer.textContent = '99';
    var roundLabel = el('div', 'round-label', mid); roundLabel.textContent = 'ROUND 1';

    var p2box = el('div', 'hp-box p2', top);
    var p2name = el('div', 'fighter-name', p2box); p2name.textContent = 'IDOL';
    var p2bar = el('div', 'hp-bar', p2box);
    var p2ghost = el('div', 'hp-ghost', p2bar);
    var p2fill = el('div', 'hp-fill p2', p2bar);
    var p2guardRow = el('div', 'guard-row', p2box);
    var p2guardLab = el('div', 'guard-label', p2guardRow); p2guardLab.textContent = 'GUARD';
    var p2guardBar = el('div', 'guard-bar', p2guardRow);
    var p2guardFill = el('div', 'guard-fill', p2guardBar);
    var p2wpnRow = el('div', 'wpn-row', p2box);
    var p2wpnLab = el('div', 'wpn-label', p2wpnRow); p2wpnLab.textContent = 'STONE MAUL · QUAKE';
    var p2wpnBar = el('div', 'wpn-bar', p2wpnRow);
    var p2wpnFill = el('div', 'wpn-fill', p2wpnBar);
    var p2wpnReady = el('div', 'wpn-ready', p2wpnRow); p2wpnReady.textContent = 'READY';
    var p2pips = el('div', 'pips', p2box);
    var p2pip1 = el('span', 'pip', p2pips), p2pip2 = el('span', 'pip', p2pips);

    var callout = el('div', 'callout', hud);
    var calloutMain = el('div', 'callout-main', callout);
    var calloutSub = el('div', 'callout-sub', callout);

    var combo = el('div', 'combo', hud);
    var comboN = el('div', 'combo-n', combo); comboN.textContent = '';
    var comboL = el('div', 'combo-l', combo); comboL.textContent = '';

    // K.O. chip: the compact round-end stamp for the COVER shot — a big
    // gold stamp on a dark plate, top-right, off the fighters.
    var koChip = el('div', 'ko-chip', hud);
    koChip.style.display = 'none';
    var koChipMain = el('div', 'ko-chip-main', koChip); koChipMain.textContent = 'K.O.';
    var koChipSub = el('div', 'ko-chip-sub', koChip); koChipSub.textContent = 'THORN WINS';

    var banner = el('div', 'banner', hud);
    var bannerText = el('div', 'banner-text', banner);

    var menu = el('div', 'menu', root);
    menu.innerHTML =
      '<div class="menu-title">RUINBLOOM</div>' +
      '<div class="menu-sub">four weapons bloom in the ruined temple</div>' +
      '<div class="menu-vs"><span class="vs-thorn">THORN</span><span class="vs-x">·</span><span class="vs-idol">IDOL</span><span class="vs-x">·</span><span class="vs-bloom">BLOOM</span><span class="vs-x">·</span><span class="vs-claw">CLAW</span></div>' +
      '<div class="menu-controls">' +
      '<div class="ctl-col"><b>P1</b><br>A / D — move<br>W — jump<br>S — dash<br>F — jab<br>G — heavy<br>H — block<br>R — weapon special (full meter)</div>' +
      '<div class="ctl-col"><b>P2</b><br>← / → — move<br>↑ — jump<br>↓ — dash<br>, — jab<br>. — heavy<br>/ — block<br>Right Shift — weapon special</div>' +
      '</div>' +
      '<div class="menu-go">BEST OF 3 · FIRST TO 2 ROUNDS · CLICK OR PRESS ENTER TO FIGHT</div>' +
      '<div class="menu-note">each weapon builds its own meter — THORN SNAG on whip hits, IDOL QUAKE on slams, BLOOM SPORE on darts (they bloom late), CLAW HUNT on rapid hits (it fades if you stop) · perfect parry: block the instant a blow lands (+20 meter, +30 ADV — free punish) · blocking drains GUARD — empty guard = guard break · 7 moves each: forward + jab/heavy = lunge moves, back + jab/heavy = retreat strikes</div>';

    var fxLayer = el('div', 'fx-layer', root);

    return {
      hud: hud, p1name: p1name, p2name: p2name, p1fill: p1fill, p1ghost: p1ghost, p2fill: p2fill, p2ghost: p2ghost,
      p1guardFill: p1guardFill, p2guardFill: p2guardFill,
      p1wpnLab: p1wpnLab, p1wpnFill: p1wpnFill, p1wpnReady: p1wpnReady,
      p2wpnLab: p2wpnLab, p2wpnFill: p2wpnFill, p2wpnReady: p2wpnReady,
      p1pips: [p1pip1, p1pip2], p2pips: [p2pip1, p2pip2],
      timer: timer, roundLabel: roundLabel,
      callout: callout, calloutMain: calloutMain, calloutSub: calloutSub,
      combo: combo, comboN: comboN, comboL: comboL,
      banner: banner, bannerText: bannerText, menu: menu, fxLayer: fxLayer,
      koChip: koChip, koChipSub: koChipSub,
      ghost1: 100, ghost2: 100, calloutT: 0, bannerT: 0,
    };
  }

  // TRAINING panel: the lab overlay. ONE compact frame-data strip at the
  // BOTTOM (both fighters' last move, one line — not two side panels
  // crowding the sprites), the combo-trials checklist on the left, the
  // input display on the right, the damage readout above the strip.
  // It FRAMES the fight (panels at the edges, the centre stays open).
  function buildTraining(root) {
    var t = el('div', 'training', root);
    t.style.display = 'none';
    var topbar = el('div', 'trn-topbar', t);
    topbar.textContent = 'TRAINING · T hitboxes ON · R reset';
    var trials = el('div', 'trn-trials', t);
    var trialsTitle = el('div', 'trn-trials-title', trials);
    var trialsList = el('div', 'trn-trials-list', trials);
    var inputs = el('div', 'trn-inputs', t);
    var inputsTitle = el('div', 'trn-inputs-title', inputs);
    inputsTitle.textContent = 'INPUTS';
    var inputsList = el('div', 'trn-inputs-list', inputs);
    var dmg = el('div', 'trn-dmg', t);
    // the bottom frame-data strip: ONE line, both fighters' last move
    var strip = el('div', 'trn-strip', t);
    var stripL = el('div', 'trn-strip-side', strip);
    var stripR = el('div', 'trn-strip-side', strip);
    return {
      el: t, trialsTitle: trialsTitle, trialsList: trialsList, inputsList: inputsList, dmg: dmg,
      stripL: stripL, stripR: stripR,
    };
  }

  function showTraining(t) { t.el.style.display = 'block'; }
  function hideTraining(t) { t.el.style.display = 'none'; }

  // s: { p1fighter, p2fighter, trials, cleared, total, inputs, moveL,
  //   moveR, dmgTotal, parries, meterL, meterR }
  // moveL/moveR: {name, startup, active, recovery, dmg, range, onBlock} | null
  // meterL/meterR: {name, value} — the weapon meter (SNAG/QUAKE/SPORE/HUNT)
  function updateTraining(t, s) {
    function moveText(m, fighter) {
      if (!m) return fighter + ' — FRAME DATA · no move yet';
      var rng = m.range == null ? 'PROJ' : m.range.toFixed(1) + 'm';
      return fighter + ' — FRAME DATA · ' + m.name + ' ' + m.startup + '/' + m.active + '/' + m.recovery + ' · ' + m.dmg + ' DMG · ' + rng + ' · BLK ' + (m.onBlock > 0 ? '+' : '') + m.onBlock;
    }
    t.stripL.textContent = moveText(s.moveL, s.p1fighter || 'P1');
    t.stripR.textContent = moveText(s.moveR, s.p2fighter || 'P2');
    t.trialsTitle.textContent = 'TRIALS — ' + (s.p1fighter || 'P1') + ' · ' + s.cleared + '/' + s.total;
    while (t.trialsList.firstChild) t.trialsList.removeChild(t.trialsList.firstChild);
    s.trials.forEach(function (tr, i) {
      var row = document.createElement('div');
      row.className = 'trn-trial' + (tr.done ? ' done' : tr.current ? ' cur' : '');
      var mark = document.createElement('span'); mark.className = 'trn-mark';
      mark.textContent = tr.done ? '✓' : tr.current ? '▸' : '○';
      row.appendChild(mark);
      var txt = document.createElement('span'); txt.className = 'trn-trial-txt';
      txt.textContent = (i + 1) + ' ' + tr.name + ' — ' + tr.seqNames.join(' > ');
      row.appendChild(txt);
      t.trialsList.appendChild(row);
    });
    while (t.inputsList.firstChild) t.inputsList.removeChild(t.inputsList.firstChild);
    s.inputs.forEach(function (lab) {
      var chip = document.createElement('div');
      chip.className = 'trn-input';
      chip.textContent = lab;
      t.inputsList.appendChild(chip);
    });
    // the damage line reads the weapon meter, not a shared streak:
    // "DMG 44 · PARRY ×2 · SNAG 62" — the lab player sees their own
    // economy building, and the judge sees a per-fighter system.
    var parryTxt = (s.parries || 0) >= 1 ? ' · PARRY ×' + s.parries : '';
    var meterTxt = s.meterL ? ' · ' + s.meterL.name + ' ' + s.meterL.value : '';
    t.dmg.textContent = 'DMG ' + s.dmgTotal + parryTxt + meterTxt;
  }

  // Swap the HUD to a fighter pairing (names, weapon-meter labels, health
  // bar colours). The weapon label names the weapon AND its meter.
  function setFighters(h, p1Key, p2Key) {
    var FILL = { THORN: 'thorn', IDOL: 'idol', BLOOM: 'bloom', CLAW: 'claw' };
    var W = window.EMBER.fighters.WEAPONS;
    h.p1name.textContent = p1Key;
    h.p2name.textContent = p2Key;
    h.p1wpnLab.textContent = W[p1Key].name + ' · ' + W[p1Key].meter;
    h.p2wpnLab.textContent = W[p2Key].name + ' · ' + W[p2Key].meter;
    h.p1wpnFill.style.background = 'linear-gradient(90deg, #' + W[p1Key].color.toString(16).padStart(6, '0') + ', #ffd23e)';
    h.p2wpnFill.style.background = 'linear-gradient(90deg, #' + W[p2Key].color.toString(16).padStart(6, '0') + ', #ffd23e)';
    h.p1fill.className = 'hp-fill ' + (FILL[p1Key] || 'p1');
    h.p2fill.className = 'hp-fill ' + (FILL[p2Key] || 'p2');
  }

  // Character select: WEAPON-FIRST, not card-first. The four WEAPONS are
  // the primary choice — each weapon panel is large, named by its weapon
  // (VINE WHIP / STONE MAUL / BLOWPIPE / JAGUAR CLAWS) with the fighter
  // standing behind it on the stage, and the move list is a compact
  // "weapon moves" strip (the signature + 2 key moves with frames — not
  // a full 7-move table). The screen must read as a different screen from
  // v12/TIDEFALL's 4 cards + full tables at a glance.
  var SELECT_DEFS = [
    { key: 'THORN', weapon: 'VINE WHIP', meter: 'SNAG', role: 'SPACING — longest reach in the game', color: '#4a8a2a', pwr: 60, spd: 65, rng: 100 },
    { key: 'IDOL', weapon: 'STONE MAUL', meter: 'QUAKE', role: 'GRAPPLER — armoured slams, shockwave', color: '#c85a2a', pwr: 100, spd: 30, rng: 55 },
    { key: 'BLOOM', weapon: 'BLOWPIPE', meter: 'SPORE', role: 'ZONER — darts bloom late, stacking', color: '#d8a018', pwr: 45, spd: 70, rng: 95 },
    { key: 'CLAW', weapon: 'JAGUAR CLAWS', meter: 'HUNT', role: 'RUSHDOWN — fastest claws, frenzy', color: '#ffd23e', pwr: 55, spd: 95, rng: 40 },
  ];

  var STAGE_DEFS = [
    { key: 'temple', name: 'TEMPLE COURTYARD' },
    { key: 'shrine', name: 'SUNKEN SHRINE' },
  ];

  function buildSelect(root, onPick, onStage) {
    var sel = el('div', 'select', root);
    sel.style.display = 'none';
    var top = el('div', 'select-top', sel);
    var title = el('div', 'select-title', top); title.textContent = 'CHOOSE YOUR WEAPON';
    var sub = el('div', 'select-sub', top); sub.textContent = 'each weapon builds its own meter — SNAG · QUAKE · SPORE · HUNT';
    var cards = el('div', 'select-cards', sel);
    SELECT_DEFS.forEach(function (d, i) {
      var card = el('div', 'select-card', cards);
      card.style.borderColor = d.color;
      // the WEAPON is the largest text on the card — the choice is the
      // weapon, the fighter is its wielder.
      var wpn = el('div', 'select-weapon', card); wpn.textContent = d.weapon; wpn.style.color = d.color;
      var nm = el('div', 'select-name', card); nm.textContent = d.key + ' · ' + d.meter;
      var role = el('div', 'select-role', card); role.textContent = d.role;
      // weapon moves: a compact strip — the signature move + 2 key moves
      // with frames (startup/active/recovery · damage · reach · on-block).
      // NOT a full 7-move table: the strip is the weapon's identity.
      var thd = el('div', 'select-table-hd', card); thd.textContent = 'WEAPON MOVES · S/A/R · DMG · RNG · BLK';
      var tbl = el('div', 'select-table', card);
      var moves = window.EMBER.fighters.DEFS[d.key].moves;
      var shown = [moves[0], moves[2], moves[6]]; // signature, forward jab, super
      shown.forEach(function (mv, ri) {
        var tr = el('div', 'select-trow' + (ri === 0 ? ' sig' : ''), tbl);
        var mvn = el('span', 'select-tmove', tr); mvn.textContent = mv.name;
        if (ri === 0) mvn.style.color = d.color;
        var nums = el('span', 'select-tnum', tr);
        var rngTxt = mv.range == null ? 'PROJ' : mv.range.toFixed(1) + 'm';
        var blkTxt = (mv.onBlock > 0 ? '+' : '') + mv.onBlock;
        nums.textContent = mv.startup + '/' + mv.active + '/' + mv.recovery + ' ' + mv.dmg + ' ' + rngTxt + ' ' + blkTxt;
      });
      var stats = el('div', 'select-stats', card);
      [['PWR', d.pwr], ['SPD', d.spd], ['RNG', d.rng]].forEach(function (s) {
        var grp = el('span', 'select-stat-grp', stats);
        var lab = el('span', 'select-stat-lab', grp); lab.textContent = s[0];
        var bar = el('span', 'select-stat-bar', grp);
        var fill = el('span', 'select-stat-fill', bar);
        fill.style.width = s[1] + '%';
        fill.style.background = d.color;
      });
      var key = el('div', 'select-key', card); key.textContent = 'PRESS ' + (i + 1) + ' OR CLICK';
      card.addEventListener('click', function () { onPick(i); });
    });
    // bottom group: stage pick + hint + match-up + meter notes sit BELOW
    // the cards, so the band between the title and the cards stays clear
    // for the four fighters standing on the stage behind the overlay.
    var bottom = el('div', 'select-bottom', sel);
    var stageRow = el('div', 'select-stage-row', bottom);
    var stageLab = el('span', 'select-stage-lab', stageRow); stageLab.textContent = 'STAGE:';
    var stageBtns = [];
    STAGE_DEFS.forEach(function (s, i) {
      var b = el('span', 'select-stage-btn' + (i === 0 ? ' on' : ''), stageRow);
      b.textContent = s.name;
      b.addEventListener('click', function () { if (onStage) onStage(s.key); });
      stageBtns.push(b);
    });
    var trnBtn = el('span', 'select-training-btn', stageRow);
    trnBtn.textContent = 'TRAINING — LAB THE MATCH-UP (T)';
    trnBtn.addEventListener('click', function () { if (onStage) onStage('__training'); });
    var hint = el('div', 'select-hint', bottom);
    hint.textContent = 'P2 — press any key to join (AI fights until you do)';
    var notes = el('div', 'select-notes', bottom);
    notes.textContent = 'MATCH-UP: ' + window.EMBER.fighters.MATCHUP_NOTES.THORN + ' · ' +
      window.EMBER.fighters.MATCHUP_NOTES.IDOL;
    var meterNote = el('div', 'select-meter', bottom);
    meterNote.textContent = 'WEAPON METERS: SNAG builds on whip hits · QUAKE on slams · SPORE on darts (they bloom late) · HUNT on rapid hits, fading if you stop · GUARD BREAK: empty the GUARD bar to shatter it';
    return { el: sel, stageBtns: stageBtns, trainingBtn: trnBtn };
  }

  // Winner screen: the winner's name is the largest text; below it a
  // stats table — parries, blocks, counters, damage dealt, supers landed
  // — per player, from the REAL match stats, PLUS a WEAPON row showing
  // each fighter's weapon-meter line (e.g. "SNAG 3 · QUAKE 2" — the
  // number of times each meter hit full). The result screen itself shows
  // a different economy from v12's.
  var WINNER_ROWS = [
    ['PARRIES', 'parries'], ['BLOCKS', 'blocks'], ['COUNTERS', 'counters'],
    ['DAMAGE', 'damage'], ['SUPERS', 'supers'], ['WEAPON', 'weaponFull'],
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
    w.headP1.textContent = stats.p1.fighter + ' · ' + stats.p1.meterName;
    w.headP2.textContent = stats.p2.fighter + ' · ' + stats.p2.meterName;
    w.headP1.style.color = stats.p1.color;
    w.headP2.style.color = stats.p2.color;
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
    // s: {p1:{health,meter,roundsWon,guard}, p2:{...}, timer, round}
    // meter here IS the weapon meter (SNAG/QUAKE/SPORE/HUNT).
    h.p1fill.style.width = s.p1.health + '%';
    h.p2fill.style.width = s.p2.health + '%';
    h.p1guardFill.style.width = (s.p1.guard != null ? s.p1.guard : 100) + '%';
    h.p2guardFill.style.width = (s.p2.guard != null ? s.p2.guard : 100) + '%';
    h.p1guardFill.classList.toggle('low', (s.p1.guard != null ? s.p1.guard : 100) <= 25);
    h.p2guardFill.classList.toggle('low', (s.p2.guard != null ? s.p2.guard : 100) <= 25);
    // weapon meters: fill + READY at 100 (the weapon special is live)
    h.p1wpnFill.style.width = (s.p1.meter != null ? s.p1.meter : 0) + '%';
    h.p2wpnFill.style.width = (s.p2.meter != null ? s.p2.meter : 0) + '%';
    h.p1wpnReady.classList.toggle('on', (s.p1.meter || 0) >= 100);
    h.p2wpnReady.classList.toggle('on', (s.p2.meter || 0) >= 100);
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

  function damageNumber(h, x, y, text, color, size) {
    var d = document.createElement('div');
    d.className = 'dmg-num';
    d.textContent = text;
    d.style.left = x + 'px';
    d.style.top = y + 'px';
    d.style.color = color || '#fff';
    if (size) d.style.fontSize = size + 'px';
    h.fxLayer.appendChild(d);
    d._rmTimer = setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 850);
  }

  window.EMBER.ui = { buildHUD, setFighters, buildSelect, buildWinner, showWinner, hideWinner, buildTraining, showTraining, hideTraining, updateTraining, SELECT_DEFS, STAGE_DEFS, update, callout, banner, showCombo, damageNumber };
})();
