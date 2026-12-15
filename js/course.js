(function () {
  // Fixed, non-procedural FPV Drone-Racing Helicopter Obstacle Course
  // Built directly onto the normal tree-harvest map (fixed seed 2026077).
  const COURSE_SEED = 2026077;
  const DEFAULT_GATE_RADIUS = 12.1; // +40% larger (~24.2m diameter) for smooth helicopter flight!
  const RING_TUBE_RADIUS = 0.95;

  class ObstacleCourse {
    constructor(scene, getTerrainHeight) {
      this.scene = scene;
      this.getTerrainHeight = getTerrainHeight || (() => 0);
      this.root = new THREE.Group();
      this.root.name = 'obstacle_course_root';
      this.root.visible = false;
      this.scene.add(this.root);

      this.active = false;
      this.gates = [];
      this.poles = []; // Collision cylinders { x, z, yBot, yTop, r }
      this.ribbonMesh = null;
      this.ribbonTex = null;
      this.curve = null;
      this.activeGateIdx = 0;
      this.prevHeliPos = new THREE.Vector3();
      this.hasPrevPos = false;
      this._built = false;
    }

    static get COURSE_SEED() {
      return COURSE_SEED;
    }

    _makeChevronRibbonTexture() {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 128;
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, 256, 128);

      // Soft glowing translucent base band
      const grad = ctx.createLinearGradient(0, 0, 0, 128);
      grad.addColorStop(0.0, 'rgba(56, 189, 248, 0.05)');
      grad.addColorStop(0.18, 'rgba(56, 189, 248, 0.42)');
      grad.addColorStop(0.5, 'rgba(250, 204, 21, 0.55)');
      grad.addColorStop(0.82, 'rgba(56, 189, 248, 0.42)');
      grad.addColorStop(1.0, 'rgba(56, 189, 248, 0.05)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 128);

      // Crisp neon edge rails
      ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
      ctx.fillRect(0, 10, 256, 5);
      ctx.fillRect(0, 113, 256, 5);

      // Bold directional FPV chevrons pointing along +U (flight direction)
      ctx.strokeStyle = 'rgba(254, 249, 195, 0.95)';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const ox of [44, 140, 236]) {
        ctx.beginPath();
        ctx.moveTo(ox - 24, 28);
        ctx.lineTo(ox + 12, 64);
        ctx.lineTo(ox - 24, 100);
        ctx.stroke();
      }

      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.repeat.set(64, 1);
      return tex;
    }

    _makeStripePoleMat() {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 256;
      const ctx = c.getContext('2d');
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#f8fafc';
        ctx.fillRect(0, i * 32, 64, 32);
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(1, 2);
      return new THREE.MeshToonMaterial({ map: tex });
    }

    _makeBadgeSprite(text, bg = '#0f172a', fg = '#facc15') {
      const c = document.createElement('canvas');
      c.width = 160;
      c.height = 64;
      const ctx = c.getContext('2d');
      ctx.fillStyle = bg;
      ctx.strokeStyle = fg;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(6, 6, 148, 52, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = fg;
      ctx.font = 'bold 30px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 80, 34);
      const tex = new THREE.CanvasTexture(c);
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
      const sp = new THREE.Sprite(mat);
      sp.scale.set(7.5, 3.0, 1);
      return sp;
    }

    _buildRibbon(waypoints) {
      const curve = new THREE.CatmullRomCurve3(waypoints, true, 'catmullrom', 0.45);
      this.curve = curve;
      const segs = 320;
      const halfW = 2.35;
      const positions = new Float32Array((segs + 1) * 2 * 3);
      const uvs = new Float32Array((segs + 1) * 2 * 2);
      const indices = [];
      const up = new THREE.Vector3(0, 1, 0);
      const pt = new THREE.Vector3();
      const tan = new THREE.Vector3();
      const side = new THREE.Vector3();

      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        curve.getPointAt(u, pt);
        curve.getTangentAt(u, tan).normalize();
        side.crossVectors(tan, up);
        if (side.lengthSq() < 0.001) side.set(1, 0, 0);
        side.normalize().multiplyScalar(halfW);

        const vIdx = i * 2;
        positions[vIdx * 3 + 0] = pt.x - side.x;
        positions[vIdx * 3 + 1] = pt.y - side.y;
        positions[vIdx * 3 + 2] = pt.z - side.z;
        positions[(vIdx + 1) * 3 + 0] = pt.x + side.x;
        positions[(vIdx + 1) * 3 + 1] = pt.y + side.y;
        positions[(vIdx + 1) * 3 + 2] = pt.z + side.z;

        uvs[vIdx * 2 + 0] = u;
        uvs[vIdx * 2 + 1] = 0;
        uvs[(vIdx + 1) * 2 + 0] = u;
        uvs[(vIdx + 1) * 2 + 1] = 1;

        if (i < segs) {
          const a = vIdx;
          const b = vIdx + 1;
          const c = vIdx + 2;
          const d = vIdx + 3;
          indices.push(a, b, c, b, d, c);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();

      this.ribbonTex = this._makeChevronRibbonTexture();
      const mat = new THREE.MeshBasicMaterial({
        map: this.ribbonTex,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 3;
      mesh.userData._noCelOutline = true;
      this.root.add(mesh);
      this.ribbonMesh = mesh;
    }

    build() {
      // Clear any previous build cleanly
      while (this.root.children.length > 0) {
        const ch = this.root.children[0];
        this.root.remove(ch);
      }
      this.gates = [];
      this.poles = [];
      this.ribbonMesh = null;

      const gH = (x, z) => this.getTerrainHeight(x, z);
      const poleMat = this._makeStripePoleMat();
      const steelMat = new THREE.MeshToonMaterial({ color: 0x334155 });
      const concreteMat = new THREE.MeshToonMaterial({ color: 0x94a3b8 });
      const goldMat = new THREE.MeshToonMaterial({ color: 0xfacc15 });

      // 16-Gate FPV Drone-Racing Circuit — Expanded Wide-Spacing Layout for Helicopter Flight Physics!
      // All rings +40% larger (~24-26m diameter) with wide sweeping turns, spacious Split-S, Clover, and Corkscrew Ladder.
      const specs = [
        // 0: START / FINISH Double-Pylon Gantry (right ahead of helipads, heading +X)
        { x: 96,  z: 0,    agl: 20, dir: [1, 0, 0],           r: 13.2, kind: 'start',     label: 'START' },
        // 1: Wide climbing sweeper left
        { x: 205, z: -48,  agl: 26, dir: [0.92, 0.05, -0.38], r: 12.1, kind: 'pole',      label: '2' },
        // 2: Fast sweeping orchard speed gate
        { x: 325, z: -98,  agl: 20, dir: [0.98, 0, -0.15],    r: 12.1, kind: 'pole',      label: '3' },
        // 3: STACKED SPLIT-S TOWER — UPPER HOOP (fly through heading +X, wide 180° banked turn, dive back!)
        { x: 455, z: -72,  agl: 52, dir: [0.95, 0, 0.30],     r: 12.4, kind: 'split_top', label: '4 TOP' },
        // 4: STACKED SPLIT-S TOWER — LOWER HOOP (same tower, 32m below upper hoop, fly BACK heading -X!)
        { x: 455, z: -72,  agl: 20, dir: [-0.95, 0, 0.30],    r: 12.4, kind: 'split_bot', label: '5 LOW' },
        // 5: Split-S exit sprint
        { x: 335, z: 24,   agl: 22, dir: [-0.72, 0, 0.69],    r: 12.1, kind: 'pole',      label: '6' },
        // 6-8: 3-RING INTERCONNECTED CLOVER CLUSTER (wide spacious 85-100m truss layout!)
        { x: 235, z: 108,  agl: 26, dir: [-0.20, 0, 0.98],    r: 12.4, kind: 'clover',    label: '7 IN' },
        { x: 305, z: 185,  agl: 34, dir: [0.78, 0, 0.62],     r: 12.4, kind: 'clover',    label: '8 APEX' },
        { x: 225, z: 228,  agl: 24, dir: [0.96, 0, 0.28],     r: 12.4, kind: 'clover',    label: '9 OUT' },
        // 9: Wide ridge-crest speed straightaway
        { x: 365, z: 252,  agl: 32, dir: [0.98, 0, -0.18],    r: 12.1, kind: 'pole',      label: '10' },
        // 10-12: 3-RING HELICAL CORKSCREW LADDER (wide 65m spiral radius around central mast at 525, 165!)
        { x: 495, z: 222,  agl: 22, dir: [0.74, 0.22, -0.64], r: 12.4, kind: 'ladder',    label: '11 L1' },
        { x: 582, z: 158,  agl: 42, dir: [-0.25, 0.22, -0.94],r: 12.4, kind: 'ladder',    label: '12 L2' },
        { x: 505, z: 106,  agl: 62, dir: [-0.96, -0.12, -0.22],r: 12.4, kind: 'ladder',   label: '13 L3' },
        // 13: High-speed dive bomber off the top of the corkscrew
        { x: 380, z: 72,   agl: 34, dir: [-0.94, -0.12, -0.32],r: 12.1, kind: 'pole',     label: '14' },
        // 14: Final wide chicane gate 1
        { x: 248, z: 16,   agl: 22, dir: [-0.84, 0, -0.54],   r: 12.1, kind: 'pole',      label: '15' },
        // 15: Wide north turnaround sweep back toward Start/Finish!
        { x: 145, z: -102, agl: 24, dir: [-0.95, 0, -0.28],   r: 12.4, kind: 'pole',      label: '16' }
      ];

      const registerPole = (x, z, yBot, yTop, r) => {
        this.poles.push({ x, z, yBot, yTop, r });
      };

      const addPylon = (x, z, topY, radius = 0.55) => {
        const baseY = gH(x, z) - 0.5;
        const h = Math.max(2, topY - baseY);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.82, radius, h, 8), poleMat);
        pole.position.set(x, baseY + h * 0.5, z);
        pole.castShadow = true;
        this.root.add(pole);

        const foot = new THREE.Mesh(new THREE.CylinderGeometry(radius * 2.1, radius * 2.4, 1.2, 8), concreteMat);
        foot.position.set(x, baseY + 0.6, z);
        this.root.add(foot);
        registerPole(x, z, baseY, topY, radius + 0.35);
      };

      const addStrut = (p1, p2, r = 0.32) => {
        const diff = new THREE.Vector3().subVectors(p2, p1);
        const len = diff.length();
        if (len < 0.2) return;
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6), steelMat);
        mesh.position.copy(p1).add(p2).multiplyScalar(0.5);
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), diff.clone().normalize());
        this.root.add(mesh);
      };

      specs.forEach((sp, idx) => {
        const groundY = gH(sp.x, sp.z);
        const center = new THREE.Vector3(sp.x, groundY + sp.agl, sp.z);
        const normal = new THREE.Vector3(sp.dir[0], 0, sp.dir[2]).normalize();
        const radius = sp.r || DEFAULT_GATE_RADIUS;

        // Ring mesh (oriented so its hole faces `normal`)
        const ringMat = new THREE.MeshToonMaterial({
          color: sp.kind === 'start' ? 0xfacc15 : 0xf97316,
          emissive: new THREE.Color(0x000000)
        });
        const ringGeo = new THREE.TorusGeometry(radius, RING_TUBE_RADIUS, 10, 32);
        const ringMesh = new THREE.Mesh(ringGeo, ringMat);
        ringMesh.position.copy(center);
        // Torus lies in XY plane (hole along +Z) -> rotate +Z to `normal`
        ringMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
        ringMesh.castShadow = true;
        this.root.add(ringMesh);

        // Glowing translucent inner halo (bright on active gate!)
        const haloMat = new THREE.MeshBasicMaterial({
          color: 0x22c55e,
          transparent: true,
          opacity: 0.0,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        const haloMesh = new THREE.Mesh(new THREE.RingGeometry(radius - 1.35, radius - 0.55, 28), haloMat);
        haloMesh.position.copy(center);
        haloMesh.quaternion.copy(ringMesh.quaternion);
        haloMesh.userData._noCelOutline = true;
        this.root.add(haloMesh);

        // Floating gate badge above the hoop
        const badge = this._makeBadgeSprite(
          sp.label,
          sp.kind === 'start' ? '#14532d' : '#0f172a',
          sp.kind === 'start' ? '#fef08a' : '#38bdf8'
        );
        badge.position.set(center.x, center.y + radius + 2.4, center.z);
        this.root.add(badge);

        // Support pylons depending on obstacle architecture
        const rightVec = new THREE.Vector3(-normal.z, 0, normal.x).normalize();
        if (sp.kind === 'start') {
          // Double-pylon Start/Finish gantry!
          const leftP = center.clone().addScaledVector(rightVec, -radius - 0.8);
          const rightP = center.clone().addScaledVector(rightVec, radius + 0.8);
          addPylon(leftP.x, leftP.z, center.y + radius + 1.5, 0.72);
          addPylon(rightP.x, rightP.z, center.y + radius + 1.5, 0.72);
          addStrut(
            new THREE.Vector3(leftP.x, center.y + radius + 1.1, leftP.z),
            new THREE.Vector3(rightP.x, center.y + radius + 1.1, rightP.z),
            0.55
          );
          // Gold checkered crown bar
          const banner = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.1, 1.4, 0.6), goldMat);
          banner.position.set(center.x, center.y + radius + 1.2, center.z);
          banner.quaternion.copy(ringMesh.quaternion);
          this.root.add(banner);
        } else if (sp.kind === 'split_top') {
          // Tall dual-pylon frame supporting BOTH stacked Split-S hoops!
          const leftP = center.clone().addScaledVector(rightVec, -radius - 0.7);
          const rightP = center.clone().addScaledVector(rightVec, radius + 0.7);
          addPylon(leftP.x, leftP.z, center.y + radius + 1.0, 0.68);
          addPylon(rightP.x, rightP.z, center.y + radius + 1.0, 0.68);
          addStrut(
            new THREE.Vector3(leftP.x, center.y - radius - 0.4, leftP.z),
            new THREE.Vector3(rightP.x, center.y - radius - 0.4, rightP.z),
            0.42
          );
        } else if (sp.kind === 'split_bot') {
          // Shares the dual-pylon Split-S tower frame built by split_top!
        } else if (sp.kind === 'ladder') {
          // Cantilevered off the central Corkscrew Ladder mast at (525, 165)
          const mastX = 525, mastZ = 165;
          addStrut(
            new THREE.Vector3(mastX, center.y, mastZ),
            new THREE.Vector3(center.x, center.y, center.z).lerp(new THREE.Vector3(mastX, center.y, mastZ), 0.28),
            0.62
          );
          // Also give each wide ladder ring its own sturdy support pylon
          addPylon(center.x, center.z, center.y - radius + 0.3, 0.65);
        } else {
          // Classic tall FPV pylon pole right beneath the ring!
          addPylon(center.x, center.z, center.y - radius + 0.3, 0.68);
        }

        this.gates.push({
          idx,
          center,
          normal,
          radius,
          tubeRadius: RING_TUBE_RADIUS,
          kind: sp.kind,
          label: sp.label,
          ringMesh,
          ringMat,
          haloMesh,
          haloMat,
          badge
        });
      });

      // Structural steel trusses tying the 3-Ring Clover Cluster (gates 6, 7, 8) together!
      const c6 = this.gates[6].center;
      const c7 = this.gates[7].center;
      const c8 = this.gates[8].center;
      const cloverHub = new THREE.Vector3((c6.x + c7.x + c8.x) / 3, 0, (c6.z + c7.z + c8.z) / 3);
      cloverHub.y = gH(cloverHub.x, cloverHub.z) + 18;
      addPylon(cloverHub.x, cloverHub.z, cloverHub.y + 8, 0.78);
      for (const cg of [c6, c7, c8]) {
        const anchor = cg.clone();
        anchor.y -= this.gates[6].radius;
        addStrut(cloverHub, anchor, 0.42);
      }

      // Central Steel Lattice Mast for the 3-Ring Helical Corkscrew Ladder (gates 10, 11, 12)!
      const mastX = 525, mastZ = 165;
      const mastBase = gH(mastX, mastZ) - 0.5;
      const mastTop = this.gates[12].center.y + 10;
      addPylon(mastX, mastZ, mastTop, 1.45);
      // Horizontal ladder rungs spiraling up the central mast
      for (let ry = mastBase + 6; ry < mastTop - 2; ry += 5.0) {
        const ang = (ry - mastBase) * 0.22;
        const rung = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.42, 0.42), goldMat);
        rung.position.set(mastX, ry, mastZ);
        rung.rotation.y = ang;
        this.root.add(rung);
      }

      // Build the smooth closed-loop translucent flight-path ribbon weaving through every gate!
      const g = this.gates;
      const ribbonPts = [
        g[0].center.clone(),
        g[1].center.clone(),
        g[2].center.clone(),
        g[3].center.clone(),
        // Wide banked 180° Split-S hairpin curve behind the stacked tower
        new THREE.Vector3(548, gH(548, -32) + 42, -32),
        new THREE.Vector3(535, gH(535, 16) + 24, 16),
        g[4].center.clone(),
        g[5].center.clone(),
        g[6].center.clone(),
        // Wide outer bank of Clover Cluster between gates 6 -> 7 -> 8
        new THREE.Vector3(252, gH(252, 185) + 32, 185),
        g[7].center.clone(),
        new THREE.Vector3(292, gH(292, 245) + 28, 245),
        g[8].center.clone(),
        g[9].center.clone(),
        g[10].center.clone(),
        g[11].center.clone(),
        g[12].center.clone(),
        g[13].center.clone(),
        g[14].center.clone(),
        g[15].center.clone(),
        // Wide north turnaround curving gracefully back into Start/Finish Gate 0 (+X)!
        new THREE.Vector3(38, gH(38, -92) + 24, -92),
        new THREE.Vector3(16, gH(16, -26) + 20, -26)
      ];
      this._buildRibbon(ribbonPts);

      if (window.applyGlobalCelShading) {
        window.applyGlobalCelShading(this.root, { outlineWidth: 0.014, addCreases: false });
      }

      this._built = true;
      this.setActiveGate(0);
    }

    setActive(on) {
      this.active = Boolean(on);
      if (this.active && !this._built) {
        this.build();
      }
      this.root.visible = this.active;
      this.hasPrevPos = false;
    }

    setActiveGate(idx) {
      const n = this.gates.length;
      if (n === 0) return;
      this.activeGateIdx = ((idx % n) + n) % n;
      const nextIdx = (this.activeGateIdx + 1) % n;
      for (let i = 0; i < n; i++) {
        const gt = this.gates[i];
        if (i === this.activeGateIdx) {
          gt.ringMat.color.setHex(0x22c55e);
          gt.ringMat.emissive.setHex(0x16a34a);
          gt.haloMat.color.setHex(0x4ade80);
          gt.haloMat.opacity = 0.34;
        } else if (i === nextIdx) {
          gt.ringMat.color.setHex(0x38bdf8);
          gt.ringMat.emissive.setHex(0x0284c7);
          gt.haloMat.opacity = 0.08;
        } else {
          gt.ringMat.color.setHex(gt.kind === 'start' ? 0xfacc15 : 0xf97316);
          gt.ringMat.emissive.setHex(0x000000);
          gt.haloMat.opacity = 0.0;
        }
      }
    }

    getActiveGate() {
      return this.gates[this.activeGateIdx] || null;
    }

    getGateCount() {
      return this.gates.length;
    }

    /**
     * Returns a safe mid-air hover respawn transform cleanly aligned with the last passed gate!
     * If lastPassedGateIdx < 0 (before Gate 0), returns null (use starting helipad).
     */
    getRespawnTransform(lastPassedGateIdx) {
      if (lastPassedGateIdx === undefined || lastPassedGateIdx === null || lastPassedGateIdx < 0 || this.gates.length === 0) {
        return null;
      }
      const n = this.gates.length;
      const gt = this.gates[((lastPassedGateIdx % n) + n) % n];
      const nextGt = this.gates[(lastPassedGateIdx + 1) % n];
      // Hover slightly ahead of the last passed gate, aimed directly toward the next gate!
      const pos = gt.center.clone().addScaledVector(gt.normal, 7.5);
      const minY = this.getTerrainHeight(pos.x, pos.z) + 7.5;
      if (pos.y < minY) pos.y = minY;
      const toNext = new THREE.Vector3().subVectors(nextGt.center, pos);
      const yaw = Math.atan2(toNext.x, toNext.z);
      return { pos, yaw };
    }

    /**
     * Checks if the helicopter crossed through the active gate ring plane this frame.
     * Uses continuous segment-plane intersection so high-speed flight never tunnels!
     */
    checkGatePass(heliPos) {
      if (!this.active || this.gates.length === 0) return false;
      if (!this.hasPrevPos) {
        this.prevHeliPos.copy(heliPos);
        this.hasPrevPos = true;
        return false;
      }
      const gt = this.gates[this.activeGateIdx];
      const dPrev = new THREE.Vector3().subVectors(this.prevHeliPos, gt.center).dot(gt.normal);
      const dCurr = new THREE.Vector3().subVectors(heliPos, gt.center).dot(gt.normal);

      let passed = false;
      // Forward crossing through gate plane
      if (dPrev <= 1.2 && dCurr >= -0.4 && dCurr > dPrev - 0.05) {
        const denom = dCurr - dPrev;
        const t = Math.abs(denom) > 0.0001 ? THREE.MathUtils.clamp(-dPrev / denom, 0, 1) : 0.5;
        const hitPt = new THREE.Vector3().lerpVectors(this.prevHeliPos, heliPos, t);
        const radialDist = hitPt.distanceTo(gt.center);
        if (radialDist <= gt.radius * 1.12) {
          passed = true;
        }
      } else if (heliPos.distanceTo(gt.center) <= gt.radius * 0.72 && Math.abs(dCurr) <= 2.4) {
        // Generous fallback if hovering right inside the hoop center
        passed = true;
      }

      this.prevHeliPos.copy(heliPos);
      return passed;
    }

    /**
     * Checks helicopter collision with any obstacle pylon pole OR any ring torus rim!
     * Returns { hit: true, reason: 'PYLON STRIKE!' | 'RING STRIKE!' } or null.
     */
    checkObstacleCollision(heliPos, heliRadius = 1.75) {
      if (!this.active) return null;
      // 1. Pylon poles & central masts
      for (let i = 0; i < this.poles.length; i++) {
        const p = this.poles[i];
        if (heliPos.y < p.yBot || heliPos.y > p.yTop) continue;
        const dist = Math.hypot(heliPos.x - p.x, heliPos.z - p.z);
        if (dist < p.r + heliRadius) {
          return { hit: true, reason: 'PYLON STRIKE!' };
        }
      }
      // 2. Exact 3D torus rim collision on all 16 rings
      for (let i = 0; i < this.gates.length; i++) {
        const gt = this.gates[i];
        const dx = heliPos.x - gt.center.x;
        const dy = heliPos.y - gt.center.y;
        const dz = heliPos.z - gt.center.z;
        const distSq = dx * dx + dy * dy + dz * dz;
        const maxR = gt.radius + (gt.tubeRadius || RING_TUBE_RADIUS) + heliRadius + 0.5;
        if (distSq > maxR * maxR) continue;
        const axial = dx * gt.normal.x + dy * gt.normal.y + dz * gt.normal.z;
        const radial = Math.sqrt(Math.max(0, distSq - axial * axial));
        const tubeDist = Math.hypot(radial - gt.radius, axial);
        if (tubeDist < (gt.tubeRadius || RING_TUBE_RADIUS) + heliRadius * 0.85) {
          return { hit: true, reason: 'RING STRIKE!' };
        }
      }
      return null;
    }

    checkPoleCollision(heliPos, heliRadius = 1.75) {
      return Boolean(this.checkObstacleCollision(heliPos, heliRadius));
    }

    update(dt, timeSec) {
      if (!this.active) return;
      // Scroll translucent directional chevron ribbon smoothly forward along flight path!
      if (this.ribbonTex) {
        this.ribbonTex.offset.x = -(timeSec * 0.48) % 1;
      }
      // Pulse the active gate's inner emerald halo
      const gt = this.gates[this.activeGateIdx];
      if (gt && gt.haloMat) {
        gt.haloMat.opacity = 0.22 + Math.sin(timeSec * 6.5) * 0.14;
      }
    }
  }

  window.ObstacleCourse = ObstacleCourse;
})();
