/* Heli-Harvest look engine: cel-shaded trees, wind, grass colour and clouds.
 * Drawing only. It never moves a tree, a collider or the ground.
 * Turn it off with window.ENV = { hhLook: false } before world.js loads. */
(function () {
  const L = (window.HHLook = { on: !(window.ENV && window.ENV.hhLook === false) });
  const U = (L.U = { uT: { value: 0 }, uSnow: { value: 0 }, uNear: { value: 210 }, uGustDir: { value: new THREE.Vector2(0.86, 0.51) } });
  const rng = (s) => () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // ---------------------------------------------------------------- shared GLSL
  // One gust field drives grass, trees and the light bands on the ground, so the wind reads as one thing.
  L.GLSL_WIND = `
    uniform float uT; uniform vec2 uGustDir;
    float hhH(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
    float hhN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
      return mix(mix(hhH(i), hhH(i+vec2(1.,0.)), f.x), mix(hhH(i+vec2(0.,1.)), hhH(i+vec2(1.,1.)), f.x), f.y); }
    float hhGust(vec2 p){ vec2 q = p - uGustDir * uT * 9.0;
      vec2 r = vec2(dot(q, uGustDir), dot(q, vec2(-uGustDir.y, uGustDir.x)));
      return smoothstep(0.42, 0.78, hhN(vec2(r.x * 0.034, r.y * 0.012)) * 0.7 + hhN(r * 0.075) * 0.3); }`;
  // One grass colour, used by the ground AND the blades. That is what hides the edge of the blade area.
  L.GLSL_GRASS = `
    vec3 hhGrass(vec2 p, float forest, float summer){
      float a = hhN(p * 0.0062 + 3.1) * 0.65 + hhN(p * 0.021 - 7.7) * 0.35;
      float b = hhN(p * 0.0095 + 41.0) * 0.6 + hhN(p * 0.043 + 9.0) * 0.4;
      vec3 green = mix(vec3(0.150, 0.225, 0.040), vec3(0.082, 0.205, 0.036), summer);
      vec3 gold  = mix(vec3(0.330, 0.268, 0.052), vec3(0.158, 0.246, 0.042), summer);
      vec3 cool  = mix(vec3(0.088, 0.178, 0.046), vec3(0.046, 0.158, 0.044), summer);
      vec3 c = mix(green, gold, smoothstep(0.42, 0.72, a) * 0.72);
      c = mix(c, cool, smoothstep(0.52, 0.80, b) * 0.55);
      vec3 under = mix(vec3(0.092, 0.132, 0.036), vec3(0.052, 0.140, 0.034), summer);
      return mix(c, mix(under, c, 0.32), forest); }`;

  // Bare earth and gravel: flat tones with hand-cut edges, plus small stones that fade out with distance.
  L.GLSL_SOIL = `
    vec2 hhStone(vec2 p, float cell, float dens, float r0, float r1){
      vec2 q = p / cell, i = floor(q), f = fract(q);
      float h = hhH(i + 3.7), h2 = hhH(i * 1.37 + 91.1), h3 = hhH(i * 1.91 + 17.3);
      if (h > dens) return vec2(0.0);
      float r = mix(r0, r1, h2);
      vec2 d = f - (vec2(h2, h3) * (1.0 - 2.4 * r) + 1.2 * r);
      float a = h3 * 6.2831; d = vec2(cos(a) * d.x - sin(a) * d.y, sin(a) * d.x + cos(a) * d.y);
      float e = length(d * vec2(1.0, 1.0 + h2 * 0.7)) / r + (hhN(q * 9.0) - 0.5) * 0.25;
      float top = 1.0 - smoothstep(0.72, 0.84, length(d + r * vec2(0.10, 0.14)) / r);
      return vec2(1.0 - smoothstep(0.92, 1.04, e), top); }
    vec3 hhSoil(vec2 p, vec3 base, float near){
      float w = hhN(p * 0.9) * 0.16;
      float a = hhN(p * 0.115 + 7.3) * 0.66 + hhN(p * 0.33 - 4.1) * 0.24 + w * 0.6;
      float b = hhN(p * 0.085 - 21.0) * 0.62 + hhN(p * 0.41 + 2.0) * 0.26 + w * 0.6;
      vec3 c = base * mix(1.0, 0.84, smoothstep(0.535, 0.555, a));
      c = mix(c, base * vec3(1.17, 1.14, 1.08), smoothstep(0.60, 0.62, b));
      if (near > 0.02) {
        vec2 s = hhStone(p, 1.35, 0.42, 0.045, 0.105);
        vec2 t = hhStone(p + 31.0, 0.62, 0.38, 0.05, 0.10);
        c = mix(c, base * 0.52, max(s.x, t.x * 0.7) * near);
        c = mix(c, mix(base * 1.35, vec3(0.42, 0.40, 0.37), 0.55), max(s.x * s.y, t.x * t.y * 0.8) * near);
      }
      return c; }`;

  // ---------------------------------------------------------------- stones in and around water
  // Dark wet rock in flat facets with a thick ink line. The hull uses rounded normals, so the line wraps the stone without gaps.
  let stoneMat = null, stoneInk = null;
  L.stoneMat = function (grad) {
    if (stoneMat) return stoneMat;
    stoneMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: grad, flatShading: true });
    stoneMat.userData._sharedCelMat = true;
    stoneMat.customProgramCacheKey = () => 'hh-stone';
    stoneMat.onBeforeCompile = (sh) => {
      sh.uniforms.uT = U.uT; sh.uniforms.uGustDir = U.uGustDir; sh.uniforms.uSnow = U.uSnow;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSw; varying vec3 vSl;')
        .replace('#include <project_vertex>', `#include <project_vertex>
          vec4 sW = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            sW = instanceMatrix * sW;
          #endif
          vSw = (modelMatrix * sW).xyz; vSl = position;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSw; varying vec3 vSl; uniform float uSnow;\n${L.GLSL_WIND}`)
        .replace('#include <color_fragment>', `
          vec2 q = vSw.xz * 0.9 + vec2(vSw.y * 1.3, vSw.y * 0.7);
          float a = hhN(q * 1.1) * 0.65 + hhN(q * 3.1 + 9.0) * 0.35;
          float seam = abs(hhN(q * 1.7 + 31.0) - 0.5);
          vec3 c = mix(vec3(0.098, 0.102, 0.112), vec3(0.142, 0.143, 0.146), smoothstep(0.50, 0.53, a));
          c = mix(c, vec3(0.060, 0.064, 0.075), 1.0 - smoothstep(0.016, 0.026, seam));
          c = mix(c, vec3(0.200, 0.200, 0.192), smoothstep(0.71, 0.73, a) * 0.8);
          vec3 fN = normalize(cross(dFdx(vSw), dFdy(vSw)));
          c = mix(c, vec3(0.62, 0.70, 0.80), uSnow * smoothstep(0.55, 0.62, abs(fN.y) + (a - 0.5) * 0.4));
          diffuseColor.rgb = c;`);
    };
    return stoneMat;
  };
  L.stoneInk = function () {
    if (stoneInk) return stoneInk;
    stoneInk = new THREE.MeshBasicMaterial({ color: 0x06080d, side: THREE.BackSide });
    stoneInk.userData._sharedCelMat = true;
    stoneInk.customProgramCacheKey = () => 'hh-stone-ink';
    stoneInk.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `
        vec4 mvPosition = vec4(transformed, 1.0); vec3 oN = normalize(position);
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition; oN = mat3(instanceMatrix) * oN;
        #endif
        mvPosition = modelViewMatrix * mvPosition;
        float iD = max(1.0, -mvPosition.z);
        float iW = clamp(iD * 0.0062, 0.075, 0.42) * (1.0 - smoothstep(170.0, 380.0, iD));
        mvPosition.xyz += normalize(mat3(modelViewMatrix) * oN) * iW;
        gl_Position = projectionMatrix * mvPosition;`);
    };
    return stoneInk;
  };
  // Turn a loose rock into one of these. It stays where it is, the same size.
  L.asStone = function (mesh, grad) {
    if (mesh.userData._hhStone) return;
    for (const c of mesh.children.slice()) if (c.userData && c.userData._isCelOutline) mesh.remove(c);
    mesh.material = L.stoneMat(grad);
    mesh.userData._hhStone = mesh.userData._noCelOutline = mesh.userData._celOutlined = true;
    const ink = new THREE.Mesh(mesh.geometry, L.stoneInk());
    ink.userData._isCelOutline = true; mesh.add(ink);
  };

  // ---------------------------------------------------------------- leaf texture
  let leafTex = null;
  function getLeafTex() {
    if (leafTex) return leafTex;
    const S = 256, c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d'), R = rng(77);
    g.clearRect(0, 0, S, S);
    const leaf = (x, y, a, l, v) => {
      g.save(); g.translate(x, y); g.rotate(a);
      g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(-l * 0.1, -l * 0.72, l, 0); g.quadraticCurveTo(-l * 0.1, l * 0.72, -l, 0);
      g.fillStyle = `rgb(${v},${v},${v})`; g.fill(); g.restore();
    };
    for (let ring = 0; ring < 6; ring++) {
      const n = [44, 38, 30, 22, 14, 6][ring], rad = [100, 82, 64, 46, 28, 10][ring];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283 + R() * 0.5, r = rad * (0.80 + R() * 0.32);
        leaf(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r, a + (R() - 0.5) * 1.3, 13 + R() * 6, Math.round(172 + ring * 10 + R() * 30));
      }
    }
    leafTex = new THREE.CanvasTexture(c);
    leafTex.anisotropy = 4;
    leafTex.generateMipmaps = true;
    leafTex.minFilter = THREE.LinearMipmapLinearFilter;
    return leafTex;
  }

  // ---------------------------------------------------------------- geometry writer
  // aW = x: sway 0..1, y: flutter 0..1, z: takes the per-tree tint 0/1 | aC = offset from its card centre (used by the ink pass)
  function writer() {
    const p = [], n = [], u = [], c = [], w = [], k = [], ix = [];
    const W = {
      v(P, N, uv, col, wv, card) { p.push(P.x, P.y, P.z); n.push(N.x, N.y, N.z); u.push(uv[0], uv[1]); c.push(col, col, col); w.push(wv[0], wv[1], wv[2]); k.push(card.x, card.y, card.z); return p.length / 3 - 1; },
      vc(P, N, rgb, wv, card) { p.push(P.x, P.y, P.z); n.push(N.x, N.y, N.z); u.push(-9, -9); c.push(rgb[0], rgb[1], rgb[2]); w.push(wv[0], wv[1], wv[2]); k.push(card.x, card.y, card.z); return p.length / 3 - 1; },
      t(a, b, d) { ix.push(a, b, d); },
      // Fit to the collider: widest point = rad, top = 1. Near and far art get the same size, so the switch keeps its outline.
      done(rad) {
        const g = new THREE.BufferGeometry();
        let mr = 0, my = 0;
        for (let i = 0; i < p.length; i += 3) { mr = Math.max(mr, Math.hypot(p[i], p[i + 2])); my = Math.max(my, p[i + 1]); }
        const sx = rad / mr, sy = 1 / my;
        for (let i = 0; i < p.length; i += 3) { p[i] *= sx; p[i + 2] *= sx; p[i + 1] = p[i + 1] > 0 ? p[i + 1] * sy : p[i + 1]; k[i] *= sx; k[i + 2] *= sx; }
        g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
        g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
        g.setAttribute('aW', new THREE.Float32BufferAttribute(w, 3));
        g.setAttribute('aC', new THREE.Float32BufferAttribute(k, 3));
        g.setIndex(ix);
        g.computeBoundingBox(); g.computeBoundingSphere();
        g.userData = { _sharedForestGeo: true };
        return g;
      }
    };
    return W;
  }
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const sway = (y) => Math.max(0, y) * Math.max(0, y);

  function limb(W, a, b, r0, r1, sides, rgb) {
    const d = b.clone().sub(a).normalize();
    const s = Math.abs(d.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0);
    const e1 = s.cross(d).normalize(), e2 = d.clone().cross(e1);
    let base = -1;
    for (let j = 0; j < 2; j++) for (let i = 0; i < sides; i++) {
      const an = (i / sides) * 6.283, N = e1.clone().multiplyScalar(Math.cos(an)).addScaledVector(e2, Math.sin(an));
      const P = (j ? b : a).clone().addScaledVector(N, j ? r1 : r0);
      const id = W.vc(P, N, rgb, [sway(P.y), 0, 0], N.clone().multiplyScalar(0.05));
      if (base < 0) base = id;
    }
    for (let i = 0; i < sides; i++) { const m = (i + 1) % sides; W.t(base + i, base + m, base + sides + i); W.t(base + m, base + sides + m, base + sides + i); }
  }
  const BARK = [0.165, 0.098, 0.058], BIRCH = [0.62, 0.58, 0.50], PINEBARK = [0.20, 0.105, 0.058];

  function blob(W, C, r, col, squash, detail) {
    const g = new THREE.IcosahedronGeometry(1, detail), q = g.attributes.position;
    for (let i = 0; i < q.count; i += 3) {
      const id = [];
      for (let j = 0; j < 3; j++) {
        const N = V(q.getX(i + j), q.getY(i + j), q.getZ(i + j)).normalize();
        const P = V(C.x + N.x * r, C.y + N.y * r * squash, C.z + N.z * r);
        const N2 = N.clone().multiplyScalar(0.7).add(V(P.x, (P.y - 0.62) * 1.1, P.z).normalize().multiplyScalar(0.5)).normalize();
        const cc = col * (0.72 + 0.30 * (N.y * 0.5 + 0.5) + 0.12 * P.y);
        id.push(W.vc(P, N2, [cc, cc, cc], [sway(P.y), 0.25, 1], N.clone().multiplyScalar(r * 0.3)));
      }
      W.t(id[0], id[1], id[2]);
    }
  }

  // Leafy crown: soft lobes, each clothed in leaf cards whose normals belong to the lobe, so the cel bands stay round and clean.
  function broadleaf(seed, width, birch, far) {
    const R = rng(seed), W = writer(), lobes = [];
    const top = 0.99, base = birch ? 0.30 : 0.27, mid = (top + base) / 2, hh = (top - base) / 2;
    const n = birch ? 6 : 8;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), y = base + 0.13 + (top - base - 0.24) * t;
      const env = Math.sqrt(Math.max(0.08, 1 - Math.pow((y - mid) / (hh * 1.08), 2)));
      const a = i * 2.4 + R() * 0.7, r = (birch ? 0.15 : 0.175) * (0.86 + R() * 0.3) * (0.72 + env * 0.36);
      const off = Math.max(0, 0.5 * env - r * 0.86) * (i === n - 1 ? 0.12 : 1);
      lobes.push({ c: V(Math.cos(a) * off, y, Math.sin(a) * off), r, s: (birch ? 1.45 : 1.18) * width });
    }
    lobes.push({ c: V(0, mid - 0.02, 0), r: birch ? 0.20 : 0.255, s: 1.25 * width + 0.15 });
    const bark = birch ? BIRCH : BARK, sides = far ? 3 : 6, bx = 1 / Math.max(0.35, width);
    limb(W, V(0, -0.02, 0), V(0.012, 0.36, 0.008), (birch ? 0.017 : 0.030) * bx, (birch ? 0.012 : 0.020) * bx, sides, bark);
    if (!far) {
      limb(W, V(0.012, 0.34, 0.008), V(0, 0.74, 0), 0.020 * bx, 0.006 * bx, 5, bark);
      for (let i = 0; i < 4; i++) { const l = lobes[i]; limb(W, V(0.01, 0.27 + i * 0.05, 0), l.c.clone(), 0.012 * bx, 0.004 * bx, 4, bark); }
    }
    for (const l of lobes) blob(W, l.c, l.r * (far ? 1.10 : 0.86), far ? 0.93 : 0.60, l.s, 0);
    {
      for (const l of lobes) {
        const m = far ? 3 : 18;
        for (let i = 0; i < m; i++) {
          const y = far ? 0.25 : 1 - (i + 0.5) / m * 1.75, rr = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996 + R() * 0.6;
          const N = V(Math.cos(a) * rr, y, Math.sin(a) * rr);
          const C = V(l.c.x + N.x * l.r * 0.93, l.c.y + N.y * l.r * 0.93 * l.s, l.c.z + N.z * l.r * 0.93);
          const face = N.clone().add(V(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(0.9)).normalize();
          const e1 = V(0, 1, 0).cross(face); if (e1.lengthSq() < 1e-4) e1.set(1, 0, 0); e1.normalize();
          const e2 = face.clone().cross(e1), ro = R() * 6.283, sz = l.r * (far ? 1.25 : 0.74 + R() * 0.30);
          const ax = e1.clone().multiplyScalar(Math.cos(ro)).addScaledVector(e2, Math.sin(ro)), ay = face.clone().cross(ax);
          const shade = 0.78 + 0.26 * (N.y * 0.5 + 0.5) + 0.10 * C.y + (R() - 0.5) * 0.12, id = [];
          for (const q of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
            const o = ax.clone().multiplyScalar(q[0] * sz).addScaledVector(ay, q[1] * sz);
            o.y *= width * 1.1; // leaf clumps stay round once the crown is scaled to its width
            const P = C.clone().add(o);
            const NN = N.clone().multiplyScalar(0.62).add(V(P.x, (P.y - mid) * 1.1, P.z).normalize().multiplyScalar(0.55)).normalize();
            id.push(W.v(P, NN, [q[0] * 0.5 + 0.5, q[1] * 0.5 + 0.5], shade, [sway(C.y), 1, 1], o));
          }
          W.t(id[0], id[1], id[2]); W.t(id[0], id[2], id[3]);
        }
      }
    }
    return W.done(width / 2);
  }

  // Fir / spruce / pine: whorls of real drooping boughs, solid geometry so the edges stay crisp.
  function conifer(seed, width, kind, far) {
    const R = rng(seed), W = writer(), bx = 1 / Math.max(0.22, width);
    const base = kind === 'pine' ? 0.17 : 0.09, whorls = far ? 7 : kind === 'pine' ? 11 : 13;
    limb(W, V(0, -0.02, 0), V(0, 0.93, 0), 0.021 * bx, 0.003, far ? 3 : 6, PINEBARK);
    for (let i = 0; i < whorls; i++) {
      const t = i / (whorls - 1), y = base + (0.955 - base) * Math.pow(t, 0.92);
      const rad = 0.5 * Math.pow(1 - t, kind === 'pine' ? 0.62 : 0.84) * (kind === 'pine' && i < 2 ? 0.78 : 1) * (0.9 + R() * 0.2) + 0.022;
      const step = (0.97 - base) / whorls, drop = step * (far ? 0.62 : 0.85) + rad * 0.13, n = far ? 5 : Math.max(5, Math.round(11 - t * 5)), r0 = R() * 6.28;
      // dark inner skirt closes the gaps between boughs
      const top = W.vc(V(0, Math.min(0.985, y + step * 1.35), 0), V(0, 1, 0), [0.5, 0.5, 0.5], [sway(y), 0, 1], V(0, 0, 0));
      const ring = [];
      for (let j = 0; j < n * 2; j++) {
        const a = r0 + (j / (n * 2)) * 6.283, tip = j % 2 === 0, l = rad * (tip ? 1 : far ? 0.70 : 0.62) * (0.9 + R() * 0.2);
        const P = V(Math.cos(a) * l, y - (tip ? drop : drop * 0.32), Math.sin(a) * l), N = V(Math.cos(a), 0.62, Math.sin(a)).normalize();
        const cc = far ? (tip ? 1.02 : 0.74) : 0.52;
        ring.push(W.vc(P, N, [cc, cc, cc], [sway(y), tip ? 0.5 : 0.1, 1], V(Math.cos(a) * 0.03, 0, Math.sin(a) * 0.03)));
      }
      for (let j = 0; j < ring.length; j++) W.t(ring[(j + 1) % ring.length], ring[j], top);
      if (far) continue;
      for (let j = 0; j < n; j++) {
        const a = r0 + ((j + 0.5 * (i % 2)) / n) * 6.283 + (R() - 0.5) * 0.2, l = rad * (0.95 + R() * 0.24);
        const D = V(Math.cos(a), 0, Math.sin(a)), S = V(-D.z, 0, D.x), wd = l * 0.33 + 0.012;
        const pt = (f, s, dy) => D.clone().multiplyScalar(l * f).addScaledVector(S, s).add(V(0, y + dy, 0));
        const NU = D.clone().multiplyScalar(0.75).add(V(0, 0.78, 0)).normalize();
        const sh = 0.86 + 0.20 * t + (R() - 0.5) * 0.14;
        const add = (P, m, fl, off) => W.vc(P, NU.clone().addScaledVector(S, off * 6).normalize(), [m * sh, m * sh, m * sh], [sway(y), fl, 1], S.clone().multiplyScalar(off).addScaledVector(D, 0.012));
        const r = add(pt(0.05, 0, step * 0.55), 0.62, 0, 0), c1 = add(pt(0.52, 0, step * 0.10 - drop * 0.25), 1.0, 0.3, 0), tp = add(pt(1.05, 0, -drop * 1.02), 1.16, 0.9, 0);
        const l1 = add(pt(0.40, wd, -drop * 0.55), 0.84, 0.5, 0.03), r1 = add(pt(0.40, -wd, -drop * 0.55), 0.84, 0.5, -0.03);
        const l2 = add(pt(0.76, wd * 0.72, -drop * 0.95), 1.04, 0.7, 0.03), r2 = add(pt(0.76, -wd * 0.72, -drop * 0.95), 1.04, 0.7, -0.03);
        W.t(r, l1, c1); W.t(r, c1, r1); W.t(l1, l2, c1); W.t(c1, r2, r1); W.t(c1, l2, tp); W.t(c1, tp, r2);
      }
    }
    return W.done(width / 2);
  }

  // ---------------------------------------------------------------- materials
  const WIND_VERT = `
    #ifndef HH_DEPTH
    #ifdef USE_INSTANCING
    { vec4 hhC = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(0.0, 0.5, 0.0, 1.0); float hhE = length(instanceMatrix[1].xyz) * 1.9;
      if (hhC.w < -hhE || abs(hhC.x) > hhC.w + hhE * 1.8 || abs(hhC.y) > hhC.w + hhE * 1.8) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } }
    #endif
    #endif
    #ifdef USE_INSTANCING
      vec3 hhO = (modelMatrix * instanceMatrix * vec4(0.0,0.0,0.0,1.0)).xyz; float hhS = length(instanceMatrix[1].xyz);
    #else
      vec3 hhO = (modelMatrix * vec4(0.0,0.0,0.0,1.0)).xyz; float hhS = 1.0;
    #endif
    float hhG = hhGust(hhO.xz), hhP = hhH(hhO.xz) * 6.28;
    float hhB = (0.35 + 1.25 * hhG) * (0.6 + 0.4 * sin(uT * 1.15 + hhP)) + 0.28 * sin(uT * 2.3 + hhP * 1.7);
    vec3 hhD = vec3(uGustDir.x, 0.0, uGustDir.y) * hhB * aW.x * 0.052;
    hhD += vec3(sin(uT * 3.1 + position.x * 31.0 + hhP), 0.6 * sin(uT * 3.7 + position.z * 29.0), cos(uT * 2.8 + position.y * 27.0)) * aW.y * (0.0022 + 0.0042 * hhG);`;
  // The displacement is in world directions, so undo the instance rotation before adding it.
  const WIND_ADD = `
    #ifdef USE_INSTANCING
      mat3 hhM = mat3(instanceMatrix); vec3 hhW = hhD * hhS;
      transformed += vec3(dot(hhW, hhM[0]) / dot(hhM[0], hhM[0]), dot(hhW, hhM[1]) / dot(hhM[1], hhM[1]), dot(hhW, hhM[2]) / dot(hhM[2], hhM[2]));
    #else
      transformed += hhD;
    #endif`;
  const addWind = (sh, extra) => {
    sh.uniforms.uT = U.uT; sh.uniforms.uGustDir = U.uGustDir; sh.uniforms.uSnow = U.uSnow;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec3 aW; attribute vec3 aC; uniform float uSnow;\n${L.GLSL_WIND}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${WIND_VERT}\n${extra || ''}\n${WIND_ADD}`);
  };
  const FLAT_NORMAL = `vec3 normal = normalize( vNormal ); vec3 geometryNormal = normal;`;
  let shadowOnly = null;
  let treeMat = null, nearMat = null, farMat = null, inkMat = null, inkFull = null, depthMat = null;
  const SKIPMAP = `if (vUv.x > -1.0) { diffuseColor *= texture2D(map, vUv); }`;
  // lod: 0 = always drawn, 1 = near art, 2 = far art. Near and far swap through a dot dissolve, never a pop.
  // View-space distance: basic materials are not given cameraPosition.
  const lodVert = `
    #ifdef USE_INSTANCING
      float hhDist = length((modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz);
    #else
      float hhDist = length(modelViewMatrix[3].xyz);
    #endif
    vHF = smoothstep(uNear - 34.0, uNear - 14.0, hhDist);`;
  const lodFrag = (lod) => lod ? `
      { float hhB4 = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
        ${lod === 1 ? 'if (vHF > hhB4) discard;' : 'if (vHF <= hhB4) discard;'} }` : '';
  function mats(grad) {
    if (treeMat) return;
    const map = getLeafTex();
    const tree = (lod) => {
      const m = new THREE.MeshToonMaterial({ color: 0xffffff, map, alphaTest: 0.42, vertexColors: true, gradientMap: grad, side: THREE.DoubleSide });
      m.onBeforeCompile = (sh) => {
        addWind(sh, lod ? lodVert : '');
        sh.uniforms.uNear = U.uNear;
        // bark keeps its own colour, only leaves take the per-tree tint
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uNear; varying float vHF;').replace('#include <color_vertex>', `
          vColor = color;
          #ifdef USE_INSTANCING_COLOR
            vColor.xyz *= mix(vec3(1.0), instanceColor.xyz, aW.z);
          #endif
          // winter: snow sits on the outer boughs that face the sky
          vColor.xyz = mix(vColor.xyz, vec3(0.80, 0.87, 0.95) * mix(0.8, 1.0, color.x), uSnow * aW.z * smoothstep(0.94, 1.02, color.x + (normal.y - 0.7) * 0.25));`);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHF;')
          .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>${lodFrag(lod)}`)
          .replace('#include <map_fragment>', SKIPMAP).replace('#include <normal_fragment_begin>', FLAT_NORMAL);
      };
      m.customProgramCacheKey = () => 'hh_tree_v6_' + lod;
      m.userData = { _sharedCelMat: true };
      return m;
    };
    // Ink: the same tree, each part grown a little and pushed back along the view, so only its silhouette shows.
    const ink = (lod) => {
      const m = new THREE.MeshBasicMaterial({ color: 0x04060a, map, alphaTest: 0.42, side: THREE.DoubleSide });
      m.onBeforeCompile = (sh) => {
        // the line thins away before the switch, so far trees don't lose it all at once
        addWind(sh, (lod ? lodVert + ' float hhThin = 1.0 - smoothstep(uNear * 0.45, uNear * 0.82, hhDist);' : ' float hhThin = 1.0;') + ' transformed += aC * 0.058 * hhThin * ' + (lod ? 'mix(0.3, 1.0, smoothstep(8.0, 38.0, hhDist))' : '1.0') + ';');
        sh.uniforms.uNear = U.uNear;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uNear; varying float vHF;')
          .replace('#include <project_vertex>', `#include <project_vertex>
          { float hhL = length(mvPosition.xyz); mvPosition.xyz *= 1.0 + hhS * 0.055 / max(1.0, hhL); gl_Position = projectionMatrix * mvPosition; if (hhThin <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHF;')
          .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>${lodFrag(lod)}`)
          .replace('#include <map_fragment>', 'if (vUv.x > -1.0) { diffuseColor.a *= texture2D(map, vUv).a; }');
      };
      m.customProgramCacheKey = () => 'hh_ink_v6_' + lod;
      m.userData = { _sharedCelMat: true };
      return m;
    };
    treeMat = tree(0); nearMat = tree(1); farMat = tree(2); inkFull = ink(0); inkMat = ink(1);
    depthMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.42, side: THREE.DoubleSide });
    depthMat.onBeforeCompile = (sh) => { addWind(sh); sh.vertexShader = '#define HH_DEPTH\n' + sh.vertexShader; sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', SKIPMAP); };
    depthMat.customProgramCacheKey = () => 'hh_tree_depth_v3';
  }

  // Harvest trees keep their exact shape and size. Only the crown leans, and its ink outline leans with it.
  L.GLSL_ORCHARD = `
    #ifdef USE_INSTANCING
    { vec3 hhO = instanceMatrix[3].xyz; float hhP = hhH(hhO.xz) * 6.28, hhG = hhGust(hhO.xz);
      float hhB = (0.3 + 1.2 * hhG) * (0.6 + 0.4 * sin(uT * 1.6 + hhP)) + 0.25 * sin(uT * 2.9 + hhP * 1.7);
      vec3 hhD = vec3(uGustDir.x, 0.0, uGustDir.y) * hhB * pow(max(0.0, position.y) / 7.1, 2.0) * 0.30 * HH_ORCH;
      mat3 hhM = mat3(instanceMatrix); float hhS = length(hhM[1]); hhD *= hhS;
      transformed += vec3(dot(hhD, hhM[0]) / dot(hhM[0], hhM[0]), dot(hhD, hhM[1]) / dot(hhM[1], hhM[1]), dot(hhD, hhM[2]) / dot(hhM[2], hhM[2])); }
    #endif`;
  L.swayOrchard = function (mat) {
    if (!L.on) return mat;
    const prev = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh, r) => {
      if (prev) prev(sh, r);
      sh.uniforms.uT = U.uT; sh.uniforms.uGustDir = U.uGustDir;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n#define HH_ORCH 1.0\n${L.GLSL_WIND}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${L.GLSL_ORCHARD}`);
    };
    const key = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
    mat.customProgramCacheKey = () => key + '_hhsway1';
    return mat;
  };

  // ---------------------------------------------------------------- swap tree art, keep everything gameplay reads
  L.restyleTrees = function (trees, grad) {
    if (!L.on) return trees;
    mats(grad);
    trees.forEach((t, i) => {
      if (t._hh) return;
      if (t.isSnow) t.species = 'conifer';
      const seed = 900 + i * 131, con = t.species === 'conifer', rad = (t.colliderRadFactor || 0.26) * (con ? 1.10 : t.species === 'birch' ? 1.62 : 1.86), width = rad * 2;
      const kind = con ? (/tc_tree_01[78]/.test(t.name) ? 'pine' : 'fir') : t.species;
      const make = (far) => (con ? conifer(seed, width, kind, far) : broadleaf(seed, width, t.species === 'birch', far));
      t.geometry = make(false); t.farGeometry = make(true); t.material = treeMat;
      t.trunkGeo = t.canopyGeo = null; t.trunkMat = t.canopyMat = null; t.hasTex = true; t._hh = true;
    });
    return trees;
  };
  const C = (h) => new THREE.Color(h).convertSRGBToLinear();
  const TINT = {
    conifer: { autumn: [0x2f6b46, 0x3a7448, 0x2b5f4c, 0x467c46], summer: [0x2c6f42, 0x37803f, 0x276349, 0x468a42], winter: [0x2f5f50, 0x3a6a5a, 0x2a5450, 0x477868] },
    birch: { autumn: [0xf0b93a, 0xe8a42e, 0xf4c84e, 0xdcae3c], summer: [0x86b93f, 0x79ad3c, 0x93c14a, 0x6fa23c], winter: [0xb9cbd6, 0xc9d7de, 0xaabfcd, 0xd6e0e4] },
    broadleaf: { autumn: [0xe0862c, 0xc9582a, 0xe7a637, 0xb8482c, 0x9a9a3a, 0x6f8c3a], summer: [0x5f9c36, 0x4f8f38, 0x74a83c, 0x418241, 0x86b142, 0x57933a], winter: [0xaabccb, 0xbccad4, 0x98aebf, 0xc8d4da, 0xb0c0cc, 0xa2b6c4] }
  };
  for (const s in TINT) for (const k in TINT[s]) TINT[s][k] = TINT[s][k].map(C);
  const tmp = new THREE.Color();
  L.treeTint = function (p, proto, j, season) {
    if (!proto._hh) return null;
    const pal = (TINT[proto.species] || TINT.broadleaf)[season] || TINT.broadleaf.autumn;
    U.uSnow.value = season === 'winter' ? 1 : 0;
    const h = Math.abs(Math.sin(p.x * 12.9898 + p.z * 78.233) * 43758.5453) % 1;
    const k = (p.paletteIdx + (h > 0.72 ? 1 : 0)) % pal.length;
    return tmp.copy(pal[k]).multiplyScalar(0.88 + h * 0.24);
  };

  // ---------------------------------------------------------------- detail levels
  // The original InstancedMesh stays as the master list (the game still clears and restores it) but is not drawn.
  // Near trees get full art, ink and shadows. Far trees get a simple matching shape.
  let recs = [];
  L.addForest = function (group, inst, proto) {
    if (!proto._hh) return;
    inst.visible = false; inst.castShadow = false; inst.userData._noCelOutline = true;
    const mk = (geo, mat, shadow) => {
      const m = new THREE.InstancedMesh(geo, mat, inst.count);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(inst.count * 3), 3);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
      m.count = 0; m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = false;
      m.userData._noCelOutline = true; m.userData._celOutlined = true;
      group.add(m); return m;
    };
    const near = mk(proto.geometry, nearMat, false), far = mk(proto.farGeometry, farMat, false), ink = mk(proto.geometry, inkMat, false);
    // shadows come from the simple shape: same outline on the ground at a fraction of the cost
    if (!shadowOnly) shadowOnly = Object.assign(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false, map: getLeafTex(), alphaTest: 0.42 }), { userData: { _sharedCelMat: true } });
    const shade = mk(proto.farGeometry, shadowOnly, true);
    shade.customDepthMaterial = depthMat; shade.instanceMatrix = near.instanceMatrix; shade.instanceColor = null;
    ink.instanceMatrix = near.instanceMatrix; ink.instanceColor = null;
    recs.push({ inst, near, far, ink, shade, x: 1e9, z: 1e9, v: -1, r: 0 });
  };
  // Small fixed groves (Cow Darts): full art plus ink, no detail levels.
  L.inkFor = function (group, inst, proto) {
    if (!proto._hh) return;
    inst.userData._noCelOutline = true;
    const m = new THREE.InstancedMesh(proto.geometry, inkFull, inst.count);
    m.instanceMatrix = inst.instanceMatrix; m.frustumCulled = false;
    m.userData._noCelOutline = true; m.userData._celOutlined = true;
    group.add(m);
  };
  const NEAR = { high: 170, medium: 115, low: 65 };
  function sort(o, cx, cz, cy, R) {
    const A = o.inst.instanceMatrix.array, K = o.inst.instanceColor && o.inst.instanceColor.array, n = o.inst.count;
    const a = o.near.instanceMatrix.array, ak = o.near.instanceColor.array, b = o.far.instanceMatrix.array, bk = o.far.instanceColor.array;
    let i0 = 0, i1 = 0;
    for (let i = 0; i < n; i++) {
      const s = i * 16;
      if (A[s + 5] === 0 && A[s] === 0) continue; // cleared by a minigame
      const dx = A[s + 12] - cx, dz = A[s + 14] - cz, dy = A[s + 13] - cy;
      const d2 = dx * dx + dz * dz + dy * dy;
      // trees in the dissolve band (plus room for camera movement) sit in both lists
      for (let side = 0; side < 2; side++) {
        if (side === 0 ? d2 > (R + 4) * (R + 4) : d2 < (R - 54) * (R - 54)) continue;
        const D = side ? b : a, E = side ? bk : ak, q = side ? i1++ : i0++;
        for (let k = 0; k < 16; k++) D[q * 16 + k] = A[s + k];
        if (K) { E[q * 3] = K[i * 3]; E[q * 3 + 1] = K[i * 3 + 1]; E[q * 3 + 2] = K[i * 3 + 2]; } else E[q * 3] = E[q * 3 + 1] = E[q * 3 + 2] = 1;
      }
    }
    o.near.count = o.ink.count = o.shade.count = i0; o.far.count = i1;
    for (const m of [o.near, o.far]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
  }
  L.quality = () => (window.game && window.game.gfxQuality) || 'high';
  let tick = 0;
  // The helicopter's lamp needs a fresh shadow every frame only in the dark.
  L.shadowBudget = function (world, heli) {
    tick++;
    const s = heli && heli.searchLight && heli.searchLight.shadow;
    if (s) { s.autoUpdate = false; if (tick % ((world.lowLightFactor || 0) > 0.25 ? 2 : 12) === 0) s.needsUpdate = true; }
  };
  // Frame-rate governor: if the graphics card falls behind, trade a little sharpness for smoothness, and give it back later.
  const gov = { base: 0, k: 1, t: [], last: 0, before: 0, hold: 0, q: '' };
  L.gov = gov;
  L.govern = function (now, renderer, q, active) {
    const dt = now - gov.last; gov.last = now;
    if (gov.q !== q) { gov.q = q; gov.k = 1; gov.base = renderer.getPixelRatio(); gov.t.length = 0; gov.before = 0; gov.hold = now + 4000; return; }
    if (!active || dt <= 0 || dt > 200) { gov.t.length = 0; return; }
    gov.t.push(dt);
    if (gov.t.length < 90 || now < gov.hold) { if (gov.t.length > 90) gov.t.shift(); return; }
    const med = gov.t.slice().sort((a, b) => a - b)[45];
    gov.t.length = 0;
    let k = gov.k;
    if (gov.before && med > gov.before * 0.94 && med > 19.5) { k = Math.min(1, gov.k / 0.86); gov.before = 0; gov.hold = now + 180000; } // it did not help: undo and leave it
    else if (med > 19.5 && gov.k > 0.62) { gov.before = med; k = Math.max(0.6, gov.k * 0.86); gov.hold = now + 1500; }
    else { gov.before = 0; if (med < 17.4 && gov.k < 1) { k = Math.min(1, gov.k * 1.07); gov.hold = now + 15000; } }
    if (k !== gov.k) { gov.k = k; renderer.setPixelRatio(gov.base * k); }
  };
  L.frame = function (cam) {
    U.uT.value = (performance.now() / 1000) % 3600;
    const q = L.quality(), R = NEAR[q] || 210, p = cam.position, ink = q !== 'low';
    U.uNear.value = R;
    let budget = 5; // spread the work so a fast pass never hitches
    recs = recs.filter((o) => o.inst.parent);
    for (const o of recs) {
      o.ink.visible = ink;
      const v = o.inst.instanceMatrix.version, first = o.v < 0, dirty = v !== o.v || R !== o.r;
      const md = Math.abs(p.x - o.x) + Math.abs(p.z - o.z) + Math.abs(p.y - (o.y || 0));
      if (!dirty && !first && md < 60 && (md < 12 || budget-- <= 0)) continue;
      sort(o, p.x, p.z, p.y, R); o.x = p.x; o.y = p.y; o.z = p.z; o.v = v; o.r = R;
    }
  };

  // ---------------------------------------------------------------- painted cumulus
  // rgb = lobe normal + rim, a = coverage. The sky shader lights it from the real sun in two flat tones.
  let cloudTex = null;
  L.getCloudTex = function () {
    if (cloudTex) return cloudTex;
    const WW = 2048, HH = 512, D = new Uint8Array(WW * HH * 4), R = rng(4242);
    const puff = (cx, cy, r, floor, gx, gy) => {
      for (let y = Math.max(0, (cy - r) | 0); y <= Math.min(HH - 1, cy + r); y++) {
        if (y < floor) continue;
        for (let x = (cx - r) | 0; x <= cx + r; x++) {
          const dx = (x - cx) / r, dy = (y - cy) / r, d = dx * dx + dy * dy;
          if (d > 1) continue;
          const k = (y * WW + ((x % WW) + WW) % WW) * 4, a = Math.min(1, (1 - Math.sqrt(d)) * r * 0.7);
          if (a < 0.5 && D[k + 3] > 128) continue;
          D[k] = 127 + (dx * 0.36 + gx * 0.64) * 120; D[k + 1] = 127 + (dy * 0.34 + gy * 0.66) * 120; D[k + 2] = 255 * Math.min(1, (y - floor) / 46); D[k + 3] = Math.max(D[k + 3], a * 255);
        }
      }
    };
    const cloud = (x, floor, w, h) => {
      const n = Math.round(w / 9);
      for (let pass = 0; pass < 3; pass++) for (let i = 0; i < n; i++) {
        const t = (i + R()) / n * 2 - 1, env = Math.pow(1 - t * t, 0.75) * (0.62 + 0.38 * Math.sin(t * 5 + x));
        const y = floor + env * h * (0.95 - pass * 0.36) * (0.7 + R() * 0.4), r = (10 + env * h * 0.36) * (0.65 + R() * 0.5) * (1 - pass * 0.1);
        puff(x + t * w, y, Math.max(5, r), floor, t, Math.min(1, (y - floor) / h) * 1.3 - 0.45);
      }
    };
    for (let i = 0; i < 26; i++) cloud(R() * WW, 26 + R() * 26, 50 + R() * 90, 16 + R() * 26);          // far bank on the horizon
    for (let i = 0; i < 11; i++) cloud((i + R() * 0.6) * WW / 11, 110 + R() * 70, 80 + R() * 95, 46 + R() * 52); // big towers
    for (let i = 0; i < 9; i++) cloud(R() * WW, 270 + R() * 120, 60 + R() * 80, 18 + R() * 24);          // small high ones
    cloudTex = new THREE.DataTexture(D, WW, HH, THREE.RGBAFormat, THREE.UnsignedByteType);
    cloudTex.wrapS = THREE.RepeatWrapping; cloudTex.magFilter = THREE.LinearFilter; cloudTex.minFilter = THREE.LinearFilter;
    cloudTex.needsUpdate = true;
    return cloudTex;
  };
  // ---------------------------------------------------------------- scenery batching
  // Buildings are hundreds of tiny meshes that never move apart. Fuse them per anchor, paint and 160 m cell.
  // An anchor is the group itself or any part the game holds a reference to (windmills, doors, crew), so those still move and hide.
  const PLAIN = THREE.Material.prototype.onBeforeCompile;
  const bakedMats = new Map();
  function gatherRefs(roots) {
    const refs = new Set(), mats = new Set(), seen = new Set(), stack = roots.map((r) => [r, 0]);
    while (stack.length) {
      const [o, d] = stack.pop();
      if (!o || typeof o !== 'object' || seen.has(o)) continue;
      seen.add(o);
      if (o.isObject3D) { refs.add(o); if (d && o.userData) stack.push([o.userData, d + 1]); continue; }
      if (o.isMaterial) { mats.add(o); continue; }
      if (d > 7 || ArrayBuffer.isView(o) || o instanceof Node || o === window || o.isTexture || o.isBufferGeometry || o.isWebGLRenderer) continue;
      if (o instanceof Map) { if (o.size < 2000) for (const v of o.values()) stack.push([v, d + 1]); continue; }
      if (o instanceof Set) { for (const v of o) stack.push([v, d + 1]); continue; }
      if (Array.isArray(o)) { if (typeof o[0] !== 'number') for (const v of o) stack.push([v, d + 1]); continue; }
      for (const k in o) { if (/grid/i.test(k)) continue; const v = o[k]; if (v && typeof v === 'object') stack.push([v, d + 1]); }
    }
    return { refs, mats };
  }
  L.batchLog = null; // tests set this to [] to record every fused part
  const OKATTR = { position: 1, normal: 1, uv: 1, uv2: 1, color: 1, tangent: 1 };
  function bake(mat, held) {
    if (!mat.isMeshToonMaterial || held.has(mat) || mat.onBeforeCompile !== PLAIN || mat.map || mat.alphaMap || mat.normalMap || mat.bumpMap || mat.aoMap || mat.lightMap || mat.displacementMap || mat.emissiveMap ||
      mat.transparent || mat.alphaTest || mat.emissive.getHex() !== 0 || mat.polygonOffset || !mat.depthWrite || !mat.depthTest || mat.wireframe || !mat.visible || mat.clippingPlanes) return null;
    const key = `${mat.side}|${mat.flatShading}|${mat.gradientMap ? mat.gradientMap.uuid : ''}|${mat.fog}|${mat.toneMapped}|${mat.dithering}|${mat.shadowSide}`;
    let m = bakedMats.get(key);
    if (!m) {
      m = new THREE.MeshToonMaterial({ color: 0xffffff, vertexColors: true, gradientMap: mat.gradientMap, side: mat.side });
      m.flatShading = mat.flatShading; m.fog = mat.fog; m.toneMapped = mat.toneMapped; m.dithering = mat.dithering; m.shadowSide = mat.shadowSide;
      m.userData = { _sharedCelMat: true };
      bakedMats.set(key, m);
    }
    return m;
  }
  L.batchStatic = function (groups, roots, skip) {
    if (!L.on || (window.ENV && window.ENV.hhBatch === false)) return;
    const { refs, mats: held } = gatherRefs(roots), no = new Set(skip || []);
    const inv = new THREE.Matrix4(), M = new THREE.Matrix4(), NM = new THREE.Matrix3(), v = V(0, 0, 0), c = V(0, 0, 0);
    let parts = 0, made = 0;
    for (const g of groups) {
      if (!g || no.has(g)) continue;
      g.updateMatrixWorld(true);
      const anchors = new Map(), fused = [];
      let seq = 0;
      const walk = (o, anchor, chain) => {
        for (const ch of o.children.slice()) {
          if (no.has(ch) || ch.isSkinnedMesh || ch.isInstancedMesh || ch.isLight || ch.isSprite || ch.isBone) continue;
          const own = refs.has(ch);
          if (own && ch.isMesh) continue; // the game holds this very part: leave it alone, outline and all
          if (own || !ch.visible) { if (ch.visible || own) walk(ch, ch, []); continue; }
          const kids = chain.concat(ch);
          walk(ch, anchor, kids);
          if (!ch.isMesh && !ch.isLineSegments) continue;
          const geo = ch.geometry, mat = ch.material;
          if (!geo || Array.isArray(mat) || mat.isShaderMaterial || mat.transparent || geo.morphAttributes.position || ch.customDepthMaterial || ch.renderOrder > 1 ||
            ch.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender || geo.isInstancedBufferGeometry || Object.keys(geo.attributes).some((k) => !OKATTR[k]) ||
            !geo.attributes.position || geo.drawRange.start || geo.drawRange.count !== Infinity) continue;
          if (ch.isMesh && !geo.attributes.normal) continue;
          let a = anchors.get(anchor);
          if (!a) anchors.set(anchor, (a = new Map()));
          const baked = ch.isMesh ? bake(mat, held) : null;
          if (!geo.boundingSphere) geo.computeBoundingSphere();
          M.copy(inv.copy(anchor.matrixWorld).invert()).multiply(ch.matrixWorld);
          c.copy(geo.boundingSphere.center).applyMatrix4(M);
          const key = [(baked || mat).uuid, ch.castShadow ? 1 : 0, ch.receiveShadow ? 1 : 0, ch.renderOrder, ch.isMesh ? 1 : 0, ch.layers.mask, ch.userData._isCelOutline ? 1 : 0, Math.floor(c.x / 160), Math.floor(c.z / 160)].join('|');
          let k = a.get(key);
          if (!k) a.set(key, (k = { mat: baked || mat, baked: !!baked, items: [], tpl: ch }));
          k.items.push({ o: ch, m: M.clone(), chain: kids, i: seq++ });
        }
      };
      walk(g, g, []);
      for (const [anchor, buckets] of anchors) for (const b of buckets.values()) {
        if (b.items.length < 2) continue;
        let nv = 0, ni = 0;
        const col = b.baked || b.mat.vertexColors, uv = !b.baked && b.items.some((q) => q.o.geometry.attributes.uv), mesh = b.tpl.isMesh;
        for (const q of b.items) { const e = q.o.geometry; nv += e.attributes.position.count; ni += e.index ? e.index.count : e.attributes.position.count; }
        const P = new Float32Array(nv * 3), N = mesh ? new Float32Array(nv * 3) : null, C = col ? new Float32Array(nv * 3) : null, T = uv ? new Float32Array(nv * 2) : null, I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
        let vo = 0, io = 0;
        for (const q of b.items) {
          const e = q.o.geometry, p = e.attributes.position, n = e.attributes.normal, t = e.attributes.uv, k = e.attributes.color, mc = q.o.material.color, usesK = k && q.o.material.vertexColors;
          NM.getNormalMatrix(q.m);
          for (let i = 0; i < p.count; i++) {
            const w = vo + i;
            v.fromBufferAttribute(p, i).applyMatrix4(q.m); P[w * 3] = v.x; P[w * 3 + 1] = v.y; P[w * 3 + 2] = v.z;
            if (N) { v.fromBufferAttribute(n, i).applyMatrix3(NM).normalize(); N[w * 3] = v.x; N[w * 3 + 1] = v.y; N[w * 3 + 2] = v.z; }
            if (C) {
              const r = usesK ? k.getX(i) : 1, gg = usesK ? k.getY(i) : 1, bb = usesK ? k.getZ(i) : 1;
              C[w * 3] = b.baked ? r * mc.r : r; C[w * 3 + 1] = b.baked ? gg * mc.g : gg; C[w * 3 + 2] = b.baked ? bb * mc.b : bb;
            }
            if (T && t) { T[w * 2] = t.getX(i); T[w * 2 + 1] = t.getY(i); }
          }
          const cnt = e.index ? e.index.count : p.count, flip = mesh && q.m.determinant() < 0;
          for (let i = 0; i < cnt; i++) {
            const j = flip ? i - (i % 3) + (2 - (i % 3)) : i;
            I[io + i] = vo + (e.index ? e.index.getX(j) : j);
          }
          vo += p.count; io += cnt;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
        if (N) geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
        if (C) geo.setAttribute('color', new THREE.BufferAttribute(C, 3));
        if (T) geo.setAttribute('uv', new THREE.BufferAttribute(T, 2));
        geo.setIndex(new THREE.BufferAttribute(I, 1));
        geo.computeBoundingSphere();
        const out = mesh ? new THREE.Mesh(geo, b.mat) : new THREE.LineSegments(geo, b.mat);
        out.name = 'hhBatch'; out.castShadow = b.tpl.castShadow; out.receiveShadow = b.tpl.receiveShadow; out.renderOrder = b.tpl.renderOrder; out.layers.mask = b.tpl.layers.mask;
        Object.assign(out.userData, { _noCelOutline: true, _celOutlined: true, _hhBatch: true });
        if (b.tpl.userData._isCelOutline) { out.userData._isCelOutline = true; out.userData._isBgCelOutline = b.tpl.userData._isBgCelOutline; }
        out.matrixAutoUpdate = false;
        for (const q of b.items) {
          if (L.batchLog) { const nodes = q.chain.map((x) => (x.updateMatrix(), [x, x.matrix.elements.slice(), x.visible, x.material])); L.batchLog.push(nodes); }
          fused.push(q);
        }
        anchor.add(out); parts += b.items.length; made++;
      }
      // innermost first; a part that still carries something unfused becomes an empty holder for it
      fused.sort((x, y) => x.i - y.i);
      for (const { o } of fused) {
        const par = o.parent;
        if (o.children.length) {
          const h = new THREE.Group();
          h.position.copy(o.position); h.quaternion.copy(o.quaternion); h.scale.copy(o.scale);
          while (o.children.length) h.add(o.children[0]);
          par.add(h);
        }
        par.remove(o);
      }
      // drop empty shells left behind
      const prune = (o) => { for (const ch of o.children.slice()) { prune(ch); if (!ch.children.length && (ch.type === 'Group' || ch.type === 'Object3D') && !refs.has(ch)) o.remove(ch); } };
      prune(g);
    }
    L.lastBatch = { parts, made };
  };
})();
