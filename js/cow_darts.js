(function () {
  'use strict';

  // ============================================================================
  // COW DARTS ARENA (Dedicated Multiplayer Turn-Based Corridor & Farm Dartboard)
  // Layout along -Z axis (Pilot flies straight North from +150 -> -68):
  //   Helipad:       (0, 0, +150)
  //   Cow Pen:       (0, 0, +112)   -- 38m ahead of pad
  //   Corridor Run:  +112 -> -34    -- 146m tree-lined swing corridor
  //   NFZ Front Wall: z = -34       -- 34.0m from Bullseye center!
  //   Bullseye:      (0, 0, -68)    -- 5 rings: 5.5m / 12m / 19m / 26m / 32m
  //   Farm Backdrop: (0, 0, -108)   -- Red barn, silos, farmhouse
  // ============================================================================
  const ARENA_X = 6000;
  const PAD_POS = new THREE.Vector3(ARENA_X, 0.34, 150);
  const COW_PEN_POS = new THREE.Vector3(ARENA_X, 0, 112);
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
    constructor(scene) {
      this.scene = scene;
      this.root = null;
      this.active = false;
      this.pickupCow = null;
      this.pickupRing = null;
      this.cowPickedUp = false;
      this.flyingCow = null; // { mesh, pos, vel, spinX, spinZ, landed, landTime }
      this.nfzWallMat = null;
      this.landingMarkers = [];
    }

    ensureBuilt() {
      if (this.root) return;
      const g = new THREE.Group();
      g.name = 'cow_darts_arena';
      g.position.set(ARENA_X, 0, 0);

      const mGrass = new THREE.MeshLambertMaterial({ color: 0x4d7c3f });
      const mCorridor = new THREE.MeshLambertMaterial({ color: 0x65a34e });
      const mDirt = new THREE.MeshLambertMaterial({ color: 0x926842 });
      const mConcrete = new THREE.MeshLambertMaterial({ color: 0x475569 });
      const mRedBarn = new THREE.MeshLambertMaterial({ color: 0xb91c1c });
      const mWhite = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
      const mRoof = new THREE.MeshLambertMaterial({ color: 0x334155 });
      const mSilo = new THREE.MeshLambertMaterial({ color: 0xcbd5e1 });
      const mFence = new THREE.MeshLambertMaterial({ color: 0x854d0e });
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

      // 1. Flat lush valley ground & brighter launch fairway corridor
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), mGrass);
      ground.rotation.x = -Math.PI / 2;
      ground.position.set(0, 0, 20);
      ground.receiveShadow = true;
      ground.userData._noCelOutline = true;
      g.add(ground);

      const fairway = new THREE.Mesh(new THREE.PlaneGeometry(46, 300), mCorridor);
      fairway.rotation.x = -Math.PI / 2;
      fairway.position.set(0, 0.02, 42);
      fairway.receiveShadow = true;
      fairway.userData._noCelOutline = true;
      g.add(fairway);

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
      for (const [zLine, colMat] of [[65, mYellow], [15, mYellow], [-22, mRedLine]]) {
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

      // 5. Glowing Red "NO-FLY ZONE" Barrier Box enclosing the farm (Front Wall at z = -34!)
      const nfzH = 44;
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

      // Tall red/white corner pylons + glowing "NO-FLY ZONE · RELEASE BEFORE LINE!" aerial banner!
      for (const px of [-nfzW * 0.5, nfzW * 0.5]) {
        for (const pz of [NFZ_FRONT_Z, NFZ_FRONT_Z - nfzDepth]) {
          addBox(g, 0.7, nfzH, 0.7, mRedLine, px, nfzH * 0.5, pz);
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
      const nfzBanner = new THREE.Mesh(
        new THREE.PlaneGeometry(34, 4.6),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(nfzBannerCanvas), side: THREE.DoubleSide })
      );
      nfzBanner.position.set(0, 26, NFZ_FRONT_Z + 0.2);
      nfzBanner.userData._noCelOutline = true;
      g.add(nfzBanner);

      // 6. Scenic Classic Red Barn, Twin Silos & Farmhouse behind the dartboard (z = -114)
      const barn = new THREE.Group();
      barn.position.set(-14, 0, -114);
      addBox(barn, 18, 9.5, 13, mRedBarn, 0, 4.75, 0);
      addBox(barn, 19.2, 2.2, 14.2, mRoof, 0, 10.6, 0);
      addBox(barn, 5.4, 5.2, 0.3, mWhite, 0, 2.6, 6.6); // white barn doors
      // Silo beside barn
      const silo = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.1, 14.5, 14), mSilo);
      silo.position.set(12.2, 7.25, -1);
      const siloCap = new THREE.Mesh(new THREE.SphereGeometry(3.15, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mRedBarn);
      siloCap.position.set(12.2, 14.5, -1);
      barn.add(silo, siloCap);
      g.add(barn);

      const house = new THREE.Group();
      house.position.set(20, 0, -112);
      addBox(house, 12, 6.4, 9.5, mWhite, 0, 3.2, 0);
      addBox(house, 13.2, 2.0, 10.6, mRoof, 0, 7.4, 0);
      g.add(house);

      // 7. Dense Cel-Shaded Pine Tree Corridor Walls (InstancedMesh = only 2 draw calls!)
      const treeSpecs = [];
      for (let z = 175; z >= -130; z -= 8.5) {
        const minX = z > -24 ? 26 : 48; // widens cleanly around the farm pasture
        for (const side of [-1, 1]) {
          for (let row = 0; row < 4; row++) {
            const jitterX = Math.sin(z * 1.7 + row * 3.1 + side) * 2.8;
            const jitterZ = Math.cos(z * 2.3 + row * 1.9) * 2.5;
            const x = side * (minX + row * 9.5) + jitterX;
            const sc = 0.85 + Math.abs(Math.sin(z * 0.9 + row * 2.1)) * 0.75;
            treeSpecs.push({ x, z: z + jitterZ, sc });
          }
        }
      }
      const trunkGeo = new THREE.CylinderGeometry(0.45, 0.7, 3.6, 6);
      const crownGeo = new THREE.ConeGeometry(3.4, 11.5, 7);
      const mTrunk = new THREE.MeshLambertMaterial({ color: 0x5c3a21 });
      const mCrown = new THREE.MeshLambertMaterial({ color: 0x166534 });
      const trunkInst = new THREE.InstancedMesh(trunkGeo, mTrunk, treeSpecs.length);
      const crownInst = new THREE.InstancedMesh(crownGeo, mCrown, treeSpecs.length);
      const dummy = new THREE.Object3D();
      const palette = [
        new THREE.Color(0x166534),
        new THREE.Color(0x15803d),
        new THREE.Color(0x1e4620),
        new THREE.Color(0xb45309),
        new THREE.Color(0xd97706)
      ];
      for (let i = 0; i < treeSpecs.length; i++) {
        const s = treeSpecs[i];
        dummy.position.set(s.x, 1.8 * s.sc, s.z);
        dummy.scale.set(s.sc, s.sc, s.sc);
        dummy.rotation.set(0, i * 1.3, 0);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(s.x, (3.2 + 5.75) * s.sc, s.z);
        dummy.updateMatrix();
        crownInst.setMatrixAt(i, dummy.matrix);
        crownInst.setColorAt(i, palette[i % palette.length]);
      }
      trunkInst.instanceMatrix.needsUpdate = true;
      crownInst.instanceMatrix.needsUpdate = true;
      if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
      trunkInst.userData._noCelOutline = true;
      g.add(trunkInst, crownInst);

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
    }

    setActive(active) {
      this.active = Boolean(active);
      if (this.active) {
        this.ensureBuilt();
        this.root.visible = true;
        this.resetForTurn();
      } else {
        if (this.root) this.root.visible = false;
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
        if (fc.pos.y <= 0.55) {
          fc.pos.y = 0.55;
          fc.mesh.position.y = 0.55;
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
      return 0;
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
