/* Heli-Harvest crew: the two field buggies, how the riders sit, get in and get out, and the fuel tech's hands, route and stand spots.
 * Looks and movement only. When a crew is ready, when fuel flows and what it costs stay in world.js and game.js. */
(function () {
  const C = (window.HHCrew = {});
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;
  const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

  // ------------------------------------------------------------ arms and legs that reach for things
  const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), qC = new THREE.Quaternion(), v1 = V(), v2 = V(), v3 = V(), v4 = V(), v5 = V();
  function aim(bone, from, to, w) { // turn a bone so the line it draws points somewhere else
    qA.setFromUnitVectors(from, to); bone.getWorldQuaternion(qB); qA.multiply(qB); bone.parent.getWorldQuaternion(qC).invert(); qA.premultiply(qC);
    bone.quaternion.slerp(qA, w); bone.updateMatrixWorld(true);
  }
  C.reach = function (up, low, end, target, pole, w) {
    if (!up || !low || !end || w <= 0.001) return;
    const a = up.getWorldPosition(v1), b = low.getWorldPosition(v2), c = end.getWorldPosition(v3);
    const l1 = a.distanceTo(b), l2 = b.distanceTo(c), d = v4.copy(target).sub(a), len = clamp(d.length(), Math.abs(l1 - l2) + 0.01, (l1 + l2) * 0.995); d.normalize();
    const along = (l1 * l1 - l2 * l2 + len * len) / (2 * len), out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
    const side = v5.copy(pole).addScaledVector(d, -pole.dot(d)); if (side.lengthSq() < 1e-5) side.set(0, -1, 0).addScaledVector(d, d.y); side.normalize();
    const joint = V().copy(a).addScaledVector(d, along).addScaledVector(side, out), goal = V().copy(a).addScaledVector(d, len);
    aim(up, b.clone().sub(a).normalize(), joint.clone().sub(a).normalize(), w);
    low.getWorldPosition(v2); end.getWorldPosition(v3);
    aim(low, v3.clone().sub(v2).normalize(), goal.sub(v2).normalize(), w);
  };
  const LIMB = ['Abdomen', 'Torso', 'Neck', 'UpperArmL', 'LowerArmL', 'HandL', 'UpperArmR', 'LowerArmR', 'HandR', 'UpperLegL', 'LowerLegL', 'FootL', 'UpperLegR', 'LowerLegR', 'FootR'];
  C.limber = function (rig) { // find the bones once, and remember how the walk cycle left them so poses never pile up
    if (rig._hh) return rig._hh; const B = {}, F = { L: [], R: [] };
    rig.model.traverse((o) => { if (!o.isBone) return; if (LIMB.includes(o.name)) B[o.name] = o; const m = /^(Index|Middle|Ring|Pinky)\d([LR])$/.exec(o.name); if (m) F[m[2]].push(o); });
    rig.root.updateMatrixWorld(true);
    const y0 = rig.root.getWorldPosition(V()).y, hip = B.UpperLegL ? (B.UpperLegL.getWorldPosition(V()).y - y0) : 0.98, ank = B.FootL ? B.FootL.getWorldPosition(V()).y - y0 : 0.1;
    return (rig._hh = { B, F, all: Object.values(B).concat(F.L, F.R), keep: null, hip, ank });
  };
  C.release = function (rig) { const h = rig._hh; if (h && h.keep) { h.all.forEach((b, i) => b.quaternion.copy(h.keep[i])); h.keep = null; } };
  C.hold = function (rig) { const h = C.limber(rig); h.keep = h.all.map((b) => b.quaternion.clone()); rig.root.updateMatrixWorld(true); return h; };
  const qF = new THREE.Quaternion(), XA = V(1, 0, 0);
  C.fist = function (h, s, w) { qF.setFromAxisAngle(XA, 1.05 * w); for (const f of h.F[s]) f.quaternion.multiply(qF); };
  C.bend = function (bone, axisWorld, ang) { if (!bone) return; qA.setFromAxisAngle(axisWorld, ang); bone.getWorldQuaternion(qB); qA.multiply(qB); bone.parent.getWorldQuaternion(qC).invert(); bone.quaternion.copy(qA.premultiply(qC)); bone.updateMatrixWorld(true); };

  // ------------------------------------------------------------ building blocks for the buggies
  const lin = (h) => new THREE.Color(h).convertSRGBToLinear();
  class Kit {
    constructor() { this.p = []; this.c = []; }
    tri(a, b, c, col) { for (const q of [a, b, c]) { this.p.push(q[0], q[1], q[2]); this.c.push(col.r, col.g, col.b); } }
    quad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
    geo(g, m, hex) { g = g.index ? g.toNonIndexed() : g; const q = g.attributes.position, col = lin(hex), v = V(); for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); this.c.push(col.r, col.g, col.b); } return this; }
    box(w, h, d, x, y, z, hex, rx = 0, ry = 0, rz = 0) { return this.geo(new THREE.BoxGeometry(w, h, d), new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z), hex); }
    tube(a, b, r, hex, n = 7) { const A = V(...a), D = V(...b).sub(A), L = D.length(), m = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), D.clone().normalize())).setPosition(A.addScaledVector(D, 0.5)); return this.geo(new THREE.CylinderGeometry(r, r, L, n), m, hex); }
    pipe(pts, r, hex) { for (let i = 0; i < pts.length - 1; i++) this.tube(pts[i], pts[i + 1], r, hex); for (let i = 1; i < pts.length - 1; i++) this.geo(new THREE.IcosahedronGeometry(r * 1.04, 0), new THREE.Matrix4().setPosition(...pts[i]), hex); return this; }
    // sections run front to back: [z, half width low, y low, half width mid, y mid, half width top, y top]
    loft(S, hex, x0 = 0) {
      const col = lin(hex), ring = (s) => [[x0 + s[1], s[2], s[0]], [x0 + s[3], s[4], s[0]], [x0 + s[5], s[6], s[0]], [x0 - s[5], s[6], s[0]], [x0 - s[3], s[4], s[0]], [x0 - s[1], s[2], s[0]]];
      const R = S.map(ring); for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < 6; k++) { const n = (k + 1) % 6; this.quad(R[i][k], R[i + 1][k], R[i + 1][n], R[i][n], col); }
      const cap = (r, f) => { for (let k = 1; k < 5; k++) f ? this.tri(r[0], r[k], r[k + 1], col) : this.tri(r[0], r[k + 1], r[k], col); }; cap(R[0], true); cap(R[R.length - 1], false); return this;
    }
    // a flat shape seen from the side ([z, y] points), given thickness between two x values
    slab(P, xa, xb, hex, tuck = 0) {
      const sh = new THREE.Shape(P.map((q) => new THREE.Vector2(q[0], q[1]))), top = Math.max(...P.map((q) => q[1])), bot = Math.min(...P.map((q) => q[1])), g = new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false }), q = g.attributes.position, lo = Math.min(xa, xb), hi = Math.max(xa, xb);
      for (let i = 0; i < q.count; i++) { const z = q.getX(i), y = q.getY(i), t = q.getZ(i), x = lo + (hi - lo) * t, s = Math.sign(lo + hi) || 1; q.setXYZ(i, x - s * tuck * Math.pow((y - bot) / (top - bot + 1e-4), 2), y, z); }
      const n = g.index ? g.toNonIndexed() : g, a = n.attributes.position; // swapping z and x mirrors the shape, so flip every triangle back
      for (let i = 0; i < a.count; i += 3) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i); a.setXYZ(i, a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1)); a.setXYZ(i + 1, x, y, z); }
      return this.geo(n, new THREE.Matrix4(), hex);
    }
    arch(z, y, r, a0, a1, xa, xb, hex, t = 0.05, n = 8) { const P = []; for (let i = 0; i <= n; i++) { const a = mix(a0, a1, i / n); P.push([z + Math.cos(a) * (r + t), y + Math.sin(a) * (r + t)]); } for (let i = n; i >= 0; i--) { const a = mix(a0, a1, i / n); P.push([z + Math.cos(a) * r, y + Math.sin(a) * r]); } return this.slab(P, xa, xb, hex); }
    mirror(f) { f(this, 1); f(this, -1); return this; }
    bake() { // flat shaded faces, plus rounded normals for the ink line so corners never split open
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals();
      const P = this.p, N = g.attributes.normal.array, M = new Map(), key = (i) => `${Math.round(P[i] * 500)},${Math.round(P[i + 1] * 500)},${Math.round(P[i + 2] * 500)}`;
      for (let i = 0; i < P.length; i += 3) { const k = key(i); let e = M.get(k); if (!e) M.set(k, (e = [0, 0, 0, []])); const dup = e[3].some((n) => n[0] * N[i] + n[1] * N[i + 1] + n[2] * N[i + 2] > 0.98); if (!dup) { e[3].push([N[i], N[i + 1], N[i + 2]]); e[0] += N[i]; e[1] += N[i + 1]; e[2] += N[i + 2]; } }
      const I = new Float32Array(P.length); for (let i = 0; i < P.length; i += 3) { const e = M.get(key(i)), l = Math.hypot(e[0], e[1], e[2]) || 1; I[i] = e[0] / l; I[i + 1] = e[1] / l; I[i + 2] = e[2] / l; }
      const ink = new THREE.BufferGeometry(); ink.setAttribute('position', g.attributes.position); ink.setAttribute('normal', new THREE.BufferAttribute(I, 3)); g.computeBoundingSphere(); ink.boundingSphere = g.boundingSphere; return { g, ink };
    }
  }
  let inkMat = null, toon = null, glow = null;
  function mats() {
    if (toon) return; toon = new THREE.MeshToonMaterial({ color: 0xffffff, vertexColors: true, gradientMap: window.WorldModule.getCelGradientTex(), side: THREE.DoubleSide });
    glow = new THREE.MeshBasicMaterial({ vertexColors: true });
    inkMat = new THREE.MeshBasicMaterial({ color: 0x0b0d14, side: THREE.BackSide }); inkMat.customProgramCacheKey = () => 'hh-crew-ink';
    inkMat.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0); float iD = max(1.0, -mvPosition.z);
      mvPosition.xyz += normalize(normalMatrix * normal) * clamp(iD * 0.0017, 0.008, 0.07) * (1.0 - smoothstep(90.0, 220.0, iD)); gl_Position = projectionMatrix * mvPosition;`); };
  }
  function part(b, basic) {
    mats(); const m = new THREE.Mesh(b.g, basic ? glow : toon); m.userData._noCelOutline = true; m.userData._noCelCrease = true;
    if (!basic) { m.castShadow = m.receiveShadow = true; const o = new THREE.Mesh(b.ink, inkMat); o.userData._isCelOutline = true; o.castShadow = o.receiveShadow = false; m.add(o); } return m;
  }

  // ------------------------------------------------------------ the two buggies
  const INK = 0x20262e, DARK = 0x2b323c, MID = 0x3d4652, STEEL = 0x9aa5b1, TIRE = 0x23272d, SEAT = 0x343b46;
  const SPEC = {
    sport: { paint: 0xd92b1f, deep: 0xa81c14, accent: 0xf6f3ea, rim: 0xc9d1d8, R: 0.40, W: 0.30, tx: 0.80, zf: 1.14, zr: -1.12, zd: -0.10, door: [0.52, -0.44], rows: 1, roofBack: -0.62 },
    crew: { paint: 0x5d7a35, deep: 0x455d26, accent: 0xf0b429, rim: 0xb7bfb0, R: 0.38, W: 0.27, tx: 0.78, zf: 1.52, zr: -1.42, zd: 0.36, door: [0.98, 0.02], rows: 2, roofBack: -0.98 }
  };
  const HIP = 0.90, SX = 0.36; // where the rider's hips go
  function seat(k, x, z, trim) {
    k.box(0.46, 0.16, 0.46, x, 0.74, z + 0.10, SEAT).box(0.10, 0.09, 0.44, x + 0.2, 0.82, z + 0.10, INK).box(0.10, 0.09, 0.44, x - 0.2, 0.82, z + 0.10, INK);
    k.loft([[z - 0.10, 0.20, 0.80, 0.23, 1.0, 0.17, 1.40], [z - 0.22, 0.20, 0.76, 0.23, 1.0, 0.17, 1.44]], SEAT, x); k.box(0.20, 0.36, 0.03, x, 1.10, z - 0.095, trim); k.box(0.22, 0.17, 0.10, x, 1.54, z - 0.19, SEAT).box(0.05, 0.12, 0.05, x, 1.43, z - 0.19, MID);
  }
  function wheel(S) {
    const k = new Kit(), n = 16, R = S.R, w = S.W, Q = new THREE.Matrix4().makeRotationZ(Math.PI / 2);
    k.geo(new THREE.CylinderGeometry(R * 0.93, R * 0.93, w * 0.86, 20), Q, TIRE);
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const a = ((i + (s > 0 ? 0.5 : 0)) / n) * Math.PI * 2; k.geo(new THREE.BoxGeometry(w * 0.50, R * 0.13, R * 0.24), new THREE.Matrix4().makeRotationX(a).multiply(new THREE.Matrix4().makeTranslation(s * w * 0.25, R * 0.93, 0)), 0x2f343b); }
    for (const s of [-1, 1]) {
      const x = s * w * 0.44; k.geo(new THREE.CylinderGeometry(R * 0.60, R * 0.64, 0.03, 18), Q.clone().setPosition(x, 0, 0), S.rim); k.geo(new THREE.CylinderGeometry(R * 0.50, R * 0.50, 0.03, 18), Q.clone().setPosition(x + s * 0.012, 0, 0), DARK);
      for (let i = 0; i < 6; i++) k.geo(new THREE.BoxGeometry(0.035, R * 0.46, R * 0.15), new THREE.Matrix4().makeRotationX((i / 6) * Math.PI * 2).multiply(new THREE.Matrix4().makeTranslation(x + s * 0.025, R * 0.27, 0)), S.rim);
      k.geo(new THREE.CylinderGeometry(R * 0.15, R * 0.17, 0.05, 10), Q.clone().setPosition(x + s * 0.035, 0, 0), S.paint);
    } return k.bake();
  }
  function wheelHand(S) { // steering wheel, turning about its own z
    const k = new Kit(); k.geo(new THREE.TorusGeometry(0.17, 0.02, 7, 20), new THREE.Matrix4(), INK); for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + (i * Math.PI * 2) / 3; k.tube([0, 0, 0], [Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0], 0.013, STEEL, 5); }
    k.geo(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 10), new THREE.Matrix4().makeRotationX(Math.PI / 2), S.paint); return k.bake();
  }
  function doorShape(S, z0, z1, side, opens) { // z0 hinge, z1 latch, drawn from the hinge outwards
    const k = new Kit(), L = z1 - z0, X = 0.70 * side, t = 0.045 * side, f = (a, y) => [a * L, y];
    k.slab([f(0, 0.56), f(0.02, 1.04), f(0.28, 1.06), f(0.55, 0.95), f(1, 1.04), f(1, 0.70), f(0.82, 0.52), f(0.12, 0.50)], X - t, X, S.paint, 0.04);
    k.slab([f(0.10, 0.58), f(0.14, 0.72), f(0.86, 0.72), f(0.78, 0.58)], X, X + 0.016 * side, DARK);
    k.slab(S === SPEC.sport ? [f(0.06, 0.78), f(0.10, 0.88), f(0.66, 0.80), f(0.96, 0.94), f(0.96, 0.84), f(0.64, 0.75)] : [f(0.06, 0.80), f(0.06, 0.87), f(0.95, 0.87), f(0.95, 0.80)], X - 0.012 * side, X + 0.010 * side, S.accent);
    k.box(0.03, 0.035, 0.12, X + 0.02 * side, 0.965, L * 0.84, INK); return k.bake();
  }
  function shell(S, id) {
    const k = new Kit(), g = new Kit(), P = S.paint, two = S.rows > 1, zF = S.door[0], zB = two ? -0.94 : S.door[1], R = S.R;
    // floor, sills and the parts you see underneath
    k.box(1.22, 0.10, zF - zB + 0.42, 0, 0.46, (zF + zB) / 2 + 0.10, DARK).box(0.62, 0.14, S.zf - S.zr + 0.2, 0, 0.40, (S.zf + S.zr) / 2, INK);
    k.mirror((k, s) => { k.pipe([[0.60 * s, 0.40, zF + 0.22], [0.76 * s, 0.38, zF], [0.76 * s, 0.38, zB], [0.60 * s, 0.40, zB - 0.2]], 0.036, id === 'sport' ? P : INK); k.tube([0.60 * s, 0.42, zF - 0.1], [0.76 * s, 0.38, zF - 0.1], 0.028, INK).tube([0.60 * s, 0.42, zB + 0.1], [0.76 * s, 0.38, zB + 0.1], 0.028, INK);
      for (const z of [S.zf, S.zr]) { const o = z > 0 ? -1 : 1; k.tube([0.24 * s, 0.44, z + 0.16 * o], [(S.tx - 0.12) * s, R - 0.03, z], 0.026, MID).tube([0.24 * s, 0.44, z - 0.12 * o], [(S.tx - 0.12) * s, R - 0.03, z], 0.026, MID); k.tube([0.40 * s, 0.92, z + 0.05 * o], [0.60 * s, 0.42, z], 0.030, STEEL); k.tube([0.42 * s, 0.86, z + 0.05 * o], [0.55 * s, 0.55, z], 0.056, id === 'sport' ? 0xf0b429 : MID, 9); }
      k.box(0.10, 0.46, 0.05, 0.60 * s, 0.74, zF + 0.10, DARK); });
    // nose and hood
    const n = S.zf, H = id === 'sport' ? 0 : 0.05;
    k.loft([[n + 0.50, 0.26, 0.56, 0.36, 0.66, 0.28, 0.78 + H], [n + 0.34, 0.34, 0.54, 0.44, 0.72, 0.36, 0.90 + H], [n - 0.10, 0.38, 0.54, 0.50, 0.82, 0.43, 1.02 + H], [zF + 0.06, 0.52, 0.56, 0.62, 0.90, 0.54, 1.10 + H]], P);
    k.loft([[n + 0.36, 0.085, 0.89 + H, 0.085, 0.905 + H, 0.08, 0.925 + H], [n - 0.10, 0.11, 1.01 + H, 0.11, 1.03 + H, 0.10, 1.045 + H], [zF + 0.10, 0.15, 1.085 + H, 0.15, 1.10 + H, 0.14, 1.12 + H]], id === 'sport' ? S.accent : S.deep);
    k.box(0.46, 0.16, 0.05, 0, 0.665, n + 0.495, INK); for (const y of [0.63, 0.67, 0.71]) k.box(0.40, 0.014, 0.02, 0, y, n + 0.525, MID);
    k.mirror((k, s) => { k.box(0.17, 0.09, 0.06, 0.34 * s, 0.80 + H * 0.6, n + 0.40, INK, 0, 0.42 * s, -0.16 * s); g.box(0.13, 0.055, 0.03, 0.352 * s, 0.802 + H * 0.6, n + 0.428, 0xfff6d8, 0, 0.42 * s, -0.16 * s); });
    k.pipe([[-0.36, 0.46, n + 0.40], [-0.30, 0.50, n + 0.62], [0.30, 0.50, n + 0.62], [0.36, 0.46, n + 0.40]], 0.032, INK).pipe([[-0.24, 0.50, n + 0.62], [-0.20, 0.80, n + 0.60], [0.20, 0.80, n + 0.60], [0.24, 0.50, n + 0.62]], 0.026, INK);
    // mudguards hug each wheel
    k.mirror((k, s) => { k.arch(n, R, R + 0.09, 0.30, 2.62, 0.47 * s, 0.96 * s, P); k.arch(n, R, R + 0.075, 0.26, 2.66, 0.92 * s, 0.985 * s, DARK, 0.05); k.arch(S.zr, R, R + 0.09, 0.55, 2.88, 0.47 * s, 0.96 * s, P); k.arch(S.zr, R, R + 0.075, 0.50, 2.92, 0.92 * s, 0.985 * s, DARK, 0.05); });
    // dash and steering post
    k.box(1.18, 0.20, 0.16, 0, 1.03, zF + 0.02, DARK).box(1.10, 0.05, 0.22, 0, 1.145, zF + 0.02, INK).box(0.26, 0.12, 0.03, -0.02, 1.05, zF - 0.07, MID); g.box(0.18, 0.07, 0.012, -0.02, 1.055, zF - 0.092, 0x9fe3f2);
    k.tube([SX, 1.00, zF], [SX, 1.18, S.zd + 0.50], 0.026, MID); k.box(0.10, 0.02, 0.13, SX - 0.10, 0.56, S.zd + 0.80, INK, -0.7).box(0.10, 0.02, 0.13, SX + 0.10, 0.56, S.zd + 0.80, INK, -0.7);
    // seats
    const trim = id === 'sport' ? P : S.deep; for (const x of [SX, -SX]) seat(k, x, S.zd, trim); if (two) for (const x of [SX, -SX]) seat(k, x, S.zd - 0.98, trim);
    // cage and roof
    const zt = S.zd + 0.34, zb = S.roofBack, y = 2.02, xt = 0.54;
    k.mirror((k, s) => { k.pipe([[0.63 * s, 1.06, zF + 0.05], [xt * s, y, zt], [xt * s, y, zb], [0.62 * s, 1.02, zb - 0.06], [0.62 * s, 0.48, zb]], 0.034, INK); k.pipe([[xt * s, y - 0.02, zb], [0.50 * s, 1.10, S.zr - 0.14]], 0.030, INK); if (two) k.pipe([[xt * s, y, S.zd - 0.42], [0.64 * s, 1.02, S.zd - 0.40], [0.64 * s, 0.48, S.zd - 0.40]], 0.030, INK); });
    k.tube([-xt, y, zt], [xt, y, zt], 0.032, INK).tube([-xt, y, zb], [xt, y, zb], 0.032, INK).tube([-0.60, 1.50, zb - 0.02], [0.60, 1.50, zb - 0.02], 0.026, INK);
    k.loft([[zt + 0.10, 0.50, y + 0.02, 0.54, y + 0.035, 0.44, y + 0.06], [zt - 0.10, 0.56, y + 0.03, 0.60, y + 0.05, 0.50, y + 0.09], [zb + 0.06, 0.56, y + 0.03, 0.60, y + 0.05, 0.50, y + 0.09], [zb - 0.06, 0.52, y + 0.02, 0.55, y + 0.035, 0.46, y + 0.06]], P);
    k.box(0.62, 0.07, 0.06, 0, y + 0.02, zt + 0.15, INK); for (let i = -2; i <= 2; i++) g.box(0.09, 0.042, 0.02, i * 0.115, y + 0.02, zt + 0.186, 0xfff6d8);
    // back end
    if (!two) {
      k.mirror((k, s) => { k.slab([[zB - 0.02, 0.52], [zB - 0.02, 1.02], [zB - 0.30, 1.12], [S.zr - 0.20, 1.06], [S.zr - 0.46, 0.98], [S.zr - 0.42, 0.86], [S.zr + 0.30, 0.86], [zB - 0.20, 0.60]], 0.56 * s, 0.70 * s, P, 0.05); k.slab([[zB - 0.10, 0.94], [zB - 0.30, 1.04], [S.zr - 0.16, 0.99], [S.zr + 0.18, 0.93]], 0.69 * s, 0.712 * s, S.accent, 0.012); });
      k.box(1.10, 0.06, 0.86, 0, 0.88, S.zr - 0.02, DARK).box(1.10, 0.20, 0.05, 0, 0.94, S.zr - 0.44, INK).box(0.70, 0.30, 0.30, 0, 0.66, S.zr - 0.10, MID).tube([0.18, 0.66, S.zr - 0.20], [0.18, 0.66, S.zr - 0.56], 0.055, STEEL, 9).tube([-0.18, 0.66, S.zr - 0.20], [-0.18, 0.66, S.zr - 0.56], 0.055, STEEL, 9);
      k.box(0.52, 0.24, 0.34, -0.22, 1.03, S.zr + 0.04, 0xf0b429).box(0.54, 0.05, 0.36, -0.22, 1.17, S.zr + 0.04, INK).box(0.16, 0.05, 0.05, -0.22, 1.22, S.zr + 0.04, STEEL).box(0.20, 0.32, 0.28, 0.34, 1.07, S.zr + 0.04, 0xc42a1c).box(0.06, 0.05, 0.12, 0.34, 1.255, S.zr + 0.04, INK);
      k.mirror((k, s) => g.box(0.16, 0.06, 0.03, 0.46 * s, 0.965, S.zr - 0.475, 0xe0301e));
    } else {
      const b0 = zb - 0.12, b1 = S.zr - 0.62, m = (b0 + b1) / 2, L = b0 - b1; k.box(1.32, 0.07, L, 0, 0.90, m, DARK); k.mirror((k, s) => { k.box(0.06, 0.32, L, 0.66 * s, 1.06, m, P).box(0.08, 0.04, L + 0.02, 0.66 * s, 1.235, m, INK).box(0.02, 0.07, L * 0.9, 0.695 * s, 1.07, m, S.accent); k.box(0.10, 0.46, 0.05, 0.62 * s, 0.72, zb + 0.02, DARK); g.box(0.09, 0.13, 0.03, 0.60 * s, 1.05, b1 - 0.035, 0xe0301e); });
      k.box(1.32, 0.32, 0.06, 0, 1.06, b0, P).box(1.32, 0.32, 0.06, 0, 1.06, b1, P).box(1.36, 0.04, 0.08, 0, 1.235, b1, INK).box(0.26, 0.05, 0.03, 0, 1.12, b1 - 0.04, INK);
      k.box(0.52, 0.26, 0.36, -0.30, 1.06, m + 0.14, 0xb47b47).box(0.56, 0.05, 0.40, -0.30, 1.21, m + 0.14, 0x784822).box(0.20, 0.34, 0.28, 0.42, 1.10, m + 0.20, 0xc42a1c).box(0.20, 0.34, 0.28, 0.18, 1.10, m + 0.20, 0x3f6f9e).geo(new THREE.TorusGeometry(0.15, 0.04, 6, 14), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0.30, 0.98, m - 0.30), 0xf08a24);
      k.mirror((k, s) => { const t = S.zd - 0.42; k.slab([[t - 0.02, 0.50], [t - 0.02, 1.04], [zb + 0.02, 1.04], [zb + 0.02, 0.66], [zb + 0.16, 0.50]], 0.655 * s, 0.70 * s, P, 0.04); k.slab([[t - 0.08, 0.80], [t - 0.08, 0.87], [zb + 0.08, 0.87], [zb + 0.08, 0.80]], 0.688 * s, 0.71 * s, S.accent); k.slab([[t - 0.10, 0.58], [t - 0.10, 0.72], [zb + 0.10, 0.72], [zb + 0.18, 0.58]], 0.70 * s, 0.716 * s, DARK); });
    }
    // the driver's side door is its own part, the far one is fixed
    return { body: k.bake(), lamps: g.bake() };
  }
  const CACHE = {};
  C.buildUtv = function (id, flagHex) {
    const S = SPEC[id]; let c = CACHE[id]; if (!c) { c = CACHE[id] = shell(S, id); c.wheel = wheel(S); c.hand = wheelHand(S); c.doorL = doorShape(S, S.door[0], S.door[1], 1); c.doorR = doorShape(S, S.door[0], S.door[1], -1); }
    const root = new THREE.Group(); root.name = 'hh_utv_' + id; root.add(part(c.body), part(c.lamps, true));
    const right = part(c.doorR); right.position.z = S.door[0]; root.add(right);
    const door = new THREE.Group(); door.position.set(0.70, 0, S.door[0]); const leaf = part(c.doorL); leaf.position.x = -0.70; door.add(leaf); root.add(door);
    const wheels = [], steer = []; for (const z of [S.zf, S.zr]) for (const s of [1, -1]) { const w = new THREE.Group(); w.rotation.order = 'YXZ'; w.position.set(S.tx * s, S.R, z); w.add(part(c.wheel)); root.add(w); wheels.push(w); if (z > 0) steer.push(w); }
    const post = new THREE.Group(); post.position.set(SX, 1.19, S.zd + 0.47); post.rotation.x = 0.55; const hand = part(c.hand); post.add(hand); root.add(post);
    const f = new Kit(); f.tube([-0.5, 1.0, S.zr - 0.38], [-0.5, 2.55, S.zr - 0.50], 0.012, STEEL, 5); const fc = lin(flagHex), a = [-0.5, 2.54, S.zr - 0.50], b = [-0.5, 2.32, S.zr - 0.48], d = [-0.5, 2.42, S.zr - 0.86]; f.tri(a, b, d, fc); f.tri(a.map((q, i) => q + (i ? 0 : 0.012)), d, b.map((q, i) => q + (i ? 0 : 0.012)), fc); const flag = part(f.bake()); flag.castShadow = false; root.add(flag);
    return { id, S, root, wheels, steer, door, post, hand, turn: 0, roof: 2.13 };
  };

  // ------------------------------------------------------------ riding: 0 = standing by the door, 1 = sat down, belt on, door shut
  const M4 = new THREE.Matrix4(), qY = new THREE.Quaternion(), UP = V(0, 1, 0);
  C.standSpot = (u) => V(1.42, 0, u.S.zd - 0.22);
  C.ride = function (utvGroup, u, worker, t, turn, groundY) {
    const rig = worker.rig, S = u.S, k = ss(0.20, 0.80, t); u.turn += (turn - u.turn) * 0.18;
    u.door.rotation.y = -1.15 * ss(0, 0.22, t) * (1 - ss(0.78, 1, t)); u.hand.rotation.z = -u.turn * 2.2; for (const w of u.steer) w.rotation.y = u.turn * 0.55;
    if (!rig || !rig.isSkinned) return;
    const h = C.limber(rig), hipY = HIP - h.hip, a = C.standSpot(u); utvGroup.updateMatrixWorld(true);
    const o = worker.root, g0 = groundY; const p = V(mix(a.x, SX, k), 0, mix(a.z, S.zd, k)).applyMatrix4(utvGroup.matrixWorld), seatW = V(SX, hipY, S.zd).applyMatrix4(utvGroup.matrixWorld);
    p.y = mix(g0, seatW.y, k) + 0.10 * Math.sin(Math.PI * k); o.position.copy(p); worker.position.copy(p);
    qY.setFromAxisAngle(UP, mix(-1.35, 0, ss(0.15, 0.85, k))); const e = new THREE.Euler().setFromQuaternion(utvGroup.quaternion, 'YXZ'); o.quaternion.setFromEuler(new THREE.Euler(e.x * k, e.y, e.z * k, 'YXZ')).multiply(qY);
    C.pose(utvGroup, u, worker, k, g0);
  };
  C.pose = function (G, u, worker, k, groundY) {
    const rig = worker.rig; C.release(rig); const h = C.hold(rig), B = h.B, S = u.S; if (k <= 0.001) return; const W = (x, y, z) => V(x, y, z).applyMatrix4(G.matrixWorld);
    const dir = (x, y, z) => V(x, y, z).transformDirection(G.matrixWorld), across = V(1, 0, 0).transformDirection(worker.root.matrixWorld);
    C.bend(B.Abdomen, across, 0.55 * Math.sin(Math.PI * k) - 0.10 * k);
    const foot = (s, lead) => { const q = clamp(k * 1.7 - lead * 0.7, 0, 1), up = Math.sin(Math.PI * q), st = W(s > 0 ? 1.46 : 1.30, 0, S.zd - 0.22 + (s > 0 ? 0.08 : -0.08)); st.y = groundY + h.ank; const to = W(SX + 0.11 * s, 0.60, S.zd + 0.74); const t = st.lerp(to, ss(0, 1, q)); t.y += up * (s > 0 ? 0.47 : 0.40); if (s > 0) t.addScaledVector(dir(0, 0, 1), -0.16 * up); return t; };
    const lw = ss(0, 0.12, k); C.reach(B.UpperLegR, B.LowerLegR, B.FootR, foot(-1, 0), dir(-0.25, 0.8, 0.6), lw); C.reach(B.UpperLegL, B.LowerLegL, B.FootL, foot(1, 1), dir(0.25, 0.8, 0.6), lw);
    const rim = (ang) => u.post.localToWorld(V(Math.cos(ang) * 0.165, Math.sin(ang) * 0.165, -0.02)), roll = -u.turn * 2.2; u.post.updateMatrixWorld(true);
    const grab = W(0.60, 1.46, S.door[0] - 0.02), kl = ss(0.55, 0.9, k); // left hand helps itself in on the cage, then takes the wheel
    C.reach(B.UpperArmR, B.LowerArmR, B.HandR, rim(Math.PI * 0.90 + roll), dir(-0.6, -0.8, -0.1), ss(0.35, 0.8, k)); C.reach(B.UpperArmL, B.LowerArmL, B.HandL, grab.lerp(rim(Math.PI * 0.10 + roll), kl), dir(0.6, -0.8, -0.1), ss(0.08, 0.4, k));
    C.fist(h, 'R', ss(0.5, 0.8, k)); C.fist(h, 'L', ss(0.2, 0.5, k));
  };

  // ------------------------------------------------------------ fuel tech
  // Measured from each model. port: the filler on the left side, from the helicopter's own centre. w: half width at ground crew height,
  // skids and side pods included. body and tail: where that width starts and stops, front to back.
  C.PORTS = { // more: other parts that stick out low enough to walk into, as [half width, from, to]
    r22: { port: [0.36, 0.10, -0.45], w: 0.98, body: [-0.7, 1.7], tail: [0.30, -5.0] },
    bluejay: { port: [0.83, 0.56, -0.40], w: 1.17, body: [-0.8, 2.2], tail: [0.35, -7.0] },
    spark: { port: [0.46, -0.36, -0.45], w: 0.85, body: [-1.6, 1.6], tail: [0.2, -1.6], lean: 0.45, gap: 0.56 },
    service1a: { port: [0.64, 0.10, -0.60], w: 1.22, body: [-1.5, 2.2], tail: [0.4, -6.0] },
    md500: { port: [0.74, 0.02, -0.80], w: 1.00, body: [-1.7, 2.9], tail: [0.5, -6.2], more: [[1.22, -4.2, -3.6]] },
    littlebird: { port: [0.80, 0.00, -1.00], w: 1.21, body: [-1.7, 3.2], tail: [0.5, -6.4], more: [[1.47, -5.2, -4.2]] },
    panther: { port: [0.51, 0.02, -0.80], w: 1.04, body: [-1.2, 2.7], tail: [0.4, -6.2], more: [[1.05, -5.3, -4.7]] },
    gull: { port: [0.86, 0.06, -1.50], w: 1.36, body: [-2.2, 3.8], tail: [0.7, -4.0] },
    uh60: { port: [1.24, 0.02, -1.00], w: 1.65, body: [-2.4, 4.8], tail: [0.8, -8.0], more: [[1.50, -6.8, -6.2]] },
    phoenix: { port: [0.72, 0.06, -1.00], w: 1.10, body: [-1.8, 2.9], tail: [0.5, -7.0] },
    albatross: { port: [0.83, -0.02, -1.25], w: 1.08, body: [-2.4, 3.3], tail: [0.66, -7.5], more: [[1.60, -6.3, -5.2]] },
    paladin: { port: [0.86, 0.00, -2.60], w: 2.00, body: [-0.9, 4.4], tail: [0.95, -7.5], more: [[1.56, -2.05, -0.9]] }
  };
  const cross = (ax, az, bx, bz, w, z0, z1) => { // does a walk from a to b cut through this box?
    let t0 = 0, t1 = 1; for (const [p, d, lo, hi] of [[ax, bx - ax, -w, w], [az, bz - az, z0, z1]]) { if (Math.abs(d) < 1e-6) { if (p <= lo || p >= hi) return false; continue; } let a = (lo - p) / d, b = (hi - p) / d; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); } return t1 - t0 > 1e-4;
  };
  // next place to walk to so nobody strolls through the buggy
  C.around = function (u, pos, yaw, x, z, tx, tz) {
    const c = Math.cos(yaw), s = Math.sin(yaw), into = (x, z) => { const dx = x - pos.x, dz = z - pos.z; return [dx * c - dz * s, dx * s + dz * c]; }, z0 = u.S.zr - 0.75, z1 = u.S.zf + 0.75, W = 1.12, hit = (a, b) => cross(a[0], a[1], b[0], b[1], W, z0, z1);
    const a = into(x, z), b = into(tx, tz); if (!hit(a, b)) return [tx, tz]; let best = null; const N = [[W + 0.2, z1 + 0.2], [-W - 0.2, z1 + 0.2], [W + 0.2, z0 - 0.2], [-W - 0.2, z0 - 0.2]], D = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
    for (const n of N) { if (hit(a, n) || D(a, n) < 0.05) continue; let rest = hit(n, b) ? 1e9 : D(n, b); if (rest > 1e8) for (const m of N) if (m !== n && !hit(n, m) && !hit(m, b)) rest = Math.min(rest, D(n, m) + D(m, b)); const cost = D(a, n) + rest; if (!best || cost < best[0]) best = [cost, n]; }
    if (!best || best[0] > 1e8) return [tx, tz]; const n = best[1]; return [pos.x + n[0] * c + n[1] * s, pos.z - n[0] * s + n[1] * c];
  };
  /* Everything here is in the truck's own frame. Returns where to stand, which way to face, the filler and the way round the helicopter. */
  C.planFuel = function (model, heli, quat, from, deck) {
    const D = C.PORTS[model] || C.PORTS.r22, f = V(0, 0, 1).applyQuaternion(quat), yaw = Math.atan2(f.x, f.z), c = Math.cos(yaw), s = Math.sin(yaw);
    const out = (x, z) => [heli.x + x * c + z * s, heli.z - x * s + z * c], into = (x, z) => { const dx = x - heli.x, dz = z - heli.z; return [dx * c - dz * s, dx * s + dz * c]; }, on = (p) => p[0] >= -deck.x - 0.02 && p[0] <= deck.x + 0.02 && p[1] >= deck.z0 - 0.02 && p[1] <= deck.z1 + 0.02;
    const pad = 0.36, more = D.more || [], boxes = [[D.w + 0.30, D.body[0] - 0.30, D.body[1] + 0.30], [D.tail[0] + 0.30, D.tail[1] - 0.3, D.body[0]]].concat(more.map((m) => [m[0] + 0.30, m[1] - 0.30, m[2] + 0.30])), clear = (a, b, first) => !boxes.some((q) => !(first && Math.abs(a[0]) < q[0] && a[1] > q[1] && a[1] < q[2]) && cross(a[0], a[1], b[0], b[1], q[0], q[1], q[2]));
    const A = into(from.x, from.z); let best = null;
    for (const sd of [1, -1]) {
      const wide = D.port[2] > D.body[0] - 0.1 && D.port[2] < D.body[1] ? D.w : D.tail[0], gap = D.gap ? D.port[0] + D.gap : Math.max(D.port[0] + 0.70, Math.min(wide + 0.26, D.port[0] + 0.82)), goal = [sd * gap, D.port[2] + 0.17 * sd]; // his right shoulder lines up with the filler
      const near = [sd * Math.max(gap, wide + 0.32), goal[1]], N = [A, near]; for (const x of [-1, 1]) { N.push([x * (D.w + pad), D.body[1] + pad], [x * (D.w + pad), D.body[0] - pad], [x * (D.tail[0] + pad), D.body[0] - pad], [x * (D.tail[0] + pad), D.tail[1] - pad], [x * 0.01, D.body[1] + pad]); for (const m of more) N.push([x * (m[0] + pad), m[1] - pad], [x * (m[0] + pad), m[2] + pad]); }
      const ok = N.map((n, i) => i < 1 || on(out(n[0], n[1]))), dist = N.map(() => 1e9), prev = N.map(() => -1), done = N.map(() => false); dist[0] = 0;
      for (;;) { let i = -1; for (let j = 0; j < N.length; j++) if (!done[j] && dist[j] < 1e9 && (i < 0 || dist[j] < dist[i])) i = j; if (i < 0 || i === 1) break; done[i] = true; for (let j = 1; j < N.length; j++) if (!done[j] && ok[j] && clear(N[i], N[j], i === 0)) { const d = dist[i] + Math.hypot(N[i][0] - N[j][0], N[i][1] - N[j][1]); if (d < dist[j]) { dist[j] = d; prev[j] = i; } } }
      const sg = out(goal[0], goal[1]), cost = (dist[1] < 1e9 ? dist[1] : 60 + Math.hypot(A[0] - near[0], A[1] - near[1])) + (on(sg) ? 0 : 25);
      if (!best || cost < best.cost) { const way = []; if (dist[1] < 1e9) for (let j = 1; j > 0; j = prev[j]) way.unshift(out(N[j][0], N[j][1])); way.push(sg); best = { cost, way, side: sd, gapx: (gap - D.port[0] - 0.70) * 1.6, stand: V(clamp(sg[0], -deck.x, deck.x), from.y, clamp(sg[1], deck.z0, deck.z1)), blocked: dist[1] >= 1e9 }; }
    }
    const P = V(D.port[0] * best.side, D.port[1], D.port[2]).applyQuaternion(quat).add(heli), n = V(best.side, 0, 0).applyQuaternion(quat).setY(0).normalize();
    return { port: P, normal: n, stand: best.stand, yaw: Math.atan2(-n.x, -n.z), way: best.way.map((w) => V(clamp(w[0], -deck.x, deck.x), from.y, clamp(w[1], deck.z0, deck.z1))), side: best.side, blocked: best.blocked, lean: D.lean || Math.max(0, best.gapx) };
  };
  C.buildNozzle = function () { // points along +z, the hand goes round the grip at the origin
    const k = new Kit(); k.box(0.045, 0.13, 0.055, 0, -0.01, 0, INK, 0.25); k.tube([0, 0.075, -0.09], [0, 0.075, 0.12], 0.036, STEEL, 10).tube([0, 0.075, 0.11], [0, 0.068, 0.17], 0.028, 0xc42a1c, 10).tube([0, 0.068, 0.16], [0, 0.045, 0.36], 0.017, 0xd5dbe1, 8).tube([0, 0.075, -0.08], [0, 0.055, -0.17], 0.030, INK, 8);
    k.pipe([[0, 0.05, 0.08], [0, -0.06, 0.085], [0, -0.085, 0.02]], 0.010, 0xc42a1c); const g = new THREE.Group(); g.add(part(k.bake())); return g;
  };
  C.buildSaw = function () { // bar points along +z; right hand on the back handle, left hand on the hoop
    const k = new Kit(), O = 0xf0661c; k.loft([[0.17, 0.05, -0.07, 0.062, 0, 0.045, 0.055], [-0.12, 0.055, -0.075, 0.07, 0, 0.05, 0.065]], O); k.box(0.10, 0.06, 0.14, 0, 0.07, -0.03, DARK).box(0.03, 0.10, 0.12, -0.07, -0.01, 0.02, MID);
    k.pipe([[0, 0.03, -0.11], [0, 0.05, -0.26], [0, -0.05, -0.27], [0, -0.06, -0.12]], 0.016, INK).pipe([[0.075, -0.04, 0.10], [0.085, 0.12, 0.09], [-0.07, 0.13, 0.09], [-0.08, 0.0, 0.10]], 0.014, INK).box(0.17, 0.08, 0.015, 0, 0.13, 0.155, INK, -0.35);
    k.slab([[0.15, -0.045], [0.15, 0.03], [0.58, 0.022], [0.62, -0.008], [0.58, -0.038]], -0.074, -0.064, 0xd5dbe1); k.slab([[0.16, 0.03], [0.16, 0.042], [0.585, 0.034], [0.635, -0.008], [0.585, -0.050], [0.16, -0.057], [0.16, -0.045], [0.58, -0.038], [0.62, -0.008], [0.58, 0.022]], -0.078, -0.060, INK);
    const g = new THREE.Group(); g.add(part(k.bake())); return g;
  };
  C.holdSaw = function (worker, saw, cutting, time) { // saw sits in the worker's own space, both hands go to it
    const rig = worker.rig; if (!rig || !rig.isSkinned) return; saw._k = (saw._k || 0) + ((cutting ? 1 : 0) - (saw._k || 0)) * 0.14; const k = saw._k, j = cutting ? Math.sin(time * 70) * 0.004 : 0;
    saw.position.set(mix(-0.10, -0.02, k) + j, mix(0.86, 0.80, k) + j, mix(0.34, 0.46, k)); saw.rotation.set(mix(0.55, 0.10, k), mix(0.35, 0.12, k), mix(0, -0.25, k));
    C.release(rig); const h = C.hold(rig), R = worker.root, dir = (x, y, z) => V(x, y, z).transformDirection(R.matrixWorld); C.bend(h.B.Abdomen, dir(1, 0, 0), 0.10 + 0.40 * k); saw.updateMatrixWorld(true);
    C.reach(h.B.UpperArmR, h.B.LowerArmR, h.B.HandR, saw.localToWorld(V(-0.01, 0.075, -0.30)), dir(-0.8, -0.5, -0.4), 1); C.reach(h.B.UpperArmL, h.B.LowerArmL, h.B.HandL, saw.localToWorld(V(0.03, 0.185, 0.07)), dir(0.8, -0.4, -0.1), 1); C.fist(h, 'R', 1); C.fist(h, 'L', 1);
  };
  C.TAIL = V(0, 0.055, -0.17); // where the hose joins
  C.gripArm = function (rig, w, wrist, pole, lean) { C.release(rig); const h = C.hold(rig); if (lean) C.bend(h.B.Abdomen, V(1, 0, 0).transformDirection(rig.root.matrixWorld), lean); C.reach(h.B.UpperArmR, h.B.LowerArmR, h.B.HandR, wrist, pole, w); C.fist(h, 'R', w); return h; };
})();
