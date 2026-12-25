/* CUP 2, round 2 of the family race. Load after cup_1.js (CupKit) and before game.js.
   0-60 run-in | 60-150 first S | 150 a hop | 180-300 second S | 300 a longer hop | 330-460 third S, tighter | 470-560 straight, fast | 560 THE LEAP: over the edge, through three rings, into a huge bowl | 570-734 a last wide S and the finish
   There are both walls everywhere, and after every jump they are wider than before. */
(function () {
  'use strict';
  var K = window.CupKit, W = 1150, ANG = 49, SIDE = [[W, ANG], [320, 72]], BEND = SIDE.concat([[200, 88]]), WIDE = [[1550, ANG], [360, 72]], BOWL = [[1700, ANG], [500, 70], [240, 88]];
  /* jumps: [first place without a ramp, places, how much lower the track is behind it, per place] */
  var JUMPS = [[150, 4, .30], [302, 5, .36], [560, 7, .75]];
  function jumpAt(i) { for (var n = 0; n < 3; n++) if (i >= JUMPS[n][0] && i < JUMPS[n][0] + JUMPS[n][1]) return JUMPS[n]; return null; }
  window.SkyMaps = window.SkyMaps || [];
  window.SkyMaps.push(K.map({
    W: W, ang: ANG, flow: 1000, arrow: 0xffffff,
    plan: [[40, 0, .11], [30, 40, .07], [40, -78, .06], [28, 38, .06], [40, 0, .08], [40, 60, .06], [44, -95, .06], [28, 40, .06], [40, 0, .08], [36, 65, .06], [40, -90, .06], [40, 85, .06], [28, -55, .06], [120, 0, .08], [24, 0, .07], [46, 50, .06], [46, -50, .06], [34, 0, .09]],
    wave: function (i) { var j = jumpAt(i); return j ? j[2] : 0; },
    lay: function (wall, api, FIN) {
      var at = 0;
      [[150, BEND], [180, WIDE, 4], [302, BEND], [336, WIDE, 5], [560, BEND], [600, BOWL, 7], [FIN, WIDE]].forEach(function (q) { var a = at + (q[2] || 0); wall(-1, a, q[0], q[1]); wall(1, a, q[0], q[1]); at = q[0]; });
    },
    cps: [30, 56, 84, 112, 136, [158, -1], 184, 212, 240, 268, 290, [311, 1], 340, 368, 396, 424, 452, 480, 508, 536, [571, -1], 600, 626, 652, 678, 704],
    boosts: [[36, 0, 1700], [70, 0, 1700], [104, 0, 1700], [140, 0, 1900], [186, 0, 1700], [220, 0, 1700], [256, 0, 1700], [291, 0, 1900], [340, 0, 1700], [372, 0, 1700], [404, 0, 1700], [436, 0, 1700], [470, 0, 1700], [510, 0, 1900], [548, 0, 2100], [604, 0, 1800], [636, 0, 1700], [670, 0, 1700], [700, 0, 1900],
      [84, -1, 2700], [120, 1, 2700], [206, -1, 2700], [244, 1, 2700], [354, -1, 2700], [388, 1, 2700], [420, -1, 2700], [490, 1, 2800], [526, -1, 2800], [644, -1, 2800], [686, 1, 2800]],
    extra: {
      id: 'cup_2', name: 'CUP 2', diff: 'Beginner', seed: 1302, hemi: 1.05, sun: 2.2, killDepth: 140,
      pal: [0xffc93c, 0x4aa3ff, 0xff6b4a, 0x9b6bff, 0x3ddc84], sky: { top: [.12, .4, .9], mid: [.75, .9, 1], bot: [.35, .5, .8] },
      rings: [20, 28, 152, 304, 562, 565, 568, 702, 712, 722]
    }
  }));
})();
