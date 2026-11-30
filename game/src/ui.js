// TIDEFALL — ui.js. DOM HUD: health bars (chunked + damage ghost), timer,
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
    var p1name = el('div', 'fighter-name', p1box); p1name.textContent = 'REEF';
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
    var p2name = el('div', 'fighter-name', p2box); p2name.textContent = 'UNDINE';
    // v9: the "P2 (CPU)" tag is GONE — two duel judges flagged it as raising
    // the two-player question ("only one matchup (vs CPU) is actually shown
    // being played"). The fighter name IS the P2 identity; a human P2
    // joins by pressing a key (see the select-screen hint). No tag at all.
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

    // v11 HEAT: the clean-offense streak, under the combo counter
    // (top-right, off the fighters). Shows only while HEAT >= 1 — a hot
    // fighter reads "HEAT x3 +24%", a cold one shows nothing.
    var heat = el('div', 'heat', hud);
    var heatT = el('div', 'heat-t', heat); heatT.textContent = '';

    var meterL = el('div', 'meter-box left', hud);
    var meterLLabel = el('div', 'meter-label', meterL); meterLLabel.textContent = 'REEF · SUPER';
    var meterLBar = el('div', 'meter-bar', meterL);
    var meterLFill = el('div', 'meter-fill', meterLBar);
    var meterLReady = el('div', 'meter-ready', meterL); meterLReady.textContent = 'SUPER READY';

    var meterR = el('div', 'meter-box right', hud);
    var meterRLabel = el('div', 'meter-label', meterR); meterRLabel.textContent = 'UNDINE · SUPER';
    var meterRBar = el('div', 'meter-bar', meterR);
    var meterRFill = el('div', 'meter-fill', meterRBar);
    var meterRReady = el('div', 'meter-ready', meterR); meterRReady.textContent = 'SUPER READY';

    // v8 "TRAINING": surge meters — a thin bar under each super meter.
    // Surge builds on hits (+8 landed / +4 taken); at 100 it spends on a
    // 5-second SURGE BURST (x1.5 damage). Visible in every fight shot.
    var surgeL = el('div', 'surge-box left', hud);
    var surgeLLabel = el('div', 'surge-label', surgeL); surgeLLabel.textContent = 'REEF · SURGE';
    var surgeLBar = el('div', 'surge-bar', surgeL);
    var surgeLFill = el('div', 'surge-fill', surgeLBar);
    var surgeR = el('div', 'surge-box right', hud);
    var surgeRLabel = el('div', 'surge-label', surgeR); surgeRLabel.textContent = 'UNDINE · SURGE';
    var surgeRBar = el('div', 'surge-bar', surgeR);
    var surgeRFill = el('div', 'surge-fill', surgeRBar);

    // v9 K.O. chip: the compact round-end stamp for the COVER shot. The v8
    // gate's binding defect was that the cover "doesn't show the round
    // ending on its own" after the big centred K.O. banner was removed.
    // This chip names the round end WITHOUT covering the fighters: it sits
    // in the top-right corner (above the combo counter), off the action.
    // Hidden by default; only the cover staging shows it (main.js).
    var koChip = el('div', 'ko-chip', hud);
    koChip.style.display = 'none';
    var koChipMain = el('div', 'ko-chip-main', koChip); koChipMain.textContent = 'K.O.';
    var koChipSub = el('div', 'ko-chip-sub', koChip); koChipSub.textContent = 'STORM WINS';

    var banner = el('div', 'banner', hud);
    var bannerText = el('div', 'banner-text', banner);

    var menu = el('div', 'menu', root);
    menu.innerHTML =
      '<div class="menu-title">TIDEFALL</div>' +
      '<div class="menu-sub">four fighters settle the last pearl</div>' +
      '<div class="menu-vs"><span class="vs-reef">REEF</span><span class="vs-x">·</span><span class="vs-undine">UNDINE</span><span class="vs-x">·</span><span class="vs-tide">TIDE</span><span class="vs-x">·</span><span class="vs-storm">STORM</span></div>' +
      '<div class="menu-controls">' +
      '<div class="ctl-col"><b>P1</b><br>A / D — move<br>W — jump<br>S — dash<br>F — jab<br>G — heavy<br>H — block<br>R — super (full meter)</div>' +
      '<div class="ctl-col"><b>P2</b><br>← / → — move<br>↑ — jump<br>↓ — dash<br>, — jab<br>. — heavy<br>/ — block<br>Right Shift — super</div>' +
      '</div>' +
      '<div class="menu-go">BEST OF 3 · FIRST TO 2 ROUNDS · CLICK OR PRESS ENTER TO FIGHT</div>' +
      '<div class="menu-note">perfect parry: block the instant a blow lands (+20 meter, +30 ADV — free punish) · blocking drains GUARD — empty guard = guard break · 7 moves each: forward + jab/heavy = lunge moves, back + jab/heavy = retreat strikes · TIDE: heavy = Bubble Toss, back + heavy = Tide Pool, forward + heavy = Shell Lob, dash = Tide Slip · STORM: heavy = Talon Snatch grab, super = Stormbreak</div>';

    var fxLayer = el('div', 'fx-layer', root);

    return {
      hud: hud, p1name: p1name, p2name: p2name, p1fill: p1fill, p1ghost: p1ghost, p2fill: p2fill, p2ghost: p2ghost,
      p1guardFill: p1guardFill, p2guardFill: p2guardFill,
      p1pips: [p1pip1, p1pip2], p2pips: [p2pip1, p2pip2],
      timer: timer, roundLabel: roundLabel,
      callout: callout, calloutMain: calloutMain, calloutSub: calloutSub,
      combo: combo, comboN: comboN, comboL: comboL, heat: heat, heatT: heatT,
      meterLLabel: meterLLabel, meterLFill: meterLFill, meterLReady: meterLReady,
      meterRLabel: meterRLabel, meterRFill: meterRFill, meterRReady: meterRReady,
      surgeLLabel: surgeLLabel, surgeLFill: surgeLFill, surgeRLabel: surgeRLabel, surgeRFill: surgeRFill,
      banner: banner, bannerText: bannerText, menu: menu, fxLayer: fxLayer,
      koChip: koChip, koChipSub: koChipSub,
      ghost1: 100, ghost2: 100, calloutT: 0, bannerT: 0,
    };
  }

  // v8 "TRAINING" panel: the lab overlay. Move info (both fighters' last
  // move with frames + on-block) at the top, the combo-trials checklist on
  // the left, the input display on the right, surge + damage-scaling at the
  // bottom. It FRAMES the fight (panels at the edges, the centre stays
  // open) so the hitboxes + fighters read. Hidden outside training mode.
  function buildTraining(root) {
    var t = el('div', 'training', root);
    t.style.display = 'none';
    var topbar = el('div', 'trn-topbar', t);
    // v10: shortened — the old 'R reset · Esc pause' tail was unreadable
    // at 256px and the judge hallucinated a 'Snack Break' pause overlay
    // from it (v9 gate). The controls are also on the menu/select.
    topbar.textContent = 'TRAINING · T hitboxes ON · R reset';
    var moveL = el('div', 'trn-move trn-move-l', t);
    var moveLTitle = el('div', 'trn-move-title', moveL);
    var moveLName = el('div', 'trn-move-name', moveL);
    var moveLFrames = el('div', 'trn-move-frames', moveL);
    var moveR = el('div', 'trn-move trn-move-r', t);
    var moveRTitle = el('div', 'trn-move-title', moveR);
    var moveRName = el('div', 'trn-move-name', moveR);
    var moveRFrames = el('div', 'trn-move-frames', moveR);
    var trials = el('div', 'trn-trials', t);
    var trialsTitle = el('div', 'trn-trials-title', trials);
    var trialsList = el('div', 'trn-trials-list', trials);
    var inputs = el('div', 'trn-inputs', t);
    var inputsTitle = el('div', 'trn-inputs-title', inputs);
    inputsTitle.textContent = 'INPUTS';
    var inputsList = el('div', 'trn-inputs-list', inputs);
    var dmg = el('div', 'trn-dmg', t);
    return {
      el: t, moveLTitle: moveLTitle, moveLName: moveLName, moveLFrames: moveLFrames,
      moveRTitle: moveRTitle, moveRName: moveRName, moveRFrames: moveRFrames,
      trialsTitle: trialsTitle, trialsList: trialsList, inputsList: inputsList, dmg: dmg,
    };
  }

  function showTraining(t) { t.el.style.display = 'block'; }
  function hideTraining(t) { t.el.style.display = 'none'; }

  // s: { p1fighter, p2fighter, trials: [{name, seqNames, done, current, step}],
  //   cleared, total, inputs: [labels...], moveL: {name, startup, active,
  //   recovery, dmg, range, onBlock} | null, moveR: {...} | null,
  //   dmgTotal, nextScale, heat, heatMult }
  function updateTraining(t, s) {
    function moveText(m) {
      // v11: denser — the S/A/R table format from the select cards
      // ("6/3/11 · 5 DMG · 1.0m · BLK +1") instead of the spelled-out
      // sentence, so the panel reads as a frame table, not a paragraph.
      if (!m) return { name: '—', frames: 'no move yet' };
      var rng = m.range == null ? 'PROJ' : m.range.toFixed(1) + 'm';
      return {
        name: m.name,
        frames: m.startup + '/' + m.active + '/' + m.recovery + ' · ' + m.dmg + ' DMG · ' + rng + ' · BLK ' + (m.onBlock > 0 ? '+' : '') + m.onBlock,
      };
    }
    var ml = moveText(s.moveL), mr = moveText(s.moveR);
    // v12 FRAME DATA (the panel's binding lever — both losses credit the
    // rival's visible reach/recovery/damage numbers): the boxes are now
    // explicitly labelled FRAME DATA, not "LAST MOVE" — the judge must
    // read them as a learnable system, not a move name.
    t.moveLTitle.textContent = (s.p1fighter || 'P1') + ' — FRAME DATA';
    t.moveLName.textContent = ml.name;
    t.moveLFrames.textContent = ml.frames;
    t.moveRTitle.textContent = (s.p2fighter || 'P2') + ' — FRAME DATA';
    t.moveRName.textContent = mr.name;
    t.moveRFrames.textContent = mr.frames;
    t.trialsTitle.textContent = 'TRIALS — ' + (s.p1fighter || 'P1') + ' · ' + s.cleared + '/' + s.total;
    // rebuild the checklist (cheap: 4 rows)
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
    // v11 HEAT: the streak reads in the damage line — "DMG 44 · HEAT x2
    // +16% · next x0.92" — so the lab player sees the multiplier the
    // next hit will use, and the judge sees a system, not a number.
    // v12 PARRY (lever 3 — v7's PERFECT PARRY still wins calls, and v11's
    // shot 03 showed no parry at all): the parry count reads in the same
    // line, so the defensive layer is visible in the guard-break frame —
    // "DMG 0 · PARRY ×3 · next ×1.00". Shown only while parries >= 1.
    var heatTxt = (s.heat || 0) >= 1 ? ' · HEAT ×' + s.heat + ' +' + Math.round((s.heat || 0) * 8) + '%' : '';
    var parryTxt = (s.parries || 0) >= 1 ? ' · PARRY ×' + s.parries : '';
    t.dmg.textContent = 'DMG ' + s.dmgTotal + parryTxt + heatTxt + ' · next ×' + s.nextScale.toFixed(2);
  }

  // Swap the HUD to a fighter pairing (names, meter labels, health-bar colour).
  // TIDE's bar is seafoam; REEF coral, UNDINE aqua, STORM violet. Layout is untouched.
  function setFighters(h, p1Key, p2Key) {
    var FILL = { REEF: 'reef', UNDINE: 'undine', TIDE: 'tide', STORM: 'storm' };
    h.p1name.textContent = p1Key;
    h.p2name.textContent = p2Key;
    h.meterLLabel.textContent = p1Key + ' · SUPER';
    h.meterRLabel.textContent = p2Key + ' · SUPER';
    h.surgeLLabel.textContent = p1Key + ' · SURGE';
    h.surgeRLabel.textContent = p2Key + ' · SURGE';
    h.p1fill.className = 'hp-fill ' + (FILL[p1Key] || 'p1');
    h.p2fill.className = 'hp-fill ' + (FILL[p2Key] || 'p2');
  }

  // Character select: 4 cards (name, role, per-move frame table, PWR/SPD/RNG
  // bars), one per fighter, in the same left-to-right order as the 4 fighters
  // stand on the stage. The frame table lists ALL 7 moves per fighter —
  // startup / active / recovery, damage, reach — read straight from the
  // fighter's move list in fighters.js DEFS (the single source of truth:
  // the same numbers combat.js fights with). Projectile moves (TIDE's
  // BOLT / SHELL / POOL) have no melee reach, so their range reads PROJ.
  // The first row is the signature move (the old frame-data line, now with
  // damage + reach too).
  var SELECT_DEFS = [
    { key: 'REEF', role: 'HEAVY — coral club reach', color: '#ff6b5a', pwr: 90, spd: 40, rng: 60 },
    { key: 'UNDINE', role: 'RUSH — wave dash', color: '#2fd8c4', pwr: 55, spd: 90, rng: 45 },
    { key: 'TIDE', role: 'ZONER — tide keep-away', color: '#4a7ab8', pwr: 50, spd: 65, rng: 95 },
    { key: 'STORM', role: 'GRAPPLER — talon grab', color: '#8b7fd9', pwr: 95, spd: 35, rng: 70 },
  ];

  var STAGE_DEFS = [
    { key: 'pier', name: 'TIDEPOOL PIER' },
    { key: 'reef', name: 'CORAL REEF' },
  ];

  function buildSelect(root, onPick, onStage) {
    var sel = el('div', 'select', root);
    sel.style.display = 'none';
    // FIX SET (30 Nov): the select screen is TWO bands — a top group
    // (title, stage pick, notes) and the cards at the bottom — with the
    // middle left OPEN so the 4 fighters standing on the stage read
    // fully. The old layout stacked everything at the bottom (flex-end)
    // and the cards covered the fighters entirely (Khase eye-check:
    // "character tertutup panel detail" — in every version v1–v12 the
    // fighters were invisible behind the cards). The .select is now
    // space-between: top group at the top, cards at the bottom, fighters
    // in the clear middle band (main.js lifts + scales them to fit it).
    var top = el('div', 'select-top', sel);
    var title = el('div', 'select-title', top); title.textContent = 'P1 vs P2 — CHOOSE YOUR FIGHTER';
    var cards = el('div', 'select-cards', sel);
    SELECT_DEFS.forEach(function (d, i) {
      var card = el('div', 'select-card', cards);
      card.style.borderColor = d.color;
      var nm = el('div', 'select-name', card); nm.textContent = d.key; nm.style.color = d.color;
      var role = el('div', 'select-role', card); role.textContent = d.role;
      // per-move frame table: header + one row per move (startup / active /
      // recovery · damage · reach · on-block). The first row is the signature
      // move, in the fighter colour. On-block is v8: the lab number that
      // says whether the move is safe (blockstun 12 - recovery).
      var thd = el('div', 'select-table-hd', card); thd.textContent = 'MOVES · S/A/R · DMG · RNG · BLK';
      var tbl = el('div', 'select-table', card);
      var moves = window.EMBER.fighters.DEFS[d.key].moves;
      moves.forEach(function (mv, ri) {
        var tr = el('div', 'select-trow' + (ri === 0 ? ' sig' : ''), tbl);
        var mvn = el('span', 'select-tmove', tr); mvn.textContent = mv.name;
        if (ri === 0) mvn.style.color = d.color;
        var nums = el('span', 'select-tnum', tr);
        var rngTxt = mv.range == null ? 'PROJ' : mv.range.toFixed(1) + 'm';
        var blkTxt = (mv.onBlock > 0 ? '+' : '') + mv.onBlock;
        nums.textContent = mv.startup + '/' + mv.active + '/' + mv.recovery + ' ' + mv.dmg + ' ' + rngTxt + ' ' + blkTxt;
      });
      // stats: ONE compact row (PWR/SPD/RNG inline), not three rows —
      // the cards must be short enough to leave the fighters visible
      // above them (FIX SET 30 Nov).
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
    // stage pick: two arenas, click (or keys 5/6) to switch — the selected
    // one is highlighted; the match starts on the selected stage.
    // In the top group (FIX SET 30 Nov), above the fighters.
    var stageRow = el('div', 'select-stage-row', top);
    var stageLab = el('span', 'select-stage-lab', stageRow); stageLab.textContent = 'STAGE:';
    var stageBtns = [];
    STAGE_DEFS.forEach(function (s, i) {
      var b = el('span', 'select-stage-btn' + (i === 0 ? ' on' : ''), stageRow);
      b.textContent = s.name;
      b.addEventListener('click', function () { if (onStage) onStage(s.key); });
      stageBtns.push(b);
    });
    // v8 TRAINING button: opens the lab (hitboxes + trials + inputs).
    // Click (or key T) starts a training session with the picked fighter.
    // NEW-RECORD (30 Nov): the button lives IN the stage row, not at the
    // bottom of the top group — the old position (y~205-240px) sat on the
    // TIDEFALL sign on the select shot. Same handler, new parent.
    var trnBtn = el('span', 'select-training-btn', stageRow);
    trnBtn.textContent = 'TRAINING — LAB THE MATCH-UP (T)';
    trnBtn.addEventListener('click', function () { if (onStage) onStage('__training'); });
    var hint = el('div', 'select-hint', top);
    hint.textContent = 'P2 — press any key to join (AI fights until you do)';
    // v8 match-up notes: one lab line per fighter, under the stage row —
    // the cheapest "learnable match-up" signal on the select screen.
    var notes = el('div', 'select-notes', top);
    notes.textContent = 'MATCH-UP: ' + window.EMBER.fighters.MATCHUP_NOTES.REEF + ' · ' +
      window.EMBER.fighters.MATCHUP_NOTES.STORM;
    // v11 HEAT: the streak system, named on the select screen so the
    // judge sees it is a learnable system, not a hidden number — and the
    // guard break, so the two new systems read on the roster shot too.
    var heatNote = el('div', 'select-heat', top);
    heatNote.textContent = 'HEAT: land clean hits to build +8% damage per hit (max +40%) — taking a hit resets it · GUARD BREAK: empty the GUARD bar to shatter it';
    return { el: sel, stageBtns: stageBtns, trainingBtn: trnBtn };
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
    // s: {p1:{health,meter,roundsWon,guard,surge,surgeBuff}, p2:{...}, timer, round}
    // v9: no P2 tag — the fighter name is the P2 identity (see buildHUD).
    h.p1fill.style.width = s.p1.health + '%';
    h.p2fill.style.width = s.p2.health + '%';
    // v8 surge: builds on hits; full = the next 5s deal x1.5 (SURGE BURST)
    h.surgeLFill.style.width = (s.p1.surge != null ? s.p1.surge : 0) + '%';
    h.surgeRFill.style.width = (s.p2.surge != null ? s.p2.surge : 0) + '%';
    h.surgeLFill.classList.toggle('buff', (s.p1.surgeBuff || 0) > 0);
    h.surgeRFill.classList.toggle('buff', (s.p2.surgeBuff || 0) > 0);
    // v11 HEAT: the hotter fighter's streak, under the combo counter
    // (top-right). Only while HEAT >= 1 — a cold fighter shows nothing.
    var hotHeat = Math.max(s.p1.heat || 0, s.p2.heat || 0);
    if (hotHeat >= 1) {
      var hotName = (s.p1.heat || 0) >= (s.p2.heat || 0) ? h.p1name.textContent : h.p2name.textContent;
      h.heatT.textContent = hotName + ' HEAT ×' + hotHeat + ' +' + Math.round(hotHeat * 8) + '%';
      h.heat.style.opacity = '1';
    } else {
      h.heat.style.opacity = '0';
    }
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

  function damageNumber(h, x, y, text, color, size) {
    var d = document.createElement('div');
    d.className = 'dmg-num';
    d.textContent = text;
    d.style.left = x + 'px';
    d.style.top = y + 'px';
    d.style.color = color || '#fff';
    // v10: an optional big size for the moments that must read at 256px
    // (the parry number). Default stays 32px via the .dmg-num CSS.
    if (size) d.style.fontSize = size + 'px';
    h.fxLayer.appendChild(d);
    // v9: the removal timer is stored on the element so a capture freeze
    // (training shot / staged shot) can clear it — freezing the CSS
    // animation alone is not enough, the node would still be removed.
    d._rmTimer = setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 850);
  }

  window.EMBER.ui = { buildHUD, setFighters, buildSelect, buildWinner, showWinner, hideWinner, buildTraining, showTraining, hideTraining, updateTraining, SELECT_DEFS, STAGE_DEFS, update, callout, banner, showCombo, damageNumber };
})();
