(function () {
  const CRATE_W = 3.2;
  const CRATE_H = 2.2;
  const CRATE_D = 3.2;
  const SLOT_COLORS = [
    { name: 'RED',     hex: 0xdc2626, accent: 0xfef08a, css: '#ef4444' },
    { name: 'BLUE',    hex: 0x2563eb, accent: 0xbae6fd, css: '#3b82f6' },
    { name: 'GOLD',    hex: 0xd97706, accent: 0xfef9c3, css: '#f59e0b' },
    { name: 'EMERALD', hex: 0x16a34a, accent: 0xbbf7d0, css: '#22c55e' }
  ];

  class TowerStackArena {
    constructor(scene, getTerrainHeight) {
      this.scene = scene;
      this.getTerrainHeight = getTerrainHeight || (() => 0);
      this.root = new THREE.Group();
      this.root.name = 'tower_stack_root';
      this.root.visible = false;
      this.scene.add(this.root);

      this.active = false;
      this.pads = []; // 4 per-slot pad records
      this.tumblingCrates = []; // Visual debris when a stack topples or misses
      this._crateGeo = new THREE.BoxGeometry(CRATE_W, CRATE_H, CRATE_D);
      this._frameGeo = new THREE.BoxGeometry(CRATE_W + 0.14, 0.24, CRATE_D + 0.14);
    }

    static get CRATE_H() {
      return CRATE_H;
    }

    createCrateMesh(slotIdx = 0, shadeIdx = 0) {
      const palette = SLOT_COLORS[((slotIdx % 4) + 4) % 4];
      const g = new THREE.Group();
      const baseCol = new THREE.Color(palette.hex);
      if (shadeIdx % 2 === 1) baseCol.offsetHSL(0, -0.05, 0.08);
      const bodyMat = new THREE.MeshToonMaterial({ color: baseCol });
      const rimMat = new THREE.MeshToonMaterial({ color: 0x1e293b });
      const stripeMat = new THREE.MeshBasicMaterial({ color: palette.accent });

      const body = new THREE.Mesh(this._crateGeo, bodyMat);
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);

      const topRim = new THREE.Mesh(this._frameGeo, rimMat);
      topRim.position.y = CRATE_H * 0.5 - 0.1;
      const botRim = new THREE.Mesh(this._frameGeo, rimMat);
      botRim.position.y = -CRATE_H * 0.5 + 0.1;
      g.add(topRim, botRim);

      const band = new THREE.Mesh(new THREE.BoxGeometry(CRATE_W + 0.08, 0.34, CRATE_D + 0.08), stripeMat);
      g.add(band);
      return g;
    }

    _makeSignSprite(text, borderCss) {
      const c = document.createElement('canvas');
      c.width = 192;
      c.height = 64;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = borderCss;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.roundRect(5, 5, 182, 54, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 28px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 96, 33);
      const tex = new THREE.CanvasTexture(c);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
      sp.scale.set(7.2, 2.4, 1);
      return sp;
    }

    build(playerCount = 4) {
      this.clear();
      const count = Math.max(1, Math.min(4, playerCount || 4));
      const padX = 88;
      const stageX = 62;
      const zPositions = [-54, -18, 18, 54];
      const concreteMat = new THREE.MeshToonMaterial({ color: 0x64748b });
      const deckMat = new THREE.MeshToonMaterial({ color: 0x334155 });
      const poleMat = new THREE.MeshToonMaterial({ color: 0xe2e8f0 });
      const tickMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

      for (let i = 0; i < count; i++) {
        const pal = SLOT_COLORS[i];
        const pz = zPositions[i];
        const gY = this.getTerrainHeight(padX, pz);
        const surfaceY = gY + 1.0;

        // Elevated flat concrete stacking plinth (zero terrain tilt!)
        const plinth = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 8.0, 2.2, 16), concreteMat);
        plinth.position.set(padX, surfaceY - 1.1, pz);
        plinth.receiveShadow = true;
        this.root.add(plinth);

        // Color-coded outer ring + crisp bullseye center
        const outerRing = new THREE.Mesh(
          new THREE.RingGeometry(5.6, 6.8, 28),
          new THREE.MeshBasicMaterial({ color: pal.hex, side: THREE.DoubleSide })
        );
        outerRing.rotation.x = -Math.PI / 2;
        outerRing.position.set(padX, surfaceY + 0.05, pz);
        this.root.add(outerRing);

        const bullRing = new THREE.Mesh(
          new THREE.RingGeometry(1.6, 2.3, 24),
          new THREE.MeshBasicMaterial({ color: pal.accent, side: THREE.DoubleSide })
        );
        bullRing.rotation.x = -Math.PI / 2;
        bullRing.position.set(padX, surfaceY + 0.07, pz);
        this.root.add(bullRing);

        // Vertical Height Ruler Pillar (0m .. 35m) beside pad so players see tower height live!
        const rulerX = padX + 9.2;
        const ruler = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 36, 6), poleMat);
        ruler.position.set(rulerX, surfaceY + 18, pz);
        this.root.add(ruler);
        for (let h = 5; h <= 35; h += 5) {
          const tick = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.25, 0.25), tickMat);
          tick.position.set(rulerX - 0.65, surfaceY + h, pz);
          this.root.add(tick);
        }

        // Pad sign
        const sign = this._makeSignSprite(`PAD ${i + 1}`, pal.css);
        sign.position.set(rulerX, surfaceY + 38.5, pz);
        this.root.add(sign);

        // Dedicated Cargo Staging Deck 26m west of pad
        const stY = this.getTerrainHeight(stageX, pz) + 0.4;
        const deck = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.8, 7.2), deckMat);
        deck.position.set(stageX, stY - 0.4, pz);
        deck.receiveShadow = true;
        this.root.add(deck);

        const stRing = new THREE.Mesh(
          new THREE.RingGeometry(2.3, 2.9, 24),
          new THREE.MeshBasicMaterial({ color: 0x22ff66, side: THREE.DoubleSide })
        );
        stRing.rotation.x = -Math.PI / 2;
        stRing.position.set(stageX, stY + 0.06, pz);
        this.root.add(stRing);

        const stackGroup = new THREE.Group();
        this.root.add(stackGroup);

        const padRec = {
          slotIdx: i,
          x: padX,
          z: pz,
          surfaceY,
          stageX,
          stageZ: pz,
          stageY: stY,
          stackGroup,
          stack: [], // [{ x, y, z, shadeIdx, mesh }]
          peak: 0,
          stagedCrate: null
        };
        this.pads.push(padRec);
        this.spawnStagedCrate(i);
      }

      if (window.applyGlobalCelShading) {
        window.applyGlobalCelShading(this.root, { outlineWidth: 0.014, addCreases: false });
      }
      this.active = true;
      this.root.visible = true;
    }

    spawnStagedCrate(slotIdx) {
      const pad = this.pads[slotIdx];
      if (!pad) return null;
      if (pad.stagedCrate && pad.stagedCrate.mesh && pad.stagedCrate.mesh.parent) {
        pad.stagedCrate.mesh.parent.remove(pad.stagedCrate.mesh);
      }
      const mesh = this.createCrateMesh(slotIdx, pad.stack.length);
      mesh.position.set(pad.stageX, pad.stageY + CRATE_H * 0.5, pad.stageZ);
      this.root.add(mesh);
      pad.stagedCrate = {
        x: pad.stageX,
        y: pad.stageY + CRATE_H * 0.5,
        z: pad.stageZ,
        mesh,
        pickedUp: false
      };
      return pad.stagedCrate;
    }

    takeStagedCrate(slotIdx) {
      const pad = this.pads[slotIdx];
      if (!pad || !pad.stagedCrate || pad.stagedCrate.pickedUp) return null;
      pad.stagedCrate.pickedUp = true;
      if (pad.stagedCrate.mesh && pad.stagedCrate.mesh.parent) {
        pad.stagedCrate.mesh.parent.remove(pad.stagedCrate.mesh);
      }
      // Immediately restage the next crate on the deck after a short visual beat!
      setTimeout(() => {
        if (this.active && this.pads[slotIdx]) {
          this.spawnStagedCrate(slotIdx);
        }
      }, 900);
      return this.createCrateMesh(slotIdx, pad.stack.length);
    }

    getPad(slotIdx) {
      return this.pads[slotIdx] || this.pads[0] || null;
    }

    getTopTargetPos(slotIdx) {
      const pad = this.getPad(slotIdx);
      if (!pad) return new THREE.Vector3(88, 2, 0);
      if (pad.stack.length === 0) {
        return new THREE.Vector3(pad.x, pad.surfaceY + CRATE_H * 0.5, pad.z);
      }
      const top = pad.stack[pad.stack.length - 1];
      return new THREE.Vector3(top.x, top.y + CRATE_H, top.z);
    }

    _spawnTumblingCrate(slotIdx, pos, vx, vy, vz, shadeIdx = 0) {
      const mesh = this.createCrateMesh(slotIdx, shadeIdx);
      mesh.position.copy(pos);
      this.root.add(mesh);
      this.tumblingCrates.push({
        mesh,
        vx,
        vy,
        vz,
        rx: (Math.random() - 0.5) * 4.5,
        rz: (Math.random() - 0.5) * 4.5,
        life: 3.0
      });
    }

    /**
     * Evaluates a crate landing on slotIdx's pad/tower.
     * Returns { stacked, perfect, toppledCount, height, peak, stackData }
     */
    tryLandCrate(slotIdx, wx, wy, wz, impactSpd) {
      const pad = this.getPad(slotIdx);
      if (!pad) return { stacked: false, perfect: false, toppledCount: 0, height: 0, peak: 0, stackData: [] };

      const target = this.getTopTargetPos(slotIdx);
      const dx = wx - target.x;
      const dz = wz - target.z;
      const stepOffset = Math.hypot(dx, dz);
      const padOffset = Math.hypot(wx - pad.x, wz - pad.z);

      // 1. Missed the top crate completely
      if (stepOffset > 2.25 || padOffset > 5.8) {
        this._spawnTumblingCrate(slotIdx, new THREE.Vector3(wx, wy, wz), dx * 1.4, 2.5, dz * 1.4, pad.stack.length);
        return {
          stacked: false,
          perfect: false,
          toppledCount: 0,
          reason: 'miss',
          height: pad.stack.length,
          peak: pad.peak,
          stackData: this.serializeStack(slotIdx)
        };
      }

      // 2. Dropped too hard (> 14 m/s) OR unstable overhang -> TOPPLE!
      const tooHard = impactSpd > 14.0;
      const unstableOverhang = pad.stack.length >= 2 && (padOffset > 2.55 || stepOffset > 1.78);
      if (tooHard || unstableOverhang) {
        this._spawnTumblingCrate(slotIdx, new THREE.Vector3(wx, wy, wz), dx * 2.2 + 2.0, 3.2, dz * 2.2, pad.stack.length);
        const dropCnt = Math.min(pad.stack.length, tooHard ? 2 : Math.min(3, Math.ceil(pad.stack.length * 0.45)));
        for (let k = 0; k < dropCnt; k++) {
          const popped = pad.stack.pop();
          if (popped) {
            if (popped.mesh && popped.mesh.parent) popped.mesh.parent.remove(popped.mesh);
            const ang = (k / Math.max(1, dropCnt)) * Math.PI * 2 + Math.random();
            this._spawnTumblingCrate(
              slotIdx,
              new THREE.Vector3(popped.x, popped.y, popped.z),
              Math.cos(ang) * 5.2,
              2.8 + k * 0.8,
              Math.sin(ang) * 5.2,
              popped.shadeIdx
            );
          }
        }
        return {
          stacked: false,
          perfect: false,
          toppledCount: dropCnt,
          reason: tooHard ? 'hard' : 'overhang',
          height: pad.stack.length,
          peak: pad.peak,
          stackData: this.serializeStack(slotIdx)
        };
      }

      // 3. Clean Stack! Snap gently on near-perfect placement, or preserve slight wobble offset
      const perfect = stepOffset <= 0.95;
      const placeX = perfect ? target.x : target.x + dx * 0.72;
      const placeZ = perfect ? target.z : target.z + dz * 0.72;
      const placeY = pad.surfaceY + CRATE_H * 0.5 + pad.stack.length * CRATE_H;
      const shadeIdx = pad.stack.length;
      const mesh = this.createCrateMesh(slotIdx, shadeIdx);
      mesh.position.set(placeX, placeY, placeZ);
      pad.stackGroup.add(mesh);
      pad.stack.push({ x: placeX, y: placeY, z: placeZ, shadeIdx, mesh });
      if (pad.stack.length > pad.peak) pad.peak = pad.stack.length;

      return {
        stacked: true,
        perfect,
        toppledCount: 0,
        height: pad.stack.length,
        peak: pad.peak,
        stackData: this.serializeStack(slotIdx)
      };
    }

    serializeStack(slotIdx) {
      const pad = this.pads[slotIdx];
      if (!pad) return [];
      return pad.stack.map((c) => ({
        x: +c.x.toFixed(2),
        y: +c.y.toFixed(2),
        z: +c.z.toFixed(2),
        s: c.shadeIdx
      }));
    }

    applySlotStack(slotIdx, stackData, peak = 0) {
      const pad = this.pads[slotIdx];
      if (!pad) return;
      while (pad.stackGroup.children.length > 0) {
        pad.stackGroup.remove(pad.stackGroup.children[0]);
      }
      pad.stack = [];
      for (const item of (stackData || [])) {
        const mesh = this.createCrateMesh(slotIdx, item.s || 0);
        mesh.position.set(item.x, item.y, item.z);
        pad.stackGroup.add(mesh);
        pad.stack.push({ x: item.x, y: item.y, z: item.z, shadeIdx: item.s || 0, mesh });
      }
      pad.peak = Math.max(pad.peak || 0, peak || pad.stack.length);
    }

    update(dt) {
      if (!this.active) return;
      for (let i = this.tumblingCrates.length - 1; i >= 0; i--) {
        const tc = this.tumblingCrates[i];
        tc.life -= dt;
        tc.vy -= 19.6 * dt;
        tc.mesh.position.x += tc.vx * dt;
        tc.mesh.position.y += tc.vy * dt;
        tc.mesh.position.z += tc.vz * dt;
        tc.mesh.rotation.x += tc.rx * dt;
        tc.mesh.rotation.z += tc.rz * dt;
        const gy = this.getTerrainHeight(tc.mesh.position.x, tc.mesh.position.z) + CRATE_H * 0.45;
        if (tc.mesh.position.y < gy) {
          tc.mesh.position.y = gy;
          tc.vy = Math.abs(tc.vy) * 0.25;
          tc.vx *= 0.65;
          tc.vz *= 0.65;
        }
        if (tc.life <= 0) {
          if (tc.mesh.parent) tc.mesh.parent.remove(tc.mesh);
          this.tumblingCrates.splice(i, 1);
        }
      }
    }

    clear() {
      this.active = false;
      this.root.visible = false;
      this.pads = [];
      this.tumblingCrates = [];
      while (this.root.children.length > 0) {
        this.root.remove(this.root.children[0]);
      }
    }
  }

  window.TowerStackArena = TowerStackArena;
})();
