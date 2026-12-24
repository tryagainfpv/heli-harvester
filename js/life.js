/* Heli-Harvest life: farm animals that walk, graze and bolt from a low helicopter, and highway cars with real paint.
 * Looks and idle behaviour only. Car routes, speeds and collisions, and the Cow Roundup rules, stay in world.js and game.js.
 * Turn it off with window.ENV = { hhLife: false } before the scripts load. */
(function () {
  const F = (window.HHLife = { on: !(window.ENV && window.ENV.hhLife === false) });
  const lin = (h) => new THREE.Color(h).convertSRGBToLinear();
  const hash = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };

  // ------------------------------------------------------------ animals
  // leg: height where the legs join, neck: [z, y] the head turns about, dip: how far the head goes down (radians), legs: 4 or 2
  const KIND = {
    Animal_Cow: { leg: 1.02, neck: [0.78, 1.45], dip: 1.05, legs: 4, gait: 0.55, rate: 1.0 },
    Animal_Sheep: { leg: 0.46, neck: [0.42, 0.78], dip: 1.15, legs: 4, gait: 0.55, rate: 1.25 },
    Animal_Pig: { leg: 0.34, neck: [0.36, 0.55], dip: 0.55, legs: 4, gait: 0.50, rate: 1.35 },
    Animal_Chicken: { leg: 0.24, neck: [0.10, 0.50], dip: 1.00, legs: 2, gait: 0.70, rate: 1.6 },
    Animal_Duck: { leg: 0.17, neck: [0.10, 0.42], dip: 0.70, legs: 2, gait: 0.70, rate: 1.4 }
  };
  // [colour for the pale coat, colour for the dark coat]
  const COAT = {
    Animal_Cow: [[0xf1ece0, 0x23211f], [0xf1ece0, 0x23211f], [0xf0e3cc, 0x7a3f22], [0xa85a30, 0x5e2f1a], [0xd9b07c, 0x6a4526]],
    Animal_Sheep: [[0xf0ead9, 0x2a2724], [0xf0ead9, 0x2a2724], [0xe3d3b4, 0x3a2d24], [0x4b4340, 0x1d1a19]],
    Animal_Pig: [[0xeba59a, 0x4a2c28], [0xe5988f, 0x4a2c28], [0xc98a72, 0x3a2622]],
    Animal_Chicken: [null, [0xf2ede0, 0xd9cdb6], [0x3a3230, 0x1c1817]],
    Animal_Duck: [[0xf4f0e4, 0xd8d0bc], [0x8d6f4d, 0x4c3a28]]
  };
  const ANIM = `
    uniform vec4 uGo; uniform vec4 uRig; uniform vec3 uRig2;
    vec3 hhMove(vec3 p){
      float leg = 1.0 - smoothstep(uRig.x * 0.80, uRig.x * 1.02, p.y);
      float side = p.x > 0.0 ? 1.0 : -1.0, fb = p.z > uRig2.z ? 1.0 : -1.0;
      float ph = uGo.x + (uRig2.x > 3.0 ? (side * fb > 0.0 ? 0.0 : 3.14159) : (side > 0.0 ? 0.0 : 3.14159));
      float down = max(0.0, uRig.x - p.y);
      p.z += sin(ph) * uRig2.y * uGo.y * down * leg;
      p.y += max(0.0, cos(ph)) * uGo.y * uRig.x * 0.22 * leg * smoothstep(0.0, uRig.x * 0.9, down);
      float h = smoothstep(uRig.y - 0.40 * uRig.z, uRig.y - 0.06 * uRig.z, p.z) * smoothstep(uRig.x * 0.9, uRig.x * 1.15, p.y);
      float a = (uGo.z * uRig.w + sin(uGo.x * 2.0) * 0.05 * uGo.y) * h;
      vec2 q = vec2(p.z - uRig.y, p.y - uRig.z); float c = cos(a), s = sin(a);
      p.z = mix(p.z, uRig.y + c * q.x + s * q.y, step(0.001, h)); p.y = mix(p.y, uRig.z - s * q.x + c * q.y, step(0.001, h));
      return p; }`;
  function rigMat(base, u, coat, kind) {
    const m = base.clone(); m.userData = {};
    m.customProgramCacheKey = () => 'hh-animal-' + (coat ? 1 : 0) + (kind === 'Animal_Chicken' ? 'c' : '');
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${ANIM}`).replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = hhMove(transformed);');
      if (coat) sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uPale; uniform vec3 uDark;').replace('#include <color_fragment>', `
          #include <color_fragment>
          { vec3 v = diffuseColor.rgb; float hi = max(v.r, max(v.g, v.b)), lo = min(v.r, min(v.g, v.b)), sat = (hi - lo) / max(hi, 0.02);
            float fur = ${kind === 'Animal_Chicken' ? 'step(v.g, 0.30) * step(v.r, 0.50) * step(0.060, v.r)' : 'max(1.0 - step(0.42, sat), step(hi, 0.14))'};
            diffuseColor.rgb = mix(v, mix(uDark, uPale, ${kind === 'Animal_Chicken' ? 'smoothstep(0.02, 0.24, v.r)' : 'smoothstep(0.16, 0.42, hi)'}), fur); }`);
    };
    return m;
  }
  function rigInk(u) {
    const m = new THREE.MeshBasicMaterial({ color: 0x0b0d14, side: THREE.BackSide });
    m.customProgramCacheKey = () => 'hh-animal-ink';
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${ANIM}`).replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = hhMove(transformed);')
        .replace('#include <project_vertex>', `vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0); float iD = max(1.0, -mvPosition.z);
          mvPosition.xyz += normalize(normalMatrix * normal) * clamp(iD * 0.0021, 0.012, 0.10) * (1.0 - smoothstep(90.0, 220.0, iD)); gl_Position = projectionMatrix * mvPosition;`);
    };
    return m;
  }
  let serial = 0;
  function adopt(a, sp) {
    const K = KIND[sp], mesh = a.mesh; if (!K) return null;
    const id = serial++, list = COAT[sp], coat = list[Math.floor(hash(id, 3) * list.length)];
    const u = { uGo: { value: new THREE.Vector4(hash(id, 1) * 6, 0, 0, 0) }, uRig: { value: new THREE.Vector4(K.leg, K.neck[0], K.neck[1], K.dip) }, uRig2: { value: new THREE.Vector3(K.legs, K.gait, 0) } };
    if (coat) { u.uPale = { value: lin(coat[0]) }; u.uDark = { value: lin(coat[1]) }; }
    for (const c of mesh.children.slice()) if (c.userData && c.userData._isCelOutline) mesh.remove(c);
    mesh.material = rigMat(mesh.material, u, coat, sp);
    const ink = new THREE.Mesh(mesh.geometry, rigInk(u)); ink.userData._isCelOutline = true; mesh.add(ink);
    mesh.userData._celOutlined = mesh.userData._noCelOutline = true;
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); // the shadow walks too
    depth.customProgramCacheKey = () => 'hh-animal-depth';
    depth.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, u); sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${ANIM}`).replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = hhMove(transformed);'); };
    mesh.customDepthMaterial = depth;
    return (a._hh = { u, K, go: 0, head: 0, size: 0.92 + hash(id, 5) * 0.16, calm: a.speed, run: 0 });
  }
  function pose(a, L, walking, dt, speed) {
    L.go += ((walking ? 1 : 0) - L.go) * Math.min(1, dt * 6);
    L.head += ((walking ? 0 : 1) - L.head) * Math.min(1, dt * 2.2);
    const g = L.u.uGo.value;
    g.x = (g.x + dt * (walking ? 5.2 * L.K.rate * Math.max(0.8, speed / 1.5) : 0)) % 6283.185;
    g.y = L.go * Math.min(1.25, 0.75 + speed * 0.12);
    const munch = Math.sin(a.phase * 1.7) * 0.06 + Math.sin(a.phase * 0.31 + L.size * 40) * 0.5; // lifts its head to look around now and then
    g.z = L.head * Math.max(0, Math.min(1, 0.82 + munch));
  }
  F.animals = function (world, dt, heliPos) {
    if (!F.on || !(dt >= 0)) return;
    dt = Math.min(dt, 0.1);
    const game = window.game, busy = Boolean(game && game.started && !game.hangarActive);
    const threats = [];
    if (busy && heliPos && game.heli && heliPos === game.heli.position) threats.push(heliPos);
    if (busy && game.mp && game.mp.active && game.mp.remoteVisuals) for (const v of game.mp.remoteVisuals.values()) if (v && v.root && v.root.visible) threats.push(v.root.position);
    for (const a of world.farmAnimals || []) {
      if (!a.mesh || !a.mesh.parent || !a.box) continue;
      const p = a.mesh.position;
      if (heliPos && (p.x - heliPos.x) ** 2 + (p.z - heliPos.z) ** 2 > 78400) continue;
      const L = a._hh || adopt(a, a.species); if (!L) continue;
      if (L.run > 0) { L.run -= dt; if (L.run <= 0) { a.speed = L.calm; a.state = 'grazing'; a.stateTimer = 3 + Math.random() * 4; } }
      for (const h of threats) {
        const dx = p.x - h.x, dz = p.z - h.z, d = Math.hypot(dx, dz), up = h.y - p.y;
        if (d > 24 || up > 20 || L.run > 1.2) continue;
        // away from the helicopter, staying inside the same fenced field and out of the pond
        const ang = Math.atan2(dz, dx) + (Math.random() - 0.5) * 0.9;
        for (let t = 0; t < 8; t++) {
          const an = ang + (t % 2 ? 1 : -1) * t * 0.38, wx = Math.cos(an) * 24, wz = Math.sin(an) * 24;
          const lx = Math.max(a.box.minX, Math.min(a.box.maxX, a.lx + wx * a.cosR - wz * a.sinR)), lz = Math.max(a.box.minZ, Math.min(a.box.maxZ, a.lz + wx * a.sinR + wz * a.cosR));
          if (Math.hypot(lx - a.lx, lz - a.lz) < 7) continue;
          if (a.pondLocal) { const q = a.pondLocal; let wet = false; for (let k = 1; k <= 6; k++) if (Math.hypot(a.lx + (lx - a.lx) * k / 6 - q.x, a.lz + (lz - a.lz) * k / 6 - q.z) < q.r + 1.2) wet = true; if (wet) continue; }
          a.tx = lx; a.tz = lz; a.state = 'walking'; a.stateTimer = 4.5; a.speed = L.calm * 3.1; L.run = 3.2 + Math.random(); break;
        }
      }
      const walk = a.state === 'walking';
      pose(a, L, walk, dt, a.speed);
      a.mesh.scale.setScalar(L.size);
      p.y = world.getTerrainMeshHeight(p.x, p.z) + (walk ? Math.abs(Math.sin(a.phase)) * L.K.leg * (L.run > 0 ? 0.16 : 0.03) : 0); // feet on the ground as drawn
      if (walk) { a.mesh.rotation.z *= L.run > 0 ? 0.6 : 0.3; a.mesh.rotation.x *= L.run > 0 ? 1.2 : 0.3; }
      else a.mesh.rotation.x = 0;
    }
    // Cow Roundup: same walk, nothing else about them changes
    for (const c of world.runawayCows || []) {
      if (!c.mesh || !c.mesh.parent) continue;
      const L = c._hh || adopt(c, 'Animal_Cow'); if (!L) continue;
      const walk = !c.collected && c.state === 'walking';
      pose(c, L, walk, dt, c.collected ? 0 : c.speed || 1.4);
      if (c.collected) L.u.uGo.value.z = 0;
      if (!walk && !c.collected) c.mesh.rotation.x *= 0.2;
    }
  };

  // ------------------------------------------------------------ cars
  const PAINT = [0xb23a2e, 0x2f5f94, 0x2f6b4f, 0xd08a2c, 0x5b6670, 0x7d2f3f, 0xe6dfcf, 0x3c4a63, 0x8a9a5b, 0xc8b48a].map(lin);
  const KEEP = { Veh_PoliceCar: 1, Veh_Taxi: 1, Veh_FoodVan: 1, Veh_GarbageTruck: 1, Veh_Tanker: 1 };
  function paint(mat, colour) {
    const m = mat.clone(); m.userData = {};
    const u = { uPaint: { value: colour || new THREE.Color(0, 0, 0) }, uOn: { value: colour ? 1 : 0 }, uNight: window.HHDress ? window.HHDress.U.uNight : { value: 0 } };
    m.customProgramCacheKey = () => 'hh-car';
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCp = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCp; uniform vec3 uPaint; uniform float uOn; uniform float uNight;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          { vec3 v = diffuseColor.rgb; float hi = max(v.r, max(v.g, v.b)), lo = min(v.r, min(v.g, v.b)), sat = (hi - lo) / max(hi, 0.02);
            float body = smoothstep(0.42, 0.52, lo) * (1.0 - smoothstep(0.22, 0.30, sat)) * smoothstep(0.34, 0.40, vCp.y);
            diffuseColor.rgb = mix(v, uPaint * mix(0.86, 1.0, step(0.95, vCp.y)), body * uOn);
            float pane = step(v.g * 1.18, v.r) * step(v.r, 0.22) * step(0.03, v.r) * step(0.70, vCp.y) * (1.0 - smoothstep(0.85, 0.95, sat));
            float s = fract(vCp.y * 0.9 + (vCp.x + vCp.z) * 0.62), st = smoothstep(0.52, 0.54, s) * (1.0 - smoothstep(0.72, 0.74, s));
            diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.030, 0.062, 0.088), vec3(0.150, 0.240, 0.300), st), pane); }`);
    };
    return m;
  }
  F.paintParked = function (world) { // the jeeps and trucks standing in farmyards
    if (!F.on) return;
    const names = new Map((world.trafficPackTemplates || []).map((t) => [t.material, t.name]));
    let i = 0;
    world.mapGroup.traverse((o) => { if (o.isMesh && names.has(o.material)) { i++; o.material = paint(o.material, KEEP[names.get(o.material)] ? null : PAINT[Math.floor(hash(i, 7) * PAINT.length)]); } });
  };
  let poolMat = null, poolGeo = null;
  F.traffic = function (world, dt, t) {
    if (!F.on || !world.trafficVehicles) return;
    const night = world.lowLightFactor || 0;
    if (!poolMat) {
      poolGeo = new THREE.PlaneGeometry(5.4, 15, 1, 1).rotateX(-Math.PI / 2);
      poolMat = new THREE.MeshBasicMaterial({ color: 0xffc766, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
      poolMat.customProgramCacheKey = () => 'hh-beam';
      poolMat.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = vec2(position.x / 2.7, position.z / 15.0 + 0.5);');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vB;').replace('#include <color_fragment>', `
          float w = 0.34 + 0.62 * vB.y, d = abs(vB.x) / w; float a = (1.0 - smoothstep(0.92, 1.0, d)) * (1.0 - smoothstep(0.80, 0.84, vB.y + d * d * 0.16));
          a *= mix(0.55, 1.0, 1.0 - smoothstep(0.52, 0.55, vB.y * 0.62 + d * d * 0.55)); diffuseColor.a *= a;`);
      };
    }
    const lit = night > 0.08; poolMat.opacity = 0.34 * Math.min(1, night * 1.6);
    const names = new Map((world.trafficPackTemplates || []).map((q) => [q.material, q.name]));
    world.trafficVehicles.forEach((v, i) => {
      if (!v._hh) {
        v._hh = { pool: new THREE.Mesh(poolGeo, poolMat) };
        const body = v.mesh.children.find((c) => c.isMesh && names.has(c.material));
        if (body) { const n = names.get(body.material); body.material = paint(body.material, KEEP[n] ? null : PAINT[(i * 3 + 1) % PAINT.length]); v._hh.body = body; }
        v._hh.pool.position.set(0, 0.06, v.halfLen + 7.4); v._hh.pool.userData._noCelOutline = v._hh.pool.userData._celOutlined = true; v._hh.pool.renderOrder = 3; v.mesh.add(v._hh.pool);
      }
      v._hh.pool.visible = lit;
      const b = v._hh.body; if (b) { b.position.y = Math.max(0, Math.sin(t * 7.3 + i * 2.1) * 0.012 + Math.sin(t * 3.1 + i) * 0.010); b.rotation.x = Math.sin(t * 2.3 + i * 1.7) * 0.004; b.rotation.z = Math.sin(t * 1.9 + i) * 0.006; }
    });
  };
})();
