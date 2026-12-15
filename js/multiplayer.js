(function () {
  'use strict';

  const PEER_PREFIX = 'heliharvest-mp-';
  const SEND_INTERVAL_MS = 28; // ~35 Hz smooth real-time state sync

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

      // Target interpolation + velocity dead-reckoning state
      this.targetPos = new THREE.Vector3(0, 3.0, 14.2);
      this.targetVel = new THREE.Vector3();
      this.targetQuat = new THREE.Quaternion();
      this.curHookPos = new THREE.Vector3(0, 1.0, 14.2);
      this.targetHookPos = new THREE.Vector3(0, 1.0, 14.2);
      this.targetHookVel = new THREE.Vector3();
      this.timeSincePacket = 0;
      this._tmpPredPos = new THREE.Vector3();
      this._tmpPredHook = new THREE.Vector3();
      this._tmpTop = new THREE.Vector3();
      this._tmpDiff = new THREE.Vector3();
      this._tmpUp = new THREE.Vector3(0, 1, 0);
      this.hasState = false;

      // Floating nametag sprite
      const tag = `${info.name || 'Pilot'} · ${(info.heliName || info.heliId || 'Heli').toUpperCase()}`;
      this.nametag = makeNametagSprite(tag, info.isHost ? '#facc15' : '#38bdf8');
      this.nametag.position.set(0, 4.4, 0);
      this.root.add(this.nametag);

      // Simple cel-shaded rope + orange float + gold hook (in world space)
      this.ropeGroup = new THREE.Group();
      this.ropeLowered = false;
      this.carriedCount = 0;
      this.isRefueling = false;
      this.slungTreesGroup = new THREE.Group();
      this.ropeGroup.add(this.slungTreesGroup);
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

      // Cel-shaded Bambi Bucket for remote pilots in Team Wildfire & Firestorm!
      this.bambiGroup = new THREE.Group();
      this.bambiGroup.visible = false;
      const bBody = new THREE.Mesh(
        new THREE.CylinderGeometry(1.05, 0.72, 1.55, 10),
        new THREE.MeshToonMaterial({ color: 0xf97316 })
      );
      bBody.position.y = -1.1;
      const bRim = new THREE.Mesh(
        new THREE.TorusGeometry(1.05, 0.08, 6, 12),
        new THREE.MeshToonMaterial({ color: 0x1e293b })
      );
      bRim.rotation.x = Math.PI / 2;
      bRim.position.y = -0.35;
      const bWater = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 0.95, 0.12, 10),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      );
      bWater.position.y = -0.5;
      this.bambiWaterMesh = bWater;
      this.bambiGroup.add(bBody, bRim, bWater);
      this.ropeGroup.add(this.bambiGroup);
      this.bambiMode = false;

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

          if (heliId === 'phoenix' && foundMain && foundMain.isMesh && foundMain.geometry) {
            foundMain.geometry.translate(-0.005, 0, 0.96);
            foundMain.geometry.computeBoundingBox();
            foundMain.geometry.computeBoundingSphere();
            foundMain.position.x += 0.025;
            foundMain.position.z -= 0.35;
          }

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
          const alignRemoteRotor = (node) => {
            if (!node) return null;
            wrap.updateMatrixWorld(true);
            const pivot = new THREE.Group();
            pivot.name = (node.name || 'Rotor') + '_Pivot';
            const wp = new THREE.Vector3();
            node.getWorldPosition(wp);
            pivot.position.copy(wrap.worldToLocal(wp));
            wrap.add(pivot);
            pivot.updateMatrixWorld(true);
            pivot.attach(node);
            return pivot;
          };
          this.mainRotor = alignRemoteRotor(foundMain);
          this.tailRotor = alignRemoteRotor(foundTail);
        },
        undefined,
        (err) => console.warn('[MP] Remote heli load failed:', targetUrl, err)
      );
    }

    _syncCarriedTrees(count, isCow = false) {
      const target = Math.max(0, Math.min(4, count | 0));
      const cowFlag = Boolean(isCow);
      if (target === this.carriedCount && cowFlag === Boolean(this.carriedIsCow)) return;
      this.carriedCount = target;
      this.carriedIsCow = cowFlag;
      while (this.slungTreesGroup.children.length > 0) {
        this.slungTreesGroup.remove(this.slungTreesGroup.children[0]);
      }
      if (target === 0) return;

      if (cowFlag && window.CowDartsArena && typeof window.CowDartsArena.buildCelCowMesh === 'function') {
        const cow = window.CowDartsArena.buildCelCowMesh();
        cow.position.set(0, -2.25, 0);
        this.slungTreesGroup.add(cow);
        return;
      }

      const mTrunk = new THREE.MeshLambertMaterial({ color: 0x6b4226 });
      const mLeaf1 = new THREE.MeshLambertMaterial({ color: 0x166534 });
      const mLeaf2 = new THREE.MeshLambertMaterial({ color: 0x15803d });
      for (let i = 0; i < target; i++) {
        const tree = new THREE.Group();
        const ang = (i / Math.max(1, target)) * Math.PI * 2;
        const spread = target > 1 ? 0.55 : 0;
        tree.position.set(Math.cos(ang) * spread, -2.3, Math.sin(ang) * spread);
        if (target > 1) {
          tree.rotation.z = Math.cos(ang) * 0.12;
          tree.rotation.x = Math.sin(ang) * 0.12;
        }
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.20, 1.0, 6), mTrunk);
        trunk.position.y = -1.6;
        const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.18, 2.0, 7), mLeaf1);
        c1.position.y = -0.5;
        const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.92, 1.7, 7), mLeaf2);
        c2.position.y = 0.55;
        const c3 = new THREE.Mesh(new THREE.ConeGeometry(0.58, 1.35, 7), mLeaf1);
        c3.position.y = 1.45;
        tree.add(trunk, c1, c2, c3);
        this.slungTreesGroup.add(tree);
      }
      if (window.applyGlobalCelShading) {
        window.applyGlobalCelShading(this.slungTreesGroup, { outlineWidth: 0.015, addCreases: false });
      }
    }

    applyNetworkState(pkt) {
      if (!pkt) return;
      this.targetPos.set(pkt.px, pkt.py, pkt.pz);
      if (pkt.vx !== undefined) {
        this.targetVel.set(pkt.vx, pkt.vy, pkt.vz);
      } else {
        this.targetVel.set(0, 0, 0);
      }
      this.targetQuat.set(pkt.qx, pkt.qy, pkt.qz, pkt.qw);
      if (pkt.hx !== undefined) {
        this.targetHookPos.set(pkt.hx, pkt.hy, pkt.hz);
      }
      if (pkt.hvx !== undefined) {
        this.targetHookVel.set(pkt.hvx, pkt.hvy, pkt.hvz);
      } else {
        this.targetHookVel.set(0, 0, 0);
      }
      this.timeSincePacket = 0;
      this.rotorRPM = pkt.rpm !== undefined ? pkt.rpm : 1.0;
      this.ropeLowered = pkt.rl !== undefined ? Boolean(pkt.rl) : true;
      this.isRefueling = Boolean(pkt.rf);
      this.bambiMode = Boolean(pkt.wf);
      if (this.bambiWaterMesh) {
        this.bambiWaterMesh.visible = (pkt.bf || 0) > 0.08;
      }
      if (pkt.ct !== undefined) {
        this._syncCarriedTrees(pkt.ct, Boolean(pkt.cow));
      }
      if (!this.hasState) {
        this.root.position.copy(this.targetPos);
        this.root.quaternion.copy(this.targetQuat);
        this.curHookPos.copy(this.targetHookPos);
        this.hasState = true;
      }
    }

    update(dt) {
      if (!this.hasState) return;
      this.timeSincePacket = Math.min(0.25, this.timeSincePacket + dt);
      const predT = Math.min(this.timeSincePacket, 0.16);

      // Velocity dead-reckoning + frame-rate-independent exponential smoothing for silky 60 FPS motion!
      this._tmpPredPos.copy(this.targetPos).addScaledVector(this.targetVel, predT);
      this._tmpPredHook.copy(this.targetHookPos).addScaledVector(this.targetHookVel, predT);

      const posK = 1 - Math.exp(-18.0 * dt);
      const rotK = 1 - Math.exp(-16.0 * dt);
      this.root.position.lerp(this._tmpPredPos, posK);
      this.root.quaternion.slerp(this.targetQuat, rotK);
      this.curHookPos.lerp(this._tmpPredHook, posK);

      // Spin rotors
      const spin = Math.max(0.25, this.rotorRPM) * 26.0 * dt;
      if (this.mainRotor) this.mainRotor.rotation.y += spin;
      if (this.tailRotor) this.tailRotor.rotation.x += spin * 2.4;

      // Update smoothly interpolated rope visual & slung Christmas tree bundle
      this._tmpTop.copy(this.root.position);
      this._tmpTop.y -= 0.85;
      const botPos = this.curHookPos;
      this._tmpDiff.copy(botPos).sub(this._tmpTop);
      const len = this._tmpDiff.length();
      if ((this.ropeLowered || this.carriedCount > 0) && len > 0.3 && len < 42) {
        this.ropeGroup.visible = true;
        this.ropeMesh.position.copy(this._tmpTop).addScaledVector(this._tmpDiff, 0.5);
        this.ropeMesh.scale.set(1, len, 1);
        this._tmpDiff.divideScalar(len);
        this.ropeMesh.quaternion.setFromUnitVectors(this._tmpUp, this._tmpDiff);
        this.floatBall.position.copy(this._tmpTop).addScaledVector(this._tmpDiff, len * 0.72);
        this.hookMesh.position.copy(botPos);
        this.hookMesh.visible = !this.bambiMode;
        if (this.bambiGroup) {
          this.bambiGroup.visible = this.bambiMode;
          this.bambiGroup.position.copy(botPos);
        }
        this.slungTreesGroup.position.copy(botPos);
        this.slungTreesGroup.visible = !this.bambiMode && this.carriedCount > 0;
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
      this.gameMode = 'normal'; // 'normal' | 'timber_rush' | 'cow_darts' | 'team_wildfire' | 'firestorm' | 'time_trial' | 'race'
      this.raceLaps = 3;

      this.peer = null;
      this.hostConn = null;
      this.clientConns = new Map(); // peerId -> DataConnection
      this.bc = null; // BroadcastChannel fallback/local bridge
      this.transportMode = 'none'; // 'peerjs' | 'local'

      this.players = new Map(); // id -> { id, name, heliId, heliName, liveryId, liveryUrl, ready, isHost, slotIdx, score, trees }
      this.remoteVisuals = new Map(); // id -> RemoteHeliVisual
      this.claimedTargets = new Map(); // playerId -> treeId (ensures every pilot gets a distinct target tree!)
      this.coopPads = []; // Dedicated ground helipads for Slots 1..3 (Slot 0 uses the single Fuel Truck pad!)
      this._coopPadsGroup = null;
      this._showroomActive = false;
      this._hangarGroup = null;
      this.HANGAR_ORIGIN = new THREE.Vector3(0, -180, 0);
      this._lastSendMs = 0;

      // UI Callbacks wired by Game
      this.onLobbyUpdate = null;
      this.onStatus = null;
      this.onHostError = null;
      this.onStartShift = null;
      this.onRemoteTreeHooked = null;
      this.onRemoteTreeDropped = null;
      this.onRemoteTreeScored = null;
      this.onRemoteTargetClaim = null;
      this.onShiftEnded = null;
      this.onShiftRtb = null;
      this.onReturnToLobby = null;
      this.onChatMessage = null;
      this.onCowDartsTurn = null;
      this.onCowDartsPickup = null;
      this.onCowDartsLaunch = null;
      this.onCowDartsScore = null;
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

      const matFloor = new THREE.MeshLambertMaterial({ color: 0x475569 });
      const matWall = new THREE.MeshLambertMaterial({ color: 0x263449 });
      const matTruss = new THREE.MeshLambertMaterial({ color: 0x162032 });
      const matStripe = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
      const matLightStrip = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
      const matAccent = new THREE.MeshLambertMaterial({ color: 0x64748b });

      // Concrete hangar floor (98m wide x 76m deep so all 4 lined-up bays + camera sit cleanly inside)
      const floor = new THREE.Mesh(new THREE.BoxGeometry(98, 0.5, 76), matFloor);
      floor.position.set(0, -0.25, 14);
      floor.receiveShadow = true;
      floor.userData._noCelOutline = true;
      g.add(floor);

      // Subtle concrete slab expansion joints for crisp floor depth
      const jointMat = new THREE.MeshBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.45 });
      for (let jx = -40; jx <= 40; jx += 10) {
        const jLine = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.015, 74), jointMat);
        jLine.position.set(jx, 0.01, 14);
        g.add(jLine);
      }
      for (let jz = -18; jz <= 42; jz += 12) {
        const jLine = new THREE.Mesh(new THREE.BoxGeometry(96, 0.015, 0.08), jointMat);
        jLine.position.set(0, 0.01, jz);
        g.add(jLine);
      }

      // Back wall, Left wall, Right wall, Ceiling
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(98, 17, 0.8), matWall);
      backWall.position.set(0, 8.5, -23.5);
      backWall.userData._noCelOutline = true;
      g.add(backWall);

      const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.8, 17, 76), matWall);
      leftWall.position.set(-48.6, 8.5, 14);
      leftWall.userData._noCelOutline = true;
      g.add(leftWall);

      const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.8, 17, 76), matWall);
      rightWall.position.set(48.6, 8.5, 14);
      rightWall.userData._noCelOutline = true;
      g.add(rightWall);

      const roof = new THREE.Mesh(new THREE.BoxGeometry(98, 0.6, 76), matTruss);
      roof.position.set(0, 16.8, 14);
      roof.userData._noCelOutline = true;
      g.add(roof);

      // Steel roof trusses & overhead fluorescent light strips
      for (const tz of [-14, -2, 10, 22, 34]) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(97, 0.75, 0.65), matTruss);
        beam.position.set(0, 15.8, tz);
        beam.userData._noCelOutline = true;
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
        { x: -19.5, z:  2.2 },
        { x:  -4.5, z: -2.2 },
        { x:  10.5, z:  2.2 },
        { x:  25.5, z: -2.2 }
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

      // Balanced directional key + soft fill so 3-band comic cel-shading shadows POP cleanly!
      const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.62);
      hemi.position.set(0, 16, 0);
      g.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xfffbeb, 0.92);
      keyLight.position.set(-18, 26, 28);
      keyLight.target.position.set(2, 0, 0);
      g.add(keyLight, keyLight.target);

      const rimFill = new THREE.PointLight(0xbae6fd, 0.45, 95, 1.1);
      rimFill.position.set(26, 13.5, 16);
      g.add(rimFill);

      // Apply global 3-band toon shading + crisp ink outlines to hangar architectural ribs
      if (typeof window.applyGlobalCelShading === 'function') {
        window.applyGlobalCelShading(g, { outlineWidth: 0.014, addCreases: true, creaseAngle: 30 });
      }

      // Spruce up the hangar with true cel-shaded, realistically scaled props!
      this._populateHangarProps(g);

      this.game.scene.add(g);
      this._hangarGroup = g;
    }

    _populateHangarProps(g) {
      const props = new THREE.Group();
      props.name = 'mp_hangar_props';

      // Use MeshLambertMaterial so window.applyGlobalCelShading converts every surface
      // to the game's exact 3-band comic MeshToonMaterial + GPU comic ink outlines & creases!
      const mRed = new THREE.MeshLambertMaterial({ color: 0xdc2626 });
      const mDarkRed = new THREE.MeshLambertMaterial({ color: 0x991b1b });
      const mYellow = new THREE.MeshLambertMaterial({ color: 0xeab308 });
      const mOrange = new THREE.MeshLambertMaterial({ color: 0xea580c });
      const mBlue = new THREE.MeshLambertMaterial({ color: 0x2563eb });
      const mTeal = new THREE.MeshLambertMaterial({ color: 0x0d9488 });
      const mSteel = new THREE.MeshLambertMaterial({ color: 0x64748b });
      const mDarkSteel = new THREE.MeshLambertMaterial({ color: 0x273449 });
      const mBlack = new THREE.MeshLambertMaterial({ color: 0x172030 });
      const mSilver = new THREE.MeshLambertMaterial({ color: 0xcbd5e1 });
      const mWood = new THREE.MeshLambertMaterial({ color: 0x854d0e });
      const mLightWood = new THREE.MeshLambertMaterial({ color: 0xb45309 });
      const mCrate = new THREE.MeshLambertMaterial({ color: 0xd97706 });
      const mCardboard = new THREE.MeshLambertMaterial({ color: 0xb88952 });
      const mCouch = new THREE.MeshLambertMaterial({ color: 0x334155 });
      const mCouchCushion = new THREE.MeshLambertMaterial({ color: 0x475569 });
      const mRug = new THREE.MeshLambertMaterial({ color: 0x1e3a5f });
      const mWhite = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
      const mGlass = new THREE.MeshLambertMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.55 });
      const mBeacon = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
      const mHeadlight = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });

      // Crisp canvas textures for dual flight-ops monitors & whiteboard
      const makeMonitorMat = (title, accent) => {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 160;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#0b1220';
        ctx.fillRect(0, 0, 256, 160);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 4;
        ctx.strokeRect(8, 8, 240, 144);
        ctx.fillStyle = accent;
        ctx.font = 'bold 20px monospace';
        ctx.fillText(title, 20, 36);
        // Radar circles or telemetry bars
        ctx.beginPath();
        ctx.arc(76, 98, 40, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(76, 98, 22, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillRect(136, 62, 92, 12);
        ctx.fillRect(136, 84, 70, 12);
        ctx.fillRect(136, 106, 84, 12);
        ctx.fillRect(136, 128, 52, 12);
        return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) });
      };
      const mScreenRadar = makeMonitorMat('RADAR', '#38bdf8');
      const mScreenOps = makeMonitorMat('FLEET OPS', '#34d399');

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

      // 1. Two-Tier Rolling Mechanic Tool Tower (true scale: 1.28m W x 1.48m H x 0.62m D)
      const addToolbox = (x, z, yaw = 0, tall = true) => {
        const tb = new THREE.Group();
        tb.position.set(x, 0, z);
        tb.rotation.y = yaw;
        // Lower rolling cabinet
        addBox(tb, 1.28, 0.88, 0.62, mRed, 0, 0.56, 0);
        addBox(tb, 1.32, 0.05, 0.66, mBlack, 0, 1.02, 0); // rubber work mat
        for (let i = 0; i < 4; i++) {
          const dy = 0.24 + i * 0.19;
          addBox(tb, 1.14, 0.14, 0.03, mDarkRed, 0, dy, 0.31);
          addBox(tb, 0.78, 0.03, 0.04, mSilver, 0, dy + 0.02, 0.335);
        }
        // Optional stacked top chest with hinged lid
        if (tall) {
          addBox(tb, 1.16, 0.44, 0.52, mRed, 0, 1.26, -0.02);
          addBox(tb, 1.18, 0.08, 0.54, mDarkRed, 0, 1.50, -0.02); // top lid
          for (let i = 0; i < 2; i++) {
            const dy = 1.15 + i * 0.17;
            addBox(tb, 1.02, 0.12, 0.03, mDarkRed, 0, dy, 0.25);
            addBox(tb, 0.68, 0.025, 0.04, mSilver, 0, dy + 0.02, 0.27);
          }
        } else {
          // Socket organizer & oil can on open top work surface
          addBox(tb, 0.38, 0.07, 0.24, mBlue, -0.32, 1.08, 0.04);
          addCyl(tb, 0.07, 0.07, 0.19, 10, mYellow, 0.34, 1.14, -0.06);
        }
        // Chrome side push handle
        addBox(tb, 0.045, 0.045, 0.52, mSilver, 0.72, 0.92, 0);
        addBox(tb, 0.10, 0.04, 0.04, mSilver, 0.67, 0.92, 0.23);
        addBox(tb, 0.10, 0.04, 0.04, mSilver, 0.67, 0.92, -0.23);
        // 4 swivel caster wheels
        for (const wx of [-0.50, 0.50]) {
          for (const wz of [-0.22, 0.22]) {
            addCyl(tb, 0.08, 0.08, 0.06, 10, mBlack, wx, 0.08, wz, 0, 0, Math.PI / 2);
          }
        }
        props.add(tb);
      };

      // 2. Industrial Parts Shelving Rack (true scale: 4.8m W x 3.6m H x 1.15m D) with cross-braces
      const addPartsShelf = (x, z, yaw = 0) => {
        const sh = new THREE.Group();
        sh.position.set(x, 0, z);
        sh.rotation.y = yaw;
        const W = 4.8, H = 3.6, D = 1.15;
        for (const ux of [-W * 0.5, 0, W * 0.5]) {
          for (const uz of [-D * 0.5, D * 0.5]) {
            addBox(sh, 0.10, H, 0.10, mDarkSteel, ux, H * 0.5, uz);
          }
        }
        // Side diagonal X-bracing bars
        for (const ux of [-W * 0.5, W * 0.5]) {
          addBox(sh, 0.04, 1.8, 0.06, mSteel, ux, 1.8, 0, 0.62, 0, 0);
          addBox(sh, 0.04, 1.8, 0.06, mSteel, ux, 1.8, 0, -0.62, 0, 0);
        }
        // 4 heavy steel shelf decks
        for (const ty of [0.38, 1.38, 2.38, 3.32]) {
          addBox(sh, W + 0.10, 0.07, D + 0.06, mSteel, 0, ty, 0);
        }
        // Tier 1: shipping boxes & oil jugs
        addBox(sh, 0.95, 0.68, 0.80, mCardboard, -1.65, 0.76, 0);
        addBox(sh, 0.82, 0.58, 0.74, mCardboard, -0.62, 0.71, 0.04);
        addCyl(sh, 0.22, 0.22, 0.66, 12, mBlue, 0.72, 0.75, 0);
        addCyl(sh, 0.22, 0.22, 0.66, 12, mRed, 1.32, 0.75, 0.05);
        addBox(sh, 0.58, 0.50, 0.58, mCrate, 2.02, 0.67, 0);
        // Tier 2: labeled orange/teal parts bins, turbine housing & coiled tow ropes
        addBox(sh, 0.68, 0.42, 0.62, mOrange, -1.85, 1.63, 0);
        addBox(sh, 0.68, 0.42, 0.62, mTeal, -1.05, 1.63, 0);
        addCyl(sh, 0.28, 0.28, 0.82, 12, mSilver, 0.20, 1.72, 0, 0, 0, Math.PI / 2);
        addCyl(sh, 0.32, 0.32, 0.18, 14, mYellow, 1.48, 1.51, 0.04);
        addCyl(sh, 0.28, 0.28, 0.18, 14, mYellow, 1.48, 1.70, 0.04);
        // Tier 3: spare helicopter main rotor blades with safety tip stripes
        addBox(sh, 4.2, 0.07, 0.30, mBlack, 0, 2.48, 0.22);
        addBox(sh, 4.2, 0.07, 0.30, mDarkSteel, 0, 2.58, -0.18);
        addBox(sh, 0.48, 0.08, 0.31, mYellow, -1.78, 2.49, 0.22);
        addBox(sh, 0.48, 0.08, 0.31, mRed, 1.78, 2.59, -0.18);
        // Tier 4 (top): bulk crates
        addBox(sh, 1.12, 0.62, 0.82, mCardboard, -1.35, 3.67, 0);
        addBox(sh, 1.02, 0.56, 0.78, mCrate, 0.12, 3.64, 0);
        addBox(sh, 1.10, 0.66, 0.80, mCardboard, 1.55, 3.69, 0);
        props.add(sh);
      };

      // 3. Detailed Low-Profile Airport Helicopter Tug (true scale: 2.75m L x 1.42m W)
      const addAircraftTug = (x, z, yaw = 0, bodyMat = mYellow) => {
        const tug = new THREE.Group();
        tug.position.set(x, 0, z);
        tug.rotation.y = yaw;
        // Heavy lower chassis + flared side wheel-arch fenders
        addBox(tug, 1.42, 0.54, 2.75, bodyMat, 0, 0.58, 0);
        addBox(tug, 1.56, 0.14, 0.74, mDarkSteel, 0, 0.80, 0.86); // front fenders
        addBox(tug, 1.56, 0.14, 0.74, mDarkSteel, 0, 0.80, -0.86); // rear fenders
        // Sloped front engine hood & recessed dark radiator grille
        addBox(tug, 1.28, 0.30, 0.96, bodyMat, 0, 0.96, 0.78, 0.10, 0, 0);
        addBox(tug, 0.88, 0.30, 0.06, mBlack, 0, 0.66, 1.38);
        for (let gy = -0.08; gy <= 0.08; gy += 0.08) {
          addBox(tug, 0.78, 0.03, 0.08, mSilver, 0, 0.66 + gy, 1.39);
        }
        // Rear counterweight deck
        addBox(tug, 1.32, 0.22, 0.82, mDarkSteel, 0, 0.94, -0.92);
        // Heavy rubber front & rear push bumpers
        addBox(tug, 1.54, 0.22, 0.18, mBlack, 0, 0.46, 1.44);
        addBox(tug, 1.54, 0.22, 0.18, mBlack, 0, 0.46, -1.44);
        // Twin round headlights
        addCyl(tug, 0.10, 0.10, 0.06, 12, mHeadlight, -0.52, 0.74, 1.38, Math.PI / 2, 0, 0);
        addCyl(tug, 0.10, 0.10, 0.06, 12, mHeadlight, 0.52, 0.74, 1.38, Math.PI / 2, 0, 0);
        // Operator cockpit: contoured seat, steering column & wheel, angled windshield + roll-cage
        addBox(tug, 0.54, 0.14, 0.48, mBlack, 0, 0.94, -0.14);
        addBox(tug, 0.54, 0.46, 0.12, mBlack, 0, 1.20, -0.36);
        addCyl(tug, 0.035, 0.035, 0.46, 8, mDarkSteel, 0, 1.14, 0.28, -0.42, 0, 0);
        addCyl(tug, 0.18, 0.18, 0.045, 12, mBlack, 0, 1.34, 0.18, 1.12, 0, 0);
        // Angled front glass windshield
        addBox(tug, 1.16, 0.62, 0.05, mGlass, 0, 1.44, 0.38, -0.18, 0, 0);
        // 4 roll-cage posts, canopy roof & glowing amber beacon
        for (const px of [-0.58, 0.58]) {
          for (const pz of [-0.46, 0.38]) {
            addBox(tug, 0.06, 0.92, 0.06, mDarkSteel, px, 1.34, pz);
          }
        }
        addBox(tug, 1.28, 0.07, 0.96, mDarkSteel, 0, 1.82, -0.04);
        addCyl(tug, 0.10, 0.12, 0.18, 10, mBeacon, 0, 1.94, -0.04);
        // 4 chunky grooved rubber tires + silver rims
        for (const wx of [-0.76, 0.76]) {
          for (const wz of [-0.86, 0.86]) {
            addCyl(tug, 0.34, 0.34, 0.26, 14, mBlack, wx, 0.34, wz, 0, 0, Math.PI / 2);
            addCyl(tug, 0.17, 0.17, 0.28, 10, mSilver, wx, 0.34, wz, 0, 0, Math.PI / 2);
          }
        }
        // Forked A-frame helicopter towbar with dual caster wheels & red coupler head
        addCyl(tug, 0.045, 0.045, 2.20, 8, mYellow, 0, 0.38, 2.52, Math.PI / 2, 0, 0);
        addBox(tug, 0.56, 0.08, 0.16, mRed, 0, 0.38, 3.62);
        addCyl(tug, 0.10, 0.10, 0.06, 10, mBlack, -0.20, 0.12, 3.25, 0, 0, Math.PI / 2);
        addCyl(tug, 0.10, 0.10, 0.06, 10, mBlack,  0.20, 0.12, 3.25, 0, 0, Math.PI / 2);
        props.add(tug);
      };

      // 4. Flight Ops / Dispatch Workstation (true scale: 2.3m L-desk, dual radar monitors, chair & flight board)
      const addOpsDesk = (x, z, yaw = 0) => {
        const dk = new THREE.Group();
        dk.position.set(x, 0, z);
        dk.rotation.y = yaw;
        // Main desk top (0.78m height) + L-return wing
        addBox(dk, 2.35, 0.08, 1.02, mLightWood, 0, 0.78, 0);
        addBox(dk, 0.85, 0.08, 1.10, mLightWood, -0.75, 0.78, 0.96);
        // Steel frame legs & 3-drawer file pedestal
        addBox(dk, 0.58, 0.74, 0.90, mDarkSteel, 0.84, 0.37, 0);
        for (let i = 0; i < 3; i++) {
          addBox(dk, 0.44, 0.025, 0.03, mSilver, 0.84, 0.19 + i * 0.21, 0.46);
        }
        addBox(dk, 0.08, 0.74, 0.90, mDarkSteel, -1.10, 0.37, 0);
        addBox(dk, 0.76, 0.74, 0.08, mDarkSteel, -0.75, 0.37, 1.44);
        addBox(dk, 1.88, 0.52, 0.06, mSteel, -0.14, 0.48, -0.45);
        // Dual angled widescreen monitors with real canvas radar & fleet-ops textures!
        for (const [mx, rot, scrMat] of [[-0.44, 0.18, mScreenRadar], [0.30, -0.18, mScreenOps]]) {
          const mon = new THREE.Group();
          mon.position.set(mx, 0.82, -0.18);
          mon.rotation.y = rot;
          addBox(mon, 0.10, 0.18, 0.08, mBlack, 0, 0.09, 0);
          addBox(mon, 0.26, 0.025, 0.18, mBlack, 0, 0.015, 0.02);
          addBox(mon, 0.68, 0.42, 0.05, mBlack, 0, 0.36, 0.02);
          addBox(mon, 0.62, 0.36, 0.02, scrMat, 0, 0.36, 0.05);
          dk.add(mon);
        }
        // Keyboard, mouse, desktop tower, desk lamp & coffee mug
        addBox(dk, 0.44, 0.025, 0.16, mBlack, -0.06, 0.835, 0.20);
        addBox(dk, 0.08, 0.025, 0.12, mBlack, 0.26, 0.835, 0.20);
        addBox(dk, 0.24, 0.46, 0.46, mBlack, -0.94, 1.05, -0.12);
        addCyl(dk, 0.055, 0.05, 0.11, 10, mWhite, 0.74, 0.88, 0.22);
        // Swivel office chair with armrests
        const ch = new THREE.Group();
        ch.position.set(0.05, 0, 0.86);
        ch.rotation.y = -0.28;
        addCyl(ch, 0.04, 0.04, 0.38, 8, mSilver, 0, 0.24, 0);
        addCyl(ch, 0.30, 0.32, 0.05, 5, mBlack, 0, 0.05, 0);
        addBox(ch, 0.52, 0.09, 0.50, mDarkSteel, 0, 0.48, 0);
        addBox(ch, 0.50, 0.56, 0.09, mDarkSteel, 0, 0.78, 0.22);
        addBox(ch, 0.06, 0.05, 0.36, mBlack, -0.27, 0.64, 0.02);
        addBox(ch, 0.06, 0.05, 0.36, mBlack,  0.27, 0.64, 0.02);
        dk.add(ch);
        // Rolling flight-schedule whiteboard next to desk
        const wb = new THREE.Group();
        wb.position.set(-1.95, 0, -0.25);
        wb.rotation.y = 0.42;
        addBox(wb, 1.55, 1.05, 0.07, mDarkSteel, 0, 1.48, 0);
        addBox(wb, 1.45, 0.95, 0.08, mWhite, 0, 1.48, 0.01);
        addBox(wb, 0.06, 1.85, 0.06, mSteel, -0.76, 0.95, 0);
        addBox(wb, 0.06, 1.85, 0.06, mSteel,  0.76, 0.95, 0);
        addBox(wb, 0.08, 0.06, 0.62, mDarkSteel, -0.76, 0.06, 0);
        addBox(wb, 0.08, 0.06, 0.62, mDarkSteel,  0.76, 0.06, 0);
        dk.add(wb);
        props.add(dk);
      };

      // 5. Cozy Pilot Lounge (true scale: 2.4m 3-seater + 1.7m loveseat, wood coffee table & tall stainless fridge)
      const addPilotLounge = (x, z, yaw = 0) => {
        const lg = new THREE.Group();
        lg.position.set(x, 0, z);
        lg.rotation.y = yaw;
        // Bordered area rug
        const rug = addBox(lg, 5.4, 0.025, 4.0, mRug, 0, 0.015, 0);
        rug.userData._noCelOutline = true;
        const makeSofa = (seats, sx, sz, syaw) => {
          const sf = new THREE.Group();
          sf.position.set(sx, 0, sz);
          sf.rotation.y = syaw;
          const len = seats * 0.72 + 0.38;
          // Wooden tapered feet
          for (const fx of [-len * 0.45, len * 0.45]) {
            for (const fz of [-0.36, 0.36]) {
              addCyl(sf, 0.04, 0.028, 0.14, 8, mWood, fx, 0.07, fz);
            }
          }
          addBox(sf, len, 0.24, 0.92, mCouch, 0, 0.26, 0); // lower frame
          // Individual seat & backrest cushions for authentic sofa silhouette!
          const cw = (len - 0.42) / seats;
          for (let i = 0; i < seats; i++) {
            const cx = -((seats - 1) * 0.5) * cw + i * cw;
            addBox(sf, cw - 0.04, 0.17, 0.76, mCouchCushion, cx, 0.46, 0.07);
            addBox(sf, cw - 0.04, 0.42, 0.22, mCouchCushion, cx, 0.72, -0.30, -0.14, 0, 0);
          }
          addBox(sf, len, 0.56, 0.18, mCouch, 0, 0.62, -0.40); // outer back shell
          addBox(sf, 0.20, 0.48, 0.94, mCouch, -len * 0.5 + 0.10, 0.48, 0); // left arm
          addBox(sf, 0.20, 0.48, 0.94, mCouch,  len * 0.5 - 0.10, 0.48, 0); // right arm
          // Throw pillows
          addBox(sf, 0.34, 0.32, 0.14, mOrange, -len * 0.34, 0.68, -0.14, -0.20, 0.28, 0.10);
          addBox(sf, 0.34, 0.32, 0.14, mCrate,   len * 0.34, 0.68, -0.14, -0.20, -0.24, -0.08);
          lg.add(sf);
        };
        makeSofa(3, -0.35, -1.32, 0);
        makeSofa(2,  1.80,  0.30, -Math.PI / 2);
        // Wood-and-steel coffee table with lower shelf, chart & mugs
        addBox(lg, 1.55, 0.06, 0.84, mWood, -0.25, 0.45, 0.28);
        addBox(lg, 1.38, 0.04, 0.68, mDarkSteel, -0.25, 0.18, 0.28);
        for (const lx of [-0.96, 0.46]) {
          for (const lz of [-0.08, 0.64]) {
            addBox(lg, 0.06, 0.44, 0.06, mBlack, lx, 0.22, lz);
          }
        }
        addBox(lg, 0.56, 0.018, 0.40, mWhite, -0.44, 0.49, 0.26, 0, 0.18, 0);
        addCyl(lg, 0.055, 0.05, 0.11, 10, mOrange, 0.16, 0.53, 0.36);
        addCyl(lg, 0.055, 0.05, 0.11, 10, mWhite, -0.02, 0.53, 0.14);
        // Tall stainless-steel hangar refrigerator + coffee counter
        addBox(lg, 0.82, 1.72, 0.78, mSilver, -2.25, 0.86, -1.32);
        addBox(lg, 0.84, 0.03, 0.04, mDarkSteel, -2.25, 1.24, -0.92); // freezer seam
        addBox(lg, 0.04, 0.34, 0.05, mDarkSteel, -1.94, 1.44, -0.90); // freezer handle
        addBox(lg, 0.04, 0.48, 0.05, mDarkSteel, -1.94, 0.86, -0.90); // fridge handle
        lg.add(new THREE.Object3D());
        props.add(lg);
      };

      // 6. Yellow Rolling Aircraft Maintenance Stair Stand (classic helicopter hangar piece!)
      const addMaintenanceStand = (x, z, yaw = 0) => {
        const st = new THREE.Group();
        st.position.set(x, 0, z);
        st.rotation.y = yaw;
        // Top work platform (1.45m high)
        addBox(st, 1.10, 0.08, 1.05, mDarkSteel, 0, 1.45, -0.35);
        // 4 vertical frame legs + wheels
        for (const lx of [-0.52, 0.52]) {
          addBox(st, 0.06, 1.45, 0.06, mYellow, lx, 0.72, -0.84);
          addBox(st, 0.06, 1.45, 0.06, mYellow, lx, 0.72,  0.14);
          // Safety top guardrails
          addBox(st, 0.05, 0.92, 0.05, mYellow, lx, 1.92, -0.84);
          addBox(st, 0.05, 0.92, 0.05, mYellow, lx, 1.92,  0.14);
          addBox(st, 0.05, 0.05, 1.04, mYellow, lx, 2.36, -0.35);
          // Diagonal stair stringer & handrail
          addBox(st, 0.06, 0.10, 1.65, mYellow, lx, 0.72, 0.72, 0.86, 0, 0);
          addBox(st, 0.05, 0.05, 1.65, mYellow, lx, 1.46, 0.72, 0.86, 0, 0);
          addCyl(st, 0.08, 0.08, 0.06, 10, mBlack, lx, 0.08, -0.84, 0, 0, Math.PI / 2);
          addCyl(st, 0.08, 0.08, 0.06, 10, mBlack, lx, 0.08,  1.24, 0, 0, Math.PI / 2);
        }
        addBox(st, 1.08, 0.05, 0.05, mYellow, 0, 2.36, -0.84); // rear safety rail
        // 5 anti-slip stair treads
        for (let i = 0; i < 5; i++) {
          const ty = 0.24 + i * 0.24;
          const tz = 1.18 - i * 0.22;
          addBox(st, 1.00, 0.05, 0.24, mDarkSteel, 0, ty, tz);
        }
        props.add(st);
      };

      // 7. True-Scale 55-Gallon Steel Oil Drum Cluster (r = 0.29m, h = 0.90m with rolling hoops!)
      const addDrumCluster = (x, z) => {
        const dc = new THREE.Group();
        dc.position.set(x, 0, z);
        const makeDrum = (mat, dx, dz) => {
          addCyl(dc, 0.29, 0.29, 0.90, 14, mat, dx, 0.45, dz);
          addCyl(dc, 0.305, 0.305, 0.04, 14, mDarkSteel, dx, 0.30, dz);
          addCyl(dc, 0.305, 0.305, 0.04, 14, mDarkSteel, dx, 0.60, dz);
        };
        makeDrum(mBlue, 0, 0);
        makeDrum(mRed, 0.66, 0.16);
        makeDrum(mYellow, 0.26, 0.64);
        props.add(dc);
      };

      const addCone = (x, z) => {
        addBox(props, 0.38, 0.05, 0.38, mBlack, x, 0.025, z);
        addCyl(props, 0.05, 0.16, 0.58, 10, mOrange, x, 0.33, z);
        addCyl(props, 0.09, 0.12, 0.12, 10, mWhite, x, 0.40, z);
      };

      // 8. Back Wall Hangar Sign ("HANGAR 04 · CO-OP FLIGHT OPS") & Base Hazard Stripe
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
      props.add(signMesh);

      // Yellow baseboard stripe & pillar fire extinguishers along back wall
      const baseStripe = addBox(props, 96, 0.38, 0.10, mYellow, 0, 0.20, -23.02);
      baseStripe.userData._noCelOutline = true;
      for (const px of [-28, -12, 4, 20, 36]) {
        addCyl(props, 0.11, 0.11, 0.60, 10, mRed, px + 0.52, 1.45, -22.55);
        addBox(props, 0.10, 0.10, 0.12, mBlack, px + 0.52, 1.80, -22.55);
      }

      // === PLACEMENT AROUND THE 4-BAY HANGAR ===
      // Back wall parts shelving racks
      addPartsShelf(-25.5, -21.3, 0);
      addPartsShelf(-10.5, -21.3, 0);
      addPartsShelf(  5.5, -21.3, 0);
      addPartsShelf( 21.5, -21.3, 0);

      // Rolling red mechanic tool towers (between bays & foreground work zones)
      addToolbox(-13.4, -13.5,  0.22, true);
      addToolbox(  1.8, -14.2, -0.15, true);
      addToolbox( 17.2, -13.5,  0.18, true);
      addToolbox(-16.5,  13.8,  0.48, true);
      addToolbox( 20.8,  13.4, -0.52, false);

      // Rolling yellow aircraft maintenance stair stand between Bay 2 & Bay 3!
      addMaintenanceStand(1.8, -8.4, 0.38);

      // Oil drum clusters near back racks
      addDrumCluster(-18.2, -20.5);
      addDrumCluster( -2.8, -20.5);
      addDrumCluster( 13.5, -20.5);
      addDrumCluster( 28.5, -20.5);

      // Two Aircraft Tugs (yellow tug foreground-left, orange tug mid-right!)
      addAircraftTug(-12.2, 16.5,  0.62, mYellow);
      addAircraftTug( 18.0, 12.2, -0.78, mOrange);

      // Flight Ops Dispatch Desk with dual radar monitors & whiteboard (foreground center-left)
      addOpsDesk(-0.6, 18.4, 0.16);

      // Cozy Pilot Lounge with tufted couches, coffee table & tall stainless fridge (foreground right!)
      addPilotLounge(10.8, 18.6, -0.22);

      // Safety cones framing the foreground work & tug lanes
      addCone(-18.0, 11.8);
      addCone( -7.8, 12.2);
      addCone( 14.2, 11.8);
      addCone( 22.8, 11.8);

      // Apply the game's EXACT 3-band comic cel-shading + GPU ink outlines & crisp creases to EVERY prop!
      if (typeof window.applyGlobalCelShading === 'function') {
        window.applyGlobalCelShading(props, { outlineWidth: 0.015, addCreases: true, creaseAngle: 28 });
      }
      g.add(props);
    }

    getShowroomBayTransform(slotIdx) {
      // Clean 4-bay echelon front-3/4 hangar lineup (~50 deg yaw) so every fuselage livery & tailboom is prominently displayed!
      const bays = [
        { x: -19.5, z:  2.2, yaw: 0.88 },
        { x:  -4.5, z: -2.2, yaw: 0.88 },
        { x:  10.5, z:  2.2, yaw: 0.88 },
        { x:  25.5, z: -2.2, yaw: 0.88 }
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

        vis.root.visible = true;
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

    sanitizeRoomCode(raw) {
      return String(raw || '')
        .trim()
        .replace(/[\s_]+/g, '-')
        .replace(/[^0-9A-Za-z-]/g, '')
        .replace(/-+/g, '-')
        .replace(/^-+|-+$/g, '')
        .toUpperCase()
        .slice(0, 16);
    }

    hostRoom(localPlayer, customRoomName = '') {
      this.leaveRoom();
      const customCode = this.sanitizeRoomCode(customRoomName);
      const isCustom = Boolean(customCode);
      const code = customCode || String(Math.floor(1000 + Math.random() * 9000));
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
            this._emitStatus(`Room ${code} ready! Share the room name with your crew.`);
            this._emitLobby();
          });
          this.peer.on('connection', (conn) => {
            this._wireHostClientConn(conn);
          });
          this.peer.on('error', (err) => {
            if (err && err.type === 'unavailable-id') {
              const msg = isCustom
                ? `Room "${code}" is already in use — pick another name.`
                : `Room ${code} was busy — please click Host Game again.`;
              console.warn('[MP] PeerJS room name collision:', code, err);
              this.leaveRoom();
              this._emitStatus(msg, true);
              if (this.onHostError) this.onHostError(msg);
              return;
            }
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
      const code = this.sanitizeRoomCode(rawCode);
      if (!code) {
        this._emitStatus('Please enter a room name or code.', true);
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
        raceLaps: this.raceLaps || 3,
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
        if (msg.raceLaps) this.raceLaps = Number(msg.raceLaps) || 3;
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
        if (msg.raceLaps) this.raceLaps = Number(msg.raceLaps) || 3;
        this.inShift = true;
        this.claimedTargets.clear();
        for (const p of this.players.values()) {
          p.score = 0;
          p.trees = 0;
          p.landedForEnd = false;
          p.bestLapMs = 0;
          p.totalTimeMs = 0;
          p.finishedRace = false;
          p.raceProgress = 0;
          p.runs = 0;
        }
        this._spawnRemoteVisuals();
        if (this.onStartShift) {
          this.onStartShift({
            mapSeed: msg.mapSeed,
            mode: this.gameMode,
            season: msg.season,
            slotIdx: this.getLocalSlotIndex(),
            initialTurn: msg.initialTurn || null,
            raceLaps: this.raceLaps
          });
        }
        return;
      }

      if (msg.type === 'shift_rtb') {
        if (this.role === 'host' && !fromBC) {
          for (const [pid, conn] of this.clientConns.entries()) {
            if (pid !== msg.from && conn && conn.open) {
              try { conn.send(msg); } catch (_) {}
            }
          }
        }
        if (this.onShiftRtb) this.onShiftRtb();
        return;
      }

      if (msg.type === 'landed_rtb') {
        if (this.role === 'host' && !fromBC) {
          for (const [pid, conn] of this.clientConns.entries()) {
            if (pid !== msg.from && conn && conn.open) {
              try { conn.send(msg); } catch (_) {}
            }
          }
        }
        const p = this.players.get(msg.from);
        if (p) p.landedForEnd = Boolean(msg.landed);
        return;
      }

      if (msg.type === 'restart_req' && this.role === 'host') {
        this._launchNewShiftFromHost();
        return;
      }

      if (msg.type === 'cd_turn') {
        if (this.role === 'host' && !fromBC) {
          for (const [pid, conn] of this.clientConns.entries()) {
            if (pid !== msg.from && conn && conn.open) {
              try { conn.send(msg); } catch (_) {}
            }
          }
        }
        if (this.onCowDartsTurn) this.onCowDartsTurn(msg);
        return;
      }

      if (msg.type === 'cd_pickup') {
        if (this.role === 'host' && !fromBC) {
          for (const [pid, conn] of this.clientConns.entries()) {
            if (pid !== msg.from && conn && conn.open) {
              try { conn.send(msg); } catch (_) {}
            }
          }
        }
        if (this.onCowDartsPickup) this.onCowDartsPickup(msg);
        return;
      }

      if (msg.type === 'cd_launch') {
        if (this.role === 'host' && !fromBC) {
          for (const [pid, conn] of this.clientConns.entries()) {
            if (pid !== msg.from && conn && conn.open) {
              try { conn.send(msg); } catch (_) {}
            }
          }
        }
        if (this.onCowDartsLaunch) this.onCowDartsLaunch(msg);
        return;
      }

      if (msg.type === 'cd_score') {
        if (this.role === 'host' && !fromBC) {
          for (const [pid, conn] of this.clientConns.entries()) {
            if (pid !== msg.from && conn && conn.open) {
              try { conn.send(msg); } catch (_) {}
            }
          }
        }
        const p = this.players.get(msg.pilotId);
        if (p) {
          p.score = (p.score || 0) + (msg.points || 0);
          p.trees = (p.trees || 0) + 1;
        }
        if (this.onCowDartsScore) this.onCowDartsScore(msg);
        return;
      }

      if (msg.type === 'chat_msg') {
        if (this.role === 'host' && !fromBC) {
          for (const [pid, conn] of this.clientConns.entries()) {
            if (pid !== msg.from && conn && conn.open) {
              try { conn.send(msg); } catch (_) {}
            }
          }
        }
        if (this.onChatMessage) this.onChatMessage(msg);
        return;
      }

      if (msg.type === 'shift_end') {
        if (this.role === 'host' && !fromBC) {
          for (const [pid, conn] of this.clientConns.entries()) {
            if (pid !== msg.from && conn && conn.open) {
              try { conn.send(msg); } catch (_) {}
            }
          }
        }
        if (this.onShiftEnded) this.onShiftEnded();
        return;
      }

      if (msg.type === 'return_lobby') {
        if (this.role === 'host' && !fromBC) {
          for (const [pid, conn] of this.clientConns.entries()) {
            if (pid !== msg.from && conn && conn.open) {
              try { conn.send(msg); } catch (_) {}
            }
          }
        }
        this._resetToWaitingRoom();
        return;
      }

      if (msg.type === 'heli_state') {
        // Ignore stale in-flight packets once we've returned to the Hangar Waiting Room!
        if (!this.inShift) return;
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
        if (this.gameMode === 'cow_darts' && msg.ct > 0 && this.onCowDartsPickup) {
          this.onCowDartsPickup({ pickedUp: true, from: msg.from });
        }
        return;
      }

      if (msg.type === 'target_claim') {
        if (this.role === 'host' && !fromBC) {
          for (const [pid, conn] of this.clientConns.entries()) {
            if (pid !== msg.from && conn && conn.open) {
              try { conn.send(msg); } catch (_) {}
            }
          }
        }
        if (msg.treeId !== undefined && msg.treeId !== null) {
          this.claimedTargets.set(msg.from, msg.treeId);
        } else {
          this.claimedTargets.delete(msg.from);
        }
        if (this.onRemoteTargetClaim) this.onRemoteTargetClaim(msg.treeId, msg.from);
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

      if (msg.type === 'tree_dropped') {
        if (this.role === 'host' && !fromBC) {
          for (const [pid, conn] of this.clientConns.entries()) {
            if (pid !== msg.from && conn && conn.open) {
              try { conn.send(msg); } catch (_) {}
            }
          }
        }
        if (this.onRemoteTreeDropped) this.onRemoteTreeDropped(msg);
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

      if (msg.type === 'wf_douse') {
        if (this.role === 'host' && !fromBC) {
          for (const [pid, conn] of this.clientConns.entries()) {
            if (pid !== msg.from && conn && conn.open) {
              try { conn.send(msg); } catch (_) {}
            }
          }
        }
        if (this.onWildfireDouse) this.onWildfireDouse(msg);
        return;
      }

      if (msg.type === 'wf_sync') {
        if (msg.scores && Array.isArray(msg.scores)) {
          for (const s of msg.scores) {
            const p = this.players.get(s.id);
            if (p) {
              p.score = s.score || 0;
              p.trees = s.trees || 0;
            }
          }
        }
        if (this.onWildfireSync) this.onWildfireSync(msg);
        return;
      }

      if (msg.type === 'wf_end') {
        if (msg.scores && Array.isArray(msg.scores)) {
          for (const s of msg.scores) {
            const p = this.players.get(s.id);
            if (p) {
              p.score = s.score || 0;
              p.trees = s.trees || 0;
            }
          }
        }
        if (this.onWildfireEnd) this.onWildfireEnd(msg);
        return;
      }

      if (msg.type === 'tt_turn') {
        if (this.role === 'host' && !fromBC) {
          for (const [pid, conn] of this.clientConns.entries()) {
            if (pid !== msg.from && conn && conn.open) {
              try { conn.send(msg); } catch (_) {}
            }
          }
        }
        if (this.onTimeTrialTurn) this.onTimeTrialTurn(msg);
        return;
      }

      if (msg.type === 'tt_finish') {
        if (this.role === 'host' && !fromBC) {
          for (const [pid, conn] of this.clientConns.entries()) {
            if (pid !== msg.from && conn && conn.open) {
              try { conn.send(msg); } catch (_) {}
            }
          }
        }
        const p = this.players.get(msg.pilotId);
        if (p) {
          p.runs = (p.runs || 0) + 1;
          if (msg.runTimeMs > 0 && (!p.bestLapMs || msg.runTimeMs < p.bestLapMs)) {
            p.bestLapMs = msg.runTimeMs;
          }
          p.score = p.bestLapMs || 0;
        }
        if (this.onTimeTrialFinish) this.onTimeTrialFinish(msg);
        return;
      }

      if (msg.type === 'race_prog') {
        if (this.role === 'host' && !fromBC) {
          for (const [pid, conn] of this.clientConns.entries()) {
            if (pid !== msg.from && conn && conn.open) {
              try { conn.send(msg); } catch (_) {}
            }
          }
        }
        const p = this.players.get(msg.from);
        if (p) {
          p.raceProgress = msg.progress || 0;
          if (msg.bestLapMs > 0 && (!p.bestLapMs || msg.bestLapMs < p.bestLapMs)) {
            p.bestLapMs = msg.bestLapMs;
          }
          if (msg.finished) {
            p.finishedRace = true;
            p.totalTimeMs = msg.totalTimeMs || p.totalTimeMs || 0;
          }
        }
        if (this.onRaceProgress) this.onRaceProgress(msg);
        return;
      }

      if (msg.type === 'thief_event') {
        if (this.role === 'host' && !fromBC) {
          for (const [pid, conn] of this.clientConns.entries()) {
            if (pid !== msg.from && conn && conn.open) {
              try { conn.send(msg); } catch (_) {}
            }
          }
        }
        if (msg.scores && Array.isArray(msg.scores)) {
          for (const s of msg.scores) {
            const p = this.players.get(s.id);
            if (p) {
              p.score = s.score || 0;
              p.trees = s.trees || 0;
            }
          }
        }
        if (this.onTreeThiefEvent) this.onTreeThiefEvent(msg);
        return;
      }

      if (msg.type === 'supply_ev') {
        if (this.role === 'host' && !fromBC) {
          for (const [pid, conn] of this.clientConns.entries()) {
            if (pid !== msg.from && conn && conn.open) {
              try { conn.send(msg); } catch (_) {}
            }
          }
        }
        if (msg.scores && Array.isArray(msg.scores)) {
          for (const s of msg.scores) {
            const p = this.players.get(s.id);
            if (p) {
              p.score = s.score || 0;
              p.trees = s.trees || 0;
            }
          }
        }
        if (this.onSupplyEvent) this.onSupplyEvent(msg);
        return;
      }

      if (msg.type === 'tower_ev') {
        if (this.role === 'host' && !fromBC) {
          for (const [pid, conn] of this.clientConns.entries()) {
            if (pid !== msg.from && conn && conn.open) {
              try { conn.send(msg); } catch (_) {}
            }
          }
        }
        const p = this.players.get(msg.from);
        if (p) {
          p.score = msg.height || 0;
          p.trees = Math.max(p.trees || 0, msg.peak || msg.height || 0);
        }
        if (this.onTowerEvent) this.onTowerEvent(msg);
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

    setRaceLaps(laps) {
      if (this.role !== 'host' || this.inShift) return;
      this.raceLaps = Math.max(1, Math.min(10, Number(laps) || 3));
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

    _launchNewShiftFromHost() {
      if (this.role !== 'host') return;
      const modeEl = document.getElementById('mp-mode-select');
      if (modeEl && modeEl.value) this.gameMode = modeEl.value;
      const lapsEl = document.getElementById('mp-laps-select');
      if (lapsEl && lapsEl.value) this.raceLaps = Math.max(1, Math.min(10, Number(lapsEl.value) || 3));
      const mapSeed = Math.floor(100000 + Math.random() * 899999);
      const season = 'autumn';
      this.inShift = true;
      this.claimedTargets.clear();
      for (const p of this.players.values()) {
        p.score = 0;
        p.trees = 0;
        p.landedForEnd = false;
        p.bestLapMs = 0;
        p.totalTimeMs = 0;
        p.finishedRace = false;
        p.raceProgress = 0;
        p.runs = 0;
      }
      let initialTurn = null;
      if (this.gameMode === 'cow_darts' || this.gameMode === 'time_trial') {
        const ordered = Array.from(this.players.values()).sort((a, b) => (a.slotIdx || 0) - (b.slotIdx || 0));
        if (ordered.length > 0) {
          initialTurn = { turnIdx: 0, round: 1, activeId: ordered[0].id };
        }
      }
      this._sendToAll({
        type: 'start_shift',
        mapSeed,
        mode: this.gameMode,
        season,
        initialTurn,
        raceLaps: this.raceLaps
      });
      this._spawnRemoteVisuals();
      if (this.onStartShift) {
        this.onStartShift({
          mapSeed,
          mode: this.gameMode,
          season,
          slotIdx: this.getLocalSlotIndex(),
          initialTurn,
          raceLaps: this.raceLaps
        });
      }
    }

    _checkAllReadyAutoStart() {
      if (this.role !== 'host' || this.inShift) return;
      const list = Array.from(this.players.values());
      if (list.length < 2) return;
      if (list.every((p) => p.ready)) {
        this._launchNewShiftFromHost();
      }
    }

    _spawnRemoteVisuals() {
      this._clearRemoteVisuals();
      if (!this.game || !this.game.scene) return;
      for (const p of this.players.values()) {
        if (p.id === this.localId) continue;
        const vis = new RemoteHeliVisual(this.game.scene, p.id, p, p.liveryUrl);
        // Place remote visual immediately on its assigned helipad so it never flashes at (0,0,0)!
        if (p.slotIdx === 0 && window.HeliWorld && window.HeliWorld.HELI_START_POS) {
          const sp = window.HeliWorld.HELI_START_POS;
          vis.root.position.set(sp.x, sp.y, sp.z);
          vis.targetPos.set(sp.x, sp.y, sp.z);
        } else {
          const pad = this.getCoopPadForSlot(p.slotIdx);
          if (pad) {
            vis.root.position.set(pad.x, pad.y + 1.24, pad.z);
            vis.targetPos.set(pad.x, pad.y + 1.24, pad.z);
          }
        }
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
        const v = heli.velocity || { x: 0, y: 0, z: 0 };
        const q = heli.quaternion;
        const h = heli.hookPos || p;
        const hv = heli.hookVel || v;
        const ct = heli.carriedTrees ? heli.carriedTrees.length : 0;
        const rl = (heli.ropeLowered || ct > 0) ? 1 : 0;
        const rf = (heli.onGround && heli.fuel < 99.5) ? 1 : 0;
        this._sendToAll({
          type: 'heli_state',
          px: +p.x.toFixed(2),
          py: +p.y.toFixed(2),
          pz: +p.z.toFixed(2),
          vx: +v.x.toFixed(2),
          vy: +v.y.toFixed(2),
          vz: +v.z.toFixed(2),
          qx: +q.x.toFixed(4),
          qy: +q.y.toFixed(4),
          qz: +q.z.toFixed(4),
          qw: +q.w.toFixed(4),
          hx: +h.x.toFixed(2),
          hy: +h.y.toFixed(2),
          hz: +h.z.toFixed(2),
          hvx: +hv.x.toFixed(2),
          hvy: +hv.y.toFixed(2),
          hvz: +hv.z.toFixed(2),
          rpm: +(heli.rotorRPM !== undefined ? heli.rotorRPM : 1.0).toFixed(2),
          ct,
          cow: this.gameMode === 'cow_darts' ? 1 : 0,
          wf: (this.gameMode === 'team_wildfire' || this.gameMode === 'firestorm') ? 1 : 0,
          bf: +(this.game && this.game.wfBucketFill ? this.game.wfBucketFill : 0).toFixed(2),
          rl,
          rf
        });
      }
    }

    broadcastTargetClaim(treeId) {
      if (!this.active || !this.inShift) return;
      if (treeId !== undefined && treeId !== null) {
        this.claimedTargets.set(this.localId, treeId);
      } else {
        this.claimedTargets.delete(this.localId);
      }
      this._sendToAll({ type: 'target_claim', treeId });
    }

    getOtherClaimedTreeIds() {
      const ids = new Set();
      for (const [pid, tid] of this.claimedTargets.entries()) {
        if (pid !== this.localId && tid !== undefined && tid !== null) {
          ids.add(tid);
        }
      }
      return ids;
    }

    clearCoopHelipads() {
      if (this._coopPadsGroup && this._coopPadsGroup.parent) {
        this._coopPadsGroup.parent.remove(this._coopPadsGroup);
      }
      this._coopPadsGroup = null;
      this.coopPads = [];
    }

    /**
     * Spawns dedicated cel-shaded ground helipads for Players 2..4 (Slots 1..3)
     * while keeping ONLY ONE Fuel Truck on the map (at Slot 0)!
     */
    syncCoopHelipads(playerCount, getTerrainHeightFn) {
      this.clearCoopHelipads();
      if (!this.game || !this.game.scene || playerCount <= 1) return;

      const padLayouts = [
        { slotIdx: 1, label: 'PAD 2', x: 10.5, z: 16.0 },
        { slotIdx: 2, label: 'PAD 3', x: 10.5, z: 34.0 },
        { slotIdx: 3, label: 'PAD 4', x: -4.5, z: 34.0 }
      ];
      const needed = Math.min(padLayouts.length, Math.max(0, playerCount - 1));
      if (needed <= 0) return;

      const g = new THREE.Group();
      g.name = 'mp_coop_helipads';

      const mSlab = new THREE.MeshLambertMaterial({ color: 0x475569 });
      const mCurb = new THREE.MeshLambertMaterial({ color: 0x334155 });
      const mYellow = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
      const mBeacon = new THREE.MeshBasicMaterial({ color: 0x4ade80 });

      for (let i = 0; i < needed; i++) {
        const cfg = padLayouts[i];
        const baseY = typeof getTerrainHeightFn === 'function' ? getTerrainHeightFn(cfg.x, cfg.z) : 0;
        const surfaceY = baseY + 0.32;

        const pad = new THREE.Group();
        pad.position.set(cfg.x, baseY, cfg.z);

        // Raised concrete helipad slab (11m x 11m)
        const slab = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.34, 11.0), mSlab);
        slab.position.set(0, 0.15, 0);
        slab.receiveShadow = true;
        pad.add(slab);

        const skirt = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.22, 11.6), mCurb);
        skirt.position.set(0, 0.08, 0);
        pad.add(skirt);

        // Yellow perimeter border & H-circle markings
        const borderW = 10.0, t = 0.22;
        const nB = new THREE.Mesh(new THREE.BoxGeometry(borderW, 0.03, t), mYellow);
        nB.position.set(0, 0.33, -borderW * 0.5);
        const sB = new THREE.Mesh(new THREE.BoxGeometry(borderW, 0.03, t), mYellow);
        sB.position.set(0, 0.33, borderW * 0.5);
        const wB = new THREE.Mesh(new THREE.BoxGeometry(t, 0.03, borderW), mYellow);
        wB.position.set(-borderW * 0.5, 0.33, 0);
        const eB = new THREE.Mesh(new THREE.BoxGeometry(t, 0.03, borderW), mYellow);
        eB.position.set(borderW * 0.5, 0.33, 0);
        pad.add(nB, sB, wB, eB);

        const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 2.95, 28), mYellow);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(0, 0.335, 0);
        pad.add(ring);

        // Crisp yellow "H" in center
        const hL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 3.0), mYellow);
        hL.position.set(-0.95, 0.335, 0);
        const hR = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 3.0), mYellow);
        hR.position.set(0.95, 0.335, 0);
        const hC = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.03, 0.42), mYellow);
        hC.position.set(0, 0.335, 0);
        pad.add(hL, hR, hC);

        // 4 green corner helipad perimeter lights
        for (const cx of [-5.1, 5.1]) {
          for (const cz of [-5.1, 5.1]) {
            const led = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.16, 8), mBeacon);
            led.position.set(cx, 0.40, cz);
            pad.add(led);
          }
        }

        g.add(pad);
        this.coopPads.push({
          slotIdx: cfg.slotIdx,
          label: cfg.label,
          x: cfg.x,
          y: surfaceY,
          z: cfg.z,
          halfW: 5.5,
          halfD: 5.5
        });
      }

      if (typeof window.applyGlobalCelShading === 'function') {
        window.applyGlobalCelShading(g, { outlineWidth: 0.015, addCreases: true, creaseAngle: 30 });
      }
      this.game.scene.add(g);
      this._coopPadsGroup = g;
    }

    getCoopPadForSlot(slotIdx) {
      return this.coopPads.find((p) => p.slotIdx === slotIdx) || null;
    }

    getCoopPadSurfaceY(x, z) {
      for (const p of this.coopPads) {
        if (Math.abs(x - p.x) <= p.halfW && Math.abs(z - p.z) <= p.halfD) {
          return p.y;
        }
      }
      return null;
    }

    notifyTreeHooked(treeIdx) {
      if (!this.active || !this.inShift) return;
      this._sendToAll({ type: 'tree_hooked', treeIdx });
    }

    notifyTreeDropped(pos, vel, count = 1) {
      if (!this.active || !this.inShift || !pos || !vel) return;
      this._sendToAll({
        type: 'tree_dropped',
        px: +pos.x.toFixed(2),
        py: +pos.y.toFixed(2),
        pz: +pos.z.toFixed(2),
        vx: +vel.x.toFixed(2),
        vy: +vel.y.toFixed(2),
        vz: +vel.z.toFixed(2),
        count: Math.max(1, Math.min(4, count | 0))
      });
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

    getRankedStandings() {
      const list = Array.from(this.players.values());
      if (this.gameMode === 'time_trial') {
        return list.sort((a, b) => {
          const ab = a.bestLapMs > 0 ? a.bestLapMs : 1e12;
          const bb = b.bestLapMs > 0 ? b.bestLapMs : 1e12;
          if (ab !== bb) return ab - bb;
          return (a.slotIdx || 0) - (b.slotIdx || 0);
        });
      }
      if (this.gameMode === 'race') {
        return list.sort((a, b) => {
          if (a.finishedRace && b.finishedRace) {
            const td = (a.totalTimeMs || 1e12) - (b.totalTimeMs || 1e12);
            if (td !== 0) return td;
          } else if (a.finishedRace !== b.finishedRace) {
            return a.finishedRace ? -1 : 1;
          }
          const pd = (b.raceProgress || 0) - (a.raceProgress || 0);
          if (pd !== 0) return pd;
          return (a.slotIdx || 0) - (b.slotIdx || 0);
        });
      }
      return list.sort((a, b) => {
        const sd = (b.score || 0) - (a.score || 0);
        if (sd !== 0) return sd;
        const td = (b.trees || 0) - (a.trees || 0);
        if (td !== 0) return td;
        return (a.slotIdx || 0) - (b.slotIdx || 0);
      });
    }

    notifyShiftRtb() {
      if (!this.active || !this.inShift) return;
      this._sendToAll({ type: 'shift_rtb' });
    }

    setLocalLandedForEnd(landed) {
      if (!this.active || !this.inShift) return;
      const me = this.players.get(this.localId);
      const val = Boolean(landed);
      if (me && Boolean(me.landedForEnd) === val) return;
      if (me) me.landedForEnd = val;
      this._sendToAll({ type: 'landed_rtb', landed: val });
    }

    getLandedForEndStats() {
      let landed = 0;
      const total = this.players.size;
      for (const p of this.players.values()) {
        if (p.landedForEnd) landed++;
      }
      return { landed, total, allLanded: total > 0 && landed >= total };
    }

    requestRestartShift() {
      if (!this.active) return;
      if (this.role === 'host') {
        this._launchNewShiftFromHost();
      } else {
        this._sendToAll({ type: 'restart_req' });
      }
    }

    sendCowDartsTurn(turnIdx, round, activeId) {
      if (!this.active || !this.inShift) return;
      const pkt = { type: 'cd_turn', turnIdx, round, activeId };
      this._sendToAll(pkt);
      if (this.onCowDartsTurn) this.onCowDartsTurn(pkt);
    }

    sendCowDartsPickup(pickedUp = true) {
      if (!this.active || !this.inShift) return;
      const pkt = { type: 'cd_pickup', pickedUp: Boolean(pickedUp) };
      this._sendToAll(pkt);
    }

    sendCowDartsLaunch(pos, vel, nfzFoul = false) {
      if (!this.active || !this.inShift) return;
      const pkt = {
        type: 'cd_launch',
        from: this.localId,
        px: +pos.x.toFixed(2),
        py: +pos.y.toFixed(2),
        pz: +pos.z.toFixed(2),
        vx: +vel.x.toFixed(2),
        vy: +vel.y.toFixed(2),
        vz: +vel.z.toFixed(2),
        nfzFoul: Boolean(nfzFoul)
      };
      this._sendToAll(pkt);
      if (this.onCowDartsLaunch) this.onCowDartsLaunch(pkt);
    }

    sendCowDartsScore(pilotId, pilotName, points, label, dist) {
      if (!this.active || !this.inShift) return;
      const p = this.players.get(pilotId);
      if (p) {
        p.score = (p.score || 0) + (points || 0);
        p.trees = (p.trees || 0) + 1;
      }
      const pkt = {
        type: 'cd_score',
        pilotId,
        pilotName,
        points: points || 0,
        label: label || 'MISS!',
        dist: dist || 0,
        totalScore: p ? p.score : (points || 0)
      };
      this._sendToAll(pkt);
      if (this.onCowDartsScore) this.onCowDartsScore(pkt);
    }

    sendChatMessage(text) {
      if (!this.active) return;
      const clean = String(text || '').trim().slice(0, 140);
      if (!clean) return;
      const me = this.players.get(this.localId);
      const pkt = {
        type: 'chat_msg',
        from: this.localId,
        name: me ? me.name : 'Pilot',
        isHost: Boolean(me && me.isHost),
        text: clean
      };
      this._sendToAll(pkt);
      if (this.onChatMessage) this.onChatMessage(pkt);
    }

    sendWildfireDouse(x, z, radius, power) {
      if (!this.active || !this.inShift) return;
      this._sendToAll({
        type: 'wf_douse',
        from: this.localId,
        x: +x.toFixed(2),
        z: +z.toFixed(2),
        radius: +radius.toFixed(1),
        power: +power.toFixed(2)
      });
    }

    sendWildfireSync(states, status) {
      if (!this.active || !this.inShift || this.role !== 'host') return;
      const scores = Array.from(this.players.values()).map((p) => ({
        id: p.id,
        score: p.score || 0,
        trees: p.trees || 0
      }));
      this._sendToAll({
        type: 'wf_sync',
        states,
        status,
        scores
      });
    }

    sendWildfireEnd(won) {
      if (!this.active || !this.inShift || this.role !== 'host') return;
      const scores = Array.from(this.players.values()).map((p) => ({
        id: p.id,
        score: p.score || 0,
        trees: p.trees || 0
      }));
      this._sendToAll({
        type: 'wf_end',
        won: Boolean(won),
        scores
      });
    }

    sendTimeTrialTurn(turnIdx, round, activeId) {
      if (!this.active || !this.inShift) return;
      const pkt = { type: 'tt_turn', turnIdx, round, activeId };
      this._sendToAll(pkt);
      if (this.onTimeTrialTurn) this.onTimeTrialTurn(pkt);
    }

    sendTimeTrialFinish(pilotId, pilotName, runTimeMs) {
      if (!this.active || !this.inShift) return;
      const p = this.players.get(pilotId);
      if (p) {
        p.runs = (p.runs || 0) + 1;
        if (runTimeMs > 0 && (!p.bestLapMs || runTimeMs < p.bestLapMs)) {
          p.bestLapMs = runTimeMs;
        }
        p.score = p.bestLapMs || 0;
      }
      const pkt = {
        type: 'tt_finish',
        pilotId,
        pilotName,
        runTimeMs: Math.round(runTimeMs),
        bestLapMs: p ? p.bestLapMs : Math.round(runTimeMs),
        runs: p ? p.runs : 1
      };
      this._sendToAll(pkt);
      if (this.onTimeTrialFinish) this.onTimeTrialFinish(pkt);
    }

    sendRaceProgress(lap, gate, progress, bestLapMs, totalTimeMs, finished) {
      if (!this.active || !this.inShift) return;
      const me = this.players.get(this.localId);
      if (me) {
        me.raceProgress = progress || 0;
        if (bestLapMs > 0 && (!me.bestLapMs || bestLapMs < me.bestLapMs)) {
          me.bestLapMs = Math.round(bestLapMs);
        }
        if (finished) {
          me.finishedRace = true;
          me.totalTimeMs = Math.round(totalTimeMs || 0);
        }
      }
      const pkt = {
        type: 'race_prog',
        from: this.localId,
        lap,
        gate,
        progress: +(progress || 0).toFixed(2),
        bestLapMs: Math.round(bestLapMs || 0),
        totalTimeMs: Math.round(totalTimeMs || 0),
        finished: Boolean(finished)
      };
      this._sendToAll(pkt);
      if (this.onRaceProgress) this.onRaceProgress(pkt);
    }

    sendTreeThiefEvent(payload) {
      if (!this.active || !this.inShift) return;
      const scores = Array.from(this.players.values()).map((p) => ({
        id: p.id,
        score: p.score || 0,
        trees: p.trees || 0
      }));
      const pkt = Object.assign({ type: 'thief_event', from: this.localId, scores }, payload);
      this._sendToAll(pkt);
      if (this.onTreeThiefEvent) this.onTreeThiefEvent(pkt);
    }

    sendSupplyEvent(payload) {
      if (!this.active || !this.inShift) return;
      const scores = Array.from(this.players.values()).map((p) => ({
        id: p.id,
        score: p.score || 0,
        trees: p.trees || 0
      }));
      const pkt = Object.assign({ type: 'supply_ev', from: this.localId, scores }, payload);
      this._sendToAll(pkt);
      if (this.onSupplyEvent) this.onSupplyEvent(pkt);
    }

    sendTowerEvent(slotIdx, stackData, height, peak, extra = {}) {
      if (!this.active || !this.inShift) return;
      const me = this.players.get(this.localId);
      if (me) {
        me.score = height || 0;
        me.trees = Math.max(me.trees || 0, peak || height || 0);
      }
      const pkt = Object.assign(
        {
          type: 'tower_ev',
          from: this.localId,
          slotIdx,
          stack: stackData || [],
          height: height || 0,
          peak: peak || height || 0
        },
        extra
      );
      this._sendToAll(pkt);
      if (this.onTowerEvent) this.onTowerEvent(pkt);
    }

    notifyShiftEnded() {
      if (!this.active || !this.inShift) return;
      this._sendToAll({ type: 'shift_end' });
    }

    _resetToWaitingRoom() {
      this.inShift = false;
      this.clearCoopHelipads();
      this._clearRemoteVisuals();
      this.claimedTargets.clear();
      for (const p of this.players.values()) {
        p.ready = false;
        p.score = 0;
        p.trees = 0;
      }
      if (this.onReturnToLobby) this.onReturnToLobby();
      this._emitLobby();
    }

    requestReturnToLobby() {
      if (!this.active) return;
      this._sendToAll({ type: 'return_lobby' });
      this._resetToWaitingRoom();
    }

    leaveRoom() {
      this._clearRemoteVisuals();
      this.clearCoopHelipads();
      this.claimedTargets.clear();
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
