/*
 * JungleBackdrop - cheap distant rainforest tree-line for the jungle theme.
 *
 * Builds 3 concentric rings of tall "card" strips (one BufferGeometry + one
 * ShaderMaterial + one Mesh per ring, so 3 draw calls total). The top edge of
 * each strip is a jagged canopy silhouette. Colour is faked aerial perspective:
 * farther rings are lighter/bluer and mixed toward opts.fogColor.
 *
 * Usage:
 *   var bd = JungleBackdrop.build({
 *     center: new THREE.Vector3(0, 0, 0),
 *     radius: 16000,              // inner ring radius, outer rings at 1.25x and 1.5x
 *     baseY: floorHeight,
 *     seed: 1234,
 *     fogColor: new THREE.Color(0x9fb8a0)
 *   });
 *   scene.add(bd.group);
 *   // each frame:
 *   bd.update(camera.position, t);
 *   // on teardown:
 *   bd.dispose();
 *
 * Requires THREE (r160) as a global. No textures, no external assets.
 * The rings follow the camera in XZ, so they always sit "at infinity".
 * Make sure camera.far is larger than about radius * 1.5 + ring height.
 */
(function () {
  var SEGMENTS = 100;          // divisible by 10 so the "tall tree" spacing wraps cleanly
  var ROWS = 3;                // bottom, mid, top (v = 0, 0.5, 1)
  var ROW_V = [0, 0.5, 1];
  var BOTTOM_DROP = -3000;     // how far below baseY the strips extend (hides any gap)
  var RING_SCALE = [1, 1.25, 1.5];
  var RING_COLOR = [0x1b4223, 0x2c5a3c, 0x4f7d7a]; // dark green -> bluer/lighter far away
  var RING_FOG = [0.30, 0.50, 0.68];               // aerial perspective amount
  var RING_SWAY = [14, 20, 26];

  var VERT_SHADER = [
    "attribute float aV;",
    "uniform float uTime;",
    "uniform float uSway;",
    "varying float vV;",
    "varying vec3 vP;",
    "void main() {",
    "  vP = position;",            // local-space position keeps shading attached to the backdrop
    "  vV = aV;",
    "  vec3 p = position;",
    "  float w = aV * aV;",        // only the upper canopy moves
    "  p.x += sin(uTime * 0.23 + p.z * 0.00035 + aV) * uSway * w;",
    "  p.z += cos(uTime * 0.19 + p.x * 0.00035) * uSway * w * 0.6;",
    "  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);",
    "}"
  ].join("\n");

  var FRAG_SHADER = [
    "precision highp float;",
    "uniform vec3 uBase;",
    "uniform vec3 uFog;",
    "uniform float uFogAmt;",
    "varying float vV;",
    "varying vec3 vP;",
    "void main() {",
    "  float ang = atan(vP.z, vP.x);",
    "  float streak = 0.5 + 0.5 * sin(ang * 57.0 + sin(vP.y * 0.0015 + ang * 5.0) * 1.5);",
    "  float grain = fract(sin(dot(floor(vec2(ang * 40.0, vP.y * 0.003)), vec2(12.9898, 78.233))) * 43758.5453);",
    "  float blotch = sin(ang * 11.0 + 0.7 * sin(vP.y * 0.0008)) * 0.5 + 0.5;",
    "  vec3 col = uBase * mix(0.55, 1.15, vV);",
    "  col *= 0.86 + 0.10 * streak + 0.04 * grain + 0.06 * blotch;",
    "  col = mix(col, uFog, uFogAmt);",
    "  gl_FragColor = vec4(col, 1.0);",
    "  #include <colorspace_fragment>",
    "}"
  ].join("\n");

  // Small seeded PRNG (mulberry32), returns floats in [0, 1).
  function makeRng(seed) {
    var s = seed | 0;
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Jagged canopy heights (above baseY) for one ring, one value per segment.
  function canopyHeights(ringIndex, seed) {
    var rnd = makeRng(seed * 9973 + ringIndex * 7919 + 17);
    var phase = rnd() * Math.PI * 2;
    var tallOffset = Math.floor(rnd() * 10);
    var tall = new Array(SEGMENTS);
    var base = new Array(SEGMENTS);
    var j;
    for (j = 0; j < SEGMENTS; j++) {
      var a = (j / SEGMENTS) * Math.PI * 2;
      tall[j] = ((j + tallOffset) % 10 === 0) ? 1500 + rnd() * 700 : 0;
      base[j] = 3000 +
        900 * Math.sin(3 * a + phase) +
        500 * Math.sin(7 * a + phase * 2.1 + ringIndex) +
        260 * Math.sin(13 * a + 1.3) +
        (rnd() - 0.5) * 700;
    }
    var out = new Array(SEGMENTS);
    for (j = 0; j < SEGMENTS; j++) {
      var im1 = (j - 1 + SEGMENTS) % SEGMENTS;
      var ip1 = (j + 1) % SEGMENTS;
      var im2 = (j - 2 + SEGMENTS) % SEGMENTS;
      var ip2 = (j + 2) % SEGMENTS;
      var h = base[j] + tall[j] +
        0.45 * (tall[im1] + tall[ip1]) +
        0.15 * (tall[im2] + tall[ip2]);
      out[j] = Math.max(2300, Math.min(5000, h));
    }
    return out;
  }

  function buildRing(ringIndex, radius, seed, baseY, fogColor) {
    var R = radius * RING_SCALE[ringIndex];
    var tops = canopyHeights(ringIndex, seed);
    var vertCount = (SEGMENTS + 1) * ROWS;

    var positions = new Float32Array(vertCount * 3);
    var aV = new Float32Array(vertCount);
    var j, r;
    for (j = 0; j <= SEGMENTS; j++) {
      var a = (j / SEGMENTS) * Math.PI * 2;
      var x = Math.cos(a) * R;
      var z = Math.sin(a) * R;
      var top = tops[j % SEGMENTS];
      for (r = 0; r < ROWS; r++) {
        var idx = j * ROWS + r;
        var y = (r === 0) ? BOTTOM_DROP : (r === 1 ? top * 0.5 : top);
        positions[idx * 3] = x;
        positions[idx * 3 + 1] = y;
        positions[idx * 3 + 2] = z;
        aV[idx] = ROW_V[r];
      }
    }

    var indices = [];
    for (j = 0; j < SEGMENTS; j++) {
      for (r = 0; r < ROWS - 1; r++) {
        var A = j * ROWS + r;
        var B = j * ROWS + r + 1;
        var C = (j + 1) * ROWS + r;
        var D = (j + 1) * ROWS + r + 1;
        indices.push(A, C, B, B, C, D);
      }
    }

    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("aV", new THREE.BufferAttribute(aV, 1));
    geo.setIndex(indices);
    geo.computeBoundingSphere();

    var base = new THREE.Color(RING_COLOR[ringIndex]);
    var mat = new THREE.ShaderMaterial({
      uniforms: {
        uBase: { value: base },
        uFog: { value: fogColor },
        uFogAmt: { value: RING_FOG[ringIndex] },
        uTime: { value: 0 },
        uSway: { value: RING_SWAY[ringIndex] }
      },
      vertexShader: VERT_SHADER,
      fragmentShader: FRAG_SHADER,
      side: THREE.DoubleSide,
      depthWrite: true,
      fog: false
    });

    var mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.position.y = baseY;
    return { mesh: mesh, geo: geo, mat: mat, vertCount: vertCount };
  }

  function build(opts) {
    opts = opts || {};
    var radius = opts.radius || 16000;
    var baseY = opts.baseY || 0;
    var seed = (opts.seed === undefined) ? 1 : opts.seed;
    var center = opts.center || new THREE.Vector3(0, 0, 0);
    var fogColor = opts.fogColor || new THREE.Color(0x9fb8a0);

    var group = new THREE.Group();
    group.position.set(center.x, baseY, center.z);

    var rings = [];
    var totalVerts = 0;
    for (var k = 0; k < RING_SCALE.length; k++) {
      var ring = buildRing(k, radius, seed, baseY, fogColor);
      rings.push(ring);
      totalVerts += ring.vertCount;
      group.add(ring.mesh);
    }

    function update(camPos, t) {
      group.position.x = camPos.x;
      group.position.z = camPos.z;
      group.position.y = baseY;
      var time = t || 0;
      for (var i = 0; i < rings.length; i++) {
        rings[i].mat.uniforms.uTime.value = time;
      }
    }

    function dispose() {
      for (var i = 0; i < rings.length; i++) {
        rings[i].geo.dispose();
        rings[i].mat.dispose();
        group.remove(rings[i].mesh);
      }
      rings.length = 0;
      if (group.parent) group.parent.remove(group);
    }

    return {
      group: group,
      update: update,
      dispose: dispose,
      vertexCount: totalVerts
    };
  }

  window.JungleBackdrop = { build: build };
})();
