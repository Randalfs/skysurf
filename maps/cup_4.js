/* CUP 4, the grand final (four riders). Load after cup_1.js (CupKit) and before game.js.
   0-44 fast start | 44-188 alternating ramps with a low kerb opposite | 200 a jump | 236-330 THE BOWL: a long turn on a high wall | 344 a jump | 380-500 alternating ramps, with an even lower kerb
   512 a jump, then 542-612 waves | 620-710 THE DROP: over the crest, and the finish is in sight far below, a long way down */
(function () {
  'use strict';
  var K = window.CupKit, W = 1200, ANG = 51, HIGH = [[W, ANG], [300, 73]], KERB = [[480, ANG]], LOW = [[420, ANG]], TOP = HIGH.concat([[300, 88]]), LAND = [[1500, ANG], [300, 73]];
  var JUMPS = [[200, 5, .36], [344, 6, .42], [512, 6, .5]], plan = [[44, 0, .13]], SIDES = [], a = 44;
  function alternate(count, len, deg, first, open) { for (var n = 0; n < count; n++) { var s = first * (n % 2 ? -1 : 1), e = n === 0 || n === count - 1 ? .5 : 1; plan.push([len, -s * deg * e, .08]); SIDES.push([a, a + len, s, open]); a += len; } }
  alternate(6, 24, 58, 1, false); plan.push([48, 0, .09], [94, -130, .09], [50, 0, .09]); a = 380; alternate(4, 30, 44, -1, true); plan.push([40, 0, .09], [80, 40, .07], [90, 0, .30], [40, 0, .10]);
  function jumpAt(i) { for (var n = 0; n < 3; n++) if (i >= JUMPS[n][0] && i < JUMPS[n][0] + JUMPS[n][1]) return JUMPS[n]; return null; }
  window.SkyMaps = window.SkyMaps || [];
  window.SkyMaps.push(K.map({
    W: W, ang: ANG, flow: 1000, arrow: 0xffd400,
    plan: plan,
    wave: function (i) { var j = jumpAt(i); return (j ? j[2] : 0) + .12 * Math.sin((i - 542) * 2 * Math.PI / 38) * K.within(i, 542, 612, 10); },
    lay: function (wall, api, FIN) {
      function both(p, q, st) { wall(-1, p, q, st); wall(1, p, q, st); }
      both(0, 44, HIGH);
      SIDES.forEach(function (q) { var m = q[3] ? 7 : 6; wall(q[2], q[0], q[1], HIGH, q[1] - q[0]); wall(-q[2], q[0], q[0] + m, HIGH, m); wall(-q[2], q[0] + m, q[1] - m, q[3] ? LOW : KERB, q[1] - q[0] - 2 * m); wall(-q[2], q[1] - m, q[1], HIGH, m); });
      both(188, 200, HIGH); both(205, 236, LAND); wall(1, 236, 330, TOP); wall(-1, 236, 330, [[W * .7, ANG]]); both(330, 344, HIGH); both(350, 380, LAND); both(500, 512, HIGH); both(518, 546, LAND); both(546, FIN, HIGH);
    },
    cps: [28, [56, 1], [80, -1], [104, 1], [128, -1], [152, 1], [176, -1], [208, 1], [240, 1], [262, 1], [284, 1], [306, 1], 332, [353, 1], [386, -1], [416, 1], [446, -1], [476, 1], [502, 1], [521, 1], 550, 580, 610, 640, 670, 700],
    boosts: [[36, 0, 1800], [68, 0, 1600], [116, 0, 1600], [164, 0, 1600], [190, 0, 2000], [226, 0, 1700], [258, 0, 1700], [290, 0, 1700], [334, 0, 2100], [370, 0, 1700], [502, 0, 2100], [538, 0, 1800], [566, 0, 1800], [594, 0, 1800], [620, 0, 1900],
      [80, -1, 2700], [128, -1, 2700], [230, 1, 2800], [274, 1, 2800], [310, 1, 2800], [392, -1, 2700], [422, 1, 2700], [452, -1, 2700], [556, 1, 2800], [584, -1, 2800], [660, 1, 3200], [684, -1, 3200]],
    extra: {
      id: 'cup_4', name: 'CUP 4', diff: 'Hard', seed: 1504, hemi: 1, sun: 2.2, killDepth: 300,
      pal: [0xffd400, 0xff4f5e, 0x2ec4b6, 0xffffff, 0x5a7dff], sky: { top: [.2, .45, .85], mid: [.95, .85, .75], bot: [.5, .5, .6] },
      rings: [14, 24, 202, 347, 515, 632, 644, 656, 668, 680, 692, 704]
    }
  }));
})();
