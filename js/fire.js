/* Heli-Harvest wildfire look: drawn flames, trees that char from the bottom up, smoke columns, embers, steam and scorched ground.
 * Drawing only. It reads the state of each tree and never changes it: spread, water, timers, pay and win or lose stay in world.js and game.js.
 * Turn it off with window.ENV = { hhFire: false } before the scripts load (the old fire comes back). */
(function () {
  const F = (window.HHFire = { on: !(window.ENV && window.ENV.hhFire === false) });
  const MAP = 256, X0 = 20, Z0 = -300, SPAN = 600; // the fire map covers the whole tree farm
  const blank = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat); blank.needsUpdate = true;
  const U = (F.U = { uFireMap: { value: blank }, uFireOn: { value: 0 }, uFT: { value: 0 }, uFW: { value: new THREE.Vector2(1, 0) }, uFH: { value: new THREE.Vector3(0, 9999, 0) }, uFL: { value: new THREE.Color(1, 1, 1) } });
  const NOISE = `float fh(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
    float fn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(fh(i), fh(i+vec2(1.,0.)), f.x), mix(fh(i+vec2(0.,1.)), fh(i+vec2(1.,1.)), f.x), f.y); }`;
  const rr = (a, b) => a + Math.random() * (b - a);

  // ------------------------------------------------------------ ground: used by the terrain and the grass
  F.GLSL = `uniform sampler2D uFireMap; uniform float uFireOn; uniform float uFT;
    vec2 hhFire(vec2 p){ vec2 q = (p - vec2(${X0.toFixed(1)}, ${Z0.toFixed(1)})) / ${SPAN.toFixed(1)}; if (uFireOn < 0.5 || q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) return vec2(0.0); return texture2D(uFireMap, q).rg; }`;
  F.bind = (uniforms) => { uniforms.uFireMap = U.uFireMap; uniforms.uFireOn = U.uFireOn; uniforms.uFT = U.uFT; };
  F.off = () => { U.uFireOn.value = 0; if (F.world) { F.world = null; } };

  // ------------------------------------------------------------ trees: instance colour carries (char, heat, wet + shade) instead of a colour
  // t = the fire spot, m = one tree in its bunch. Trees in a bunch catch one after another.
  const lag = (t, m) => (t.state === 'burning' ? t.fireIntensity * Math.min(1, m.char * 6 + 0.25) : 0);
  F.code = function (t, out, m) {
    m = m || t.bunch[0];
    if (m.char === undefined) m.char = t.state === 'burning' ? 0.15 + 0.6 * (1 - m.late) : 0;
    const wet = t.state === 'wet' ? 1 : t.state === 'extinguished' ? 0.6 : 0;
    out.setRGB(m.char, lag(t, m), Math.floor(wet * 10) + Math.min(0.99, Math.max(0, (t.baseShade - 0.8) * 2 + (m.late - 0.5) * 0.3)));
  };
  F.crown = function (mat) {
    if (!F.on) return mat;
    mat.vertexColors = true;
    mat.customProgramCacheKey = () => 'hh-fire-crown';
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uFT = U.uFT;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFb; varying vec3 vFs; varying vec3 vFl; varying vec2 vFw;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFb = color.rgb; vFs = instanceColor.rgb; vFl = position; vFw = instanceMatrix[3].xz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vFb; varying vec3 vFs; varying vec3 vFl; varying vec2 vFw; uniform float uFT; vec3 hhGlow;\n${NOISE}`)
        .replace('#include <color_fragment>', `
          float wet = floor(vFs.b) * 0.1, shade = 0.8 + fract(vFs.b) * 0.5, heat = vFs.g;
          vec2 sp = vec2(atan(vFl.z, vFl.x) * 1.6 + vFw.x, vFl.y * 1.1 + vFw.y);
          float n = fn(sp * 1.4) * 0.6 + fn(sp * 3.7) * 0.4, y = vFl.y / 7.1;
          float line = vFs.r * 1.35 - 0.12 + (n - 0.5) * 0.34;              // char climbs from the bottom
          float burnt = vFs.r > 0.01 ? smoothstep(-0.015, 0.015, line - y) : 0.0;
          vec3 green = vFb * vec3(0.094, 0.298, 0.141) * shade;
          vec3 dry = vFb * vec3(0.340, 0.170, 0.050) * shade;                 // needles brown ahead of the fire
          vec3 c = mix(green, dry, vFs.r > 0.01 ? 1.0 - smoothstep(0.06, 0.20, y - line) : 0.0);
          vec3 coal = mix(vec3(0.026, 0.022, 0.024), vec3(0.075, 0.068, 0.070), step(0.60, fn(sp * 2.3 + 40.0)));
          c = mix(c, coal, burnt);
          c = mix(c, c * vec3(0.50, 0.66, 0.78), wet * 0.8);                  // soaked: darker, cooler, with a wet streak
          float drip = smoothstep(0.76, 0.78, fn(vec2(sp.x * 3.4, sp.y * 0.55 + 7.0)));
          c = mix(c, c + vec3(0.10, 0.17, 0.20), drip * wet);
          diffuseColor.rgb = c;
          float seam = 1.0 - smoothstep(0.018, 0.045, abs(fn(sp * 2.6 + 11.0) - 0.5));
          float pulse = 0.65 + 0.35 * sin(uFT * 3.1 + sp.x * 1.7 + vFw.x);
          float rim = burnt * (1.0 - smoothstep(0.03, 0.055, line - y));
          hhGlow = heat * (vec3(1.0, 0.24, 0.03) * seam * burnt * pulse * 0.85 + vec3(1.0, 0.42, 0.06) * rim * 1.25);`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += hhGlow;');
    };
    return mat;
  };

  // ------------------------------------------------------------ billboards
  let flameMat = null, smokeMat = null, emberMat = null;
  const quad = (xs, y0, y1) => new THREE.Float32BufferAttribute([-xs, y0, 0, xs, y0, 0, xs, y1, 0, -xs, y1, 0], 3);
  function inst(geo, defs, n) { geo.setIndex([0, 1, 2, 0, 2, 3]); for (const [k, s] of defs) { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, a); } geo.instanceCount = 0; return geo; }
  function mats() {
    if (flameMat) return;
    const keep = (m, key, f) => { m.userData._sharedCelMat = true; m.customProgramCacheKey = () => key; m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, { uFT: U.uFT, uFW: U.uFW, uFH: U.uFH, uFL: U.uFL }); f(sh); }; return m; };
    // flames are solid cut-out shapes in four flat tones, so they never go see-through
    flameMat = keep(new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }), 'hh-flame', (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iP; attribute vec4 iS; uniform vec2 uFW; varying vec2 vQ; varying vec2 vK;')
        .replace('#include <project_vertex>', `
          vec3 look = cameraPosition - iP.xyz; vec3 rt = normalize(cross(vec3(0.0, 1.0, 0.0), look));
          vec3 cu = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          vec3 up = normalize(mix(vec3(0.0, 1.0, 0.0), cu, 0.45) + vec3(uFW.x, 0.0, uFW.y) * 0.32);
          float nr = smoothstep(5.0, 14.0, length(look.xz));
          vec3 wp = iP.xyz + rt * position.x * iS.x * nr + up * position.y * iS.y * nr;
          vec4 mvPosition = viewMatrix * vec4(wp, 1.0); gl_Position = projectionMatrix * mvPosition; vQ = position.xy; vK = vec2(iP.w, iS.z);`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vQ; varying vec2 vK; uniform float uFT;\n${NOISE}`)
        .replace('#include <color_fragment>', `
          float sd = vK.x * 57.0, t = uFT * (0.92 + vK.x * 0.22) + sd, y = vQ.y, x = vQ.x;
          x += (fn(vec2(y * 2.4 - t * 1.9, sd)) - 0.5) * 0.85 * y + (fn(vec2(y * 5.5 - t * 3.6, sd + 9.0)) - 0.5) * 0.22 * y;
          float n = fn(vec2(x * 1.7 + sd, y * 2.1 - t * 2.3)) * 0.62 + fn(vec2(x * 3.9 - sd, y * 4.3 - t * 4.1)) * 0.38;
          float w = pow(max(0.0, 1.0 - y), 0.62) * (0.62 + 0.26 * smoothstep(0.0, 0.22, y)) * smoothstep(-0.05, 0.05, y);
          float f = w - abs(x) + (n - 0.5) * (0.34 + 0.95 * y) - (1.0 - vK.y) * 0.22 - smoothstep(0.72, 1.08, y) * 0.85 - smoothstep(0.85, 1.12, abs(vQ.x)) * 0.8;
          if (f < 0.0) discard;
          float k = f - y * 0.16;
          vec3 c = vec3(0.80, 0.085, 0.012);
          c = mix(c, vec3(1.45, 0.34, 0.025), step(0.085, k)); c = mix(c, vec3(1.9, 0.86, 0.08), step(0.30, k)); c = mix(c, vec3(2.3, 1.9, 0.85), step(0.56, k));
          diffuseColor.rgb = c;`);
    });
    smokeMat = keep(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }), 'hh-smoke', (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iP; attribute vec4 iS; attribute vec4 iC; uniform vec3 uFH; varying vec2 vQ; varying vec4 vK; varying vec4 vC;')
        .replace('#include <project_vertex>', `vec4 mvPosition = viewMatrix * vec4(iP.xyz, 1.0); mvPosition.xy += position.xy * iS.x; gl_Position = projectionMatrix * mvPosition; vQ = position.xy; vC = iC;
          // the pilot can always see the trees: smoke clears around the helicopter and in front of the camera
          float clear = smoothstep(9.0, 30.0, distance(iP.xyz, uFH) - iS.x * 0.6) * smoothstep(8.0, 34.0, -mvPosition.z - iS.x);
          vK = vec4(iP.w, iS.y, iS.z * mix(1.0, clear, iS.w), 0.0);`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vQ; varying vec4 vK; varying vec4 vC; uniform vec3 uFL;\n${NOISE}`)
        .replace('#include <color_fragment>', `
          if (vK.z < 0.02) discard;
          float sd = vK.x * 57.0, n = fn(vQ * 1.9 + sd + vK.y * 0.8), n2 = fn(vQ * 3.8 - sd * 1.7);
          float d = length(vQ) + (n - 0.5) * 0.55 + (n2 - 0.5) * 0.22;
          float a = (1.0 - smoothstep(0.74, 0.78, d)) * smoothstep(0.0, 0.05, n2 * 0.55 + n * 0.45 - (vK.y * 1.3 - 0.66));
          if (a < 0.02) discard;
          float lit = step(0.06, vQ.y * 0.8 - vQ.x * 0.35 + (n - 0.5) * 0.9);
          float white = step(0.5, vC.r); // steam is brighter and bluer in its shade than smoke
          vec3 c = vC.rgb * mix(mix(vec3(0.62, 0.62, 0.70), vec3(0.70, 0.80, 0.90), white), vec3(1.0 + 0.45 * white), lit) * uFL;
          float under = vC.a * (1.0 - step(-0.28, vQ.y + (n - 0.5) * 0.7));
          diffuseColor.rgb = mix(c, vec3(0.95, 0.26, 0.05), under * 0.85); diffuseColor.a = a * vK.z;`);
    });
    emberMat = keep(new THREE.MeshBasicMaterial({ color: 0xffffff }), 'hh-ember', (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iP; attribute vec4 iS; varying float vA; varying vec2 vQ;')
        .replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix * vec4(iP.xyz, 1.0); mvPosition.xy += position.xy * iS.x * (1.0 + 0.0035 * max(0.0, -mvPosition.z - 25.0)); gl_Position = projectionMatrix * mvPosition; vA = iS.y; vQ = position.xy;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vA; varying vec2 vQ;').replace('#include <color_fragment>', 'if (abs(vQ.x) * 1.7 + abs(vQ.y) > 1.0) discard; diffuseColor.rgb = mix(vec3(2.4, 1.35, 0.30), vec3(1.3, 0.20, 0.02), vA);');
    });
  }

  const NFL = 3200, NSM = 300, NEM = 170;
  let S = null;
  F.init = function (world) {
    mats();
    const mk = (geo, mat, order) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; m.userData._noCelOutline = m.userData._celOutlined = true; world.mapGroup.add(m); return m; };
    const g = () => new THREE.InstancedBufferGeometry();
    const fg = g(); fg.setAttribute('position', quad(1.15, -0.04, 1.12)); const sg = g(); sg.setAttribute('position', quad(1.35, -1.35, 1.35)); const eg = g(); eg.setAttribute('position', quad(1, -1, 1));
    const tex = new THREE.DataTexture(new Uint8Array(MAP * MAP * 4), MAP, MAP, THREE.RGBAFormat); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
    if (S && S.tex) S.tex.dispose();
    S = { flames: mk(inst(fg, [['iP', 4], ['iS', 4]], NFL), flameMat, 4), smoke: mk(inst(sg, [['iP', 4], ['iS', 4], ['iC', 4]], NSM), smokeMat, 7), embers: mk(inst(eg, [['iP', 4], ['iS', 4]], NEM), emberMat, 5),
      sm: Array.from({ length: NSM }, () => ({ on: false })), em: Array.from({ length: NEM }, () => ({ on: false })), si: 0, ei: 0, tex, slow: 0, acc: 0, burn: [] };
    U.uFireMap.value = tex; U.uFireOn.value = 1; F.world = world;
  };
  function puff(x, y, z, vx, vy, vz, s0, s1, life, col, a, glow, clears) {
    const p = S.sm[S.si]; S.si = (S.si + 1) % NSM;
    Object.assign(p, { on: true, x, y, z, vx, vy, vz, s0, s1, life, t: 0, c: col, a, glow, clears, seed: Math.random() });
  }
  const lin = (h) => new THREE.Color(h).convertSRGBToLinear();
  const DARK = [0x3b3634, 0x474140, 0x524a46].map(lin), HAZE = new THREE.Color(1.0, 0.36, 0.08), STEAM = [0xf4fbff, 0xe2eff6].map(lin), pick = (a) => a[(Math.random() * a.length) | 0];
  F.steam = function (x, y, z) { // called when water lands on a burning tree, and while a doused one still hisses
    if (!S) return;
    for (let i = 0; i < 2; i++) puff(x + rr(-3, 3), y + rr(1, 4.5), z + rr(-3, 3), rr(-1.6, 1.6), rr(4.5, 8), rr(-1.6, 1.6), rr(0.9, 1.4), rr(2.8, 4.4), rr(1.3, 2.3), pick(STEAM), 0.86, 0, 0);
  };
  F.splash = function (world, x, z, radius, res) {
    if (!S) return;
    const g = world.getTerrainMeshHeight(x, z), n = radius > 16 ? 9 : 4;
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + rr(-0.3, 0.3), sp = rr(9, 15) * (radius / 22); puff(x + Math.cos(a) * 2, g + rr(1, 2.2), z + Math.sin(a) * 2, Math.cos(a) * sp, rr(2, 4.5), Math.sin(a) * sp, 0.8, rr(2.0, 3.2), rr(0.7, 1.1), pick(STEAM), 0.80, 0, 0); }
    if (res && res.extinguished) for (let i = 0; i < 3; i++) puff(x + rr(-4, 4), g + rr(4, 8), z + rr(-4, 4), rr(-1, 1), rr(7, 11), rr(-1, 1), 1.6, rr(5, 7), rr(2, 3), pick(STEAM), 0.86, 0, 0);
  };

  F.update = function (world, dt, t) {
    if (!S || F.world !== world) return;
    dt = Math.max(0, Math.min(0.06, dt || 0));
    const w = world.wildfireWind || { dirX: 1, dirZ: 0, speedKt: 8 }, low = window.game && window.game.gfxQuality === 'low', cam = window.game && window.game.camera, heli = window.game && window.game.heli;
    U.uFT.value = t % 3600; U.uFW.value.set(w.dirX * Math.min(1.4, w.speedKt / 10), w.dirZ * Math.min(1.4, w.speedKt / 10));
    if (heli) U.uFH.value.copy(heli.position);
    if (world.sunLight) U.uFL.value.setRGB(1, 1, 1).lerp(world.sunLight.color, 0.4).multiplyScalar(1.15 - 0.6 * (world.lowLightFactor || 0));
    // 8 times a second: char, flame positions, ground map
    S.slow -= dt;
    if (S.slow <= 0) {
      const step = 0.125 - S.slow; S.slow = 0.125;
      const crown = world._wfTreeCrownInst, col = new THREE.Color(), cx = cam ? cam.position.x : 0, cz = cam ? cam.position.z : 0;
      const P = S.flames.geometry.attributes.iP.array, Q = S.flames.geometry.attributes.iS.array; let k = 0, dirty = false; S.burn.length = 0;
      const put = (x, y, z, seed, wd, h, heat) => { if (k >= NFL) return; P[k * 4] = x; P[k * 4 + 1] = y; P[k * 4 + 2] = z; P[k * 4 + 3] = seed; Q[k * 4] = wd; Q[k * 4 + 1] = h; Q[k * 4 + 2] = heat; k++; };
      const px = S.tex.image.data;
      for (let i = 0; i < px.length; i += 4) if (px[i]) px[i] = Math.max(0, px[i] - 40 * step * 4);
      for (const q of world.fireTrees) {
        const hot = q.state === 'burning', out = q.state === 'extinguished';
        if (!hot && !out) continue;
        for (const m of q.bunch) {
          if (m.char === undefined) m.char = hot ? 0.15 + 0.6 * (1 - m.late) : 0;
          if (hot) m.char = Math.min(1, m.char + step * 0.055 * (0.5 + q.fireIntensity) * (1.25 - m.late * 0.75));
          else m.char = Math.max(m.char, 0.35);
          const gx = (m.x - X0) / SPAN * MAP, gz = (m.z - Z0) / SPAN * MAP, R = 1.1 + m.s * 1.7; // scorch stays, glow follows the fire
          for (let j = Math.floor(gz - R); j <= gz + R; j++) for (let i = Math.floor(gx - R); i <= gx + R; i++) {
            if (i < 0 || j < 0 || i >= MAP || j >= MAP) continue;
            const v = Math.max(0, 1 - Math.hypot(i - gx + 0.5, j - gz + 0.5) / R), o = (j * MAP + i) * 4;
            if (hot) px[o] = Math.max(px[o], v * 255 * (0.35 + 0.65 * q.fireIntensity));
            px[o + 1] = Math.max(px[o + 1], Math.min(255, v * 330 * Math.min(1, m.char * 1.3)));
          }
          if (!hot) continue;
          S.burn.push(m); m.heat = q.fireIntensity;
          if (crown) { F.code(q, col, m); crown.setColorAt(m.idx, col); dirty = true; }
          const H = m.s * 7.1, r = m.s * m.wide * 2.15, near = Math.hypot(m.x - cx, m.z - cz), s0 = (m.idx * 0.6180339) % 1, heat = q.fireIntensity, big = (0.62 + 0.45 * heat) * Math.min(1, 0.45 + m.char * 2.2);
          put(m.x, m.y + H * 0.10, m.z, s0, r * 1.45 * big, H * 1.18 * big, heat);
          if (near < (low ? 45 : 130)) for (let j = 1; j <= (low ? 1 : near < 65 ? 3 : 1); j++) {
            const a = s0 * 40 + j * 2.2, h = [0, 0.02, 0.16, 0.34][j], o = r * (1.02 - h);
            put(m.x + Math.cos(a) * o, m.y + H * h, m.z + Math.sin(a) * o, (s0 + j * 0.31) % 1, r * 0.86 * big, H * (0.56 - h * 0.35) * big, heat);
          }
        }
      }
      for (const b of world.wildfireStructures || []) if (b.burning) for (let j = 0; j < 9; j++) { const a = j * 0.7; put(b.x + Math.cos(a) * (3 + (j % 3) * 1.8), b.y + (j % 3) * 2.6, b.z + Math.sin(a) * (3 + (j % 3) * 1.8), (j * 0.37) % 1, 4.2, 12 - (j % 3) * 1.6, 1); }
      S.flames.geometry.instanceCount = k; S.flames.geometry.attributes.iP.needsUpdate = S.flames.geometry.attributes.iS.needsUpdate = true;
      S.tex.needsUpdate = true;
      if (dirty && crown.instanceColor) crown.instanceColor.needsUpdate = true;
    }
    if (dt <= 0) return;
    // smoke rises in columns from the hottest trees and leans with the wind
    const n = S.burn.length;
    if (n) {
      S.acc += dt * Math.min(low ? 15 : 34, 5 + n * 0.2);
      while (S.acc >= 1) {
        S.acc -= 1;
        let q = S.burn[(Math.random() * n) | 0]; const alt = S.burn[(Math.random() * n) | 0]; if (alt.idx % 9 === 0 || alt.heat > q.heat + 0.15) q = alt;
        const top = q.y + q.s * 7.1;
        puff(q.x + rr(-1.5, 1.5), top + rr(-1, 2.5), q.z + rr(-1.5, 1.5), 0, rr(6.5, 9.5), 0, rr(1.3, 2.0), rr(6, 10.5), rr(5, 8), pick(DARK), 0.86, 1, 1);
        if (n > 5 && Math.random() < 0.22) puff(q.x + rr(-5, 5), q.y + rr(3, 7), q.z + rr(-5, 5), 0, 1.2, 0, 9, rr(14, 19), rr(3, 4.5), HAZE, 0.15, 0, 1);
        if (Math.random() < 0.9) { const e = S.em[S.ei]; S.ei = (S.ei + 1) % (low ? 60 : NEM); Object.assign(e, { on: true, x: q.x + rr(-2, 2), y: q.y + rr(2, 6), z: q.z + rr(-2, 2), t: 0, life: rr(1.8, 4), s: rr(0.06, 0.15), k: Math.random() * 6.28, v: rr(4, 9) }); }
      }
    }
    const drift = w.speedKt * 0.55, a = S.smoke.geometry.attributes; let m = 0;
    for (const p of S.sm) {
      if (!p.on) continue; p.t += dt; const f = p.t / p.life; if (f >= 1) { p.on = false; continue; }
      const e = Math.exp(-(p.glow ? 0.12 : 1.5) * dt); p.vy *= e; p.vx = p.vx * e; p.vz = p.vz * e;
      const blow = p.glow ? Math.min(1, 0.25 + f * 1.6) : 0.5;
      p.x += (p.vx + w.dirX * drift * blow) * dt; p.y += p.vy * dt; p.z += (p.vz + w.dirZ * drift * blow) * dt;
      if (p.c === HAZE) p.a = 0.15 * Math.sin(f * 3.14);
      const s = p.s0 + (p.s1 - p.s0) * (1 - (1 - f) * (1 - f)), warm = p.glow ? Math.max(0, 1 - f * 4.2) : 0, pale = p.glow ? 1 + f * 0.9 : 1;
      a.iP.array.set([p.x, p.y, p.z, p.seed], m * 4); a.iS.array.set([s, f, p.a * Math.min(1, p.t * 5), p.clears], m * 4); a.iC.array.set([p.c.r * pale, p.c.g * pale, p.c.b * pale, warm], m * 4); m++;
    }
    S.smoke.geometry.instanceCount = m; a.iP.needsUpdate = a.iS.needsUpdate = a.iC.needsUpdate = true;
    const b = S.embers.geometry.attributes; let c = 0;
    for (const e of S.em) {
      if (!e.on) continue; e.t += dt; const f = e.t / e.life; if (f >= 1) { e.on = false; continue; }
      e.x += (w.dirX * drift * 0.9 + Math.sin(e.t * 3.1 + e.k) * 2.4) * dt; e.z += (w.dirZ * drift * 0.9 + Math.cos(e.t * 2.7 + e.k) * 2.4) * dt; e.y += e.v * (1 - f * 0.6) * dt;
      b.iP.array.set([e.x, e.y, e.z, 0], c * 4); b.iS.array.set([e.s * (1 - f * f), f, 0, 0], c * 4); c++;
    }
    S.embers.geometry.instanceCount = c; b.iP.needsUpdate = b.iS.needsUpdate = true;
  };
  F.stats = () => S && { flames: S.flames.geometry.instanceCount, smoke: S.smoke.geometry.instanceCount, embers: S.embers.geometry.instanceCount, burning: S.burn.length };
})();
