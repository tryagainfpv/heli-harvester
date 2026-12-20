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
      // Shared reusable geometries & materials (zero allocation / zero shader compile stalls during build & stack sync!)
      this._crateGeo = new THREE.BoxGeometry(CRATE_W, CRATE_H, CRATE_D);
      this._frameGeo = new THREE.BoxGeometry(CRATE_W + 0.14, 0.24, CRATE_D + 0.14);
      this._bandGeo = new THREE.BoxGeometry(CRATE_W + 0.08, 0.34, CRATE_D + 0.08);
      this._plinthGeo = new THREE.CylinderGeometry(7.2, 8.0, 2.2, 16);
      this._outerRingGeo = new THREE.RingGeometry(5.6, 6.8, 28);
      this._bullRingGeo = new THREE.RingGeometry(1.6, 2.3, 24);
      this._rulerGeo = new THREE.CylinderGeometry(0.24, 0.28, 36, 6);
      this._tickGeo = new THREE.BoxGeometry(1.5, 0.25, 0.25);
      this._deckGeo = new THREE.BoxGeometry(7.2, 0.8, 7.2);
      this._stRingGeo = new THREE.RingGeometry(2.3, 2.9, 24);

      this._rimMat = new THREE.MeshToonMaterial({ color: 0x1e293b });
      this._concreteMat = new THREE.MeshToonMaterial({ color: 0x64748b });
      this._deckMat = new THREE.MeshToonMaterial({ color: 0x334155 });
      this._poleMat = new THREE.MeshToonMaterial({ color: 0xe2e8f0 });
      this._tickMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
      this._stRingMat = new THREE.MeshBasicMaterial({ color: 0x22ff66, side: THREE.DoubleSide });
      this._slotMats = SLOT_COLORS.map((pal) => {
        const altCol = new THREE.Color(pal.hex);
        altCol.offsetHSL(0, -0.05, 0.08);
        return {
          body0: new THREE.MeshToonMaterial({ color: pal.hex }),
          body1: new THREE.MeshToonMaterial({ color: altCol }),
          stripe: new THREE.MeshBasicMaterial({ color: pal.accent }),
          outerRing: new THREE.MeshBasicMaterial({ color: pal.hex, side: THREE.DoubleSide }),
          bullRing: new THREE.MeshBasicMaterial({ color: pal.accent, side: THREE.DoubleSide })
        };
      });
      this._signSpriteCache = [];
    }

    static get CRATE_H() {
      return CRATE_H;
    }

    createCrateMesh(slotIdx = 0, shadeIdx = 0) {
      const sIdx = ((slotIdx % 4) + 4) % 4;
      const mats = this._slotMats[sIdx];
      const g = new THREE.Group();

      const body = new THREE.Mesh(this._crateGeo, shadeIdx % 2 === 1 ? mats.body1 : mats.body0);
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);

      const topRim = new THREE.Mesh(this._frameGeo, this._rimMat);
      topRim.position.y = CRATE_H * 0.5 - 0.1;
      const botRim = new THREE.Mesh(this._frameGeo, this._rimMat);
      botRim.position.y = -CRATE_H * 0.5 + 0.1;
      g.add(topRim, botRim);

      const band = new THREE.Mesh(this._bandGeo, mats.stripe);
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

      for (let i = 0; i < count; i++) {
        const pal = SLOT_COLORS[i];
        const mats = this._slotMats[i];
        const pz = zPositions[i];
        const gY = this.getTerrainHeight(padX, pz);
        const surfaceY = gY + 1.0;

        // Elevated flat concrete stacking plinth (zero terrain tilt!)
        const plinth = new THREE.Mesh(this._plinthGeo, this._concreteMat);
        plinth.position.set(padX, surfaceY - 1.1, pz);
        plinth.receiveShadow = true;
        this.root.add(plinth);

        // Color-coded outer ring + crisp bullseye center
        const outerRing = new THREE.Mesh(this._outerRingGeo, mats.outerRing);
        outerRing.rotation.x = -Math.PI / 2;
        outerRing.position.set(padX, surfaceY + 0.05, pz);
        this.root.add(outerRing);

        const bullRing = new THREE.Mesh(this._bullRingGeo, mats.bullRing);
        bullRing.rotation.x = -Math.PI / 2;
        bullRing.position.set(padX, surfaceY + 0.07, pz);
        this.root.add(bullRing);

        // Vertical Height Ruler Pillar (0m .. 35m) beside pad so players see tower height live!
        const rulerX = padX + 9.2;
        const ruler = new THREE.Mesh(this._rulerGeo, this._poleMat);
        ruler.position.set(rulerX, surfaceY + 18, pz);
        this.root.add(ruler);
        for (let h = 5; h <= 35; h += 5) {
          const tick = new THREE.Mesh(this._tickGeo, this._tickMat);
          tick.position.set(rulerX - 0.65, surfaceY + h, pz);
          this.root.add(tick);
        }

        // Pad sign (cached so rematches never recreate canvas textures)
        if (!this._signSpriteCache[i]) {
          this._signSpriteCache[i] = this._makeSignSprite(`PAD ${i + 1}`, pal.css);
        }
        const sign = this._signSpriteCache[i];
        sign.position.set(rulerX, surfaceY + 38.5, pz);
        this.root.add(sign);

        // Dedicated Cargo Staging Deck 26m west of pad
        const stY = this.getTerrainHeight(stageX, pz) + 0.4;
        const deck = new THREE.Mesh(this._deckGeo, this._deckMat);
        deck.position.set(stageX, stY - 0.4, pz);
        deck.receiveShadow = true;
        this.root.add(deck);

        const stRing = new THREE.Mesh(this._stRingGeo, this._stRingMat);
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
      if (stepOffset > 2.65 || padOffset > 6.2) {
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

      // 2. Dropped too hard (> 22.0 m/s, ~12m / 40ft drop!) OR unstable overhang -> TOPPLE!
      const tooHard = impactSpd > 22.0;
      const unstableOverhang = pad.stack.length >= 2 && (padOffset > 3.15 || stepOffset > 2.15);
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

    /**
     * Resolves live physical contact between a rope-carried crate and an existing tower stack:
     * - Lowering gently onto the top of the stack lets the crate REST cleanly on top until released!
     * - Gently bumping the side rests against the stack wall without knocking it over.
     * - Slamming into the side with enough force (sideSpd > 8.5 m/s) knocks over the hit crate & everything above it!
     */
    resolveCarriedCrateCollision(slotIdx, cratePos, hookPos, hookVel) {
      const pad = this.getPad(slotIdx);
      if (!pad || !cratePos || !hookPos || !hookVel) return { restingOnTop: false, toppledCount: 0 };

      const halfH = CRATE_H * 0.5;
      const halfW = CRATE_W * 0.5;
      const topTarget = this.getTopTargetPos(slotIdx);

      // 1. Resting cleanly on top of the pad or top crate when lowering the rope!
      const dxTop = cratePos.x - topTarget.x;
      const dzTop = cratePos.z - topTarget.z;
      const distTop = Math.hypot(dxTop, dzTop);
      const topSupportY = pad.stack.length === 0 ? pad.surfaceY + halfH : pad.stack[pad.stack.length - 1].y + CRATE_H;

      if (distTop <= CRATE_W * 0.85 && cratePos.y <= topSupportY + 0.12 && cratePos.y >= topSupportY - 1.35) {
        const dyLift = topSupportY - cratePos.y;
        if (dyLift > 0) {
          hookPos.y += dyLift;
          cratePos.y = topSupportY;
        }
        if (hookVel.y < 0) hookVel.y = 0;
        // Gentle surface friction so the crate settles nicely on top of the stack before release!
        hookVel.x *= 0.82;
        hookVel.z *= 0.82;
        return { restingOnTop: true, toppledCount: 0 };
      }

      // 2. Side collision with existing crates in the stack
      if (pad.stack.length === 0) return { restingOnTop: false, toppledCount: 0 };
      const minSideDist = CRATE_W * 0.94;
      for (let idx = pad.stack.length - 1; idx >= 0; idx--) {
        const c = pad.stack[idx];
        // Vertically overlapping this crate (below the top resting band)
        if (Math.abs(cratePos.y - c.y) < CRATE_H * 0.82) {
          const dx = cratePos.x - c.x;
          const dz = cratePos.z - c.z;
          const dist = Math.hypot(dx, dz);
          if (dist < minSideDist) {
            const nx = dist > 0.001 ? dx / dist : 1;
            const nz = dist > 0.001 ? dz / dist : 0;
            // Speed directed INTO the side of the stack
            const inwardSpd = -(hookVel.x * nx + hookVel.z * nz);
            const totalHorizSpd = Math.hypot(hookVel.x, hookVel.z);

            if (inwardSpd > 7.5 || totalHorizSpd > 9.5) {
              // Hard side slam! Knock over this crate and everything stacked above it!
              const toppledCount = pad.stack.length - idx;
              for (let k = pad.stack.length - 1; k >= idx; k--) {
                const popped = pad.stack.pop();
                if (popped) {
                  if (popped.mesh && popped.mesh.parent) popped.mesh.parent.remove(popped.mesh);
                  this._spawnTumblingCrate(
                    slotIdx,
                    new THREE.Vector3(popped.x, popped.y, popped.z),
                    -nx * (4.5 + (k - idx) * 1.1) + (Math.random() - 0.5) * 2.0,
                    2.4 + (k - idx) * 0.65,
                    -nz * (4.5 + (k - idx) * 1.1) + (Math.random() - 0.5) * 2.0,
                    popped.shadeIdx
                  );
                }
              }
              // Deflect the swinging crate slightly
              hookVel.x *= 0.45;
              hookVel.z *= 0.45;
              return {
                restingOnTop: false,
                toppledCount,
                height: pad.stack.length,
                peak: pad.peak,
                stackData: this.serializeStack(slotIdx)
              };
            } else {
              // Gentle side contact: simply push out and rest smoothly against the stack!
              const push = minSideDist - dist + 0.04;
              hookPos.x += nx * push;
              hookPos.z += nz * push;
              if (inwardSpd > 0) {
                hookVel.x += nx * inwardSpd;
                hookVel.z += nz * inwardSpd;
              }
              hookVel.x *= 0.86;
              hookVel.z *= 0.86;
              return { restingOnTop: false, toppledCount: 0, restingAgainstSide: true };
            }
          }
        }
      }
      return { restingOnTop: false, toppledCount: 0 };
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
