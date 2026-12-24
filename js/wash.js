/* Heli-Harvest rotor wash: what the air under a helicopter picks up.
 * Dust on dirt, spray and rings on water, leaves and grass over fields, snow in winter. Drawing only.
 * Turn it off with window.ENV = { hhWash: false } before the scripts load (the old wash comes back). */
(function () {
  const W = (window.HHWash = { on: !(window.ENV && window.ENV.hhWash === false) });
  W.U = { uWash: { value: new THREE.Vector4(0, 0, 0, 5) } }; // x, z, strength over water, rotor radius
  const RAD = { r22: 3.8, bluejay: 5.6, service1a: 4.9, panther: 4.4, littlebird: 5.1, md500: 5.3, phoenix: 5.3, albatross: 6.0, gull: 6.6, uh60: 7.3, paladin: 8.2, spark: 1.9 };
  const lin = (h) => new THREE.Color(h).convertSRGBToLinear();
  const PAL = {
    dirt: [0xf3d9b0, 0xe8c797, 0xf8e4c4].map(lin), gravel: [0xf6f1e6, 0xe9e2d4, 0xfffaf0].map(lin), road: [0xd9d7d2, 0xc8c6c1].map(lin),
    snow: [0xe2efff, 0xd3e6fd, 0xeef6ff].map(lin), water: [0xe9f7f6, 0xcfecec, 0xffffff].map(lin), grass: [0xc9c98a, 0xb9c27c].map(lin),
    leafA: [0xe8a32c, 0xd9682a, 0xc7432a, 0xf0c545, 0x9c6b32].map(lin), leafS: [0x5f9a3a, 0x79ad46, 0x477f30].map(lin), blade: [0x8fae4a, 0xa9b858, 0x6f9440].map(lin), drop: [0xffffff, 0xd8f1f3].map(lin)
  };
  const pick = (a) => a[(Math.random() * a.length) | 0], rr = (a, b) => a + Math.random() * (b - a);
  const NP = 150, NB = 260;
  let puff = null, bits = null, light = null;
  const P = Array.from({ length: NP }, () => ({ on: false })), B = Array.from({ length: NB }, () => ({ on: false }));
  let pc = 0, bc = 0;
  const O = new THREE.Object3D(), C = new THREE.Color(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

  function build(scene) {
    light = { value: new THREE.Color(1, 1, 1) };
    // --- puffs: flat, two-tone, hand-cut shapes that tear apart instead of fading like smoke
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1.4, -1.4, 0, 1.4, -1.4, 0, 1.4, 1.4, 0, -1.4, 1.4, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    for (const [n, s] of [['iPos', 3], ['iA', 4], ['iCol', 3]]) { const a = new THREE.InstancedBufferAttribute(new Float32Array(NP * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); }
    const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false });
    m.customProgramCacheKey = () => 'hh-wash-puff';
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uLit = light;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 iPos; attribute vec4 iA; attribute vec3 iCol; varying vec2 vQ; varying vec4 vA; varying vec3 vC;')
        .replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix * vec4(iPos, 1.0); mvPosition.xy += position.xy * iA.x; gl_Position = projectionMatrix * mvPosition; vQ = position.xy; vA = iA; vC = iCol; vA.w *= smoothstep(2.5, 8.5, -mvPosition.z);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vQ; varying vec4 vA; varying vec3 vC; uniform vec3 uLit;
        float wh(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
        float wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(wh(i), wh(i+vec2(1.,0.)), f.x), mix(wh(i+vec2(0.,1.)), wh(i+vec2(1.,1.)), f.x), f.y); }`)
        .replace('#include <color_fragment>', `
          float sd = vA.z * 57.0, n = wn(vQ * 2.1 + sd), n2 = wn(vQ * 3.6 - sd * 1.7);
          float d = length(vQ) + (n - 0.5) * 0.62;
          float tear = n2 * 0.65 + n * 0.35 - (vA.y * 1.22 - 0.60);
          float a = (1.0 - smoothstep(0.70, 0.74, d)) * smoothstep(0.0, 0.05, tear);
          if (a < 0.02) discard;
          float lit = step(0.02, vQ.y * 0.75 - vQ.x * 0.35 + (n - 0.5) * 0.8);
          diffuseColor.rgb = vC * mix(vec3(0.66, 0.70, 0.80), vec3(1.0), lit) * mix(1.0, 0.74, smoothstep(0.60, 0.63, d)) * uLit * 1.42;
          diffuseColor.a = a * vA.w;`);
    };
    puff = new THREE.Mesh(g, m); puff.frustumCulled = false; puff.renderOrder = 6;
    // --- bits: leaves, blades, droplets
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 0.42, -0.1, 0.10, 0, 1, 0, -0.42, -0.1, 0.10], 3)); bg.setIndex([0, 1, 2, 0, 2, 3]);
    const bm = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    bits = new THREE.InstancedMesh(bg, bm, NB); bits.instanceMatrix.setUsage(THREE.DynamicDrawUsage); bits.frustumCulled = false;
    for (let i = 0; i < NB; i++) { bits.setMatrixAt(i, ZERO); bits.setColorAt(i, C.setRGB(1, 1, 1)); }
    for (const o of [puff, bits]) { o.userData._noCelOutline = true; o.userData._celOutlined = true; o.visible = false; o.castShadow = false; scene.add(o); }
    W.scene = scene;
  }

  function addPuff(x, y, z, vx, vy, vz, size, life, col, alpha) {
    const p = P[pc]; pc = (pc + 1) % NP;
    p.on = true; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.s = size; p.t = 0; p.life = life; p.c = col; p.a = alpha; p.seed = Math.random();
  }
  function addBit(kind, x, y, z, vx, vy, vz, size, life, col) {
    const b = B[bc]; bc = (bc + 1) % NB;
    b.on = true; b.k = kind; b.x = x; b.y = y; b.z = z; b.vx = vx; b.vy = vy; b.vz = vz; b.s = size; b.t = 0; b.life = life; b.floor = y - 0.1; b.c = col;
    b.rx = Math.random() * 6; b.ry = Math.random() * 6; b.rz = Math.random() * 6; b.w = rr(4, 11); b.fresh = true;
  }

  // ------------------------------------------------------------ what is down there?
  const out = { kind: 'grass', y: 0, forest: 0 };
  const inPond = (p, x, z) => { const dx = x - p.x, dz = z - p.z, c = Math.cos(-(p.rot || 0)), s = Math.sin(-(p.rot || 0)); return Math.hypot((dx * c - dz * s) / p.rx, (dx * s + dz * c) / p.rz) < 0.94; };
  function surface(world, x, z, padY) {
    const M = window.WorldModule, st = M.getMapState() || {}, winter = st.season === 'winter';
    out.forest = 0; out.y = padY;
    if (x > 3000) { out.kind = 'grass'; return out; } // Cow Darts field
    const g = world.getTerrainMeshHeight(x, z);
    out.y = padY !== undefined && padY > g + 0.7 ? padY : g;
    if (padY !== undefined && padY > g + 0.7) { out.kind = 'pad'; return out; }
    let wy = null;
    if (g < -1.9 && Math.abs(z - M.getRiverZ(x)) < 34) wy = -1.8;
    else for (const p of (st.ponds || []).concat(st.settlementPonds || [], world.wildfireLake ? [world.wildfireLake] : [])) if (Math.abs(x - p.x) < 90 && Math.abs(z - p.z) < 90 && inPond(p, x, z)) { wy = p.waterY; break; }
    if (wy !== null) { out.kind = winter ? 'snow' : 'water'; out.y = wy; return out; }
    const road = Math.abs(x - M.getRoadX(z));
    if (road < 6.4) { out.kind = 'road'; return out; }
    if (winter) { out.kind = 'snow'; return out; }
    const f = world._grassFieldTex && world._grassFieldTex.image, n = f && f.width;
    if (f) {
      const i = Math.round((x + 460) / 1440 * (n - 1)), j = Math.round((z + 720) / 1440 * (n - 1));
      if (i >= 0 && j >= 0 && i < n && j < n) { const k = (j * n + i) * 4; out.forest = f.data[k + 2]; if (f.data[k + 1] < 0.42) { out.kind = road < 24 && Math.abs(z + 4) < 52 && x > -10 && x < 7 ? 'gravel' : 'dirt'; return out; } }
    }
    out.kind = 'grass'; return out;
  }

  // ------------------------------------------------------------ one helicopter's worth of wash
  function blow(world, x, y, z, padY, R, dt, share, own) {
    const under = surface(world, x, z, padY), agl = y - under.y, reach = 9 + R * 1.5;
    // strongest in a low hover; calmer once the skids are down, so the pilot can still see out
    const near = Math.max(0, Math.min(1, 1 - (agl - 2.0) / reach)), faint = 0.13 * Math.max(0, Math.min(1, (reach * 2.3 - agl) / (reach * 0.6)));
    const s = Math.max(near, faint) * share * (0.35 + 0.65 * Math.max(0, Math.min(1, (agl - 1.4) / 1.8)));
    if (own) { const w = W.U.uWash.value; w.set(x, z, under.kind === 'water' ? Math.max(0, Math.min(1, 1.15 - (agl - 1) / (reach * 1.35))) : 0, R); }
    if (s <= 0.02) return;
    const autumn = ((window.WorldModule.getMapState() || {}).season || 'autumn') === 'autumn', low = window.game && window.game.gfxQuality === 'low' ? 0.55 : 1;
    let n = 42 * s * dt * low; n = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, c = Math.cos(a), q = Math.sin(a), r0 = R * rr(0.55, 1.05), px = x + c * r0, pz = z + q * r0;
      const u = surface(world, px, pz, padY), k = u.kind, sp = rr(6, 10.5) * (0.55 + 0.45 * s), sw = rr(-1.6, 1.6), big = 0.75 + R * 0.075;
      if (k === 'pad') continue;
      if (k === 'water') {
        addPuff(px, u.y + 0.30, pz, c * sp - q * sw, rr(0.5, 1.6), q * sp + c * sw, rr(0.55, 1.15) * big, rr(0.55, 1.0), pick(PAL.water), 0.84);
        for (let j = 0; j < 2; j++) addBit(2, px, u.y + 0.15, pz, c * sp * rr(0.5, 1.0), rr(2.2, 5.4), q * sp * rr(0.5, 1.0), rr(0.07, 0.14), rr(0.6, 1.0), pick(PAL.drop));
      } else if (k === 'grass') {
        if (Math.random() < 0.20) addPuff(px, u.y + 0.45, pz, c * sp, rr(0.2, 0.7), q * sp, rr(0.45, 0.8) * big, rr(0.5, 0.8), pick(PAL.grass), 0.26);
        const leaf = u.forest > 0.5 ? 0.85 : 0.40;
        if (Math.random() < 0.80) addBit(Math.random() < leaf ? 0 : 1, px, u.y + rr(0.1, 0.5), pz, c * sp * rr(0.6, 1.05) - q * sw * 2, rr(1.0, 3.6), q * sp * rr(0.6, 1.05) + c * sw * 2, rr(0.17, 0.32), rr(1.3, 2.5), 0);
        const b = B[(bc + NB - 1) % NB]; if (b.fresh && b.k < 2 && b.c === 0) b.c = pick(b.k === 0 ? (autumn ? PAL.leafA : PAL.leafS) : PAL.blade);
      } else {
        const thin = k === 'road' ? 0.30 : 1;
        if (Math.random() < thin) addPuff(px, u.y + 0.35, pz, c * sp - q * sw, rr(0.25, 1.1), q * sp + c * sw, rr(0.75, 1.45) * big, rr(0.9, 1.55), pick(PAL[k]), k === 'road' ? 0.40 : k === 'gravel' ? 0.66 : 0.74);
        if (k === 'dirt' && Math.random() < 0.30) addBit(3, px, u.y + 0.1, pz, c * sp * rr(0.5, 0.9), rr(1.2, 3.4), q * sp * rr(0.5, 0.9), rr(0.035, 0.065), rr(0.5, 0.9), PAL.dirt[1]);
        if (k === 'snow') addBit(3, px, u.y + 0.15, pz, c * sp * rr(0.6, 1), rr(0.8, 3.2), q * sp * rr(0.6, 1), rr(0.035, 0.07), rr(0.7, 1.3), pick(PAL.snow));
      }
    }
  }

  // Called by the flight code while the player is really flying; ground is the surface below, pads included.
  let own = null;
  W.local = function (pos, groundY) { own = { x: pos.x, y: pos.y, z: pos.z, g: groundY, t: 0.14 }; };
  W.tyre = function (o, speed, sy, cy) {
    const a = Math.min(0.55, 0.20 + speed * 0.045);
    addPuff(o.x + rr(-0.2, 0.2), o.y + 0.25, o.z + rr(-0.2, 0.2), -sy * rr(0.8, 1.9) + rr(-0.45, 0.45), rr(0.5, 1.1), -cy * rr(0.8, 1.9) + rr(-0.45, 0.45), rr(0.45, 0.75), rr(1.1, 1.6), pick(PAL.dirt), a);
  };

  W.update = function (world, dt) {
    if (!W.on) return;
    if (!puff) build(world.scene);
    dt = Math.max(0, Math.min(0.05, dt || 0));
    const game = window.game, ll = world.lowLightFactor || 0;
    if (world.sunLight) { C.copy(world.sunLight.color); light.value.setRGB(1, 1, 1).lerp(C, 0.45).multiplyScalar(1 - 0.62 * ll); bits.material.color.copy(light.value); }
    if (dt <= 0) return;
    W.U.uWash.value.z *= Math.exp(-6 * dt);
    if (own) { own.t -= dt; if (own.t <= 0) own = null; else blow(world, own.x, own.y, own.z, own.g, RAD[game && game.heliModel] || 5, dt, 1, true); }
    const mp = game && game.mp;
    if (mp && mp.active && mp.inShift && mp.remoteVisuals && game.camera) for (const v of mp.remoteVisuals.values()) {
      if (!v || !v.root || !v.root.visible) continue;
      const q = v.root.position; if (q.distanceToSquared(game.camera.position) > 40000 || (q.x > 3000)) continue;
      blow(world, q.x, q.y, q.z, undefined, RAD[v.info && v.info.heliId] || 5, dt, 0.7, false);
    }
    // puffs roll outward along the ground, slow down, then curl up and tear
    const gp = puff.geometry.attributes, ap = gp.iPos.array, aa = gp.iA.array, ac = gp.iCol.array;
    let k = 0; const drag = Math.exp(-2.3 * dt);
    for (const p of P) {
      if (!p.on) continue;
      p.t += dt; const f = p.t / p.life; if (f >= 1) { p.on = false; continue; }
      p.vx *= drag; p.vz *= drag; p.vy = p.vy * drag + 0.9 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const s = p.s * (0.45 + 1.25 * (1 - (1 - f) * (1 - f)));
      ap[k * 3] = p.x; ap[k * 3 + 1] = p.y + s * 0.52; ap[k * 3 + 2] = p.z; aa[k * 4] = s; aa[k * 4 + 1] = f; aa[k * 4 + 2] = p.seed; aa[k * 4 + 3] = p.a * Math.min(1, p.t * 14); ac[k * 3] = p.c.r; ac[k * 3 + 1] = p.c.g; ac[k * 3 + 2] = p.c.b; k++;
    }
    puff.geometry.instanceCount = k; puff.visible = k > 0;
    if (k) { gp.iPos.needsUpdate = gp.iA.needsUpdate = gp.iCol.needsUpdate = true; }
    let any = false, col = false;
    for (let i = 0; i < NB; i++) {
      const b = B[i]; if (!b.on) continue;
      b.t += dt; const f = b.t / b.life;
      if (f >= 1) { b.on = false; bits.setMatrixAt(i, ZERO); any = true; continue; }
      any = true;
      if (b.fresh) { b.fresh = false; bits.setColorAt(i, b.c || PAL.blade[0]); col = true; }
      const heavy = b.k >= 2, dr = Math.exp(-(heavy ? 0.9 : 2.0) * dt);
      b.vx *= dr; b.vz *= dr; b.vy = b.vy * (heavy ? 1 : dr) - (heavy ? 9.5 : 2.6) * dt;
      if (!heavy) { b.vx += Math.sin(b.t * b.w + b.rx) * 5 * dt; b.vz += Math.cos(b.t * b.w * 0.8 + b.ry) * 5 * dt; }
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (b.y < b.floor) { b.y = b.floor; b.vx *= 0.8; b.vz *= 0.8; b.vy = 0; if (heavy) b.t = b.life; }
      const s = b.s * (f > 0.75 ? (1 - f) * 4 : 1);
      O.position.set(b.x, b.y, b.z);
      if (heavy) O.rotation.set(b.rx, b.ry, b.rz); else O.rotation.set(b.rx + b.t * b.w, b.ry + b.t * b.w * 0.6, b.rz);
      O.scale.set(b.k === 1 ? s * 0.45 : b.k === 0 ? s * 1.35 : s * 1.6, s * (b.k === 1 ? 1.7 : 1), s); O.updateMatrix(); bits.setMatrixAt(i, O.matrix);
    }
    bits.visible = any;
    if (any) bits.instanceMatrix.needsUpdate = true;
    if (col) bits.instanceColor.needsUpdate = true;
  };
  W.stats = () => ({ puffs: P.filter((p) => p.on).length, bits: B.filter((b) => b.on).length });
  W.surface = surface;
})();
