(function () {
  'use strict';

  const PEER_PREFIX = 'heliharvest-mp-';
  const PUBLIC_HUB_ID = 'heliharvest-public-hub-v1';
  const SEND_INTERVAL_MS = 28; // ~35 Hz smooth real-time state sync

  // True 1:1 main rotor target diameters (meters) matching js/helicopter.js
  const HELI_TARGET_ROTOR = {
    r22: 7.67,
    service1a: 9.8, // overall length for Kestrel
    md500: 10.69,
    littlebird: 10.31,
    phoenix: 14.02,
    uh60: 14.63,
    gull: 13.20,
    bluejay: 11.32,
    spark: 3.35,
    panther: 8.83,
    albatross: 11.94,
    paladin: 15.20
  };

  // Fallback overall lengths (meters) so NO remote/AI heli can EVER spawn at raw unscaled 1.0x!
  const HELI_TARGET_LEN = {
    r22: 8.76,
    service1a: 9.8,
    bluejay: 11.32,
    md500: 9.4,
    littlebird: 9.8,
    panther: 11.97,
    uh60: 15.6,
    gull: 15.87,
    albatross: 13.73,
    phoenix: 13.73,
    paladin: 19.76,
    spark: 3.35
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
      this.extraRotors = [];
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

      this.heliId = info.heliId || 'r22';
      this._loadModel(this.heliId, liveryUrl);
    }

    _loadModel(heliId, url) {
      if (typeof THREE.GLTFLoader === 'undefined') return;
      const targetUrl = url || (
        heliId === 'r22' ? 'assets/r22.glb' :
        heliId === 'service1a' ? 'assets/liveries/kestrel_timberline.glb' :
        heliId === 'md500' ? 'assets/liveries/sparrow_alpine_med.glb' :
        heliId === 'littlebird' ? 'assets/liveries/peregrine_pacific_charter.glb' :
        heliId === 'phoenix' ? 'assets/liveries/phoenix_skycrane.glb' :
        heliId === 'gull' ? 'assets/liveries/gull_coastal_utility.glb?v=21' :
        heliId === 'bluejay' ? 'assets/liveries/bluejay_bluejay_classic.glb?v=7' :
        heliId === 'spark' ? 'assets/liveries/spark_formula_electric.glb' :
        heliId === 'panther' ? 'assets/liveries/panther_olive_scout.glb' :
        heliId === 'albatross' ? 'assets/liveries/albatross_maritime_rescue.glb' :
        heliId === 'paladin' ? 'assets/liveries/paladin_naval_slate.glb?v=21' :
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
          let r22MainHub = null;
          let r22MainBlades = null;
          let r22TailMesh = null;
          const peregrineRotorParts = [];
          const sparrowMainParts = [];
          const sparrowTailParts = [];
          const sparkRotors = [];
          const glassMat = new THREE.MeshToonMaterial({
            color: 0x475569,
            transparent: false,
            opacity: 1.0,
            depthWrite: true,
            side: THREE.DoubleSide
          });

          root.traverse((obj) => {
            const rawNm = obj.name || '';
            const nm = rawNm.toLowerCase();
            if (rawNm === 'MainRotor' || nm.includes('main_rotor')) foundMain = obj;
            if (rawNm === 'TailRotor' || nm.includes('tail_rotor')) foundTail = obj;
            // R22 liveries exported without parent empties
            if (heliId === 'r22') {
              if (rawNm === 'Cylinder.001' || rawNm === 'Cylinder001') r22MainHub = obj;
              if (rawNm === 'Plane.001' || rawNm === 'Plane001') r22MainBlades = obj;
              if (rawNm === 'Circle.007' || rawNm === 'Circle007') r22TailMesh = obj;
            }
            // Peregrine (littlebird) liveries exported with flattened rotor_* nodes
            if (heliId === 'littlebird' && rawNm.startsWith('rotor_')) {
              peregrineRotorParts.push(obj);
            }
            // Sparrow (md500) liveries exported with flattened Object_* rotor parts
            if (heliId === 'md500') {
              if (rawNm === 'Object_10' || rawNm === 'Object_11' || rawNm === 'Object_13' || rawNm === 'Object_30') {
                sparrowMainParts.push(obj);
              }
              if (rawNm === 'Object_50' || rawNm === 'Object_28') {
                sparrowTailParts.push(obj);
              }
            }
            // Spark (Jetson ONE) 8 electric rotors
            if (heliId === 'spark' && /^rotor_\d+$/i.test(rawNm)) {
              sparkRotors.push(obj);
            }
            if (obj.isMesh) {
              obj.castShadow = true;
              obj.receiveShadow = true;
              if (nm === 'grass' || nm === 'glass' || nm.includes('window')) {
                obj.material = glassMat;
                obj.castShadow = false;
                obj.userData._noCelOutline = true;
                return;
              }
              const mats = obj.material ? (Array.isArray(obj.material) ? obj.material : [obj.material]) : [];
              const isDecal = rawNm.startsWith('Decal_') || rawNm.startsWith('Emblem_');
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

          // Reconstruct missing MainRotor / TailRotor pivots on liveries (matches js/helicopter.js 1:1!)
          root.updateMatrixWorld(true);
          if (!foundMain && heliId === 'r22' && (r22MainBlades || r22MainHub)) {
            const mrPivot = new THREE.Group();
            mrPivot.name = 'MainRotor';
            const pivotCenter = new THREE.Vector3(0, 0.926, -0.138);
            if (r22MainBlades) new THREE.Box3().setFromObject(r22MainBlades).getCenter(pivotCenter);
            mrPivot.position.copy(pivotCenter);
            root.add(mrPivot);
            mrPivot.updateMatrixWorld(true);
            if (r22MainHub) mrPivot.attach(r22MainHub);
            if (r22MainBlades) mrPivot.attach(r22MainBlades);
            foundMain = mrPivot;
          }
          if (!foundTail && heliId === 'r22' && r22TailMesh) {
            const trPivot = new THREE.Group();
            trPivot.name = 'TailRotor';
            const tc = new THREE.Vector3();
            new THREE.Box3().setFromObject(r22TailMesh).getCenter(tc);
            trPivot.position.copy(tc);
            root.add(trPivot);
            trPivot.updateMatrixWorld(true);
            trPivot.attach(r22TailMesh);
            foundTail = trPivot;
          }
          if (!foundMain && heliId === 'littlebird' && peregrineRotorParts.length > 0) {
            const mrPivot = new THREE.Group();
            mrPivot.name = 'MainRotor';
            mrPivot.position.copy(peregrineRotorParts[0].position);
            root.add(mrPivot);
            mrPivot.updateMatrixWorld(true);
            for (const rp of peregrineRotorParts) mrPivot.attach(rp);
            foundMain = mrPivot;
          }
          if (!foundMain && heliId === 'md500' && sparrowMainParts.length > 0) {
            const mrPivot = new THREE.Group();
            mrPivot.name = 'MainRotor';
            const mb = new THREE.Box3();
            for (const sp of sparrowMainParts) mb.expandByObject(sp);
            mb.getCenter(mrPivot.position);
            root.add(mrPivot);
            mrPivot.updateMatrixWorld(true);
            for (const sp of sparrowMainParts) mrPivot.attach(sp);
            foundMain = mrPivot;
          }
          if (!foundTail && heliId === 'md500' && sparrowTailParts.length > 0) {
            const trPivot = new THREE.Group();
            trPivot.name = 'TailRotor';
            const tb = new THREE.Box3();
            for (const tp of sparrowTailParts) tb.expandByObject(tp);
            tb.getCenter(trPivot.position);
            root.add(trPivot);
            trPivot.updateMatrixWorld(true);
            for (const tp of sparrowTailParts) trPivot.attach(tp);
            foundTail = trPivot;
          }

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

          // Scale to match exact 1:1 helicopter size (with universal overall-length fallback so NO heli ever spawns tiny!)
          const rawBox = new THREE.Box3().setFromObject(wrap);
          const rawSize = new THREE.Vector3();
          rawBox.getSize(rawSize);
          const rawMaxSpan = Math.max(0.001, Math.max(rawSize.x, rawSize.z));
          let scale = (HELI_TARGET_LEN[heliId] || 9.0) / rawMaxSpan;
          if (heliId === 'service1a' || heliId === 'spark') {
            scale = (HELI_TARGET_LEN[heliId] || 9.8) / rawMaxSpan;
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
          if (heliId === 'md500' && typeof window.buildSparrowMastExhaustVent === 'function') {
            this.modelWrap.add(window.buildSparrowMastExhaustVent());
          }
          if (window.applyGlobalCelShading) {
            window.applyGlobalCelShading(wrap, { outlineWidth: 0.013, addCreases: false });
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
          this.extraRotors = sparkRotors.map((r) => alignRemoteRotor(r)).filter(Boolean);
        },
        undefined,
        (err) => console.warn('[MP] Remote heli load failed:', targetUrl, err)
      );
    }

    _syncCarriedTrees(count, isCow = false, isCrate = false, slotIdx = 0) {
      const target = Math.max(0, Math.min(4, count | 0));
      const cowFlag = Boolean(isCow);
      const crateFlag = Boolean(isCrate);
      const sIdx = slotIdx | 0;
      if (
        target === this.carriedCount &&
        cowFlag === Boolean(this.carriedIsCow) &&
        crateFlag === Boolean(this.carriedIsCrate) &&
        sIdx === (this.carriedSlotIdx | 0)
      ) return;
      this.carriedCount = target;
      this.carriedIsCow = cowFlag;
      this.carriedIsCrate = crateFlag;
      this.carriedSlotIdx = sIdx;
      while (this.slungTreesGroup.children.length > 0) {
        this.slungTreesGroup.remove(this.slungTreesGroup.children[0]);
      }
      if (target === 0) return;

      if (crateFlag) {
        const slotColors = [0xdc2626, 0x2563eb, 0xd97706, 0x16a34a];
        const accentColors = [0xfef08a, 0xbae6fd, 0xfef9c3, 0xbbf7d0];
        const col = slotColors[((sIdx % 4) + 4) % 4];
        const acc = accentColors[((sIdx % 4) + 4) % 4];
        const g = new THREE.Group();
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(3.2, 2.2, 3.2),
          new THREE.MeshToonMaterial({ color: col })
        );
        const rimGeo = new THREE.BoxGeometry(3.34, 0.24, 3.34);
        const rimMat = new THREE.MeshToonMaterial({ color: 0x1e293b });
        const topRim = new THREE.Mesh(rimGeo, rimMat);
        topRim.position.y = 1.0;
        const botRim = new THREE.Mesh(rimGeo, rimMat);
        botRim.position.y = -1.0;
        const band = new THREE.Mesh(
          new THREE.BoxGeometry(3.28, 0.34, 3.28),
          new THREE.MeshBasicMaterial({ color: acc })
        );
        g.add(body, topRim, botRim, band);
        g.position.set(0, -3.6, 0);
        this.slungTreesGroup.add(g);
        if (window.applyGlobalCelShading) {
          window.applyGlobalCelShading(this.slungTreesGroup, { outlineWidth: 0.014, addCreases: false });
        }
        return;
      }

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
      this.isPouringWater = Boolean(pkt.wp);
      this.cropDustMode = Boolean(pkt.cd);
      this.isSpraying = Boolean(pkt.sp);
      if (this.cropDustMode) {
        if (!this._cropBoomGroup) {
          const bg = new THREE.Group();
          const barMat = new THREE.MeshToonMaterial({ color: 0x334155 });
          const nozMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
          const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 11.2, 6), barMat);
          boom.rotation.z = Math.PI / 2;
          boom.position.set(0, -0.82, -0.15);
          bg.add(boom);
          for (const nx of [-5.0, -3.2, -1.6, 1.6, 3.2, 5.0]) {
            const nz = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.22, 6), nozMat);
            nz.position.set(nx, -0.94, -0.15);
            bg.add(nz);
          }
          this.root.add(bg);
          this._cropBoomGroup = bg;
        }
        this._cropBoomGroup.visible = true;
      } else if (this._cropBoomGroup) {
        this._cropBoomGroup.visible = false;
      }
      if (this.bambiWaterMesh) {
        this.bambiWaterMesh.visible = (pkt.bf || 0) > 0.08;
      }
      if (pkt.ct !== undefined) {
        this._syncCarriedTrees(pkt.ct, Boolean(pkt.cow), Boolean(pkt.cr), pkt.slot || 0);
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
      this._tmpPredHook.copy(this.targetHookPos).addScaledVector(this.targetHookVel, predT * 0.9);

      const posK = 1 - Math.exp(-16.0 * dt);
      const rotK = 1 - Math.exp(-10.5 * dt);
      const hookK = 1 - Math.exp(-16.0 * dt);
      this.root.position.lerp(this._tmpPredPos, posK);
      this.root.quaternion.slerp(this.targetQuat, rotK);
      this.curHookPos.lerp(this._tmpPredHook, hookK);

      // Spin rotors (main, tail, plus Spark's 8 electric rotors!)
      const spin = Math.max(0.25, this.rotorRPM) * 26.0 * dt;
      if (this.mainRotor) this.mainRotor.rotation.y += spin;
      if (this.tailRotor) this.tailRotor.rotation.x += spin * 2.4;
      if (this.extraRotors && this.extraRotors.length > 0) {
        for (let i = 0; i < this.extraRotors.length; i++) {
          this.extraRotors[i].rotation.y += (i % 2 === 0 ? 1 : -1) * spin * 1.8;
        }
      }

      // Update smoothly interpolated rope visual & slung payload (pointing UP from hook->belly to avoid 180° flip singularity!)
      this._tmpTop.copy(this.root.position);
      this._tmpTop.y -= 1.0;
      const botPos = this.curHookPos;
      // Gently tether hook within physical rope bounds so network interpolation never stretches or snaps the line
      this._tmpDiff.copy(this._tmpTop).sub(botPos);
      let len = this._tmpDiff.length();
      if (!this.cropDustMode && (this.ropeLowered || this.carriedCount > 0 || this.bambiMode) && len > 0.3 && len < 42) {
        const clampedLen = THREE.MathUtils.clamp(len, 1.2, 13.5);
        if (Math.abs(clampedLen - len) > 0.05) {
          this._tmpDiff.multiplyScalar(clampedLen / len);
          botPos.copy(this._tmpTop).sub(this._tmpDiff);
          len = clampedLen;
        }
        this.ropeGroup.visible = true;
        // Midpoint between hook and belly
        this.ropeMesh.position.copy(botPos).addScaledVector(this._tmpDiff, 0.5);
        this.ropeMesh.scale.set(1, len, 1);
        // Unit vector pointing UP along the rope (always near +Y, zero antiparallel gimbal flip!)
        this._tmpDiff.divideScalar(len);
        this.ropeMesh.quaternion.setFromUnitVectors(this._tmpUp, this._tmpDiff);
        this.floatBall.position.copy(botPos).addScaledVector(this._tmpDiff, len * 0.28);
        this.hookMesh.position.copy(botPos);
        this.hookMesh.quaternion.slerp(this.ropeMesh.quaternion, 1 - Math.exp(-14.0 * dt));
        this.hookMesh.visible = !this.bambiMode;
        if (this.bambiGroup) {
          this.bambiGroup.visible = this.bambiMode;
          this.bambiGroup.position.copy(botPos);
          this.bambiGroup.quaternion.slerp(this.ropeMesh.quaternion, 1 - Math.exp(-14.0 * dt));
        }
        this.slungTreesGroup.position.copy(botPos);
        this.slungTreesGroup.quaternion.slerp(this.ropeMesh.quaternion, 1 - Math.exp(-14.0 * dt));
        this.slungTreesGroup.visible = !this.bambiMode && this.carriedCount > 0;
      } else {
        this.ropeGroup.visible = false;
      }

      // Concept A billowing cel-cloud water drops pouring from remote/AI Bambi Buckets!
      if (!this._remoteWaterPuffs) this._remoteWaterPuffs = [];
      if (this.bambiMode && this.isPouringWater && window.CelCloudFactory && window.CelCloudFactory.createPuff) {
        this._remoteWaterAccum = (this._remoteWaterAccum || 0) + dt;
        if (this._remoteWaterAccum >= 0.065 && this._remoteWaterPuffs.length < 54) {
          this._remoteWaterAccum = 0;
          const bp = this.curHookPos;
          for (let k = 0; k < 2; k++) {
            const m = window.CelCloudFactory.createPuff(k === 0 ? 'water_core' : 'water_foam');
            m.position.set(bp.x + (Math.random() - 0.5) * 1.4, bp.y - 2.4, bp.z + (Math.random() - 0.5) * 1.4);
            m.scale.setScalar(0.75);
            this.scene.add(m);
            const ang = Math.random() * Math.PI * 2;
            const spd = 2.0 + Math.random() * 3.5;
            this._remoteWaterPuffs.push({
              mesh: m,
              vx: this.targetVel.x * 0.55 + Math.cos(ang) * spd,
              vy: -5.5 - Math.random() * 2.5,
              vz: this.targetVel.z * 0.55 + Math.sin(ang) * spd,
              age: 0,
              maxAge: 1.35 + Math.random() * 0.35
            });
          }
        }
      }
      const getGndH = (window.WorldModule && typeof window.WorldModule.getTerrainHeight === 'function')
        ? window.WorldModule.getTerrainHeight
        : () => 0;
      for (let i = this._remoteWaterPuffs.length - 1; i >= 0; i--) {
        const pf = this._remoteWaterPuffs[i];
        pf.age += dt;
        const gY = getGndH(pf.mesh.position.x, pf.mesh.position.z);
        if (pf.age >= pf.maxAge || pf.mesh.position.y <= gY + 1.2) {
          if (pf.mesh.parent) pf.mesh.parent.remove(pf.mesh);
          this._remoteWaterPuffs.splice(i, 1);
          continue;
        }
        const drag = Math.exp(-1.1 * dt);
        pf.vx *= drag;
        pf.vz *= drag;
        pf.vy -= 14.5 * dt;
        pf.mesh.position.x += pf.vx * dt;
        pf.mesh.position.y += pf.vy * dt;
        pf.mesh.position.z += pf.vz * dt;
        const bloom = 0.8 + Math.min(2.2, pf.age * 2.0);
        pf.mesh.scale.set(bloom * 1.15, bloom * 0.9, bloom * 1.15);
      }

      // Concept A billowing cel-cloud spray mist on remote/AI crop-dusting helicopters!
      if (!this._remoteSprayPuffs) this._remoteSprayPuffs = [];
      if (this.cropDustMode && this.isSpraying && window.CelCloudFactory && window.CelCloudFactory.createPuff) {
        this._remoteSprayAccum = (this._remoteSprayAccum || 0) + dt;
        if (this._remoteSprayAccum >= 0.065 && this._remoteSprayPuffs.length < 48) {
          this._remoteSprayAccum = 0;
          this.root.updateMatrixWorld(true);
          for (const nx of [-4.2, -1.8, 1.8, 4.2]) {
            const wp = new THREE.Vector3(nx, -0.94, -0.15).applyMatrix4(this.root.matrixWorld);
            const m = window.CelCloudFactory.createPuff(nx < 0 ? 'crop_white' : 'crop_mint');
            m.position.copy(wp);
            m.scale.setScalar(0.32);
            this.scene.add(m);
            this._remoteSprayPuffs.push({
              mesh: m,
              vx: this.targetVel.x * 0.25 + (Math.random() - 0.5) * 1.4,
              vy: -5.2 - Math.random() * 1.5,
              vz: this.targetVel.z * 0.25 + (Math.random() - 0.5) * 1.4,
              age: 0,
              maxAge: 1.05 + Math.random() * 0.3,
              peak: 1.35 + Math.random() * 0.4
            });
          }
        }
      }
      for (let i = this._remoteSprayPuffs.length - 1; i >= 0; i--) {
        const pf = this._remoteSprayPuffs[i];
        pf.age += dt;
        if (pf.age >= pf.maxAge) {
          if (pf.mesh.parent) pf.mesh.parent.remove(pf.mesh);
          this._remoteSprayPuffs.splice(i, 1);
          continue;
        }
        const t = pf.age / pf.maxAge;
        pf.mesh.position.x += pf.vx * dt;
        pf.mesh.position.y += pf.vy * dt;
        pf.mesh.position.z += pf.vz * dt;
        pf.vx *= Math.exp(-1.9 * dt);
        pf.vz *= Math.exp(-1.9 * dt);
        const sc = t < 0.70
          ? 0.32 + (pf.peak - 0.32) * (1 - Math.pow(1 - Math.min(1, t / 0.45), 2))
          : Math.max(0.01, pf.peak * (1 - Math.pow((t - 0.70) / 0.30, 2)));
        pf.mesh.scale.setScalar(sc);
      }
    }

    dispose() {
      if (this._remoteWaterPuffs && this._remoteWaterPuffs.length > 0) {
        for (const pf of this._remoteWaterPuffs) {
          if (pf.mesh && pf.mesh.parent) pf.mesh.parent.remove(pf.mesh);
        }
        this._remoteWaterPuffs = [];
      }
      if (this._remoteSprayPuffs && this._remoteSprayPuffs.length > 0) {
        for (const pf of this._remoteSprayPuffs) {
          if (pf.mesh && pf.mesh.parent) pf.mesh.parent.remove(pf.mesh);
        }
        this._remoteSprayPuffs = [];
      }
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
      this.extraLives = 0;

      this.peer = null;
      this.hostConn = null;
      this.clientConns = new Map(); // peerId -> DataConnection
      this.bc = null; // BroadcastChannel fallback/local bridge
      this.transportMode = 'none'; // 'peerjs' | 'local'

      this.players = new Map(); // id -> { id, name, heliId, heliName, liveryId, liveryUrl, ready, isHost, slotIdx, score, trees }
      this.kickedPlayers = new Map(); // id / clientToken / name -> expireTimestampMs (3-min cooldown)
      this.clientToken = (() => {
        try {
          let tok = localStorage.getItem('hh_mp_client_token');
          if (!tok) {
            tok = 'ct_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
            localStorage.setItem('hh_mp_client_token', tok);
          }
          return tok;
        } catch (_) {
          return 'ct_' + Math.random().toString(36).slice(2, 10);
        }
      })();
      this.remoteVisuals = new Map(); // id -> RemoteHeliVisual
      this.claimedTargets = new Map(); // playerId -> treeId (ensures every pilot gets a distinct target tree!)
      this.coopPads = []; // Dedicated ground helipads for ALL multiplayer players (Slots 0..3), keeping the Fuel Truck clear for refueling!
      this._coopPadsGroup = null;
      this._showroomActive = false;
      this._hangarGroup = null;
      this._hangarEnv = null;
      this.HANGAR_ORIGIN = new THREE.Vector3(0, 0, 0);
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
      this.onRemoteVfx = null;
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
        this._moveLocalHeliToShowroom(true);
        this.syncShowroomVisuals();
      } else {
        this._moveLocalHeliToShowroom(false);
        if (!this.inShift) this._clearRemoteVisuals();
        else this._returnVisualsToWorld();
      }
    }

    _ensureHangarShowroom() {
      if (this._hangarEnv || this._hangarEnvFailed || !this.game) return;
      if (typeof window.HangarEnvironment !== 'function') return;
      try {
        // Same detailed indoor hangar as single player, built wider/deeper with 4 numbered bays
        this._hangarEnv = new window.HangarEnvironment(this.game.renderer, { wide: true });
      } catch (err) {
        console.warn('[MP] Wide hangar failed to build:', err);
        this._hangarEnv = null;
        this._hangarEnvFailed = true;
      }
    }

    _getShowroomScene() {
      return this._hangarEnv ? this._hangarEnv.scene : (this.game ? this.game.scene : null);
    }

    _reparentVisual(vis, scene) {
      if (!vis || !scene) return;
      if (vis.root && vis.root.parent !== scene) scene.add(vis.root);
      if (vis.ropeGroup && vis.ropeGroup.parent !== scene) scene.add(vis.ropeGroup);
      vis.scene = scene;
    }

    _moveLocalHeliToShowroom(on) {
      const heli = this.game && this.game.heli;
      if (!heli || !heli.root) return;
      if (on && this._hangarEnv) {
        if (heli.root.parent !== this._hangarEnv.scene) this._hangarEnv.scene.add(heli.root);
      } else if (this.game.scene && heli.root.parent !== this.game.scene) {
        this.game.scene.add(heli.root);
      }
    }

    _returnVisualsToWorld() {
      if (!this.game || !this.game.scene) return;
      for (const vis of this.remoteVisuals.values()) this._reparentVisual(vis, this.game.scene);
    }

    getShowroomBayTransform(slotIdx) {
      // 4 numbered bays inside the wide indoor hangar (front-3/4 yaw so every livery is on show)
      const bays = (this._hangarEnv && this._hangarEnv.bays) || [
        { x: -20.25, z: -6.0, yaw: 0.88 },
        { x: -6.75, z: -10.0, yaw: 0.88 },
        { x: 6.75, z: -6.0, yaw: 0.88 },
        { x: 20.25, z: -10.0, yaw: 0.88 }
      ];
      const b = bays[slotIdx % bays.length];
      return {
        x: this.HANGAR_ORIGIN.x + b.x,
        y: this.HANGAR_ORIGIN.y + 1.22,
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
      const showScene = this._getShowroomScene();
      this._moveLocalHeliToShowroom(true);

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
          vis = new RemoteHeliVisual(showScene, p.id, p, p.liveryUrl);
          this.remoteVisuals.set(p.id, vis);
        }
        this._reparentVisual(vis, showScene);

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
        inShift: Boolean(this.inShift || this.hostInShift),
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

    hostRoom(localPlayer, customRoomName = '', isPublic = true) {
      this.leaveRoom();
      const customCode = this.sanitizeRoomCode(customRoomName);
      const isCustom = Boolean(customCode);
      const code = customCode || String(Math.floor(1000 + Math.random() * 9000));
      this.roomCode = code;
      this.role = 'host';
      this.active = true;
      this.inShift = false;
      this.gameMode = 'normal';
      if (this.kickedPlayers) this.kickedPlayers.clear();
      this.isPublicRoom = Boolean(isPublic);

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
            this._emitStatus(`Room ${code} ready! ${this.isPublicRoom ? 'Listed in Open Rooms.' : 'Private — share code with your crew.'}`);
            this._emitLobby();
            if (this.isPublicRoom) {
              this._startPublicListing();
            }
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

    _formatKickCountdown(ms) {
      const totalSec = Math.max(1, Math.ceil(ms / 1000));
      const m = Math.floor(totalSec / 60);
      const s = totalSec % 60;
      return `${m}:${String(s).padStart(2, '0')}`;
    }

    _getLocalKickUntil(code) {
      if (!code) return 0;
      try {
        const raw = localStorage.getItem('hh_mp_kick_timers');
        if (!raw) return 0;
        const map = JSON.parse(raw);
        const until = Number(map && map[code]) || 0;
        if (until > Date.now()) return until;
        if (map && map[code]) {
          delete map[code];
          localStorage.setItem('hh_mp_kick_timers', JSON.stringify(map));
        }
      } catch (_) {}
      return 0;
    }

    _setLocalKickUntil(code, until) {
      if (!code || !until) return;
      try {
        const raw = localStorage.getItem('hh_mp_kick_timers');
        const map = raw ? JSON.parse(raw) : {};
        map[code] = until;
        localStorage.setItem('hh_mp_kick_timers', JSON.stringify(map));
      } catch (_) {}
    }

    kickPlayer(pid) {
      if (this.role !== 'host' || !pid || pid === this.localId) return false;
      const p = this.players.get(pid);
      if (!p || p.isHost) return false;
      if (p.isAi) {
        this.removeAiPilot(pid);
        return true;
      }
      const KICK_MS = 3 * 60 * 1000; // 3-minute rejoin cooldown
      const until = Date.now() + KICK_MS;
      if (!this.kickedPlayers) this.kickedPlayers = new Map();
      this.kickedPlayers.set(pid, until);
      if (p.clientToken) this.kickedPlayers.set(p.clientToken, until);
      if (p.name) this.kickedPlayers.set('name:' + String(p.name).trim().toLowerCase(), until);

      const kickMsg = {
        type: 'kicked',
        from: this.localId,
        targetId: pid,
        roomCode: this.roomCode,
        until,
        durationSec: 180
      };
      const conn = this.clientConns.get(pid);
      if (conn && conn.open) {
        try { conn.send(kickMsg); } catch (_) {}
        setTimeout(() => { try { conn.close(); } catch (_) {} }, 120);
      }
      if (this.bc) {
        try { this.bc.postMessage(kickMsg); } catch (_) {}
      }
      this.clientConns.delete(pid);
      this._removePlayer(pid);
      this._emitStatus(`Kicked ${p.name} (3:00 rejoin timer started).`);
      return true;
    }

    joinRoom(rawCode, localPlayer) {
      const code = this.sanitizeRoomCode(rawCode);
      if (!code) {
        this._emitStatus('Please enter a room name or code.', true);
        return false;
      }
      const kickedUntil = this._getLocalKickUntil(code);
      if (kickedUntil > Date.now()) {
        const mmss = this._formatKickCountdown(kickedUntil - Date.now());
        const msg = `Kicked from WO #${code} — rejoin available in ${mmss}.`;
        this._emitStatus(msg, true);
        if (this.onKicked) this.onKicked(code, kickedUntil);
        return false;
      }
      this.leaveRoom();
      this.roomCode = code;
      this.role = 'client';
      this.active = true;
      this.inShift = false;

      const me = Object.assign({
        id: this.localId,
        clientToken: this.clientToken,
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
                if (this.onHostDisconnected) this.onHostDisconnected();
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
      if (!msg.from) msg.from = this.localId;
      if (msg.type && msg.type !== 'heli_state' && !msg._pktId) {
        this._pktSeq = (this._pktSeq || 0) + 1;
        msg._pktId = `${msg.from}_${this._pktSeq}`;
      }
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
        extraLives: this.extraLives || 0,
        inShift: Boolean(this.inShift),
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
      if (this.game && this.game.vfx && typeof this.game.vfx.removeAircraftExhaust === 'function') {
        this.game.vfx.removeAircraftExhaust(pid);
      }
      if (this.onPlayerRemoved) this.onPlayerRemoved(pid);
      if (this.role === 'host') this._broadcastLobbyFromHost();
      else this._emitLobby();
    }

    _handleMessage(msg, fromBC) {
      if (!msg || !msg.type) return;

      // Deduplicate stateful packets delivered across both PeerJS and BroadcastChannel
      if (msg._pktId && msg.type !== 'heli_state') {
        if (!this._seenPktIds) this._seenPktIds = new Set();
        if (this._seenPktIds.has(msg._pktId)) return;
        this._seenPktIds.add(msg._pktId);
        if (this._seenPktIds.size > 400) {
          const oldest = this._seenPktIds.values().next().value;
          this._seenPktIds.delete(oldest);
        }
      }

      if (msg.type === 'kicked' && this.role === 'client') {
        if (msg.targetId && msg.targetId !== this.localId) return;
        const code = msg.roomCode || this.roomCode || '';
        const until = Number(msg.until) || (Date.now() + 180000);
        this._setLocalKickUntil(code, until);
        this.leaveRoom();
        const mmss = this._formatKickCountdown(until - Date.now());
        this._emitStatus(`You were kicked from WO #${code}. Rejoin available in ${mmss}.`, true);
        if (this.onKicked) this.onKicked(code, until);
        return;
      }

      if (msg.type === 'join_rejected' && this.role === 'client') {
        const reason = msg.reason || 'Unable to join room.';
        const kickedUntil = Number(msg.kickedUntil) || 0;
        const code = msg.roomCode || this.roomCode || '';
        if (kickedUntil > Date.now() && code) {
          this._setLocalKickUntil(code, kickedUntil);
        }
        this.leaveRoom();
        this._emitStatus(reason, true);
        if (kickedUntil > Date.now() && this.onKicked) {
          this.onKicked(code, kickedUntil);
        }
        return;
      }

      if (msg.type === 'join_req' && this.role === 'host') {
        // Enforce 3-minute rejoin cooldown for kicked players (checked by peer id, persistent clientToken, or callsign)
        const now = Date.now();
        let banUntil = 0;
        if (this.kickedPlayers && this.kickedPlayers.size > 0) {
          const keys = [msg.from];
          if (msg.player && msg.player.clientToken) keys.push(msg.player.clientToken);
          if (msg.player && msg.player.name) keys.push('name:' + String(msg.player.name).trim().toLowerCase());
          for (const k of keys) {
            const u = this.kickedPlayers.get(k) || 0;
            if (u > now) { banUntil = Math.max(banUntil, u); }
            else if (u > 0) { this.kickedPlayers.delete(k); }
          }
        }
        if (banUntil > now) {
          const mmss = this._formatKickCountdown(banUntil - now);
          const conn = this.clientConns.get(msg.from);
          const rej = {
            type: 'join_rejected',
            from: this.localId,
            roomCode: this.roomCode,
            kickedUntil: banUntil,
            reason: `Kicked from WO #${this.roomCode} — rejoin available in ${mmss}.`
          };
          if (conn && conn.open) {
            try { conn.send(rej); } catch (_) {}
            setTimeout(() => { try { conn.close(); } catch (_) {} }, 120);
          } else if (this.bc) {
            try { this.bc.postMessage(rej); } catch (_) {}
          }
          return;
        }
        if (this.players.size >= 4 && !this.players.has(msg.from)) {
          const conn = this.clientConns.get(msg.from);
          const rej = { type: 'join_rejected', from: this.localId, reason: 'Room is full (4/4 pilots).' };
          if (conn && conn.open) { try { conn.send(rej); } catch (_) {} }
          else if (this.bc) { try { this.bc.postMessage(rej); } catch (_) {} }
          return;
        }
        const usedSlots = new Set(Array.from(this.players.values()).map((p) => p.slotIdx));
        let slot = 1;
        while (usedSlots.has(slot)) slot++;
        const existing = this.players.get(msg.from);
        const joiningMidMatch = Boolean(this.inShift);
        const p = Object.assign({}, msg.player, {
          id: msg.from,
          isHost: false,
          slotIdx: existing ? existing.slotIdx : slot,
          ready: false,
          waitingForNextMatch: joiningMidMatch,
          score: 0,
          trees: 0
        });
        this.players.set(msg.from, p);
        if (joiningMidMatch) {
          this._emitStatus(`${p.name} joined (waiting in hangar for next match)`);
        } else {
          this._emitStatus(`${p.name} joined room ${this.roomCode}!`);
        }
        this._broadcastLobbyFromHost();
        return;
      }

      if (msg.type === 'lobby_state' && this.role === 'client') {
        this.gameMode = msg.gameMode || 'normal';
        if (msg.raceLaps) this.raceLaps = Number(msg.raceLaps) || 3;
        if (typeof msg.extraLives === 'number') this.extraLives = Math.max(0, Math.min(3, msg.extraLives));
        this.hostInShift = Boolean(msg.inShift);
        this.players.clear();
        for (const p of (msg.players || [])) {
          this.players.set(p.id, p);
        }
        if (this.hostInShift && !this.inShift) {
          this._emitStatus('Match in progress — waiting in hangar for next round...');
        } else {
          this._emitStatus(`Connected to room ${this.roomCode}!`);
        }
        this._emitLobby();
        return;
      }

      if (msg.type === 'player_update') {
        const p = this.players.get(msg.from);
        if (p) {
          const patch = msg.patch || {};
          for (const k of ['name', 'heliId', 'heliName', 'liveryId', 'liveryUrl', 'ready']) if (k in patch) p[k] = patch[k];
          if (this.role === 'host') {
            this._broadcastLobbyFromHost();
            if (!this.inShift) {
              this._checkAllReadyAutoStart();
            }
          } else {
            this._emitLobby();
          }
        }
        return;
      }

      if (msg.type === 'start_shift') {
        this.gameMode = msg.mode || 'normal';
        if (msg.raceLaps) this.raceLaps = Number(msg.raceLaps) || 3;
        if (typeof msg.extraLives === 'number') this.extraLives = Math.max(0, Math.min(3, msg.extraLives));
        this.inShift = true;
        this.hostInShift = true;
        this.claimedTargets.clear();
        for (const p of this.players.values()) {
          p.score = 0;
          p.trees = 0;
          p.landedForEnd = false;
          p.waitingForNextMatch = false;
          p.bestLapMs = 0;
          p.totalTimeMs = 0;
          p.finishedRace = false;
          p.raceProgress = 0;
          p.runs = 0;
        }
        this.shiftSlots = Array.isArray(msg.slots) ? msg.slots : this._slotsInUse();
        this._spawnRemoteVisuals();
        if (this.onStartShift) {
          this.onStartShift({
            mapSeed: msg.mapSeed,
            mode: this.gameMode,
            season: msg.season,
            slotIdx: this.getLocalSlotIndex(),
            initialTurn: msg.initialTurn || null,
            raceLaps: this.raceLaps,
            extraLives: this.extraLives || 0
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
        // Host-only: ignore client restart requests
        return;
      }

      if (msg.type === 'skip_intro') {
        if (this.role !== 'host' && this.onSkipIntroCutscene) {
          this.onSkipIntroCutscene();
        }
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
        if (msg.msgId) {
          if (!this._seenChatIds) this._seenChatIds = new Set();
          if (this._seenChatIds.has(msg.msgId)) return;
          this._seenChatIds.add(msg.msgId);
          if (this._seenChatIds.size > 200) {
            const first = this._seenChatIds.values().next().value;
            this._seenChatIds.delete(first);
          }
        }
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
        // Host-only: ignore client return_lobby requests
        if (this.role === 'host') {
          return;
        }
        this.hostInShift = false;
        this._resetToWaitingRoom();
        return;
      }

      if (msg.type === 'leave_room') {
        if (msg.from && this.players.has(msg.from)) {
          this._removePlayer(msg.from);
        }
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

      if (msg.type === 'vfx_event') {
        if (this.role === 'host' && !fromBC) {
          for (const [pid, conn] of this.clientConns.entries()) {
            if (pid !== msg.from && conn && conn.open) {
              try { conn.send(msg); } catch (_) {}
            }
          }
        }
        if (this.onRemoteVfx) this.onRemoteVfx(msg);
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
          p.score = (p.score || 0) + Math.max(0, Math.min(5000, Number(msg.points) || 0));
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
        this._mergeScores(msg);
        if (this.onTreeThiefEvent) this.onTreeThiefEvent(msg);
        return;
      }

      if (msg.type === 'cropdust_ev') {
        if (this.role === 'host' && !fromBC) {
          for (const [pid, conn] of this.clientConns.entries()) {
            if (pid !== msg.from && conn && conn.open) {
              try { conn.send(msg); } catch (_) {}
            }
          }
        }
        this._mergeScores(msg);
        if (this.onCropDustEvent) this.onCropDustEvent(msg);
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
        this._mergeScores(msg);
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

      if (msg.type === 'mpads_ev') {
        if (this.role === 'host' && !fromBC) {
          for (const [pid, conn] of this.clientConns.entries()) {
            if (pid !== msg.from && conn && conn.open) {
              try { conn.send(msg); } catch (_) {}
            }
          }
        }
        if (this.onMusicalPadsEvent) this.onMusicalPadsEvent(msg);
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

    setExtraLives(lives) {
      if (this.role !== 'host' || this.inShift) return;
      this.extraLives = Math.max(0, Math.min(3, Number(lives) || 0));
      this._broadcastLobbyFromHost();
    }

    toggleReady() {
      if (!this.active || this.inShift) return;
      if (this.hostInShift) {
        this._emitStatus('Match in progress — waiting in hangar for next round...', true);
        return;
      }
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

    _slotsInUse() {
      return Array.from(this.players.values()).map((p) => p.slotIdx || 0).sort((a, b) => a - b);
    }

    _launchNewShiftFromHost() {
      if (this.role !== 'host') return;
      const modeEl = document.getElementById('mp-mode-select');
      if (modeEl && modeEl.value) this.gameMode = modeEl.value;
      const lapsEl = document.getElementById('mp-laps-select');
      if (lapsEl && lapsEl.value) this.raceLaps = Math.max(1, Math.min(10, Number(lapsEl.value) || 3));
      const livesEl = document.getElementById('mp-lives-select');
      if (livesEl && livesEl.value !== undefined) this.extraLives = Math.max(0, Math.min(3, Number(livesEl.value) || 0));
      const mapSeed = Math.floor(100000 + Math.random() * 899999);
      const season = 'autumn';
      this.inShift = true;
      this.claimedTargets.clear();
      for (const p of this.players.values()) {
        p.score = 0;
        p.trees = 0;
        p.landedForEnd = false;
        p.waitingForNextMatch = false;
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
      this.shiftSlots = this._slotsInUse();
      this._sendToAll({
        type: 'start_shift',
        slots: this.shiftSlots, // who is flying this shift, so every game deals out the same fields
        mapSeed,
        mode: this.gameMode,
        season,
        initialTurn,
        raceLaps: this.raceLaps,
        extraLives: this.extraLives || 0
      });
      this._spawnRemoteVisuals();
      if (this.onStartShift) {
        this.onStartShift({
          mapSeed,
          mode: this.gameMode,
          season,
          slotIdx: this.getLocalSlotIndex(),
          initialTurn,
          raceLaps: this.raceLaps,
          extraLives: this.extraLives || 0
        });
      }
      this._spawnAiControllers();
    }

    addAiPilot() {
      if (this.role !== 'host' || this.inShift) return false;
      if (this.players.size >= 4) {
        this._emitStatus('Hangar is full (4/4 pilots).', true);
        return false;
      }
      const usedSlots = new Set(Array.from(this.players.values()).map((p) => p.slotIdx));
      let slot = 1;
      while (usedSlots.has(slot)) slot++;
      const usedNames = new Set(Array.from(this.players.values()).map((p) => p.name));
      const callsigns = window.AI_PILOT_CALLSIGNS || ['AI · Maverick', 'AI · Pinehawk', 'AI · Timberwolf', 'AI · Cascade'];
      let name = callsigns.find((n) => !usedNames.has(n)) || `AI · Pilot ${slot + 1}`;
      const pool = window.AI_PILOT_FLEET || [
        { heliId: 'r22', heliName: 'Robin', liveryId: 'alpine_tour', liveryUrl: 'assets/liveries/r22_alpine_tour.glb' }
      ];
      const pick = pool[(slot + Math.floor(Math.random() * pool.length)) % pool.length];
      const aiId = `ai_${slot}_${Math.random().toString(36).slice(2, 6)}`;
      this.players.set(aiId, {
        id: aiId,
        name,
        isHost: false,
        isAi: true,
        slotIdx: slot,
        heliId: pick.heliId,
        heliName: pick.heliName,
        liveryId: pick.liveryId,
        liveryUrl: pick.liveryUrl,
        ready: true,
        score: 0,
        trees: 0
      });
      this._emitStatus(`${name} checked into Bay ${slot + 1}!`);
      this._broadcastLobbyFromHost();
      this._checkAllReadyAutoStart();
      return true;
    }

    removeAiPilot(pid) {
      if (this.role !== 'host' || this.inShift) return;
      const p = this.players.get(pid);
      if (!p || !p.isAi) return;
      this._removePlayer(pid);
      this._emitStatus(`Removed ${p.name} from crew.`);
    }

    _spawnAiControllers() {
      if (!this.aiControllers) this.aiControllers = new Map();
      this.aiControllers.clear();
      if (this.role !== 'host' || typeof window.AiHeliPilot !== 'function') return;
      for (const p of this.players.values()) {
        if (!p.isAi) continue;
        let startPos;
        let startYaw = Math.PI / 2;
        if (this.gameMode === 'musical_pads') {
          if (this.game && this.game.musicalPads && Array.isArray(this.game.musicalPads.startPads) && this.game.musicalPads.startPads.length > 0) {
            const tr = this.game.musicalPads.getStartTransform(p.slotIdx);
            startPos = tr.pos.clone();
            startYaw = tr.yaw;
          } else {
            const cfg = (window.MusicalPadsArena && window.MusicalPadsArena.CONFIG) || { x: 260, z: 0, y: 3.5, startRingRadius: 184 };
            const s = ((p.slotIdx % 4) + 4) % 4;
            const ang = (s / 4) * Math.PI * 2 + Math.PI * 0.25;
            const sx = cfg.x + Math.cos(ang) * cfg.startRingRadius;
            const sz = cfg.z + Math.sin(ang) * cfg.startRingRadius;
            const gY = (window.WorldModule && typeof window.WorldModule.getTerrainHeight === 'function')
              ? window.WorldModule.getTerrainHeight(sx, sz)
              : cfg.y;
            startPos = new THREE.Vector3(sx, gY + 0.36 + 1.24, sz);
            startYaw = Math.atan2(cfg.x - sx, cfg.z - sz);
          }
          const vis = this.remoteVisuals.get(p.id);
          if (vis) {
            vis.root.position.copy(startPos);
            vis.targetPos.copy(startPos);
          }
        } else if (this.gameMode === 'cow_darts') {
          const CD = window.CowDartsArena || {};
          const padPos = CD.PAD_POS || new THREE.Vector3(6000, 0.34, 220);
          startPos = new THREE.Vector3(padPos.x - 14 - p.slotIdx * 7, padPos.y + 1.4, padPos.z + 8);
          startYaw = Math.PI;
          const vis = this.remoteVisuals.get(p.id);
          if (vis) {
            vis.root.position.copy(startPos);
            vis.targetPos.copy(startPos);
          }
        } else if (this.gameMode === 'tower_stack' && this.game && this.game.towerStack) {
          const tsPad = this.game.towerStack.getPad(p.slotIdx);
          const sx = 48;
          const sz = tsPad ? tsPad.z : (-54 + (p.slotIdx % 4) * 36);
          const gY = (window.WorldModule && typeof window.WorldModule.getTerrainHeight === 'function')
            ? window.WorldModule.getTerrainHeight(sx, sz)
            : 0;
          startPos = new THREE.Vector3(sx, gY + 1.4, sz);
          startYaw = Math.PI / 2;
        } else {
          const pad = this.getCoopPadForSlot(p.slotIdx);
          startPos = pad
            ? new THREE.Vector3(pad.x, pad.y + 1.4, pad.z)
            : new THREE.Vector3(-24 + p.slotIdx * 10, 4.0, 14);
        }
        const ai = new window.AiHeliPilot({
          id: p.id,
          name: p.name,
          slotIdx: p.slotIdx,
          mode: this.gameMode || 'normal',
          startPos,
          startYaw,
          startAirborne: false,
          onClaimTarget: (aiId, treeId) => {
            this.claimedTargets.set(aiId, treeId);
            this._sendToAll({ type: 'target_claim', from: aiId, treeId });
          },
          onPickupTree: (aiId, tree) => {
            if (tree && !tree.harvested && this.game && this.game.world && typeof this.game.world.harvestTree === 'function') {
              this.game.world.harvestTree(tree);
              this._sendToAll({ type: 'tree_hooked', from: aiId, treeId: tree.id });
              if (this.game.world.spawnBurst && tree.position) {
                this.game.world.spawnBurst(tree.position.clone().add(new THREE.Vector3(0, 2, 0)), 0x4ade80, 12);
              }
            }
          },
          onDropTree: (aiId, dropPos, dropVel, isBullseye) => {
            const dropPkt = {
              type: 'tree_dropped',
              from: aiId,
              px: +dropPos.x.toFixed(2),
              py: +dropPos.y.toFixed(2),
              pz: +dropPos.z.toFixed(2),
              vx: +dropVel.x.toFixed(2),
              vy: +dropVel.y.toFixed(2),
              vz: +dropVel.z.toFixed(2),
              count: 1
            };
            this._sendToAll(dropPkt);
            if (this.onRemoteTreeDropped) this.onRemoteTreeDropped(dropPkt);
            const pts = isBullseye ? 1500 : 250;
            const ap = this.players.get(aiId);
            if (ap) {
              ap.score = (ap.score || 0) + pts;
              ap.trees = (ap.trees || 0) + 1;
            }
            this._sendToAll({
              type: 'tree_scored',
              from: aiId,
              pilotName: (ap && ap.name) || p.name || 'AI Pilot',
              points: pts,
              isBullseye: Boolean(isBullseye),
              bullseye: Boolean(isBullseye)
            });
            if (this.game && this.game._renderMpScoreboardHud) this.game._renderMpScoreboardHud();
          },
          onDouseFire: (aiId, fx, fz) => {
            const pkt = { type: 'wf_douse', from: aiId, x: +fx.toFixed(2), z: +fz.toFixed(2), radius: 14, power: 1.0 };
            this._sendToAll(pkt);
            // Let onWildfireDouse award genuine points based on actual burning trees extinguished (no flat +600 exploit!)
            if (this.onWildfireDouse) this.onWildfireDouse(pkt);
            if (this.game && this.game._renderMpScoreboardHud) this.game._renderMpScoreboardHud();
          },
          onClaimPad: (aiId, padIdx) => {
            if (this.game && this.game.mpadsPadOwners && this.game.mpadsPadOwners[padIdx]) return;
            const ap = this.players.get(aiId);
            this.sendMusicalPadsEvent({
              kind: 'pad_claimed',
              pilotId: aiId,
              pilotName: (ap && ap.name) || p.name || 'AI Pilot',
              padIdx,
              round: this.game ? this.game.mpadsRound : 1
            });
          },
          onLandedRtb: (aiId, landed) => {
            const ap = this.players.get(aiId);
            if (ap) ap.landedForEnd = Boolean(landed);
            this._sendToAll({ type: 'landed_rtb', from: aiId, landed: Boolean(landed) });
          },
          onRaceProgress: (aiId, progress, lap, gateInLap, finished) => {
            const ap = this.players.get(aiId);
            if (ap) {
              ap.raceProgress = progress;
              ap.finishedRace = Boolean(finished);
            }
            const pkt = { type: 'race_prog', from: aiId, progress, lap, gateInLap, finished: Boolean(finished) };
            this._sendToAll(pkt);
            if (this.onRaceProgress) this.onRaceProgress(pkt);
          },
          onTimeTrialFinish: (aiId, lapMs) => {
            const ap = this.players.get(aiId);
            const runTimeMs = Math.round(lapMs);
            if (ap) {
              ap.runs = (ap.runs || 0) + 1;
              if (runTimeMs > 0 && (!ap.bestLapMs || runTimeMs < ap.bestLapMs)) {
                ap.bestLapMs = runTimeMs;
              }
              ap.totalTimeMs = (ap.totalTimeMs || 0) + runTimeMs;
              ap.score = ap.bestLapMs || 0;
            }
            const pkt = {
              type: 'tt_finish',
              from: aiId,
              pilotId: aiId,
              pilotName: (ap && ap.name) || p.name || 'AI Pilot',
              runTimeMs,
              bestLapMs: ap ? ap.bestLapMs : runTimeMs,
              runs: ap ? ap.runs : 1
            };
            this._sendToAll(pkt);
            if (this.onTimeTrialFinish) this.onTimeTrialFinish(pkt);
          },
          onCowDartsPickup: (aiId) => {
            const pkt = { type: 'cd_pickup', from: aiId, pickedUp: true };
            this._sendToAll(pkt);
            if (this.onCowDartsPickup) this.onCowDartsPickup(pkt);
          },
          onCowDartsLaunch: (aiId, lPos, lVel, nfzFoul) => {
            const pkt = {
              type: 'cd_launch',
              from: aiId,
              px: +lPos.x.toFixed(2),
              py: +lPos.y.toFixed(2),
              pz: +lPos.z.toFixed(2),
              vx: +lVel.x.toFixed(2),
              vy: +lVel.y.toFixed(2),
              vz: +lVel.z.toFixed(2),
              nfzFoul: Boolean(nfzFoul)
            };
            this._sendToAll(pkt);
            if (this.onCowDartsLaunch) this.onCowDartsLaunch(pkt);
          },
          onTreeThiefGrab: (aiId, isSteal) => {
            const prevHolderId = this.game ? this.game.thiefHolderId : null;
            const prevPlayer = prevHolderId ? this.players.get(prevHolderId) : null;
            if (this.game && this.game.thiefHolderId === aiId) return;
            if (isSteal && prevHolderId && prevHolderId !== aiId) {
              this.sendTreeThiefEvent({
                kind: 'steal',
                holderId: aiId,
                victimId: prevHolderId,
                thiefName: p.name || 'AI Pilot',
                victimName: prevPlayer ? (prevPlayer.name || 'Pilot') : 'Pilot'
              });
            } else {
              this.sendTreeThiefEvent({
                kind: 'grab',
                holderId: aiId,
                holderName: p.name || 'AI Pilot'
              });
            }
          },
          onTreeThiefScore: (aiId, dropPos, dropVel) => {
            const ap = this.players.get(aiId);
            if (dropPos && dropVel) {
              const dropPkt = {
                type: 'tree_dropped',
                from: aiId,
                px: +dropPos.x.toFixed(2),
                py: +dropPos.y.toFixed(2),
                pz: +dropPos.z.toFixed(2),
                vx: +dropVel.x.toFixed(2),
                vy: +dropVel.y.toFixed(2),
                vz: +dropVel.z.toFixed(2),
                count: 1
              };
              this._sendToAll(dropPkt);
              if (this.onRemoteTreeDropped) this.onRemoteTreeDropped(dropPkt);
            }
            if (ap) {
              ap.score = (ap.score || 0) + 1;
              ap.trees = (ap.trees || 0) + 1;
            }
            if (this.game) this.game.thiefHolderId = null;
            if (ap && ap.score >= 5) {
              this.sendTreeThiefEvent({
                kind: 'win',
                winnerId: aiId,
                winnerName: ap.name || 'AI Pilot'
              });
            } else {
              const nextTree = this.game && this.game._pickFarthestThiefTree
                ? this.game._pickFarthestThiefTree()
                : null;
              if (nextTree) {
                this.sendTreeThiefEvent({
                  kind: 'spawn',
                  treeId: nextTree.id,
                  scorerId: aiId,
                  scorerName: ap ? (ap.name || 'AI Pilot') : 'AI Pilot'
                });
              }
            }
            if (this.game && this.game._renderMpScoreboardHud) this.game._renderMpScoreboardHud();
          },
          onSupplyDeliver: (aiId, cab, crateRef) => {
            if (crateRef) {
              crateRef.pickedUp = true;
              if (crateRef.mesh && crateRef.mesh.parent) crateRef.mesh.parent.remove(crateRef.mesh);
              if (crateRef.ring && crateRef.ring.parent) crateRef.ring.parent.remove(crateRef.ring);
            }
            const ap = this.players.get(aiId);
            if (ap) {
              ap.score = (ap.score || 0) + 3000;
              ap.trees = (ap.trees || 0) + 1;
            }
            this.sendSupplyEvent({
              kind: 'deliver',
              from: aiId,
              pilotId: aiId,
              pilotName: (ap && ap.name) || p.name || 'AI Pilot',
              cabinIdx: cab ? cab.idx : -1,
              wx: cab ? cab.x : 0,
              wz: cab ? cab.z : 0
            });
            if (this.game && this.game._renderMpScoreboardHud) this.game._renderMpScoreboardHud();
          },
          onCropDustFieldDone: (aiId, fieldIdx) => {
            const ap = this.players.get(aiId);
            if (ap) {
              ap.trees = (ap.trees || 0) + 1;
              ap.score = (ap.score || 0) + 3000;
            }
            this.sendCropDustEvent({ kind: 'field_done', pilotId: aiId, pilotName: (ap && ap.name) || p.name || 'AI Pilot', fieldIdx });
            if (this.game && this.game._renderMpScoreboardHud) this.game._renderMpScoreboardHud();
          },
          onDustDevilDone: (aiId) => {
            const ap = this.players.get(aiId);
            this.sendCropDustEvent({ kind: 'dust_devil_done', winnerId: aiId, winnerName: (ap && ap.name) || p.name || 'AI Pilot' });
          },
          onTowerDrop: (aiId, slotIdx, dropX, dropY, dropZ, impactSpd) => {
            const ts = this.game && this.game.towerStack;
            const ap = this.players.get(aiId);
            let res = { stacked: false, toppledCount: 0, height: 0, peak: 0, stackData: [] };
            if (ts && typeof ts.tryLandCrate === 'function') {
              res = ts.tryLandCrate(slotIdx, dropX, dropY, dropZ, impactSpd || 8.0);
              const aiCtrl = this.aiControllers && this.aiControllers.get(aiId);
              if (aiCtrl) aiCtrl.towerHeight = res.height;
              if (res.toppledCount > 0 && this.game && this.game._showDropToast) {
                this.game._showDropToast(`${(ap && ap.name) || p.name || 'AI Pilot'}'S TOWER TOPPLED (-${res.toppledCount})!`, 'warn');
              }
            }
            if (ap) {
              ap.score = res.height;
              ap.trees = Math.max(ap.trees || 0, res.peak || res.height);
            }
            const pkt = {
              type: 'tower_ev',
              from: aiId,
              pilotName: (ap && ap.name) || p.name || 'AI Pilot',
              slotIdx,
              stack: res.stackData || [],
              height: res.height || 0,
              peak: res.peak || res.height || 0,
              toppledCount: res.toppledCount || 0
            };
            this._pktSeq = (this._pktSeq || 0) + 1;
            pkt._pktId = `${aiId}_${this._pktSeq}`;
            for (const conn of this.clientConns.values()) {
              if (conn && conn.open) {
                try { conn.send(pkt); } catch (_) {}
              }
            }
            if (this.bc) {
              try { this.bc.postMessage(pkt); } catch (_) {}
            }
            if (this.game && this.game._renderMpScoreboardHud) this.game._renderMpScoreboardHud();
          }
        });
        this.aiControllers.set(p.id, ai);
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
        const pad = this.getCoopPadForSlot(p.slotIdx);
        if (pad) {
          vis.root.position.set(pad.x, pad.y + 1.24, pad.z);
          vis.targetPos.set(pad.x, pad.y + 1.24, pad.z);
        } else if (p.slotIdx === 0 && window.WorldModule && window.WorldModule.HELI_START_POS) {
          const sp = window.WorldModule.HELI_START_POS;
          vis.root.position.set(sp.x, sp.y, sp.z);
          vis.targetPos.set(sp.x, sp.y, sp.z);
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

      const now = performance.now();
      const sendAiNow = now - (this._lastAiSendMs || 0) >= SEND_INTERVAL_MS;
      if (this.role === 'host' && this.aiControllers && this.aiControllers.size > 0 && !(this.game && this.game.introCutsceneActive)) {
        // Build live separation list of ALL helicopters (human + remote + sibling AIs)
        const otherHelis = [];
        if (heli && heli.position) otherHelis.push({ id: this.localId, pos: heli.position });
        for (const [aid, aCtrl] of this.aiControllers.entries()) {
          otherHelis.push({ id: aid, pos: aCtrl.position });
        }
        for (const [rid, rVis] of this.remoteVisuals.entries()) {
          if (!this.aiControllers.has(rid) && rVis && rVis.root) {
            otherHelis.push({ id: rid, pos: rVis.root.position });
          }
        }
        const aiCtx = {
          world: this.game ? this.game.world : null,
          game: this.game || null,
          otherHelis
        };
        const timeSec = now * 0.001;
        for (const [aiId, ai] of this.aiControllers.entries()) {
          ai.update(dt, timeSec, aiCtx);
          const pkt = ai.toNetworkPacket();
          const vis = this.remoteVisuals.get(aiId);
          if (vis) vis.applyNetworkState(pkt);
          if (sendAiNow) {
            // Send AI state to all connected human clients (without overwriting pkt.from!)
            for (const conn of this.clientConns.values()) {
              if (conn && conn.open) { try { conn.send(pkt); } catch (_) {} }
            }
            if (this.bc) { try { this.bc.postMessage(pkt); } catch (_) {} }
          }
        }
        if (sendAiNow) this._lastAiSendMs = now;
      }

      for (const vis of this.remoteVisuals.values()) {
        vis.update(dt);
      }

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
          cr: (this.gameMode === 'tower_stack' || this.gameMode === 'storm_coop') ? 1 : 0,
          slot: this.getLocalSlotIndex(),
          wf: (this.gameMode === 'team_wildfire' || this.gameMode === 'firestorm') ? 1 : 0,
          bf: +(this.game && this.game.wfBucketFill ? this.game.wfBucketFill : 0).toFixed(2),
          wp: (this.game && this.game._localWfPouring) ? 1 : 0,
          cd: (this.gameMode === 'team_cropdust' || this.gameMode === 'dust_devil') ? 1 : 0,
          sp: (this.game && this.game._localCropSpraying) ? 1 : 0,
          rl: (this.gameMode === 'musical_pads' || this.gameMode === 'race' || this.gameMode === 'time_trial' || this.gameMode === 'team_cropdust' || this.gameMode === 'dust_devil') ? 0 : rl,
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
     * Spawns dedicated cel-shaded ground helipads for ALL multiplayer players (Slots 0..3)
     * so even the Host gets a clean ground pad and the Fuel Truck stays clear for refueling!
     */
    syncCoopHelipads(playerCount, getTerrainHeightFn) {
      this.clearCoopHelipads();
      if (!this.game || !this.game.scene || playerCount < 1) return;

      const padLayouts = [
        { slotIdx: 0, label: 'PAD 1', x: 10.5, z: -2.0 },
        { slotIdx: 1, label: 'PAD 2', x: 10.5, z: 16.0 },
        { slotIdx: 2, label: 'PAD 3', x: 10.5, z: 34.0 },
        { slotIdx: 3, label: 'PAD 4', x: -4.5, z: 34.0 }
      ];
      // One pad per seat in use. Seats can have a gap when someone has left, so go by seat, not by head count.
      const seats = this._slotsInUse();
      const wanted = seats.length > 0
        ? padLayouts.filter((c) => seats.includes(c.slotIdx))
        : padLayouts.slice(0, Math.max(1, playerCount));

      const g = new THREE.Group();
      g.name = 'mp_coop_helipads';

      const mSlab = new THREE.MeshLambertMaterial({ color: 0x475569 });
      const mCurb = new THREE.MeshLambertMaterial({ color: 0x334155 });
      const mYellow = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
      const mBeacon = new THREE.MeshBasicMaterial({ color: 0x4ade80 });

      for (const cfg of wanted) {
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

    notifyVfx(kind, pos, extra = {}) {
      if (!this.active || !this.inShift || !pos) return;
      this._sendToAll(Object.assign({
        type: 'vfx_event',
        kind,
        x: +pos.x.toFixed(2),
        y: +pos.y.toFixed(2),
        z: +pos.z.toFixed(2)
      }, extra));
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
      let total = 0;
      for (const p of this.players.values()) {
        if (p.waitingForNextMatch) continue;
        total++;
        if (p.landedForEnd) landed++;
      }
      return { landed, total, allLanded: total > 0 && landed >= total };
    }

    requestRestartShift() {
      if (!this.active || this.role !== 'host') return;
      this._launchNewShiftFromHost();
    }

    sendSkipIntroCutscene() {
      if (!this.active || this.role !== 'host') return;
      this._sendToAll({ type: 'skip_intro' });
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
        msgId: `${this.localId}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        from: this.localId,
        name: me ? me.name : 'Pilot',
        isHost: Boolean(me && me.isHost),
        text: clean
      };
      if (!this._seenChatIds) this._seenChatIds = new Set();
      this._seenChatIds.add(pkt.msgId);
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

    // Each pilot reports only their own score, and the host reports the AI pilots'. Taking the whole list
    // let two pilots who scored at the same moment wipe out each other's pay.
    _mergeScores(msg) {
      if (!Array.isArray(msg.scores)) return;
      const sender = this.players.get(msg.from);
      for (const s of msg.scores) {
        const p = s && this.players.get(s.id);
        if (!p) continue;
        if (s.id !== msg.from && !(sender && sender.isHost && String(s.id).startsWith('ai_'))) continue;
        p.score = s.score || 0;
        p.trees = s.trees || 0;
      }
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

    sendCropDustEvent(payload) {
      if (!this.active || !this.inShift) return;
      const scores = Array.from(this.players.values()).map((p) => ({
        id: p.id,
        score: p.score || 0,
        trees: p.trees || 0
      }));
      const pkt = Object.assign({ type: 'cropdust_ev', from: this.localId, scores }, payload);
      this._sendToAll(pkt);
      if (this.onCropDustEvent) this.onCropDustEvent(pkt);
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
      if (this.aiControllers) this.aiControllers.clear();
      this.clearCoopHelipads();
      this._clearRemoteVisuals();
      this.claimedTargets.clear();
      for (const p of this.players.values()) {
        p.ready = Boolean(p.isAi);
        p.score = 0;
        p.trees = 0;
      }
      if (this.onReturnToLobby) this.onReturnToLobby();
      this.setShowroomActive(true);
      this._emitLobby();
    }

    sendMusicalPadsEvent(payload) {
      if (!this.active || !this.inShift) return;
      const pkt = Object.assign({ type: 'mpads_ev', from: this.localId }, payload || {});
      this._sendToAll(pkt);
      if (this.onMusicalPadsEvent) this.onMusicalPadsEvent(pkt);
    }

    requestReturnToLobby() {
      if (!this.active || this.role !== 'host') return;
      this._sendToAll({ type: 'return_lobby' });
      this._resetToWaitingRoom();
    }

    // =========================================================================
    // ZERO-SERVER PUBLIC ROOM DIRECTORY (Distributed PeerJS Hub + Auto-Failover)
    // =========================================================================
    _buildPublicRoomMeta() {
      const hostP = this.players.get(this.localId);
      return {
        code: this.roomCode,
        hostName: (hostP && hostP.name) ? hostP.name : 'Pilot 1',
        mode: this.gameMode || 'normal',
        players: Math.max(1, this.players.size),
        maxPlayers: 4,
        inShift: Boolean(this.inShift),
        updatedAt: Date.now()
      };
    }

    _pruneHubRooms() {
      if (!this._hubRooms) return;
      const now = Date.now();
      for (const [code, info] of this._hubRooms.entries()) {
        if (!info || (now - (info.updatedAt || 0)) > 32000) {
          this._hubRooms.delete(code);
        }
      }
    }

    _getHubRoomList() {
      this._pruneHubRooms();
      if (this.active && this.role === 'host' && this.isPublicRoom && this.roomCode && this._hubRooms) {
        this._hubRooms.set(this.roomCode, this._buildPublicRoomMeta());
      }
      const arr = this._hubRooms ? Array.from(this._hubRooms.values()) : [];
      arr.sort((a, b) => {
        if (Boolean(a.inShift) !== Boolean(b.inShift)) return a.inShift ? 1 : -1;
        return (b.players || 1) - (a.players || 1);
      });
      return arr;
    }

    _claimPublicHub() {
      if (this._hubPeer || typeof window.Peer === 'undefined') return;
      if (!this.active || this.role !== 'host' || !this.isPublicRoom) return;
      try {
        this._hubRooms = this._hubRooms || new Map();
        const hp = new window.Peer(PUBLIC_HUB_ID);
        this._hubPeer = hp;
        hp.on('open', () => {
          if (!this.active || !this.isPublicRoom) {
            try { hp.destroy(); } catch (_) {}
            this._hubPeer = null;
            return;
          }
          this._hubRooms.set(this.roomCode, this._buildPublicRoomMeta());
        });
        hp.on('connection', (conn) => {
          conn.on('data', (msg) => {
            if (!msg || typeof msg !== 'object') return;
            if (msg.t === 'reg' && msg.room && msg.room.code) {
              const clean = Object.assign({}, msg.room, { updatedAt: Date.now() });
              this._hubRooms.set(clean.code, clean);
              try { conn.send({ t: 'ack', ok: true }); } catch (_) {}
            } else if (msg.t === 'unreg' && msg.code) {
              this._hubRooms.delete(msg.code);
            } else if (msg.t === 'list') {
              try { conn.send({ t: 'list', rooms: this._getHubRoomList() }); } catch (_) {}
            }
          });
        });
        hp.on('error', () => {
          // Another host already owns the hub ID — clean up and keep reporting to them
          if (this._hubPeer === hp) this._hubPeer = null;
          try { hp.destroy(); } catch (_) {}
        });
      } catch (_) {
        this._hubPeer = null;
      }
    }

    _syncPublicRoomNow() {
      if (!this.active || this.role !== 'host' || !this.isPublicRoom || !this.roomCode) return;
      const meta = this._buildPublicRoomMeta();
      if (this._hubPeer && !this._hubPeer.destroyed && this._hubPeer.open) {
        this._hubRooms = this._hubRooms || new Map();
        this._hubRooms.set(this.roomCode, meta);
        this._pruneHubRooms();
        return;
      }
      if (!this.peer || this.peer.destroyed || !this.peer.open) return;
      try {
        const conn = this.peer.connect(PUBLIC_HUB_ID, { reliable: true });
        let settled = false;
        const timer = setTimeout(() => {
          if (settled) return;
          settled = true;
          try { conn.close(); } catch (_) {}
          // Hub did not respond -> claim hub role automatically!
          this._claimPublicHub();
        }, 2400);
        conn.on('open', () => {
          try { conn.send({ t: 'reg', room: meta }); } catch (_) {}
        });
        conn.on('data', (msg) => {
          if (msg && msg.t === 'ack') {
            settled = true;
            clearTimeout(timer);
            setTimeout(() => { try { conn.close(); } catch (_) {} }, 150);
          }
        });
        conn.on('error', () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          this._claimPublicHub();
        });
      } catch (_) {
        this._claimPublicHub();
      }
    }

    _startPublicListing() {
      this._stopPublicListing();
      if (!this.isPublicRoom || this.role !== 'host') return;
      this._syncPublicRoomNow();
      this._publicHeartbeatTimer = setInterval(() => {
        this._syncPublicRoomNow();
      }, 10000);
    }

    _stopPublicListing() {
      if (this._publicHeartbeatTimer) {
        clearInterval(this._publicHeartbeatTimer);
        this._publicHeartbeatTimer = null;
      }
      if (this.role === 'host' && this.roomCode && this.peer && !this.peer.destroyed && this.peer.open && !this._hubPeer) {
        try {
          const code = this.roomCode;
          const c = this.peer.connect(PUBLIC_HUB_ID, { reliable: true });
          c.on('open', () => {
            try { c.send({ t: 'unreg', code }); } catch (_) {}
            setTimeout(() => { try { c.close(); } catch (_) {} }, 120);
          });
        } catch (_) {}
      }
      if (this._hubPeer) {
        try { this._hubPeer.destroy(); } catch (_) {}
        this._hubPeer = null;
      }
      if (this._hubRooms) {
        this._hubRooms.clear();
      }
    }

    browsePublicRooms() {
      return new Promise((resolve) => {
        // If we happen to be the active hub locally, return immediately
        if (this._hubPeer && !this._hubPeer.destroyed && this._hubPeer.open) {
          resolve(this._getHubRoomList());
          return;
        }
        if (typeof window.Peer === 'undefined') {
          resolve([]);
          return;
        }
        let done = false;
        let tempPeer = null;
        const finish = (rooms) => {
          if (done) return;
          done = true;
          if (timer) clearTimeout(timer);
          if (tempPeer) {
            try { tempPeer.destroy(); } catch (_) {}
            tempPeer = null;
          }
          resolve(Array.isArray(rooms) ? rooms : []);
        };
        const timer = setTimeout(() => finish([]), 3800);
        try {
          tempPeer = new window.Peer();
          tempPeer.on('open', () => {
            if (done) return;
            const conn = tempPeer.connect(PUBLIC_HUB_ID, { reliable: true });
            conn.on('open', () => {
              try { conn.send({ t: 'list' }); } catch (_) {}
            });
            conn.on('data', (msg) => {
              if (msg && msg.t === 'list') {
                finish(msg.rooms || []);
              }
            });
            conn.on('error', () => finish([]));
          });
          tempPeer.on('error', () => finish([]));
        } catch (_) {
          finish([]);
        }
      });
    }

    leaveRoom() {
      this._stopPublicListing();
      if (this.active) {
        this._sendToAll({ type: 'leave_room', from: this.localId });
      }
      this._clearRemoteVisuals();
      this.clearCoopHelipads();
      this.claimedTargets.clear();
      this.active = false;
      this.inShift = false;
      this.hostInShift = false;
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
