// EMBERFALL — input.js. Two players, one keyboard + mouse for menus.
// P1: A/D move, W jump, S dash, F jab, G heavy, H block, R super.
// P2: arrows move/jump, Down dash, Comma jab, Period heavy, Slash block,
// Right Shift super. Edge-triggered actions are consumed once per frame.
(function () {
  'use strict';

  var held = {};
  var edges = {};

  var MAP = {
    KeyA: 'left1', KeyD: 'right1', KeyW: 'jump1', KeyS: 'dash1',
    KeyF: 'jab1', KeyG: 'heavy1', KeyH: 'block1', KeyR: 'super1',
    ArrowLeft: 'left2', ArrowRight: 'right2', ArrowUp: 'jump2', ArrowDown: 'dash2',
    Comma: 'jab2', Period: 'heavy2', Slash: 'block2', ShiftRight: 'super2',
    Enter: 'start', Space: 'start',
    Digit1: 'pick1', Digit2: 'pick2', Digit3: 'pick3', Digit4: 'pick4',
    Digit5: 'stage1', Digit6: 'stage2',
  };

  window.addEventListener('keydown', function (e) {
    var a = MAP[e.code];
    if (!a) return;
    if (e.code === 'Space' || e.code.indexOf('Arrow') === 0) e.preventDefault();
    if (!e.repeat) {
      held[a] = true;
      edges[a] = true;
    }
    if (e.code === 'Enter' || e.code === 'Space') window.EMBER.input.startPressed = true;
    if (e.code === 'Digit1') window.EMBER.input.pick = 1;
    if (e.code === 'Digit2') window.EMBER.input.pick = 2;
    if (e.code === 'Digit3') window.EMBER.input.pick = 3;
    if (e.code === 'Digit4') window.EMBER.input.pick = 4;
    if (e.code === 'Digit5') window.EMBER.input.stagePick = 'foundry';
    if (e.code === 'Digit6') window.EMBER.input.stagePick = 'market';
  });
  window.addEventListener('keyup', function (e) {
    var a = MAP[e.code];
    if (a) held[a] = false;
  });
  window.addEventListener('mousedown', function () { window.EMBER.input.startPressed = true; });

  function frameInput(player) {
    var s = player === 1 ? '1' : '2';
    return {
      left: !!held['left' + s], right: !!held['right' + s],
      jump: !!edges['jump' + s], dash: !!edges['dash' + s],
      jab: !!edges['jab' + s], heavy: !!edges['heavy' + s],
      block: !!held['block' + s], super: !!edges['super' + s],
    };
  }

  function endFrame() {
    edges = {};
    window.EMBER.input.startPressed = false;
    window.EMBER.input.pick = 0;
    window.EMBER.input.stagePick = null;
  }

  window.EMBER.input = { frameInput: frameInput, endFrame: endFrame, startPressed: false, pick: 0, stagePick: null };
})();
