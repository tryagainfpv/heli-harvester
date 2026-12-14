(function () {
  'use strict';

  const PEER_PREFIX = 'heliharvest-mp-';
  const SEND_INTERVAL_MS = 50; // 20 Hz state sync

  // True 1:1 main rotor target diameters (meters) matching js/helicopter.js
  const HELI_TARGET_ROTOR = {
    r22: 7.67,
    service1a: 9.8, // overall length for Kestrel
    md500: 10.69,
    littlebird: 10.31,
    phoenix: 14.02,
    uh60: 14.63
  };

  function makeNametagSprite(label, accentHex) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 112;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Rounded dark pill
    const r = 24;
    const x = 16, y = 16, w = canvas.width - 32, h = canvas.height - 32;
    ctx.fillStyle = 'rgba(9, 15, 28, 0.86)';
    ctx.strokeStyle = accentHex || '#38bdf8';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.font = '900 38px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(label, canvas.width * 0.5, canvas.height * 0.52);

    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearFilter;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const spr = new THREE.Sprite(mat);
    spr.scale.set(3.4, 0.74, 1);
    spr.renderOrder = 20;
    return spr;
  }

  class RemoteHeliVisual {
    constructor(scene, peerId, info, liveryUrl) {
      this.scene = scene;
      this.peerId = peerId;
      this.info = Object.assign({}, info);
      this.liveryUrl = liveryUrl;

      this.root = new THREE.Group();
      this.root.name = `remote_heli_${peerId}`;
      this.scene.add(this.root);

      this.modelWrap = new THREE.Group();
      this.root.add(this.modelWrap);

      this.mainRotor = null;
      this.tailRotor = null;
      this.rotorRPM = 1.0;

      // Target interpolation state
      this.targetPos = new THREE.Vector3(0, 3.0, 14.2);
      this.targetQuat = new THREE.Quaternion();
      this.targetHookPos = new THREE.Vector3(0, 1.0, 14.2);
      this.hasState = false;

      // Floating nametag sprite
      const tag = `${info.name || 'Pilot'} · ${(info.heliName || info.heliId || 'Heli').toUpperCase()}`;
      this.nametag = makeNametagSprite(tag, info.isHost ? '#facc15' : '#38bdf8');
      this.nametag.position.set(0, 4.4, 0);
      this.root.add(this.nametag);

      // Simple cel-shaded rope + orange float + gold hook (in world space)
      this.ropeGroup = new THREE.Group();
      this.scene.add(this.ropeGroup);
      const ropeGeo = new THREE.CylinderGeometry(0.045, 0.045, 1, 6);
      this.ropeMesh = new THREE.Mesh(
        ropeGeo,
        new THREE.MeshToonMaterial({ color: 0xe2e8f0 })
      );
      this.ropeGroup.add(this.ropeMesh);

      this.floatBall = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 10, 8),
        new THREE.MeshToonMaterial({ color: 0xf97316 })
      );
      this.ropeGroup.add(this.floatBall);

      this.hookMesh = new THREE.Mesh(
        new THREE.ConeGeometry(0.22, 0.45, 6),
        new THREE.MeshToonMaterial({ color: 0xfacc15 })
      );
      this.hookMesh.rotation.x = Math.PI;
      this.ropeGroup.add(this.hookMesh);

      this._loadModel(info.heliId || 'r22', liveryUrl);
    }

    _loadModel(heliId, url) {
      if (typeof THREE.GLTFLoader === 'undefined') return;
      const targetUrl = url || (
        heliId === 'r22' ? 'assets/r22.glb' :
        heliId === 'service1a' ? 'assets/liveries/kestrel_timberline.glb' :
        heliId === 'md500' ? 'assets/liveries/sparrow_alpine_med.glb' :
        heliId === 'littlebird' ? 'assets/liveries/peregrine_pacific_charter.glb' :
        heliId === 'phoenix' ? 'assets/liveries/phoenix_skycrane.glb' :
        'assets/liveries/raven_forestry_huey.glb'
      );

      const loader = new THREE.GLTFLoader();
      loader.load(
        targetUrl,
        (gltf) => {
          if (!this.root.parent) return; // already disposed
          const root = gltf.scene;
          let foundMain = null;
          let foundTail = null;
          const glassMat = new THREE.MeshToonMaterial({
            color: 0x93c5fd,
            transparent: true,
            opacity: 0.30,
            depthWrite: false,
            side: THREE.DoubleSide
          });

          root.traverse((obj) => {
            const nm = (obj.name || '').toLowerCase();
            if (obj.name === 'MainRotor' || nm.includes('main_rotor')) foundMain = obj;
            if (obj.name === 'TailRotor' || nm.includes('tail_rotor')) foundTail = obj;
            if (obj.isMesh) {
              obj.castShadow = true;
              obj.receiveShadow = true;
              if (nm === 'grass' || nm.includes('window')) {
                obj.material = glassMat;
                obj.castShadow = false;
                obj.userData._noCelOutline = true;
                return;
              }
              const mats = obj.material ? (Array.isArray(obj.material) ? obj.material : [obj.material]) : [];
              const isDecal = (obj.name || '').startsWith('Decal_') || (obj.name || '').startsWith('Emblem_');
              if (isDecal) {
                obj.castShadow = false;
                obj.userData._noCelOutline = true;
                obj.userData._noCelCrease = true;
              } else {
                mats.forEach((m) => {
                  if (!m) return;
                  const mn = (m.name || '').toLowerCase();
                  if (mn.includes('glass') || mn === 'material.003' || mn === 'material_0' || mn === 'clear') {
                    obj.material = glassMat;
                  } else {
                    m.side = THREE.DoubleSide;
                  }
                });
              }
            }
          });

          const wrap = new THREE.Group();
          wrap.add(root);
          wrap.updateMatrixWorld(true);

          // Scale to match exact 1:1 helicopter size
          const rawBox = new THREE.Box3().setFromObject(wrap);
          const rawSize = new THREE.Vector3();
          rawBox.getSize(rawSize);
          let scale = 1.0;
          if (heliId === 'service1a') {
            scale = 9.8 / Math.max(0.001, Math.max(rawSize.x, rawSize.z));
          } else if (foundMain) {
            const mBox = new THREE.Box3().setFromObject(foundMain);
            const mSize = new THREE.Vector3();
            mBox.getSize(mSize);
            const rawDia = Math.max(mSize.x, mSize.z);
            const targetDia = HELI_TARGET_ROTOR[heliId] || 7.67;
            if (rawDia > 0.2) scale = targetDia / rawDia;
          }
          wrap.scale.setScalar(scale);
          wrap.updateMatrixWorld(true);

          const scaledBox = new THREE.Box3().setFromObject(wrap);
          const cx = (scaledBox.min.x + scaledBox.max.x) * 0.5;
          const cz = (scaledBox.min.z + scaledBox.max.z) * 0.5;
          wrap.position.set(-cx, -1.22 - scaledBox.min.y, -cz);
          wrap.updateMatrixWorld(true);

          this.modelWrap.add(wrap);
          if (window.applyGlobalCelShading) {
            window.applyGlobalCelShading(wrap, { outlineWidth: 0.013, addCreases: true, maxCreaseVerts: 25000 });
          }
          this.mainRotor = foundMain;
          this.tailRotor = foundTail;
        },
        undefined,
        (err) => console.warn('[MP] Remote heli load failed:', targetUrl, err)
      );
    }

    applyNetworkState(pkt) {
      if (!pkt) return;
      this.targetPos.set(pkt.px, pkt.py, pkt.pz);
      this.targetQuat.set(pkt.qx, pkt.qy, pkt.qz, pkt.qw);
      if (pkt.hx !== undefined) {
        this.targetHookPos.set(pkt.hx, pkt.hy, pkt.hz);
      }
      this.rotorRPM = pkt.rpm !== undefined ? pkt.rpm : 1.0;
      if (!this.hasState) {
        this.root.position.copy(this.targetPos);
        this.root.quaternion.copy(this.targetQuat);
        this.hasState = true;
      }
    }

    update(dt) {
      if (!this.hasState) return;
      const alpha = Math.min(1, dt * 14);
      this.root.position.lerp(this.targetPos, alpha);
      this.root.quaternion.slerp(this.targetQuat, alpha);

      // Spin rotors
      const spin = Math.max(0.25, this.rotorRPM) * 26.0 * dt;
      if (this.mainRotor) this.mainRotor.rotation.y += spin;
      if (this.tailRotor) this.tailRotor.rotation.x += spin * 2.4;

      // Update rope visual between belly and remote hookPos
      const topPos = this.root.position.clone().add(new THREE.Vector3(0, -0.85, 0));
      const botPos = this.targetHookPos;
      const diff = botPos.clone().sub(topPos);
      const len = diff.length();
      if (len > 0.3 && len < 40) {
        this.ropeGroup.visible = true;
        this.ropeMesh.position.copy(topPos).addScaledVector(diff, 0.5);
        this.ropeMesh.scale.set(1, len, 1);
        this.ropeMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), diff.clone().normalize());
        this.floatBall.position.copy(topPos).addScaledVector(diff, 0.72);
        this.hookMesh.position.copy(botPos);
      } else {
        this.ropeGroup.visible = false;
      }
    }

    dispose() {
      if (this.root.parent) this.root.parent.remove(this.root);
      if (this.ropeGroup.parent) this.ropeGroup.parent.remove(this.ropeGroup);
    }
  }

  class MultiplayerManager {
    constructor(game) {
      this.game = game;
      this.active = false;
      this.inShift = false;
      this.role = 'none'; // 'none' | 'host' | 'client'
      this.roomCode = '';
      this.localId = 'p_' + Math.random().toString(36).slice(2, 9);
      this.gameMode = 'normal'; // 'normal' | 'wildfire' | 'cow' | 'supply'

      this.peer = null;
      this.hostConn = null;
      this.clientConns = new Map(); // peerId -> DataConnection
      this.bc = null; // BroadcastChannel fallback/local bridge
      this.transportMode = 'none'; // 'peerjs' | 'local'

      this.players = new Map(); // id -> { id, name, heliId, heliName, liveryId, liveryUrl, ready, isHost, slotIdx, score, trees }
      this.remoteVisuals = new Map(); // id -> RemoteHeliVisual
      this._showroomActive = false;
      this._hangarGroup = null;
      this.HANGAR_ORIGIN = new THREE.Vector3(0, -180, 0);
      this._lastSendMs = 0;

      // UI Callbacks wired by Game
      this.onLobbyUpdate = null;
      this.onStatus = null;
      this.onStartShift = null;
      this.onRemoteTreeHooked = null;
      this.onRemoteTreeScored = null;
    }

    _emitStatus(msg, isError = false) {
      if (this.onStatus) this.onStatus(msg, isError);
    }

    _emitLobby() {
      if (this._showroomActive && !this.inShift) {
        this.syncShowroomVisuals();
      }
      if (this.onLobbyUpdate) this.onLobbyUpdate(this.getLobbySnapshot());
    }

    setShowroomActive(active) {
      this._showroomActive = Boolean(active);
      if (this._showroomActive && !this.inShift) {
        this._ensureHangarShowroom();
        if (this._hangarGroup) this._hangarGroup.visible = true;
        this.syncShowroomVisuals();
      } else {
        if (this._hangarGroup) this._hangarGroup.visible = false;
        if (!this.inShift) this._clearRemoteVisuals();
      }
    }

    _ensureHangarShowroom() {
      if (this._hangarGroup || !this.game || !this.game.scene) return;
      const g = new THREE.Group();
      g.name = 'mp_hangar_showroom';
      g.position.copy(this.HANGAR_ORIGIN);

      const matFloor = new THREE.MeshToonMaterial({ color: 0x334155 });
      const matWall = new THREE.MeshToonMaterial({ color: 0x1e293b });
      const matTruss = new THREE.MeshToonMaterial({ color: 0x0f172a });
      const matStripe = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
      const matLightStrip = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
      const matAccent = new THREE.MeshToonMaterial({ color: 0x475569 });

      // Concrete hangar floor (98m wide x 76m deep so all 4 lined-up bays + camera sit cleanly inside)
      const floor = new THREE.Mesh(new THREE.BoxGeometry(98, 0.5, 76), matFloor);
      floor.position.set(0, -0.25, 14);
      floor.receiveShadow = true;
      g.add(floor);

      // Back wall, Left wall, Right wall, Ceiling
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(98, 17, 0.8), matWall);
      backWall.position.set(0, 8.5, -23.5);
      g.add(backWall);

      const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.8, 17, 76), matWall);
      leftWall.position.set(-48.6, 8.5, 14);
      g.add(leftWall);

      const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.8, 17, 76), matWall);
      rightWall.position.set(48.6, 8.5, 14);
      g.add(rightWall);

      const roof = new THREE.Mesh(new THREE.BoxGeometry(98, 0.6, 76), matTruss);
      roof.position.set(0, 16.8, 14);
      g.add(roof);

      // Steel roof trusses & overhead fluorescent light strips
      for (const tz of [-14, -2, 10, 22, 34]) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(97, 0.75, 0.65), matTruss);
        beam.position.set(0, 15.8, tz);
        g.add(beam);

        for (const lx of [-30, -10, 10, 30]) {
          const lamp = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.2, 0.6), matLightStrip);
          lamp.position.set(lx, 15.3, tz);
          g.add(lamp);
        }
      }

      // Clerestory hangar windows along upper back wall for cool architectural depth
      const winMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      for (let wx = -40; wx <= 40; wx += 10) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.6, 0.2), winMat);
        win.position.set(wx, 12.6, -23.0);
        g.add(win);
      }

      // Vertical wall ribs along back wall
      for (let rx = -44; rx <= 44; rx += 8) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 16.5, 1.0), matAccent);
        pillar.position.set(rx, 8.25, -22.9);
        g.add(pillar);
      }

      // Yellow front taxi safety line & 4 lined-up bay outlines matching the 4 helicopter slots!
      const taxiLine = new THREE.Mesh(new THREE.BoxGeometry(84, 0.03, 0.32), matStripe);
      taxiLine.position.set(0, 0.02, 11.2);
      g.add(taxiLine);

      const bayCoords = [
        { x: -21.0, z:  2.2 },
        { x:  -5.8, z: -2.2 },
        { x:   9.4, z:  2.2 },
        { x:  24.6, z: -2.2 }
      ];
      for (const b of bayCoords) {
        const w = 11.8, d = 11.8, t = 0.22;
        const nBar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.03, t), matStripe);
        nBar.position.set(b.x, 0.02, b.z - d * 0.5);
        const sBar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.03, t), matStripe);
        sBar.position.set(b.x, 0.02, b.z + d * 0.5);
        const wBar = new THREE.Mesh(new THREE.BoxGeometry(t, 0.03, d), matStripe);
        wBar.position.set(b.x - w * 0.5, 0.02, b.z);
        const eBar = new THREE.Mesh(new THREE.BoxGeometry(t, 0.03, d), matStripe);
        eBar.position.set(b.x + w * 0.5, 0.02, b.z);
        g.add(nBar, sBar, wBar, eBar);
      }

      // Dedicated balanced hangar bay lights so every livery & hangar prop has crisp cel-shaded contrast!
      const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x334155, 0.85);
      hemi.position.set(0, 16, 0);
      g.add(hemi);

      for (const lx of [-24, -6, 12, 28]) {
        const pl = new THREE.PointLight(0xfffbeb, 0.78, 75, 1.1);
        pl.position.set(lx, 14.2, 6);
        g.add(pl);
      }

      // Spruce up the hangar with lived-in cel-shaded props (toolboxes, parts racks, aircraft tugs, ops desk & pilot lounge!)
      this._populateHangarProps(g);

      this.game.scene.add(g);
      this._hangarGroup = g;
    }

    _populateHangarProps(g) {
      const mRed = new THREE.MeshToonMaterial({ color: 0xdc2626 });
      const mDarkRed = new THREE.MeshToonMaterial({ color: 0x991b1b });
      const mYellow = new THREE.MeshToonMaterial({ color: 0xfacc15 });
      const mOrange = new THREE.MeshToonMaterial({ color: 0xf97316 });
      const mBlue = new THREE.MeshToonMaterial({ color: 0x2563eb });
      const mSteel = new THREE.MeshToonMaterial({ color: 0x64748b });
      const mDarkSteel = new THREE.MeshToonMaterial({ color: 0x1e293b });
      const mBlack = new THREE.MeshToonMaterial({ color: 0x0f172a });
      const mSilver = new THREE.MeshToonMaterial({ color: 0xe2e8f0 });
      const mWood = new THREE.MeshToonMaterial({ color: 0x92400e });
      const mLightWood = new THREE.MeshToonMaterial({ color: 0xb45309 });
      const mCrate = new THREE.MeshToonMaterial({ color: 0xd97706 });
      const mCardboard = new THREE.MeshToonMaterial({ color: 0xc2955d });
      const mCouch = new THREE.MeshToonMaterial({ color: 0x334155 });
      const mCouchCushion = new THREE.MeshToonMaterial({ color: 0x475569 });
      const mRug = new THREE.MeshToonMaterial({ color: 0x1e3a5f });
      const mWhite = new THREE.MeshToonMaterial({ color: 0xf1f5f9 });
      const mBeacon = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
      const mScreenA = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      const mScreenB = new THREE.MeshBasicMaterial({ color: 0x34d399 });
      const mHeadlight = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });

      const addBox = (parent, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        m.position.set(x, y, z);
        if (rx || ry || rz) m.rotation.set(rx, ry, rz);
        parent.add(m);
        return m;
      };

      const addCyl = (parent, rt, rb, h, segs, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segs), mat);
        m.position.set(x, y, z);
        if (rx || ry || rz) m.rotation.set(rx, ry, rz);
        parent.add(m);
        return m;
      };

      // 1. Rolling Mechanic Toolbox (Snap-On style red multi-drawer chest)
      const addToolbox = (x, z, yaw = 0) => {
        const tb = new THREE.Group();
        tb.position.set(x, 0, z);
        tb.rotation.y = yaw;
        addBox(tb, 1.55, 1.05, 0.78, mRed, 0, 0.68, 0);
        addBox(tb, 1.60, 0.06, 0.82, mBlack, 0, 1.23, 0); // rubber top mat
        // 5 drawers with silver pulls
        for (let i = 0; i < 5; i++) {
          const dy = 0.30 + i * 0.18;
          addBox(tb, 1.38, 0.13, 0.04, mDarkRed, 0, dy, 0.39);
          addBox(tb, 0.92, 0.035, 0.05, mSilver, 0, dy + 0.02, 0.42);
        }
        // Side push handle
        addBox(tb, 0.06, 0.06, 0.68, mSilver, 0.86, 1.08, 0);
        addBox(tb, 0.12, 0.05, 0.05, mSilver, 0.81, 1.08, 0.31);
        addBox(tb, 0.12, 0.05, 0.05, mSilver, 0.81, 1.08, -0.31);
        // 4 caster wheels
        for (const wx of [-0.62, 0.62]) {
          for (const wz of [-0.28, 0.28]) {
            addCyl(tb, 0.10, 0.10, 0.08, 10, mBlack, wx, 0.10, wz, 0, 0, Math.PI / 2);
          }
        }
        // Small socket tray & oil can on top
        addBox(tb, 0.42, 0.08, 0.26, mBlue, -0.38, 1.30, 0.05);
        addCyl(tb, 0.09, 0.09, 0.22, 10, mYellow, 0.40, 1.37, -0.10);
        g.add(tb);
      };

      // 2. Industrial Parts Shelving Rack loaded with spare rotor blades, crates & oil jugs
      const addPartsShelf = (x, z, yaw = 0) => {
        const sh = new THREE.Group();
        sh.position.set(x, 0, z);
        sh.rotation.y = yaw;
        const W = 5.4, H = 4.2, D = 1.35;
        // 4 steel uprights
        for (const ux of [-W * 0.5, 0, W * 0.5]) {
          for (const uz of [-D * 0.5, D * 0.5]) {
            addBox(sh, 0.11, H, 0.11, mDarkSteel, ux, H * 0.5, uz);
          }
        }
        // 4 shelf tiers
        const tiers = [0.45, 1.60, 2.75, 3.85];
        for (const ty of tiers) {
          addBox(sh, W + 0.1, 0.08, D + 0.06, mSteel, 0, ty, 0);
        }
        // Tier 1 (bottom): heavy cardboard boxes & blue/red oil canisters
        addBox(sh, 1.1, 0.78, 0.95, mCardboard, -1.8, 0.88, 0);
        addBox(sh, 0.95, 0.68, 0.85, mCardboard, -0.65, 0.83, 0.05);
        addCyl(sh, 0.28, 0.28, 0.82, 12, mBlue, 0.85, 0.90, 0);
        addCyl(sh, 0.28, 0.28, 0.82, 12, mRed, 1.55, 0.90, 0.05);
        addBox(sh, 0.65, 0.55, 0.65, mCrate, 2.25, 0.76, 0);
        // Tier 2: spare turbine housing, orange parts bins & coiled yellow tow rope
        addBox(sh, 0.82, 0.48, 0.72, mOrange, -2.0, 1.88, 0);
        addBox(sh, 0.82, 0.48, 0.72, mOrange, -1.05, 1.88, 0);
        addCyl(sh, 0.34, 0.34, 0.95, 12, mSilver, 0.25, 2.02, 0, 0, 0, Math.PI / 2);
        addCyl(sh, 0.38, 0.38, 0.22, 14, mYellow, 1.65, 1.75, 0.05);
        addCyl(sh, 0.34, 0.34, 0.22, 14, mYellow, 1.65, 1.98, 0.05);
        // Tier 3: spare helicopter rotor blades & long parts tubes
        addBox(sh, 4.6, 0.08, 0.34, mBlack, 0, 2.86, 0.25);
        addBox(sh, 4.6, 0.08, 0.34, mDarkSteel, 0, 2.98, -0.18);
        addBox(sh, 0.55, 0.09, 0.35, mYellow, -1.95, 2.87, 0.25); // blade tip stripe
        addBox(sh, 0.55, 0.09, 0.35, mRed, 1.95, 2.99, -0.18);
        // Tier 4 (top): bulk crates
        addBox(sh, 1.3, 0.72, 0.95, mCardboard, -1.4, 4.25, 0);
        addBox(sh, 1.15, 0.64, 0.90, mCrate, 0.2, 4.21, 0);
        addBox(sh, 1.25, 0.76, 0.92, mCardboard, 1.75, 4.27, 0);
        g.add(sh);
      };

      // 3. Low-Profile Airport Aircraft Tug with Towbar & Amber Beacon
      const addAircraftTug = (x, z, yaw = 0, bodyMat = mYellow) => {
        const tug = new THREE.Group();
        tug.position.set(x, 0, z);
        tug.rotation.y = yaw;
        // Main heavy chassis
        addBox(tug, 1.68, 0.68, 3.20, bodyMat, 0, 0.68, 0);
        // Sloped front hood & rear deck
        addBox(tug, 1.56, 0.34, 1.15, bodyMat, 0, 1.12, 0.92);
        addBox(tug, 1.58, 0.24, 0.95, mDarkSteel, 0, 1.08, -1.02);
        // Rubber front & rear push bumpers
        addBox(tug, 1.78, 0.26, 0.20, mBlack, 0, 0.56, 1.66);
        addBox(tug, 1.78, 0.26, 0.20, mBlack, 0, 0.56, -1.66);
        // Headlights
        addBox(tug, 0.26, 0.16, 0.06, mHeadlight, -0.54, 0.88, 1.61);
        addBox(tug, 0.26, 0.16, 0.06, mHeadlight, 0.54, 0.88, 1.61);
        // Open cab seat, steering column & roll-bar canopy
        addBox(tug, 0.62, 0.16, 0.54, mBlack, 0, 1.12, -0.15);
        addBox(tug, 0.62, 0.52, 0.14, mBlack, 0, 1.40, -0.40);
        addCyl(tug, 0.04, 0.04, 0.55, 8, mDarkSteel, 0, 1.32, 0.34, -0.42, 0, 0);
        addCyl(tug, 0.20, 0.20, 0.05, 12, mBlack, 0, 1.54, 0.22, 1.15, 0, 0);
        // 4 roll-cage posts & roof + glowing amber beacon
        for (const px of [-0.68, 0.68]) {
          for (const pz of [-0.52, 0.42]) {
            addBox(tug, 0.07, 1.05, 0.07, mDarkSteel, px, 1.52, pz);
          }
        }
        addBox(tug, 1.48, 0.08, 1.08, mDarkSteel, 0, 2.06, -0.05);
        addCyl(tug, 0.12, 0.14, 0.20, 10, mBeacon, 0, 2.20, -0.05);
        // 4 chunky industrial rubber tires + silver rims
        for (const wx of [-0.88, 0.88]) {
          for (const wz of [-1.02, 1.02]) {
            addCyl(tug, 0.40, 0.40, 0.30, 14, mBlack, wx, 0.40, wz, 0, 0, Math.PI / 2);
            addCyl(tug, 0.20, 0.20, 0.32, 10, mSilver, wx, 0.40, wz, 0, 0, Math.PI / 2);
          }
        }
        // Yellow towbar extending out front with hitch ring
        addCyl(tug, 0.06, 0.06, 2.45, 8, mYellow, 0, 0.46, 2.85, Math.PI / 2, 0, 0);
        addBox(tug, 0.38, 0.10, 0.24, mRed, 0, 0.46, 4.08);
        g.add(tug);
      };

      // 4. Flight Ops / Dispatch Desk with Dual Glowing Computer Monitors & Office Chair
      const addOpsDesk = (x, z, yaw = 0) => {
        const dk = new THREE.Group();
        dk.position.set(x, 0, z);
        dk.rotation.y = yaw;
        // Desk tabletop & steel legs + drawer cabinet
        addBox(dk, 3.10, 0.10, 1.30, mLightWood, 0, 0.96, 0);
        addBox(dk, 0.72, 0.92, 1.15, mDarkSteel, 1.12, 0.46, 0);
        for (let i = 0; i < 3; i++) {
          addBox(dk, 0.56, 0.03, 0.04, mSilver, 1.12, 0.24 + i * 0.26, 0.59);
        }
        addBox(dk, 0.10, 0.92, 1.15, mDarkSteel, -1.42, 0.46, 0);
        addBox(dk, 2.55, 0.65, 0.08, mSteel, -0.15, 0.58, -0.56); // modesty panel
        // Dual computer monitors angled slightly toward operator
        for (const [mx, rot, scrMat] of [[-0.58, 0.16, mScreenA], [0.36, -0.16, mScreenB]]) {
          const mon = new THREE.Group();
          mon.position.set(mx, 1.01, -0.22);
          mon.rotation.y = rot;
          addBox(mon, 0.14, 0.24, 0.10, mBlack, 0, 0.12, 0);
          addBox(mon, 0.32, 0.03, 0.22, mBlack, 0, 0.02, 0.02);
          addBox(mon, 0.84, 0.50, 0.06, mBlack, 0, 0.44, 0.02);
          addBox(mon, 0.76, 0.42, 0.02, scrMat, 0, 0.44, 0.055);
          dk.add(mon);
        }
        // Keyboard, mouse, desktop PC tower & coffee mug
        addBox(dk, 0.54, 0.03, 0.20, mBlack, -0.12, 1.03, 0.26);
        addBox(dk, 0.10, 0.03, 0.14, mBlack, 0.30, 1.03, 0.26);
        addBox(dk, 0.30, 0.56, 0.56, mBlack, -1.16, 1.29, -0.15);
        addBox(dk, 0.04, 0.04, 0.04, mScreenB, -1.04, 1.48, 0.14); // power LED
        addCyl(dk, 0.07, 0.06, 0.14, 10, mWhite, 0.98, 1.08, 0.28);
        // Swivel Office Chair behind/in front of desk
        const ch = new THREE.Group();
        ch.position.set(-0.10, 0, 0.95);
        ch.rotation.y = -0.25;
        addCyl(ch, 0.05, 0.05, 0.45, 8, mSilver, 0, 0.28, 0);
        addCyl(ch, 0.36, 0.38, 0.06, 5, mBlack, 0, 0.06, 0);
        addBox(ch, 0.62, 0.10, 0.58, mDarkSteel, 0, 0.56, 0);
        addBox(ch, 0.60, 0.68, 0.10, mDarkSteel, 0, 0.92, 0.26);
        dk.add(ch);
        g.add(dk);
      };

      // 5. Cozy Pilot Lounge (Area Rug, 3-Seater + 2-Seater Couches, Coffee Table, Mini-Fridge)
      const addPilotLounge = (x, z, yaw = 0) => {
        const lg = new THREE.Group();
        lg.position.set(x, 0, z);
        lg.rotation.y = yaw;
        // Area rug
        addBox(lg, 6.2, 0.03, 4.6, mRug, 0, 0.02, 0);
        const makeSofa = (len, sx, sz, syaw) => {
          const sf = new THREE.Group();
          sf.position.set(sx, 0, sz);
          sf.rotation.y = syaw;
          addBox(sf, len, 0.42, 1.08, mCouch, 0, 0.28, 0); // base
          addBox(sf, len - 0.36, 0.20, 0.92, mCouchCushion, 0, 0.56, 0.06); // seat cushions
          addBox(sf, len, 0.72, 0.26, mCouch, 0, 0.72, -0.44); // backrest
          addBox(sf, 0.24, 0.62, 1.10, mCouch, -len * 0.5 + 0.12, 0.48, 0); // left arm
          addBox(sf, 0.24, 0.62, 1.10, mCouch, len * 0.5 - 0.12, 0.48, 0); // right arm
          // Accent throw pillows
          addBox(sf, 0.42, 0.38, 0.18, mOrange, -len * 0.34, 0.76, -0.22, -0.18, 0.24, 0.10);
          addBox(sf, 0.42, 0.38, 0.18, mCrate, len * 0.34, 0.76, -0.22, -0.18, -0.22, -0.08);
          lg.add(sf);
        };
        // 3-seater along back of rug + 2-seater on right side forming an L-lounge
        makeSofa(3.4, -0.5, -1.55, 0);
        makeSofa(2.3, 2.05, 0.25, -Math.PI / 2);
        // Coffee table with flight chart & mugs
        addBox(lg, 1.95, 0.08, 1.05, mWood, -0.35, 0.52, 0.25);
        for (const lx of [-1.22, 0.52]) {
          for (const lz of [-0.18, 0.68]) {
            addBox(lg, 0.08, 0.50, 0.08, mBlack, lx, 0.25, lz);
          }
        }
        addBox(lg, 0.72, 0.02, 0.52, mWhite, -0.55, 0.57, 0.22, 0, 0.18, 0); // flight map
        addCyl(lg, 0.07, 0.06, 0.14, 10, mOrange, 0.20, 0.63, 0.34);
        addCyl(lg, 0.07, 0.06, 0.14, 10, mWhite, 0.02, 0.63, 0.10);
        // Mini-fridge / coffee station beside lounge
        addBox(lg, 0.92, 1.38, 0.86, mWhite, -2.55, 0.69, -1.55);
        addBox(lg, 0.06, 0.42, 0.06, mSteel, -2.18, 0.92, -1.10);
        addBox(lg, 0.42, 0.36, 0.34, mBlack, -2.55, 1.56, -1.55); // coffee maker on top
        g.add(lg);
      };

      // 6. Oil Drum Cluster & Safety Cones
      const addDrumCluster = (x, z) => {
        const dc = new THREE.Group();
        dc.position.set(x, 0, z);
        addCyl(dc, 0.42, 0.42, 1.24, 14, mBlue, 0, 0.62, 0);
        addCyl(dc, 0.42, 0.42, 1.24, 14, mRed, 0.92, 0.62, 0.22);
        addCyl(dc, 0.42, 0.42, 1.24, 14, mYellow, 0.36, 0.62, 0.90);
        g.add(dc);
      };

      const addCone = (x, z) => {
        addBox(g, 0.46, 0.06, 0.46, mBlack, x, 0.03, z);
        addCyl(g, 0.06, 0.20, 0.68, 10, mOrange, x, 0.38, z);
        addCyl(g, 0.11, 0.14, 0.14, 10, mWhite, x, 0.46, z);
      };

      // 7. Back Wall Hangar Sign ("HANGAR 04 · CO-OP FLIGHT OPS") & Base Hazard Stripe
      const signCanvas = document.createElement('canvas');
      signCanvas.width = 1024;
      signCanvas.height = 160;
      const sctx = signCanvas.getContext('2d');
      sctx.fillStyle = '#0f172a';
      sctx.fillRect(0, 0, 1024, 160);
      sctx.strokeStyle = '#facc15';
      sctx.lineWidth = 10;
      sctx.strokeRect(8, 8, 1008, 144);
      sctx.fillStyle = '#facc15';
      sctx.font = 'bold 64px "Segoe UI", Arial, sans-serif';
      sctx.textAlign = 'center';
      sctx.textBaseline = 'middle';
      sctx.fillText('HANGAR 04  ·  CO-OP FLIGHT OPS', 512, 84);
      const signTex = new THREE.CanvasTexture(signCanvas);
      const signMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(18.0, 2.8),
        new THREE.MeshBasicMaterial({ map: signTex })
      );
      signMesh.position.set(1.8, 8.8, -22.25);
      g.add(signMesh);

      // Yellow baseboard stripe & pillar fire extinguishers along back wall
      addBox(g, 96, 0.42, 0.12, mYellow, 0, 0.22, -23.02);
      for (const px of [-28, -12, 4, 20, 36]) {
        addCyl(g, 0.14, 0.14, 0.72, 10, mRed, px + 0.55, 1.55, -22.55);
        addBox(g, 0.12, 0.12, 0.14, mBlack, px + 0.55, 1.98, -22.55);
      }

      // === PLACEMENT AROUND THE 4-BAY HANGAR ===
      // Back wall parts shelving racks (behind bays, clearly visible between helicopters!)
      addPartsShelf(-25.5, -21.2, 0);
      addPartsShelf(-10.5, -21.2, 0);
      addPartsShelf(  5.5, -21.2, 0);
      addPartsShelf( 21.5, -21.2, 0);

      // Rolling red mechanic toolboxes stationed between bays & in the foreground work zone
      addToolbox(-13.4, -13.5,  0.22);
      addToolbox(  1.8, -14.2, -0.15);
      addToolbox( 17.2, -13.5,  0.18);
      addToolbox(-16.8,  13.8,  0.48);
      addToolbox( 19.6,  12.8, -0.52);

      // Oil drum clusters near back racks
      addDrumCluster(-18.2, -20.5);
      addDrumCluster( -2.8, -20.5);
      addDrumCluster( 13.5, -20.5);
      addDrumCluster( 29.2, -20.5);

      // Two Aircraft Tugs (yellow tug foreground-left ready to tow Bay 1/2, orange tug mid-right near Bay 3/4!)
      addAircraftTug(-12.2, 16.5,  0.62, mYellow);
      addAircraftTug( 18.0, 12.2, -0.78, mOrange);

      // Dispatch / Flight Ops Desk with dual glowing computers (foreground center-left)
      addOpsDesk(-0.8, 18.6, 0.16);

      // Cozy Pilot Lounge with couches, coffee table & mini-fridge (foreground right!)
      addPilotLounge(10.8, 18.6, -0.22);

      // Safety cones framing the foreground work & tug lanes
      addCone(-18.2, 11.8);
      addCone( -7.8, 12.2);
      addCone( 14.2, 11.8);
      addCone( 22.8, 11.8);
    }

    getShowroomBayTransform(slotIdx) {
      // Clean 4-bay side-by-side hangar lineup (15.72m spacing between adjacent bays -> zero rotor overlap, zero occlusion!)
      const bays = [
        { x: -21.0, z:  2.2, yaw:  0.34 },
        { x:  -5.8, z: -2.2, yaw:  0.14 },
        { x:   9.4, z:  2.2, yaw: -0.14 },
        { x:  24.6, z: -2.2, yaw: -0.34 }
      ];
      const b = bays[slotIdx % bays.length];
      return {
        x: this.HANGAR_ORIGIN.x + b.x,
        y: this.HANGAR_ORIGIN.y + 1.24,
        z: this.HANGAR_ORIGIN.z + b.z,
        yaw: b.yaw
      };
    }

    /**
     * Parks EVERY pilot's real 3D helicopter + chosen Paint Shop livery cleanly inside the 4-bay Aircraft Hangar,
     * updating live whenever anyone joins, leaves, or changes helicopter/livery!
     */
    syncShowroomVisuals() {
      if (!this.game || !this.game.scene || this.inShift) return;
      this._ensureHangarShowroom();

      // Remove visuals for players who left
      for (const [pid, vis] of Array.from(this.remoteVisuals.entries())) {
        if (!this.players.has(pid) || pid === this.localId) {
          vis.dispose();
          this.remoteVisuals.delete(pid);
        }
      }

      const ordered = Array.from(this.players.values()).sort((a, b) => a.slotIdx - b.slotIdx);
      ordered.forEach((p, idx) => {
        const bay = this.getShowroomBayTransform(idx);
        if (p.id === this.localId) {
          // Place the local player's real helicopter cleanly in their assigned hangar bay!
          if (this.game.heli) {
            this.game.heli.position.set(bay.x, bay.y, bay.z);
            this.game.heli.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), bay.yaw);
            this.game.heli.ropeGroup.visible = false;
            if (this.game.heli.rotorBlurDisc) this.game.heli.rotorBlurDisc.visible = false;
            if (this.game.heli.hoverReticle) this.game.heli.hoverReticle.visible = false;
          }
          return;
        }

        let vis = this.remoteVisuals.get(p.id);
        const changed =
          !vis ||
          vis.info.heliId !== p.heliId ||
          vis.info.liveryId !== p.liveryId ||
          vis.info.name !== p.name;

        if (changed) {
          if (vis) vis.dispose();
          vis = new RemoteHeliVisual(this.game.scene, p.id, p, p.liveryUrl);
          this.remoteVisuals.set(p.id, vis);
        }

        vis.root.position.set(bay.x, bay.y, bay.z);
        vis.root.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), bay.yaw);
        vis.ropeGroup.visible = false;
        vis.hasState = false;
      });
    }

    getLobbySnapshot() {
      return {
        role: this.role,
        roomCode: this.roomCode,
        localId: this.localId,
        gameMode: this.gameMode,
        transportMode: this.transportMode,
        players: Array.from(this.players.values()).sort((a, b) => a.slotIdx - b.slotIdx)
      };
    }

    getLocalSlotIndex() {
      const me = this.players.get(this.localId);
      return me ? me.slotIdx : 0;
    }

    hostRoom(localPlayer) {
      this.leaveRoom();
      const code = String(Math.floor(1000 + Math.random() * 9000));
      this.roomCode = code;
      this.role = 'host';
      this.active = true;
      this.inShift = false;
      this.gameMode = 'normal';

      const me = Object.assign({
        id: this.localId,
        name: 'Pilot 1',
        heliId: 'r22',
        heliName: 'Robin',
        liveryId: 'stock',
        liveryUrl: 'assets/r22.glb',
        ready: false,
        isHost: true,
        slotIdx: 0,
        score: 0,
        trees: 0
      }, localPlayer);
      this.players.set(this.localId, me);

      this._setupBroadcastChannel(code);
      this._emitStatus(`Opening room ${code}...`);

      if (typeof window.Peer !== 'undefined' && !window.__MP_FORCE_LOCAL) {
        try {
          const peerId = PEER_PREFIX + code;
          this.peer = new window.Peer(peerId);
          this.peer.on('open', () => {
            this.transportMode = 'peerjs';
            this._emitStatus(`Room ${code} ready! Share the code with your crew.`);
            this._emitLobby();
          });
          this.peer.on('connection', (conn) => {
            this._wireHostClientConn(conn);
          });
          this.peer.on('error', (err) => {
            console.warn('[MP] PeerJS host fallback to local channel:', err);
            this.transportMode = 'local';
            this._emitStatus(`Room ${code} ready (Local Mode).`);
            this._emitLobby();
          });
        } catch (e) {
          this.transportMode = 'local';
          this._emitStatus(`Room ${code} ready (Local Mode).`);
        }
      } else {
        this.transportMode = 'local';
        this._emitStatus(`Room ${code} ready (Local Mode).`);
      }
      this._emitLobby();
      return code;
    }

    joinRoom(rawCode, localPlayer) {
      const code = String(rawCode || '').replace(/[^0-9A-Za-z]/g, '').toUpperCase();
      if (!code) {
        this._emitStatus('Please enter a 4-digit room code.', true);
        return false;
      }
      this.leaveRoom();
      this.roomCode = code;
      this.role = 'client';
      this.active = true;
      this.inShift = false;

      const me = Object.assign({
        id: this.localId,
        name: 'Pilot 2',
        heliId: 'r22',
        heliName: 'Robin',
        liveryId: 'stock',
        liveryUrl: 'assets/r22.glb',
        ready: false,
        isHost: false,
        slotIdx: 1,
        score: 0,
        trees: 0
      }, localPlayer);
      this.players.set(this.localId, me);

      this._setupBroadcastChannel(code);
      this._emitStatus(`Connecting to room ${code}...`);

      // Immediately announce on local BroadcastChannel too (instant connect for local 2-tab testing!)
      if (this.bc) {
        this.bc.postMessage({ type: 'join_req', from: this.localId, player: me });
      }

      if (typeof window.Peer !== 'undefined' && !window.__MP_FORCE_LOCAL) {
        try {
          this.peer = new window.Peer();
          this.peer.on('open', () => {
            const conn = this.peer.connect(PEER_PREFIX + code, { reliable: true });
            this.hostConn = conn;
            conn.on('open', () => {
              this.transportMode = 'peerjs';
              conn.send({ type: 'join_req', from: this.localId, player: me });
              this._emitStatus(`Connected to room ${code}!`);
            });
            conn.on('data', (msg) => this._handleMessage(msg));
            conn.on('close', () => {
              if (this.active && this.transportMode === 'peerjs') {
                this._emitStatus('Host disconnected.', true);
              }
            });
          });
          this.peer.on('error', (err) => {
            console.warn('[MP] PeerJS client error (local fallback active):', err);
          });
        } catch (e) {
          console.warn('[MP] PeerJS init error:', e);
        }
      }
      this._emitLobby();
      return true;
    }

    _setupBroadcastChannel(code) {
      if (typeof BroadcastChannel === 'undefined') return;
      try {
        this.bc = new BroadcastChannel('hh_mp_room_' + code);
        this.bc.onmessage = (ev) => {
          const msg = ev.data;
          if (!msg || msg.from === this.localId) return;
          if (this.transportMode === 'none') this.transportMode = 'local';
          this._handleMessage(msg, true);
        };
      } catch (e) {
        this.bc = null;
      }
    }

    _wireHostClientConn(conn) {
      conn.on('data', (msg) => {
        if (msg && msg.from) {
          this.clientConns.set(msg.from, conn);
        }
        this._handleMessage(msg, false);
      });
      conn.on('close', () => {
        for (const [pid, c] of this.clientConns.entries()) {
          if (c === conn) {
            this.clientConns.delete(pid);
            this._removePlayer(pid);
          }
        }
      });
    }

    _sendToAll(msg) {
      msg.from = this.localId;
      if (this.role === 'host') {
        for (const conn of this.clientConns.values()) {
          if (conn && conn.open) {
            try { conn.send(msg); } catch (_) {}
          }
        }
      } else if (this.hostConn && this.hostConn.open) {
        try { this.hostConn.send(msg); } catch (_) {}
      }
      if (this.bc) {
        try { this.bc.postMessage(msg); } catch (_) {}
      }
    }

    _broadcastLobbyFromHost() {
      if (this.role !== 'host') return;
      this._sendToAll({
        type: 'lobby_state',
        gameMode: this.gameMode,
        players: Array.from(this.players.values())
      });
      this._emitLobby();
    }

    _removePlayer(pid) {
      this.players.delete(pid);
      const vis = this.remoteVisuals.get(pid);
      if (vis) {
        vis.dispose();
        this.remoteVisuals.delete(pid);
      }
      if (this.role === 'host') this._broadcastLobbyFromHost();
      else this._emitLobby();
    }

    _handleMessage(msg, fromBC) {
      if (!msg || !msg.type) return;

      if (msg.type === 'join_req' && this.role === 'host') {
        if (this.players.size >= 4 && !this.players.has(msg.from)) return;
        const usedSlots = new Set(Array.from(this.players.values()).map((p) => p.slotIdx));
        let slot = 1;
        while (usedSlots.has(slot)) slot++;
        const existing = this.players.get(msg.from);
        const p = Object.assign({}, msg.player, {
          id: msg.from,
          isHost: false,
          slotIdx: existing ? existing.slotIdx : slot,
          ready: false,
          score: 0,
          trees: 0
        });
        this.players.set(msg.from, p);
        this._emitStatus(`${p.name} joined room ${this.roomCode}!`);
        this._broadcastLobbyFromHost();
        return;
      }

      if (msg.type === 'lobby_state' && this.role === 'client') {
        this.gameMode = msg.gameMode || 'normal';
        this.players.clear();
        for (const p of (msg.players || [])) {
          this.players.set(p.id, p);
        }
        this._emitStatus(`Connected to room ${this.roomCode}!`);
        this._emitLobby();
        return;
      }

      if (msg.type === 'player_update') {
        const p = this.players.get(msg.from);
        if (p) {
          Object.assign(p, msg.patch);
          if (this.role === 'host') {
            this._broadcastLobbyFromHost();
            this._checkAllReadyAutoStart();
          } else {
            this._emitLobby();
          }
        }
        return;
      }

      if (msg.type === 'start_shift') {
        this.gameMode = msg.mode || 'normal';
        this.inShift = true;
        this._spawnRemoteVisuals();
        if (this.onStartShift) {
          this.onStartShift({
            mapSeed: msg.mapSeed,
            mode: this.gameMode,
            season: msg.season,
            slotIdx: this.getLocalSlotIndex()
          });
        }
        return;
      }

      if (msg.type === 'heli_state') {
        // If host receives client state, relay to other clients
        if (this.role === 'host' && !fromBC) {
          for (const [pid, conn] of this.clientConns.entries()) {
            if (pid !== msg.from && conn && conn.open) {
              try { conn.send(msg); } catch (_) {}
            }
          }
        }
        const vis = this.remoteVisuals.get(msg.from);
        if (vis) vis.applyNetworkState(msg);
        return;
      }

      if (msg.type === 'tree_hooked') {
        if (this.role === 'host' && !fromBC) {
          for (const [pid, conn] of this.clientConns.entries()) {
            if (pid !== msg.from && conn && conn.open) {
              try { conn.send(msg); } catch (_) {}
            }
          }
        }
        if (this.onRemoteTreeHooked) this.onRemoteTreeHooked(msg.treeIdx, msg.from);
        return;
      }

      if (msg.type === 'tree_scored') {
        if (this.role === 'host' && !fromBC) {
          for (const [pid, conn] of this.clientConns.entries()) {
            if (pid !== msg.from && conn && conn.open) {
              try { conn.send(msg); } catch (_) {}
            }
          }
        }
        const p = this.players.get(msg.from);
        if (p) {
          p.score = (p.score || 0) + (msg.points || 0);
          p.trees = (p.trees || 0) + 1;
        }
        if (this.onRemoteTreeScored) this.onRemoteTreeScored(msg);
        return;
      }
    }

    setLocalSelection(heliId, heliName, liveryId, liveryUrl) {
      if (!this.active || this.inShift) return;
      const me = this.players.get(this.localId);
      if (!me) return;
      me.heliId = heliId;
      me.heliName = heliName;
      me.liveryId = liveryId;
      me.liveryUrl = liveryUrl;
      const patch = { heliId, heliName, liveryId, liveryUrl };
      if (this.role === 'host') {
        this._broadcastLobbyFromHost();
      } else {
        this._sendToAll({ type: 'player_update', patch });
        this._emitLobby();
      }
    }

    setGameMode(mode) {
      if (this.role !== 'host' || this.inShift) return;
      this.gameMode = mode || 'normal';
      this._broadcastLobbyFromHost();
    }

    toggleReady() {
      if (!this.active || this.inShift) return;
      const me = this.players.get(this.localId);
      if (!me) return;
      me.ready = !me.ready;
      if (this.role === 'host') {
        this._broadcastLobbyFromHost();
        this._checkAllReadyAutoStart();
      } else {
        this._sendToAll({ type: 'player_update', patch: { ready: me.ready } });
        this._emitLobby();
      }
    }

    _checkAllReadyAutoStart() {
      if (this.role !== 'host' || this.inShift) return;
      const list = Array.from(this.players.values());
      if (list.length < 2) return;
      if (list.every((p) => p.ready)) {
        const mapSeed = Math.floor(100000 + Math.random() * 899999);
        const season = this.gameMode === 'supply' ? 'winter' : 'autumn';
        this.inShift = true;
        this._sendToAll({
          type: 'start_shift',
          mapSeed,
          mode: this.gameMode,
          season
        });
        this._spawnRemoteVisuals();
        if (this.onStartShift) {
          this.onStartShift({
            mapSeed,
            mode: this.gameMode,
            season,
            slotIdx: this.getLocalSlotIndex()
          });
        }
      }
    }

    _spawnRemoteVisuals() {
      this._clearRemoteVisuals();
      if (!this.game || !this.game.scene) return;
      for (const p of this.players.values()) {
        if (p.id === this.localId) continue;
        const vis = new RemoteHeliVisual(this.game.scene, p.id, p, p.liveryUrl);
        this.remoteVisuals.set(p.id, vis);
      }
    }

    _clearRemoteVisuals() {
      for (const vis of this.remoteVisuals.values()) {
        vis.dispose();
      }
      this.remoteVisuals.clear();
    }

    update(dt, heli) {
      if (!this.active || !this.inShift) return;

      for (const vis of this.remoteVisuals.values()) {
        vis.update(dt);
      }

      const now = performance.now();
      if (heli && now - this._lastSendMs >= SEND_INTERVAL_MS) {
        this._lastSendMs = now;
        const p = heli.position;
        const q = heli.quaternion;
        const h = heli.hookPos || p;
        this._sendToAll({
          type: 'heli_state',
          px: +p.x.toFixed(3),
          py: +p.y.toFixed(3),
          pz: +p.z.toFixed(3),
          qx: +q.x.toFixed(4),
          qy: +q.y.toFixed(4),
          qz: +q.z.toFixed(4),
          qw: +q.w.toFixed(4),
          hx: +h.x.toFixed(3),
          hy: +h.y.toFixed(3),
          hz: +h.z.toFixed(3),
          rpm: +(heli.rotorRPM !== undefined ? heli.rotorRPM : 1.0).toFixed(2)
        });
      }
    }

    notifyTreeHooked(treeIdx) {
      if (!this.active || !this.inShift) return;
      this._sendToAll({ type: 'tree_hooked', treeIdx });
    }

    notifyTreeScored(points, isBullseye) {
      if (!this.active || !this.inShift) return;
      const me = this.players.get(this.localId);
      if (me) {
        me.score = (me.score || 0) + (points || 0);
        me.trees = (me.trees || 0) + 1;
      }
      this._sendToAll({
        type: 'tree_scored',
        pilotName: me ? me.name : 'Pilot',
        points: points || 0,
        isBullseye: Boolean(isBullseye)
      });
    }

    leaveRoom() {
      this._clearRemoteVisuals();
      this.active = false;
      this.inShift = false;
      this.role = 'none';
      this.roomCode = '';
      this.transportMode = 'none';
      this.players.clear();
      if (this.hostConn) {
        try { this.hostConn.close(); } catch (_) {}
        this.hostConn = null;
      }
      for (const c of this.clientConns.values()) {
        try { c.close(); } catch (_) {}
      }
      this.clientConns.clear();
      if (this.peer) {
        try { this.peer.destroy(); } catch (_) {}
        this.peer = null;
      }
      if (this.bc) {
        try { this.bc.close(); } catch (_) {}
        this.bc = null;
      }
    }
  }

  window.MultiplayerManager = MultiplayerManager;
})();
