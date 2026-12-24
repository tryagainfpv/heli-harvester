/* Heli-Harvest set dressing: what people leave around their farms, cabins and yard.
 * Looks only. It runs after the buildings are placed. It adds no colliders, moves nothing the game uses,
 * and has its own random numbers, so tree and prop placement stays the same.
 * Turn it off with window.ENV = { hhDress: false } before the scripts load. */
(function () {
  const D = (window.HHDress = { on: !(window.ENV && window.ENV.hhDress === false), U: { uNight: { value: 0 } } });
  const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const LOOK = () => window.HHLook;

  // ------------------------------------------------------------ window glass: cool and streaked by day, lit from inside at dusk
  let glass = null;
  function getGlass(grad) {
    if (glass) return glass;
    glass = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: grad });
    glass.userData._sharedCelMat = true;
    glass.customProgramCacheKey = () => 'hh-glass';
    glass.onBeforeCompile = (sh) => {
      sh.uniforms.uNight = D.U.uNight;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGw;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvGw = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGw; uniform float uNight;')
        .replace('#include <color_fragment>', `
          float s = fract(vGw.y * 0.52 + (vGw.x + vGw.z) * 0.40);
          float st = smoothstep(0.40, 0.42, s) * (1.0 - smoothstep(0.60, 0.62, s)) + smoothstep(0.70, 0.72, s) * (1.0 - smoothstep(0.76, 0.78, s));
          diffuseColor.rgb = mix(vec3(0.050, 0.105, 0.150), vec3(0.210, 0.340, 0.420), st);`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vec3(1.0, 0.56, 0.17) * smoothstep(0.05, 0.45, uNight) * 0.92;');
    };
    return glass;
  }

  // ------------------------------------------------------------ colour: untextured props were drawn far paler than their colour values
  const paler = (m) => !(m.userData._hhDeep || m.userData._sharedCelMat || m.map || m.vertexColors || m.transparent || m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile || m.emissive.getHex() !== 0);
  const deep = (m) => { m.userData._hhDeep = true; m.color.lerp(m.color.clone().convertSRGBToLinear(), 0.62); };
  function deepen(group, grad) {
    const near = new THREE.Vector3();
    group.traverse((o) => {
      if (o.isMesh && Array.isArray(o.material) && !group.userData._hhStatic) { for (const q of o.material) if (q.isMeshToonMaterial && paler(q)) deep(q); return; }
      if (!o.isMesh || !o.material || Array.isArray(o.material) || o.isSkinnedMesh || (o.userData && o.userData._isCelOutline)) return;
      const m = o.material;
      if (m.isMeshBasicMaterial && m.color.getHex() === 0xffd888 && o.geometry.type === 'BoxGeometry') { o.material = getGlass(grad); return; }
      if (!m.isMeshToonMaterial) return;
      if (m.emissive && m.emissive.getHex() === 0xf59e0b && !m.map) { o.material = getGlass(grad); return; }
      if (!paler(m)) return;
      if (group.userData._hhStatic) { o.getWorldPosition(near); if (near.x < 0 || near.x > 62 || near.z < -112 || near.z > -30) return; }
      deep(m);
    });
  }

  // ------------------------------------------------------------ one mesh per place: boxes, posts, logs and bushes in flat colours
  const C = (h) => new THREE.Color(h).convertSRGBToLinear();
  function writer(R) {
    const P = [], N = [], K = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), v = new THREE.Vector3(), n = new THREE.Vector3(), NM = new THREE.Matrix3();
    const cache = {};
    const geo = (k, f) => { if (!cache[k]) { const g = f(); cache[k] = g.index ? g.toNonIndexed() : g; } return cache[k]; };
    const put = (g, x, y, z, sx, sy, sz, col, rx, ry, rz, soft) => {
      M.compose(v.set(x, y, z), Q.setFromEuler(E.set(rx || 0, ry || 0, rz || 0, 'YXZ')), new THREE.Vector3(sx, sy, sz)); NM.getNormalMatrix(M);
      const p = g.attributes.position, q = g.attributes.normal, c = col.isColor ? col : C(col);
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(M); P.push(v.x, v.y, v.z);
        n.fromBufferAttribute(q, i).applyMatrix3(NM).normalize(); N.push(n.x, n.y, n.z);
        const k = soft ? 0.80 + 0.32 * Math.max(0, n.y) : 1; K.push(c.r * k, c.g * k, c.b * k);
      }
    };
    const W = {
      box: (x, y, z, w, h, d, col, ry, rx, rz) => put(geo('b', () => new THREE.BoxGeometry(1, 1, 1)), x, y, z, w, h, d, col, rx, ry, rz),
      cyl: (x, y, z, r, h, col, rx, ry, rz) => put(geo('c', () => new THREE.CylinderGeometry(1, 1, 1, 9)), x, y, z, r, h, r, col, rx, ry, rz),
      cone: (x, y, z, r, h, col, rx, ry, rz) => put(geo('k', () => new THREE.ConeGeometry(1, 1, 8)), x, y, z, r, h, r, col, rx, ry, rz),
      ball: (x, y, z, r, col, sy) => put(geo('s' + ((R() * 3) | 0), () => {
        const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position;
        const seen = {}; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = v.toArray().map((q) => q.toFixed(2)).join(); if (!seen[k]) seen[k] = 0.86 + R() * 0.24; v.multiplyScalar(seen[k]); p.setXYZ(i, v.x, v.y, v.z); }
        g.computeVertexNormals(); return g; }), x, y, z, r, r * (sy || 0.8), r, col, 0, R() * 6.28, 0, true),
      mesh(grad) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3));
        const m = new THREE.Mesh(g, new THREE.MeshToonMaterial({ color: 0xffffff, vertexColors: true, gradientMap: grad }));
        m.castShadow = true; m.receiveShadow = true; return m;
      },
      get size() { return P.length; }
    };
    return W;
  }

  // ------------------------------------------------------------ props, all in the place's own coordinates (y comes from the drawn ground)
  function props(W, R, Y, season) {
    const winter = season === 'winter', wood = 0x9a6a3e, dark = 0x5b3a22, pale = 0xc79a63, iron = 0x4b5563, white = 0xeef0ea;
    const greens = winter ? [0xdfe9f2, 0xcfdde9] : season === 'summer' ? [0x3f7a34, 0x55913d] : [0x5d7d33, 0x8a8a35, 0xa8662a];
    const petals = [0xe8553d, 0xf4c13a, 0xf3f0e4, 0xc45fae, 0xf08a35];
    const pick = (a) => a[(R() * a.length) | 0];
    const S = {
      bush: (x, z, r) => { W.ball(x, Y(x, z) + r * 0.45, z, r, pick(greens)); if (R() < 0.6) W.ball(x + r * 0.7, Y(x, z) + r * 0.3, z + (R() - 0.5) * r, r * 0.65, pick(greens)); },
      bed: (x0, z0, x1, z1) => { // timber-edged flower bed
        const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(-(z1 - z0), x1 - x0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, y = Y(cx, cz);
        W.box(cx, y + 0.14, cz, L, 0.34, 1.0, dark, a); W.box(cx, y + 0.18, cz, L - 0.2, 0.34, 0.8, winter ? 0xdfe9f2 : 0x4a3020, a);
        if (winter) return;
        for (let i = 0; i < L * 3.2; i++) { const t = R(), o = (R() - 0.5) * 0.6, x = x0 + (x1 - x0) * t - Math.sin(a) * o * -1, z = z0 + (z1 - z0) * t + Math.cos(a) * o, h = 0.35 + R() * 0.35; W.box(x, y + 0.3 + h / 2, z, 0.05, h, 0.05, 0x4c7a30); W.ball(x, y + 0.36 + h, z, 0.13 + R() * 0.06, pick(petals), 0.7); }
      },
      woodpile: (x, z, len, rows, ry) => {
        const y = Y(x, z), c = Math.cos(ry), s = Math.sin(ry), at = (a, b) => [x + a * c + b * s, z - a * s + b * c];
        for (const e of [-1, 1]) { const [px, pz] = at(e * (len / 2 + 0.1), 0); W.box(px, y + rows * 0.17, pz, 0.14, rows * 0.36 + 0.3, 0.9, dark, ry); }
        for (let j = 0; j < rows; j++) for (let i = 0; i < len / 0.34; i++) { const [px, pz] = at(-len / 2 + 0.17 + i * 0.34, (R() - 0.5) * 0.12); W.cyl(px, y + 0.17 + j * 0.31, pz, 0.16, 0.95, R() < 0.5 ? wood : pale, Math.PI / 2, ry, 0); }
        const [tx, tz] = at(0, 0); W.box(tx, y + rows * 0.32 + 0.16, tz, len + 0.6, 0.08, 1.25, winter ? white : iron, ry, 0.08);
      },
      stump: (x, z) => { const y = Y(x, z); W.cyl(x, y + 0.32, z, 0.42, 0.64, dark); W.cyl(x, y + 0.65, z, 0.36, 0.03, pale); W.box(x + 0.1, y + 0.98, z, 0.06, 0.85, 0.06, pale, 0.4, 0, -0.42); W.box(x - 0.03, y + 0.70, z, 0.34, 0.16, 0.07, iron, 0.4, 0, -0.42);
        for (let i = 0; i < 7; i++) { const a = R() * 6.28, d = 0.7 + R() * 0.9, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; W.box(px, Y(px, pz) + 0.07, pz, 0.5, 0.12, 0.16, pick([wood, pale]), R() * 6.28); } },
      barrel: (x, z, col) => { const y = Y(x, z); W.cyl(x, y + 0.55, z, 0.42, 1.1, col || wood); W.cyl(x, y + 0.28, z, 0.44, 0.07, iron); W.cyl(x, y + 0.82, z, 0.44, 0.07, iron); W.cyl(x, y + 1.10, z, 0.36, 0.02, 0x2c4a57); },
      crate: (x, z, ry, fill) => { const y = Y(x, z); W.box(x, y + 0.32, z, 1.0, 0.62, 0.72, pale, ry); W.box(x, y + 0.36, z, 1.04, 0.08, 0.76, dark, ry); if (fill) for (let i = 0; i < 6; i++) W.ball(x + (R() - 0.5) * 0.65, y + 0.68, z + (R() - 0.5) * 0.4, 0.17, fill, 0.9); },
      can: (x, z) => { const y = Y(x, z); W.cyl(x, y + 0.36, z, 0.21, 0.72, 0xaebac4); W.cyl(x, y + 0.80, z, 0.12, 0.18, 0xaebac4); W.cyl(x, y + 0.90, z, 0.16, 0.05, iron); },
      wash: (x0, z0, x1, z1) => { // washing line
        const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(-(z1 - z0), x1 - x0), y0 = Y(x0, z0), y1 = Y(x1, z1), t0 = Math.max(y0, y1) + 2.15;
        W.box(x0, y0 + 1.1, z0, 0.13, 2.4, 0.13, dark); W.box(x1, y1 + 1.1, z1, 0.13, 2.4, 0.13, dark); W.box((x0 + x1) / 2, t0, (z0 + z1) / 2, L, 0.035, 0.035, white, a);
        if (winter) return;
        let t = 0.7; const cl = [0xf4f4ee, 0x5a86b5, 0xf4f4ee, 0xd9634c, 0xe8c25a, 0xf4f4ee];
        for (let i = 0; t < L - 1.2; i++) { const w = i % 3 === 0 ? 1.7 : 0.75, h = i % 3 === 0 ? 1.25 : 0.95, f = (t + w / 2) / L; if (t + w > L - 0.5) break; W.box(x0 + (x1 - x0) * f, t0 - h / 2, z0 + (z1 - z0) * f, w, h, 0.05, cl[i % 6], a, 0.10); t += w + 0.32; } },
      garden: (x0, z0, x1, z1) => {
        const w = x1 - x0, d = z1 - z0;
        for (let r = 0; r < Math.floor(w / 1.5); r++) { const x = x0 + 0.75 + r * 1.5, cz = (z0 + z1) / 2; W.box(x, Y(x, cz) + 0.06, cz, 0.85, 0.26, d - 0.6, winter ? 0xd5e2ee : 0x573823);
          if (!winter) for (let z = z0 + 0.8; z < z1 - 0.5; z += 0.95) { const y = Y(x, z) + 0.2; if (r % 3 === 0) { W.ball(x, y + 0.16, z, 0.30, season === 'summer' ? 0x6f9a3a : 0xe07a24, 0.8); W.box(x, y + 0.42, z, 0.06, 0.13, 0.06, 0x4c6a2c); } else if (r % 3 === 1) W.ball(x, y + 0.12, z, 0.32, 0x7fa84c, 0.75); else { W.box(x, y + 0.5, z, 0.06, 1.1, 0.06, dark); W.ball(x, y + 0.62, z, 0.26, 0x4d7c33, 1.5); W.ball(x + 0.2, y + 0.55, z, 0.09, 0xd63d2e, 1); } } }
        const post = (x, z) => W.box(x, Y(x, z) + 0.42, z, 0.1, 0.95, 0.1, white), rail = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az), a = Math.atan2(-(bz - az), bx - ax), ya = Y(ax, az), yb = Y(bx, bz), p = Math.atan2(yb - ya, L); for (const h of [0.35, 0.7]) W.box((ax + bx) / 2, (ya + yb) / 2 + h, (az + bz) / 2, L, 0.07, 0.05, white, a, 0, p); };
        const run = (ax, az, bx, bz) => { const k = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 1.9)); for (let i = 0; i < k; i++) { const f = i / k, g = (i + 1) / k; post(ax + (bx - ax) * f, az + (bz - az) * f); rail(ax + (bx - ax) * f, az + (bz - az) * f, ax + (bx - ax) * g, az + (bz - az) * g); } };
        run(x0, z0, x1, z0); run(x1, z0, x1, z1 - 1.6); post(x1, z1 - 1.6); run(x1, z1, x0, z1); run(x0, z1, x0, z0);
      },
      scarecrow: (x, z) => { const y = Y(x, z); W.box(x, y + 1.0, z, 0.1, 2.0, 0.1, dark); W.box(x, y + 1.45, z, 1.7, 0.1, 0.1, dark); W.box(x, y + 1.25, z, 0.62, 0.85, 0.3, 0x3f6f9e); W.box(x - 0.55, y + 1.45, z, 0.6, 0.24, 0.26, 0x3f6f9e); W.box(x + 0.55, y + 1.45, z, 0.6, 0.24, 0.26, 0x3f6f9e); W.ball(x, y + 1.98, z, 0.25, 0xdcb878, 1); W.cyl(x, y + 2.14, z, 0.42, 0.05, 0xb98a3c); W.cone(x, y + 2.32, z, 0.24, 0.36, 0xb98a3c); },
      stones: (pts) => { for (const [x, z] of pts) W.cyl(x, Y(x, z) + 0.04, z, 0.40 + R() * 0.16, 0.12, pick([0x8d8b84, 0x7b7a75, 0x9c998f]), 0, R() * 6, 0); },
      path: (x0, z0, x1, z1) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.15); S.stones(Array.from({ length: n + 1 }, (_, i) => [x0 + (x1 - x0) * i / n + (R() - 0.5) * 0.35, z0 + (z1 - z0) * i / n + (R() - 0.5) * 0.35])); },
      mailbox: (x, z, ry) => { const y = Y(x, z); W.box(x, y + 0.6, z, 0.12, 1.2, 0.12, dark); W.box(x, y + 1.32, z, 0.38, 0.32, 0.66, 0x2f5f86, ry); W.box(x + 0.22, y + 1.52, z, 0.04, 0.28, 0.14, 0xd6402f, ry); },
      ladder: (x, z, ry) => { const y = Y(x, z), c = Math.cos(ry), s = Math.sin(ry); for (const e of [-0.28, 0.28]) W.box(x + e * c, y + 1.9, z - e * s, 0.08, 3.9, 0.08, pale, ry, 0.18); for (let i = 0; i < 9; i++) W.box(x + Math.sin(0.18) * (i * 0.42 - 1.6) * s, y + 0.35 + i * 0.41, z + Math.sin(0.18) * (i * 0.42 - 1.6) * c, 0.56, 0.06, 0.06, wood, ry); },
      table: (x, z, ry) => { const y = Y(x, z), c = Math.cos(ry), s = Math.sin(ry); W.box(x, y + 0.80, z, 2.0, 0.09, 0.9, pale, ry); for (const e of [-0.85, 0.85]) W.box(x + e * s, y + 0.46, z + e * c, 2.0, 0.08, 0.32, wood, ry); for (const e of [-0.75, 0.75]) W.box(x + e * c, y + 0.40, z - e * s, 0.1, 0.8, 1.7, dark, ry); },
      lumber: (x, z, ry, n) => { const y = Y(x, z); for (const e of [-1.4, 1.4]) W.box(x + e * Math.cos(ry), y + 0.1, z - e * Math.sin(ry), 0.2, 0.2, 1.7, dark, ry); for (let j = 0; j < n; j++) for (let i = 0; i < 4; i++) { const o = (i - 1.5) * 0.4; W.box(x + o * Math.sin(ry), y + 0.29 + j * 0.17, z + o * Math.cos(ry), 4.2 - R() * 0.3, 0.14, 0.36, pick([0xd9ae74, 0xcf9f62, 0xe0ba85]), ry); } },
      sawdust: (x, z, r) => { W.cone(x, Y(x, z) + r * 0.22, z, r, r * 0.55, winter ? 0xe6e1d5 : 0xdcb67a); W.cone(x + r * 0.7, Y(x, z) + r * 0.12, z + r * 0.3, r * 0.6, r * 0.32, winter ? 0xe6e1d5 : 0xd1a767); },
      horse: (x, z, ry) => { const y = Y(x, z), c = Math.cos(ry), s = Math.sin(ry); W.box(x, y + 0.85, z, 1.5, 0.14, 0.16, wood, ry); for (const e of [-0.55, 0.55]) for (const f of [-1, 1]) W.box(x + e * c + f * 0.2 * s, y + 0.42, z - e * s + f * 0.2 * c, 0.09, 0.9, 0.09, wood, ry, f * -0.3); },
      hay: (x, z, ry, n) => { const y = Y(x, z); for (let i = 0; i < n; i++) { const j = i > 2 ? 1 : 0, o = (i % 3) - 1 + j * 0.5; W.box(x + o * 1.15 * Math.cos(ry), y + 0.30 + j * 0.56, z - o * 1.15 * Math.sin(ry), 1.08, 0.54, 0.62, pick([0xd9a83a, 0xe2b64a]), ry); } }
    };
    return S;
  }

  // Props keep clear of every orchard tree on every map, so nothing grows through them or crowds a pickup.
  const SPAN = { bed: 4, wash: 4, garden: 4, path: 4 };
  function guarded(S, busy) {
    const out = {};
    for (const k in S) out[k] = (...a) => {
      const box = SPAN[k] ? [Math.min(a[0], a[2]), Math.min(a[1], a[3]), Math.max(a[0], a[2]), Math.max(a[1], a[3])] : [a[0], a[1], a[0], a[1]];
      const m = k === 'lumber' ? 3.6 : k === 'garden' || k === 'wash' ? 1.4 : 2.4;
      if (k !== 'stones' && busy.some(([x, z]) => x > box[0] - m && x < box[2] + m && z > box[1] - m && z < box[3] + m)) return;
      S[k](...a);
    };
    return out;
  }

  const PLACES = {
    cabin(S) {
      S.woodpile(-7.4, -1.0, 3.4, 5, Math.PI / 2); S.stump(-9.6, 3.6); S.barrel(6.8, 3.2); S.table(9.8, -4.5, 0.5); S.path(0, 8.6, 0, 13.5);
      S.bush(-6.9, -5.4, 0.9); S.bush(-3.0, -6.8, 0.8); S.bush(2.2, -6.9, 1.0); S.bush(-6.9, 5.4, 0.7); S.bed(1.6, 6.9, 4.8, 6.9); S.crate(-8.6, 6.4, 0.4); S.wash(-4.5, -11.5, 4.2, -11.0);
    },
    farm(S) {
      S.bed(-20.6, 17.8, -17.6, 17.8); S.bed(-13.4, 17.8, -10.4, 17.8); S.path(-15.5, 19.2, -5.0, 20.6); S.bush(-22.2, 6.4, 1.0); S.bush(-22.3, 9.6, 0.8); S.bush(-22.1, 12.8, 1.1); S.bush(-9.0, 12.8, 0.8);
      S.woodpile(-8.9, 9.0, 3.4, 5, Math.PI / 2); S.wash(-24.0, 1.0, -14.5, 0.4); S.garden(-31, 7, -25, 17); S.scarecrow(-28.0, 18.2);
      S.barrel(-11.3, 4.4); S.barrel(-10.3, 4.6, 0x3f6f9e); S.can(-9.3, 4.2); S.can(-8.8, 4.7); S.crate(0.6, 4.3, 0.2, 0xd63d2e); S.crate(1.8, 4.7, -0.3, 0x7fa84c); S.ladder(-13.0, -4.5, -Math.PI / 2);
      S.hay(9.8, 0.6, 0.3, 5); S.mailbox(7.6, 26, 0); S.bush(-12.9, -13.0, 1.0); S.bush(-12.8, -9.6, 0.8); S.bush(8.0, -13.5, 0.9);
    },
    ranch(S) {
      S.bed(-24.6, -3.2, -17.0, -3.2); S.bed(-11.8, -3.2, -5.6, -3.2); S.path(-14.4, -2.2, -6.0, 5.0); S.bush(-24.4, -15.6, 1.1); S.bush(-24.6, -10.2, 0.9); S.bush(-26.4, 8.6, 0.9); S.bush(-26.3, 12.8, 1.1);
      S.woodpile(-12.4, 10.6, 3.8, 5, Math.PI / 2); S.stump(-9.8, 13.8); S.wash(-37, -12, -27.5, -10); S.garden(-39, 2, -30, 12); S.scarecrow(-34.5, 13.4);
      S.hay(3.4, -4.2, 0.1, 5); S.hay(19.6, -1.0, 1.2, 4); S.barrel(1.2, -6.4); S.barrel(18.6, -4.0, 0x3f6f9e); S.can(2.3, -5.6); S.crate(4.8, -20.6, 0.2); S.crate(4.8, -19.4, 0.5); S.table(-25, 20.5, 0.2); S.mailbox(9.6, 27.5, 0);
    },
    home(S) { // world coordinates
      S.bed(3.9, -87.2, 3.9, -84.0); S.bed(3.9, -80.0, 3.9, -76.8); S.bush(17.6, -87.0, 1.0); S.bush(17.7, -83.0, 0.8); S.bush(17.6, -78.6, 1.1); S.bush(12.0, -89.0, 0.9); S.bush(9.0, -74.9, 0.8);
      S.woodpile(15.0, -75.0, 3.4, 5, 0); S.wash(18.0, -101, 18.0, -92.5); S.garden(5, -101.5, 14.5, -93); S.scarecrow(9.8, -102.6); S.barrel(18.3, -50.0); S.barrel(18.4, -51.1, 0x3f6f9e); S.can(18.2, -48.8); S.crate(18.3, -53.0, 1.5, 0xd63d2e); S.ladder(17.55, -58.5, Math.PI / 2);
      S.lumber(13.6, -40.6, 0.04, 5); S.lumber(13.2, -37.4, -0.05, 3); S.sawdust(30.6, -41.4, 1.4); S.horse(27.6, -40.9, -0.25); S.horse(26.8, -42.4, -0.25);
    }
  };
  // Trodden ground for the places that lie outside the detailed grass map: [x0, z0, x1, z1, half width]
  const WORN = {
    farm: [[-1, 22, -1, 8, 5.5], [-1, 8, 7, 6, 5], [-13, 4.6, 3, 4.6, 2.6], [-15.5, 18.6, -3, 19.5, 2.0], [7, 6, 12, -4, 3.6], [11, 2, 19, 5, 2.4], [-15, -1, -13.4, -14, 1.6]],
    ranch: [[0, 26, 0, 8, 5.5], [0, 8, 0, -2, 6.5], [-12, 0, 18, -3.2, 4.0], [-13, 12, 4, 10, 4.0], [0, -4, -1, -17, 2.0], [18, -3, 22, 2, 3.0], [-14.4, -2.6, -6, 5, 1.8]]
  };
  // where grass tufts may not stand: buildings, garden and pond [x0, z0, x1, z1]
  const KEEP = {
    farm: { area: [-31, -57, 67, 23], no: [[-13, -16, 3, 4], [1, -14, 9, 0], [-22.5, 4, -9, 18.5], [-31.5, 6.5, -24.5, 17.5]], pond: [34, -18, 16.5, 12.5] },
    ranch: { area: [-42, -48, 64, 25], no: [[-26, -19, -2, -2.6], [-26, 7, -13, 18], [1, -19, 22, -5], [-11, -26, 3, -17], [19, -8, 26, -1], [-39.5, 1.5, -29.5, 12.5]], pond: [46, -26, 20.5, 15] }
  };
  const seg = (x, z, s) => { const dx = s[2] - s[0], dz = s[3] - s[1], t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1))); return s[4] - Math.hypot(x - s[0] - dx * t, z - s[1] - dz * t); };

  let soilMat = null, tuftMat = null, tuftGeo = null;
  function getSoil(grad) {
    if (soilMat) return soilMat;
    soilMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: grad, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    soilMat.userData._sharedCelMat = true;
    soilMat.customProgramCacheKey = () => 'hh-yard-soil';
    soilMat.onBeforeCompile = (sh) => {
      const L = LOOK(); sh.uniforms.uT = L.U.uT; sh.uniforms.uGustDir = L.U.uGustDir;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCut; varying float vCut; varying vec2 vWld; varying float vDst;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvCut = aCut; vWld = (modelMatrix * vec4(position, 1.0)).xz; vDst = -mvPosition.z;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vCut; varying vec2 vWld; varying float vDst;\n${L.GLSL_WIND}\n${L.GLSL_SOIL}`)
        .replace('#include <color_fragment>', `
          float cut = vCut + (hhN(vWld * 0.36) - 0.5) * 2.4 + (hhN(vWld * 1.5) - 0.5) * 0.9;
          if (cut < 0.0) discard;
          diffuseColor.rgb = hhSoil(vWld, vec3(0.205, 0.126, 0.066), 1.0 - smoothstep(26.0, 90.0, vDst)) * mix(0.70, 1.0, smoothstep(0.34, 0.40, cut));`);
    };
    return soilMat;
  }
  function getTuft(grad) {
    if (tuftMat) return tuftMat;
    const tp = [], tn = [], ti = [];
    for (let b = 0; b < 6; b++) { const a = b * 2.4, ox = Math.cos(a) * 0.17, oz = Math.sin(a) * 0.17, wx = Math.cos(a + 1.3) * 0.06, wz = Math.sin(a + 1.3) * 0.06, h = 0.62 + (b % 3) * 0.19, k = tp.length / 3; tp.push(ox - wx, -0.05, oz - wz, ox + wx, -0.05, oz + wz, ox * 2.4, h, oz * 2.4); tn.push(0, 1, 0, 0, 1, 0, 0, 1, 0); ti.push(k, k + 1, k + 2); }
    tuftGeo = { tp, tn, ti };
    tuftMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: grad, side: THREE.DoubleSide });
    tuftMat.userData._sharedCelMat = true;
    tuftMat.customProgramCacheKey = () => 'hh-yard-tuft';
    tuftMat.onBeforeCompile = (sh) => {
      const L = LOOK(); sh.uniforms.uT = L.U.uT; sh.uniforms.uGustDir = L.U.uGustDir; sh.uniforms.uSummer = D.U.uSummer;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vG; uniform float uSummer;\n${L.GLSL_WIND}\n${L.GLSL_GRASS}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vec2 rp = instanceMatrix[3].xz; float sw = max(0.0, position.y);
          transformed.xz += uGustDir * sw * sw * (0.12 + 0.55 * hhGust(rp)) + vec2(sin(uT * 2.6 + rp.x), cos(uT * 2.1 + rp.y)) * sw * 0.045;
          vG = hhGrass(rp, 1.0, uSummer) * mix(0.94, 1.34, clamp(position.y, 0.0, 1.0));`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vG;').replace('#include <color_fragment>', 'diffuseColor.rgb = vG;')
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);');
    };
    return tuftMat;
  }
  D.U.uSummer = { value: 0 };

  function wornGround(root, segs, Y, grad) {
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (const s of segs) { const r = s[4] + 3; x0 = Math.min(x0, s[0] - r, s[2] - r); x1 = Math.max(x1, s[0] + r, s[2] + r); z0 = Math.min(z0, s[1] - r, s[3] - r); z1 = Math.max(z1, s[1] + r, s[3] + r); }
    const nx = Math.ceil(x1 - x0), nz = Math.ceil(z1 - z0), P = [], N = [], K = [], I = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + i, z = z0 + j; P.push(x, Y(x, z) + 0.05, z); N.push(0, 1, 0); K.push(Math.max(...segs.map((s) => seg(x, z, s)))); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, q = [a, a + 1, a + nx + 1, a + nx + 2]; if (Math.max(...q.map((k) => K[k])) < -1.8) continue; I.push(q[0], q[2], q[1], q[1], q[2], q[3]); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aCut', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I);
    const m = new THREE.Mesh(g, getSoil(grad)); m.receiveShadow = true; m.userData._noCelOutline = true; root.add(m);
  }
  function tufts(world, c, kind, R, grad) {
    const k = KEEP[kind], cs = Math.cos(c.rotY), sn = Math.sin(c.rotY), O = new THREE.Object3D(), list = [];
    getTuft(grad);
    const [ax, az, bx, bz] = k.area;
    let hx = 0, hz = 0;
    for (let i = 0; i < 5200; i++) {
      if (i % 9 === 0) { const e = R(); hx = ax + R() * (bx - ax); hz = az + R() * (bz - az); if (e < 0.22) hz = R() < 0.5 ? az + 0.7 : bz - 0.7; else if (e < 0.4) hx = R() < 0.5 ? ax + 0.7 : bx - 0.7; }
      const x = hx + (R() - 0.5) * 3.4, z = hz + (R() - 0.5) * 3.4;
      if (k.no.some((q) => x > q[0] && x < q[2] && z > q[1] && z < q[3]) || Math.hypot((x - k.pond[0]) / k.pond[2], (z - k.pond[1]) / k.pond[3]) < 1.12 || WORN[kind].some((s) => seg(x, z, s) > -1.0)) continue;
      const wx = c.x + x * cs + z * sn, wz = c.z - x * sn + z * cs;
      if (kind && Math.abs(x) < 5 && z > 20) continue;
      const s = 0.38 + R() * 0.5;
      O.position.set(wx, world.getTerrainMeshHeight(wx, wz), wz); O.rotation.y = R() * 6.283; O.scale.set(s * 1.3, s, s * 1.3); O.updateMatrix(); list.push(O.matrix.clone());
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(tuftGeo.tp, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(tuftGeo.tn, 3)); g.setIndex(tuftGeo.ti);
    const mx = (ax + bx) / 2, mz = (az + bz) / 2, wx = c.x + mx * cs + mz * sn, wz = c.z - mx * sn + mz * cs;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(wx, world.getTerrainMeshHeight(wx, wz), wz), 80); // three culls instances by this
    const m = new THREE.InstancedMesh(g, tuftMat, list.length);
    list.forEach((q, i) => m.setMatrixAt(i, q)); m.receiveShadow = true; m.userData._noCelOutline = true;
    return m;
  }

  // ------------------------------------------------------------ farm trees: same leafy trees as the forest
  function farmTrees(world, season, R) {
    const pack = (world.forestPackMeshes || []).filter((t) => t._hh && !t.isSnow), L = LOOK();
    const kinds = [pack.find((t) => t.species === 'broadleaf') || pack.find((t) => t.species !== 'conifer' && t.species !== 'birch'), pack.find((t) => t.species === 'birch')].filter(Boolean);
    if (!kinds.length || !L || !L.on) return;
    const found = [];
    world.mapGroup.traverse((g) => {
      if (g.type !== 'Group') return;
      const k = g.children.filter((c) => c.isMesh && !(c.userData && c.userData._isCelOutline)), t = (n) => k.filter((c) => c.geometry.type === n).length;
      if (k.length >= 2 && k.length <= 4 && t('CylinderGeometry') === 1 && t('DodecahedronGeometry') === k.length - 1) found.push(g);
    });
    const by = kinds.map(() => []);
    for (const g of found) {
      const trunk = g.children.find((c) => c.isMesh && c.geometry.type === 'CylinderGeometry'), top = trunk.geometry.parameters.height * 2.35, p = g.getWorldPosition(new THREE.Vector3());
      by[R() < 0.8 || kinds.length < 2 ? 0 : 1].push({ x: p.x, y: p.y, z: p.z, h: top * (0.92 + R() * 0.2), a: R() * 6.283, paletteIdx: (R() * 8) | 0 });
      g.parent.remove(g);
      g.traverse((c) => { if (c.geometry) c.geometry.dispose(); });
    }
    const O = new THREE.Object3D();
    by.forEach((list, i) => {
      if (!list.length) return;
      const inst = new THREE.InstancedMesh(kinds[i].geometry, kinds[i].material, list.length);
      list.forEach((p, j) => { O.position.set(p.x, p.y - 0.1, p.z); O.rotation.set(0, p.a, 0); O.scale.setScalar(p.h); O.updateMatrix(); inst.setMatrixAt(j, O.matrix); inst.setColorAt(j, L.treeTint(p, kinds[i], j, season) || new THREE.Color(1, 1, 1)); });
      world.mapGroup.add(inst);
      L.addForest(world.mapGroup, inst, kinds[i]);
    });
  }

  D.run = function (world) {
    if (!D.on || !LOOK()) return;
    const st = window.WorldModule.getMapState(), season = (st && st.season) || 'autumn', grad = window.WorldModule.getCelGradientTex(), winter = season === 'winter';
    D.U.uSummer.value = season === 'summer' ? 1 : 0;
    world.mapGroup.updateMatrixWorld(true);
    farmTrees(world, season, rng(5501));
    if (window.HHLife) window.HHLife.paintParked(world);
    for (const g of world.mapGroup.children) if (g.type === 'Group') deepen(g, grad);
    for (const g of world.scene.children) if (g.userData._hhStatic) deepen(g, grad);
    world.mapGroup.traverse((o) => { // rocks around every pond match the river's
      const g = o.isMesh && !o.isInstancedMesh && o.geometry, r = g && g.type === 'DodecahedronGeometry' && g.parameters.radius;
      if (r && r >= 0.6 && r <= 1.3 && !(o.userData && o.userData._isCelOutline) && !o.material.transparent) LOOK().asStone(o, grad);
    });
    if (world._hhHome) { world.scene.remove(world._hhHome); world._hhHome.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); world._hhHome = null; }
    const place = (kind, c, seed) => {
      const root = new THREE.Group(); root.name = 'hh_dress_' + kind; root.userData._hhDress = true;
      const by = c.home ? 0 : world.getTerrainMeshHeight(c.x, c.z), cs = Math.cos(c.rotY), sn = Math.sin(c.rotY);
      root.position.set(c.x, by, c.z); root.rotation.y = c.rotY;
      const Y = (x, z) => world.getTerrainMeshHeight(c.x + x * cs + z * sn, c.z - x * sn + z * cs) - by, R = rng(seed), W = writer(R);
      const busy = [];
      const rows = (world._clearableInstances || []).find((q) => q.inst === world.orchardTrunkInst); // harvest trees and nursery saplings
      for (const q of (rows ? rows.items : (world.trees || []).map((t) => t.position))) { const dx = q.x - c.x, dz = q.z - c.z; if (Math.abs(dx) < 120 && Math.abs(dz) < 120) busy.push([dx * cs - dz * sn, dx * sn + dz * cs]); }
      PLACES[kind](guarded(props(W, R, Y, season), busy));
      if (W.size) root.add(W.mesh(grad));
      if (window.applyGlobalCelShading) window.applyGlobalCelShading(root, { outlineWidth: 0.0085, addCreases: false, minOutlineRad: 0.28, isBg: true });
      if (!winter && WORN[kind]) { wornGround(root, WORN[kind], Y, grad); world.mapGroup.add(tufts(world, c, kind, rng(seed + 7), grad)); }
      return root;
    };
    ((st && st.woodlandClearings) || []).forEach((c, i) => { const k = PLACES[c.type] && c.type !== 'home' ? c.type : 'ranch'; world.mapGroup.add(place(k, c, 7100 + i * 37)); });
    world._hhHome = place('home', { x: 0, z: 0, rotY: 0, home: true }, 7001);
    world.scene.add(world._hhHome);
  };
})();
