/* CUP 3, round 3 of the family race. Load after cup_1.js (CupKit) and before game.js.
   0-40 run-in | 40-216 alternating ramps: the high wall is left, right, left ... with only a kerb opposite | 216-250 straight | 250-378 camel humps
   392-532 THE SPIRAL: once and a quarter around, with a high outer wall | 548 a hop | 560-672 alternating ramps again, faster | home straight */
(function () {
  'use strict';
  var K = window.CupKit, W = 1200, ANG = 50, HIGH = [[W, ANG], [320, 72]], KERB = [[680, ANG]], TOP = HIGH.concat([[260, 88]]), HOP = [548, 4];
  var plan = [[40, 0, .11]], SIDES = [], a = 40, n;
  function alternate(count, len, deg, first) { for (n = 0; n < count; n++) { var s = first * (n % 2 ? -1 : 1), e = n === 0 || n === count - 1 ? .5 : 1; plan.push([len, -s * deg * e, .07]); SIDES.push([a, a + len, s]); a += len; } }
  alternate(8, 22, 46, -1); plan.push([34, 0, .08], [142, 20, .07], [140, 450, .125], [28, 0, .09]); a = 560; alternate(4, 28, 56, 1); plan.push([58, 0, .10]);
  window.SkyMaps = window.SkyMaps || [];
  window.SkyMaps.push(K.map({
    W: W, ang: ANG, flow: 1200, arrow: 0xffe14a,
    plan: plan,
    wave: function (i) { return (i >= HOP[0] && i < HOP[0] + HOP[1] ? .32 : 0) + .15 * Math.sin((i - 250) * 2 * Math.PI / 32) * K.within(i, 250, 378, 10); },
    lay: function (wall, api, FIN) {
      function both(p, q, st) { wall(-1, p, q, st); wall(1, p, q, st); }
      both(0, 40, HIGH);
      SIDES.forEach(function (q) { /* the kerb begins 5 places after the change of sides and ends 5 before the next: there both walls are high */
        wall(q[2], q[0], q[1], HIGH, q[1] - q[0]); wall(-q[2], q[0], q[0] + 5, HIGH, 5); wall(-q[2], q[0] + 5, q[1] - 5, KERB, q[1] - q[0] - 10); wall(-q[2], q[1] - 5, q[1], HIGH, 5);
      });
      both(216, 390, HIGH); wall(-1, 390, 536, TOP); wall(1, 390, 536, [[W * .7, ANG]]); both(536, HOP[0], HIGH); both(HOP[0] + HOP[1], 560, HIGH); both(672, FIN, HIGH);
    },
    cps: [28, [51, -1], [73, 1], [95, -1], [117, 1], [139, -1], [161, 1], [183, -1], 205, 230, 256, 288, 320, 352, 380, [404, -1], [426, -1], [448, -1], [470, -1], [492, -1], [514, -1], 538, 556, [582, 1], [610, -1], [638, 1], 666, 690],
    boosts: [[34, 0, 1700], [62, 0, 1600], [106, 0, 1600], [150, 0, 1600], [194, 0, 1600], [224, 0, 1800], [254, 0, 1800], [286, 0, 1800], [318, 0, 1800], [350, 0, 1800], [384, 0, 1700], [412, 0, 1600], [440, 0, 1600], [468, 0, 1600], [496, 0, 1600], [538, 0, 2000], [570, 0, 1700], [600, 0, 1700], [630, 0, 1700], [676, 0, 1900],
      [84, 1, 2600], [128, 1, 2600], [172, 1, 2600], [236, -1, 2700], [426, -1, 2600], [482, -1, 2600], [586, 1, 2700], [642, 1, 2700], [690, -1, 2900]],
    extra: {
      id: 'cup_3', name: 'CUP 3', diff: 'Medium', seed: 1403, hemi: 1.05, sun: 2.2, killDepth: 420,
      pal: [0x5fbf4a, 0xc98d4e, 0x4fc3f7, 0xffc93c, 0xe0654a], sky: { top: [.25, .55, 1], mid: [.8, .92, 1], bot: [.45, .65, .9] },
      rings: [16, 26, 258, 290, 322, 354, 550, 686, 698, 710]
    }
  }));
})();
