/* THE SCHOOL: the track of the tutorial (tutorial_kids.js), hidden in the menu. Load after cup_1.js (CupKit) and before game.js.
   0-90 a straight halfpipe: steering and speed | 90-196 bends | 196-284 only one ramp at a time, left, right, left, right: changing ramps, what nearly every track of the game asks for
   | 284-318 both walls again, where the practice race starts | 318-356 two more changes | 356-410 home straight.
   walls = [[side, first place, end], ...]: the tutorial reads from it where there is a ramp. */
(function () {
  'use strict';
  var K = window.CupKit, W = 1300, ANG = 50;
  var WALLS = [[-1, 0, 226], [1, 0, 196], [1, 217, 248], [-1, 240, 270], [1, 263, 292], [-1, 284, 318], [1, 296, 340], [-1, 331, 410], [1, 362, 410]];
  window.SkyMaps = window.SkyMaps || [];
  window.SkyMaps.push(K.map({
    W: W, ang: ANG,
    plan: [[90, 0, .15], [30, 32, .15], [40, -60, .15], [34, 28, .15], [110, 0, .14], [30, 14, .14], [86, 0, .14]],
    lay: function (wall) { WALLS.forEach(function (q) { wall(q[0], q[1], q[2], [[W, ANG]]); }); },
    extra: {
      id: 'school', name: 'SCHOOL', diff: 'Beginner', seed: 7, hemi: 1.0, sun: 2.4, lost: null, killDepth: 1500, walls: WALLS,
      pal: [0x2de2e6, 0xff3cac, 0xffb347, 0x9b6bff, 0x3d9bff], sky: { top: [.16, .42, .9], mid: [1, .78, .66], bot: [.55, .36, .75] }
    }
  }));
})();
