# Hand2 — shared contract (read fully before writing code)

Goal: a VERY detailed, anatomically correct, procedurally-built RIGHT hand + forearm
holding a knife in a first-person viewmodel (CS:GO style). Three.js r160 UMD (global
`THREE`), plain classic scripts (no modules, no imports, no external files, no network).
All files live in `skysurf/hand2/`. Each file is an IIFE that attaches to `window`.

## Coordinate frame = KNIFE SPACE (all hand geometry/pose is expressed here)
Measured from the real knife models (units are arbitrary "knife units", 1 unit ≈ 30 cm):
- Knife blade points **-Z** (forward, away from camera). Blade tip at z ≈ -0.75.
- **Handle runs along +Z** from the guard at z ≈ 0.02 to the pommel at z ≈ 0.36
  (0.40–0.45 for Gut/M9/Falchion/Axe/Energy). Handle center line is x=0, y=0.
  Handle cross-section ≈ 0.09 tall (y) × 0.07 wide (x): treat as an ellipse,
  semi-axes rx = 0.035, ry = 0.045.
- Blade **edge faces -Y (down)**, spine faces +Y (up).
- **+X is screen-right**, +Y up. The camera looks down -Z. The whole knife+hand group is
  placed by the game at the lower-right of the screen, pointing forward-left.
- Real-world scale: palm width (index MCP → pinky MCP) ≈ 0.27, wrist → middle fingertip
  ≈ 0.62, middle finger length ≈ 0.27, forearm visible length ≈ 0.9, wrist width ≈ 0.19,
  forearm near elbow ≈ 0.25 wide.

## Required grip ("hammer grip", the default)
- RIGHT hand. Palm sits on the **+X side** of the handle, back of hand faces +X / slightly up.
- The four fingers wrap around the handle: they leave the palm going **down (-Y)**, curl under
  the handle and come up its **-X side**. Index finger nearest the guard (z ≈ 0.07),
  middle z ≈ 0.15, ring z ≈ 0.23, pinky z ≈ 0.30. Fingertips touch/rest on the thenar
  region/thumb, never pierce the handle (keep ≥0.004 clearance from the ellipse).
- Thumb wraps over the **top (+Y)** of the handle and rests on the -X side over the
  index/middle middle phalanges (z ≈ 0.08–0.12).
- Wrist bends so the **forearm exits toward the camera, down and right**: forearm axis
  direction (from wrist to elbow) ≈ normalize(+0.45, -0.55, +0.70). The forearm must reach
  past z = +1.0 so it leaves the bottom-right of the screen (never a visible cut end).

## File split / owners
1. `hand2/rig.js` — **skeleton + detailed skinned mesh + pose application** (Sonnet).
2. `hand2/skins.js` — **materials & procedural canvas textures** (Haiku).
3. `hand2/poses.js` — **per-knife grip poses + procedural animation** (Sonnet, after rig).
4. `hand2/hand2.js` — glue into the game (Opus/orchestrator).

## API: `window.Hand2Rig` (rig.js)
```
Hand2Rig.create(opts) -> rig
  opts: { detail: 'high'|'med'|'low' (default 'high'), materials: {skin, nail, sleeve} (THREE.Material, optional;
          default MeshStandardMaterial placeholders), sleeve: true|false (default true) }
rig = {
  root:   THREE.Group      // add this to the knife group; root.position/rotation = wrist placement in knife space
  mesh:   THREE.SkinnedMesh // hand + forearm skin (material slot 'skin')
  nails:  THREE.Mesh[]      // 5 nail meshes parented to distal bones (material 'nail')
  sleeve: THREE.Mesh|null   // sleeve/cuff over forearm, skinned or parented to forearm bone (material 'sleeve')
  bones:  { forearm, wrist, thumb0, thumb1, thumb2, index0, index1, index2, index3, middle0..3, ring0..3, pinky0..3 }
  applyPose(pose)           // see Pose format; must be cheap (called every frame)
  setMaterials({skin, nail, sleeve})
  dispose()
}
```
Bone semantics: `forearm` is the parent (origin at elbow end), `wrist` = hand root at the wrist
joint, `*0` = metacarpal (inside the palm, small motion), `*1/2/3` = proximal/middle/distal
phalanx. Thumb: `thumb0` = CMC (metacarpal, big 3-axis motion), `thumb1` = MCP, `thumb2` = IP.
Rest pose = flat open hand, fingers along the hand's local -Y?? — rig author chooses internal local
axes, but `applyPose` MUST interpret the pose values as defined below.

## Pose format (plain JSON, radians)
```
{
  wrist:  { pos:[x,y,z], rot:[x,y,z] },     // placement of the wrist joint in KNIFE SPACE (Euler XYZ). Forearm follows.
  bend:   [flex, deviation, twist],          // wrist joint: flex(+ = palm-ward), deviation(+ = ulnar/pinky-ward), forearm twist
  thumb:  { base:[flex, abduct, roll], curl:[mcp, ip] },
  index:  { spread, curl:[mcp, pip, dip] },  // curl + = flex toward palm; spread + = away from middle finger
  middle: { spread, curl:[...] }, ring: {...}, pinky: {...}
}
```
`rig.js` must export `Hand2Rig.POSE_OPEN` (flat) and `Hand2Rig.POSE_HAMMER` (the default grip
above, tuned so the hand correctly wraps the handle ellipse) and `Hand2Rig.fingertips()`
helper: `rig.fingertips()` -> {thumb,index,middle,ring,pinky} THREE.Vector3 in knife space
(after the last applyPose) so other agents can test grip contact numerically.

## Geometry & UV convention (rig.js produces, skins.js consumes)
- High detail: ≥ 18k triangles for 'high'. Smooth lofted cross-sections (not cylinders):
  flattened-ellipse finger sections with a fleshy palmar side, knuckle bumps at MCP/PIP/DIP
  on the dorsal side, finger pads, thenar & hypothenar eminences on the palm, the
  palm creases as subtle geometry or normal dips, tendons/metacarpal ridges on the back of
  the hand, wrist bones (ulnar styloid bump), forearm muscle taper. Nails: separate curved
  meshes with a cuticle lip, sitting slightly recessed in the distal phalanx.
- Smooth skinning: every vertex 2–4 bone weights, blended across joints so bends don't crease.
- `uv` attribute: u = around the limb (0..1 per loop, u=0 on the palmar centre line), v = along
  the limb **in knife units × 4** (so v grows ~1.0 per 0.25 units). This lets skins.js use
  TILEABLE textures (repeat-wrapping) for pores/leather grain/fabric.
- `color` vertex attribute (RGB 0..1, vertexColors must be enabled by skins):
  R = "knuckle/crease redness" mask (high at knuckles, finger joints, fingertips, palm creases),
  G = "dorsal" mask (1 on back of hand/fingers/forearm top, 0 on palm side),
  B = "glove region" mask (1 on hand + fingers up to just past the wrist, 0 on forearm).
- Group/naming: `mesh.name='hand2_skin'`, nails `'hand2_nail_<finger>'`, sleeve `'hand2_sleeve'`.

## API: `window.Hand2Skins` (skins.js)
```
Hand2Skins.list -> [{ id, name }]   // at least 9: bare_light, bare_tan, bare_dark, tactical_black,
                                    // leather_brown (fingerless), sport_neon, camo_sleeve, arctic_white, hazard_orange
Hand2Skins.make(id) -> { skin, nail, sleeve }   // THREE materials (MeshPhysicalMaterial preferred)
```
Textures generated with `<canvas>` (document.createElement) — 512 or 1024 tileable maps:
albedo, normal (from a height field), roughness. Use the vertex colour masks: knuckle redness
tint for bare skins, dorsal-vs-palm tone difference (palms lighter), glove region switches
between glove look and bare forearm (gloves: `onBeforeCompile` mixing by vColor.b, or a
cheaper approach of your choice). Skin should have subtle subsurface-ish look (sheen,
thickness/transmission off; use `sheen`, warm emissive at very low level or clearcoat 0).
Cache textures; `make` must be fast on second call.

## API: `window.Hand2Poses` (poses.js)
```
Hand2Poses.forKnife(knifeId) -> pose     // ids: bayonet karambit butterfly huntsman flip gut m9 falchion axe energy
Hand2Poses.animate(rig, basePose, t, state) // state: {grip:0..1, speed:0..3000, action:'idle'|'slash'|'stab'|'inspect', k:0..1}
```

## Testing
Node can load three: `vm.runInContext(fs.readFileSync('skysurf/three.min.js','utf8'), ctx)` with
`ctx.window = ctx`. Write a node test `hand2/test_<file>.js` that loads three + your file and
checks: builds without error, triangle count, no NaN in positions/weights, weights sum to 1,
(rig/poses) fingertips are outside the handle ellipse but within 0.03 of it in POSE_HAMMER,
forearm end z > 1.0. Canvas isn't in node: skins.js must not touch `document` at load time,
only inside `make`, and the test may stub `document.createElement('canvas')`.
Do NOT edit any file outside `skysurf/hand2/`. Do NOT use the browser pane.
