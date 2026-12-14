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

      // Dedicated bright hangar bay lights spread evenly across all 4 bays so every livery pops!
      const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x334155, 1.12);
      hemi.position.set(0, 16, 0);
      g.add(hemi);

      for (const lx of [-24, -6, 12, 28]) {
        const pl = new THREE.PointLight(0xfffbeb, 1.25, 75, 1.1);
        pl.position.set(lx, 14.2, 6);
        g.add(pl);
      }

      this.game.scene.add(g);
      this._hangarGroup = g;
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
