(function () {
  'use strict';

  // ============================================================================
  // COW DARTS ARENA (Dedicated Multiplayer Turn-Based Corridor & Farm Dartboard)
  // Layout along -Z axis (Pilot flies straight North from +220 -> -68):
  //   Helipad:       (6000, 0, +220)
  //   Cow Pen:       (6000, 0, +182)   -- 38m ahead of pad
  //   Corridor Run:  +182 -> -34       -- 216m tree-lined swing corridor
  //   NFZ Front Wall: z = -34          -- 34.0m from Bullseye center!
  //   Bullseye:      (6000, 0, -68)    -- 5 rings: 5.5m / 12m / 19m / 26m / 32m
  //   Farm Backdrop: (6000, 0, -114)   -- Red barn, silos, farmhouse
  // ============================================================================
  const ARENA_X = 6000;
  const PAD_POS = new THREE.Vector3(ARENA_X, 0.34, 220);
  const COW_PEN_POS = new THREE.Vector3(ARENA_X, 0, 182);
  const NFZ_FRONT_Z = -34.0;
  const TARGET_CENTER = new THREE.Vector3(ARENA_X, 0, -68.0);
  const RINGS = [
    { radius: 5.5,  points: 1000, label: 'BULLSEYE!',  color: '#ef4444' },
    { radius: 12.0, points: 500,  label: 'INNER RING', color: '#facc15' },
    { radius: 19.0, points: 300,  label: 'MID RING',   color: '#22c55e' },
    { radius: 26.0, points: 150,  label: 'OUTER RING', color: '#3b82f6' },
    { radius: 32.0, points: 50,   label: 'EDGE RING',  color: '#e2e8f0' }
  ];

  function buildCelCowMesh() {
    const g = new THREE.Group();
    const mWhite = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
    const mBlack = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const mPink = new THREE.MeshLambertMaterial({ color: 0xf9a8d4 });
    const mHorn = new THREE.MeshLambertMaterial({ color: 0xfef3c7 });

    const addB = (w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      if (rx || ry || rz) m.rotation.set(rx, ry, rz);
      g.add(m);
      return m;
    };

    // Plump Holstein dairy cow body
    addB(1.15, 0.96, 2.05, mWhite, 0, 1.18, 0);
    // Black Holstein spots
    addB(1.18, 0.44, 0.65, mBlack, 0, 1.30, -0.35);
    addB(1.18, 0.36, 0.52, mBlack, 0, 1.04, 0.48);
    // Head + pink muzzle + ears + horns
    addB(0.68, 0.64, 0.72, mWhite, 0, 1.48, -1.28);
    addB(0.56, 0.32, 0.24, mPink, 0, 1.32, -1.68);
    addB(0.28, 0.14, 0.14, mBlack, -0.44, 1.66, -1.24);
    addB(0.28, 0.14, 0.14, mBlack,  0.44, 1.66, -1.24);
    addB(0.10, 0.24, 0.10, mHorn, -0.26, 1.88, -1.20, 0, 0, 0.28);
    addB(0.10, 0.24, 0.10, mHorn,  0.26, 1.88, -1.20, 0, 0, -0.28);
    // 4 sturdy legs + hooves
    for (const lx of [-0.36, 0.36]) {
      for (const lz of [-0.68, 0.68]) {
        addB(0.22, 0.72, 0.22, mWhite, lx, 0.44, lz);
        addB(0.24, 0.14, 0.24, mBlack, lx, 0.07, lz);
      }
    }
    // Tail
    addB(0.08, 0.62, 0.08, mWhite, 0, 1.05, 1.08, 0.22, 0, 0);
    addB(0.14, 0.20, 0.14, mBlack, 0, 0.72, 1.16);

    if (window.applyGlobalCelShading) {
      window.applyGlobalCelShading(g, { outlineWidth: 0.016, addCreases: false });
    }
    return g;
  }

  class CowDartsArena {
    constructor(scene, world = null) {
      this.scene = scene;
      this.world = world;
      this.root = null;
      this.forestGroup = null;
      this.forestBuiltWithPack = false;
      this.active = false;
      this.pickupCow = null;
      this.pickupRing = null;
      this.cowPickedUp = false;
      this.flyingCow = null; // { mesh, pos, vel, spinX, spinZ, landed, landTime }
      this.nfzWallMat = null;
      this.landingMarkers = [];
    }

    getTerrainY(x, z) {
      // Flat valley floor inside corridor & farm pasture; smooth rolling Cascade foothills & snow-capped mountains outside!
      const rx = Math.abs(x) / 145;
      const rz = Math.abs(z - 40) / 260;
      const ellDist = Math.hypot(rx, rz);
      if (ellDist <= 1.0) return 0;
      const rise = Math.min(1.0, (ellDist - 1.0) / 2.6);
      const ridgeA = Math.abs(Math.sin(x * 0.0038 + z * 0.0029 + 0.4));
      const ridgeB = Math.abs(Math.cos(x * 0.0078 - z * 0.0058));
      const peak = Math.pow(ridgeA * 0.62 + ridgeB * 0.38, 1.3);
      return rise * rise * (72 + peak * 255) + Math.sin(x * 0.014) * Math.cos(z * 0.013) * 14 * rise;
    }

    ensureBuilt() {
      if (this.root) return;
      const g = new THREE.Group();
      g.name = 'cow_darts_arena';
      g.position.set(ARENA_X, 0, 0);

      const mDirt = new THREE.MeshLambertMaterial({ color: 0x6c5136 });
      const mConcrete = new THREE.MeshLambertMaterial({ color: 0x475569 });
      const mRedBarn = new THREE.MeshLambertMaterial({ color: 0x991b1b });
      const mWhite = new THREE.MeshLambertMaterial({ color: 0xe7dec8 });
      const mRoof = new THREE.MeshLambertMaterial({ color: 0x334155 });
      const mSilo = new THREE.MeshLambertMaterial({ color: 0xcbd5e1 });
      const mFence = new THREE.MeshLambertMaterial({ color: 0x7c4a1d });
      const mHay = new THREE.MeshLambertMaterial({ color: 0xd9a116 });
      const mWin = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      const mYellow = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
      const mRedLine = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      const mGreenGlow = new THREE.MeshBasicMaterial({ color: 0x22ff66, transparent: true, opacity: 0.85, side: THREE.DoubleSide });

      const addBox = (parent, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        m.position.set(x, y, z);
        if (rx || ry || rz) m.rotation.set(rx, ry, rz);
        parent.add(m);
        return m;
      };

      // 1. Grass valley, wooded foothills and snow-capped mountains, painted with the same grass and earth as the main valley
      const terrGeo = new THREE.PlaneGeometry(2900, 2900, 150, 150);
      terrGeo.rotateX(-Math.PI / 2);
      const tPos = terrGeo.attributes.position;
      const tCols = new Float32Array(tPos.count * 3);
      const colGrass = new THREE.Color(0x52692c);
      const colMoss = new THREE.Color(0x3f5422);
      const colDry = new THREE.Color(0x7c6a3c);
      const colFairway = new THREE.Color(0x637d35);
      const colForestFloor = new THREE.Color(0x2a2614);
      const colFoothill = new THREE.Color(0x374c28);
      const colRock = new THREE.Color(0x5b697a);
      const colSnow = new THREE.Color(0xe6edf5);
      const tmpC = new THREE.Color();

      for (let i = 0; i < tPos.count; i++) {
        const vx = tPos.getX(i);
        const vz = tPos.getZ(i) + 40;
        const h = this.getTerrainY(vx, vz);
        tPos.setY(i, h);

        const inFairway = vz <= 252 && vz >= -26 && Math.abs(vx) < 25.5;
        const inPasture = vz < -26 && vz >= -126 && Math.abs(vx) < 47.5;
        const patchA = Math.sin(vx * 0.045 + Math.cos(vz * 0.04)) * Math.cos(vz * 0.048 - vx * 0.022);
        const patchB = Math.sin((vx + vz) * 0.088) * Math.cos((vx - vz) * 0.076);

        if (h > 135) {
          tmpC.copy(colRock).lerp(colSnow, Math.min(1, (h - 135) / 58));
        } else if (h > 68) {
          tmpC.copy(colFoothill).lerp(colRock, (h - 68) / 67);
        } else if (h > 12) {
          tmpC.copy(colForestFloor).lerp(colFoothill, Math.min(1, (h - 12) / 56));
        } else if (inFairway) {
          tmpC.copy(colFairway).lerp(colGrass, Math.max(0, patchB) * 0.45);
          if (patchA < -0.25) tmpC.lerp(colMoss, 0.35);
        } else if (inPasture) {
          tmpC.copy(colGrass).lerp(colDry, Math.max(0, patchA) * 0.42);
        } else {
          tmpC.copy(colForestFloor).lerp(colMoss, Math.max(0, patchB) * 0.35);
        }

        const n = Math.sin(vx * 0.11) * Math.cos(vz * 0.13) * 0.036;
        tCols[i * 3] = THREE.MathUtils.clamp(tmpC.r + n, 0, 1);
        tCols[i * 3 + 1] = THREE.MathUtils.clamp(tmpC.g + n, 0, 1);
        tCols[i * 3 + 2] = THREE.MathUtils.clamp(tmpC.b + n * 0.6, 0, 1);
      }
      terrGeo.setAttribute('color', new THREE.BufferAttribute(tCols, 3));
      terrGeo.computeVertexNormals();

      const LOOK = window.HHLook;
      const grad = window.WorldModule.getCelGradientTex();
      const terrMat = new THREE.MeshToonMaterial({ color: 0xffffff, vertexColors: true, gradientMap: grad });
      terrMat.customProgramCacheKey = () => 'hh-darts-ground';
      terrMat.onBeforeCompile = (sh) => {
        sh.uniforms.uT = LOOK.U.uT; sh.uniforms.uGustDir = LOOK.U.uGustDir;
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vL; varying float vDst;')
          .replace('#include <project_vertex>', '#include <project_vertex>\nvL = position + vec3(0.0, 0.0, 40.0); vDst = -mvPosition.z;');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', `#include <common>\nvarying vec3 vL; varying float vDst;\n${LOOK.GLSL_WIND}\n${LOOK.GLSL_GRASS}\n${LOOK.GLSL_SOIL}`)
          .replace('#include <color_fragment>', `
            vec2 p = vL.xz;
            float near = 1.0 - smoothstep(26.0, 90.0, vDst);
            float wob = (hhN(p * 0.11) - 0.5) * 7.0 + (hhN(p * 0.55) - 0.5) * 2.2;
            // open ground: the flying lane, then the wider farm pasture
            float lane = 27.0 - abs(p.x) + wob;
            float past = min(49.0 - abs(p.x), min(p.y + 128.0, -22.0 - p.y)) + wob;
            float open = max(min(lane, min(254.0 - p.y, p.y + 40.0)), past);
            float inOpen = smoothstep(0.0, 0.6, open);
            vec3 g = hhGrass(p, 0.0, 1.0);
            // mown stripes down the lane, wide enough to read from the air
            float mow = step(0.0, sin(p.x * 0.5236 + (hhN(p * 0.8) - 0.5) * 0.35)) * smoothstep(1.0, 2.0, lane - 4.0) * step(-22.0, p.y);
            g *= mix(1.0, 1.0 + (mow - 0.5) * 0.17, smoothstep(1.0, 2.0, lane - 4.0) * step(-22.0, p.y));
            g *= 1.0 + (hhGust(p) - 0.35) * 0.16;
            g *= 1.0 - 0.14 * step(0.66, hhN(p * vec2(3.4, 6.2))) * near;
            vec3 wood = hhGrass(p, 1.0, 1.0);
            wood = mix(wood, hhSoil(p, vec3(0.112, 0.082, 0.046), near), smoothstep(0.52, 0.55, hhN(p * 0.09 + 5.0) * 0.7 + hhN(p * 0.4) * 0.3));
            vec3 col = mix(wood, g, inOpen);
            col = mix(col, wood * 0.62, smoothstep(-0.9, -0.6, open) * (1.0 - smoothstep(-0.05, 0.35, open)));
            // bare trodden earth around the pad and the cow pen
            float dPad = length((p - vec2(0.0, ${PAD_POS.z.toFixed(1)})) * vec2(1.0, 0.9)) - 9.6 + wob * 0.35;
            float dPen = length((p - vec2(0.0, ${COW_PEN_POS.z.toFixed(1)})) * vec2(1.0, 0.8)) - 7.4 + wob * 0.35;
            float dTrk = max(abs(p.x + sin(p.y * 0.21) * 0.8) - 1.5 + wob * 0.12, max(p.y - ${PAD_POS.z.toFixed(1)}, ${COW_PEN_POS.z.toFixed(1)} - p.y));
            float bare = min(min(dPad, dPen), dTrk);
            vec3 soil = hhSoil(p, vec3(0.176, 0.128, 0.078), near) * mix(1.0, 0.70, smoothstep(-0.55, -0.45, bare));
            col = mix(col, soil, 1.0 - smoothstep(-0.04, 0.04, bare));
            // slopes: two-tone meadow and rock, snow with a drawn edge
            float hN = vL.y + (hhN(p * 0.021) - 0.5) * 46.0 + (hhN(p * 0.09) - 0.5) * 14.0;
            col = mix(col, vec3(0.060, 0.120, 0.050), smoothstep(26.0, 30.0, hN));
            vec3 rock = mix(vec3(0.155, 0.170, 0.205), vec3(0.235, 0.250, 0.285), step(0.5, hhN(vec2(p.x + p.y, vL.y * 2.2) * 0.045)));
            col = mix(col, rock, smoothstep(84.0, 87.0, hN));
            col = mix(col, vec3(0.72, 0.79, 0.88), smoothstep(158.0, 160.0, hN));
            diffuseColor.rgb = col;`);
      };
      const terrainMesh = new THREE.Mesh(terrGeo, terrMat);
      terrainMesh.position.set(0, 0, 40);
      terrainMesh.receiveShadow = true;
      terrainMesh.userData._noCelOutline = true;
      g.add(terrainMesh);

      // Fixed grass tufts across the open ground: planted once, never following the player, thinner toward the middle of the lane.
      {
        const tp = [], tn = [], ti = [];
        for (let b = 0; b < 5; b++) {
          const an = b * 2.4, ox = Math.cos(an) * 0.16, oz = Math.sin(an) * 0.16, wx = Math.cos(an + 1.3) * 0.055, wz = Math.sin(an + 1.3) * 0.055, h = 0.62 + (b % 3) * 0.19, k = tp.length / 3;
          tp.push(ox - wx, -0.05, oz - wz, ox + wx, -0.05, oz + wz, ox * 2.3, h, oz * 2.3);
          tn.push(0, 1, 0, 0, 1, 0, 0, 1, 0); ti.push(k, k + 1, k + 2);
        }
        const tg = new THREE.BufferGeometry();
        tg.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3));
        tg.setAttribute('normal', new THREE.Float32BufferAttribute(tn, 3));
        tg.setIndex(ti);
        const tm = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: grad, side: THREE.DoubleSide });
        tm.customProgramCacheKey = () => 'hh-darts-tuft';
        tm.onBeforeCompile = (sh) => {
          sh.uniforms.uT = LOOK.U.uT; sh.uniforms.uGustDir = LOOK.U.uGustDir;
          sh.vertexShader = sh.vertexShader
            .replace('#include <common>', `#include <common>\nvarying vec3 vG;\n${LOOK.GLSL_WIND}\n${LOOK.GLSL_GRASS}`)
            .replace('#include <begin_vertex>', `#include <begin_vertex>
              vec2 rp = instanceMatrix[3].xz;
              float sw = max(0.0, position.y);
              transformed.xz += uGustDir * sw * sw * (0.12 + 0.55 * hhGust(rp)) + vec2(sin(uT * 2.6 + rp.x), cos(uT * 2.1 + rp.y)) * sw * 0.045;
              vG = hhGrass(rp, 0.0, 1.0) * mix(0.86, 1.22, clamp(position.y, 0.0, 1.0));`);
          sh.fragmentShader = sh.fragmentShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vG;')
            .replace('#include <color_fragment>', 'diffuseColor.rgb = vG;')
            .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);');
        };
        let sd = 9127;
        const rr = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
        const N = 9000, tuft = new THREE.InstancedMesh(tg, tm, N), o = new THREE.Object3D();
        let n = 0;
        for (let i = 0; i < N * 3 && n < N; i++) {
          const past = rr() < 0.36, x = (rr() * 2 - 1) * (past ? 48 : 27), z = past ? -126 + rr() * 104 : -24 + rr() * 276;
          if (!past && rr() > 0.30 + 0.70 * Math.pow(Math.abs(x) / 27, 2)) continue;
          if (Math.hypot(x, z - PAD_POS.z) < 11.5 || Math.hypot(x, z - COW_PEN_POS.z) < 10 || (Math.abs(x) < 3 && z < PAD_POS.z && z > COW_PEN_POS.z)) continue;
          if (past && Math.hypot(x, z - TARGET_CENTER.z) < 34) continue;
          const s = 0.45 + rr() * 0.55;
          o.position.set(x, this.getTerrainY(x, z), z); o.rotation.y = rr() * 6.283; o.scale.set(s * 1.25, s, s * 1.25); o.updateMatrix();
          tuft.setMatrixAt(n++, o.matrix);
        }
        tuft.count = n;
        tuft.frustumCulled = false;
        tuft.receiveShadow = true;
        tuft.userData._noCelOutline = true;
        g.add(tuft);
      }

      // 2. Launch Helipad at local (0, 0, +150)
      const pad = new THREE.Group();
      pad.position.set(0, 0, PAD_POS.z);
      addBox(pad, 13.0, 0.34, 13.0, mConcrete, 0, 0.17, 0);
      const bW = 11.8, bt = 0.25;
      addBox(pad, bW, 0.03, bt, mYellow, 0, 0.35, -bW * 0.5);
      addBox(pad, bW, 0.03, bt, mYellow, 0, 0.35,  bW * 0.5);
      addBox(pad, bt, 0.03, bW, mYellow, -bW * 0.5, 0.35, 0);
      addBox(pad, bt, 0.03, bW, mYellow,  bW * 0.5, 0.35, 0);
      const hRing = new THREE.Mesh(new THREE.RingGeometry(2.9, 3.3, 28), mYellow);
      hRing.rotation.x = -Math.PI / 2;
      hRing.position.set(0, 0.355, 0);
      pad.add(hRing);
      addBox(pad, 0.48, 0.03, 3.4, mYellow, -1.05, 0.355, 0);
      addBox(pad, 0.48, 0.03, 3.4, mYellow,  1.05, 0.355, 0);
      addBox(pad, 2.4,  0.03, 0.48, mYellow, 0, 0.355, 0);
      g.add(pad);

      // 3. Cow Pickup Pen at local (0, 0, +112) with glowing pickup ring
      const pen = new THREE.Group();
      pen.position.set(0, 0, COW_PEN_POS.z);
      const penDirt = new THREE.Mesh(new THREE.CircleGeometry(6.8, 24), mDirt);
      penDirt.rotation.x = -Math.PI / 2;
      penDirt.position.y = 0.03;
      penDirt.userData._noCelOutline = true;
      pen.add(penDirt);
      // Low split-rail corral on left & right sides (open front/back for easy fly-through hooking!)
      for (const sx of [-7.2, 7.2]) {
        for (const sz of [-5, 0, 5]) {
          addBox(pen, 0.24, 1.35, 0.24, mFence, sx, 0.68, sz);
        }
        addBox(pen, 0.12, 0.14, 10.4, mFence, sx, 0.52, 0);
        addBox(pen, 0.12, 0.14, 10.4, mFence, sx, 1.02, 0);
      }
      this.pickupRing = new THREE.Mesh(new THREE.RingGeometry(3.4, 4.1, 32), mGreenGlow);
      this.pickupRing.rotation.x = -Math.PI / 2;
      this.pickupRing.position.y = 0.06;
      pen.add(this.pickupRing);
      g.add(pen);

      // Distance lane stripes along the launch corridor
      for (const [zLine, colMat] of [[125, mYellow], [50, mYellow], [-22, mRedLine]]) {
        const bar = new THREE.Mesh(new THREE.PlaneGeometry(42, 0.65), colMat);
        bar.rotation.x = -Math.PI / 2;
        bar.position.set(0, 0.05, zLine);
        bar.userData._noCelOutline = true;
        g.add(bar);
      }

      // 4. Giant 5-Ring Concentric Dartboard painted inside the Farm Pasture at (0, 0, -68)!
      const boardCanvas = document.createElement('canvas');
      boardCanvas.width = 1024;
      boardCanvas.height = 1024;
      const bctx = boardCanvas.getContext('2d');
      bctx.clearRect(0, 0, 1024, 1024);
      const cx = 512, cy = 512;
      const maxR = 32.0;
      const pxPerM = 490 / maxR;

      // Draw outer to inner so concentric rings layer crisply
      for (let i = RINGS.length - 1; i >= 0; i--) {
        const r = RINGS[i];
        bctx.beginPath();
        bctx.arc(cx, cy, r.radius * pxPerM, 0, Math.PI * 2);
        bctx.fillStyle = r.color;
        bctx.fill();
        bctx.lineWidth = 7;
        bctx.strokeStyle = '#0f172a';
        bctx.stroke();
      }
      // Subtle crosshair lines
      bctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
      bctx.lineWidth = 4;
      bctx.beginPath();
      bctx.moveTo(cx - 490, cy); bctx.lineTo(cx + 490, cy);
      bctx.moveTo(cx, cy - 490); bctx.lineTo(cx, cy + 490);
      bctx.stroke();
      // Crisp point labels on each ring (front/south side readable from approaching helicopter!)
      bctx.textAlign = 'center';
      bctx.textBaseline = 'middle';
      bctx.font = '900 40px Consolas, Arial, sans-serif';
      const labelRadii = [0, 8.7, 15.5, 22.5, 29.0];
      RINGS.forEach((r, idx) => {
        const yOff = labelRadii[idx] * pxPerM;
        bctx.fillStyle = '#0f172a';
        bctx.fillText(String(r.points), cx + 2, cy + yOff + 2);
        bctx.fillStyle = idx === 0 || idx === 3 ? '#ffffff' : '#0f172a';
        bctx.fillText(String(r.points), cx, cy + yOff);
      });
      const boardTex = new THREE.CanvasTexture(boardCanvas);
      const boardMesh = new THREE.Mesh(
        new THREE.CircleGeometry(maxR + 1.5, 48),
        new THREE.MeshBasicMaterial({ map: boardTex, transparent: true })
      );
      boardMesh.rotation.x = -Math.PI / 2;
      boardMesh.position.set(0, 0.08, TARGET_CENTER.z);
      boardMesh.userData._noCelOutline = true;
      g.add(boardMesh);

      // Wooden farm fence around the target pasture
      const farmMinZ = -104, farmMaxZ = -34, farmHalfW = 42;
      for (let fx = -farmHalfW; fx <= farmHalfW; fx += 7) {
        addBox(g, 0.24, 1.4, 0.24, mFence, fx, 0.7, farmMinZ);
        addBox(g, 0.24, 1.4, 0.24, mFence, fx, 0.7, farmMaxZ);
      }
      for (let fz = farmMinZ; fz <= farmMaxZ; fz += 7) {
        addBox(g, 0.24, 1.4, 0.24, mFence, -farmHalfW, 0.7, fz);
        addBox(g, 0.24, 1.4, 0.24, mFence,  farmHalfW, 0.7, fz);
      }
      addBox(g, farmHalfW * 2, 0.14, 0.14, mFence, 0, 1.05, farmMinZ);
      addBox(g, farmHalfW * 2, 0.14, 0.14, mFence, 0, 1.05, farmMaxZ);
      addBox(g, 0.14, 0.14, farmMaxZ - farmMinZ, mFence, -farmHalfW, 1.05, (farmMinZ + farmMaxZ) * 0.5);
      addBox(g, 0.14, 0.14, farmMaxZ - farmMinZ, mFence,  farmHalfW, 1.05, (farmMinZ + farmMaxZ) * 0.5);

      // 5. Sky-High Glowing Red "NO-FLY ZONE" Barrier Box enclosing the farm (Front Wall at z = -34!)
      const nfzH = 220;
      const nfzDepth = 76;
      const nfzW = 86;
      const nfzCenterZ = NFZ_FRONT_Z - nfzDepth * 0.5;
      this.nfzWallMat = new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const frontWall = new THREE.Mesh(new THREE.PlaneGeometry(nfzW, nfzH), this.nfzWallMat);
      frontWall.position.set(0, nfzH * 0.5, NFZ_FRONT_Z);
      frontWall.userData._noCelOutline = true;
      g.add(frontWall);

      const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(nfzDepth, nfzH), this.nfzWallMat);
      leftWall.rotation.y = Math.PI / 2;
      leftWall.position.set(-nfzW * 0.5, nfzH * 0.5, nfzCenterZ);
      leftWall.userData._noCelOutline = true;
      g.add(leftWall);

      const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(nfzDepth, nfzH), this.nfzWallMat);
      rightWall.rotation.y = Math.PI / 2;
      rightWall.position.set(nfzW * 0.5, nfzH * 0.5, nfzCenterZ);
      rightWall.userData._noCelOutline = true;
      g.add(rightWall);

      const backWall = new THREE.Mesh(new THREE.PlaneGeometry(nfzW, nfzH), this.nfzWallMat);
      backWall.position.set(0, nfzH * 0.5, NFZ_FRONT_Z - nfzDepth);
      backWall.userData._noCelOutline = true;
      g.add(backWall);

      // Tall red corner pylons stretching into the sky + dual aerial "NO-FLY ZONE" banners (low & high)!
      for (const px of [-nfzW * 0.5, nfzW * 0.5]) {
        for (const pz of [NFZ_FRONT_Z, NFZ_FRONT_Z - nfzDepth]) {
          addBox(g, 0.75, nfzH, 0.75, mRedLine, px, nfzH * 0.5, pz);
        }
      }
      const nfzBannerCanvas = document.createElement('canvas');
      nfzBannerCanvas.width = 1024;
      nfzBannerCanvas.height = 140;
      const nctx = nfzBannerCanvas.getContext('2d');
      nctx.fillStyle = 'rgba(127, 29, 29, 0.92)';
      nctx.fillRect(0, 0, 1024, 140);
      nctx.strokeStyle = '#facc15';
      nctx.lineWidth = 10;
      nctx.strokeRect(8, 8, 1008, 124);
      nctx.fillStyle = '#fef08a';
      nctx.font = '900 58px Consolas, Arial, sans-serif';
      nctx.textAlign = 'center';
      nctx.textBaseline = 'middle';
      nctx.fillText('NO-FLY ZONE  ·  LAUNCH BEFORE LINE!', 512, 72);
      const nfzBannerTex = new THREE.CanvasTexture(nfzBannerCanvas);
      const nfzBannerMat = new THREE.MeshBasicMaterial({ map: nfzBannerTex, side: THREE.DoubleSide });
      for (const by of [26, 72]) {
        const nfzBanner = new THREE.Mesh(new THREE.PlaneGeometry(34, 4.6), nfzBannerMat);
        nfzBanner.position.set(0, by, NFZ_FRONT_Z + 0.2);
        nfzBanner.userData._noCelOutline = true;
        g.add(nfzBanner);
      }

      // 6. Handcrafted Classic Red Gambrel Barn, Twin Silos, Hay Bales & Farmhouse behind the dartboard (z = -114)
      const barn = new THREE.Group();
      barn.position.set(-14, 0, -114);
      addBox(barn, 18, 7.6, 13, mRedBarn, 0, 3.8, 0);
      const bRoofShape = new THREE.Shape();
      bRoofShape.moveTo(-9.8, 0);
      bRoofShape.lineTo(-6.6, 3.8);
      bRoofShape.lineTo(0, 5.8);
      bRoofShape.lineTo(6.6, 3.8);
      bRoofShape.lineTo(9.8, 0);
      bRoofShape.closePath();
      const bRoofGeo = new THREE.ExtrudeGeometry(bRoofShape, { depth: 14.2, bevelEnabled: false });
      bRoofGeo.translate(0, 0, -7.1);
      const bRoof = new THREE.Mesh(bRoofGeo, mRoof);
      bRoof.position.set(0, 7.55, 0);
      barn.add(bRoof);
      addBox(barn, 2.4, 2.0, 2.4, mWhite, 0, 13.8, 0); // barn cupola
      // White X-braced double barn doors
      addBox(barn, 5.8, 5.2, 0.24, mWhite, 0, 2.6, 6.55);
      addBox(barn, 5.0, 4.5, 0.30, mRedBarn, 0, 2.6, 6.58);
      addBox(barn, 0.32, 5.4, 0.36, mWhite, 0, 2.6, 6.62, 0, 0, 0.72);
      addBox(barn, 0.32, 5.4, 0.36, mWhite, 0, 2.6, 6.62, 0, 0, -0.72);
      // Twin Silos beside barn
      const silo = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.1, 14.5, 14), mSilo);
      silo.position.set(12.2, 7.25, -1);
      const siloCap = new THREE.Mesh(new THREE.SphereGeometry(3.15, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mRedBarn);
      siloCap.position.set(12.2, 14.5, -1);
      const silo2 = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 11.2, 14), mSilo);
      silo2.position.set(12.2, 5.6, 5.2);
      const siloCap2 = new THREE.Mesh(new THREE.SphereGeometry(2.45, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mRedBarn);
      siloCap2.position.set(12.2, 11.2, 5.2);
      barn.add(silo, siloCap, silo2, siloCap2);
      g.add(barn);

      const house = new THREE.Group();
      house.position.set(22, 0, -112);
      addBox(house, 12, 6.4, 9.5, mWhite, 0, 3.2, 0);
      const hRoofShape = new THREE.Shape();
      hRoofShape.moveTo(-6.8, 0);
      hRoofShape.lineTo(0, 3.6);
      hRoofShape.lineTo(6.8, 0);
      hRoofShape.closePath();
      const hRoofGeo = new THREE.ExtrudeGeometry(hRoofShape, { depth: 10.6, bevelEnabled: false });
      hRoofGeo.translate(0, 0, -5.3);
      const hRoof = new THREE.Mesh(hRoofGeo, mRoof);
      hRoof.position.set(0, 6.35, 0);
      house.add(hRoof);
      for (const wx of [-3.4, 0, 3.4]) {
        addBox(house, 1.5, 1.4, 0.25, mWin, wx, 4.4, 4.78);
        if (wx !== 0) addBox(house, 1.5, 1.4, 0.25, mWin, wx, 2.1, 4.78);
      }
      g.add(house);

      // Scattered golden hay bales near barn & fence
      for (const [hx, hz, ry] of [[-26, -98, 0.3], [-23.5, -96.5, -0.5], [-25, -94, 0.8], [32, -96, 0.2], [35, -94.5, -0.4]]) {
        const bale = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 1.6, 10), mHay);
        bale.rotation.z = Math.PI / 2;
        bale.rotation.y = ry;
        bale.position.set(hx, 1.0, hz);
        g.add(bale);
      }

      // 7. Sunlit puffy cel-shaded cumulus clouds high over the Cascade valley
      const cloudMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.86 });
      for (let ci = 0; ci < 22; ci++) {
        const ang = (ci / 22) * Math.PI * 2 + 0.3;
        const rad = 280 + (ci % 4) * 165;
        const cg = new THREE.Group();
        cg.position.set(Math.cos(ang) * rad, 155 + (ci % 3) * 30, 40 + Math.sin(ang) * rad);
        for (let p = 0; p < 4; p++) {
          const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(19 + (p % 2) * 9, 0), cloudMat);
          puff.position.set((p - 1.5) * 17, (p % 2) * 5, ((p * 7) % 5 - 2) * 6);
          puff.scale.set(1.45, 0.65, 1.0);
          puff.userData._noCelOutline = true;
          cg.add(puff);
        }
        g.add(cg);
      }

      // 8. Dense Cel-Shaded Forest Corridor extending all the way out to the mountains!
      this.forestGroup = new THREE.Group();
      this.forestGroup.name = 'cow_darts_forest';
      g.add(this.forestGroup);

      if (window.applyGlobalCelShading) {
        window.applyGlobalCelShading(g, { outlineWidth: 0.015, addCreases: false, minOutlineRad: 0.25 });
      }

      // Build reusable pickup cow
      this.pickupCow = buildCelCowMesh();
      this.pickupCow.position.set(0, 0, COW_PEN_POS.z);
      g.add(this.pickupCow);

      g.visible = false;
      this.scene.add(g);
      this.root = g;

      this._populateForestCorridor();
    }

    _populateForestCorridor() {
      if (!this.forestGroup) return;
      const pack = this.world && Array.isArray(this.world.forestPackMeshes) ? this.world.forestPackMeshes : [];
      if (pack.length === 0) {
        if (this.world && typeof this.world._loadForestPack === 'function' && !this._forestPackPending) {
          this._forestPackPending = true;
          this.world._loadForestPack().then((loaded) => {
            this._forestPackPending = false;
            if (loaded && loaded.length > 0 && !this.forestBuiltWithPack) {
              this._populateForestCorridor();
            }
          });
        }
        return;
      }
      if (this.forestBuiltWithPack) return;
      this.forestBuiltWithPack = true;

      // Clear any previous forest children
      while (this.forestGroup.children.length > 0) {
        this.forestGroup.remove(this.forestGroup.children[0]);
      }

      // Deterministic PRNG for dense, natural multi-layered forest along both corridor walls & behind farm
      let seed = 918273;
      const rand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };

      const occupied = new Set();
      const claim = (x, z, cell = 6.2) => {
        const key = `${Math.floor(x / cell)},${Math.floor(z / cell)}`;
        if (occupied.has(key)) return false;
        occupied.add(key);
        return true;
      };

      const isClearZone = (x, z) => {
        // Launch fairway corridor & helipad/cow pen run (z from +250 down to -26)
        if (z <= 250 && z >= -26 && Math.abs(x) < 25.5) return true;
        // Fenced farm pasture, dartboard & barn/house backdrop (z from -26 down to -126)
        if (z < -26 && z >= -126 && Math.abs(x) < 47.5) return true;
        return false;
      };

      const treePositions = [];

      // Ring A: Tight, unbroken treeline framing both sides of the corridor & pasture edges
      for (let z = 258; z >= -135; z -= 6.0) {
        const edgeX = z >= -26 ? 26.5 : 48.5;
        for (const side of [-1, 1]) {
          for (let row = 0; row < 6; row++) {
            const x = side * (edgeX + row * 7.8 + (rand() - 0.5) * 4.2);
            const tz = z + (rand() - 0.5) * 4.4;
            if (isClearZone(x, tz)) continue;
            if (!claim(x, tz, 5.6)) continue;
            const scale = 1.75 + rand() * 1.15;
            treePositions.push({ x, z: tz, scale, kind: rand() < 0.45 ? 'con' : 'dec' });
          }
        }
      }

      // Ring B: Deep continuous mid-valley forest blanket on both flanks & wrapping behind the farm/pad
      let tries = 0;
      while (treePositions.length < 1550 && tries < 13000) {
        tries++;
        const x = (rand() - 0.5) * 420;
        const z = -260 + rand() * 590;
        if (isClearZone(x, z)) continue;
        const distOut = Math.max(0, Math.abs(x) - 55);
        const cell = distOut > 50 ? 9.8 : 7.0;
        if (!claim(x, z, cell)) continue;
        const scale = (distOut > 50 ? 2.4 : 1.9) + rand() * 1.45;
        treePositions.push({ x, y: this.getTerrainY(x, z), z, scale, kind: rand() < 0.48 ? 'con' : 'dec' });
      }

      // Ring C: Vast outer forest carpet climbing all the way up the foothills into the Cascade mountains!
      let outerTries = 0;
      const outerCells = new Set();
      while (treePositions.length < 2750 && outerTries < 16000) {
        outerTries++;
        const x = (rand() - 0.5) * 1180;
        const z = -580 + rand() * 1240;
        if (isClearZone(x, z)) continue;
        if (Math.abs(x) < 195 && z > -245 && z < 315) continue; // already densely covered by Ring A/B
        const ty = this.getTerrainY(x, z);
        if (ty > 105) continue; // timberline stops naturally below rocky alpine snow peaks!
        const ck = `${Math.floor(x / 17)},${Math.floor(z / 17)}`;
        if (outerCells.has(ck)) continue;
        outerCells.add(ck);
        const scale = 3.2 + rand() * 2.2;
        treePositions.push({ x, y: ty, z, scale, kind: rand() < 0.55 ? 'con' : 'dec' });
      }

      const regularVariants = pack.filter((m) => !m.isSnow);
      const pool = regularVariants.length > 0 ? regularVariants : pack;
      const blendFoliagePalette = [
        new THREE.Color(0x2d5e2e), // cascade evergreen
        new THREE.Color(0x3a6b2c), // deep forest green
        new THREE.Color(0x3f6a1d), // rich olive green
        new THREE.Color(0xc2410c), // burnt autumn orange
        new THREE.Color(0xd97706), // amber gold
        new THREE.Color(0xeab308), // aspen gold
        new THREE.Color(0xb91c1c), // maple crimson
        new THREE.Color(0x245622)  // dark spruce green
      ];
      const zipTints = [
        new THREE.Color(0xffffff),
        new THREE.Color(0xecfdf5),
        new THREE.Color(0xffdfa8),
        new THREE.Color(0xe8cc84)
      ];

      const buckets = pool.map(() => []);
      for (let i = 0; i < treePositions.length; i++) {
        const p = treePositions[i];
        const bIdx = (i * 7 + Math.floor(Math.abs(p.x + p.z))) % pool.length;
        buckets[bIdx].push(p);
      }

      const dummy = new THREE.Object3D();
      for (let v = 0; v < pool.length; v++) {
        const list = buckets[v];
        if (!list || list.length === 0) continue;
        const proto = pool[v];

        if (proto.trunkGeo || proto.canopyGeo) {
          const trunkInst = proto.trunkGeo
            ? new THREE.InstancedMesh(proto.trunkGeo, proto.trunkMat, list.length)
            : null;
          const canopyInst = proto.canopyGeo
            ? new THREE.InstancedMesh(proto.canopyGeo, proto.canopyMat, list.length)
            : null;

          for (let j = 0; j < list.length; j++) {
            const p = list[j];
            const hScale = (p.scale || 1.8) * (p.kind === 'con' ? 6.4 : 5.4) * (0.88 + ((j * 37) % 100) / 360);
            const wScale = hScale * (0.92 + ((j * 19) % 100) / 480);
            dummy.position.set(p.x, (p.y || 0) - 0.25, p.z);
            dummy.rotation.set(
              ((j % 7) - 3) * 0.012,
              (j * 2.39996) % (Math.PI * 2),
              (((j * 3) % 7) - 3) * 0.012
            );
            dummy.scale.set(wScale, hScale, wScale);
            dummy.updateMatrix();
            if (trunkInst) trunkInst.setMatrixAt(j, dummy.matrix);
            if (canopyInst) {
              canopyInst.setMatrixAt(j, dummy.matrix);
              canopyInst.setColorAt(j, blendFoliagePalette[(j + v * 3) % blendFoliagePalette.length]);
            }
          }
          if (trunkInst) {
            trunkInst.instanceMatrix.needsUpdate = true;
            trunkInst.castShadow = false;
            trunkInst.receiveShadow = false;
            trunkInst.userData._noCelOutline = true;
            this.forestGroup.add(trunkInst);
          }
          if (canopyInst) {
            canopyInst.instanceMatrix.needsUpdate = true;
            if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
            canopyInst.castShadow = false;
            canopyInst.receiveShadow = false;
            canopyInst.userData._isDistantFoliage = true;
            this.forestGroup.add(canopyInst);
          }
        } else if (proto.geometry && proto.material) {
          const inst = new THREE.InstancedMesh(proto.geometry, proto.material, list.length);
          for (let j = 0; j < list.length; j++) {
            const p = list[j];
            const hScale = (p.scale || 1.8) * (p.kind === 'con' ? 6.4 : 5.4) * (0.88 + ((j * 37) % 100) / 360);
            const wScale = hScale * (0.92 + ((j * 19) % 100) / 480);
            dummy.position.set(p.x, (p.y || 0) - 0.25, p.z);
            dummy.rotation.set(
              ((j % 7) - 3) * 0.012,
              (j * 2.39996) % (Math.PI * 2),
              (((j * 3) % 7) - 3) * 0.012
            );
            dummy.scale.set(wScale, hScale, wScale);
            dummy.updateMatrix();
            inst.setMatrixAt(j, dummy.matrix);
            const hhTint = window.HHLook && window.HHLook.treeTint({ x: p.x, z: p.z, paletteIdx: j + v }, proto, j, 'summer');
            inst.setColorAt(j, hhTint || zipTints[(j + v) % zipTints.length]);
          }
          inst.instanceMatrix.needsUpdate = true;
          if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
          inst.castShadow = false;
          inst.receiveShadow = false;
          inst.userData._isDistantFoliage = true;
          this.forestGroup.add(inst);
          if (window.HHLook) window.HHLook.inkFor(this.forestGroup, inst, proto);
        }
      }

      if (window.applyGlobalCelShading) {
        window.applyGlobalCelShading(this.forestGroup, { outlineWidth: 0.015, addCreases: false, minOutlineRad: 0.25 });
      }
    }

    setActive(active) {
      this.active = Boolean(active);
      if (this.active) {
        this.ensureBuilt();
        if (!this.forestBuiltWithPack) this._populateForestCorridor();
        this.root.visible = true;
        // the main valley's far mountains stand right beside this field; it has its own
        if (this.world && this.world.mountainGroup) this.world.mountainGroup.visible = false;
        this.resetForTurn();
      } else {
        if (this.root) this.root.visible = false;
        if (this.world && this.world.mountainGroup) this.world.mountainGroup.visible = true;
        this.clearFlyingCow();
        this.clearLandingMarkers();
      }
    }

    resetForTurn() {
      this.clearFlyingCow();
      this.cowPickedUp = false;
      if (this.pickupCow) {
        this.pickupCow.visible = true;
        this.pickupCow.position.set(0, 0, COW_PEN_POS.z);
        this.pickupCow.rotation.set(0, 0, 0);
      }
      if (this.pickupRing) this.pickupRing.visible = true;
    }

    clearFlyingCow() {
      if (this.flyingCow && this.flyingCow.mesh && this.flyingCow.mesh.parent) {
        this.flyingCow.mesh.parent.remove(this.flyingCow.mesh);
      }
      this.flyingCow = null;
    }

    clearLandingMarkers() {
      for (const m of this.landingMarkers) {
        if (m.parent) m.parent.remove(m);
      }
      this.landingMarkers = [];
    }

    spawnFlyingCow(pos, vel) {
      this.clearFlyingCow();
      const mesh = buildCelCowMesh();
      mesh.position.set(pos.x, pos.y, pos.z);
      this.scene.add(mesh);
      this.flyingCow = {
        mesh,
        pos: new THREE.Vector3(pos.x, pos.y, pos.z),
        vel: new THREE.Vector3(vel.x, vel.y, vel.z),
        spinX: 1.8,
        spinZ: 1.1,
        landed: false
      };
      return this.flyingCow;
    }

    evaluateScore(x, z, nfzFoul = false) {
      if (nfzFoul) {
        return { points: 0, label: 'NO-FLY ZONE FOUL!', dist: 999, color: '#ef4444' };
      }
      const dist = Math.hypot(x - TARGET_CENTER.x, z - TARGET_CENTER.z);
      for (const r of RINGS) {
        if (dist <= r.radius) {
          return { points: r.points, label: r.label, dist: +dist.toFixed(1), color: r.color };
        }
      }
      return { points: 0, label: 'MISS!', dist: +dist.toFixed(1), color: '#94a3b8' };
    }

    update(dt, timeSec) {
      if (!this.active) return null;
      if (this.pickupRing && this.pickupRing.visible) {
        const s = 1.0 + Math.sin(timeSec * 4.5) * 0.08;
        this.pickupRing.scale.set(s, s, 1);
      }
      if (this.nfzWallMat) {
        this.nfzWallMat.opacity = 0.13 + Math.sin(timeSec * 3.5) * 0.04;
      }
      if (this.flyingCow && !this.flyingCow.landed) {
        const fc = this.flyingCow;
        fc.vel.y -= 19.6 * dt;
        fc.pos.addScaledVector(fc.vel, dt);
        fc.mesh.position.copy(fc.pos);
        fc.mesh.rotation.x += fc.spinX * dt;
        fc.mesh.rotation.z += fc.spinZ * dt;
        const gndY = (typeof this.getGroundHeight === 'function' ? this.getGroundHeight(fc.pos.x, fc.pos.z) : 0) + 0.55;
        if (fc.pos.y <= gndY) {
          if ((fc.bounces || 0) < 2 && Math.abs(fc.vel.y) > 3.0) {
            fc.bounces = (fc.bounces || 0) + 1;
            fc.pos.y = gndY + 0.04;
            fc.mesh.position.y = fc.pos.y;
            fc.vel.y = Math.min(5.0, Math.abs(fc.vel.y) * 0.34);
            fc.vel.x *= 0.62;
            fc.vel.z *= 0.62;
            fc.spinX *= 0.55;
            fc.spinZ *= 0.55;
            return null;
          }
          fc.pos.y = gndY;
          fc.mesh.position.y = gndY;
          fc.landed = true;
          return { landedNow: true, x: fc.pos.x, z: fc.pos.z };
        }
      }
      return null;
    }

    getGroundHeight(x, z) {
      if (Math.abs(x - PAD_POS.x) <= 6.5 && Math.abs(z - PAD_POS.z) <= 6.5) {
        return PAD_POS.y;
      }
      return this.getTerrainY(x - ARENA_X, z);
    }
  }

  CowDartsArena.PAD_POS = PAD_POS;
  CowDartsArena.COW_PEN_POS = COW_PEN_POS;
  CowDartsArena.NFZ_FRONT_Z = NFZ_FRONT_Z;
  CowDartsArena.TARGET_CENTER = TARGET_CENTER;
  CowDartsArena.RINGS = RINGS;
  CowDartsArena.buildCelCowMesh = buildCelCowMesh;

  window.CowDartsArena = CowDartsArena;
})();
