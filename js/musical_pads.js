(function () {
  const ARENA_X = 260;
  const ARENA_Z = 0;
  const ARENA_Y = 3.5;
  const ARENA_FLAT_RADIUS = 216;
  const NFZ_RADIUS = 128;
  const NFZ_HEIGHT = 175;
  const PAD_RING_RADIUS = 58;
  const PAD_RADIUS = 7.5;
  const START_RING_RADIUS = 184;

  const SLOT_COLORS = [
    { name: 'RED',     hex: 0xef4444, css: '#ef4444' },
    { name: 'BLUE',    hex: 0x3b82f6, css: '#3b82f6' },
    { name: 'GOLD',    hex: 0xf59e0b, css: '#f59e0b' },
    { name: 'EMERALD', hex: 0x22c55e, css: '#22c55e' }
  ];

  function createNfzStripeTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(220, 38, 38, 0.16)';
    ctx.fillRect(0, 0, 512, 512);
    // Bold diagonal aviation hazard stripes + horizontal altitude bands
    ctx.strokeStyle = 'rgba(248, 113, 113, 0.42)';
    ctx.lineWidth = 22;
    for (let x = -512; x < 1024; x += 96) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 512, 512);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(254, 202, 202, 0.28)';
    for (let y = 32; y < 512; y += 128) {
      ctx.fillRect(0, y, 512, 10);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(16, 3);
    return tex;
  }

  function createHelipadDeckTexture(labelText, ringHexCss) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle concrete radial seam lines
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.lineWidth = 4;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(256, 256);
      ctx.lineTo(256 + Math.cos(a) * 256, 256 + Math.sin(a) * 256);
      ctx.stroke();
    }

    // Outer painted safety ring
    ctx.strokeStyle = ringHexCss || '#facc15';
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.arc(256, 256, 218, 0, Math.PI * 2);
    ctx.stroke();

    // Inner dashed taxi circle
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
    ctx.lineWidth = 8;
    ctx.setLineDash([22, 16]);
    ctx.beginPath();
    ctx.arc(256, 256, 174, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Crisp aviation "H"
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(184, 152, 34, 208);
    ctx.fillRect(294, 152, 34, 208);
    ctx.fillRect(184, 238, 144, 34);

    if (labelText) {
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 34px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labelText, 256, 405);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    return tex;
  }

  function createNameplateSprite(text, bgCss, borderCss) {
    const c = document.createElement('canvas');
    c.width = 320;
    c.height = 84;
    const ctx = c.getContext('2d');
    ctx.fillStyle = bgCss || 'rgba(15, 23, 42, 0.92)';
    ctx.strokeStyle = borderCss || '#22c55e';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(6, 6, 308, 72, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 28px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 160, 44);
    const tex = new THREE.CanvasTexture(c);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(11.5, 3.0, 1);
    sp.renderOrder = 25;
    return sp;
  }

  class MusicalPadsArena {
    constructor(scene, getTerrainHeight) {
      this.scene = scene;
      this.getTerrainHeight = getTerrainHeight || (() => ARENA_Y);
      this.root = new THREE.Group();
      this.root.name = 'musical_pads_root';
      this.root.visible = false;
      this.scene.add(this.root);

      this.active = false;
      this.nfzActive = true;
      this.nfzFlashTimer = 0;
      this.pads = [];
      this.startPads = [];
      this._nfzWall = null;
      this._nfzGroundRing = null;
      this._nfzTopRing = null;
      this._nfzStripeTex = createNfzStripeTexture();
      this._padDeckTex = createHelipadDeckTexture('', '#facc15');
    }

    static get CONFIG() {
      return {
        x: ARENA_X,
        z: ARENA_Z,
        y: ARENA_Y,
        flatRadius: ARENA_FLAT_RADIUS,
        nfzRadius: NFZ_RADIUS,
        padRadius: PAD_RADIUS,
        startRingRadius: START_RING_RADIUS,
        fixedSeed: 20261216
      };
    }

    build(padCount = 3) {
      this.clear();
      const count = Math.max(1, Math.min(4, padCount || 1));
      const baseY = this.getTerrainHeight(ARENA_X, ARENA_Z);

      // 1. Leveled Arena Ground Apron (subtle packed gravel/turf circle inside clearing)
      const apron = new THREE.Mesh(
        new THREE.CircleGeometry(ARENA_FLAT_RADIUS - 8, 96),
        new THREE.MeshToonMaterial({ color: 0x475569 })
      );
      apron.rotation.x = -Math.PI / 2;
      apron.position.set(ARENA_X, baseY + 0.14, ARENA_Z);
      apron.receiveShadow = true;
      this.root.add(apron);

      const innerTurf = new THREE.Mesh(
        new THREE.CircleGeometry(NFZ_RADIUS - 0.8, 96),
        new THREE.MeshToonMaterial({ color: 0x3f6212 })
      );
      innerTurf.rotation.x = -Math.PI / 2;
      innerTurf.position.set(ARENA_X, baseY + 0.18, ARENA_Z);
      innerTurf.receiveShadow = true;
      this.root.add(innerTurf);

      // Center decorative compass ring
      const centerMark = new THREE.Mesh(
        new THREE.RingGeometry(4.5, 5.8, 32),
        new THREE.MeshBasicMaterial({ color: 0x94a3b8, side: THREE.DoubleSide, transparent: true, opacity: 0.45 })
      );
      centerMark.rotation.x = -Math.PI / 2;
      centerMark.position.set(ARENA_X, baseY + 0.21, ARENA_Z);
      this.root.add(centerMark);

      // 2. Full-height No-Fly Zone Cylinder (blocks entry at ALL altitudes while music plays!)
      const nfzGeo = new THREE.CylinderGeometry(NFZ_RADIUS, NFZ_RADIUS, NFZ_HEIGHT, 96, 1, true);
      const nfzMat = new THREE.MeshBasicMaterial({
        map: this._nfzStripeTex,
        color: 0xff3b3b,
        transparent: true,
        opacity: 0.52,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      this._nfzWall = new THREE.Mesh(nfzGeo, nfzMat);
      this._nfzWall.position.set(ARENA_X, baseY + NFZ_HEIGHT * 0.5, ARENA_Z);
      this._nfzWall.renderOrder = 10;
      this.root.add(this._nfzWall);

      this._nfzGroundRing = new THREE.Mesh(
        new THREE.RingGeometry(NFZ_RADIUS - 1.8, NFZ_RADIUS + 1.8, 96),
        new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.95 })
      );
      this._nfzGroundRing.rotation.x = -Math.PI / 2;
      this._nfzGroundRing.position.set(ARENA_X, baseY + 0.14, ARENA_Z);
      this.root.add(this._nfzGroundRing);

      this._nfzTopRing = new THREE.Mesh(
        new THREE.TorusGeometry(NFZ_RADIUS, 1.15, 10, 96),
        new THREE.MeshBasicMaterial({ color: 0xf87171, transparent: true, opacity: 0.85 })
      );
      this._nfzTopRing.rotation.x = Math.PI / 2;
      this._nfzTopRing.position.set(ARENA_X, baseY + 28, ARENA_Z);
      this.root.add(this._nfzTopRing);

      // 3. Helipads arranged evenly in a circle inside the NFZ (or dead-center when only 1 pad remains!)
      const plinthMat = new THREE.MeshToonMaterial({ color: 0x1e293b });
      const padRingRadius = count === 1 ? 0 : (count === 2 ? 48 : PAD_RING_RADIUS);

      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 - Math.PI / 2;
        const px = ARENA_X + Math.cos(ang) * padRingRadius;
        const pz = ARENA_Z + Math.sin(ang) * padRingRadius;
        const py = baseY + 0.25;

        const padGroup = new THREE.Group();
        padGroup.position.set(px, py, pz);

        // Raised concrete helipad base
        const baseMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(PAD_RADIUS, PAD_RADIUS + 0.7, 0.5, 32),
          plinthMat
        );
        baseMesh.position.y = -0.25;
        baseMesh.receiveShadow = true;
        padGroup.add(baseMesh);

        // Top deck with crisp "H" marking
        const deck = new THREE.Mesh(
          new THREE.CircleGeometry(PAD_RADIUS - 0.15, 32),
          new THREE.MeshToonMaterial({ map: this._padDeckTex })
        );
        deck.rotation.x = -Math.PI / 2;
        deck.position.y = 0.02;
        deck.receiveShadow = true;
        padGroup.add(deck);

        // Dynamic status perimeter glow ring (Amber = Standby, Neon Green = Open, Red = Claimed)
        const glowRingMat = new THREE.MeshBasicMaterial({
          color: 0xf59e0b,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.92
        });
        const glowRing = new THREE.Mesh(
          new THREE.RingGeometry(PAD_RADIUS - 0.3, PAD_RADIUS + 1.1, 36),
          glowRingMat
        );
        glowRing.rotation.x = -Math.PI / 2;
        glowRing.position.y = 0.06;
        padGroup.add(glowRing);

        // Tall vertical light beacon column (lights up bright green when music stops!)
        const beaconMat = new THREE.MeshBasicMaterial({
          color: 0x22c55e,
          transparent: true,
          opacity: 0.0,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        const beacon = new THREE.Mesh(
          new THREE.CylinderGeometry(PAD_RADIUS * 0.72, PAD_RADIUS * 0.88, 34, 24, 1, true),
          beaconMat
        );
        beacon.position.y = 17;
        beacon.renderOrder = 8;
        padGroup.add(beacon);

        const labelSprite = createNameplateSprite(`PAD ${i + 1}`, 'rgba(15, 23, 42, 0.88)', '#f59e0b');
        labelSprite.position.set(0, 7.2, 0);
        padGroup.add(labelSprite);

        this.root.add(padGroup);
        this.pads.push({
          index: i,
          x: px,
          y: py,
          z: pz,
          group: padGroup,
          glowRingMat,
          beaconMat,
          beacon,
          labelSprite,
          state: 'standby',
          ownerId: null,
          ownerName: ''
        });
      }

      // 4. Four dedicated outer starting helipads spaced evenly around the NFZ perimeter (facing inward!)
      for (let s = 0; s < 4; s++) {
        const ang = (s / 4) * Math.PI * 2 + Math.PI * 0.25;
        const sx = ARENA_X + Math.cos(ang) * START_RING_RADIUS;
        const sz = ARENA_Z + Math.sin(ang) * START_RING_RADIUS;
        const sy = this.getTerrainHeight(sx, sz);
        const pal = SLOT_COLORS[s];

        const startBase = new THREE.Mesh(
          new THREE.CylinderGeometry(6.8, 7.5, 0.45, 24),
          plinthMat
        );
        startBase.position.set(sx, sy + 0.12, sz);
        startBase.receiveShadow = true;
        this.root.add(startBase);

        const startRing = new THREE.Mesh(
          new THREE.RingGeometry(5.3, 6.5, 28),
          new THREE.MeshBasicMaterial({ color: pal.hex, side: THREE.DoubleSide })
        );
        startRing.rotation.x = -Math.PI / 2;
        startRing.position.set(sx, sy + 0.37, sz);
        this.root.add(startRing);

        // Face inward toward (ARENA_X, ARENA_Z)
        const yawInward = Math.atan2(ARENA_X - sx, ARENA_Z - sz);
        this.startPads.push({
          slot: s,
          x: sx,
          y: sy + 0.36,
          z: sz,
          yaw: yawInward
        });
      }

      this.active = true;
      this.root.visible = true;
      this.setNfzActive(true);
    }

    getStartTransform(slotIdx = 0) {
      const idx = ((slotIdx % 4) + 4) % 4;
      const sp = this.startPads[idx];
      if (!sp) {
        return { pos: new THREE.Vector3(ARENA_X + START_RING_RADIUS, ARENA_Y + 1.5, ARENA_Z), yaw: -Math.PI / 2 };
      }
      return {
        pos: new THREE.Vector3(sp.x, sp.y + 1.24, sp.z),
        yaw: sp.yaw
      };
    }

    setNfzActive(active) {
      const wasActive = this.nfzActive;
      this.nfzActive = Boolean(active);
      if (wasActive && !this.nfzActive) {
        this.nfzFlashTimer = 0.55;
      }
      if (this._nfzWall) this._nfzWall.visible = this.nfzActive;
      if (this._nfzTopRing) this._nfzTopRing.visible = this.nfzActive;
      if (this._nfzGroundRing) {
        this._nfzGroundRing.material.color.setHex(this.nfzActive ? 0xef4444 : 0x22c55e);
        this._nfzGroundRing.material.opacity = this.nfzActive ? 0.95 : 0.42;
      }
    }

    setPadState(padIdx, state, ownerName = '', ownerId = null) {
      const pad = this.pads[padIdx];
      if (!pad) return;
      pad.state = state;
      pad.ownerId = ownerId || null;
      pad.ownerName = ownerName || '';

      // Replace label sprite cleanly
      if (pad.labelSprite) {
        pad.group.remove(pad.labelSprite);
        if (pad.labelSprite.material && pad.labelSprite.material.map) {
          pad.labelSprite.material.map.dispose();
        }
        if (pad.labelSprite.material) pad.labelSprite.material.dispose();
      }

      if (state === 'open') {
        pad.glowRingMat.color.setHex(0x22c55e);
        pad.beaconMat.color.setHex(0x22c55e);
        pad.beaconMat.opacity = 0.24;
        pad.labelSprite = createNameplateSprite(`OPEN PAD ${padIdx + 1}`, 'rgba(6, 78, 59, 0.90)', '#22c55e');
      } else if (state === 'claimed') {
        pad.glowRingMat.color.setHex(0xef4444);
        pad.beaconMat.color.setHex(0xef4444);
        pad.beaconMat.opacity = 0.14;
        const shortName = (ownerName || 'CLAIMED').toUpperCase().slice(0, 12);
        pad.labelSprite = createNameplateSprite(`LOCKED · ${shortName}`, 'rgba(127, 29, 29, 0.94)', '#ef4444');
      } else {
        pad.glowRingMat.color.setHex(0xf59e0b);
        pad.beaconMat.color.setHex(0xf59e0b);
        pad.beaconMat.opacity = 0.0;
        pad.labelSprite = createNameplateSprite(`PAD ${padIdx + 1}`, 'rgba(15, 23, 42, 0.86)', '#f59e0b');
      }
      pad.labelSprite.position.set(0, 7.2, 0);
      pad.group.add(pad.labelSprite);
    }

    /**
     * Full-height NFZ bounce-back barrier while music is playing.
     * Prevents any player from entering the NFZ cylinder at ANY altitude (no roof-camping!).
     */
    enforceNfzBarrier(heli) {
      if (!this.active || !this.nfzActive || !heli) return false;
      const dx = heli.position.x - ARENA_X;
      const dz = heli.position.z - ARENA_Z;
      const dist = Math.hypot(dx, dz);
      const minR = NFZ_RADIUS + 4.4;
      if (dist < minR) {
        const nx = dist > 0.001 ? dx / dist : 1;
        const nz = dist > 0.001 ? dz / dist : 0;
        heli.position.x = ARENA_X + nx * (minR + 0.35);
        heli.position.z = ARENA_Z + nz * (minR + 0.35);
        const inward = heli.velocity.x * nx + heli.velocity.z * nz;
        if (inward < 0) {
          heli.velocity.x -= nx * inward * 1.55;
          heli.velocity.z -= nz * inward * 1.55;
        }
        // Firm outward push so you can't press through the wall
        heli.velocity.x += nx * 6.5;
        heli.velocity.z += nz * 6.5;
        this.nfzFlashTimer = 0.32;
        return true;
      }
      return false;
    }

    /**
     * Checks if the helicopter is cleanly positioned inside an unclaimed open pad.
     */
    findOpenPadUnder(pos) {
      if (!this.active || this.nfzActive || !pos) return -1;
      for (let i = 0; i < this.pads.length; i++) {
        const p = this.pads[i];
        if (p.state !== 'open') continue;
        const d = Math.hypot(pos.x - p.x, pos.z - p.z);
        if (d <= PAD_RADIUS - 0.55) return i;
      }
      return -1;
    }

    update(dt, timeSec) {
      if (!this.active) return;
      if (this.nfzFlashTimer > 0) {
        this.nfzFlashTimer = Math.max(0, this.nfzFlashTimer - dt);
      }
      if (this._nfzStripeTex) {
        this._nfzStripeTex.offset.x = (timeSec * 0.14) % 1;
        this._nfzStripeTex.offset.y = (timeSec * 0.08) % 1;
      }
      if (this._nfzWall && this.nfzActive) {
        const pulse = 0.44 + Math.sin(timeSec * 4.5) * 0.10 + (this.nfzFlashTimer > 0 ? 0.28 : 0);
        this._nfzWall.material.opacity = Math.min(0.85, pulse);
      }
      for (let i = 0; i < this.pads.length; i++) {
        const p = this.pads[i];
        if (p.state === 'open') {
          p.beaconMat.opacity = 0.18 + Math.sin(timeSec * 6.5 + i) * 0.10;
          p.glowRingMat.opacity = 0.78 + Math.sin(timeSec * 7.0 + i) * 0.22;
        }
      }
    }

    clear() {
      this.active = false;
      this.root.visible = false;
      this.pads = [];
      this.startPads = [];
      this._nfzWall = null;
      this._nfzGroundRing = null;
      this._nfzTopRing = null;
      if (window.disposeModeProps) window.disposeModeProps(this.root);
      while (this.root.children.length > 0) {
        const ch = this.root.children[0];
        this.root.remove(ch);
      }
    }
  }

  window.MusicalPadsArena = MusicalPadsArena;
})();
