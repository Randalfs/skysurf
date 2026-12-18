/* Hand2 glue: registers the detailed rigged hand skins into window.Hands (prepended, default). */
(function () {
  if (!window.Hands || !window.Hand2Rig || !window.Hand2Skins) return;
  var H = window.Hands, baseBuild = H.build, baseAnim = H.animate;
  var S2 = Hand2Skins.list, N2 = S2.length;
  var names = S2.map(function (s) { return s.name; }).concat(H.skins);
  window.Hand2Tune = { pos: [0, 0, 0], rot: [0, 0, 0], scale: 1 };   // live tweak hook
  window.Hand2VM = window.Hand2VM || [0.03, 0.0, -0.16, 0.30, 0.1, 0.1];             // viewmodel offset (x,y,z,rx,ry,rz) when the new hand is active
  function build(i) {
    i = i | 0;
    if (i >= N2) return baseBuild(i - N2);
    var id = window.__knifeId || 'bayonet';
    var H3 = window.Hand3 && window.__hand3 !== false;
    var mats = Hand2Skins.make(S2[i].id), hu = mats.skin && mats.skin.userData && mats.skin.userData.h2U;
    var H4 = window.Hand4 && window.__hand4 !== false && !(hu && hu.uGloveOn.value > 0);   // bare skins: Blender-posed hand
    var rig = (H4 ? Hand4 : H3 ? Hand3 : Hand2Rig).create({ detail: window.__handDetail || 'high', materials: mats });
    var pose = (window.Hand2Poses && Hand2Poses.forKnife) ? Hand2Poses.forKnife(id) : Hand2Rig.POSE_HAMMER;
    if (rig.seat) { var dz = (pose.wrist && pose.wrist.pos ? pose.wrist.pos[2] - 0.4677 : 0); rig.seat(pose, 0.19 + dz); } else rig.applyPose(pose);
    var g = new THREE.Group(); g.add(rig.root);
    g.userData.noMirror = true; g.userData.hand2 = { rig: rig, pose: pose, id: id };
    if (rig.hand4) g.userData.vm = window.Hand4VM || (window.Hand4VM = [-0.061, 0.074, 0.205, 0.25, 0.75, 0.5]);   // live-tweakable framing for the Blender hand
    g.traverse(function (o) { if (o.isMesh) { o.frustumCulled = false; [].concat(o.material).forEach(function (m) { if (m) m.envMapIntensity = 0.3; }); } });
    return g;
  }
  function animate(g, t, grip, speed, st) {
    var u = g.userData.hand2;
    if (!u) return baseAnim(g, t, grip, speed);
    var T = window.Hand2Tune; g.position.set(T.pos[0], T.pos[1], T.pos[2]); g.rotation.set(T.rot[0], T.rot[1], T.rot[2]); g.scale.setScalar(T.scale);
    if (window.Hand2Poses && Hand2Poses.animate) Hand2Poses.animate(u.rig, u.pose, t, st || { grip: grip, speed: speed, action: 'idle', k: 0 });
  }
  H.skins.length = 0; names.forEach(function (n) { H.skins.push(n); });
  H.build = build; H.animate = animate; H.hand2Count = N2;
  if (localStorage.getItem('skysurf_hand_v') !== '3') { localStorage.setItem('skysurf_hand', '1'); localStorage.setItem('skysurf_hand_v', '3'); }
})();
