(function () {
  const _fleetBlurTexCache = {};
  function createFleetRotorBlurTexture(bladeCount = 2) {
    const bc = Math.max(2, Math.min(6, bladeCount | 0));
    if (_fleetBlurTexCache[bc]) return _fleetBlurTexCache[bc];
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const cx = 128;
    const cy = 128;

    // Unified Robin-style feathered radial motion-blur disc + crisp white & red warning tip rings
    const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 126);
    grad.addColorStop(0.0, 'rgba(15, 23, 42, 0.0)');
    grad.addColorStop(0.14, 'rgba(30, 41, 59, 0.14)');
    grad.addColorStop(0.82, 'rgba(30, 41, 59, 0.12)');
    grad.addColorStop(0.92, 'rgba(248, 250, 252, 0.28)'); // white tip blur
    grad.addColorStop(0.97, 'rgba(220, 38, 38, 0.24)');   // red warning tip ring
    grad.addColorStop(1.0, 'rgba(15, 23, 42, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 126, 0, Math.PI * 2);
    ctx.fill();

    // Per-blade subtle sweeping motion-blur wedges matching exact aircraft blade count
    const sweepArc = bc <= 2 ? 0.42 : bc === 4 ? 0.28 : 0.22;
    for (let i = 0; i < bc; i++) {
      const a = (i * Math.PI * 2) / bc;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, 124, a, a + sweepArc);
      ctx.closePath();
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    _fleetBlurTexCache[bc] = tex;
    return tex;
  }

  function createR22RotorBlurTexture() {
    return createFleetRotorBlurTexture(2);
  }

  function createMD500RotorBlurTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const cx = 128;
    const cy = 128;

    const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 126);
    grad.addColorStop(0.0, 'rgba(15, 23, 42, 0.0)');
    grad.addColorStop(0.14, 'rgba(30, 41, 59, 0.16)');
    grad.addColorStop(0.84, 'rgba(30, 41, 59, 0.14)');
    grad.addColorStop(0.93, 'rgba(250, 204, 21, 0.30)'); // high-vis yellow tip blur
    grad.addColorStop(0.98, 'rgba(248, 250, 252, 0.22)');
    grad.addColorStop(1.0, 'rgba(15, 23, 42, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 126, 0, Math.PI * 2);
    ctx.fill();

    // 5-blade subtle sweep wedges
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.15)';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, 124, a, a + 0.24);
      ctx.closePath();
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createGlareShieldLcdTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 96;
    const ctx = c.getContext('2d');

    // Brushed slate-grey anodized aluminum glare shield face
    const grad = ctx.createLinearGradient(0, 0, 0, 96);
    grad.addColorStop(0, '#5a6672');
    grad.addColorStop(0.5, '#47525e');
    grad.addColorStop(1, '#333c46');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 96);

    // Subtle panel bevel lines & rivets
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, 504, 88);

    // Left & Right recessed green-amber digital strip displays
    const drawStrip = (x, lbl, val) => {
      ctx.fillStyle = '#0b1016';
      ctx.fillRect(x, 28, 168, 42);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 3;
      ctx.strokeRect(x, 28, 168, 42);
      ctx.fillStyle = '#6ee7b7';
      ctx.font = 'bold 16px monospace';
      ctx.fillText(lbl, x + 10, 55);
      ctx.fillStyle = '#a7f3d0';
      ctx.font = 'bold 24px monospace';
      ctx.fillText(val, x + 64, 57);
    };
    drawStrip(34, 'RPM', '104.2');
    drawStrip(310, 'TRQ', '084.5');

    // Center serial plate (like "25377" in reference)
    ctx.fillStyle = '#1e252e';
    ctx.fillRect(226, 22, 60, 26);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('RBN-1', 256, 40);
    ctx.textAlign = 'left';

    // Indicator LEDs & mounting screws
    [22, 212, 298, 488].forEach((sx) => {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(sx, 48, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.arc(sx, 48, 3.2, 0, Math.PI * 2);
      ctx.fill();
    });

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createMD500RotorBlurTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const cx = 128;
    const cy = 128;

    const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 126);
    grad.addColorStop(0.0, 'rgba(15, 23, 42, 0.0)');
    grad.addColorStop(0.14, 'rgba(30, 41, 59, 0.16)');
    grad.addColorStop(0.84, 'rgba(30, 41, 59, 0.14)');
    grad.addColorStop(0.93, 'rgba(250, 204, 21, 0.30)'); // high-vis yellow tip blur
    grad.addColorStop(0.98, 'rgba(248, 250, 252, 0.22)');
    grad.addColorStop(1.0, 'rgba(15, 23, 42, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 126, 0, Math.PI * 2);
    ctx.fill();

    // 5-blade subtle sweep wedges
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.15)';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, 124, a, a + 0.24);
      ctx.closePath();
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createMidSubPanelTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 220;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#141920';
    ctx.fillRect(0, 0, 512, 220);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, 504, 212);

    // Left: Circular green standby radar / bearing scope
    const rx = 74;
    const ry = 66;
    ctx.fillStyle = '#041a12';
    ctx.beginPath();
    ctx.arc(rx, ry, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    [16, 30].forEach((rr) => {
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(rx, ry, rr, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.beginPath();
    ctx.moveTo(rx - 42, ry);
    ctx.lineTo(rx + 42, ry);
    ctx.moveTo(rx, ry - 42);
    ctx.lineTo(rx, ry + 42);
    ctx.stroke();
    ctx.strokeStyle = '#86efac';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx + 26, ry - 24);
    ctx.stroke();

    // Center: Glowing cyan 4-bar vertical digital engine/torque status screen
    ctx.fillStyle = '#04121c';
    ctx.fillRect(156, 22, 200, 146);
    ctx.strokeStyle = '#0ea5e9';
    ctx.lineWidth = 2;
    ctx.strokeRect(156, 22, 200, 146);
    const barLabels = ['NG', 'TRQ', 'ITT', 'OIL'];
    const barVals = [0.78, 0.64, 0.72, 0.85];
    barLabels.forEach((lbl, idx) => {
      const bx = 178 + idx * 44;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.fillRect(bx, 38, 22, 92);
      const fh = Math.round(barVals[idx] * 90);
      const bGrad = ctx.createLinearGradient(0, 130 - fh, 0, 130);
      bGrad.addColorStop(0, '#38bdf8');
      bGrad.addColorStop(1, '#0284c7');
      ctx.fillStyle = bGrad;
      ctx.fillRect(bx + 2, 130 - fh, 18, fh);
      ctx.fillStyle = '#7dd3fc';
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(lbl, bx + 11, 154);
    });
    ctx.textAlign = 'left';

    // Lower-left & right chrome toggle switch & rotary knob banks
    const drawSwitchBank = (startX, startY, cols, rows) => {
      for (let r = 0; r < rows; r++) {
        for (let col = 0; col < cols; col++) {
          const sx = startX + col * 36;
          const sy = startY + r * 36;
          ctx.fillStyle = '#334155';
          ctx.beginPath();
          ctx.arc(sx, sy, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath();
          ctx.arc(sx, sy, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = (r + col) % 3 === 0 ? '#4ade80' : '#94a3b8';
          ctx.fillRect(sx - 2, sy - 14, 4, 5);
        }
      }
    };
    drawSwitchBank(42, 136, 3, 2);
    drawSwitchBank(388, 52, 3, 4);

    // Bottom annunciator strip
    ['ENG', 'HYD', 'GEN', 'NAV', 'SAS', 'BATT'].forEach((tag, i) => {
      const ax = 160 + i * 32;
      ctx.fillStyle = i < 4 ? '#064e3b' : '#1e293b';
      ctx.fillRect(ax, 178, 28, 22);
      ctx.strokeStyle = i < 4 ? '#10b981' : '#475569';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(ax, 178, 28, 22);
      ctx.fillStyle = i < 4 ? '#6ee7b7' : '#94a3b8';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(tag, ax + 14, 193);
    });
    ctx.textAlign = 'left';

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createMD500RotorBlurTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const cx = 128;
    const cy = 128;

    const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 126);
    grad.addColorStop(0.0, 'rgba(15, 23, 42, 0.0)');
    grad.addColorStop(0.14, 'rgba(30, 41, 59, 0.16)');
    grad.addColorStop(0.84, 'rgba(30, 41, 59, 0.14)');
    grad.addColorStop(0.93, 'rgba(250, 204, 21, 0.30)'); // high-vis yellow tip blur
    grad.addColorStop(0.98, 'rgba(248, 250, 252, 0.22)');
    grad.addColorStop(1.0, 'rgba(15, 23, 42, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 126, 0, Math.PI * 2);
    ctx.fill();

    // 5-blade subtle sweep wedges
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.15)';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, 124, a, a + 0.24);
      ctx.closePath();
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createCduKeypadTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 384;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#181e28';
    ctx.fillRect(0, 0, 512, 384);

    // Dual side-by-side FMS / CDU units
    [12, 264].forEach((ox, unitIdx) => {
      ctx.fillStyle = '#1f2733';
      ctx.fillRect(ox, 10, 236, 364);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.strokeRect(ox, 10, 236, 364);

      // Recessed CDU mini-screen with crisp green/amber telemetry
      ctx.fillStyle = '#030712';
      ctx.fillRect(ox + 26, 22, 184, 132);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.strokeRect(ox + 26, 22, 184, 132);

      const lines =
        unitIdx === 0
          ? ['ACT RTE 1/2', 'ORCH-01  042°', 'TRK-BED  218°', 'FUEL-PD  192°', 'GS  045KT', 'ETA 00:42']
          : ['COM1 122.800', 'COM2 118.450', 'NAV1 114.20', 'XPDR 1200 ALT', 'HOOK  ARMED', 'SAS   ACTIVE'];
      ctx.font = 'bold 13px monospace';
      lines.forEach((ln, li) => {
        ctx.fillStyle = li === 0 ? '#38bdf8' : li === 4 ? '#fbbf24' : '#4ade80';
        ctx.fillText(ln, ox + 36, 44 + li * 19);
      });

      // Line-select keys flanking each CDU screen
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(ox + 6, 32 + i * 24, 14, 14);
        ctx.fillRect(ox + 216, 32 + i * 24, 14, 14);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(ox + 9, 37 + i * 24, 8, 3);
        ctx.fillRect(ox + 219, 37 + i * 24, 8, 3);
      }

      // Tactile backlit keypad grid below screen
      const rows = 6;
      const cols = 7;
      for (let r = 0; r < rows; r++) {
        for (let col = 0; col < cols; col++) {
          const kx = ox + 14 + col * 30;
          const ky = 172 + r * 30;
          ctx.fillStyle = '#0b111c';
          ctx.fillRect(kx, ky, 24, 22);
          ctx.strokeStyle = '#475569';
          ctx.lineWidth = 1;
          ctx.strokeRect(kx, ky, 24, 22);
          ctx.fillStyle = '#cbd5e1';
          ctx.font = 'bold 10px monospace';
          ctx.textAlign = 'center';
          const ch = String.fromCharCode(65 + ((r * cols + col) % 26));
          ctx.fillText(ch, kx + 12, ky + 15);
        }
      }
      ctx.textAlign = 'left';
    });

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createMD500RotorBlurTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const cx = 128;
    const cy = 128;

    const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 126);
    grad.addColorStop(0.0, 'rgba(15, 23, 42, 0.0)');
    grad.addColorStop(0.14, 'rgba(30, 41, 59, 0.16)');
    grad.addColorStop(0.84, 'rgba(30, 41, 59, 0.14)');
    grad.addColorStop(0.93, 'rgba(250, 204, 21, 0.30)'); // high-vis yellow tip blur
    grad.addColorStop(0.98, 'rgba(248, 250, 252, 0.22)');
    grad.addColorStop(1.0, 'rgba(15, 23, 42, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 126, 0, Math.PI * 2);
    ctx.fill();

    // 5-blade subtle sweep wedges
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.15)';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, 124, a, a + 0.24);
      ctx.closePath();
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  class Helicopter {
    constructor(scene) {
      this.scene = scene;
      this.root = new THREE.Group();
      this.bodyTiltGroup = new THREE.Group();
      this.root.add(this.bodyTiltGroup);

      this.mainRotor = null;
      this.rotorBlurDisc = null;
      this.tailRotor = null;
      this.strobeLight = null;
      this.beaconLight = null;
      this.searchLight = null;
      this.landingLensFlares = [];
      this.navGlowMeshes = [];
      this.portNavGlow = null;
      this.stbdNavGlow = null;
      this.landingLightsOn = true;
      this.hoverReticle = null;
      this._vBelly = new THREE.Vector3();
      this._vSpan = new THREE.Vector3();
      this._vDir = new THREE.Vector3();
      this._vDownAxis = new THREE.Vector3(0, -1, 0);

      // Rigid-body physics state
      this.position = new THREE.Vector3(0, 1.72, 0);
      this.velocity = new THREE.Vector3(0, 0, 0);
      this.quaternion = new THREE.Quaternion();
      this.angularVelocity = new THREE.Vector3(0, 0, 0);
      this.collective = 0.18;
      this.rotorRpm = 0.92;
      this.fuel = 100;
      this.fuelEmpty = false;
      this.bladesBroken = false;
      this.exploded = false;
      this.crashed = false;
      this.onGround = true;
      this.bladeAssemblies = [];
      this.detachedBlades = [];
      this.modelId = 'r22';
      this.models = {};
      this.landingLenses = [];

      // Long-line sling / pendulum state
      this.carriedTrees = [];
      this.mpBalanced = false;
      this.maxCapacity = 1;
      this.ropeMaxLen = 15.5;
      this.smartLineMagnet = false;
      this.ropeLowered = false;
      this.ropeLength = 1.4;
      this.hookPos = new THREE.Vector3(0, 0.4, 0);
      this.hookVel = new THREE.Vector3(0, 0, 0);
      this.ropeGroup = new THREE.Group();
      this.bundleGroup = new THREE.Group();
      this.cableMesh = null;
      this.swivelBall = null;
      this.hookMesh = null;
      this.hookReticle = null;

      this._buildR22Mesh();
      this._buildMD500Airframe();
      this._buildLittleBirdAirframe();
      this._buildUH60Airframe();
      this._buildService1AAirframe();
      this._buildPhoenixAirframe();
      this._buildGullAirframe();
      this._buildBlueJayAirframe();
      this._buildPaladinAirframe();
      this._buildAlbatrossAirframe();
      this._buildPantherAirframe();
      this._buildSparkAirframe();
      if (window.applyGlobalCelShading) {
        window.applyGlobalCelShading(this.root, { outlineWidth: 0.012, addCreases: true });
      }
      this.setModel('r22');
      this._buildLongLine();
      this._buildHoverReticle();

      this.scene.add(this.root);
      this.scene.add(this.ropeGroup);
    }

    /**
     * Faithful Robinson R22 Beta II modeled from 3-view technical drawings:
     * - Overall height: 107 in (2.72 m) -> skids y = -1.22 to rotor hub y = +1.50
     * - Cabin roof height: 69 in (1.75 m) -> y = +0.53
     * - Cabin width: 44 in (1.12 m) -> x = -0.56 .. +0.56
     * - Skid track: 76 in (1.93 m) -> x = -0.965 .. +0.965
     * - Fuselage length: 259 in (6.58 m) -> nose z = +1.65 to tail rotor tip z = -4.93
     * - Main rotor: 2-blade teetering, radius 151 in (3.835 m, dia 7.67 m)
     * - Tail rotor: 2-blade, dia 42 in (1.07 m) on PORT (+X) side
     * - Horizontal stabilizer: SINGLE airfoil on STARBOARD (-X) side only
     * - Exposed rear Lycoming engine bay, steel tube truss, cooling scroll, and R22 T-bar cyclic
     */
    _buildR22Mesh() {
      // Classic Robinson R22 glossy white + crimson trim + exposed brushed metal engine
      const paintWhite = new THREE.MeshPhysicalMaterial({
        color: 0xf4f6f9,
        roughness: 0.2,
        metalness: 0.14,
        clearcoat: 0.92,
        clearcoatRoughness: 0.12
      });
      const paintRed = new THREE.MeshPhysicalMaterial({
        color: 0xc81e1e,
        roughness: 0.22,
        metalness: 0.28,
        clearcoat: 0.92,
        clearcoatRoughness: 0.14
      });
      const paintGold = new THREE.MeshPhysicalMaterial({
        color: 0xeab308,
        roughness: 0.28,
        metalness: 0.55,
        clearcoat: 0.75
      });
      const darkSteel = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.42,
        metalness: 0.72
      });
      const alumMat = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        roughness: 0.34,
        metalness: 0.85
      });
      const engineMat = new THREE.MeshStandardMaterial({
        color: 0x475569,
        roughness: 0.52,
        metalness: 0.78
      });
      const matteBlack = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.8,
        metalness: 0.18
      });
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0x3b6e8c,
        roughness: 0.03,
        metalness: 0.05,
        clearcoat: 1.0,
        clearcoatRoughness: 0.02,
        transparent: true,
        opacity: 0.18,
        envMapIntensity: 1.2
      });

      this.r22Group = new THREE.Group();
      this.bodyTiltGroup.add(this.r22Group);
      const r22 = this.r22Group;

      // 1. LOWER EGG/TUB CABIN BELLY (widened panoramic bubble cabin + rounded chin nose)
      const lowerTubGeo = new THREE.SphereGeometry(0.56, 26, 18, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58);
      const lowerTub = new THREE.Mesh(lowerTubGeo, paintWhite);
      lowerTub.scale.set(1.22, 0.96, 2.42);
      lowerTub.position.set(0, -0.15, 0.36);
      lowerTub.castShadow = true;
      lowerTub.receiveShadow = true;
      r22.add(lowerTub);

      // Rounded lower nose chin bowl (matches front-view rounded smile + dual nose lights)
      const noseChin = new THREE.Mesh(
        new THREE.SphereGeometry(0.53, 24, 16, 0, Math.PI * 2, Math.PI * 0.46, Math.PI * 0.54),
        paintWhite
      );
      noseChin.scale.set(1.18, 0.84, 1.42);
      noseChin.position.set(0, -0.2, 0.96);
      noseChin.castShadow = true;
      r22.add(noseChin);

      // Crimson accent belly stripe wrapping along the lower fuselage sides
      [-1, 1].forEach((side) => {
        const accent = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.11, 1.95), paintRed);
        accent.position.set(side * 0.665, -0.34, 0.42);
        r22.add(accent);
      });

      // Upper cabin roof dome (widened & slightly lifted for high panoramic visibility)
      const roofDome = new THREE.Mesh(
        new THREE.SphereGeometry(0.54, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.42),
        paintWhite
      );
      roofDome.scale.set(1.2, 0.54, 1.42);
      roofDome.position.set(0, 0.27, -0.1);
      roofDome.castShadow = true;
      r22.add(roofDome);

      // Slanted rear upper cabin bulkhead / firewall fairing (angles cleanly down-forward behind seats)
      const aftFairingShape = new THREE.Shape();
      aftFairingShape.moveTo(-0.08, 0.52);   // top behind mast
      aftFairingShape.lineTo(-0.82, 0.24);   // tailcone junction top
      aftFairingShape.lineTo(-0.62, -0.26);  // angled rear firewall edge
      aftFairingShape.lineTo(-0.18, -0.68);  // lower bulkhead bottom
      aftFairingShape.lineTo(0.18, -0.68);
      aftFairingShape.lineTo(0.18, 0.52);
      const aftFairingGeo = new THREE.ExtrudeGeometry(aftFairingShape, {
        depth: 0.94,
        bevelEnabled: true,
        bevelThickness: 0.06,
        bevelSize: 0.05,
        bevelSegments: 3
      });
      aftFairingGeo.rotateY(Math.PI / 2);
      const aftFairing = new THREE.Mesh(aftFairingGeo, paintWhite);
      aftFairing.position.set(-0.47, 0, -0.18);
      aftFairing.castShadow = true;
      r22.add(aftFairing);

      // Side fuel-tank/firewall crimson stripe
      const rearStripe = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.11, 0.72), paintRed);
      rearStripe.position.set(0, 0.08, -0.52);
      rearStripe.rotation.x = 0.28;
      r22.add(rearStripe);

      // 2. WIDE PANORAMIC BUBBLE WINDSHIELD & SIDE DOORS (high visibility!)
      const canopyGeo = new THREE.SphereGeometry(0.55, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.56);
      const canopy = new THREE.Mesh(canopyGeo, glassMat);
      canopy.scale.set(1.24, 1.18, 2.08);
      canopy.position.set(0, -0.08, 0.58);
      r22.add(canopy);

      // Slim curved canopy frame arches sweeping wide around outer cockpit periphery
      [-1, 1].forEach((side) => {
        const archCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.17, 0.14, 1.12),
          new THREE.Vector3(side * 0.54, 0.12, 0.96),
          new THREE.Vector3(side * 0.67, -0.04, 0.68),
          new THREE.Vector3(side * 0.66, -0.36, 0.64)
        ]);
        const archTube = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 18, 0.014, 8, false), darkSteel);
        r22.add(archTube);
      });

      // Slim wide-set door frames & curved side bubble windows
      [-1, 1].forEach((side) => {
        const doorFrontCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.66, -0.45, 0.72),
          new THREE.Vector3(side * 0.68, 0.04, 0.56),
          new THREE.Vector3(side * 0.6, 0.46, 0.3)
        ]);
        const doorFront = new THREE.Mesh(new THREE.TubeGeometry(doorFrontCurve, 12, 0.014, 6, false), darkSteel);
        r22.add(doorFront);

        const doorRearCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.66, -0.45, 0.04),
          new THREE.Vector3(side * 0.68, 0.04, -0.14),
          new THREE.Vector3(side * 0.6, 0.46, -0.24)
        ]);
        const doorRear = new THREE.Mesh(new THREE.TubeGeometry(doorRearCurve, 12, 0.014, 6, false), darkSteel);
        r22.add(doorRear);

        // Door sill & handle
        const sill = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.036, 0.72), darkSteel);
        sill.position.set(side * 0.67, -0.44, 0.38);
        r22.add(sill);
      });

      // 3. COMPACT DUAL-MFD GLASS COCKPIT CENTER CONSOLE PEDESTAL (lowered for wide forward visibility!)
      this.cockpitConsoleGroup = new THREE.Group();
      this.cockpitConsoleGroup.position.set(0, -0.15, 1.08);
      this.cockpitConsoleGroup.scale.setScalar(0.76);
      this.bodyTiltGroup.add(this.cockpitConsoleGroup);

      const slateMetal = new THREE.MeshStandardMaterial({
        color: 0x4b5563,
        roughness: 0.44,
        metalness: 0.65
      });
      const bezelDark = new THREE.MeshStandardMaterial({
        color: 0x161b22,
        roughness: 0.58,
        metalness: 0.45
      });
      const softkeyMat = new THREE.MeshStandardMaterial({
        color: 0x0b0f16,
        roughness: 0.7,
        metalness: 0.25
      });

      // Upper Twin-MFD Housing & Glare-Shield Brow (angled slightly toward pilot)
      const upperDeck = new THREE.Group();
      upperDeck.position.set(0, 0.14, 0.05);
      upperDeck.rotation.x = 0.1;
      this.cockpitConsoleGroup.add(upperDeck);

      // Main rugged upper avionics backbox
      const mfdHousing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.31, 0.12), bezelDark);
      mfdHousing.position.set(0, 0.01, 0.05);
      upperDeck.add(mfdHousing);

      // Top angled glare-shield hood / eyebrow with dual digital strip LCDs
      const browBlock = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.072, 0.15), slateMetal);
      browBlock.position.set(0, 0.195, 0.045);
      upperDeck.add(browBlock);

      const browLcdFace = new THREE.Mesh(
        new THREE.PlaneGeometry(0.42, 0.064),
        new THREE.MeshBasicMaterial({ map: createGlareShieldLcdTexture() })
      );
      browLcdFace.position.set(0, 0.195, -0.031);
      browLcdFace.rotation.y = Math.PI;
      upperDeck.add(browLcdFace);

      // Live Canvas Textures for the Dual Portrait Glass MFDs
      this.cockpitGpsCanvas = document.createElement('canvas');
      this.cockpitGpsCanvas.width = 256;
      this.cockpitGpsCanvas.height = 320;
      this.cockpitGpsCtx = this.cockpitGpsCanvas.getContext('2d');
      this.cockpitGpsTex = new THREE.CanvasTexture(this.cockpitGpsCanvas);
      this.cockpitGpsTex.encoding = THREE.sRGBEncoding;

      this.cockpitFuelCanvas = document.createElement('canvas');
      this.cockpitFuelCanvas.width = 256;
      this.cockpitFuelCanvas.height = 320;
      this.cockpitFuelCtx = this.cockpitFuelCanvas.getContext('2d');
      this.cockpitFuelTex = new THREE.CanvasTexture(this.cockpitFuelCanvas);
      this.cockpitFuelTex.encoding = THREE.sRGBEncoding;

      // Build Left (+X from pilot POV) & Right (-X from pilot POV) Rugged Portrait MFD Bezels
      const buildPortraitMfd = (cx, screenTex) => {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.196, 0.258, 0.018), slateMetal);
        frame.position.set(cx, 0.022, -0.012);
        upperDeck.add(frame);

        const innerWell = new THREE.Mesh(new THREE.BoxGeometry(0.168, 0.222, 0.012), matteBlack);
        innerWell.position.set(cx, 0.022, -0.019);
        upperDeck.add(innerWell);

        const screen = new THREE.Mesh(
          new THREE.PlaneGeometry(0.158, 0.208),
          new THREE.MeshBasicMaterial({ map: screenTex })
        );
        screen.position.set(cx, 0.022, -0.026);
        screen.rotation.y = Math.PI;
        upperDeck.add(screen);

        // Tactical bezel softkeys along left, right, & bottom edges
        for (let i = 0; i < 6; i++) {
          const ky = 0.105 - i * 0.033;
          [-0.088, 0.088].forEach((kx) => {
            const key = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.016, 0.008), softkeyMat);
            key.position.set(cx + kx, ky, -0.022);
            upperDeck.add(key);
          });
        }
        for (let i = 0; i < 5; i++) {
          const kx = -0.06 + i * 0.03;
          const bKey = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.01, 0.008), softkeyMat);
          bKey.position.set(cx + kx, -0.098, -0.022);
          upperDeck.add(bKey);
        }
        // Corner rotary knobs
        [
          [-0.084, 0.138],
          [0.084, 0.138],
          [-0.084, -0.095],
          [0.084, -0.095]
        ].forEach(([kx, ky]) => {
          const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.008, 0.012, 8), darkSteel);
          knob.rotation.x = Math.PI / 2;
          knob.position.set(cx + kx, ky, -0.025);
          upperDeck.add(knob);
        });
      };

      // Looking forward (+Z), +X is screen-LEFT (GPS MFD), -X is screen-RIGHT (Fuel & Attitude MFD)!
      buildPortraitMfd(0.102, this.cockpitGpsTex);
      buildPortraitMfd(-0.102, this.cockpitFuelTex);

      // Mid Avionics Sub-Panel (narrower pedestal directly below the twin MFDs)
      const midPanelGroup = new THREE.Group();
      midPanelGroup.position.set(0, -0.078, 0.025);
      midPanelGroup.rotation.x = 0.24;
      this.cockpitConsoleGroup.add(midPanelGroup);

      const midBox = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.135, 0.16), bezelDark);
      midBox.position.set(0, 0, 0.075);
      midPanelGroup.add(midBox);

      const midFace = new THREE.Mesh(
        new THREE.PlaneGeometry(0.292, 0.124),
        new THREE.MeshBasicMaterial({ map: createMidSubPanelTexture() })
      );
      midFace.position.set(0, 0, -0.006);
      midFace.rotation.y = Math.PI;
      midPanelGroup.add(midFace);

      // Lower Sloped Dual-FMS / CDU Keypad Pedestal (between the seats)
      const lowerDeck = new THREE.Group();
      lowerDeck.position.set(0, -0.225, -0.075);
      lowerDeck.rotation.x = 0.88;
      this.cockpitConsoleGroup.add(lowerDeck);

      const lowerBox = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.25, 0.14), bezelDark);
      lowerBox.position.set(0, 0, 0.068);
      lowerDeck.add(lowerBox);

      const lowerFace = new THREE.Mesh(
        new THREE.PlaneGeometry(0.31, 0.232),
        new THREE.MeshBasicMaterial({ map: createCduKeypadTexture() })
      );
      lowerFace.position.set(0, 0, -0.004);
      lowerFace.rotation.y = Math.PI;
      lowerDeck.add(lowerFace);

      // Dark curved lower glareshield coaming wings sweeping to cockpit sides
      [-1, 1].forEach((side) => {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.05, 0.28), matteBlack);
        wing.position.set(side * 0.34, -0.25, 0.02);
        wing.rotation.z = side * -0.18;
        wing.rotation.y = side * 0.24;
        this.cockpitConsoleGroup.add(wing);
      });

      // Center Fighter-Style Cyclic Stick Grip rising cleanly in front of lower keypad
      const cyclicGroup = new THREE.Group();
      cyclicGroup.position.set(0, -0.27, -0.19);
      this.cockpitConsoleGroup.add(cyclicGroup);

      const cyclicBoot = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.042, 0.07, 10), matteBlack);
      cyclicBoot.position.set(0, 0.02, 0);
      const cyclicShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.15, 8), darkSteel);
      cyclicShaft.position.set(0, 0.1, 0.01);
      cyclicShaft.rotation.x = 0.12;
      const cyclicHead = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.055, 0.042), bezelDark);
      cyclicHead.position.set(0, 0.175, 0.018);
      const redBtn = new THREE.Mesh(
        new THREE.CylinderGeometry(0.006, 0.006, 0.008, 8),
        new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3 })
      );
      redBtn.rotation.x = Math.PI / 2;
      redBtn.position.set(0.009, 0.184, -0.005);
      const yellowHat = new THREE.Mesh(
        new THREE.CylinderGeometry(0.007, 0.005, 0.008, 8),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 })
      );
      yellowHat.rotation.x = Math.PI / 2;
      yellowHat.position.set(-0.009, 0.186, -0.005);
      cyclicGroup.add(cyclicBoot, cyclicShaft, cyclicHead, redBtn, yellowHat);

      // Twin Side Collective / Throttle Levers flanking the console (matches reference silhouette!)
      [-1, 1].forEach((side) => {
        const leverGrp = new THREE.Group();
        leverGrp.position.set(side * 0.27, -0.19, -0.06);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.16, 0.045), darkSteel);
        arm.position.set(0, 0.05, 0);
        arm.rotation.x = 0.25;
        const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.11, 10), matteBlack);
        grip.rotation.z = Math.PI / 2;
        grip.position.set(side * 0.045, 0.12, 0.022);
        const switchCap = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.034, 0.03), slateMetal);
        switchCap.position.set(0, 0.125, 0.015);
        leverGrp.add(arm, grip, switchCap);
        this.cockpitConsoleGroup.add(leverGrp);
      });

      // Two slim side-by-side R22 seats (pilot sits on starboard / -X side)
      this.pilotGroup = new THREE.Group();
      this.seatsGroup = new THREE.Group();
      this.bodyTiltGroup.add(this.pilotGroup, this.seatsGroup);
      [-0.26, 0.26].forEach((sx, idx) => {
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.62, 0.09), matteBlack);
        back.position.set(sx, -0.06, 0.08);
        back.rotation.x = -0.16;
        const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.42), matteBlack);
        cushion.position.set(sx, -0.38, 0.28);
        this.seatsGroup.add(back, cushion);

        if (idx === 0) {
          // Pilot with white flight helmet in starboard seat (hidden in cockpit view so camera never clips)
          const torso = new THREE.Mesh(
            new THREE.CylinderGeometry(0.14, 0.17, 0.44, 10),
            new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.85 })
          );
          torso.position.set(sx, -0.12, 0.2);
          const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), paintWhite);
          helmet.position.set(sx, 0.19, 0.24);
          const visor = new THREE.Mesh(new THREE.SphereGeometry(0.126, 10, 8, 0, Math.PI), matteBlack);
          visor.position.set(sx, 0.19, 0.27);
          this.pilotGroup.add(torso, helmet, visor);
        }
      });

      // 4. ICONIC EXPOSED REAR LYCOMING ENGINE BAY, STEEL TRUSS & COOLING FAN SCROLL
      // Flat-4 engine crankcase + finned cylinder banks
      const crankcase = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.56), engineMat);
      crankcase.position.set(0, -0.52, -0.52);
      crankcase.castShadow = true;
      r22.add(crankcase);

      [-0.36, 0.36].forEach((cx) => {
        const cylBank = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.46), alumMat);
        cylBank.position.set(cx, -0.52, -0.52);
        r22.add(cylBank);
      });

      // Rear circular belt-drive cooling fan scroll housing (clearly visible in side & bottom blueprints!)
      const fanScroll = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.2, 16), alumMat);
      fanScroll.rotation.x = Math.PI / 2;
      fanScroll.position.set(0, -0.46, -0.92);
      fanScroll.castShadow = true;
      r22.add(fanScroll);

      // Exhaust muffler & tailpipe beneath engine
      const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.48, 10), darkSteel);
      muffler.rotation.z = Math.PI / 2;
      muffler.position.set(0, -0.74, -0.62);
      r22.add(muffler);

      // Exposed chrome-moly tubular steel truss frame struts around engine bay
      const trussPairs = [
        [new THREE.Vector3(-0.38, -0.68, -0.2), new THREE.Vector3(-0.34, -0.68, -0.82)],
        [new THREE.Vector3(0.38, -0.68, -0.2), new THREE.Vector3(0.34, -0.68, -0.82)],
        [new THREE.Vector3(-0.34, -0.68, -0.82), new THREE.Vector3(-0.18, 0.1, -0.82)],
        [new THREE.Vector3(0.34, -0.68, -0.82), new THREE.Vector3(0.18, 0.1, -0.82)],
        [new THREE.Vector3(-0.38, -0.68, -0.2), new THREE.Vector3(-0.18, 0.1, -0.82)],
        [new THREE.Vector3(0.38, -0.68, -0.2), new THREE.Vector3(0.18, 0.1, -0.82)]
      ];
      trussPairs.forEach(([a, b]) => {
        const len = a.distanceTo(b);
        const mid = a.clone().add(b).multiplyScalar(0.5);
        const dir = b.clone().sub(a).normalize();
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, len, 6), darkSteel);
        tube.position.copy(mid);
        tube.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        r22.add(tube);
      });

      // Belly cargo hook mount
      this.hookMount = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.14, 10), alumMat);
      this.hookMount.position.set(0, -0.76, 0.05);
      this.bodyTiltGroup.add(this.hookMount);

      // 5. SIGNATURE TALL, NARROW R22 MAST FAIRING ("NECK") & 2-BLADE TEETERING MAIN ROTOR
      // Side profile: tapers cleanly from cabin roof y = +0.44 up to y = +1.22, narrow airfoil width (x)
      const mastFairingGeo = new THREE.CylinderGeometry(0.12, 0.24, 0.84, 14);
      const mastFairing = new THREE.Mesh(mastFairingGeo, paintWhite);
      mastFairing.scale.set(0.68, 1.0, 1.48); // streamlined teardrop cross-section
      mastFairing.position.set(0, 0.82, -0.05);
      mastFairing.rotation.x = 0.06; // slight forward cant matching side drawing
      mastFairing.castShadow = true;
      r22.add(mastFairing);

      // Crimson collar trim at top of mast fairing
      const mastCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.135, 0.07, 14), paintRed);
      mastCollar.scale.set(0.68, 1.0, 1.48);
      mastCollar.position.set(0, 1.19, -0.02);
      r22.add(mastCollar);

      // Exposed rotor mast shaft & swashplate (y = 1.22 .. 1.48)
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.34, 10), alumMat);
      shaft.position.set(0, 1.34, 0);
      const swash = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 12), darkSteel);
      swash.position.set(0, 1.3, 0);
      r22.add(shaft, swash);

      // 2-Blade Teetering Main Rotor (Radius = 151 in = 3.835 m -> 7.67 m diameter!)
      const r22MainRotor = new THREE.Group();
      r22MainRotor.position.set(0, 1.48, 0);

      // Teetering hub yoke & coning hinge bolts
      const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.1, 0.14), alumMat);
      const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.16, 10), darkSteel);
      hubCap.position.y = 0.04;
      r22MainRotor.add(yoke, hubCap);

      const r22Blades = [];
      for (let i = 0; i < 2; i++) {
        const bladeHolder = new THREE.Group();
        bladeHolder.rotation.y = i * Math.PI;
        bladeHolder.rotation.z = 0.026; // subtle upward coning

        // Pitch link rod
        const link = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6), alumMat);
        link.position.set(0.18, -0.11, 0.07);
        bladeHolder.add(link);

        // Inner blade stub (stays on hub and bends violently on impact!)
        const innerStub = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.032, 0.18), darkSteel);
        innerStub.position.set(0.82, 0, 0);
        innerStub.castShadow = true;
        bladeHolder.add(innerStub);

        // Outer breakaway blade section (snaps off and flies spinning through the air on strike!)
        const outerGroup = new THREE.Group();
        outerGroup.position.set(1.4, 0, 0);
        const outerBlade = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.032, 0.18), darkSteel);
        outerBlade.position.set(1.21, 0, 0);
        outerBlade.castShadow = true;
        const tipWhite = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.034, 0.184), paintWhite);
        tipWhite.position.set(2.18, 0, 0);
        const tipRed = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.034, 0.184), paintRed);
        tipRed.position.set(2.36, 0, 0);
        outerGroup.add(outerBlade, tipWhite, tipRed);
        bladeHolder.add(outerGroup);

        r22MainRotor.add(bladeHolder);
        r22Blades.push({
          holder: bladeHolder,
          outerGroup,
          baseRotY: i * Math.PI
        });
      }

      // Subtle 2-blade motion-blur rotor disc
      const blurGeo = new THREE.CircleGeometry(3.84, 44);
      blurGeo.rotateX(-Math.PI / 2);
      const r22BlurDisc = new THREE.Mesh(
        blurGeo,
        new THREE.MeshBasicMaterial({
          map: createR22RotorBlurTexture(),
          transparent: true,
          opacity: 0.48,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      r22BlurDisc.position.y = 0.06;
      r22MainRotor.add(r22BlurDisc);

      r22.add(r22MainRotor);

      // 6. LONG, VERY SLENDER R22 TAILCONE (angles slightly upward to z = -4.65)
      const tailStart = new THREE.Vector3(0, 0.06, -0.78);
      const tailEnd = new THREE.Vector3(0, 0.34, -4.65);
      const tailLen = tailStart.distanceTo(tailEnd);
      const tailMid = tailStart.clone().add(tailEnd).multiplyScalar(0.5);
      const tailDir = tailEnd.clone().sub(tailStart).normalize();

      const tailcone = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.20, tailLen, 18), paintWhite);
      tailcone.position.copy(tailMid);
      tailcone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tailDir);
      tailcone.castShadow = true;
      r22.add(tailcone);

      // Crimson pinstripe along tailcone
      const tailStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.071, 0.203, tailLen * 0.96, 12), paintRed);
      tailStripe.scale.set(1.02, 1.0, 0.28);
      tailStripe.position.copy(tailMid);
      tailStripe.quaternion.copy(tailcone.quaternion);
      r22.add(tailStripe);

      // Swept-back VHF antenna sticking up right behind cabin/tailcone junction (see side view!)
      const vhfAnt = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.014, 0.62, 6), darkSteel);
      vhfAnt.position.set(0, 0.36, -1.05);
      vhfAnt.rotation.x = -0.58;
      r22.add(vhfAnt);

      // Small ventral guard fin just ahead of tailcone tip (see side view!)
      const guardFin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.28, 0.14), paintWhite);
      guardFin.position.set(0, 0.16, -4.18);
      guardFin.rotation.x = -0.42;
      r22.add(guardFin);

      // 7. ASYMMETRIC R22 EMPENNAGE (Matches Top View & Cross-Section E!)
      // Tall slender upper & lower vertical tail fin
      const vFinShape = new THREE.Shape();
      vFinShape.moveTo(0, -0.58);
      vFinShape.lineTo(0.28, -0.58);
      vFinShape.lineTo(0.16, 0.72);
      vFinShape.lineTo(-0.08, 0.72);
      vFinShape.lineTo(-0.16, -0.58);
      const vFinGeo = new THREE.ExtrudeGeometry(vFinShape, {
        depth: 0.045,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.012,
        bevelSegments: 2
      });
      vFinGeo.rotateY(Math.PI / 2);
      const vFin = new THREE.Mesh(vFinGeo, paintWhite);
      vFin.position.set(-0.022, 0.34, -4.6);
      vFin.castShadow = true;
      r22.add(vFin);

      // Curved bottom tail-skid stinger wire
      const tailSkid = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.26, 6), alumMat);
      tailSkid.position.set(0, -0.32, -4.64);
      tailSkid.rotation.x = 0.75;
      r22.add(tailSkid);

      // SINGLE Horizontal Stabilizer on RIGHT / STARBOARD (-X) side ONLY!
      const hStab = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.04, 0.24), paintWhite);
      hStab.position.set(-0.42, 0.34, -4.58);
      hStab.castShadow = true;
      r22.add(hStab);

      // 2-Blade Tail Rotor (42 in = 1.07 m diameter) on LEFT / PORT (+X) side!
      const tailBox = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.22, 10), alumMat);
      tailBox.rotation.z = Math.PI / 2;
      tailBox.position.set(0.12, 0.34, -4.65);
      r22.add(tailBox);

      const r22TailRotor = new THREE.Group();
      r22TailRotor.position.set(0.25, 0.34, -4.65);
      const trBlade = new THREE.Mesh(new THREE.BoxGeometry(0.022, 1.07, 0.085), darkSteel);
      const trTipA = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.16, 0.088), paintRed);
      trTipA.position.y = 0.45;
      const trTipB = trTipA.clone();
      trTipB.position.y = -0.45;
      const trHub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.08, 8), alumMat);
      trHub.rotation.z = Math.PI / 2;
      r22TailRotor.add(trBlade, trTipA, trTipB, trHub);
      r22.add(r22TailRotor);

      // 8. WIDE-STANCE R22 LANDING SKIDS (76 in = 1.93 m track -> x = ±0.965 m)
      [-0.965, 0.965].forEach((sx) => {
        const skidCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(sx, -1.16, -0.82),
          new THREE.Vector3(sx, -1.16, 0.25),
          new THREE.Vector3(sx, -1.16, 1.25),
          new THREE.Vector3(sx, -1.04, 1.56) // short upturned R22 ski tip
        ]);
        const skid = new THREE.Mesh(new THREE.TubeGeometry(skidCurve, 18, 0.048, 10, false), alumMat);
        skid.castShadow = true;
        r22.add(skid);

        // Straight 45-deg diagonal front & rear R22 landing gear struts (see Front & Side views!)
        const frontStrutTop = new THREE.Vector3(Math.sign(sx) * 0.46, -0.58, 0.62);
        const frontStrutBot = new THREE.Vector3(sx, -1.16, 0.62);
        const fLen = frontStrutTop.distanceTo(frontStrutBot);
        const fMid = frontStrutTop.clone().add(frontStrutBot).multiplyScalar(0.5);
        const fDir = frontStrutBot.clone().sub(frontStrutTop).normalize();
        const frontStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, fLen, 8), paintWhite);
        frontStrut.position.copy(fMid);
        frontStrut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), fDir);
        frontStrut.castShadow = true;
        r22.add(frontStrut);

        const rearStrutTop = new THREE.Vector3(Math.sign(sx) * 0.42, -0.62, -0.54);
        const rearStrutBot = new THREE.Vector3(sx, -1.16, -0.54);
        const rLen = rearStrutTop.distanceTo(rearStrutBot);
        const rMid = rearStrutTop.clone().add(rearStrutBot).multiplyScalar(0.5);
        const rDir = rearStrutBot.clone().sub(rearStrutTop).normalize();
        const rearStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, rLen, 8), paintWhite);
        rearStrut.position.copy(rMid);
        rearStrut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), rDir);
        rearStrut.castShadow = true;
        r22.add(rearStrut);
      });

      this.models.r22 = {
        group: r22,
        mainRotor: r22MainRotor,
        rotorBlurDisc: r22BlurDisc,
        tailRotor: r22TailRotor,
        bladeAssemblies: r22Blades,
        strobePos: new THREE.Vector3(0, 0.42, -3.55),
        beaconPos: new THREE.Vector3(0, 1.09, -4.58),
        searchPos: new THREE.Vector3(0, -0.34, 1.66)
      };

      // Replace procedural R22 airframe with user's high-detail Blender R22.blend (assets/r22.glb)
      this._loadR22BlenderModel(r22BlurDisc);

      // 9. LIGHTS (Real Shadow-Casting Soft-Edge Landing Lights & Silky Optical Lens Flares — ZERO Cones or Hard Circles!)
      const flareCanvas = document.createElement('canvas');
      flareCanvas.width = 128;
      flareCanvas.height = 128;
      const fCtx = flareCanvas.getContext('2d');
      const imgData = fCtx.createImageData(128, 128);
      for (let py = 0; py < 128; py++) {
        for (let px = 0; px < 128; px++) {
          const dx = (px - 63.5) / 63.5;
          const dy = (py - 63.5) / 63.5;
          const r2 = dx * dx + dy * dy;
          const r = Math.sqrt(r2);
          // Smooth Gaussian optical falloff: hot pinpoint core + silky soft outer bloom, fading cleanly to 0 at edge
          const core = Math.exp(-r2 * 42.0);
          const bloom = Math.exp(-r2 * 6.5) * 0.42;
          const edgeMask = Math.max(0, 1.0 - r * r);
          const a = Math.min(1, (core + bloom) * edgeMask);
          const idx = (py * 128 + px) * 4;
          imgData.data[idx] = 255;
          imgData.data[idx + 1] = 255;
          imgData.data[idx + 2] = 255;
          imgData.data[idx + 3] = Math.round(a * 255);
        }
      }
      fCtx.putImageData(imgData, 0, 0);
      const flareTex = new THREE.CanvasTexture(flareCanvas);

      const makeSoftFlare = (colorHex, scale, opacity = 0.85) => {
        const mat = new THREE.SpriteMaterial({
          map: flareTex,
          color: colorHex,
          transparent: true,
          opacity,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const sp = new THREE.Sprite(mat);
        sp.scale.set(scale, scale, 1);
        return sp;
      };

      [-0.08, 0.08].forEach((lx) => {
        const lens = new THREE.Mesh(
          new THREE.CircleGeometry(0.052, 12),
          new THREE.MeshBasicMaterial({ color: 0xfff8e1 })
        );
        lens.position.set(lx, -0.34, 1.66);
        const flare = makeSoftFlare(0xffeec4, 0.58, 0.78);
        flare.position.set(lx, -0.34, 1.71);
        this.bodyTiltGroup.add(lens, flare);
        this.landingLenses.push({ lens, flare, lx });
        this.landingLensFlares.push(flare);
      });

      // Aviation Navigation Lights: Port (Left +X) RED, Starboard (Right -X) GREEN, Tail WHITE
      const makeNavLight = (x, y, z, colorHex, flareScale = 0.52) => {
        const bulb = new THREE.Mesh(
          new THREE.SphereGeometry(0.036, 8, 8),
          new THREE.MeshBasicMaterial({ color: colorHex })
        );
        bulb.position.set(x, y, z);
        const flare = makeSoftFlare(colorHex, flareScale, 0.85);
        flare.position.set(x, y, z);
        this.bodyTiltGroup.add(bulb, flare);
        this.navGlowMeshes.push(flare);
        return { bulb, flare };
      };

      this.portNavLight = makeNavLight(0.64, -0.14, 0.18, 0xff2a2a, 0.54);  // Port Red Nav Light
      this.stbdNavLight = makeNavLight(-0.64, -0.14, 0.18, 0x10e862, 0.54); // Starboard Green Nav Light
      this.aftNavLight = makeNavLight(0, 0.28, -4.76, 0xfff8eb, 0.38);     // Aft White Position Light

      // Subtle PointLights on port/starboard nav lamps so they softly tint the fuselage & skids at dawn/dusk
      this.portNavGlow = new THREE.PointLight(0xff2a2a, 0.75, 5.5, 1.8);
      this.portNavGlow.position.set(0.7, -0.14, 0.18);
      this.stbdNavGlow = new THREE.PointLight(0x10e862, 0.75, 5.5, 1.8);
      this.stbdNavGlow.position.set(-0.7, -0.14, 0.18);
      this.bodyTiltGroup.add(this.portNavGlow, this.stbdNavGlow);

      // Top tailcone white strobe
      this.strobeLight = new THREE.Group();
      this.strobeLight.position.set(0, 0.42, -3.55);
      this.strobeLight.add(
        new THREE.Mesh(
          new THREE.SphereGeometry(0.04, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xffffff })
        ),
        makeSoftFlare(0xffffff, 0.88, 0.92)
      );

      // Red anti-collision beacon on tail fin top
      this.beaconLight = new THREE.Group();
      this.beaconLight.position.set(0, 1.09, -4.58);
      this.beaconLight.add(
        new THREE.Mesh(
          new THREE.SphereGeometry(0.045, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xff2a2a })
        ),
        makeSoftFlare(0xff2a2a, 0.78, 0.9)
      );
      this.bodyTiltGroup.add(this.strobeLight, this.beaconLight);

      // Real Shadow-Casting Forward Nose Landing Light (wide ultra-soft penumbra = 0.92, fast 1024 shadow map, NEVER toggled so zero shader stalls!)
      this.searchLight = new THREE.SpotLight(0xffeec8, 4.4, 135, Math.PI / 3.5, 0.92, 1.35);
      this.searchLight.position.set(0, -0.34, 1.66);
      this.searchLight.castShadow = true;
      this.searchLight.shadow.mapSize.width = 1024;
      this.searchLight.shadow.mapSize.height = 1024;
      this.searchLight.shadow.camera.near = 1.6;
      this.searchLight.shadow.camera.far = 135;
      this.searchLight.shadow.bias = -0.0005;
      const targetObj = new THREE.Object3D();
      targetObj.position.set(0, -13.5, 36.0);
      this.bodyTiltGroup.add(targetObj);
      this.searchLight.target = targetObj;
      this.bodyTiltGroup.add(this.searchLight);
    }

    /**
     * Faithful MD 500E (Hughes 500E / Little Bird) sculpted to exact 4-view blueprint scale:
     * - True plump egg/teardrop proportions: pod length 3.16m (z=+1.78..-1.38), cabin depth 1.44m
     *   (belly y=-0.58 to roof crown y=+0.86 = 46% height/length ratio matching Side View!)
     * - 100% solid opaque exterior hull + glossy obsidian wraparound E-model windshield & 4-door
     *   windows (auto-clears cleanly in Cockpit View so interior visibility stays unobstructed!)
     * - Compact low-profile 5-blade main rotor (y=+1.18) with circular domed beanie hub
     * - High horizontal-top tailboom (y=+0.48), 26° swept T-tail with canted twin endplates,
     *   ventral fin, port 2-blade tail rotor, & exact-proportion parallel aft-swept high skids
     */
    _buildMD500Airframe() {
      const md = new THREE.Group();
      md.visible = false;
      this.md500Group = md;
      this.bodyTiltGroup.add(md);

      // Authentic MD 500E metallic charcoal/silver-grey body + glossy obsidian smoked glazing
      const bodyDark = new THREE.MeshPhysicalMaterial({
        color: 0x3b4450,
        roughness: 0.24,
        metalness: 0.46,
        clearcoat: 0.92,
        clearcoatRoughness: 0.1
      });
      const bodySlate = new THREE.MeshPhysicalMaterial({
        color: 0x566270,
        roughness: 0.28,
        metalness: 0.52,
        clearcoat: 0.85,
        clearcoatRoughness: 0.14
      });
      const trimOrange = new THREE.MeshPhysicalMaterial({
        color: 0xf97316,
        roughness: 0.2,
        metalness: 0.22,
        clearcoat: 0.94
      });
      const trimYellow = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        roughness: 0.28,
        metalness: 0.2
      });
      const trimWhite = new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        roughness: 0.24,
        metalness: 0.15
      });
      const darkSteel = new THREE.MeshStandardMaterial({
        color: 0x111827,
        roughness: 0.38,
        metalness: 0.72
      });
      const alumMat = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        roughness: 0.28,
        metalness: 0.88
      });
      const exhaustMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.44,
        metalness: 0.9
      });
      // Rich glossy jet-black smoked exterior glass (zero ghosting! Auto-hides in Cockpit View!)
      const extGlassMat = new THREE.MeshPhysicalMaterial({
        color: 0x05090f,
        roughness: 0.04,
        metalness: 0.18,
        clearcoat: 1.0,
        clearcoatRoughness: 0.02,
        envMapIntensity: 1.85
      });
      // Crystal-clear interior cockpit glass (only visible when inside Cockpit View!)
      const intGlassMat = new THREE.MeshPhysicalMaterial({
        color: 0x1e3a52,
        roughness: 0.03,
        metalness: 0.06,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide
      });

      // Exact plump MD 500E egg stations [z, yTop, yBot, halfWidth, yMidOffset]
      // Traced directly from Blueprint Side View (top-right) & Top View (bottom-left):
      // Pod length = 3.16m (+1.78 to -1.38), Cabin depth = 1.44m (-0.58 to +0.86) -> 46% exact ratio!
      const hullStations = [
        [1.78, -0.06, -0.11, 0.03, 0.0],    // Pointed E-model nose tip (40% up from belly!)
        [1.66, 0.06, -0.22, 0.20, -0.02],   // Rounded lower chin + steep upper nose
        [1.46, 0.24, -0.35, 0.38, -0.03],
        [1.20, 0.46, -0.47, 0.52, -0.03],   // Steep convex wraparound windshield
        [0.90, 0.65, -0.54, 0.61, -0.02],
        [0.56, 0.79, -0.58, 0.66, -0.01],   // Forward cabin crown
        [0.20, 0.86, -0.58, 0.68, 0.0],     // Peak cabin roof crown & max width (1.36m)
        [-0.18, 0.85, -0.57, 0.67, 0.01],   // Mid/rear door station
        [-0.54, 0.79, -0.51, 0.62, 0.03],   // Rear door aft edge
        [-0.86, 0.70, -0.34, 0.50, 0.07],   // Steep upswept aft clamshell belly!
        [-1.12, 0.62, -0.10, 0.34, 0.11],   // Rear clamshell engine bay taper
        [-1.34, 0.56, 0.12, 0.20, 0.11],    // Exhaust bulkhead / tailboom transition
        [-1.50, 0.54, 0.24, 0.145, 0.08]    // Smooth blend into high tailboom root
      ];

      // Smooth superellipse loft builder: theta=0 top, PI/2 port(+X), PI bottom, 3PI/2 starboard(-X)
      const buildLoft = (stations, radialSegs, aStart, aEnd, inset = 0) => {
        const positions = [];
        const indices = [];
        const rows = stations.length;
        const cols = radialSegs + 1;

        for (let r = 0; r < rows; r++) {
          const [z, yTop, yBot, hw, yOff] = stations[r];
          const cy = (yTop + yBot) * 0.5 + yOff;
          const ryTop = Math.max(0.01, yTop - cy);
          const ryBot = Math.max(0.01, cy - yBot);
          const w = Math.max(0.01, hw + inset);

          for (let c = 0; c < cols; c++) {
            const u = c / radialSegs;
            const ang = aStart + u * (aEnd - aStart);
            const sinA = Math.sin(ang);
            const cosA = Math.cos(ang);
            const x = Math.sign(sinA) * Math.pow(Math.abs(sinA), 0.86) * w;
            const ry = cosA >= 0 ? ryTop + inset : ryBot + inset;
            const y = cy + Math.sign(cosA) * Math.pow(Math.abs(cosA), 0.88) * ry;
            positions.push(x, y, z);
          }
        }
        for (let r = 0; r < rows - 1; r++) {
          for (let c = 0; c < radialSegs; c++) {
            const a = r * cols + c;
            const b = (r + 1) * cols + c;
            const d = (r + 1) * cols + (c + 1);
            const e = r * cols + (c + 1);
            // Outward-facing CCW winding: (e - a) x (b - a) points cleanly outward!
            indices.push(a, e, b, b, e, d);
          }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        return geo;
      };

      // 1a. SOLID OPAQUE AFT EGG & CLAMSHELL ENGINE BAY (z = -0.18 .. -1.50, full 360°)
      const aftHull = new THREE.Mesh(buildLoft(hullStations.slice(7), 32, 0, Math.PI * 2, 0), bodyDark);
      aftHull.castShadow = true;
      aftHull.receiveShadow = true;
      md.add(aftHull);

      // 1b. SOLID OPAQUE LOWER BELLY, CHIN & LOWER DOOR SKINS (z = +1.78 .. -0.18)
      const bellyHull = new THREE.Mesh(
        buildLoft(hullStations.slice(0, 8), 24, Math.PI * 0.42, Math.PI * 1.58, 0),
        bodyDark
      );
      bellyHull.castShadow = true;
      bellyHull.receiveShadow = true;
      md.add(bellyHull);

      // Solid nose tip cap (first 3 stations closed cleanly!)
      const noseSolid = new THREE.Mesh(buildLoft(hullStations.slice(0, 3), 24, 0, Math.PI * 2, 0.002), bodyDark);
      noseSolid.castShadow = true;
      md.add(noseSolid);

      // Solid cabin roof crown (z = +0.56 .. -0.18)
      const roofHull = new THREE.Mesh(
        buildLoft(hullStations.slice(5, 8), 16, -Math.PI * 0.28, Math.PI * 0.28, 0.003),
        bodyDark
      );
      roofHull.castShadow = true;
      md.add(roofHull);

      // 1c. GLOSSY JET-BLACK EXTERIOR WRAPAROUND WINDSHIELD (Zero translucency from outside! Hides in Cockpit View!)
      this.md500ExtWindshield = new THREE.Group();
      md.add(this.md500ExtWindshield);
      const extWindshieldMesh = new THREE.Mesh(
        buildLoft(hullStations.slice(1, 6), 24, -Math.PI * 0.44, Math.PI * 0.44, 0.004),
        extGlassMat
      );
      this.md500ExtWindshield.add(extWindshieldMesh);

      // Crystal-clear interior cockpit canopy shell (shown ONLY when inside Cockpit View!)
      this.md500IntWindshield = new THREE.Mesh(
        buildLoft(hullStations.slice(1, 7), 20, -Math.PI * 0.44, Math.PI * 0.44, -0.004),
        intGlassMat
      );
      this.md500IntWindshield.visible = false;
      md.add(this.md500IntWindshield);

      // Solid metallic door frames & side body shell around the front & rear cabin windows (z = +0.56 .. -0.18)
      const midSideShell = new THREE.Mesh(
        buildLoft(hullStations.slice(5, 8), 28, 0, Math.PI * 2, -0.002),
        bodyDark
      );
      midSideShell.castShadow = true;
      this.md500ExtWindshield.add(midSideShell);

      // Forward pitot / nose probe + lower chin wire-strike cutter (matches Side & Front blueprint!)
      const noseProbe = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.012, 0.22, 6), alumMat);
      noseProbe.rotation.x = Math.PI / 2;
      noseProbe.position.set(0, -0.09, 1.88);
      md.add(noseProbe);

      // Center windshield mullion / spine (clearly visible in Front & 3/4 blueprint!)
      const centerBowCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.02, 1.72),
        new THREE.Vector3(0, 0.30, 1.38),
        new THREE.Vector3(0, 0.62, 0.94),
        new THREE.Vector3(0, 0.83, 0.48)
      ]);
      md.add(new THREE.Mesh(new THREE.TubeGeometry(centerBowCurve, 18, 0.016, 8, false), bodySlate));

      // 1d. FLUSH SCULPTED 4-DOOR WINDOWS (Front D-shaped cockpit door window + Rear tall oval door window!)
      [-1, 1].forEach((side) => {
        // Front cockpit door D-window (glossy obsidian flush on curved hull!)
        const frontDoorWin = new THREE.Mesh(
          buildLoft(
            [
              [0.92, 0.54, -0.14, 0.61, -0.01],
              [0.56, 0.66, -0.14, 0.66, 0.0],
              [0.24, 0.69, -0.14, 0.68, 0.0]
            ],
            10,
            side > 0 ? Math.PI * 0.24 : -Math.PI * 0.56,
            side > 0 ? Math.PI * 0.56 : -Math.PI * 0.24,
            0.007
          ),
          extGlassMat
        );
        this.md500ExtWindshield.add(frontDoorWin);

        // Rear passenger door tall rounded window (matches Blueprint Side View!)
        const rearDoorWin = new THREE.Mesh(
          buildLoft(
            [
              [0.10, 0.70, -0.12, 0.68, 0.0],
              [-0.18, 0.70, -0.12, 0.67, 0.01],
              [-0.46, 0.64, -0.12, 0.635, 0.02]
            ],
            10,
            side > 0 ? Math.PI * 0.24 : -Math.PI * 0.56,
            side > 0 ? Math.PI * 0.56 : -Math.PI * 0.24,
            0.007
          ),
          extGlassMat
        );
        md.add(rearDoorWin);

        // Crisp vertical B-pillar & C-pillar door dividers + door handles
        const bPillar = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.66, -0.48, 0.17),
          new THREE.Vector3(side * 0.685, 0.14, 0.17),
          new THREE.Vector3(side * 0.45, 0.78, 0.17)
        ]);
        md.add(new THREE.Mesh(new THREE.TubeGeometry(bPillar, 12, 0.022, 8, false), bodyDark));

        const cPillar = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.60, -0.44, -0.52),
          new THREE.Vector3(side * 0.63, 0.16, -0.52),
          new THREE.Vector3(side * 0.42, 0.74, -0.52)
        ]);
        md.add(new THREE.Mesh(new THREE.TubeGeometry(cPillar, 12, 0.024, 8, false), bodyDark));

        [0.26, -0.42].forEach((hz) => {
          const handle = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.026, 0.095), alumMat);
          handle.position.set(side * 0.68, -0.18, hz);
          md.add(handle);
        });

        // Clean high-vis orange utility cheatline along lower fuselage contour
        const stripeCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.22, -0.18, 1.64),
          new THREE.Vector3(side * 0.58, -0.30, 0.94),
          new THREE.Vector3(side * 0.68, -0.30, 0.10),
          new THREE.Vector3(side * 0.58, -0.24, -0.62),
          new THREE.Vector3(side * 0.30, 0.04, -1.14)
        ]);
        md.add(new THREE.Mesh(new THREE.TubeGeometry(stripeCurve, 24, 0.02, 6, false), trimOrange));
      });

      // Signature MD 500E Rectangular Upper Aft Turbine Air Intake Box (right behind mast, Side View!)
      const intakeBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.56), bodySlate);
      intakeBox.position.set(0, 0.84, -0.52);
      intakeBox.rotation.x = 0.12;
      intakeBox.castShadow = true;
      md.add(intakeBox);

      [-0.215, 0.215].forEach((ix) => {
        const vent = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.10, 0.26), darkSteel);
        vent.position.set(ix, 0.85, -0.54);
        md.add(vent);
      });

      // Recessed Allison 250 turbine exhaust pipe at rear of teardrop clamshell (z = -1.36)
      const exhaustPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.135, 0.26, 14), exhaustMat);
      exhaustPipe.rotation.x = Math.PI / 2 + 0.16;
      exhaustPipe.position.set(0, 0.22, -1.38);
      md.add(exhaustPipe);

      // 2. COMPACT LOW-PROFILE 5-BLADE MAIN ROTOR & CIRCULAR DOMED BEANIE HUB (y = +1.18!)
      const mdMastCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.20, 0.16, 16), bodySlate);
      mdMastCollar.position.set(0, 0.92, 0.05);
      md.add(mdMastCollar);

      const mdShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.22, 12), alumMat);
      mdShaft.position.set(0, 1.06, 0.05);
      md.add(mdShaft);

      const mdMainRotor = new THREE.Group();
      mdMainRotor.position.set(0, 1.18, 0.05);

      // Iconic circular domed beanie rotor hub cap (matches all 4 blueprint views!)
      const beanie = new THREE.Mesh(new THREE.SphereGeometry(0.29, 20, 12), bodySlate);
      beanie.scale.set(1.0, 0.34, 1.0);
      beanie.position.y = 0.045;
      const hubRim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.065, 18), darkSteel);
      mdMainRotor.add(beanie, hubRim);

      const mdBlades = [];
      for (let i = 0; i < 5; i++) {
        const ang = (i * Math.PI * 2) / 5;
        const bladeHolder = new THREE.Group();
        bladeHolder.rotation.y = ang;
        bladeHolder.rotation.z = 0.022;

        // Blade root cuff & damper strap
        const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.052, 0.115), alumMat);
        cuff.position.set(0.30, 0, 0);
        bladeHolder.add(cuff);

        // Inner bendable stub
        const innerStub = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.026, 0.165), darkSteel);
        innerStub.position.set(0.96, 0, 0);
        innerStub.castShadow = true;
        bladeHolder.add(innerStub);

        // Outer breakaway blade section (4.02 m radius, slender high-aspect-ratio!)
        const outerGroup = new THREE.Group();
        outerGroup.position.set(1.54, 0, 0);
        const outerBlade = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.026, 0.165), darkSteel);
        outerBlade.position.set(1.24, 0, 0);
        outerBlade.castShadow = true;
        const tipYellow = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.029, 0.169), trimYellow);
        tipYellow.position.set(2.22, 0, 0);
        const tipWhite = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.029, 0.169), trimWhite);
        tipWhite.position.set(2.41, 0, 0);
        outerGroup.add(outerBlade, tipYellow, tipWhite);
        bladeHolder.add(outerGroup);

        mdMainRotor.add(bladeHolder);
        mdBlades.push({
          holder: bladeHolder,
          outerGroup,
          baseRotY: ang
        });
      }

      // 5-blade motion-blur rotor disc
      const mdBlurGeo = new THREE.CircleGeometry(4.02, 48);
      mdBlurGeo.rotateX(-Math.PI / 2);
      const mdBlurDisc = new THREE.Mesh(
        mdBlurGeo,
        new THREE.MeshBasicMaterial({
          map: createMD500RotorBlurTexture(),
          transparent: true,
          opacity: 0.48,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      mdBlurDisc.position.y = 0.05;
      mdMainRotor.add(mdBlurDisc);
      md.add(mdMainRotor);

      // 3. HIGH-MOUNTED TAPERED TAILBOOM (y = +0.46) & 26° SWEPT T-TAIL WITH TWIN ENDPLATES!
      const boomStart = new THREE.Vector3(0, 0.44, -1.16);
      const boomEnd = new THREE.Vector3(0, 0.49, -3.96);
      const boomLen = boomStart.distanceTo(boomEnd);
      const boomMid = boomStart.clone().add(boomEnd).multiplyScalar(0.5);
      const boomDir = boomEnd.clone().sub(boomStart).normalize();

      const mdBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.21, boomLen, 18), bodyDark);
      mdBoom.position.copy(boomMid);
      mdBoom.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), boomDir);
      mdBoom.castShadow = true;
      md.add(mdBoom);

      // Orange accent band near tailboom rear
      const boomBand = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.108, 0.30, 16), trimOrange);
      boomBand.position.set(0, 0.48, -3.45);
      boomBand.quaternion.copy(mdBoom.quaternion);
      md.add(boomBand);

      // Sleek 26° Swept-Back Vertical Stabilizer + Crisp Tapered Lower Ventral Fin (matches Side View!)
      const mdVFinShape = new THREE.Shape();
      mdVFinShape.moveTo(0.04, -0.58);   // ventral fin bottom leading tip
      mdVFinShape.lineTo(0.18, -0.58);   // ventral fin bottom trailing tip
      mdVFinShape.lineTo(0.38, 0.04);    // tailboom trailing junction
      mdVFinShape.lineTo(0.84, 1.06);    // upper swept trailing top
      mdVFinShape.lineTo(0.56, 1.06);    // upper swept leading top
      mdVFinShape.lineTo(0.08, 0.06);    // tailboom leading junction
      mdVFinShape.lineTo(-0.04, -0.48);  // ventral fin leading edge
      const mdVFinGeo = new THREE.ExtrudeGeometry(mdVFinShape, {
        depth: 0.038,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.008,
        bevelSegments: 2
      });
      mdVFinGeo.rotateY(Math.PI / 2);
      const mdVFin = new THREE.Mesh(mdVFinGeo, bodySlate);
      mdVFin.position.set(-0.019, 0.46, -3.74);
      mdVFin.castShadow = true;
      md.add(mdVFin);

      // High-Mounted T-Tail Horizontal Stabilizer (1.56 m span perched at top of vertical fin -> y = +1.46!)
      const mdHStab = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.036, 0.28), bodySlate);
      mdHStab.position.set(0, 1.46, -4.44);
      mdHStab.castShadow = true;
      md.add(mdHStab);

      // Iconic Twin Canted Endplate Tip Fins (swept at matching 26°, clearly visible above rotor in Front View!)
      [-0.79, 0.79].forEach((ex) => {
        const endShape = new THREE.Shape();
        endShape.moveTo(-0.14, -0.16);
        endShape.lineTo(0.12, -0.16);
        endShape.lineTo(0.30, 0.28);
        endShape.lineTo(0.04, 0.28);
        const endGeo = new THREE.ExtrudeGeometry(endShape, {
          depth: 0.026,
          bevelEnabled: true,
          bevelThickness: 0.006,
          bevelSize: 0.006,
          bevelSegments: 2
        });
        endGeo.rotateY(Math.PI / 2);
        const tipFin = new THREE.Mesh(endGeo, bodyDark);
        tipFin.position.set(ex - 0.013, 1.46, -4.44);
        tipFin.castShadow = true;
        md.add(tipFin);

        const tipAccent = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.05, 0.26), trimOrange);
        tipAccent.position.set(ex, 1.66, -4.59);
        md.add(tipAccent);
      });

      // Prominent 2-Blade Tail Rotor (1.42 m dia) on PORT (+X) side of tailboom/fin junction!
      const mdTailBox = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.082, 0.22, 10), alumMat);
      mdTailBox.rotation.z = Math.PI / 2;
      mdTailBox.position.set(0.12, 0.48, -3.96);
      md.add(mdTailBox);

      const mdTailRotor = new THREE.Group();
      mdTailRotor.position.set(0.25, 0.48, -3.96);
      const mdTrBlade = new THREE.Mesh(new THREE.BoxGeometry(0.022, 1.42, 0.095), darkSteel);
      const mdTrTipA = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.18, 0.098), trimYellow);
      mdTrTipA.position.y = 0.61;
      const mdTrTipB = mdTrTipA.clone();
      mdTrTipB.position.y = -0.61;
      const mdTrHub = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.095, 10), alumMat);
      mdTrHub.rotation.z = Math.PI / 2;
      mdTailRotor.add(mdTrBlade, mdTrTipA, mdTrTipB, mdTrHub);
      md.add(mdTailRotor);

      // 4. COMPACT HIGH-SKID LANDING GEAR: EXACT SIDE & FRONT BLUEPRINT STANCE!
      [-0.84, 0.84].forEach((sx) => {
        const mdSkidCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(sx, -1.16, -0.82),
          new THREE.Vector3(sx, -1.16, 0.15),
          new THREE.Vector3(sx, -1.16, 1.05),
          new THREE.Vector3(sx, -1.07, 1.32),
          new THREE.Vector3(sx, -0.84, 1.54) // tight curved upturned MD 500 toe stopping cleanly behind nose tip!
        ]);
        const mdSkid = new THREE.Mesh(new THREE.TubeGeometry(mdSkidCurve, 24, 0.048, 10, false), darkSteel);
        mdSkid.castShadow = true;
        md.add(mdSkid);

        // Front & Rear Parallel Aft-Swept Tubular Struts + Upper Fuselage Fairing Boots!
        const strutPairs = [
          [new THREE.Vector3(Math.sign(sx) * 0.38, -0.54, 0.44), new THREE.Vector3(sx, -1.16, 0.26)],
          [new THREE.Vector3(Math.sign(sx) * 0.36, -0.48, -0.46), new THREE.Vector3(sx, -1.16, -0.64)]
        ];
        strutPairs.forEach(([topP, botP]) => {
          const sLen = topP.distanceTo(botP);
          const sMid = topP.clone().add(botP).multiplyScalar(0.5);
          const sDir = botP.clone().sub(topP).normalize();
          const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, sLen, 10), bodySlate);
          strut.scale.set(0.84, 1.0, 1.38);
          strut.position.copy(sMid);
          strut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), sDir);
          strut.castShadow = true;
          md.add(strut);

          // Rubberized fuselage entry boot cuff
          const boot = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), darkSteel);
          boot.scale.set(0.9, 0.7, 1.35);
          boot.position.copy(topP);
          md.add(boot);
        });

        // Skid boarding step bar
        const stepBar = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.72, 8), alumMat);
        stepBar.rotation.x = Math.PI / 2;
        stepBar.position.set(Math.sign(sx) * 0.74, -0.92, -0.18);
        md.add(stepBar);
      });

      this.models.md500 = {
        group: md,
        mainRotor: mdMainRotor,
        rotorBlurDisc: mdBlurDisc,
        tailRotor: mdTailRotor,
        bladeAssemblies: mdBlades,
        strobePos: new THREE.Vector3(0, 0.58, -3.25),
        beaconPos: new THREE.Vector3(0, 1.56, -4.44),
        searchPos: new THREE.Vector3(0, -0.16, 1.68)
      };

      // Replace procedural MD500 with user's high-detail Eurocopter Sparrow (assets/sparrow.glb)
      this._loadSparrowModel(md, mdBlurDisc);
    }

    /**
     * Faithful 1:1 Scale AH-6M / MH-6 Little Bird modeled directly from the 5-view 1:72 blueprint:
     * - Overall Height: 2.46 m (8 ft 1 in) -> skids bottom y = -1.16 to rotor hub top y = +1.30
     * - Main Rotor Diameter: 8.05 m (26 ft 5 in) -> 5 blades, radius 4.025 m
     * - Overall Length (rotor tip to tail): 7.77 m (25 ft 6 in)
     * - Skid Track: 1.70 m (5 ft 7 in) -> x = ±0.85 m
     * - Weapons Plank Span: 2.80 m -> twin M134 6-barrel miniguns + twin M260 7-tube Hydra rocket pods
     * - Classic blunt rounded OH-6/AH-6 egg nose (NOT pointed!), dual nose optical ports, lower chin
     *   FLIR/EO turret, tactical matte-satin Night Stalker black livery, angled upper engine doghouse,
     *   sloped tapered tailboom, sleek swept T-tail with curved ventral tail-skid stinger & port 2-blade TR
     */
    _buildLittleBirdAirframe() {
      const lb = new THREE.Group();
      lb.visible = false;
      this.littleBirdGroup = lb;
      this.bodyTiltGroup.add(lb);

      // 160th SOAR "Night Stalker" Tactical Matte-Satin Black + Flat Gunmetal Hardware
      const bodyMatte = new THREE.MeshPhysicalMaterial({
        color: 0x1b2028,
        roughness: 0.52,
        metalness: 0.34,
        clearcoat: 0.22,
        clearcoatRoughness: 0.45
      });
      const bodyCharcoal = new THREE.MeshStandardMaterial({
        color: 0x2b323d,
        roughness: 0.48,
        metalness: 0.45
      });
      const weaponSteel = new THREE.MeshStandardMaterial({
        color: 0x14181f,
        roughness: 0.36,
        metalness: 0.78
      });
      const alumMat = new THREE.MeshStandardMaterial({
        color: 0x7c8a99,
        roughness: 0.32,
        metalness: 0.85
      });
      const tipWhite = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.35,
        metalness: 0.1
      });
      const lensMat = new THREE.MeshPhysicalMaterial({
        color: 0x0a1929,
        roughness: 0.04,
        metalness: 0.3,
        clearcoat: 1.0
      });
      const extGlassMat = new THREE.MeshPhysicalMaterial({
        color: 0x070d14,
        roughness: 0.05,
        metalness: 0.16,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        envMapIntensity: 1.7
      });
      const intGlassMat = new THREE.MeshPhysicalMaterial({
        color: 0x1e3a52,
        roughness: 0.03,
        metalness: 0.06,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide
      });

      // Exact 1:1 AH-6 Little Bird rounded-nose egg stations [z, yTop, yBot, halfWidth, yMidOffset]
      // Traced pixel-for-pixel from Right Side, Front, & Top 1:1 orthographic blueprint overlay!
      const hullStations = [
        [1.58, 0.04, -0.04, 0.04, 0.0],     // Blunt rounded OH-6/AH-6 bubble nose tip
        [1.52, 0.24, -0.22, 0.28, 0.0],     // Steep rounded dome nose curve
        [1.38, 0.44, -0.37, 0.46, 0.0],
        [1.16, 0.62, -0.47, 0.57, 0.0],     // Steep convex wraparound windshield
        [0.88, 0.76, -0.53, 0.64, 0.0],
        [0.54, 0.84, -0.56, 0.67, 0.0],     // Forward cabin crown
        [0.18, 0.86, -0.57, 0.68, 0.0],     // Peak cabin roof & max width (1.36m)
        [-0.22, 0.84, -0.57, 0.67, 0.0],    // Rear passenger door station
        [-0.64, 0.79, -0.54, 0.63, 0.01],   // Deep full aft cabin underside (matches blueprint!)
        [-1.06, 0.71, -0.45, 0.55, 0.03],   // Rounded lower aft clamshell curve
        [-1.44, 0.62, -0.29, 0.42, 0.06],   // Rear clamshell engine bay taper
        [-1.74, 0.54, -0.10, 0.24, 0.08],   // Aft exhaust bulkhead (exact blueprint z = -1.76!)
        [-1.92, 0.50, 0.14, 0.14, 0.06]     // Seamless blend into tailboom root
      ];

      // Outward-facing CCW superellipse loft builder
      const buildLoft = (stations, radialSegs, aStart, aEnd, inset = 0) => {
        const positions = [];
        const indices = [];
        const rows = stations.length;
        const cols = radialSegs + 1;

        for (let r = 0; r < rows; r++) {
          const [z, yTop, yBot, hw, yOff] = stations[r];
          const cy = (yTop + yBot) * 0.5 + yOff;
          const ryTop = Math.max(0.01, yTop - cy);
          const ryBot = Math.max(0.01, cy - yBot);
          const w = Math.max(0.01, hw + inset);

          for (let c = 0; c < cols; c++) {
            const u = c / radialSegs;
            const ang = aStart + u * (aEnd - aStart);
            const sinA = Math.sin(ang);
            const cosA = Math.cos(ang);
            const x = Math.sign(sinA) * Math.pow(Math.abs(sinA), 0.86) * w;
            const ry = cosA >= 0 ? ryTop + inset : ryBot + inset;
            const y = cy + Math.sign(cosA) * Math.pow(Math.abs(cosA), 0.88) * ry;
            positions.push(x, y, z);
          }
        }
        for (let r = 0; r < rows - 1; r++) {
          for (let c = 0; c < radialSegs; c++) {
            const a = r * cols + c;
            const b = (r + 1) * cols + c;
            const d = (r + 1) * cols + (c + 1);
            const e = r * cols + (c + 1);
            indices.push(a, e, b, b, e, d);
          }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        return geo;
      };

      // 1a. Solid Aft Egg & Clamshell Engine Bay (z = -0.20 .. -1.50)
      const aftHull = new THREE.Mesh(buildLoft(hullStations.slice(7), 32, 0, Math.PI * 2, 0), bodyMatte);
      aftHull.castShadow = true;
      aftHull.receiveShadow = true;
      lb.add(aftHull);

      // 1b. Solid Lower Belly, Rounded Nose Chin & Lower Door Skins
      const bellyHull = new THREE.Mesh(
        buildLoft(hullStations.slice(0, 8), 24, Math.PI * 0.44, Math.PI * 1.56, 0),
        bodyMatte
      );
      bellyHull.castShadow = true;
      bellyHull.receiveShadow = true;
      lb.add(bellyHull);

      const noseCap = new THREE.Mesh(buildLoft(hullStations.slice(0, 2), 24, 0, Math.PI * 2, 0.002), bodyMatte);
      noseCap.castShadow = true;
      lb.add(noseCap);

      const roofHull = new THREE.Mesh(
        buildLoft(hullStations.slice(5, 8), 16, -Math.PI * 0.28, Math.PI * 0.28, 0.003),
        bodyMatte
      );
      roofHull.castShadow = true;
      lb.add(roofHull);

      // 1c. Glossy Smoked Exterior Wraparound Windshield + Solid Mid-Cabin Shell (hides in Cockpit View!)
      this.lbExtWindshield = new THREE.Group();
      lb.add(this.lbExtWindshield);
      this.lbExtWindshield.add(
        new THREE.Mesh(buildLoft(hullStations.slice(1, 6), 24, -Math.PI * 0.44, Math.PI * 0.44, 0.004), extGlassMat),
        new THREE.Mesh(buildLoft(hullStations.slice(5, 8), 28, 0, Math.PI * 2, -0.002), bodyMatte)
      );

      this.lbIntWindshield = new THREE.Mesh(
        buildLoft(hullStations.slice(1, 7), 20, -Math.PI * 0.44, Math.PI * 0.44, -0.004),
        intGlassMat
      );
      this.lbIntWindshield.visible = false;
      lb.add(this.lbIntWindshield);

      // Center windshield mullion + dual stacked nose optical ports (visible in Front View!)
      const bowCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.22, 1.52),
        new THREE.Vector3(0, 0.14, 1.54),
        new THREE.Vector3(0, 0.52, 1.24),
        new THREE.Vector3(0, 0.83, 0.56)
      ]);
      lb.add(new THREE.Mesh(new THREE.TubeGeometry(bowCurve, 18, 0.018, 8, false), bodyCharcoal));

      [0.06, -0.18].forEach((py) => {
        const portRing = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, 0.04, 14), bodyCharcoal);
        portRing.rotation.x = Math.PI / 2;
        portRing.position.set(0, py, 1.54);
        const portLens = new THREE.Mesh(new THREE.CircleGeometry(0.052, 12), lensMat);
        portLens.position.set(0, py, 1.562);
        lb.add(portRing, portLens);
      });

      // Signature AH-6 Lower Chin FLIR / EO Sensor Turret & Mount Bracket (Left/Right Side & Front Views!)
      const flirMount = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.10, 0.22), bodyCharcoal);
      flirMount.position.set(0, -0.34, 1.52);
      const flirBall = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.16, 14), weaponSteel);
      flirBall.position.set(0, -0.45, 1.58);
      const flirLens = new THREE.Mesh(new THREE.CircleGeometry(0.062, 12), lensMat);
      flirLens.position.set(0, -0.45, 1.662);
      lb.add(flirMount, flirBall, flirLens);

      // 1d. Large Rounded Teardrop Front Door Windows & Tall Rear Cabin Windows (exact Left/Right Side Views!)
      [-1, 1].forEach((side) => {
        const frontDoorWin = new THREE.Mesh(
          buildLoft(
            [
              [1.06, 0.62, -0.22, 0.60, 0.0],
              [0.64, 0.74, -0.22, 0.665, 0.0],
              [0.24, 0.76, -0.22, 0.68, 0.0]
            ],
            10,
            side > 0 ? Math.PI * 0.22 : -Math.PI * 0.58,
            side > 0 ? Math.PI * 0.58 : -Math.PI * 0.22,
            0.007
          ),
          extGlassMat
        );
        this.lbExtWindshield.add(frontDoorWin);

        const rearDoorWin = new THREE.Mesh(
          buildLoft(
            [
              [0.10, 0.74, -0.22, 0.68, 0.0],
              [-0.18, 0.72, -0.22, 0.665, 0.01],
              [-0.46, 0.66, -0.22, 0.62, 0.02]
            ],
            10,
            side > 0 ? Math.PI * 0.22 : -Math.PI * 0.58,
            side > 0 ? Math.PI * 0.58 : -Math.PI * 0.22,
            0.007
          ),
          extGlassMat
        );
        lb.add(rearDoorWin);

        // Crisp B-pillar & C-pillar door dividers
        const bPillar = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.65, -0.48, 0.17),
          new THREE.Vector3(side * 0.685, 0.14, 0.17),
          new THREE.Vector3(side * 0.45, 0.78, 0.17)
        ]);
        lb.add(new THREE.Mesh(new THREE.TubeGeometry(bPillar, 12, 0.024, 8, false), bodyMatte));

        const cPillar = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.59, -0.44, -0.52),
          new THREE.Vector3(side * 0.62, 0.16, -0.52),
          new THREE.Vector3(side * 0.41, 0.73, -0.52)
        ]);
        lb.add(new THREE.Mesh(new THREE.TubeGeometry(cPillar, 12, 0.024, 8, false), bodyMatte));
      });

      // 1e. Angled Upper Turbine Engine Doghouse Cowling & Dorsal Air Scoop (1:1 Side View!)
      const dogShape = new THREE.Shape();
      // Shape x maps to -Z after rotateY(Math.PI/2) -> +x = AFT
      dogShape.moveTo(0.06, 0.74);
      dogShape.lineTo(1.26, 0.56);
      dogShape.lineTo(1.32, 0.82);
      dogShape.lineTo(0.14, 0.90);
      const dogGeo = new THREE.ExtrudeGeometry(dogShape, {
        depth: 0.44,
        bevelEnabled: true,
        bevelThickness: 0.025,
        bevelSize: 0.02,
        bevelSegments: 2
      });
      dogGeo.rotateY(Math.PI / 2);
      const doghouse = new THREE.Mesh(dogGeo, bodyCharcoal);
      doghouse.position.set(-0.22, 0, 0);
      doghouse.castShadow = true;
      lb.add(doghouse);

      // Small dorsal antenna/scoop fin right behind doghouse (exact blueprint z = -1.68!)
      const dorsalFin = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.15, 0.18), bodyCharcoal);
      dorsalFin.position.set(0, 0.62, -1.68);
      dorsalFin.rotation.x = 0.25;
      lb.add(dorsalFin);

      // Black Hole IR-Suppressed Turbine Exhaust Nozzle at rear of teardrop pod (z = -1.78)
      const lbExhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.14, 0.24, 14), weaponSteel);
      lbExhaust.rotation.x = Math.PI / 2 + 0.12;
      lbExhaust.position.set(0, 0.04, -1.78);
      lb.add(lbExhaust);

      // 2. AH-6 TACTICAL WEAPONS PLANK + M134 MINIGUNS + 7-TUBE HYDRA ROCKET PODS (1:1 Blueprint Aligned!)
      const plank = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.058, 0.24), bodyCharcoal);
      plank.position.set(0, -0.34, -0.02);
      plank.castShadow = true;
      lb.add(plank);

      [-1, 1].forEach((side) => {
        // Inner station (x = ±0.96): M134 6-Barrel Minigun Pod!
        const mgX = side * 0.96;
        const mgPylon = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.12, 0.22), bodyCharcoal);
        mgPylon.position.set(mgX, -0.39, -0.02);
        const mgBody = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.075, 0.52, 12), weaponSteel);
        mgBody.rotation.x = Math.PI / 2;
        mgBody.position.set(mgX, -0.45, 0.02);
        const mgBarrelCluster = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.66, 10), weaponSteel);
        mgBarrelCluster.rotation.x = Math.PI / 2;
        mgBarrelCluster.position.set(mgX, -0.45, 0.54);
        const mgClamp = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.045, 10), alumMat);
        mgClamp.rotation.x = Math.PI / 2;
        mgClamp.position.set(mgX, -0.45, 0.76);
        lb.add(mgPylon, mgBody, mgBarrelCluster, mgClamp);

        // Outer station (x = ±1.20): Compact M260 7-Tube Hydra Rocket Pod!
        const rkX = side * 1.20;
        const rkPylon = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.12, 0.22), bodyCharcoal);
        rkPylon.position.set(rkX, -0.39, -0.02);
        const rkTube = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.96, 16), bodyCharcoal);
        rkTube.rotation.x = Math.PI / 2;
        rkTube.position.set(rkX, -0.46, 0.08);
        rkTube.castShadow = true;
        const rkFace = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 14), weaponSteel);
        rkFace.rotation.x = Math.PI / 2;
        rkFace.position.set(rkX, -0.46, 0.56);
        lb.add(rkPylon, rkTube, rkFace);
      });

      // 3. EXACT 1:1 5-BLADE MAIN ROTOR (Dia 8.05 m = radius 4.025 m, Low-Slung Hub y = +1.08!)
      const lbMastCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.20, 0.12, 16), bodyCharcoal);
      lbMastCollar.position.set(0, 0.90, -0.02);
      const lbShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.16, 12), alumMat);
      lbShaft.position.set(0, 1.00, -0.02);
      lb.add(lbMastCollar, lbShaft);

      const lbMainRotor = new THREE.Group();
      lbMainRotor.position.set(0, 1.08, -0.02);

      // Compact domed AH-6 rotor hub cap (top at y = +1.30 -> exact 2.46 m overall height!)
      const lbBeanie = new THREE.Mesh(new THREE.SphereGeometry(0.25, 20, 12), bodyCharcoal);
      lbBeanie.scale.set(1.0, 0.34, 1.0);
      lbBeanie.position.y = 0.04;
      const lbHubPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.07, 18), weaponSteel);
      lbMainRotor.add(lbBeanie, lbHubPlate);

      const lbBlades = [];
      for (let i = 0; i < 5; i++) {
        const ang = (i * Math.PI * 2) / 5;
        const bladeHolder = new THREE.Group();
        bladeHolder.rotation.y = ang;
        bladeHolder.rotation.z = 0.02;

        const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.05, 0.115), alumMat);
        cuff.position.set(0.28, 0, 0);
        bladeHolder.add(cuff);

        const innerStub = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.026, 0.17), weaponSteel);
        innerStub.position.set(0.95, 0, 0);
        innerStub.castShadow = true;
        bladeHolder.add(innerStub);

        const outerGroup = new THREE.Group();
        outerGroup.position.set(1.54, 0, 0);
        const outerBlade = new THREE.Mesh(new THREE.BoxGeometry(2.485, 0.026, 0.17), weaponSteel);
        outerBlade.position.set(1.242, 0, 0);
        outerBlade.castShadow = true;
        const tipMark = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.029, 0.174), tipWhite);
        tipMark.position.set(2.32, 0, 0);
        outerGroup.add(outerBlade, tipMark);
        bladeHolder.add(outerGroup);

        lbMainRotor.add(bladeHolder);
        lbBlades.push({
          holder: bladeHolder,
          outerGroup,
          baseRotY: ang
        });
      }

      const lbBlurGeo = new THREE.CircleGeometry(4.025, 48);
      lbBlurGeo.rotateX(-Math.PI / 2);
      const lbBlurDisc = new THREE.Mesh(
        lbBlurGeo,
        new THREE.MeshBasicMaterial({
          map: createMD500RotorBlurTexture(),
          transparent: true,
          opacity: 0.45,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      lbBlurDisc.position.y = 0.05;
      lbMainRotor.add(lbBlurDisc);
      lb.add(lbMainRotor);

      // 4. SLIGHTLY DOWN-SLOPED TAPERED TAILBOOM & CLASSIC AH-6 T-TAIL (1:1 Aligned to z = -4.52!)
      const boomStart = new THREE.Vector3(0, 0.44, -1.52);
      const boomEnd = new THREE.Vector3(0, 0.28, -4.52);
      const boomLen = boomStart.distanceTo(boomEnd);
      const boomMid = boomStart.clone().add(boomEnd).multiplyScalar(0.5);
      const boomDir = boomEnd.clone().sub(boomStart).normalize();

      const lbBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.19, boomLen, 18), bodyMatte);
      lbBoom.position.copy(boomMid);
      lbBoom.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), boomDir);
      lbBoom.castShadow = true;
      lb.add(lbBoom);

      // Swept-back AH-6 vertical stabilizer + ventral fin (1:1 aligned to Side View!)
      const lbVFinShape = new THREE.Shape();
      lbVFinShape.moveTo(0.02, -0.58);
      lbVFinShape.lineTo(0.16, -0.58);
      lbVFinShape.lineTo(0.36, 0.04);
      lbVFinShape.lineTo(0.80, 0.96);
      lbVFinShape.lineTo(0.54, 0.96);
      lbVFinShape.lineTo(0.08, 0.06);
      lbVFinShape.lineTo(-0.04, -0.48);
      const lbVFinGeo = new THREE.ExtrudeGeometry(lbVFinShape, {
        depth: 0.038,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.008,
        bevelSegments: 2
      });
      lbVFinGeo.rotateY(Math.PI / 2);
      const lbVFin = new THREE.Mesh(lbVFinGeo, bodyCharcoal);
      lbVFin.position.set(-0.019, 0.28, -4.30);
      lbVFin.castShadow = true;
      lb.add(lbVFin);

      // Curved bottom tail-skid stinger wire (1:1 aligned!)
      const stingerCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.28, -4.42),
        new THREE.Vector3(0, -0.42, -4.48),
        new THREE.Vector3(0, -0.44, -4.60)
      ]);
      lb.add(new THREE.Mesh(new THREE.TubeGeometry(stingerCurve, 10, 0.012, 6, false), alumMat));

      // Sleek Tapered AH-6 T-Tail Horizontal Stabilizer (compact tip caps, 1:1 aligned!)
      const lbHStab = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.036, 0.25), bodyCharcoal);
      lbHStab.position.set(0, 1.22, -4.96);
      lbHStab.castShadow = true;
      lb.add(lbHStab);

      [-0.63, 0.63].forEach((ex) => {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.12, 0.27), bodyMatte);
        cap.position.set(ex, 1.22, -4.96);
        cap.rotation.x = -0.22;
        lb.add(cap);
      });

      // 2-Blade Tail Rotor on PORT (+X) side of tailboom/fin junction (1.40 m dia)
      const lbTailBox = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.22, 10), alumMat);
      lbTailBox.rotation.z = Math.PI / 2;
      lbTailBox.position.set(0.12, 0.28, -4.52);
      lb.add(lbTailBox);

      const lbTailRotor = new THREE.Group();
      lbTailRotor.position.set(0.24, 0.28, -4.52);
      const lbTrBlade = new THREE.Mesh(new THREE.BoxGeometry(0.022, 1.40, 0.092), weaponSteel);
      const lbTrTipA = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.16, 0.096), tipWhite);
      lbTrTipA.position.y = 0.61;
      const lbTrTipB = lbTrTipA.clone();
      lbTrTipB.position.y = -0.61;
      const lbTrHub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.09, 10), alumMat);
      lbTrHub.rotation.z = Math.PI / 2;
      lbTailRotor.add(lbTrBlade, lbTrTipA, lbTrTipB, lbTrHub);
      lb.add(lbTailRotor);

      // 5. EXACT 1:1 HIGH-SKID LANDING GEAR (Skid Track = 1.70 m -> x = ±0.85 m, y = -1.16!)
      [-0.85, 0.85].forEach((sx) => {
        const lbSkidCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(sx, -1.16, -1.04),
          new THREE.Vector3(sx, -1.16, 0.18),
          new THREE.Vector3(sx, -1.16, 1.18),
          new THREE.Vector3(sx, -1.09, 1.44),
          new THREE.Vector3(sx, -0.94, 1.62) // exact blueprint curved upturned AH-6 skid toe!
        ]);
        const lbSkid = new THREE.Mesh(new THREE.TubeGeometry(lbSkidCurve, 24, 0.044, 10, false), weaponSteel);
        lbSkid.castShadow = true;
        lb.add(lbSkid);

        const strutPairs = [
          [new THREE.Vector3(Math.sign(sx) * 0.38, -0.52, 0.42), new THREE.Vector3(sx, -1.16, 0.24)],
          [new THREE.Vector3(Math.sign(sx) * 0.36, -0.48, -0.64), new THREE.Vector3(sx, -1.16, -0.82)]
        ];
        strutPairs.forEach(([topP, botP]) => {
          const sLen = topP.distanceTo(botP);
          const sMid = topP.clone().add(botP).multiplyScalar(0.5);
          const sDir = botP.clone().sub(topP).normalize();
          const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.04, sLen, 10), bodyCharcoal);
          strut.scale.set(0.84, 1.0, 1.38);
          strut.position.copy(sMid);
          strut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), sDir);
          strut.castShadow = true;
          lb.add(strut);

          const boot = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), weaponSteel);
          boot.scale.set(0.9, 0.7, 1.35);
          boot.position.copy(topP);
          lb.add(boot);
        });
      });

      // True 1:1 real-world scale relative to R22 baseline (8.30m rotor / 7.50m fuselage -> 1.031x)
      // Locked to ground contact plane y = -1.22 so skids stay flush on the helipad!
      const lbScale = 1.031;
      lb.scale.setScalar(lbScale);
      lb.position.y = -1.22 * (1 - lbScale);

      this.models.littlebird = {
        group: lb,
        mainRotor: lbMainRotor,
        rotorBlurDisc: lbBlurDisc,
        tailRotor: lbTailRotor,
        bladeAssemblies: lbBlades,
        strobePos: new THREE.Vector3(0, 0.42, -3.55),
        beaconPos: new THREE.Vector3(0, 1.32, -4.96),
        searchPos: new THREE.Vector3(0, -0.18, 1.56)
      };

      // Replace procedural Little Bird airframe with user's high-detail MH-6 model (assets/peregrine.glb)
      this._loadPeregrineModel(lb, lbBlurDisc);
    }

    /**
     * Sikorsky UH-60 Black Hawk (4-Blade Heavy Utility Helicopter)
     * Modeled 1:1 against the 3-view Sikorsky UH-60 orthographic technical drawing
     * (0.68x real-world scale: 10.38m fuselage, 11.12m rotor dia, wheels flush at y = -1.22).
     */
    _buildUH60Airframe() {
      const uh = new THREE.Group();
      uh.visible = false;
      this.bodyTiltGroup.add(uh);

      // Materials — authentic U.S. Army CARC Dark Tactical Olive-Charcoal finish
      const uhExt = new THREE.Group();
      uh.add(uhExt);
      this.uh60ExtGroup = uhExt;

      const bodyOlive = new THREE.MeshStandardMaterial({
        color: 0x22291f,
        roughness: 0.64,
        metalness: 0.14
      });
      const bodyDark = new THREE.MeshStandardMaterial({
        color: 0x141813,
        roughness: 0.70,
        metalness: 0.22
      });
      const noseBlack = new THREE.MeshStandardMaterial({
        color: 0x181c1a,
        roughness: 0.52,
        metalness: 0.18
      });
      const metalGrey = new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.38,
        metalness: 0.72
      });
      const titaniumMat = new THREE.MeshStandardMaterial({
        color: 0x475569,
        roughness: 0.34,
        metalness: 0.78
      });
      const tireRubber = new THREE.MeshStandardMaterial({
        color: 0x111315,
        roughness: 0.88,
        metalness: 0.06
      });
      const glassDark = new THREE.MeshPhysicalMaterial({
        color: 0x070d14,
        roughness: 0.06,
        metalness: 0.24,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.94
      });
      const bladeMat = new THREE.MeshStandardMaterial({
        color: 0x1b2024,
        roughness: 0.42,
        metalness: 0.25
      });
      const tipYellow = new THREE.MeshStandardMaterial({
        color: 0xeab308,
        roughness: 0.4,
        metalness: 0.1
      });
      const intakeDark = new THREE.MeshStandardMaterial({
        color: 0x090b0d,
        roughness: 0.9,
        metalness: 0.1
      });

      // Helper: Super-ellipse loft builder with outward-facing CCW winding
      const buildLoft = (stations, radSegs, mat) => {
        const positions = [];
        const indices = [];
        const n = stations.length;
        for (let i = 0; i < n; i++) {
          const st = stations[i];
          const p = st.p || 2.8; // boxy-rounded UH-60 cross-section
          for (let j = 0; j <= radSegs; j++) {
            const ang = (j / radSegs) * Math.PI * 2;
            const c = Math.cos(ang);
            const s = Math.sin(ang);
            const sx = Math.sign(c) * Math.pow(Math.abs(c), 2 / p) * st.rx;
            const ry = s >= 0 ? st.ryTop : st.ryBot;
            const sy = Math.sign(s) * Math.pow(Math.abs(s), 2 / p) * ry;
            positions.push(sx, st.yc + sy, st.z);
          }
        }
        const stride = radSegs + 1;
        for (let i = 0; i < n - 1; i++) {
          for (let j = 0; j < radSegs; j++) {
            const a = i * stride + j;
            const b = a + 1;
            const d = (i + 1) * stride + j;
            const e = d + 1;
            indices.push(a, d, e, a, e, b);
          }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        return mesh;
      };

      // =====================================================================
      // 1. MAIN FUSELAGE + TAPERED TAILBOOM LOFT (Nose z=+3.16 -> Tail z=-5.05)
      //    Cross-sections directly measured from UH-60 Side, Top & Front Views
      // =====================================================================
      const fuseStations = [
        { z: 3.16, yc: -0.68, rx: 0.04, ryTop: 0.04, ryBot: 0.04, p: 2.0 }, // Nose tip
        { z: 3.00, yc: -0.66, rx: 0.30, ryTop: 0.14, ryBot: 0.19, p: 2.2 }, // Nose radome forward
        { z: 2.70, yc: -0.60, rx: 0.56, ryTop: 0.24, ryBot: 0.29, p: 2.5 }, // Avionics nose mid
        { z: 2.34, yc: -0.55, rx: 0.72, ryTop: 0.28, ryBot: 0.38, p: 2.9 }, // Base of windshield (distinct step!)
        { z: 1.94, yc: -0.43, rx: 0.79, ryTop: 0.48, ryBot: 0.52, p: 3.2 }, // Mid windshield
        { z: 1.54, yc: -0.32, rx: 0.84, ryTop: 0.62, ryBot: 0.64, p: 3.6 }, // Top of windshield / cockpit header
        { z: 1.10, yc: -0.31, rx: 0.86, ryTop: 0.63, ryBot: 0.66, p: 3.8 }, // Cockpit doors
        { z: 0.45, yc: -0.31, rx: 0.88, ryTop: 0.63, ryBot: 0.66, p: 4.0 }, // Forward cabin
        { z: -0.45, yc: -0.31, rx: 0.88, ryTop: 0.63, ryBot: 0.66, p: 4.0 }, // Mid troop cabin
        { z: -1.25, yc: -0.31, rx: 0.86, ryTop: 0.61, ryBot: 0.65, p: 3.8 }, // Aft cabin
        { z: -1.88, yc: -0.33, rx: 0.72, ryTop: 0.54, ryBot: 0.61, p: 3.4 }, // Transition taper start
        { z: -2.55, yc: -0.39, rx: 0.44, ryTop: 0.40, ryBot: 0.51, p: 3.0 }, // Aft fuselage taper
        { z: -3.20, yc: -0.45, rx: 0.27, ryTop: 0.28, ryBot: 0.42, p: 2.8 }, // Tailboom root
        { z: -4.25, yc: -0.52, rx: 0.22, ryTop: 0.22, ryBot: 0.34, p: 2.6 }, // Mid tailboom
        { z: -5.25, yc: -0.58, rx: 0.18, ryTop: 0.19, ryBot: 0.28, p: 2.4 }, // Tail pylon base
        { z: -5.85, yc: -0.56, rx: 0.14, ryTop: 0.18, ryBot: 0.23, p: 2.2 }  // Aft tailcone cap
      ];
      uhExt.add(buildLoft(fuseStations, 24, bodyOlive));

      // Black anti-glare nose radome / avionics fairing cap (exact dark nose patch in Side View!)
      const noseCapStations = [
        { z: 3.17, yc: -0.68, rx: 0.04, ryTop: 0.04, ryBot: 0.04, p: 2.0 },
        { z: 3.00, yc: -0.66, rx: 0.31, ryTop: 0.15, ryBot: 0.19, p: 2.2 },
        { z: 2.66, yc: -0.61, rx: 0.58, ryTop: 0.24, ryBot: 0.28, p: 2.5 },
        { z: 2.46, yc: -0.61, rx: 0.60, ryTop: 0.22, ryBot: 0.26, p: 2.6 }
      ];
      uhExt.add(buildLoft(noseCapStations, 18, noseBlack));

      // =====================================================================
      // 2. UPPER TRANSMISSION DOGHOUSE & TWIN GE T700 ENGINE NACELLES
      // =====================================================================
      const doghouseStations = [
        { z: 1.28, yc: 0.28, rx: 0.48, ryTop: 0.08, ryBot: 0.04, p: 3.0 },
        { z: 0.80, yc: 0.35, rx: 0.60, ryTop: 0.21, ryBot: 0.10, p: 3.2 },
        { z: 0.20, yc: 0.39, rx: 0.66, ryTop: 0.27, ryBot: 0.12, p: 3.4 },
        { z: -0.60, yc: 0.40, rx: 0.66, ryTop: 0.28, ryBot: 0.12, p: 3.4 },
        { z: -1.42, yc: 0.36, rx: 0.58, ryTop: 0.24, ryBot: 0.12, p: 3.0 },
        { z: -2.18, yc: 0.24, rx: 0.40, ryTop: 0.15, ryBot: 0.10, p: 2.6 },
        { z: -2.80, yc: 0.04, rx: 0.22, ryTop: 0.08, ryBot: 0.08, p: 2.4 }
      ];
      uhExt.add(buildLoft(doghouseStations, 20, bodyOlive));

      // Twin side-by-side GE T700 Engine Nacelle Pods (iconic Front View twin round intakes!)
      [-0.50, 0.50].forEach((nx) => {
        const nac = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.23, 2.02, 16), bodyOlive);
        nac.rotation.x = Math.PI / 2;
        nac.position.set(nx, 0.47, -0.35);
        nac.castShadow = true;
        uh.add(nac);

        // Front circular engine air intake lip + dark compressor throat
        const lip = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.038, 10, 18), bodyDark);
        lip.position.set(nx, 0.47, 0.66);
        uh.add(lip);

        const throat = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 14), intakeDark);
        throat.rotation.x = Math.PI / 2;
        throat.position.set(nx, 0.47, 0.64);
        uh.add(throat);

        // Side-facing HIRSS / exhaust nozzle fairing at aft end of nacelle
        const exh = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.48, 14), titaniumMat);
        exh.rotation.z = Math.sign(nx) * -0.92;
        exh.rotation.x = 0.25;
        exh.position.set(nx + Math.sign(nx) * 0.13, 0.46, -1.18);
        uh.add(exh);

        const exhBore = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 12), intakeDark);
        exhBore.rotation.z = Math.sign(nx) * -0.92;
        exhBore.rotation.x = 0.25;
        exhBore.position.set(nx + Math.sign(nx) * 0.24, 0.50, -1.26);
        uh.add(exhBore);
      });

      // Top drive-shaft cover spine running flush down the tapered tailboom
      const spine = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 3.05), bodyDark);
      spine.position.set(0, -0.28, -3.72);
      spine.rotation.x = 0.055;
      uh.add(spine);

      // Detailed Dorsal Oil-Cooler & APU Exhaust Louver Grille (visible in Top View behind hub!)
      const coolerFrame = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.92), bodyDark);
      coolerFrame.position.set(0, 0.67, -1.02);
      uh.add(coolerFrame);
      for (let g = 0; g < 6; g++) {
        const louver = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.03, 0.07), metalGrey);
        louver.position.set(0, 0.70, -0.66 - g * 0.14);
        louver.rotation.x = 0.28;
        uh.add(louver);
      }

      // Upper & Lower Wire-Strike Protection System (WSPS) Cable Cutters + Twin Pitot Tubes
      const wspsTop = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 0.18), bodyDark);
      wspsTop.position.set(0, 0.36, 1.56);
      wspsTop.rotation.x = -0.35;
      uh.add(wspsTop);
      const wspsBot = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.16), bodyDark);
      wspsBot.position.set(0, -0.96, 1.98);
      wspsBot.rotation.x = 0.35;
      uh.add(wspsBot);
      [-0.42, 0.42].forEach((px) => {
        const pitot = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.36, 8), titaniumMat);
        pitot.rotation.x = Math.PI / 2;
        pitot.position.set(px, 0.32, 1.58);
        uh.add(pitot);
      });

      // Tactical VHF/UHF Blade Antennas + Side Tailboom FM Towel-Bar Antenna
      const antTop = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.34, 0.12), bodyDark);
      antTop.position.set(0, -0.05, -3.95);
      antTop.rotation.x = -0.35;
      uh.add(antTop);
      const antBot = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.30, 0.10), bodyDark);
      antBot.position.set(0, -1.02, -1.95);
      antBot.rotation.x = 0.32;
      uh.add(antBot);
      const towelBar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.18, 6), metalGrey);
      towelBar.rotation.x = Math.PI / 2;
      towelBar.position.set(0.28, -0.46, -3.85);
      uh.add(towelBar);
      [-3.30, -4.40].forEach((tz) => {
        const tbStand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.025, 0.03), bodyDark);
        tbStand.position.set(0.21, -0.46, tz);
        uh.add(tbStand);
      });

      // =====================================================================
      // 3. COCKPIT WINDSHIELDS, CHIN WINDOWS, SIDE DOORS & TROOP CABIN WINDOWS
      // =====================================================================
      // Raised armored cockpit windshield surround frame (eliminates any loft clipping!)
      const wsFrame = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.72, 0.14), bodyDark);
      wsFrame.position.set(0, -0.04, 1.98);
      wsFrame.rotation.x = -0.82;
      uhExt.add(wsFrame);

      // Dual sloped armored front windshield panes (proud of frame, crisp dark glass)
      [-0.34, 0.34].forEach((wx) => {
        const ws = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.58, 0.05), glassDark);
        ws.position.set(wx, -0.01, 2.04);
        ws.rotation.x = -0.82;
        ws.rotation.y = Math.sign(wx) * 0.10;
        uhExt.add(ws);

        // Upper overhead eyebrow window above each pilot
        const brow = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.04), glassDark);
        brow.position.set(wx, 0.25, 1.72);
        brow.rotation.x = -1.28;
        uhExt.add(brow);

        // Lower chin observation window below nose step
        const chinWin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.04), glassDark);
        chinWin.position.set(wx * 1.15, -0.50, 2.40);
        chinWin.rotation.x = -0.35;
        chinWin.rotation.y = Math.sign(wx) * 0.32;
        uhExt.add(chinWin);
      });
      // Center windshield armored mullion post + wiper blades
      const wsPost = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.16), bodyDark);
      wsPost.position.set(0, -0.03, 2.00);
      wsPost.rotation.x = -0.82;
      uhExt.add(wsPost);

      // Side cockpit doors, gunner windows, and twin sliding troop-door assemblies
      [-1, 1].forEach((s) => {
        const sx = s * 0.875;
        // Pilot/copilot door outline + large trapezoidal-look cockpit side window
        const pilotDoorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.86, 0.76), bodyDark);
        pilotDoorFrame.position.set(sx - s * 0.03, -0.26, 1.38);
        uh.add(pilotDoorFrame);
        const pilotDoorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.80, 0.70), bodyOlive);
        pilotDoorPanel.position.set(sx - s * 0.028, -0.26, 1.38);
        uh.add(pilotDoorPanel);
        const pWin = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.42, 0.56), glassDark);
        pWin.position.set(sx - s * 0.022, -0.05, 1.42);
        uh.add(pWin);

        // Gunner twin vertical narrow windows (distinctive UH-60 Side View detail!)
        [0.78, 0.60].forEach((gz) => {
          const gWin = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.42, 0.13), glassDark);
          gWin.position.set(sx, -0.06, gz);
          uh.add(gWin);
        });

        // Sliding troop cabin door panel + upper/lower guide rails + two large windows
        const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.96, 1.30), bodyDark);
        doorFrame.position.set(sx - s * 0.014, -0.28, -0.22);
        uh.add(doorFrame);
        const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.90, 1.24), bodyOlive);
        doorPanel.position.set(sx - s * 0.011, -0.28, -0.22);
        uh.add(doorPanel);
        // External aft door slide track rail
        const slideRail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.045, 1.55), bodyDark);
        slideRail.position.set(sx + s * 0.01, -0.28, -1.32);
        uh.add(slideRail);
        [0.08, -0.48].forEach((dz) => {
          const dWin = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.42, 0.42), glassDark);
          dWin.position.set(sx, -0.08, dz);
          uh.add(dWin);
        });
      });

      // =====================================================================
      // 4. SWEPT VERTICAL TAIL FIN (PYLON) & ALL-MOVING HORIZONTAL STABILATOR
      // =====================================================================
      // Extruded 42°-swept UH-60 tail pylon matching exact Side View profile
      const finShape = new THREE.Shape();
      finShape.moveTo(-5.25, -0.78);
      finShape.lineTo(-5.98, -0.74);
      finShape.lineTo(-7.12, 1.02);
      finShape.lineTo(-6.68, 1.12);
      finShape.lineTo(-5.22, -0.34);
      finShape.closePath();

      const finGeo = new THREE.ExtrudeGeometry(finShape, {
        depth: 0.22,
        bevelEnabled: true,
        bevelThickness: 0.03,
        bevelSize: 0.025,
        bevelSegments: 2
      });
      // Map shape X->Z, Y->Y, extrude Z->X centered
      finGeo.rotateY(-Math.PI / 2);
      finGeo.translate(0.11, 0, 0);
      const tailFin = new THREE.Mesh(finGeo, bodyOlive);
      tailFin.castShadow = true;
      uh.add(tailFin);

      // Tail rotor gearbox fairing pod at top of pylon
      const tailGb = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 10), bodyDark);
      tailGb.scale.set(0.9, 0.85, 1.35);
      tailGb.position.set(0.06, 1.06, -6.92);
      uh.add(tailGb);

      // Low-mounted All-Moving Horizontal Stabilator (span 2.88m, swept leading edge!)
      const stabShape = new THREE.Shape();
      stabShape.moveTo(0, 0.36);
      stabShape.lineTo(1.44, 0.14);
      stabShape.lineTo(1.44, -0.24);
      stabShape.lineTo(0, -0.34);
      stabShape.lineTo(-1.44, -0.24);
      stabShape.lineTo(-1.44, 0.14);
      stabShape.closePath();

      const stabGeo = new THREE.ExtrudeGeometry(stabShape, {
        depth: 0.065,
        bevelEnabled: true,
        bevelThickness: 0.015,
        bevelSize: 0.015,
        bevelSegments: 2
      });
      stabGeo.rotateX(Math.PI / 2);
      const stabilator = new THREE.Mesh(stabGeo, bodyOlive);
      stabilator.position.set(0, -0.28, -6.28);
      stabilator.rotation.x = 0.08; // authentic UH-60 parked stabilator incidence!
      stabilator.castShadow = true;
      uh.add(stabilator);

      // =====================================================================
      // 5. LANDING GEAR — MAIN KNEELING WHEELS + TRAILING-ARM TAIL WHEEL
      //    All tire bottoms sit flush at y = -1.22 (exact helipad contact!)
      // =====================================================================
      [-1, 1].forEach((s) => {
        const wheelX = s * 0.88;
        const wheelY = -0.94; // radius 0.28 -> bottom = -1.22
        const wheelZ = 0.88;

        // Heavy tire
        const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 20), tireRubber);
        tire.rotation.z = Math.PI / 2;
        tire.position.set(wheelX, wheelY, wheelZ);
        tire.castShadow = true;
        uh.add(tire);

        // Alloy wheel hubcap + brake caliper housing
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.195, 14), metalGrey);
        hub.rotation.z = Math.PI / 2;
        hub.position.set(wheelX, wheelY, wheelZ);
        uh.add(hub);

        // Lower fuselage gear sponson fairing blister
        const sponson = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.72), bodyOlive);
        sponson.position.set(s * 0.82, -0.78, 0.92);
        uh.add(sponson);

        // Swept main landing gear shock strut (from fuselage sponson to wheel axle)
        const topP = new THREE.Vector3(s * 0.78, -0.58, 0.64);
        const botP = new THREE.Vector3(wheelX - s * 0.06, wheelY, wheelZ);
        const sLen = topP.distanceTo(botP);
        const sMid = topP.clone().add(botP).multiplyScalar(0.5);
        const sDir = botP.clone().sub(topP).normalize();
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, sLen, 10), bodyDark);
        strut.position.copy(sMid);
        strut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), sDir);
        strut.castShadow = true;
        uh.add(strut);

        // Diagonal drag brace strut
        const dragTop = new THREE.Vector3(s * 0.72, -0.84, 1.44);
        const dLen = dragTop.distanceTo(botP);
        const dMid = dragTop.clone().add(botP).multiplyScalar(0.5);
        const dDir = botP.clone().sub(dragTop).normalize();
        const drag = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, dLen, 8), metalGrey);
        drag.position.copy(dMid);
        drag.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dDir);
        uh.add(drag);
      });

      // Rear Tail Wheel (bottom = -1.22, center y = -1.08, z = -5.15)
      const twPos = new THREE.Vector3(0, -1.08, -5.15);
      const tailTire = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.11, 16), tireRubber);
      tailTire.rotation.z = Math.PI / 2;
      tailTire.position.copy(twPos);
      tailTire.castShadow = true;
      uh.add(tailTire);

      const tailHub = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.12, 12), metalGrey);
      tailHub.rotation.z = Math.PI / 2;
      tailHub.position.copy(twPos);
      uh.add(tailHub);

      const twTop = new THREE.Vector3(0, -0.74, -4.62);
      const twLen = twTop.distanceTo(twPos);
      const twMid = twTop.clone().add(twPos).multiplyScalar(0.5);
      const twDir = twPos.clone().sub(twTop).normalize();
      const twStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.03, twLen, 8), bodyDark);
      twStrut.position.copy(twMid);
      twStrut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), twDir);
      uh.add(twStrut);

      // =====================================================================
      // 6. 4-BLADE ARTICULATED MAIN ROTOR WITH ICONIC 20° SWEPT TIPS
      //    Hub at z = 0, y = +1.08, radius = 5.05m (calibrated 1:1 to blueprint!)
      // =====================================================================
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.135, 0.48, 14), metalGrey);
      mast.position.set(0, 0.86, 0.02);
      mast.rotation.x = 0.05; // 3° forward mast tilt
      uh.add(mast);

      // Swashplate collar & pitch control rods on mast
      const swash = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 16), titaniumMat);
      swash.position.set(0, 0.90, 0.02);
      swash.rotation.x = 0.05;
      uh.add(swash);

      const uhMainRotor = new THREE.Group();
      uhMainRotor.position.set(0, 1.08, 0.03);
      uhMainRotor.rotation.x = 0.05;
      uh.add(uhMainRotor);

      // Titanium rotor hub + bifilar vibration absorber cross-arm
      const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 0.13, 16), bodyDark);
      uhMainRotor.add(hubCap);
      const hubTop = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.09, 14), metalGrey);
      hubTop.position.y = 0.09;
      uhMainRotor.add(hubTop);
      const bifilarA = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.055, 0.12), titaniumMat);
      bifilarA.position.y = 0.11;
      const bifilarB = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.055, 0.76), titaniumMat);
      bifilarB.position.y = 0.11;
      uhMainRotor.add(bifilarA, bifilarB);

      const uhBlades = [];
      for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI) / 2 + Math.PI / 4;
        const arm = new THREE.Group();
        arm.rotation.y = ang;
        uhMainRotor.add(arm);

        const innerGroup = new THREE.Group();
        arm.add(innerGroup);
        // Root cuff + inner blade span
        const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.68), metalGrey);
        cuff.position.set(0, 0, 0.48);
        innerGroup.add(cuff);
        const innerBlade = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.034, 2.0), bladeMat);
        innerBlade.position.set(0, 0, 1.80);
        innerBlade.castShadow = true;
        innerGroup.add(innerBlade);

        const outerGroup = new THREE.Group();
        outerGroup.position.set(0, 0, 2.80);
        innerGroup.add(outerGroup);
        const outerBlade = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.032, 1.72), bladeMat);
        outerBlade.position.set(0, 0, 0.86);
        outerBlade.castShadow = true;
        outerGroup.add(outerBlade);

        // Iconic UH-60 20° swept-back blade tip!
        const sweptTip = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.03, 0.58), bladeMat);
        sweptTip.position.set(-0.10, 0, 1.94);
        sweptTip.rotation.y = -0.35; // 20° sweep aft
        outerGroup.add(sweptTip);

        const tipStripe = new THREE.Mesh(new THREE.BoxGeometry(0.305, 0.032, 0.10), tipYellow);
        tipStripe.position.set(-0.145, 0, 2.08);
        tipStripe.rotation.y = -0.35;
        outerGroup.add(tipStripe);

        uhBlades.push({ holder: arm, baseRotY: ang, innerGroup, outerGroup });
      }

      // Main rotor motion blur disc (radius 5.05m — bake -90° X into geometry so rotation=(0,0,0) is flat horizontal!)
      const uhBlurGeo = new THREE.CircleGeometry(5.05, 48);
      uhBlurGeo.rotateX(-Math.PI / 2);
      const uhBlurDisc = new THREE.Mesh(
        uhBlurGeo,
        new THREE.MeshBasicMaterial({
          map: createFleetRotorBlurTexture(4),
          transparent: true,
          opacity: 0.44,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      uhBlurDisc.position.set(0, 0.02, 0);
      uhBlurDisc.userData._isRotorBlurDisc = true;
      uhMainRotor.add(uhBlurDisc);

      // =====================================================================
      // 7. 20°-CANTED 4-BLADE TAIL ROTOR (exact Front View UP-RIGHT cant!)
      // =====================================================================
      const tailRotorMount = new THREE.Group();
      tailRotorMount.position.set(0.14, 1.12, -6.96);
      tailRotorMount.rotation.z = -0.35; // 20° upward cant matching Front View blueprint!
      uh.add(tailRotorMount);

      const uhTailRotor = new THREE.Group();
      tailRotorMount.add(uhTailRotor);

      const trHub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.16, 12), metalGrey);
      trHub.rotation.z = Math.PI / 2;
      uhTailRotor.add(trHub);

      for (let i = 0; i < 4; i++) {
        const tb = new THREE.Mesh(new THREE.BoxGeometry(0.028, 1.08, 0.13), bladeMat);
        const bAng = (i * Math.PI) / 2 + 0.35;
        tb.position.set(0.03, Math.sin(bAng) * 0.54, Math.cos(bAng) * 0.54);
        tb.rotation.x = -bAng + Math.PI / 2;
        uhTailRotor.add(tb);
      }

      // True 1:1 real-world scale relative to R22 baseline (15.27m fuselage / 16.36m rotor -> 1.50x)
      // Locked to ground contact plane y = -1.22 so main & tail tires stay flush on the heavy LZ pad!
      const uhScale = 1.50;
      uh.scale.setScalar(uhScale);
      uh.position.y = -1.22 * (1 - uhScale);

      this.models.uh60 = {
        group: uh,
        mainRotor: uhMainRotor,
        rotorBlurDisc: uhBlurDisc,
        tailRotor: uhTailRotor,
        bladeAssemblies: uhBlades,
        strobePos: new THREE.Vector3(0, 0.80, -1.65),
        beaconPos: new THREE.Vector3(0, 1.32, -6.58),
        searchPos: new THREE.Vector3(0, -0.78, 2.72)
      };

      this._buildUH60CockpitInterior();
      // Replace procedural UH-60 airframe with user's high-detail Huey model (assets/raven.glb)
      this._loadRavenModel(uh, uhBlurDisc);
    }

    /**
     * Kestrel 1A Service (Imported FBX 3D Model: assets/service_heli_1a.fbx)
     * Auto-scales to realistic utility-helicopter size (~9.2m length), grounds skids/wheels
     * flush at y = -1.22, and wires up any main/tail rotor sub-nodes for live spinning!
     */
    _buildService1AAirframe() {
      const svc = new THREE.Group();
      svc.visible = false;
      this.bodyTiltGroup.add(svc);

      const fallbackMainRotor = new THREE.Group();
      const fallbackTailRotor = new THREE.Group();
      svc.add(fallbackMainRotor, fallbackTailRotor);

      const svcBlurGeo = new THREE.CircleGeometry(4.2, 44);
      svcBlurGeo.rotateX(-Math.PI / 2);
      const svcBlurDisc = new THREE.Mesh(
        svcBlurGeo,
        new THREE.MeshBasicMaterial({
          map: createFleetRotorBlurTexture(2),
          transparent: true,
          opacity: 0.48,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      svcBlurDisc.userData._noCelOutline = true;
      svcBlurDisc.userData._noCelCrease = true;

      this.models.service1a = {
        group: svc,
        mainRotor: fallbackMainRotor,
        rotorBlurDisc: svcBlurDisc,
        tailRotor: fallbackTailRotor,
        bladeAssemblies: [],
        strobePos: new THREE.Vector3(0, 0.76, -3.80),
        beaconPos: new THREE.Vector3(0, 1.95, -6.10),
        searchPos: new THREE.Vector3(0, -0.45, 2.30),
        portNavPos: new THREE.Vector3(0.92, -0.18, 0.15),
        stbdNavPos: new THREE.Vector3(-0.92, -0.18, 0.15),
        aftNavPos: new THREE.Vector3(0, 0.72, -6.45)
      };

      // Lazy-load Kestrel's cel-shaded GLB on first setModel/setLivery so boot never downloads unused aircraft!
      return;

      if (typeof THREE.FBXLoader === 'undefined') return;
      const loader = new THREE.FBXLoader();
      const url = window.__SERVICE_HELI_FBX_URL || 'assets/service_heli_1a.fbx';
      const texUrl = window.__SERVICE_HELI_TEX_URL || 'assets/service_heli_1a_diffuse.png';
      const diffTex = new THREE.TextureLoader().load(texUrl);
      diffTex.encoding = THREE.sRGBEncoding;
      const svcMat = new THREE.MeshStandardMaterial({
        map: diffTex,
        roughness: 0.36,
        metalness: 0.18,
        side: THREE.DoubleSide
      });

      loader.load(
        url,
        (fbx) => {
          const names = [];
          let foundMain = null;
          let foundTail = null;

          fbx.traverse((obj) => {
            if (obj.name) names.push(obj.name);
            const lname = (obj.name || '').toLowerCase();
            if (!foundMain && lname.includes('main') && (lname.includes('rotor') || lname.includes('blade'))) {
              foundMain = obj;
            } else if (!foundTail && lname.includes('tail') && (lname.includes('rotor') || lname.includes('blade'))) {
              foundTail = obj;
            } else if (!foundMain && (lname === 'rotor' || lname === 'blades' || lname.includes('prop'))) {
              foundMain = obj;
            }
            if (obj.isMesh) {
              obj.castShadow = true;
              obj.receiveShadow = true;
              obj.material = svcMat;
            }
          });

          // Auto-normalize scale, align nose dead-straight along +Z via PCA, and mathematically level the skids!
          fbx.updateMatrixWorld(true);
          const rawBox = new THREE.Box3().setFromObject(fbx);
          const rawSize = new THREE.Vector3();
          rawBox.getSize(rawSize);
          const tmpV = new THREE.Vector3();

          // Step 1: Compute exact fuselage centerline yaw in (x, z) using 2D PCA on non-rotor vertices
          const rawRotorBandY = rawBox.max.y - rawSize.y * 0.16;
          let sumX = 0, sumZ = 0, cntXZ = 0;
          fbx.traverse((obj) => {
            if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
            const pos = obj.geometry.attributes.position;
            const mat = obj.matrixWorld;
            for (let i = 0; i < pos.count; i++) {
              tmpV.fromBufferAttribute(pos, i).applyMatrix4(mat);
              if (tmpV.y < rawRotorBandY) {
                sumX += tmpV.x;
                sumZ += tmpV.z;
                cntXZ++;
              }
            }
          });
          let pcaYawRad = 0;
          if (cntXZ > 10) {
            const meanX = sumX / cntXZ;
            const meanZ = sumZ / cntXZ;
            let cxx = 0, cxz = 0, czz = 0;
            fbx.traverse((obj) => {
              if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
              const pos = obj.geometry.attributes.position;
              const mat = obj.matrixWorld;
              for (let i = 0; i < pos.count; i++) {
                tmpV.fromBufferAttribute(pos, i).applyMatrix4(mat);
                if (tmpV.y < rawRotorBandY) {
                  const dx = tmpV.x - meanX;
                  const dz = tmpV.z - meanZ;
                  cxx += dx * dx;
                  cxz += dx * dz;
                  czz += dz * dz;
                }
              }
            });
            // Major axis angle theta from +Z: u = (sin(theta), cos(theta)); rotate by -theta to align with Z
            pcaYawRad = -0.5 * Math.atan2(2 * cxz, czz - cxx);
          }

          // Inner group aligns fuselage yaw so nose faces dead-straight +Z; outer group applies world-X pitch & Z roll
          const alignGroup = new THREE.Group();
          alignGroup.add(fbx);
          alignGroup.rotation.y = pcaYawRad;

          // Reconstruct MainRotor & TailRotor pivots for re-exported R22 liveries that flattened parent empties
          root.updateMatrixWorld(true);
          if (!foundMain && (fallbackMainBlades || fallbackMainHub)) {
            const mrPivot = new THREE.Group();
            mrPivot.name = 'MainRotor';
            const pivotCenter = new THREE.Vector3(0, 0.926, -0.138);
            if (fallbackMainBlades) {
              const mb = new THREE.Box3().setFromObject(fallbackMainBlades);
              mb.getCenter(pivotCenter);
            }
            mrPivot.position.copy(pivotCenter);
            root.add(mrPivot);
            mrPivot.updateMatrixWorld(true);
            if (fallbackMainHub) mrPivot.attach(fallbackMainHub);
            if (fallbackMainBlades) mrPivot.attach(fallbackMainBlades);
            foundMain = mrPivot;
          }
          if (!foundTail && fallbackTailMesh) {
            const trPivot = new THREE.Group();
            trPivot.name = 'TailRotor';
            const tb = new THREE.Box3().setFromObject(fallbackTailMesh);
            const tc = new THREE.Vector3();
            tb.getCenter(tc);
            trPivot.position.copy(tc);
            root.add(trPivot);
            trPivot.updateMatrixWorld(true);
            trPivot.attach(fallbackTailMesh);
            foundTail = trPivot;
          }

          const wrap = new THREE.Group();
          wrap.add(alignGroup);
          wrap.updateMatrixWorld(true);

          // Step 2: Guarantee nose faces +Z (cabin & skids sit on the +Z half; long tail extends toward -Z)
          const yawBox = new THREE.Box3().setFromObject(wrap);
          const yawSize = new THREE.Vector3();
          yawBox.getSize(yawSize);
          const yawMidZ = (yawBox.min.z + yawBox.max.z) * 0.5;
          const yawSkidTopY = yawBox.min.y + yawSize.y * 0.16;
          let skidSumZ = 0, skidCnt = 0;
          fbx.traverse((obj) => {
            if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
            const pos = obj.geometry.attributes.position;
            const mat = obj.matrixWorld;
            for (let i = 0; i < pos.count; i++) {
              tmpV.fromBufferAttribute(pos, i).applyMatrix4(mat);
              if (tmpV.y <= yawSkidTopY) {
                skidSumZ += tmpV.z;
                skidCnt++;
              }
            }
          });
          if (skidCnt > 0 && skidSumZ / skidCnt < yawMidZ) {
            alignGroup.rotation.y += Math.PI;
            wrap.updateMatrixWorld(true);
          }

          // Step 3: Compute exact skid-rail pitch from the 2D lower convex hull in (z, y) side profile
          const alignedBox = new THREE.Box3().setFromObject(wrap);
          const alignedSize = new THREE.Vector3();
          alignedBox.getSize(alignedSize);
          const yCutoff = alignedBox.min.y + alignedSize.y * 0.45;
          const pts2D = [];
          fbx.traverse((obj) => {
            if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
            const pos = obj.geometry.attributes.position;
            const mat = obj.matrixWorld;
            for (let i = 0; i < pos.count; i++) {
              tmpV.fromBufferAttribute(pos, i).applyMatrix4(mat);
              if (tmpV.y <= yCutoff) {
                pts2D.push([tmpV.z, tmpV.y]);
              }
            }
          });

          let levelPitchRad = 0;
          if (pts2D.length >= 4) {
            // Sort by z ascending, then y ascending
            pts2D.sort((a, b) => (a[0] !== b[0] ? a[0] - b[0] : a[1] - b[1]));
            // Andrew's monotone chain for the lower convex hull
            const lower = [];
            for (let i = 0; i < pts2D.length; i++) {
              const p = pts2D[i];
              while (lower.length >= 2) {
                const a = lower[lower.length - 2];
                const b = lower[lower.length - 1];
                const cross = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
                if (cross <= 0) lower.pop();
                else break;
              }
              lower.push(p);
            }
            // The skid rail is the longest-span bottom edge of the lower hull (excluding steep tail/nose edges)
            let bestSpan = 0;
            let bestSlope = 0;
            for (let i = 0; i < lower.length - 1; i++) {
              const a = lower[i];
              const b = lower[i + 1];
              const dz = b[0] - a[0];
              const dy = b[1] - a[1];
              if (dz <= 1e-4) continue;
              const slope = dy / dz;
              if (Math.abs(slope) > 0.75) continue; // ignore near-vertical edges
              if (dz > bestSpan) {
                bestSpan = dz;
                bestSlope = slope;
              }
            }
            if (bestSpan > 0) {
              levelPitchRad = Math.atan(bestSlope);
            }
          }
          wrap.rotation.x = levelPitchRad;
          wrap.updateMatrixWorld(true);

          // Verify/level any minor roll using left vs right skid lowest Y
          const postPitchBox = new THREE.Box3().setFromObject(wrap);
          const postPitchCenter = new THREE.Vector3();
          postPitchBox.getCenter(postPitchCenter);
          let leftMinY = Infinity, leftX = 0;
          let rightMinY = Infinity, rightX = 0;
          fbx.traverse((obj) => {
            if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
            const pos = obj.geometry.attributes.position;
            const mat = obj.matrixWorld;
            for (let i = 0; i < pos.count; i++) {
              tmpV.fromBufferAttribute(pos, i).applyMatrix4(mat);
              if (tmpV.x < postPitchCenter.x - alignedSize.x * 0.05) {
                if (tmpV.y < leftMinY) { leftMinY = tmpV.y; leftX = tmpV.x; }
              } else if (tmpV.x > postPitchCenter.x + alignedSize.x * 0.05) {
                if (tmpV.y < rightMinY) { rightMinY = tmpV.y; rightX = tmpV.x; }
              }
            }
          });
          let levelRollRad = 0;
          if (isFinite(leftMinY) && isFinite(rightMinY) && (rightX - leftX) > 1e-3) {
            const rollSlope = (rightMinY - leftMinY) / (rightX - leftX);
            if (Math.abs(rollSlope) < 0.4) {
              levelRollRad = -Math.atan(rollSlope);
              wrap.rotation.z = levelRollRad;
              wrap.updateMatrixWorld(true);
            }
          }

          const rotBox = new THREE.Box3().setFromObject(wrap);
          const rotSize = new THREE.Vector3();
          rotBox.getSize(rotSize);

          const targetLen = 9.8; // 1:1 scale vs R22 (8.76m overall) for 4-seat compact utility service helicopter
          const scale = targetLen / Math.max(0.001, Math.max(rotSize.x, rotSize.z));
          wrap.scale.setScalar(scale);
          wrap.updateMatrixWorld(true);

          const scaledBox = new THREE.Box3().setFromObject(wrap);
          const scaledSize = new THREE.Vector3();
          scaledBox.getSize(scaledSize);

          // Align (x = 0, z = 0) with the EXACT center of the flat skid rails (bottom 8 cm contact patch),
          // excluding the upturned front ski tips and lower tail fin, so the cabin belly, main rotor mast,
          // belly cargo hook / sling rope, and H-pad center all line up dead-center!
          let cgX = (scaledBox.min.x + scaledBox.max.x) * 0.5;
          let cgZ = (scaledBox.min.z + scaledBox.max.z) * 0.5;
          let sMinX = Infinity, sMaxX = -Infinity, sMinZ = Infinity, sMaxZ = -Infinity;
          const skidContactY = scaledBox.min.y + 0.08;
          fbx.traverse((obj) => {
            if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
            const pos = obj.geometry.attributes.position;
            const mat = obj.matrixWorld;
            for (let i = 0; i < pos.count; i++) {
              tmpV.fromBufferAttribute(pos, i).applyMatrix4(mat);
              if (tmpV.y <= skidContactY) {
                if (tmpV.x < sMinX) sMinX = tmpV.x;
                if (tmpV.x > sMaxX) sMaxX = tmpV.x;
                if (tmpV.z < sMinZ) sMinZ = tmpV.z;
                if (tmpV.z > sMaxZ) sMaxZ = tmpV.z;
              }
            }
          });
          if (isFinite(sMinX) && isFinite(sMaxX) && isFinite(sMinZ) && isFinite(sMaxZ)) {
            cgX = (sMinX + sMaxX) * 0.5;
            cgZ = (sMinZ + sMaxZ) * 0.5;
          }

          // Place main rotor mast / CG at (0, 0) and bottom of skids flush at y = -1.22!
          wrap.position.set(
            -cgX,
            -1.22 - scaledBox.min.y,
            -cgZ
          );
          wrap.updateMatrixWorld(true);

          // Measure exact fuselage, nose, tail-fin, and belly coordinates for zero floating lights!
          const finalBox = new THREE.Box3().setFromObject(wrap);
          const finalSize = new THREE.Vector3();
          finalBox.getSize(finalSize);
          const rotorBandY = finalBox.max.y - finalSize.y * 0.15;

          let noseMaxZ = -Infinity;
          let noseChinY = -0.42;
          let cabinMaxX = 0.62;
          let cabinMinX = -0.62;
          let tailMinZ = Infinity;
          let tailRearY = 0.35;
          let tailTopY = -Infinity;
          let tailTopZ = finalBox.min.z;
          let bellyMinY = -0.65;

          fbx.traverse((obj) => {
            if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
            const pos = obj.geometry.attributes.position;
            const mat = obj.matrixWorld;
            for (let i = 0; i < pos.count; i++) {
              tmpV.fromBufferAttribute(pos, i).applyMatrix4(mat);
              if (tmpV.y < rotorBandY) {
                // Cabin nose (above skids, near centerline)
                if (tmpV.y > -0.92 && Math.abs(tmpV.x) < 0.42 && tmpV.z > noseMaxZ) {
                  noseMaxZ = tmpV.z;
                }
                // Widest cabin flank for Port/Starboard nav lights
                if (tmpV.z > -0.55 && tmpV.z < 0.85 && tmpV.y > -0.70 && tmpV.y < 0.25) {
                  if (tmpV.x > cabinMaxX) cabinMaxX = tmpV.x;
                  if (tmpV.x < cabinMinX) cabinMinX = tmpV.x;
                }
                // Belly underside directly under CG for cargo hook mount
                if (Math.abs(tmpV.x) < 0.35 && Math.abs(tmpV.z) < 0.45 && tmpV.y > -0.92) {
                  if (tmpV.y < bellyMinY) bellyMinY = tmpV.y;
                }
                // Tail rear-most tip for aft white position light
                if (tmpV.z < tailMinZ && Math.abs(tmpV.x) < 0.35) {
                  tailMinZ = tmpV.z;
                  tailRearY = tmpV.y;
                }
              }
            }
          });

          // Second pass for nose chin height, tail fin peak, and mid-tail-boom top strobe
          let chinLowest = Infinity;
          let boomTopY = -Infinity;
          const midTailZ = isFinite(tailMinZ) ? tailMinZ * 0.62 : -2.6;
          fbx.traverse((obj) => {
            if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
            const pos = obj.geometry.attributes.position;
            const mat = obj.matrixWorld;
            for (let i = 0; i < pos.count; i++) {
              tmpV.fromBufferAttribute(pos, i).applyMatrix4(mat);
              if (tmpV.y < rotorBandY) {
                if (isFinite(noseMaxZ) && tmpV.z > noseMaxZ - 0.38 && tmpV.y > -0.88 && Math.abs(tmpV.x) < 0.32) {
                  if (tmpV.y < chinLowest) chinLowest = tmpV.y;
                }
                if (isFinite(tailMinZ) && tmpV.z < tailMinZ + 0.95 && Math.abs(tmpV.x) < 0.35) {
                  if (tmpV.y > tailTopY) {
                    tailTopY = tmpV.y;
                    tailTopZ = tmpV.z;
                  }
                }
                if (Math.abs(tmpV.z - midTailZ) < 0.35 && Math.abs(tmpV.x) < 0.28) {
                  if (tmpV.y > boomTopY) boomTopY = tmpV.y;
                }
              }
            }
          });
          if (isFinite(chinLowest)) noseChinY = chinLowest + 0.14;

          this.models.service1a.searchPos.set(0, noseChinY, isFinite(noseMaxZ) ? noseMaxZ - 0.03 : 1.55);
          this.models.service1a.portNavPos = new THREE.Vector3(cabinMaxX + 0.02, -0.18, 0.12);
          this.models.service1a.stbdNavPos = new THREE.Vector3(cabinMinX - 0.02, -0.18, 0.12);
          this.models.service1a.aftNavPos = new THREE.Vector3(
            0,
            Math.max(-0.2, Math.min(0.9, tailRearY)),
            isFinite(tailMinZ) ? tailMinZ - 0.02 : -3.8
          );
          this.models.service1a.beaconPos.set(
            0,
            isFinite(tailTopY) ? tailTopY + 0.04 : 1.05,
            isFinite(tailTopZ) ? tailTopZ : -3.6
          );
          this.models.service1a.strobePos.set(
            0,
            isFinite(boomTopY) ? boomTopY + 0.04 : 0.42,
            midTailZ
          );
          this.models.service1a.hookMountY = Math.max(-0.88, bellyMinY - 0.02);

          this._svcGroup = svc;
          this._liveryVariants = this._liveryVariants || {};
          this._liveryVariants.service1a = this._liveryVariants.service1a || {};
          // Only strip non-livery fallback children so an already-loaded Kestrel livery GLB is NEVER wiped!
          for (let i = svc.children.length - 1; i >= 0; i--) {
            if (!(svc.children[i].name || '').startsWith('service1a_livery_')) {
              svc.remove(svc.children[i]);
            }
          }
          wrap.name = 'service1a_livery_stock';
          svc.add(wrap);
          if (window.applyGlobalCelShading) {
            window.applyGlobalCelShading(wrap, { isHelicopter: true, outlineWidth: 0.013, addCreases: false });
          }

          this._liveryVariants.service1a.stock = {
            wrap,
            mainRotor: foundMain,
            tailRotor: foundTail,
            scale
          };
          const activeKestrel = (this.activeLiveries && this.activeLiveries.service1a) || 'stock';
          if (activeKestrel === 'stock') {
            this._activateFleetVariant('service1a', 'stock');
          } else {
            wrap.visible = false;
            if (this._liveryVariants.service1a[activeKestrel]) {
              this._activateFleetVariant('service1a', activeKestrel);
            }
          }

          console.log(
            '[FBX] Loaded Service Helicopter 1A:',
            'rawSize=', rawSize.toArray().map((n) => +n.toFixed(2)),
            'levelPitchDeg=', +(levelPitchRad * 180 / Math.PI).toFixed(2),
            'levelRollDeg=', +(levelRollRad * 180 / Math.PI).toFixed(2),
            'scale=', +scale.toFixed(4),
            'nodes=', names.slice(0, 20)
          );
        },
        undefined,
        (err) => {
          console.error('[FBX] Failed to load service_heli_1a.fbx:', err);
        }
      );
    }

    /**
     * Loads the user's high-detail Blender Robinson R22 (assets/r22.glb, exported from R22.blend),
     * replaces the procedural R22 exterior meshes, scales to true 1:1 R22 size (7.67m rotor),
     * centers the flat skid rails & main rotor mast at (0, 0) flush on y = -1.22, wires up the
     * real MainRotor / TailRotor pivots, and snaps all nav/beacon/strobe/landing lights flush!
     */
    _loadR22BlenderModel(r22BlurDisc) {
      this._r22BlurDisc = r22BlurDisc || null;
      this._r22Variants = this._r22Variants || {};
      this.activeLiveries = this.activeLiveries || { r22: 'stock' };
      // Hide legacy procedural R22 exterior meshes so old procedural geometry never flashes while GLB loads
      if (this.r22Group) {
        for (const ch of this.r22Group.children) {
          if (!(ch.userData && ch.userData.persistAcrossLiveries)) ch.visible = false;
        }
      }
      // Lazy-load R22 GLB on first setModel/setLivery (saves bandwidth on boot)
    }

    /**
     * Switches the active livery for any supported helicopter model (r22, service1a, md500, littlebird, phoenix).
     * Caches loaded GLB variants so subsequent switches in the Hangar are instantaneous!
     */
    setLivery(modelId, liveryId, url) {
      const lid = liveryId || 'stock';
      this.activeLiveries = this.activeLiveries || {
        r22: 'stock', service1a: 'stock', md500: 'stock', littlebird: 'stock', phoenix: 'stock'
      };
      this.activeLiveries[modelId] = lid;

      if (modelId === 'r22') {
        this._r22Variants = this._r22Variants || {};
        if (this._r22Variants[lid]) {
          this._activateR22Variant(lid);
          return;
        }
        const targetUrl = url || (lid === 'stock' ? (window.__R22_GLB_URL || 'assets/r22.glb') : `assets/liveries/r22_${lid}.glb`);
        this._loadR22Variant(lid, targetUrl);
        return;
      }

      this._liveryVariants = this._liveryVariants || {};
      this._liveryVariants[modelId] = this._liveryVariants[modelId] || {};
      if (this._liveryVariants[modelId][lid]) {
        this._activateFleetVariant(modelId, lid);
        return;
      }

      if (modelId === 'service1a') {
        this._loadKestrelLiveryGLB(lid, url || `assets/liveries/kestrel_${lid}.glb?v=7`);
      } else if (modelId === 'md500') {
        this._loadSparrowVariant(lid, url || 'assets/liveries/sparrow_alpine_med.glb?v=7');
      } else if (modelId === 'littlebird') {
        this._loadPeregrineVariant(lid, url || 'assets/liveries/peregrine_pacific_charter.glb?v=7');
      } else if (modelId === 'phoenix') {
        this._loadPhoenixVariant(lid, url || 'assets/liveries/phoenix_skycrane.glb?v=7');
      } else if (modelId === 'uh60') {
        this._loadRavenVariant(lid, url || 'assets/liveries/raven_forestry_huey.glb');
      } else if (modelId === 'gull') {
        this._loadGullVariant(lid, url || 'assets/liveries/gull_coastal_utility.glb?v=7');
      } else if (modelId === 'bluejay') {
        this._loadBlueJayVariant(lid, url || 'assets/liveries/bluejay_bluejay_classic.glb?v=7');
      } else if (modelId === 'spark') {
        this._loadSparkVariant(lid, url || 'assets/liveries/spark_formula_electric.glb?v=2');
      } else if (modelId === 'panther') {
        this._loadPantherVariant(lid, url || 'assets/liveries/panther_olive_scout.glb?v=2');
      } else if (modelId === 'albatross') {
        this._loadAlbatrossVariant(lid, url || 'assets/liveries/albatross_maritime_rescue.glb');
      } else if (modelId === 'paladin') {
        this._loadPaladinVariant(lid, url || 'assets/liveries/paladin_naval_slate.glb?v=13');
      }
    }

    _ensureLevelMainRotorPivot(group, variant) {
      if (!group || !variant || !variant.mainRotor || !variant.wrap) return variant && variant.mainRotor;
      if (variant.mainRotor.userData && variant.mainRotor.userData._isLevelMainRotorPivot) {
        return variant.mainRotor;
      }
      const mr = variant.mainRotor;
      mr.rotation.x = 0;
      mr.rotation.z = 0;
      mr.rotation.order = 'YXZ';
      group.updateMatrixWorld(true);
      mr.updateMatrixWorld(true);

      // Compare MainRotor's true world spin axis (+Y) against the helicopter group's true world up (+Y).
      // Some GLBs (e.g. MD-902 Peregrine via Sketchfab_model + FBX root) have an ancestor baked pitch/roll tilt!
      const mrOriginW = new THREE.Vector3(0, 0, 0).applyMatrix4(mr.matrixWorld);
      const mrUpW = new THREE.Vector3(0, 1, 0).applyMatrix4(mr.matrixWorld).sub(mrOriginW).normalize();
      const grpOriginW = new THREE.Vector3(0, 0, 0).applyMatrix4(group.matrixWorld);
      const grpUpW = new THREE.Vector3(0, 1, 0).applyMatrix4(group.matrixWorld).sub(grpOriginW).normalize();

      if (mrUpW.dot(grpUpW) < 0.99999) {
        const levelPivot = new THREE.Group();
        levelPivot.name = 'MainRotorLevelPivot';
        levelPivot.userData._isLevelMainRotorPivot = true;
        levelPivot.rotation.order = 'YXZ';
        const mrPosInWrap = mrOriginW.clone();
        variant.wrap.worldToLocal(mrPosInWrap);
        levelPivot.position.copy(mrPosInWrap);
        levelPivot.rotation.set(0, 0, 0);
        levelPivot.scale.set(1, 1, 1);
        variant.wrap.add(levelPivot);
        variant.wrap.updateMatrixWorld(true);
        levelPivot.attach(mr);
        variant.mainRotor = levelPivot;
      }
      return variant.mainRotor;
    }

    _measureAndPrepMainRotor(mainRotor) {
      if (!mainRotor) return null;
      if (mainRotor.userData && mainRotor.userData._rotorMetrics) {
        return mainRotor.userData._rotorMetrics;
      }
      mainRotor.updateMatrixWorld(true);
      const invMr = new THREE.Matrix4().copy(mainRotor.matrixWorld).invert();
      const v = new THREE.Vector3();
      const drawables = [];
      let maxR = 0;

      mainRotor.traverse((obj) => {
        if (!(obj.isMesh || obj.isLineSegments || obj.isLine) || !obj.geometry || !obj.geometry.attributes.position) return;
        if (obj.userData && (obj.userData._isRotorBlurDisc || obj.name === '__menuBlurDisc')) return;
        const pos = obj.geometry.attributes.position;
        const toMr = new THREE.Matrix4().multiplyMatrices(invMr, obj.matrixWorld);
        drawables.push({ obj, toMr });
        if (!obj.isMesh || (obj.userData && obj.userData._isCelOutline)) return;
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(toMr);
          const r = Math.hypot(v.x, v.z);
          if (r > maxR) maxR = r;
        }
      });

      if (maxR < 0.05) return null;

      // Measure the true blade-root plane Y (using outer-root band r in [0.22*R, 0.38*R] so lower mast shafts don't bias hubY!)
      // and build a fine 36-azimuth x 24-radius linearly-interpolated blade centerline height map so BOTH droop AND baked blade tilt flatten laser-straight with zero tip kink!
      const N_ANG = 36;
      const N_RAD = 24;
      const binSum = new Float32Array(N_ANG * N_RAD);
      const binCnt = new Uint32Array(N_ANG * N_RAD);
      let rootSum = 0, rootCnt = 0;
      let tipMinY = Infinity, tipMaxY = -Infinity;

      for (const { obj, toMr } of drawables) {
        if (!obj.isMesh || (obj.userData && obj.userData._isCelOutline)) continue;
        const pos = obj.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(toMr);
          const r = Math.hypot(v.x, v.z);
          if (r >= maxR * 0.22 && r <= maxR * 0.38) {
            rootSum += v.y;
            rootCnt++;
          }
          if (r >= maxR * 0.85) {
            if (v.y < tipMinY) tipMinY = v.y;
            if (v.y > tipMaxY) tipMaxY = v.y;
          }
          if (r > maxR * 0.12) {
            const ang = (Math.atan2(v.z, v.x) + Math.PI * 2) % (Math.PI * 2);
            const ai = Math.min(N_ANG - 1, Math.floor((ang / (Math.PI * 2)) * N_ANG));
            const ri = Math.min(N_RAD - 1, Math.round((r / maxR) * (N_RAD - 1)));
            const bi = ai * N_RAD + ri;
            binSum[bi] += v.y;
            binCnt[bi]++;
          }
        }
      }

      const planeY = rootCnt > 0 ? rootSum / rootCnt : 0;
      const binMean = new Float32Array(N_ANG * N_RAD);
      for (let i = 0; i < N_ANG * N_RAD; i++) {
        binMean[i] = binCnt[i] > 0 ? binSum[i] / binCnt[i] : planeY;
      }

      const lookupBinY = (ai, ri, fallbackY) => {
        const bi = ai * N_RAD + ri;
        if (binCnt[bi] > 0) return binMean[bi];
        for (let dist = 1; dist <= 2; dist++) {
          for (let dr = -dist; dr <= dist; dr++) {
            const nr = ri + dr;
            if (nr < 0 || nr >= N_RAD) continue;
            for (let da = -1; da <= 1; da++) {
              const na = (ai + da + N_ANG) % N_ANG;
              const nb = na * N_RAD + nr;
              if (binCnt[nb] > 0) return binMean[nb];
            }
          }
        }
        return fallbackY;
      };

      const lookupSmoothY = (ai, r, fallbackY) => {
        const rf = THREE.MathUtils.clamp((r / maxR) * (N_RAD - 1), 0, N_RAD - 1);
        const r0 = Math.floor(rf);
        const r1 = Math.min(N_RAD - 1, r0 + 1);
        const t = rf - r0;
        const y0 = lookupBinY(ai, r0, fallbackY);
        const y1 = lookupBinY(ai, r1, fallbackY);
        return y0 + (y1 - y0) * t;
      };

      const hubR = maxR * 0.16;
      const rampR = maxR * 0.32;
      const droopTargets = [];
      const seenPos = new Set();
      for (const { obj, toMr } of drawables) {
        const pos = obj.geometry.attributes.position;
        // Deduplicate shared BufferGeometries (e.g. blade mesh + its cel-outline mesh) while STILL lifting unique crease LineSegments!
        if (seenPos.has(pos)) continue;
        seenPos.add(pos);
        const origArr = new Float32Array(pos.array);
        const liftScalar = new Float32Array(pos.count);
        const coneScalar = new Float32Array(pos.count);
        // Full 3D local-space up vector corresponding to +1 unit along mainRotor +Y
        const invToMr = new THREE.Matrix4().copy(toMr).invert();
        const p0 = new THREE.Vector3(0, 0, 0).applyMatrix4(invToMr);
        const p1 = new THREE.Vector3(0, 1, 0).applyMatrix4(invToMr);
        const upX = p1.x - p0.x;
        const upY = p1.y - p0.y;
        const upZ = p1.z - p0.z;
        let anyNonZero = false;
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(toMr);
          const r = Math.hypot(v.x, v.z);
          if (r > hubR) {
            const ang = (Math.atan2(v.z, v.x) + Math.PI * 2) % (Math.PI * 2);
            const ai = Math.min(N_ANG - 1, Math.floor((ang / (Math.PI * 2)) * N_ANG));
            const localCenterY = lookupSmoothY(ai, r, v.y);
            // Smooth blend from 0 at hubR to 1.0 past rampR so root transitions seamlessly with zero kink!
            const blend = THREE.MathUtils.smoothstep(r, hubR, rampR);
            const liftMrY = (planeY - localCenterY) * blend;
            const coneMrY = maxR * 0.018 * Math.pow(Math.min(1, (r - hubR) / Math.max(0.01, maxR - hubR)), 1.3);
            liftScalar[i] = liftMrY;
            coneScalar[i] = coneMrY;
            if (Math.abs(liftMrY) > 1e-5 || Math.abs(coneMrY) > 1e-5) anyNonZero = true;
          }
        }
        if (anyNonZero) {
          droopTargets.push({ pos, origArr, liftScalar, coneScalar, upX, upY, upZ });
        }
      }

      const metrics = {
        rawTipRadius: maxR,
        hubY: planeY,
        tipMinY: isFinite(tipMinY) ? tipMinY : planeY,
        tipMaxY: isFinite(tipMaxY) ? tipMaxY : planeY,
        droop: planeY - (isFinite(tipMinY) ? tipMinY : planeY),
        droopTargets,
        lastLift: -1,
        lastCone: -1
      };
      mainRotor.userData = mainRotor.userData || {};
      mainRotor.userData._rotorMetrics = metrics;
      return metrics;
    }

    _updateMainRotorDroopLift(mainRotor, liftFactor, coneFactor = 0) {
      if (!mainRotor || !mainRotor.userData || !mainRotor.userData._rotorMetrics) return;
      const m = mainRotor.userData._rotorMetrics;
      if (!m.droopTargets || m.droopTargets.length === 0) return;
      const cl = THREE.MathUtils.clamp(liftFactor, 0, 1.0);
      const cc = THREE.MathUtils.clamp(coneFactor, 0, 1.0);
      if (Math.abs(cl - m.lastLift) < 0.004 && Math.abs(cc - m.lastCone) < 0.01) return;
      m.lastLift = cl;
      m.lastCone = cc;
      for (const t of m.droopTargets) {
        const arr = t.pos.array;
        const orig = t.origArr;
        const ls = t.liftScalar;
        const cs = t.coneScalar;
        const ux = t.upX, uy = t.upY, uz = t.upZ;
        for (let i = 0; i < ls.length; i++) {
          const s = ls[i] * cl + cs[i] * cc;
          const j = i * 3;
          arr[j]     = orig[j]     + s * ux;
          arr[j + 1] = orig[j + 1] + s * uy;
          arr[j + 2] = orig[j + 2] + s * uz;
        }
        t.pos.needsUpdate = true;
      }
    }

    _activateFleetVariant(modelId, liveryId) {
      const variants = this._liveryVariants && this._liveryVariants[modelId];
      const variant = variants && variants[liveryId];
      if (!variant) return;
      const group = this.models[modelId] && this.models[modelId].group;
      if (!group) return;

      for (const ch of group.children) {
        if (ch.userData && ch.userData.persistAcrossLiveries) {
          ch.visible = true;
          continue;
        }
        ch.visible = false;
      }
      variant.wrap.visible = true;
      if (modelId === 'uh60') {
        this.uh60ExtGroup = variant.wrap;
      }

      const blurDisc = this.models[modelId].rotorBlurDisc;
      if (variant.mainRotor) {
        // Ensure MainRotor spins around a guaranteed dead-vertical +Y axis in group space (eliminating ancestor pitch/roll tilt wobble!)
        const activeMainRotor = this._ensureLevelMainRotorPivot(group, variant);
        // Measure true radial tip length, level blade plane Y & per-sector droop/tilt leveling (including crease LineSegments)!
        const metrics = this._measureAndPrepMainRotor(activeMainRotor);
        if (blurDisc) {
          if (blurDisc.parent) blurDisc.parent.remove(blurDisc);
          blurDisc.userData._isRotorBlurDisc = true;
          const bladeCounts = { r22: 2, bluejay: 2, spark: 2, service1a: 2, md500: 5, littlebird: 5, phoenix: 4, uh60: 4, panther: 3, gull: 4, albatross: 4, paladin: 4 };
          if (blurDisc.material) {
            blurDisc.material.map = createFleetRotorBlurTexture(bladeCounts[modelId] || 4);
            blurDisc.material.color.setHex(0xffffff);
            blurDisc.material.transparent = true;
            blurDisc.material.depthWrite = false;
            blurDisc.material.needsUpdate = true;
          }
          // Mount blurDisc on a guaranteed-horizontal level child of group at exact world-projected mast & blade-plane Y (0.0000m wobble!)
          group.updateMatrixWorld(true);
          variant.mainRotor.updateMatrixWorld(true);
          const worldScale = new THREE.Vector3();
          variant.mainRotor.getWorldScale(worldScale);
          const groupScale = new THREE.Vector3();
          group.getWorldScale(groupScale);
          const relScale = (worldScale.x || 1) / (groupScale.x || 1);
          const planeLocalPos = new THREE.Vector3(0, (metrics && Number.isFinite(metrics.hubY)) ? metrics.hubY : 0, 0);
          const planeWorld = planeLocalPos.applyMatrix4(variant.mainRotor.matrixWorld);
          const invGroup = new THREE.Matrix4().copy(group.matrixWorld).invert();
          const discPosInGroup = planeWorld.applyMatrix4(invGroup);

          const baseRadius = (blurDisc.geometry && blurDisc.geometry.parameters && blurDisc.geometry.parameters.radius) || 4.2;
          const trueRadiusInGroup = (metrics && metrics.rawTipRadius > 0.1)
            ? (metrics.rawTipRadius * relScale)
            : 4.2;
          blurDisc.rotation.set(0, 0, 0);
          blurDisc.scale.setScalar(trueRadiusInGroup / baseRadius);
          blurDisc.position.copy(discPosInGroup);
          blurDisc.position.y += 0.02;
          blurDisc.userData.persistAcrossLiveries = true;
          group.add(blurDisc);
        }
        this.models[modelId].mainRotor = variant.mainRotor;
      }
      if (variant.tailRotor) {
        this.models[modelId].tailRotor = variant.tailRotor;
      }
      this.models[modelId].bladeAssemblies = [];

      if (this.modelId === modelId) {
        this.setModel(modelId);
      }
    }

    _loadKestrelLiveryGLB(liveryId, url) {
      if (typeof THREE.GLTFLoader === 'undefined') return;
      this._liveryVariants = this._liveryVariants || {};
      this._liveryVariants.service1a = this._liveryVariants.service1a || {};
      this._liveryLoading = this._liveryLoading || {};
      const key = `service1a:${liveryId}`;
      if (this._liveryVariants.service1a[liveryId] || this._liveryLoading[key]) return;
      this._liveryLoading[key] = true;

      const loader = new THREE.GLTFLoader();
      loader.load(
        url,
        (gltf) => {
          delete this._liveryLoading[key];
          const root = gltf.scene;
          let foundMain = null;
          let foundTail = null;
          let fallbackMainHub = null;
          let fallbackMainBlades = null;
          let fallbackTailMesh = null;
          const decalMeshes = [];

          const glassMat = new THREE.MeshToonMaterial({
            color: 0x475569,
            transparent: false,
            opacity: 1.0,
            depthWrite: true,
            side: THREE.DoubleSide
          });

          root.traverse((obj) => {
            const nm = (obj.name || '').toLowerCase();
            if (nm.includes('main_rotor') || nm === 'mainrotor') foundMain = obj;
            if (nm.includes('tail_rotor') || nm === 'tailrotor') foundTail = obj;
            if (obj.isMesh) {
              const mats = obj.material ? (Array.isArray(obj.material) ? obj.material : [obj.material]) : [];
              const isDecal =
                (obj.name || '').startsWith('Decal_') ||
                (obj.name || '').startsWith('Emblem_') ||
                mats.some((m) => m && ((m.name || '').startsWith('Mat_') || (m.map && m.transparent)));
              if (isDecal) {
                obj.castShadow = false;
                obj.receiveShadow = false;
                obj.userData._noCelOutline = true;
                obj.userData._noCelCrease = true;
                obj.renderOrder = 2;
                mats.forEach((m) => {
                  m.transparent = true;
                  m.alphaTest = 0.08;
                  m.depthWrite = false;
                  m.side = THREE.DoubleSide;
                });
                decalMeshes.push(obj);
              } else {
                obj.castShadow = true;
                obj.receiveShadow = true;
                if (mats.length === 1 && (mats[0].name || '').toLowerCase().includes('glass')) {
                  obj.material = glassMat;
                } else {
                  mats.forEach((m) => {
                    m.side = THREE.DoubleSide;
                  });
                }
              }
            }
          });

          // Reconstruct MainRotor & TailRotor pivots for re-exported R22 liveries that flattened parent empties
          root.updateMatrixWorld(true);
          if (!foundMain && (fallbackMainBlades || fallbackMainHub)) {
            const mrPivot = new THREE.Group();
            mrPivot.name = 'MainRotor';
            const pivotCenter = new THREE.Vector3(0, 0.926, -0.138);
            if (fallbackMainBlades) {
              const mb = new THREE.Box3().setFromObject(fallbackMainBlades);
              mb.getCenter(pivotCenter);
            }
            mrPivot.position.copy(pivotCenter);
            root.add(mrPivot);
            mrPivot.updateMatrixWorld(true);
            if (fallbackMainHub) mrPivot.attach(fallbackMainHub);
            if (fallbackMainBlades) mrPivot.attach(fallbackMainBlades);
            foundMain = mrPivot;
          }
          if (!foundTail && fallbackTailMesh) {
            const trPivot = new THREE.Group();
            trPivot.name = 'TailRotor';
            const tb = new THREE.Box3().setFromObject(fallbackTailMesh);
            const tc = new THREE.Vector3();
            tb.getCenter(tc);
            trPivot.position.copy(tc);
            root.add(trPivot);
            trPivot.updateMatrixWorld(true);
            trPivot.attach(fallbackTailMesh);
            foundTail = trPivot;
          }

          const wrap = new THREE.Group();
          wrap.name = `service1a_livery_${liveryId}`;
          wrap.add(root);
          wrap.updateMatrixWorld(true);

          const rawBox = new THREE.Box3().setFromObject(wrap);
          const rawSize = new THREE.Vector3();
          rawBox.getSize(rawSize);
          const scale = 9.8 / Math.max(0.001, Math.max(rawSize.x, rawSize.z));
          wrap.scale.setScalar(scale);
          wrap.updateMatrixWorld(true);

          const tmpV = new THREE.Vector3();
          let trueMinY = Infinity;
          root.traverse((obj) => {
            if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
            if ((obj.name || '').toLowerCase().includes('rotor')) return;
            const pos = obj.geometry.attributes.position;
            const mat = obj.matrixWorld;
            for (let i = 0; i < pos.count; i++) {
              tmpV.fromBufferAttribute(pos, i).applyMatrix4(mat);
              if (tmpV.y < trueMinY) trueMinY = tmpV.y;
            }
          });
          if (!isFinite(trueMinY)) trueMinY = new THREE.Box3().setFromObject(wrap).min.y;

          let sMinX = Infinity, sMaxX = -Infinity, sMinZ = Infinity, sMaxZ = -Infinity;
          const skidCutY = trueMinY + 0.10;
          root.traverse((obj) => {
            if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
            if ((obj.name || '').toLowerCase().includes('rotor')) return;
            const pos = obj.geometry.attributes.position;
            const mat = obj.matrixWorld;
            for (let i = 0; i < pos.count; i++) {
              tmpV.fromBufferAttribute(pos, i).applyMatrix4(mat);
              if (tmpV.y <= skidCutY) {
                if (tmpV.x < sMinX) sMinX = tmpV.x;
                if (tmpV.x > sMaxX) sMaxX = tmpV.x;
                if (tmpV.z < sMinZ) sMinZ = tmpV.z;
                if (tmpV.z > sMaxZ) sMaxZ = tmpV.z;
              }
            }
          });
          const fb = new THREE.Box3().setFromObject(wrap);
          let cgX = isFinite(sMinX) && isFinite(sMaxX) ? (sMinX + sMaxX) * 0.5 : (fb.min.x + fb.max.x) * 0.5;
          let cgZ = isFinite(sMinZ) && isFinite(sMaxZ) ? (sMinZ + sMaxZ) * 0.5 : (fb.min.z + fb.max.z) * 0.5;
          if (foundMain) {
            const mp = new THREE.Vector3();
            foundMain.getWorldPosition(mp);
            cgX = mp.x;
            cgZ = mp.z;
          }
          wrap.position.set(-cgX, -1.22 - trueMinY, -cgZ);
          wrap.updateMatrixWorld(true);

          wrap.visible = false;
          const svc = this.models.service1a.group;
          svc.add(wrap);
          if (window.applyGlobalCelShading) {
            window.applyGlobalCelShading(wrap, { isHelicopter: true, outlineWidth: 0.013, addCreases: false });
          }
          for (const dm of decalMeshes) {
            const dMats = Array.isArray(dm.material) ? dm.material : [dm.material];
            dMats.forEach((m) => {
              if (!m) return;
              m.transparent = true;
              m.alphaTest = 0.08;
              m.depthWrite = false;
              m.polygonOffset = true;
              m.polygonOffsetFactor = -2;
              m.polygonOffsetUnits = -2;
              m.side = THREE.DoubleSide;
            });
          }

          // Wrap MainRotor & TailRotor in clean wrap-aligned pivots so baked GLB rotations can NEVER tilt or cartwheel spinning blades!
          const alignRotorPivot = (node) => {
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
          const mainPivot = alignRotorPivot(foundMain);
          const tailPivot = alignRotorPivot(foundTail);

          this._liveryVariants.service1a[liveryId] = { wrap, mainRotor: mainPivot || foundMain, tailRotor: tailPivot || foundTail, scale };
          if ((this.activeLiveries && this.activeLiveries.service1a) === liveryId) {
            this._activateFleetVariant('service1a', liveryId);
          }
          console.log(`[GLB] Loaded Kestrel (${liveryId}): scale=${scale.toFixed(4)}`);
        },
        undefined,
        (err) => {
          delete this._liveryLoading[key];
          console.error(`[GLB] Failed to load Kestrel (${liveryId}):`, err);
        }
      );
    }

    _activateR22Variant(liveryId) {
      const variant = this._r22Variants && this._r22Variants[liveryId];
      if (!variant) return;

      // Hide procedural R22 exterior meshes and all other R22 livery variants
      for (const ch of this.r22Group.children) {
        ch.visible = false;
      }
      variant.wrap.visible = true;

      if (variant.mainRotor) {
        if (this._r22BlurDisc) {
          if (this._r22BlurDisc.parent) this._r22BlurDisc.parent.remove(this._r22BlurDisc);
          this._r22BlurDisc.scale.setScalar(1 / variant.scale);
          this._r22BlurDisc.position.set(0, 0.015, 0);
          variant.mainRotor.add(this._r22BlurDisc);
        }
        this.models.r22.mainRotor = variant.mainRotor;
      }
      if (variant.tailRotor) {
        this.models.r22.tailRotor = variant.tailRotor;
      }
      this.models.r22.bladeAssemblies = [];

      if (this.modelId === 'r22') {
        this.setModel('r22');
      }
    }

    _loadR22Variant(liveryId, url) {
      if (typeof THREE.GLTFLoader === 'undefined') return;
      this._r22Variants = this._r22Variants || {};
      this._r22LoadingUrls = this._r22LoadingUrls || {};
      if (this._r22Variants[liveryId] || this._r22LoadingUrls[liveryId]) return;
      this._r22LoadingUrls[liveryId] = true;

      const loader = new THREE.GLTFLoader();
      loader.load(
        url,
        (gltf) => {
          delete this._r22LoadingUrls[liveryId];
          const root = gltf.scene;
          let foundMain = null;
          let foundTail = null;
          let fallbackMainHub = null;
          let fallbackMainBlades = null;
          let fallbackTailMesh = null;
          const decalMeshes = [];

          const r22GlassMat = new THREE.MeshToonMaterial({
            color: 0x475569,
            transparent: false,
            opacity: 1.0,
            depthWrite: true,
            side: THREE.DoubleSide
          });

          root.traverse((obj) => {
            if (obj.name === 'MainRotor') foundMain = obj;
            if (obj.name === 'TailRotor') foundTail = obj;
            if (obj.name === 'Cylinder.001' || obj.name === 'Cylinder001') fallbackMainHub = obj;
            if (obj.name === 'Plane.001' || obj.name === 'Plane001') fallbackMainBlades = obj;
            if (obj.name === 'Circle.007' || obj.name === 'Circle007') fallbackTailMesh = obj;
            if (obj.isMesh) {
              const nm = obj.name || '';
              const mats = obj.material ? (Array.isArray(obj.material) ? obj.material : [obj.material]) : [];
              const isDecal =
                nm.startsWith('Decal_') ||
                nm.startsWith('Emblem_') ||
                mats.some((m) => m && ((m.name || '').startsWith('Mat_') || (m.map && m.transparent)));

              if (isDecal) {
                obj.castShadow = false;
                obj.receiveShadow = false;
                obj.userData._noCelOutline = true;
                obj.userData._noCelCrease = true;
                obj.renderOrder = 2;
                mats.forEach((m) => {
                  m.transparent = true;
                  m.alphaTest = 0.08;
                  m.depthWrite = false;
                  m.side = THREE.DoubleSide;
                });
                decalMeshes.push(obj);
              } else {
                obj.castShadow = true;
                obj.receiveShadow = true;
                if (mats.length === 1 && (mats[0].name === 'Material.003' || mats[0].name === 'R22_Glass')) {
                  obj.material = r22GlassMat;
                } else {
                  mats.forEach((m) => {
                    m.side = THREE.DoubleSide;
                  });
                }
              }
            }
          });

          // Reconstruct MainRotor & TailRotor pivots for re-exported R22 liveries that flattened parent empties
          root.updateMatrixWorld(true);
          if (!foundMain && (fallbackMainBlades || fallbackMainHub)) {
            const mrPivot = new THREE.Group();
            mrPivot.name = 'MainRotor';
            const pivotCenter = new THREE.Vector3(0, 0.926, -0.138);
            if (fallbackMainBlades) {
              const mb = new THREE.Box3().setFromObject(fallbackMainBlades);
              mb.getCenter(pivotCenter);
            }
            mrPivot.position.copy(pivotCenter);
            root.add(mrPivot);
            mrPivot.updateMatrixWorld(true);
            if (fallbackMainHub) mrPivot.attach(fallbackMainHub);
            if (fallbackMainBlades) mrPivot.attach(fallbackMainBlades);
            foundMain = mrPivot;
          }
          if (!foundTail && fallbackTailMesh) {
            const trPivot = new THREE.Group();
            trPivot.name = 'TailRotor';
            const tb = new THREE.Box3().setFromObject(fallbackTailMesh);
            const tc = new THREE.Vector3();
            tb.getCenter(tc);
            trPivot.position.copy(tc);
            root.add(trPivot);
            trPivot.updateMatrixWorld(true);
            trPivot.attach(fallbackTailMesh);
            foundTail = trPivot;
          }

          const wrap = new THREE.Group();
          wrap.name = `r22_livery_${liveryId}`;
          wrap.add(root);
          wrap.updateMatrixWorld(true);

          // True 1:1 Robinson R22 scale: 7.67m main rotor diameter (raw rotor length = 2.806 -> 2.7334x)
          const rawBox = new THREE.Box3().setFromObject(wrap);
          const rawSize = new THREE.Vector3();
          rawBox.getSize(rawSize);
          let scale = 2.7334;
          if (foundMain) {
            const mBox = new THREE.Box3().setFromObject(foundMain);
            const mSize = new THREE.Vector3();
            mBox.getSize(mSize);
            const rawRotorDia = Math.max(mSize.x, mSize.z);
            if (rawRotorDia > 0.5) scale = 7.67 / rawRotorDia;
          }
          wrap.scale.setScalar(scale);
          wrap.updateMatrixWorld(true);

          // Compute EXACT lowest vertex Y (trueMinY) directly from transformed non-rotor vertices
          // (never rely on Box3.setFromObject which over-expands rotated child AABBs and lifts skids off the pad!)
          const tmpV = new THREE.Vector3();
          let trueMinY = Infinity;
          root.traverse((obj) => {
            if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
            if ((obj.name || '').toLowerCase().startsWith('rotor')) return;
            const pos = obj.geometry.attributes.position;
            const mat = obj.matrixWorld;
            for (let i = 0; i < pos.count; i++) {
              tmpV.fromBufferAttribute(pos, i).applyMatrix4(mat);
              if (tmpV.y < trueMinY) trueMinY = tmpV.y;
            }
          });
          if (!isFinite(trueMinY)) {
            trueMinY = new THREE.Box3().setFromObject(wrap).min.y;
          }

          // Center (x = 0, z = 0) on the exact dead-level R22 skids midpoint (bottom 12 cm above trueMinY)
          let sMinX = Infinity, sMaxX = -Infinity, sMinZ = Infinity, sMaxZ = -Infinity;
          const skidCutY = trueMinY + 0.12;
          root.traverse((obj) => {
            if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
            if ((obj.name || '').toLowerCase().startsWith('rotor')) return;
            const pos = obj.geometry.attributes.position;
            const mat = obj.matrixWorld;
            for (let i = 0; i < pos.count; i++) {
              tmpV.fromBufferAttribute(pos, i).applyMatrix4(mat);
              if (tmpV.y <= skidCutY) {
                if (tmpV.x < sMinX) sMinX = tmpV.x;
                if (tmpV.x > sMaxX) sMaxX = tmpV.x;
                if (tmpV.z < sMinZ) sMinZ = tmpV.z;
                if (tmpV.z > sMaxZ) sMaxZ = tmpV.z;
              }
            }
          });
          const fallbackBox = new THREE.Box3().setFromObject(wrap);
          let cgX = isFinite(sMinX) && isFinite(sMaxX) ? (sMinX + sMaxX) * 0.5 : (fallbackBox.min.x + fallbackBox.max.x) * 0.5;
          let cgZ = isFinite(sMinZ) && isFinite(sMaxZ) ? (sMinZ + sMaxZ) * 0.5 : (fallbackBox.min.z + fallbackBox.max.z) * 0.5;
          if (foundMain) {
            const mp = new THREE.Vector3();
            foundMain.getWorldPosition(mp);
            cgX = mp.x;
            cgZ = mp.z;
          }

          wrap.position.set(
            -cgX,
            -1.22 - trueMinY,
            -cgZ
          );
          wrap.updateMatrixWorld(true);

          // Compute exact light/hook mount coordinates on first R22 load (shared across all R22 liveries)
          if (!this._r22MountsComputed) {
            this._r22MountsComputed = true;
            const finalBox = new THREE.Box3().setFromObject(wrap);
            const finalSize = new THREE.Vector3();
            finalBox.getSize(finalSize);
            const rotorBandY = finalBox.max.y - finalSize.y * 0.14;

            let noseMaxZ = -Infinity;
            let cabinMaxX = 0.56;
            let cabinMinX = -0.56;
            let tailMinZ = Infinity;
            let tailRearY = 0.34;
            let tailTopY = -Infinity;
            let tailTopZ = finalBox.min.z;
            let bellyMinY = -0.76;

            root.traverse((obj) => {
              if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
              const pos = obj.geometry.attributes.position;
              const mat = obj.matrixWorld;
              for (let i = 0; i < pos.count; i++) {
                tmpV.fromBufferAttribute(pos, i).applyMatrix4(mat);
                if (tmpV.y < rotorBandY) {
                  if (tmpV.y > -0.92 && Math.abs(tmpV.x) < 0.35 && tmpV.z > noseMaxZ) {
                    noseMaxZ = tmpV.z;
                  }
                  if (tmpV.z > -0.45 && tmpV.z < 0.85 && tmpV.y > -0.75 && tmpV.y < 0.25) {
                    if (tmpV.x > cabinMaxX) cabinMaxX = tmpV.x;
                    if (tmpV.x < cabinMinX) cabinMinX = tmpV.x;
                  }
                  if (Math.abs(tmpV.x) < 0.30 && Math.abs(tmpV.z) < 0.45 && tmpV.y > -0.95) {
                    if (tmpV.y < bellyMinY) bellyMinY = tmpV.y;
                  }
                  if (tmpV.z < tailMinZ && Math.abs(tmpV.x) < 0.30) {
                    tailMinZ = tmpV.z;
                    tailRearY = tmpV.y;
                  }
                }
              }
            });

            let chinLowest = Infinity;
            let boomTopY = -Infinity;
            const midTailZ = isFinite(tailMinZ) ? tailMinZ * 0.62 : -2.8;
            root.traverse((obj) => {
              if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
              const pos = obj.geometry.attributes.position;
              const mat = obj.matrixWorld;
              for (let i = 0; i < pos.count; i++) {
                tmpV.fromBufferAttribute(pos, i).applyMatrix4(mat);
                if (tmpV.y < rotorBandY) {
                  if (isFinite(noseMaxZ) && tmpV.z > noseMaxZ - 0.35 && tmpV.y > -0.92 && Math.abs(tmpV.x) < 0.30) {
                    if (tmpV.y < chinLowest) chinLowest = tmpV.y;
                  }
                  if (isFinite(tailMinZ) && tmpV.z < tailMinZ + 0.75 && Math.abs(tmpV.x) < 0.25) {
                    if (tmpV.y > tailTopY) {
                      tailTopY = tmpV.y;
                      tailTopZ = tmpV.z;
                    }
                  }
                  if (Math.abs(tmpV.z - midTailZ) < 0.35 && Math.abs(tmpV.x) < 0.22) {
                    if (tmpV.y > boomTopY) boomTopY = tmpV.y;
                  }
                }
              }
            });

            const noseChinY = isFinite(chinLowest) ? chinLowest + 0.14 : -0.45;
            this.models.r22.searchPos.set(0, noseChinY, isFinite(noseMaxZ) ? noseMaxZ - 0.02 : 1.55);
            this.models.r22.portNavPos = new THREE.Vector3(cabinMaxX + 0.02, -0.22, 0.15);
            this.models.r22.stbdNavPos = new THREE.Vector3(cabinMinX - 0.02, -0.22, 0.15);
            this.models.r22.aftNavPos = new THREE.Vector3(
              0,
              Math.max(-0.2, Math.min(0.9, tailRearY)),
              isFinite(tailMinZ) ? tailMinZ - 0.02 : -4.4
            );
            this.models.r22.beaconPos.set(
              0,
              isFinite(tailTopY) ? tailTopY + 0.04 : 1.05,
              isFinite(tailTopZ) ? tailTopZ : -4.2
            );
            this.models.r22.strobePos.set(
              0,
              isFinite(boomTopY) ? boomTopY + 0.04 : 0.42,
              midTailZ
            );
            this.models.r22.hookMountY = Math.max(-0.92, bellyMinY - 0.02);
          }

          wrap.visible = false;
          this.r22Group.add(wrap);
          if (window.applyGlobalCelShading) {
            window.applyGlobalCelShading(wrap, { isHelicopter: true, outlineWidth: 0.012, addCreases: false });
          }

          // Keep flush shrinkwrapped decals crisp and free of z-fighting after toon conversion
          for (const dm of decalMeshes) {
            const dMats = Array.isArray(dm.material) ? dm.material : [dm.material];
            dMats.forEach((m) => {
              if (!m) return;
              m.transparent = true;
              m.alphaTest = 0.08;
              m.depthWrite = false;
              m.polygonOffset = true;
              m.polygonOffsetFactor = -2;
              m.polygonOffsetUnits = -2;
              m.side = THREE.DoubleSide;
            });
          }

          this._r22Variants[liveryId] = {
            wrap,
            mainRotor: foundMain,
            tailRotor: foundTail,
            scale
          };

          if ((this.activeLiveries && this.activeLiveries.r22) === liveryId) {
            this._activateR22Variant(liveryId);
          }

          console.log(
            `[GLB] Loaded Robinson R22 (${liveryId}):`,
            'scale=', +scale.toFixed(4),
            'mainRotor=', Boolean(foundMain),
            'tailRotor=', Boolean(foundTail)
          );
        },
        undefined,
        (err) => {
          delete this._r22LoadingUrls[liveryId];
          console.error(`[GLB] Failed to load R22 (${liveryId}) from ${url}:`, err);
        }
      );
    }

    /**
     * Loads the user's high-detail MH-6 Peregrine (assets/peregrine.glb, decimated & rigged from Little Bird.fbx),
     * replaces the procedural Little Bird meshes, scales to true 1:1 MH-6 size (8.30m rotor),
     * centers the flat skid rails at (0, 0) flush on y = -1.22, wires up MainRotor & TailRotor pivots,
     * and snaps all nav/beacon/strobe/landing lights directly onto the airframe!
     */
    _loadPeregrineModel(lbGroup, lbBlurDisc) {
      this._lbGroup = lbGroup;
      this._lbBlurDisc = lbBlurDisc;
      this._liveryVariants = this._liveryVariants || {};
      this._liveryVariants.littlebird = this._liveryVariants.littlebird || {};
      this.activeLiveries = this.activeLiveries || {};
      if (!this.activeLiveries.littlebird) this.activeLiveries.littlebird = 'stock';
      // Hide legacy procedural Little Bird meshes so old model never flashes while GLB streams in
      if (lbGroup) {
        for (const ch of lbGroup.children) {
          if (!(ch.userData && ch.userData.persistAcrossLiveries)) ch.visible = false;
        }
      }
      // Lazy-load Peregrine GLB on first setModel/setLivery
    }

    _loadPeregrineVariant(liveryId, url) {
      if (typeof THREE.GLTFLoader === 'undefined') return;
      const lbGroup = this._lbGroup || (this.models.littlebird && this.models.littlebird.group);
      const lbBlurDisc = this._lbBlurDisc || (this.models.littlebird && this.models.littlebird.rotorBlurDisc);
      if (!lbGroup) return;
      this._liveryVariants = this._liveryVariants || {};
      this._liveryVariants.littlebird = this._liveryVariants.littlebird || {};
      this._liveryLoading = this._liveryLoading || {};
      const key = `littlebird:${liveryId}`;
      if (this._liveryVariants.littlebird[liveryId] || this._liveryLoading[key]) return;
      this._liveryLoading[key] = true;

      const loader = new THREE.GLTFLoader();

      loader.load(
        url,
        (gltf) => {
          delete this._liveryLoading[key];
          const root = gltf.scene;
          let foundMain = null;
          let foundTail = null;

          const glassMat = new THREE.MeshToonMaterial({
            color: 0x475569,
            transparent: false,
            opacity: 1.0,
            depthWrite: true,
            side: THREE.DoubleSide
          });

          root.traverse((obj) => {
            if (obj.name === 'MainRotor') foundMain = obj;
            if (obj.name === 'TailRotor') foundTail = obj;
            if (obj.name === 'Cylinder.001' || obj.name === 'Cylinder001') fallbackMainHub = obj;
            if (obj.name === 'Plane.001' || obj.name === 'Plane001') fallbackMainBlades = obj;
            if (obj.name === 'Circle.007' || obj.name === 'Circle007') fallbackTailMesh = obj;
            if (obj.isMesh) {
              obj.castShadow = true;
              obj.receiveShadow = true;
              const objName = (obj.name || '').toLowerCase();
              const mName = obj.material && obj.material.name ? obj.material.name.toLowerCase() : '';
              if (objName.includes('glass') || mName.includes('glass')) {
                obj.material = glassMat;
              } else if (obj.material) {
                const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
                mats.forEach((m) => {
                  m.side = THREE.DoubleSide;
                });
              }
            }
          });

          // Reconstruct MainRotor & TailRotor pivots for re-exported R22 liveries that flattened parent empties
          root.updateMatrixWorld(true);
          if (!foundMain && (fallbackMainBlades || fallbackMainHub)) {
            const mrPivot = new THREE.Group();
            mrPivot.name = 'MainRotor';
            const pivotCenter = new THREE.Vector3(0, 0.926, -0.138);
            if (fallbackMainBlades) {
              const mb = new THREE.Box3().setFromObject(fallbackMainBlades);
              mb.getCenter(pivotCenter);
            }
            mrPivot.position.copy(pivotCenter);
            root.add(mrPivot);
            mrPivot.updateMatrixWorld(true);
            if (fallbackMainHub) mrPivot.attach(fallbackMainHub);
            if (fallbackMainBlades) mrPivot.attach(fallbackMainBlades);
            foundMain = mrPivot;
          }
          if (!foundTail && fallbackTailMesh) {
            const trPivot = new THREE.Group();
            trPivot.name = 'TailRotor';
            const tb = new THREE.Box3().setFromObject(fallbackTailMesh);
            const tc = new THREE.Vector3();
            tb.getCenter(tc);
            trPivot.position.copy(tc);
            root.add(trPivot);
            trPivot.updateMatrixWorld(true);
            trPivot.attach(fallbackTailMesh);
            foundTail = trPivot;
          }

          const wrap = new THREE.Group();
          wrap.add(root);
          wrap.updateMatrixWorld(true);

          // True 1:1 MD-902 Explorer Peregrine scale: 10.3m main rotor diameter
          let scale = 0.00808;
          if (foundMain) {
            const mBox = new THREE.Box3().setFromObject(foundMain);
            const mSize = new THREE.Vector3();
            mBox.getSize(mSize);
            const rawRotorDia = Math.max(mSize.x, mSize.z);
            if (rawRotorDia > 1.0) scale = 10.31 / rawRotorDia;
          }
          wrap.scale.setScalar(scale);
          wrap.updateMatrixWorld(true);

          // Compute EXACT lowest vertex Y (trueMinY) directly from transformed non-rotor vertices
          // (never rely on Box3.setFromObject which over-expands rotated child AABBs and lifts skids off the pad!)
          const tmpV = new THREE.Vector3();
          let trueMinY = Infinity;
          root.traverse((obj) => {
            if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
            if ((obj.name || '').toLowerCase().startsWith('rotor')) return;
            const pos = obj.geometry.attributes.position;
            const mat = obj.matrixWorld;
            for (let i = 0; i < pos.count; i++) {
              tmpV.fromBufferAttribute(pos, i).applyMatrix4(mat);
              if (tmpV.y < trueMinY) trueMinY = tmpV.y;
            }
          });
          if (!isFinite(trueMinY)) {
            trueMinY = new THREE.Box3().setFromObject(wrap).min.y;
          }

          // Center (x = 0, z = 0) on the exact dead-level MD-902 skids midpoint (bottom 12 cm above trueMinY)
          let sMinX = Infinity, sMaxX = -Infinity, sMinZ = Infinity, sMaxZ = -Infinity;
          const skidCutY = trueMinY + 0.12;
          root.traverse((obj) => {
            if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
            if ((obj.name || '').toLowerCase().startsWith('rotor')) return;
            const pos = obj.geometry.attributes.position;
            const mat = obj.matrixWorld;
            for (let i = 0; i < pos.count; i++) {
              tmpV.fromBufferAttribute(pos, i).applyMatrix4(mat);
              if (tmpV.y <= skidCutY) {
                if (tmpV.x < sMinX) sMinX = tmpV.x;
                if (tmpV.x > sMaxX) sMaxX = tmpV.x;
                if (tmpV.z < sMinZ) sMinZ = tmpV.z;
                if (tmpV.z > sMaxZ) sMaxZ = tmpV.z;
              }
            }
          });
          const fallbackBox = new THREE.Box3().setFromObject(wrap);
          let cgX = isFinite(sMinX) && isFinite(sMaxX) ? (sMinX + sMaxX) * 0.5 : (fallbackBox.min.x + fallbackBox.max.x) * 0.5;
          let cgZ = isFinite(sMinZ) && isFinite(sMaxZ) ? (sMinZ + sMaxZ) * 0.5 : (fallbackBox.min.z + fallbackBox.max.z) * 0.5;
          if (foundMain) {
            const mp = new THREE.Vector3();
            foundMain.getWorldPosition(mp);
            cgX = mp.x;
            cgZ = mp.z;
          }

          wrap.position.set(
            -cgX,
            -1.22 - trueMinY,
            -cgZ
          );
          wrap.updateMatrixWorld(true);

          // Measure exact fuselage, nose, tail-fin, and belly coordinates for flush light mounting
          const finalBox = new THREE.Box3().setFromObject(wrap);
          const finalSize = new THREE.Vector3();
          finalBox.getSize(finalSize);
          const rotorBandY = finalBox.max.y - finalSize.y * 0.25;

          let noseMaxZ = -Infinity;
          let cabinMaxX = 0.68;
          let cabinMinX = -0.68;
          let tailMinZ = Infinity;
          let tailRearY = 0.35;
          let tailTopY = -Infinity;
          let tailTopZ = finalBox.min.z;
          let bellyMinY = -0.76;

          root.traverse((obj) => {
            if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
            const lname = (obj.name || '').toLowerCase();
            if (lname.startsWith('rotor_') || lname.startsWith('tail rotor_')) return;
            const pos = obj.geometry.attributes.position;
            const mat = obj.matrixWorld;
            for (let i = 0; i < pos.count; i++) {
              tmpV.fromBufferAttribute(pos, i).applyMatrix4(mat);
              if (tmpV.y < rotorBandY) {
                if (tmpV.y > -0.92 && Math.abs(tmpV.x) < 0.45 && tmpV.z > noseMaxZ) {
                  noseMaxZ = tmpV.z;
                }
                if (tmpV.z > -0.55 && tmpV.z < 0.85 && tmpV.y > -0.75 && tmpV.y < 0.25) {
                  if (tmpV.x > cabinMaxX) cabinMaxX = tmpV.x;
                  if (tmpV.x < cabinMinX) cabinMinX = tmpV.x;
                }
                if (Math.abs(tmpV.x) < 0.35 && Math.abs(tmpV.z) < 0.45 && tmpV.y > -0.95) {
                  if (tmpV.y < bellyMinY) bellyMinY = tmpV.y;
                }
                if (tmpV.z < tailMinZ && Math.abs(tmpV.x) < 0.45) {
                  tailMinZ = tmpV.z;
                  tailRearY = tmpV.y;
                }
              }
            }
          });

          let chinLowest = Infinity;
          let boomTopY = -Infinity;
          const midTailZ = isFinite(tailMinZ) ? tailMinZ * 0.60 : -2.6;
          root.traverse((obj) => {
            if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
            const lname = (obj.name || '').toLowerCase();
            if (lname.startsWith('rotor_') || lname.startsWith('tail rotor_')) return;
            const pos = obj.geometry.attributes.position;
            const mat = obj.matrixWorld;
            for (let i = 0; i < pos.count; i++) {
              tmpV.fromBufferAttribute(pos, i).applyMatrix4(mat);
              if (isFinite(noseMaxZ) && tmpV.z > noseMaxZ - 0.35 && tmpV.y > -0.92 && Math.abs(tmpV.x) < 0.35) {
                if (tmpV.y < chinLowest) chinLowest = tmpV.y;
              }
              if (isFinite(tailMinZ) && tmpV.z < tailMinZ + 0.95 && Math.abs(tmpV.x) < 0.45) {
                if (tmpV.y > tailTopY) {
                  tailTopY = tmpV.y;
                  tailTopZ = tmpV.z;
                }
              }
              if (Math.abs(tmpV.z - midTailZ) < 0.35 && Math.abs(tmpV.x) < 0.30) {
                if (tmpV.y > boomTopY) boomTopY = tmpV.y;
              }
            }
          });

          const noseChinY = isFinite(chinLowest) ? chinLowest + 0.14 : -0.45;
          this.models.littlebird.searchPos.set(0, noseChinY, isFinite(noseMaxZ) ? noseMaxZ - 0.02 : 1.55);
          this.models.littlebird.portNavPos = new THREE.Vector3(cabinMaxX + 0.02, -0.22, 0.15);
          this.models.littlebird.stbdNavPos = new THREE.Vector3(cabinMinX - 0.02, -0.22, 0.15);
          this.models.littlebird.aftNavPos = new THREE.Vector3(
            0,
            Math.max(-0.2, Math.min(1.0, tailRearY)),
            isFinite(tailMinZ) ? tailMinZ - 0.02 : -4.2
          );
          this.models.littlebird.beaconPos.set(
            0,
            isFinite(tailTopY) ? tailTopY + 0.04 : 1.35,
            isFinite(tailTopZ) ? tailTopZ : -4.1
          );
          this.models.littlebird.strobePos.set(
            0,
            isFinite(boomTopY) ? boomTopY + 0.04 : 0.45,
            midTailZ
          );
          this.models.littlebird.hookMountY = Math.max(-0.92, bellyMinY - 0.02);

          // Reset lbGroup transform to 1:1 meters, completely REMOVE all old procedural meshes
          // (including old lbExtWindshield / lbIntWindshield so zero remnants ever protrude!), and mount Peregrine GLB
          lbGroup.scale.setScalar(1.0);
          lbGroup.position.set(0, 0, 0);
          if (!this._peregrineStripped) {
            this._peregrineStripped = true;
            while (lbGroup.children.length > 0) {
              lbGroup.remove(lbGroup.children[0]);
            }
            this.lbExtWindshield = null;
            this.lbIntWindshield = null;
          }
          wrap.name = `littlebird_livery_${liveryId}`;
          wrap.visible = false;
          lbGroup.add(wrap);
          if (window.applyGlobalCelShading) {
            window.applyGlobalCelShading(wrap, { isHelicopter: true, outlineWidth: 0.013, addCreases: false });
          }

          this._liveryVariants.littlebird[liveryId] = {
            wrap,
            mainRotor: foundMain,
            tailRotor: foundTail,
            scale
          };
          if ((this.activeLiveries && this.activeLiveries.littlebird) === liveryId) {
            this._activateFleetVariant('littlebird', liveryId);
          }

          console.log(
            `[GLB] Loaded Peregrine (${liveryId}):`,
            'scale=', +scale.toFixed(4),
            'mainRotor=', Boolean(foundMain),
            'tailRotor=', Boolean(foundTail)
          );
        },
        undefined,
        (err) => {
          delete this._liveryLoading[key];
          console.error(`[GLB] Failed to load Peregrine (${liveryId}):`, err);
        }
      );
    }

    /**
     * Loads the user's high-detail Eurocopter Sparrow (assets/sparrow.glb, optimized & rigged from eurocopter.glb),
     * strips all old procedural MD500 meshes, scales to true 1:1 EC135 size (9.6m rotor),
     * grounds dead-level skids flush at y = -1.22 via exact trueMinY, centers on skids over (0, 0),
     * wires MainRotor & Fenestron TailRotor, applies clear windows & full comic-book cel-shading!
     */
    _loadSparrowModel(mdGroup, mdBlurDisc) {
      this._mdGroup = mdGroup;
      this._mdBlurDisc = mdBlurDisc;
      this._liveryVariants = this._liveryVariants || {};
      this._liveryVariants.md500 = this._liveryVariants.md500 || {};
      this.activeLiveries = this.activeLiveries || {};
      if (!this.activeLiveries.md500) this.activeLiveries.md500 = 'stock';
      // Hide legacy procedural MD500 meshes so old model never flashes while GLB streams in
      if (mdGroup) {
        for (const ch of mdGroup.children) {
          if (!(ch.userData && ch.userData.persistAcrossLiveries)) ch.visible = false;
        }
      }
      // Lazy-load Sparrow GLB on first setModel/setLivery
    }

    _loadSparrowVariant(liveryId, url) {
      if (typeof THREE.GLTFLoader === 'undefined') return;
      const mdGroup = this._mdGroup || (this.models.md500 && this.models.md500.group);
      const mdBlurDisc = this._mdBlurDisc || (this.models.md500 && this.models.md500.rotorBlurDisc);
      if (!mdGroup) return;
      this._liveryVariants = this._liveryVariants || {};
      this._liveryVariants.md500 = this._liveryVariants.md500 || {};
      this._liveryLoading = this._liveryLoading || {};
      const key = `md500:${liveryId}`;
      if (this._liveryVariants.md500[liveryId] || this._liveryLoading[key]) return;
      this._liveryLoading[key] = true;

      const loader = new THREE.GLTFLoader();

      loader.load(
        url,
        (gltf) => {
          delete this._liveryLoading[key];
          const root = gltf.scene;
          let foundMain = null;
          let foundTail = null;

          const glassMat = new THREE.MeshToonMaterial({
            color: 0x475569,
            transparent: false,
            opacity: 1.0,
            depthWrite: true,
            side: THREE.DoubleSide
          });

          root.traverse((obj) => {
            if (obj.name === 'MainRotor') foundMain = obj;
            if (obj.name === 'TailRotor') foundTail = obj;
            if (obj.name === 'Cylinder.001' || obj.name === 'Cylinder001') fallbackMainHub = obj;
            if (obj.name === 'Plane.001' || obj.name === 'Plane001') fallbackMainBlades = obj;
            if (obj.name === 'Circle.007' || obj.name === 'Circle007') fallbackTailMesh = obj;
            if (obj.isMesh) {
              obj.castShadow = true;
              obj.receiveShadow = true;
              const mName = obj.material && obj.material.name ? obj.material.name.toLowerCase() : '';
              if (mName === 'material_0' || mName.includes('glass')) {
                obj.material = glassMat;
              } else if (obj.material) {
                const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
                mats.forEach((m) => {
                  m.side = THREE.DoubleSide;
                });
              }
            }
          });

          // Reconstruct MainRotor & TailRotor pivots for re-exported R22 liveries that flattened parent empties
          root.updateMatrixWorld(true);
          if (!foundMain && (fallbackMainBlades || fallbackMainHub)) {
            const mrPivot = new THREE.Group();
            mrPivot.name = 'MainRotor';
            const pivotCenter = new THREE.Vector3(0, 0.926, -0.138);
            if (fallbackMainBlades) {
              const mb = new THREE.Box3().setFromObject(fallbackMainBlades);
              mb.getCenter(pivotCenter);
            }
            mrPivot.position.copy(pivotCenter);
            root.add(mrPivot);
            mrPivot.updateMatrixWorld(true);
            if (fallbackMainHub) mrPivot.attach(fallbackMainHub);
            if (fallbackMainBlades) mrPivot.attach(fallbackMainBlades);
            foundMain = mrPivot;
          }
          if (!foundTail && fallbackTailMesh) {
            const trPivot = new THREE.Group();
            trPivot.name = 'TailRotor';
            const tb = new THREE.Box3().setFromObject(fallbackTailMesh);
            const tc = new THREE.Vector3();
            tb.getCenter(tc);
            trPivot.position.copy(tc);
            root.add(trPivot);
            trPivot.updateMatrixWorld(true);
            trPivot.attach(fallbackTailMesh);
            foundTail = trPivot;
          }

          const wrap = new THREE.Group();
          wrap.add(root);
          wrap.updateMatrixWorld(true);

          // True 1:1 Eurocopter EC135 Sparrow scale: 9.6m main rotor diameter
          // Exact 1:1 Airbus AS350 / H125 scale vs R22 (7.67m): 10.69m main rotor diameter
          let scale = 1.02;
          if (foundMain) {
            const mBox = new THREE.Box3().setFromObject(foundMain);
            const mSize = new THREE.Vector3();
            mBox.getSize(mSize);
            const rawRotorDia = Math.max(mSize.x, mSize.z);
            if (rawRotorDia > 1.0) scale = 10.69 / rawRotorDia;
          }
          wrap.scale.setScalar(scale);
          wrap.updateMatrixWorld(true);

          // Compute exact lowest transformed non-rotor vertex (trueMinY) for 100% flush skid grounding
          const tmpV = new THREE.Vector3();
          let trueMinY = Infinity;
          root.traverse((obj) => {
            if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
            if (obj.parent && (obj.parent.name === 'MainRotor' || obj.parent.name === 'TailRotor')) return;
            const pos = obj.geometry.attributes.position;
            const mat = obj.matrixWorld;
            for (let i = 0; i < pos.count; i++) {
              tmpV.fromBufferAttribute(pos, i).applyMatrix4(mat);
              if (tmpV.y < trueMinY) trueMinY = tmpV.y;
            }
          });
          if (!isFinite(trueMinY)) trueMinY = new THREE.Box3().setFromObject(wrap).min.y;

          // Center (x = 0, z = 0) on the dead-level skid rails midpoint (bottom 12 cm above trueMinY)
          let sMinX = Infinity, sMaxX = -Infinity, sMinZ = Infinity, sMaxZ = -Infinity;
          const skidCutY = trueMinY + 0.12;
          root.traverse((obj) => {
            if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
            if (obj.parent && (obj.parent.name === 'MainRotor' || obj.parent.name === 'TailRotor')) return;
            const pos = obj.geometry.attributes.position;
            const mat = obj.matrixWorld;
            for (let i = 0; i < pos.count; i++) {
              tmpV.fromBufferAttribute(pos, i).applyMatrix4(mat);
              if (tmpV.y <= skidCutY) {
                if (tmpV.x < sMinX) sMinX = tmpV.x;
                if (tmpV.x > sMaxX) sMaxX = tmpV.x;
                if (tmpV.z < sMinZ) sMinZ = tmpV.z;
                if (tmpV.z > sMaxZ) sMaxZ = tmpV.z;
              }
            }
          });
          const fallbackBox = new THREE.Box3().setFromObject(wrap);
          let cgX = isFinite(sMinX) && isFinite(sMaxX) ? (sMinX + sMaxX) * 0.5 : (fallbackBox.min.x + fallbackBox.max.x) * 0.5;
          let cgZ = isFinite(sMinZ) && isFinite(sMaxZ) ? (sMinZ + sMaxZ) * 0.5 : (fallbackBox.min.z + fallbackBox.max.z) * 0.5;
          if (foundMain) {
            const mp = new THREE.Vector3();
            foundMain.getWorldPosition(mp);
            cgX = mp.x;
            cgZ = mp.z;
          }

          wrap.position.set(
            -cgX,
            -1.22 - trueMinY,
            -cgZ
          );
          wrap.updateMatrixWorld(true);

          // Measure exact nose, flanks, tail fin, and belly for flush light mounting
          const finalBox = new THREE.Box3().setFromObject(wrap);
          const finalSize = new THREE.Vector3();
          finalBox.getSize(finalSize);
          const rotorBandY = finalBox.max.y - finalSize.y * 0.22;

          let noseMaxZ = -Infinity;
          let cabinMaxX = 0.78;
          let cabinMinX = -0.78;
          let tailMinZ = Infinity;
          let tailRearY = 0.55;
          let tailTopY = -Infinity;
          let tailTopZ = finalBox.min.z;
          let bellyMinY = -0.76;

          root.traverse((obj) => {
            if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
            if (obj.parent && (obj.parent.name === 'MainRotor' || obj.parent.name === 'TailRotor')) return;
            const pos = obj.geometry.attributes.position;
            const mat = obj.matrixWorld;
            for (let i = 0; i < pos.count; i++) {
              tmpV.fromBufferAttribute(pos, i).applyMatrix4(mat);
              if (tmpV.y < rotorBandY) {
                if (tmpV.y > -0.90 && Math.abs(tmpV.x) < 0.55 && tmpV.z > noseMaxZ) noseMaxZ = tmpV.z;
                if (tmpV.z > -0.6 && tmpV.z < 1.5 && tmpV.y > -0.75 && tmpV.y < 0.35) {
                  if (tmpV.x > cabinMaxX) cabinMaxX = tmpV.x;
                  if (tmpV.x < cabinMinX) cabinMinX = tmpV.x;
                }
                if (Math.abs(tmpV.x) < 0.45 && Math.abs(tmpV.z) < 0.65 && tmpV.y > -0.92) {
                  if (tmpV.y < bellyMinY) bellyMinY = tmpV.y;
                }
                if (tmpV.z < tailMinZ && Math.abs(tmpV.x) < 0.45) {
                  tailMinZ = tmpV.z;
                  tailRearY = tmpV.y;
                }
              }
            }
          });

          let chinLowest = Infinity;
          let boomTopY = -Infinity;
          const midTailZ = isFinite(tailMinZ) ? tailMinZ * 0.60 : -3.2;
          root.traverse((obj) => {
            if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
            if (obj.parent && (obj.parent.name === 'MainRotor' || obj.parent.name === 'TailRotor')) return;
            const pos = obj.geometry.attributes.position;
            const mat = obj.matrixWorld;
            for (let i = 0; i < pos.count; i++) {
              tmpV.fromBufferAttribute(pos, i).applyMatrix4(mat);
              if (isFinite(noseMaxZ) && tmpV.z > noseMaxZ - 0.45 && tmpV.y > -0.90 && Math.abs(tmpV.x) < 0.40) {
                if (tmpV.y < chinLowest) chinLowest = tmpV.y;
              }
              if (isFinite(tailMinZ) && tmpV.z < tailMinZ + 1.1 && Math.abs(tmpV.x) < 0.35) {
                if (tmpV.y > tailTopY) {
                  tailTopY = tmpV.y;
                  tailTopZ = tmpV.z;
                }
              }
              if (Math.abs(tmpV.z - midTailZ) < 0.40 && Math.abs(tmpV.x) < 0.30) {
                if (tmpV.y > boomTopY) boomTopY = tmpV.y;
              }
            }
          });

          const noseChinY = isFinite(chinLowest) ? Math.min(-0.18, chinLowest + 0.14) : -0.45;
          this.models.md500.searchPos.set(0, noseChinY, isFinite(noseMaxZ) ? noseMaxZ - 0.03 : 2.1);
          this.models.md500.portNavPos = new THREE.Vector3(cabinMaxX + 0.03, -0.18, 0.25);
          this.models.md500.stbdNavPos = new THREE.Vector3(cabinMinX - 0.03, -0.18, 0.25);
          this.models.md500.aftNavPos = new THREE.Vector3(
            0,
            Math.max(0.0, Math.min(1.6, tailRearY)),
            isFinite(tailMinZ) ? tailMinZ - 0.03 : -5.8
          );
          this.models.md500.beaconPos.set(
            0,
            isFinite(tailTopY) ? tailTopY + 0.05 : 1.9,
            isFinite(tailTopZ) ? tailTopZ : -5.5
          );
          this.models.md500.strobePos.set(
            0,
            isFinite(boomTopY) ? boomTopY + 0.05 : 0.65,
            midTailZ
          );
          this.models.md500.hookMountY = Math.max(-0.92, bellyMinY - 0.02);

          // Remove all old procedural MD500 meshes & null old windshield refs (once)
          mdGroup.scale.setScalar(1.0);
          mdGroup.position.set(0, 0, 0);
          if (!this._sparrowStripped) {
            this._sparrowStripped = true;
            while (mdGroup.children.length > 0) {
              mdGroup.remove(mdGroup.children[0]);
            }
            this.md500ExtWindshield = null;
            this.md500IntWindshield = null;

            // Add cel-shaded turbine exhaust vent at the rear of the Sparrow's top mast fairing
            if (typeof window.buildSparrowMastExhaustVent === 'function') {
              const mastVent = window.buildSparrowMastExhaustVent();
              mdGroup.add(mastVent);
            }
          }
          wrap.name = `md500_livery_${liveryId}`;
          wrap.visible = false;
          mdGroup.add(wrap);

          if (window.applyGlobalCelShading) {
            window.applyGlobalCelShading(wrap, { isHelicopter: true, outlineWidth: 0.013, addCreases: false });
          }

          this._liveryVariants.md500[liveryId] = {
            wrap,
            mainRotor: foundMain,
            tailRotor: foundTail,
            scale
          };
          if ((this.activeLiveries && this.activeLiveries.md500) === liveryId) {
            this._activateFleetVariant('md500', liveryId);
          }

          console.log(
            `[GLB] Loaded Sparrow (${liveryId}):`,
            'scale=', +scale.toFixed(4),
            'mainRotor=', Boolean(foundMain),
            'tailRotor=', Boolean(foundTail)
          );
        },
        undefined,
        (err) => {
          delete this._liveryLoading[key];
          console.error(`[GLB] Failed to load Sparrow (${liveryId}):`, err);
        }
      );
    }

    /**
     * Loads the user's high-detail Raven / Huey (assets/raven.glb, rigged & optimized from huey.glb),
     * removes all old procedural UH-60 meshes, scales to heavy-lift 12.8m rotor diameter,
     * centers MainRotor mast & skids dead-on (0, 0) flush at y = -1.22, wires up MainRotor spinning,
     * and snaps all nav/beacon/strobe/landing lights directly onto the airframe!
     */
    _loadRavenModel(uhGroup, uhBlurDisc) {
      this._uhGroup = uhGroup;
      this._uhBlurDisc = uhBlurDisc;
      this._liveryVariants = this._liveryVariants || {};
      this._liveryVariants.uh60 = this._liveryVariants.uh60 || {};
      this.activeLiveries = this.activeLiveries || {};
      if (!this.activeLiveries.uh60) this.activeLiveries.uh60 = 'stock';
      // Hide legacy procedural UH-60 meshes so old Black Hawk model never flashes while Huey GLB streams in
      if (uhGroup) {
        for (const ch of uhGroup.children) {
          if (!(ch.userData && ch.userData.persistAcrossLiveries)) ch.visible = false;
        }
      }
      // Lazy-load Raven GLB on first setModel/setLivery
    }

    _loadRavenVariant(liveryId, url) {
      if (typeof THREE.GLTFLoader === 'undefined') return;
      const uhGroup = this._uhGroup || (this.models.uh60 && this.models.uh60.group);
      if (!uhGroup) return;
      this._liveryVariants = this._liveryVariants || {};
      this._liveryVariants.uh60 = this._liveryVariants.uh60 || {};
      this._liveryLoading = this._liveryLoading || {};
      const key = `uh60:${liveryId}`;
      if (this._liveryVariants.uh60[liveryId] || this._liveryLoading[key]) return;
      this._liveryLoading[key] = true;

      const loader = new THREE.GLTFLoader();

      const clearGlassMat = new THREE.MeshToonMaterial({
        color: 0x475569,
        transparent: false,
        opacity: 1.0,
        depthWrite: true,
        side: THREE.DoubleSide
      });
      const greenRoofGlassMat = new THREE.MeshToonMaterial({
        color: 0x3b4d4a,
        transparent: false,
        opacity: 1.0,
        depthWrite: true,
        side: THREE.DoubleSide
      });

      loader.load(
        url,
        (gltf) => {
          delete this._liveryLoading[key];
          const root = gltf.scene;
          let foundMain = null;
          let foundTail = null;
          let fallbackMainProp = null;
          let fallbackPropGround = null;
          let fallbackSubProp = null;

          root.traverse((obj) => {
            if (obj.name === 'MainRotor') foundMain = obj;
            if (obj.name === 'TailRotor') foundTail = obj;
            if (obj.name === 'Cylinder.001' || obj.name === 'Cylinder001') fallbackMainHub = obj;
            if (obj.name === 'Plane.001' || obj.name === 'Plane001') fallbackMainBlades = obj;
            if (obj.name === 'Circle.007' || obj.name === 'Circle007') fallbackTailMesh = obj;
            if (obj.name === 'main_prop') fallbackMainProp = obj;
            if (obj.name === 'prop_ground') fallbackPropGround = obj;
            if (obj.name === 'sub_prop') fallbackSubProp = obj;
            if (obj.isMesh) {
              const nm = (obj.name || '').toLowerCase();
              if (nm === 'grass') {
                obj.material = clearGlassMat;
                obj.castShadow = false;
                obj.receiveShadow = false;
                obj.userData._noCelOutline = true;
                return;
              }
              obj.castShadow = true;
              obj.receiveShadow = true;
              if (obj.material) {
                const mapMat = (m) => {
                  if (!m) return m;
                  const mn = (m.name || '').toLowerCase();
                  if (mn.includes('greenglass')) return greenRoofGlassMat;
                  if (mn.includes('uh1n_glass') || mn === 'clear') return clearGlassMat;
                  m.side = THREE.DoubleSide;
                  return m;
                };
                obj.material = Array.isArray(obj.material) ? obj.material.map(mapMat) : mapMat(obj.material);
              }
            }
          });

          // Handle Raven GLBs exported with original UH-1N rotor names ('prop_ground'/'main_prop' & 'sub_prop')
          if (!foundMain && (fallbackPropGround || fallbackMainProp)) {
            root.updateMatrixWorld(true);
            const rBox = new THREE.Box3();
            if (fallbackPropGround) rBox.expandByObject(fallbackPropGround);
            if (fallbackMainProp) rBox.expandByObject(fallbackMainProp);
            const hubCenter = new THREE.Vector3();
            rBox.getCenter(hubCenter);
            const mrPivot = new THREE.Group();
            mrPivot.name = 'MainRotor';
            mrPivot.position.copy(hubCenter);
            root.add(mrPivot);
            mrPivot.updateMatrixWorld(true);
            if (fallbackPropGround) mrPivot.attach(fallbackPropGround);
            if (fallbackMainProp) mrPivot.attach(fallbackMainProp);
            foundMain = mrPivot;
          }
          if (!foundTail && fallbackSubProp) {
            root.updateMatrixWorld(true);
            const tBox = new THREE.Box3().setFromObject(fallbackSubProp);
            const tCenter = new THREE.Vector3();
            tBox.getCenter(tCenter);
            const trPivot = new THREE.Group();
            trPivot.name = 'TailRotor';
            trPivot.position.copy(tCenter);
            root.add(trPivot);
            trPivot.updateMatrixWorld(true);
            trPivot.attach(fallbackSubProp);
            foundTail = trPivot;
          }

          // Reconstruct MainRotor & TailRotor pivots for re-exported R22 liveries that flattened parent empties
          root.updateMatrixWorld(true);
          if (!foundMain && (fallbackMainBlades || fallbackMainHub)) {
            const mrPivot = new THREE.Group();
            mrPivot.name = 'MainRotor';
            const pivotCenter = new THREE.Vector3(0, 0.926, -0.138);
            if (fallbackMainBlades) {
              const mb = new THREE.Box3().setFromObject(fallbackMainBlades);
              mb.getCenter(pivotCenter);
            }
            mrPivot.position.copy(pivotCenter);
            root.add(mrPivot);
            mrPivot.updateMatrixWorld(true);
            if (fallbackMainHub) mrPivot.attach(fallbackMainHub);
            if (fallbackMainBlades) mrPivot.attach(fallbackMainBlades);
            foundMain = mrPivot;
          }
          if (!foundTail && fallbackTailMesh) {
            const trPivot = new THREE.Group();
            trPivot.name = 'TailRotor';
            const tb = new THREE.Box3().setFromObject(fallbackTailMesh);
            const tc = new THREE.Vector3();
            tb.getCenter(tc);
            trPivot.position.copy(tc);
            root.add(trPivot);
            trPivot.updateMatrixWorld(true);
            trPivot.attach(fallbackTailMesh);
            foundTail = trPivot;
          }

          const wrap = new THREE.Group();
          wrap.add(root);
          wrap.updateMatrixWorld(true);

          // Exact 1:1 Bell UH-1N Twin Huey scale vs R22 (7.67m): 14.63m (48 ft) main rotor diameter
          let scale = 0.00939;
          if (foundMain) {
            const mBox = new THREE.Box3().setFromObject(foundMain);
            const mSize = new THREE.Vector3();
            mBox.getSize(mSize);
            const rawRotorDia = Math.max(mSize.x, mSize.z);
            if (rawRotorDia > 10) scale = 14.63 / rawRotorDia;
          }
          wrap.scale.setScalar(scale);
          wrap.updateMatrixWorld(true);

          // Ground exact lowest skid vertex (excluding rotors) flush on y = -1.22,
          // and center (x = 0, z = 0) on the MainRotor mast shaft!
          const tmpV = new THREE.Vector3();
          let trueMinY = Infinity;
          root.traverse((obj) => {
            if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
            const pName = obj.parent ? obj.parent.name : '';
            if (pName === 'MainRotor' || pName === 'TailRotor') return;
            const pos = obj.geometry.attributes.position;
            const mat = obj.matrixWorld;
            for (let i = 0; i < pos.count; i++) {
              tmpV.fromBufferAttribute(pos, i).applyMatrix4(mat);
              if (tmpV.y < trueMinY) trueMinY = tmpV.y;
            }
          });
          const scaledBox = new THREE.Box3().setFromObject(wrap);
          if (!isFinite(trueMinY)) trueMinY = scaledBox.min.y;

          let cgX = (scaledBox.min.x + scaledBox.max.x) * 0.5;
          let cgZ = (scaledBox.min.z + scaledBox.max.z) * 0.5;
          if (foundMain) {
            const mastPos = new THREE.Vector3();
            foundMain.getWorldPosition(mastPos);
            cgX = mastPos.x;
            cgZ = mastPos.z;
          }

          wrap.position.set(
            -cgX,
            -1.22 - trueMinY,
            -cgZ
          );
          wrap.updateMatrixWorld(true);

          // Measure exact fuselage, nose, tail-fin, and belly coordinates for flush light mounting
          const finalBox = new THREE.Box3().setFromObject(wrap);
          const finalSize = new THREE.Vector3();
          finalBox.getSize(finalSize);
          const rotorBandY = finalBox.max.y - finalSize.y * 0.16;

          let noseMaxZ = -Infinity;
          let cabinMaxX = 1.25;
          let cabinMinX = -1.25;
          let tailMinZ = Infinity;
          let tailRearY = 0.8;
          let tailTopY = -Infinity;
          let tailTopZ = finalBox.min.z;
          let bellyMinY = -0.65;

          root.traverse((obj) => {
            if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
            if (obj.name === 'MainRotor' || obj.name === 'TailRotor') return;
            const pos = obj.geometry.attributes.position;
            const mat = obj.matrixWorld;
            for (let i = 0; i < pos.count; i++) {
              tmpV.fromBufferAttribute(pos, i).applyMatrix4(mat);
              if (tmpV.y < rotorBandY) {
                if (tmpV.y > -0.85 && tmpV.y < 1.35 && Math.abs(tmpV.x) < 0.85 && tmpV.z > noseMaxZ) {
                  noseMaxZ = tmpV.z;
                }
                if (tmpV.z > -1.2 && tmpV.z < 1.8 && tmpV.y > -0.75 && tmpV.y < 0.85) {
                  if (tmpV.x > cabinMaxX) cabinMaxX = tmpV.x;
                  if (tmpV.x < cabinMinX) cabinMinX = tmpV.x;
                }
                if (Math.abs(tmpV.x) < 0.65 && Math.abs(tmpV.z) < 0.85 && tmpV.y > -0.88) {
                  if (tmpV.y < bellyMinY) bellyMinY = tmpV.y;
                }
                if (tmpV.z < tailMinZ && Math.abs(tmpV.x) < 0.65) {
                  tailMinZ = tmpV.z;
                  tailRearY = tmpV.y;
                }
              }
            }
          });

          let chinLowest = Infinity;
          let boomTopY = -Infinity;
          const midTailZ = isFinite(tailMinZ) ? tailMinZ * 0.58 : -4.8;
          root.traverse((obj) => {
            if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
            if (obj.name === 'MainRotor' || obj.name === 'TailRotor') return;
            const pos = obj.geometry.attributes.position;
            const mat = obj.matrixWorld;
            for (let i = 0; i < pos.count; i++) {
              tmpV.fromBufferAttribute(pos, i).applyMatrix4(mat);
              if (isFinite(noseMaxZ) && tmpV.z > noseMaxZ - 0.55 && tmpV.y > -0.88 && tmpV.y < 1.35 && Math.abs(tmpV.x) < 0.65) {
                if (tmpV.y < chinLowest) chinLowest = tmpV.y;
              }
              if (isFinite(tailMinZ) && tmpV.z < tailMinZ + 1.4 && Math.abs(tmpV.x) < 0.55) {
                if (tmpV.y > tailTopY) {
                  tailTopY = tmpV.y;
                  tailTopZ = tmpV.z;
                }
              }
              if (Math.abs(tmpV.z - midTailZ) < 0.45 && Math.abs(tmpV.x) < 0.45 && tmpV.y < 2.05) {
                if (tmpV.y > boomTopY) boomTopY = tmpV.y;
              }
            }
          });

          const noseChinY = isFinite(chinLowest) ? chinLowest + 0.16 : -0.35;
          this.models.uh60.searchPos.set(0, noseChinY, isFinite(noseMaxZ) ? noseMaxZ - 0.04 : 3.2);
          this.models.uh60.portNavPos = new THREE.Vector3(cabinMaxX + 0.04, 0.05, 0.25);
          this.models.uh60.stbdNavPos = new THREE.Vector3(cabinMinX - 0.04, 0.05, 0.25);
          this.models.uh60.aftNavPos = new THREE.Vector3(
            0,
            Math.max(0.2, Math.min(2.6, tailRearY)),
            isFinite(tailMinZ) ? tailMinZ - 0.04 : -8.5
          );
          this.models.uh60.beaconPos.set(
            0,
            isFinite(tailTopY) ? tailTopY + 0.06 : 3.4,
            isFinite(tailTopZ) ? tailTopZ : -8.2
          );
          this.models.uh60.strobePos.set(
            0,
            isFinite(boomTopY) ? boomTopY + 0.06 : 1.15,
            midTailZ
          );
          this.models.uh60.hookMountY = Math.max(-0.92, bellyMinY - 0.02);

          // Reset uhGroup to 1:1 meters, completely REMOVE all old procedural UH-60 meshes (once), and mount Raven GLB
          uhGroup.scale.setScalar(1.0);
          uhGroup.position.set(0, 0, 0);
          if (!this._ravenStripped) {
            this._ravenStripped = true;
            while (uhGroup.children.length > 0) {
              uhGroup.remove(uhGroup.children[0]);
            }
          }
          wrap.name = `uh60_livery_${liveryId}`;
          wrap.visible = false;
          uhGroup.add(wrap);
          if (window.applyGlobalCelShading) {
            window.applyGlobalCelShading(wrap, { isHelicopter: true, outlineWidth: 0.015, addCreases: false });
          }

          this._liveryVariants.uh60[liveryId] = {
            wrap,
            mainRotor: foundMain,
            tailRotor: foundTail,
            scale
          };
          if ((this.activeLiveries && this.activeLiveries.uh60) === liveryId) {
            this._activateFleetVariant('uh60', liveryId);
          }

          console.log(
            `[GLB] Loaded Raven UH-1N (${liveryId}):`,
            'scale=', +scale.toFixed(5),
            'mainRotor=', Boolean(foundMain),
            'tailRotor=', Boolean(foundTail)
          );
        },
        undefined,
        (err) => {
          delete this._liveryLoading[key];
          console.error(`[GLB] Failed to load Raven (${liveryId}):`, err);
        }
      );
    }

    /**
     * Gull (HAL ALH Dhruv twin-turbine heavy utility helicopter, assets/liveries/gull_*.glb)
     * 1:1 real-world 13.20m main rotor diameter, skids grounded flush on y = -1.22,
     * opaque conforming slate-grey glazing, cel shading, and centered 4-blade main/tail rotors.
     */
    _buildGullAirframe() {
      const gullGroup = new THREE.Group();
      gullGroup.visible = false;
      this.bodyTiltGroup.add(gullGroup);

      const blurGeo = new THREE.CircleGeometry(4.2, 44);
      blurGeo.rotateX(-Math.PI / 2);
      const blurMat = new THREE.MeshBasicMaterial({
        map: createFleetRotorBlurTexture(4),
        transparent: true,
        opacity: 0.48,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const gullBlurDisc = new THREE.Mesh(blurGeo, blurMat);
      gullBlurDisc.userData._noCelOutline = true;
      gullBlurDisc.userData._noCelCrease = true;
      gullBlurDisc.userData._isRotorBlurDisc = true;

      const fallbackMainRotor = new THREE.Group();
      const fallbackTailRotor = new THREE.Group();
      gullGroup.add(fallbackMainRotor, fallbackTailRotor);

      this._gullGroup = gullGroup;
      this.models.gull = {
        group: gullGroup,
        mainRotor: fallbackMainRotor,
        rotorBlurDisc: gullBlurDisc,
        tailRotor: fallbackTailRotor,
        bladeAssemblies: [],
        strobePos: new THREE.Vector3(0, 1.4, -6.0),
        beaconPos: new THREE.Vector3(0, 3.8, -10.4),
        searchPos: new THREE.Vector3(0, -0.5, 4.8),
        hookMountY: -0.92
      };

      this._liveryVariants = this._liveryVariants || {};
      this._liveryVariants.gull = this._liveryVariants.gull || {};
      this.activeLiveries = this.activeLiveries || {};
      if (!this.activeLiveries.gull) this.activeLiveries.gull = 'stock';
      // Lazy-load Gull GLB on first setModel/setLivery
    }

    _loadGullVariant(liveryId, url) {
      if (typeof THREE.GLTFLoader === 'undefined') return;
      const gullGroup = this._gullGroup || (this.models.gull && this.models.gull.group);
      if (!gullGroup) return;
      this._liveryVariants = this._liveryVariants || {};
      this._liveryVariants.gull = this._liveryVariants.gull || {};
      this._liveryLoading = this._liveryLoading || {};
      const key = `gull:${liveryId}`;
      if (this._liveryVariants.gull[liveryId] || this._liveryLoading[key]) return;
      this._liveryLoading[key] = true;

      const loader = new THREE.GLTFLoader();
      const clearGlassMat = new THREE.MeshToonMaterial({
        color: 0x475569,
        transparent: false,
        opacity: 1.0,
        depthWrite: true,
        side: THREE.DoubleSide
      });

      loader.load(
        url,
        (gltf) => {
          delete this._liveryLoading[key];
          const root = gltf.scene;
          let foundMain = null;
          let foundTail = null;

          root.traverse((obj) => {
            if (obj.name === 'MainRotor') foundMain = obj;
            if (obj.name === 'TailRotor') foundTail = obj;
            if (obj.name === 'Cylinder.001' || obj.name === 'Cylinder001') fallbackMainHub = obj;
            if (obj.name === 'Plane.001' || obj.name === 'Plane001') fallbackMainBlades = obj;
            if (obj.name === 'Circle.007' || obj.name === 'Circle007') fallbackTailMesh = obj;
            if (obj.isMesh) {
              const nm = (obj.name || '').toLowerCase();
              if (nm === 'glass' || nm.includes('window')) {
                obj.material = clearGlassMat;
                obj.castShadow = false;
                obj.receiveShadow = true;
                obj.userData._noCelOutline = true;
                return;
              }
              obj.castShadow = true;
              obj.receiveShadow = true;
              if (obj.material) {
                const mapMat = (m) => {
                  if (!m) return m;
                  const mn = (m.name || '').toLowerCase();
                  if (mn.includes('glass')) return clearGlassMat;
                  m.side = THREE.DoubleSide;
                  return m;
                };
                obj.material = Array.isArray(obj.material) ? obj.material.map(mapMat) : mapMat(obj.material);
              }
            }
          });

          // Reconstruct MainRotor & TailRotor pivots for re-exported R22 liveries that flattened parent empties
          root.updateMatrixWorld(true);
          if (!foundMain && (fallbackMainBlades || fallbackMainHub)) {
            const mrPivot = new THREE.Group();
            mrPivot.name = 'MainRotor';
            const pivotCenter = new THREE.Vector3(0, 0.926, -0.138);
            if (fallbackMainBlades) {
              const mb = new THREE.Box3().setFromObject(fallbackMainBlades);
              mb.getCenter(pivotCenter);
            }
            mrPivot.position.copy(pivotCenter);
            root.add(mrPivot);
            mrPivot.updateMatrixWorld(true);
            if (fallbackMainHub) mrPivot.attach(fallbackMainHub);
            if (fallbackMainBlades) mrPivot.attach(fallbackMainBlades);
            foundMain = mrPivot;
          }
          if (!foundTail && fallbackTailMesh) {
            const trPivot = new THREE.Group();
            trPivot.name = 'TailRotor';
            const tb = new THREE.Box3().setFromObject(fallbackTailMesh);
            const tc = new THREE.Vector3();
            tb.getCenter(tc);
            trPivot.position.copy(tc);
            root.add(trPivot);
            trPivot.updateMatrixWorld(true);
            trPivot.attach(fallbackTailMesh);
            foundTail = trPivot;
          }

          const wrap = new THREE.Group();
          wrap.add(root);
          wrap.updateMatrixWorld(true);

          // Exact 1:1 HAL ALH Dhruv scale vs R22 (12.89m fuselage length, ~4.2m height) + exact radial tip distance
          let scale = 0.914;
          let rawTipRadius = 7.9;
          if (foundMain) {
            const mBox = new THREE.Box3().setFromObject(foundMain);
            const mSize = new THREE.Vector3();
            mBox.getSize(mSize);
            const rawRotorDia = Math.max(mSize.x, mSize.z);
            if (rawRotorDia > 1.0) scale = 10.24 / rawRotorDia;
            if (foundMain.geometry && foundMain.geometry.attributes.position) {
              const mPos = foundMain.geometry.attributes.position;
              let maxR = 0;
              for (let i = 0; i < mPos.count; i++) {
                const r = Math.hypot(mPos.getX(i), mPos.getZ(i));
                if (r > maxR) maxR = r;
              }
              if (maxR > 1.0) rawTipRadius = maxR;
            }
          }
          wrap.scale.setScalar(scale);
          wrap.updateMatrixWorld(true);

          // Ground exact lowest skid vertex flush on y = -1.22 & center (x=0, z=0) on MainRotor mast
          const tmpV = new THREE.Vector3();
          let trueMinY = Infinity;
          root.traverse((obj) => {
            if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
            if (obj.name === 'MainRotor' || obj.name === 'TailRotor') return;
            const pos = obj.geometry.attributes.position;
            const mat = obj.matrixWorld;
            for (let i = 0; i < pos.count; i++) {
              tmpV.fromBufferAttribute(pos, i).applyMatrix4(mat);
              if (tmpV.y < trueMinY) trueMinY = tmpV.y;
            }
          });
          const scaledBox = new THREE.Box3().setFromObject(wrap);
          if (!isFinite(trueMinY)) trueMinY = scaledBox.min.y;

          let cgX = 0;
          let cgZ = 0;
          if (foundMain) {
            const mastPos = new THREE.Vector3();
            foundMain.getWorldPosition(mastPos);
            cgX = mastPos.x;
            cgZ = mastPos.z;
          }

          wrap.position.set(-cgX, -1.22 - trueMinY, -cgZ);
          wrap.updateMatrixWorld(true);

          // Measure flush light mounts from final world-space fuselage bounds
          const finalBox = new THREE.Box3().setFromObject(wrap);
          this.models.gull.searchPos.set(0, -0.45, Math.min(5.8, finalBox.max.z - 0.15));
          this.models.gull.portNavPos = new THREE.Vector3(1.38, 0.25, 0.40);
          this.models.gull.stbdNavPos = new THREE.Vector3(-1.38, 0.25, 0.40);
          this.models.gull.aftNavPos = new THREE.Vector3(0, 1.55, finalBox.min.z + 0.10);
          this.models.gull.beaconPos.set(0, 3.88, -11.15);
          this.models.gull.strobePos.set(0, 1.48, -6.2);
          this.models.gull.hookMountY = -0.92;

          wrap.name = `gull_livery_${liveryId}`;
          wrap.visible = false;
          gullGroup.add(wrap);
          if (window.applyGlobalCelShading) {
            window.applyGlobalCelShading(wrap, { isHelicopter: true, outlineWidth: 0.015, addCreases: false });
          }

          this._liveryVariants.gull[liveryId] = {
            wrap,
            mainRotor: foundMain,
            tailRotor: foundTail,
            scale,
            rawTipRadius
          };
          if ((this.activeLiveries && this.activeLiveries.gull) === liveryId) {
            this._activateFleetVariant('gull', liveryId);
          }

          console.log(
            `[GLB] Loaded Gull ALH (${liveryId}):`,
            'scale=', +scale.toFixed(4),
            'mainRotor=', Boolean(foundMain),
            'tailRotor=', Boolean(foundTail)
          );
        },
        undefined,
        (err) => {
          delete this._liveryLoading[key];
          console.error(`[GLB] Failed to load Gull (${liveryId}):`, err);
        }
      );
    }

    /**
     * Paladin (Sikorsky SH-60B Seahawk twin-turbine heavy-lift flagship, assets/liveries/paladin_*.glb)
     * 1:1 15.20m 4-blade swept-tip main rotor, 4-blade starboard tail rotor, twin T700 HIRSS exhausts,
     * tricycle landing gear, and opaque slate-grey tactical glass.
     */
    _buildPaladinAirframe() {
      const palGroup = new THREE.Group();
      palGroup.visible = false;
      this.bodyTiltGroup.add(palGroup);

      // High-RPM spinning rotor blur disc (auto-aligned to MainRotor hub & exact radial blade-tip span on GLB load)
      const blurGeo = new THREE.CircleGeometry(7.60, 48);
      blurGeo.rotateX(-Math.PI / 2);
      const blurMat = new THREE.MeshBasicMaterial({
        map: createFleetRotorBlurTexture(4),
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const palBlurDisc = new THREE.Mesh(blurGeo, blurMat);
      palBlurDisc.userData._noCelOutline = true;
      palBlurDisc.userData._noCelCrease = true;
      palBlurDisc.userData._isRotorBlurDisc = true;
      palBlurDisc.position.set(0, 2.74, 0);
      palGroup.add(palBlurDisc);

      // Network-safe fallback rotor groups until GLB finishes streaming
      const fallbackMainRotor = new THREE.Group();
      const fallbackTailRotor = new THREE.Group();
      palGroup.add(fallbackMainRotor, fallbackTailRotor);

      this._paladinGroup = palGroup;
      this.models.paladin = {
        group: palGroup,
        mainRotor: fallbackMainRotor,
        rotorBlurDisc: palBlurDisc,
        tailRotor: fallbackTailRotor,
        bladeAssemblies: [],
        strobePos: new THREE.Vector3(0, 1.52, -7.8),
        beaconPos: new THREE.Vector3(0, 3.92, -11.35),
        searchPos: new THREE.Vector3(0, -0.45, 5.2),
        portNavPos: new THREE.Vector3(1.42, 0.18, 0.35),
        stbdNavPos: new THREE.Vector3(-1.42, 0.18, 0.35),
        aftNavPos: new THREE.Vector3(0, 1.85, -10.9),
        hookMountY: -0.92
      };

      this._liveryVariants = this._liveryVariants || {};
      this._liveryVariants.paladin = this._liveryVariants.paladin || {};
      this.activeLiveries = this.activeLiveries || {};
      if (!this.activeLiveries.paladin) this.activeLiveries.paladin = 'stock';
      // Lazy-load Paladin GLB on first setModel/setLivery
    }

    _loadPaladinVariant(liveryId, url) {
      if (typeof THREE.GLTFLoader === 'undefined') return;
      const palGroup = this._paladinGroup || (this.models.paladin && this.models.paladin.group);
      if (!palGroup) return;
      this._liveryVariants = this._liveryVariants || {};
      this._liveryVariants.paladin = this._liveryVariants.paladin || {};
      this._liveryLoading = this._liveryLoading || {};
      const key = `paladin:${liveryId}`;
      if (this._liveryVariants.paladin[liveryId] || this._liveryLoading[key]) return;
      this._liveryLoading[key] = true;

      const loader = new THREE.GLTFLoader();
      const clearGlassMat = new THREE.MeshToonMaterial({
        color: 0x475569,
        transparent: false,
        opacity: 1.0,
        depthWrite: true,
        side: THREE.DoubleSide
      });

      loader.load(
        url,
        (gltf) => {
          delete this._liveryLoading[key];
          const root = gltf.scene;
          let foundMain = null;
          let foundTail = null;

          root.traverse((obj) => {
            if (obj.name === 'MainRotor') foundMain = obj;
            if (obj.name === 'TailRotor') foundTail = obj;
            if (obj.name === 'Cylinder.001' || obj.name === 'Cylinder001') fallbackMainHub = obj;
            if (obj.name === 'Plane.001' || obj.name === 'Plane001') fallbackMainBlades = obj;
            if (obj.name === 'Circle.007' || obj.name === 'Circle007') fallbackTailMesh = obj;
            if (obj.isMesh) {
              const nm = (obj.name || '').toLowerCase();
              if (nm === 'glass' || nm.includes('window')) {
                obj.material = clearGlassMat;
                obj.castShadow = false;
                obj.receiveShadow = true;
                obj.userData._noCelOutline = true;
                return;
              }
              obj.castShadow = true;
              obj.receiveShadow = true;
              if (obj.material) {
                const mapMat = (m) => {
                  if (!m) return m;
                  const mn = (m.name || '').toLowerCase();
                  if (mn.includes('glass')) return clearGlassMat;
                  m.side = THREE.DoubleSide;
                  return m;
                };
                obj.material = Array.isArray(obj.material) ? obj.material.map(mapMat) : mapMat(obj.material);
              }
            }
          });

          // Reconstruct MainRotor & TailRotor pivots for re-exported R22 liveries that flattened parent empties
          root.updateMatrixWorld(true);
          if (!foundMain && (fallbackMainBlades || fallbackMainHub)) {
            const mrPivot = new THREE.Group();
            mrPivot.name = 'MainRotor';
            const pivotCenter = new THREE.Vector3(0, 0.926, -0.138);
            if (fallbackMainBlades) {
              const mb = new THREE.Box3().setFromObject(fallbackMainBlades);
              mb.getCenter(pivotCenter);
            }
            mrPivot.position.copy(pivotCenter);
            root.add(mrPivot);
            mrPivot.updateMatrixWorld(true);
            if (fallbackMainHub) mrPivot.attach(fallbackMainHub);
            if (fallbackMainBlades) mrPivot.attach(fallbackMainBlades);
            foundMain = mrPivot;
          }
          if (!foundTail && fallbackTailMesh) {
            const trPivot = new THREE.Group();
            trPivot.name = 'TailRotor';
            const tb = new THREE.Box3().setFromObject(fallbackTailMesh);
            const tc = new THREE.Vector3();
            tb.getCenter(tc);
            trPivot.position.copy(tc);
            root.add(trPivot);
            trPivot.updateMatrixWorld(true);
            trPivot.attach(fallbackTailMesh);
            foundTail = trPivot;
          }

          const wrap = new THREE.Group();
          wrap.add(root);
          wrap.updateMatrixWorld(true);

          // Exact 1:1 SH-60B Seahawk scale (15.20m rotor diameter) + true radial blade-tip distance for blur disc
          let scale = 1.2852;
          let rawTipRadius = 6.885;
          if (foundMain) {
            let maxR = 0;
            foundMain.traverse((ch) => {
              if (!ch.isMesh || !ch.geometry || !ch.geometry.attributes.position) return;
              const mPos = ch.geometry.attributes.position;
              for (let i = 0; i < mPos.count; i++) {
                const r = Math.hypot(mPos.getX(i), mPos.getZ(i));
                if (r > maxR) maxR = r;
              }
            });
            if (maxR > 1.0) {
              rawTipRadius = maxR;
              // Exact 1:1 SH-60B Seahawk true tip-to-tip rotor diameter (16.36m, ~15.2m fuselage)
              scale = 16.36 / (maxR * 2);
            }
          }
          wrap.scale.setScalar(scale);
          wrap.updateMatrixWorld(true);

          // Ground exact lowest wheel vertex flush on y = -1.22 & center (x=0, z=0) on MainRotor mast
          const tmpV = new THREE.Vector3();
          let trueMinY = Infinity;
          root.traverse((obj) => {
            if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
            if (obj.name === 'MainRotor' || obj.name === 'TailRotor') return;
            const pos = obj.geometry.attributes.position;
            const mat = obj.matrixWorld;
            for (let i = 0; i < pos.count; i++) {
              tmpV.fromBufferAttribute(pos, i).applyMatrix4(mat);
              if (tmpV.y < trueMinY) trueMinY = tmpV.y;
            }
          });
          const scaledBox = new THREE.Box3().setFromObject(wrap);
          if (!isFinite(trueMinY)) trueMinY = scaledBox.min.y;

          let cgX = 0;
          let cgZ = 0;
          if (foundMain) {
            const mastPos = new THREE.Vector3();
            foundMain.getWorldPosition(mastPos);
            cgX = mastPos.x;
            cgZ = mastPos.z;
          }

          wrap.position.set(-cgX, -1.22 - trueMinY, -cgZ);
          wrap.updateMatrixWorld(true);

          // Flush light mounts from final world-space fuselage bounds
          const finalBox = new THREE.Box3().setFromObject(wrap);
          this.models.paladin.searchPos.set(0, -0.42, Math.min(5.4, finalBox.max.z - 0.20));
          this.models.paladin.portNavPos = new THREE.Vector3(1.42, 0.18, 0.35);
          this.models.paladin.stbdNavPos = new THREE.Vector3(-1.42, 0.18, 0.35);
          this.models.paladin.aftNavPos = new THREE.Vector3(0, 1.85, finalBox.min.z + 0.15);
          this.models.paladin.beaconPos.set(0, 3.92, -11.35);
          this.models.paladin.strobePos.set(0, 1.52, -7.8);
          this.models.paladin.hookMountY = -0.92;

          wrap.name = `paladin_livery_${liveryId}`;
          wrap.visible = false;
          palGroup.add(wrap);
          if (window.applyGlobalCelShading) {
            window.applyGlobalCelShading(wrap, { isHelicopter: true, outlineWidth: 0.015, addCreases: false });
          }

          this._liveryVariants.paladin[liveryId] = {
            wrap,
            mainRotor: foundMain,
            tailRotor: foundTail,
            scale,
            rawTipRadius
          };
          if ((this.activeLiveries && this.activeLiveries.paladin) === liveryId) {
            this._activateFleetVariant('paladin', liveryId);
          }

          console.log(
            `[GLB] Loaded Paladin SH-60B (${liveryId}):`,
            'scale=', +scale.toFixed(4),
            'mainRotor=', Boolean(foundMain),
            'tailRotor=', Boolean(foundTail)
          );
        },
        undefined,
        (err) => {
          delete this._liveryLoading[key];
          console.error(`[GLB] Failed to load Paladin (${liveryId}):`, err);
        }
      );
    }

    /**
     * Albatross (Airbus Helicopters AS365 Dauphin twin-turbine high-speed cruiser, assets/liveries/albatross_*.glb)
     * 1:1 11.94m 4-blade main rotor, shrouded Fenestron tail rotor, twin Arriel 2C exhausts,
     * tricycle wheeled landing gear, and opaque slate-grey glass.
     */
    _buildAlbatrossAirframe() {
      const albGroup = new THREE.Group();
      albGroup.visible = false;
      this.bodyTiltGroup.add(albGroup);

      const blurGeo = new THREE.CircleGeometry(5.97, 48);
      blurGeo.rotateX(-Math.PI / 2);
      const blurMat = new THREE.MeshBasicMaterial({
        map: createFleetRotorBlurTexture(4),
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const albBlurDisc = new THREE.Mesh(blurGeo, blurMat);
      albBlurDisc.userData._noCelOutline = true;
      albBlurDisc.userData._noCelCrease = true;
      albBlurDisc.userData._isRotorBlurDisc = true;
      albBlurDisc.position.set(0, 2.13, 0);
      albGroup.add(albBlurDisc);

      const fallbackMainRotor = new THREE.Group();
      const fallbackTailRotor = new THREE.Group();
      albGroup.add(fallbackMainRotor, fallbackTailRotor);

      this._albatrossGroup = albGroup;
      this.models.albatross = {
        group: albGroup,
        mainRotor: fallbackMainRotor,
        rotorBlurDisc: albBlurDisc,
        tailRotor: fallbackTailRotor,
        bladeAssemblies: [],
        strobePos: new THREE.Vector3(0, 0.96, -5.2),
        beaconPos: new THREE.Vector3(0, 2.65, -7.85),
        searchPos: new THREE.Vector3(0, -0.58, 3.85),
        portNavPos: new THREE.Vector3(1.12, -0.18, 0.30),
        stbdNavPos: new THREE.Vector3(-1.12, -0.18, 0.30),
        aftNavPos: new THREE.Vector3(0, 1.15, -8.15),
        hookMountY: -0.92
      };

      this._liveryVariants = this._liveryVariants || {};
      this._liveryVariants.albatross = this._liveryVariants.albatross || {};
      this.activeLiveries = this.activeLiveries || {};
      if (!this.activeLiveries.albatross) this.activeLiveries.albatross = 'stock';
      // Lazy-load Albatross GLB on first setModel/setLivery
    }

    _loadAlbatrossVariant(liveryId, url) {
      if (typeof THREE.GLTFLoader === 'undefined') return;
      const albGroup = this._albatrossGroup || (this.models.albatross && this.models.albatross.group);
      if (!albGroup) return;
      this._liveryVariants = this._liveryVariants || {};
      this._liveryVariants.albatross = this._liveryVariants.albatross || {};
      this._liveryLoading = this._liveryLoading || {};
      const key = `albatross:${liveryId}`;
      if (this._liveryVariants.albatross[liveryId] || this._liveryLoading[key]) return;
      this._liveryLoading[key] = true;

      const loader = new THREE.GLTFLoader();
      const clearGlassMat = new THREE.MeshToonMaterial({
        color: 0x475569,
        transparent: false,
        opacity: 1.0,
        depthWrite: true,
        side: THREE.DoubleSide
      });

      loader.load(
        url,
        (gltf) => {
          delete this._liveryLoading[key];
          const root = gltf.scene;
          let foundMain = null;
          let foundTail = null;

          root.traverse((obj) => {
            if (obj.name === 'MainRotor') foundMain = obj;
            if (obj.name === 'TailRotor') foundTail = obj;
            if (obj.name === 'Cylinder.001' || obj.name === 'Cylinder001') fallbackMainHub = obj;
            if (obj.name === 'Plane.001' || obj.name === 'Plane001') fallbackMainBlades = obj;
            if (obj.name === 'Circle.007' || obj.name === 'Circle007') fallbackTailMesh = obj;
            if (obj.isMesh) {
              const nm = (obj.name || '').toLowerCase();
              if (nm === 'glass' || nm.includes('window')) {
                obj.material = clearGlassMat;
                obj.castShadow = false;
                obj.receiveShadow = true;
                obj.userData._noCelOutline = true;
                return;
              }
              obj.castShadow = true;
              obj.receiveShadow = true;
              if (obj.material) {
                const mapMat = (m) => {
                  if (!m) return m;
                  const mn = (m.name || '').toLowerCase();
                  if (mn.includes('glass')) return clearGlassMat;
                  m.side = THREE.DoubleSide;
                  return m;
                };
                obj.material = Array.isArray(obj.material) ? obj.material.map(mapMat) : mapMat(obj.material);
              }
            }
          });

          // Reconstruct MainRotor & TailRotor pivots for re-exported R22 liveries that flattened parent empties
          root.updateMatrixWorld(true);
          if (!foundMain && (fallbackMainBlades || fallbackMainHub)) {
            const mrPivot = new THREE.Group();
            mrPivot.name = 'MainRotor';
            const pivotCenter = new THREE.Vector3(0, 0.926, -0.138);
            if (fallbackMainBlades) {
              const mb = new THREE.Box3().setFromObject(fallbackMainBlades);
              mb.getCenter(pivotCenter);
            }
            mrPivot.position.copy(pivotCenter);
            root.add(mrPivot);
            mrPivot.updateMatrixWorld(true);
            if (fallbackMainHub) mrPivot.attach(fallbackMainHub);
            if (fallbackMainBlades) mrPivot.attach(fallbackMainBlades);
            foundMain = mrPivot;
          }
          if (!foundTail && fallbackTailMesh) {
            const trPivot = new THREE.Group();
            trPivot.name = 'TailRotor';
            const tb = new THREE.Box3().setFromObject(fallbackTailMesh);
            const tc = new THREE.Vector3();
            tb.getCenter(tc);
            trPivot.position.copy(tc);
            root.add(trPivot);
            trPivot.updateMatrixWorld(true);
            trPivot.attach(fallbackTailMesh);
            foundTail = trPivot;
          }

          const wrap = new THREE.Group();
          wrap.add(root);
          wrap.updateMatrixWorld(true);

          // Exact 1:1 AS365 Dauphin scale (11.94m rotor diameter) + true radial blade-tip distance
          let scale = 1.0;
          let rawTipRadius = 5.97;
          if (foundMain) {
            const mBox = new THREE.Box3().setFromObject(foundMain);
            const mSize = new THREE.Vector3();
            mBox.getSize(mSize);
            const rawRotorDia = Math.max(mSize.x, mSize.z);
            if (rawRotorDia > 1.0) scale = 11.94 / rawRotorDia;
            let maxR = 0;
            foundMain.traverse((ch) => {
              if (!ch.isMesh || !ch.geometry || !ch.geometry.attributes.position) return;
              const mPos = ch.geometry.attributes.position;
              for (let i = 0; i < mPos.count; i++) {
                const r = Math.hypot(mPos.getX(i), mPos.getZ(i));
                if (r > maxR) maxR = r;
              }
            });
            if (maxR > 1.0) rawTipRadius = maxR;
          }
          wrap.scale.setScalar(scale);
          wrap.updateMatrixWorld(true);

          // Ground lowest wheel flush on y = -1.22 & center (x=0, z=0) on MainRotor mast
          const tmpV = new THREE.Vector3();
          let trueMinY = Infinity;
          root.traverse((obj) => {
            if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
            if (obj.name === 'MainRotor' || obj.name === 'TailRotor') return;
            const pos = obj.geometry.attributes.position;
            const mat = obj.matrixWorld;
            for (let i = 0; i < pos.count; i++) {
              tmpV.fromBufferAttribute(pos, i).applyMatrix4(mat);
              if (tmpV.y < trueMinY) trueMinY = tmpV.y;
            }
          });
          const scaledBox = new THREE.Box3().setFromObject(wrap);
          if (!isFinite(trueMinY)) trueMinY = scaledBox.min.y;

          let cgX = 0;
          let cgZ = 0;
          if (foundMain) {
            const mastPos = new THREE.Vector3();
            foundMain.getWorldPosition(mastPos);
            cgX = mastPos.x;
            cgZ = mastPos.z;
          }

          wrap.position.set(-cgX, -1.22 - trueMinY, -cgZ);
          wrap.updateMatrixWorld(true);

          const finalBox = new THREE.Box3().setFromObject(wrap);
          this.models.albatross.searchPos.set(0, -0.58, Math.min(4.0, finalBox.max.z - 0.18));
          this.models.albatross.portNavPos = new THREE.Vector3(1.12, -0.18, 0.30);
          this.models.albatross.stbdNavPos = new THREE.Vector3(-1.12, -0.18, 0.30);
          this.models.albatross.aftNavPos = new THREE.Vector3(0, 1.15, finalBox.min.z + 0.12);
          this.models.albatross.beaconPos.set(0, finalBox.max.y - 0.14, finalBox.min.z + 0.45);
          this.models.albatross.strobePos.set(0, 0.96, -5.2);
          this.models.albatross.hookMountY = -0.92;

          wrap.name = `albatross_livery_${liveryId}`;
          wrap.visible = false;
          albGroup.add(wrap);
          if (window.applyGlobalCelShading) {
            window.applyGlobalCelShading(wrap, { isHelicopter: true, outlineWidth: 0.015, addCreases: false });
          }

          this._liveryVariants.albatross[liveryId] = {
            wrap,
            mainRotor: foundMain,
            tailRotor: foundTail,
            scale,
            rawTipRadius
          };
          if ((this.activeLiveries && this.activeLiveries.albatross) === liveryId) {
            this._activateFleetVariant('albatross', liveryId);
          }

          console.log(
            `[GLB] Loaded Albatross AS365 (${liveryId}):`,
            'scale=', +scale.toFixed(4),
            'mainRotor=', Boolean(foundMain),
            'tailRotor=', Boolean(foundTail)
          );
        },
        undefined,
        (err) => {
          delete this._liveryLoading[key];
          console.error(`[GLB] Failed to load Albatross (${liveryId}):`, err);
        }
      );
    }

    /**
     * Panther (Sud-Aviation SA342 Gazelle light turbine scout, assets/liveries/panther_*.glb)
     * 3-blade main rotor, shrouded Fenestron tail rotor, exposed Astazou rear exhaust,
     * high-visibility bubble canopy, and sleek steel skids.
     */
    _buildPantherAirframe() {
      const panGroup = new THREE.Group();
      panGroup.visible = false;
      this.bodyTiltGroup.add(panGroup);

      const blurGeo = new THREE.CircleGeometry(4.42, 48);
      blurGeo.rotateX(-Math.PI / 2);
      const blurMat = new THREE.MeshBasicMaterial({
        map: createFleetRotorBlurTexture(3),
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const panBlurDisc = new THREE.Mesh(blurGeo, blurMat);
      panBlurDisc.userData._noCelOutline = true;
      panBlurDisc.userData._noCelCrease = true;
      panBlurDisc.userData._isRotorBlurDisc = true;
      panBlurDisc.position.set(0, 1.38, 0);
      panGroup.add(panBlurDisc);

      const fallbackMainRotor = new THREE.Group();
      const fallbackTailRotor = new THREE.Group();
      panGroup.add(fallbackMainRotor, fallbackTailRotor);

      this._pantherGroup = panGroup;
      this.models.panther = {
        group: panGroup,
        mainRotor: fallbackMainRotor,
        rotorBlurDisc: panBlurDisc,
        tailRotor: fallbackTailRotor,
        bladeAssemblies: [],
        strobePos: new THREE.Vector3(0, 1.10, -4.2),
        beaconPos: new THREE.Vector3(0, 1.98, -6.45),
        searchPos: new THREE.Vector3(0, -0.58, 2.75),
        portNavPos: new THREE.Vector3(0.95, -0.25, 0.25),
        stbdNavPos: new THREE.Vector3(-0.95, -0.25, 0.25),
        aftNavPos: new THREE.Vector3(0, 0.72, -6.70),
        hookMountY: -0.92
      };

      this._liveryVariants = this._liveryVariants || {};
      this._liveryVariants.panther = this._liveryVariants.panther || {};
      this.activeLiveries = this.activeLiveries || {};
      if (!this.activeLiveries.panther) this.activeLiveries.panther = 'stock';
      // Lazy-load Panther GLB on first setModel/setLivery
    }

    _loadPantherVariant(liveryId, url) {
      if (typeof THREE.GLTFLoader === 'undefined') return;
      const panGroup = this._pantherGroup || (this.models.panther && this.models.panther.group);
      if (!panGroup) return;
      this._liveryVariants = this._liveryVariants || {};
      this._liveryVariants.panther = this._liveryVariants.panther || {};
      this._liveryLoading = this._liveryLoading || {};
      const key = `panther:${liveryId}`;
      if (this._liveryVariants.panther[liveryId] || this._liveryLoading[key]) return;
      this._liveryLoading[key] = true;

      const loader = new THREE.GLTFLoader();
      const clearGlassMat = new THREE.MeshToonMaterial({
        color: 0x475569,
        transparent: false,
        opacity: 1.0,
        depthWrite: true,
        side: THREE.DoubleSide
      });

      loader.load(
        url,
        (gltf) => {
          delete this._liveryLoading[key];
          const root = gltf.scene;
          let foundMain = null;
          let foundTail = null;

          root.traverse((obj) => {
            if (obj.name === 'MainRotor') foundMain = obj;
            if (obj.name === 'TailRotor') foundTail = obj;
            if (obj.name === 'Cylinder.001' || obj.name === 'Cylinder001') fallbackMainHub = obj;
            if (obj.name === 'Plane.001' || obj.name === 'Plane001') fallbackMainBlades = obj;
            if (obj.name === 'Circle.007' || obj.name === 'Circle007') fallbackTailMesh = obj;
            if (obj.isMesh) {
              const nm = (obj.name || '').toLowerCase();
              if (nm === 'glass' || nm.includes('window')) {
                obj.material = clearGlassMat;
                obj.castShadow = false;
                obj.receiveShadow = true;
                obj.userData._noCelOutline = true;
                return;
              }
              obj.castShadow = true;
              obj.receiveShadow = true;
              if (obj.material) {
                const mapMat = (m) => {
                  if (!m) return m;
                  const mn = (m.name || '').toLowerCase();
                  if (mn.includes('glass')) return clearGlassMat;
                  m.side = THREE.DoubleSide;
                  return m;
                };
                obj.material = Array.isArray(obj.material) ? obj.material.map(mapMat) : mapMat(obj.material);
              }
            }
          });

          // Reconstruct MainRotor & TailRotor pivots for re-exported R22 liveries that flattened parent empties
          root.updateMatrixWorld(true);
          if (!foundMain && (fallbackMainBlades || fallbackMainHub)) {
            const mrPivot = new THREE.Group();
            mrPivot.name = 'MainRotor';
            const pivotCenter = new THREE.Vector3(0, 0.926, -0.138);
            if (fallbackMainBlades) {
              const mb = new THREE.Box3().setFromObject(fallbackMainBlades);
              mb.getCenter(pivotCenter);
            }
            mrPivot.position.copy(pivotCenter);
            root.add(mrPivot);
            mrPivot.updateMatrixWorld(true);
            if (fallbackMainHub) mrPivot.attach(fallbackMainHub);
            if (fallbackMainBlades) mrPivot.attach(fallbackMainBlades);
            foundMain = mrPivot;
          }
          if (!foundTail && fallbackTailMesh) {
            const trPivot = new THREE.Group();
            trPivot.name = 'TailRotor';
            const tb = new THREE.Box3().setFromObject(fallbackTailMesh);
            const tc = new THREE.Vector3();
            tb.getCenter(tc);
            trPivot.position.copy(tc);
            root.add(trPivot);
            trPivot.updateMatrixWorld(true);
            trPivot.attach(fallbackTailMesh);
            foundTail = trPivot;
          }

          const wrap = new THREE.Group();
          wrap.add(root);
          wrap.updateMatrixWorld(true);

          // Exact 1:1 SA342 Gazelle fuselage scale (1.05x -> 9.76m length) + true radial blade-tip distance
          const scale = 1.05;
          let rawTipRadius = 4.22;
          if (foundMain) {
            let maxR = 0;
            foundMain.traverse((ch) => {
              if (!ch.isMesh || !ch.geometry || !ch.geometry.attributes.position) return;
              const mPos = ch.geometry.attributes.position;
              for (let i = 0; i < mPos.count; i++) {
                const r = Math.hypot(mPos.getX(i), mPos.getZ(i));
                if (r > maxR) maxR = r;
              }
            });
            if (maxR > 1.0) rawTipRadius = maxR;
          }
          wrap.scale.setScalar(scale);
          wrap.updateMatrixWorld(true);

          // Ground lowest skid vertex flush on y = -1.22 & center (x=0, z=0) on MainRotor mast
          const tmpV = new THREE.Vector3();
          let trueMinY = Infinity;
          root.traverse((obj) => {
            if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
            if (obj.name === 'MainRotor' || obj.name === 'TailRotor') return;
            const pos = obj.geometry.attributes.position;
            const mat = obj.matrixWorld;
            for (let i = 0; i < pos.count; i++) {
              tmpV.fromBufferAttribute(pos, i).applyMatrix4(mat);
              if (tmpV.y < trueMinY) trueMinY = tmpV.y;
            }
          });
          const scaledBox = new THREE.Box3().setFromObject(wrap);
          if (!isFinite(trueMinY)) trueMinY = scaledBox.min.y;

          let cgX = 0;
          let cgZ = 0;
          if (foundMain) {
            const mastPos = new THREE.Vector3();
            foundMain.getWorldPosition(mastPos);
            cgX = mastPos.x;
            cgZ = mastPos.z;
          }

          wrap.position.set(-cgX, -1.22 - trueMinY, -cgZ);
          wrap.updateMatrixWorld(true);

          const finalBox = new THREE.Box3().setFromObject(wrap);
          this.models.panther.searchPos.set(0, -0.58, Math.min(2.9, finalBox.max.z - 0.14));
          this.models.panther.portNavPos = new THREE.Vector3(0.95, -0.25, 0.25);
          this.models.panther.stbdNavPos = new THREE.Vector3(-0.95, -0.25, 0.25);
          this.models.panther.aftNavPos = new THREE.Vector3(0, 0.72, finalBox.min.z + 0.12);
          this.models.panther.beaconPos.set(0, finalBox.max.y - 0.12, finalBox.min.z + 0.35);
          this.models.panther.strobePos.set(0, 0.72, -4.2);
          this.models.panther.hookMountY = -0.92;

          wrap.name = `panther_livery_${liveryId}`;
          wrap.visible = false;
          panGroup.add(wrap);
          if (window.applyGlobalCelShading) {
            window.applyGlobalCelShading(wrap, { isHelicopter: true, outlineWidth: 0.015, addCreases: false });
          }

          this._liveryVariants.panther[liveryId] = {
            wrap,
            mainRotor: foundMain,
            tailRotor: foundTail,
            scale,
            rawTipRadius
          };
          if ((this.activeLiveries && this.activeLiveries.panther) === liveryId) {
            this._activateFleetVariant('panther', liveryId);
          }

          console.log(
            `[GLB] Loaded Panther SA342 (${liveryId}):`,
            'scale=', +scale.toFixed(4),
            'mainRotor=', Boolean(foundMain),
            'tailRotor=', Boolean(foundTail)
          );
        },
        undefined,
        (err) => {
          delete this._liveryLoading[key];
          console.error(`[GLB] Failed to load Panther (${liveryId}):`, err);
        }
      );
    }

    /**
     * Spark (Jetson ONE 8-rotor coaxial electric eVTOL personal aircraft, assets/liveries/spark_*.glb)
     * 4 upper + 4 lower counter-rotating electric rotors with 8 individual small rotor blur discs,
     * zero exhaust, zero fuel burn, and open-frame sports exo-cage.
     */
    _buildSparkAirframe() {
      const spkGroup = new THREE.Group();
      spkGroup.visible = false;
      this.bodyTiltGroup.add(spkGroup);

      const fallbackMainRotor = new THREE.Group();
      const fallbackTailRotor = new THREE.Group();
      spkGroup.add(fallbackMainRotor, fallbackTailRotor);

      this._sparkGroup = spkGroup;
      this.models.spark = {
        group: spkGroup,
        mainRotor: fallbackMainRotor,
        rotorBlurDisc: null, // Spark uses 8 individual small coaxial rotor blur discs!
        tailRotor: fallbackTailRotor,
        bladeAssemblies: [],
        multiRotors: [],
        multiBlurDiscs: [],
        strobePos: new THREE.Vector3(0, -0.18, -1.12),
        beaconPos: new THREE.Vector3(0, 0.14, -0.18),
        searchPos: new THREE.Vector3(0, -0.94, 1.46),
        portNavPos: new THREE.Vector3(0.76, -0.74, 1.10),
        stbdNavPos: new THREE.Vector3(-0.76, -0.74, 1.10),
        aftNavPos: new THREE.Vector3(0, -0.42, -1.44),
        hookMountY: -0.92
      };

      this._liveryVariants = this._liveryVariants || {};
      this._liveryVariants.spark = this._liveryVariants.spark || {};
      this.activeLiveries = this.activeLiveries || {};
      if (!this.activeLiveries.spark) this.activeLiveries.spark = 'stock';
      // Lazy-load Spark GLB on first setModel/setLivery
    }

    _loadSparkVariant(liveryId, url) {
      if (typeof THREE.GLTFLoader === 'undefined') return;
      const spkGroup = this._sparkGroup || (this.models.spark && this.models.spark.group);
      if (!spkGroup) return;
      this._liveryVariants = this._liveryVariants || {};
      this._liveryVariants.spark = this._liveryVariants.spark || {};
      this._liveryLoading = this._liveryLoading || {};
      const key = `spark:${liveryId}`;
      if (this._liveryVariants.spark[liveryId] || this._liveryLoading[key]) return;
      this._liveryLoading[key] = true;

      const loader = new THREE.GLTFLoader();
      loader.load(
        url,
        (gltf) => {
          delete this._liveryLoading[key];
          const root = gltf.scene;
          const multiRotors = [];
          const multiBlurDiscs = [];

          // Shared blur material for all 8 small coaxial eVTOL propellers
          const smallBlurMat = new THREE.MeshBasicMaterial({
            map: createFleetRotorBlurTexture(2),
            transparent: true,
            opacity: 0.0,
            depthWrite: false,
            side: THREE.DoubleSide
          });
          const smallBlurGeo = new THREE.CircleGeometry(0.36, 32);
          smallBlurGeo.rotateX(-Math.PI / 2);

          root.traverse((obj) => {
            if (/^Rotor_[1-8]$/.test(obj.name || '')) {
              const idx = parseInt(obj.name.split('_')[1], 10);
              // Counter-rotating octocopter torque balance: upper (1,4) & lower (6,7) CW; upper (2,3) & lower (5,8) CCW
              const dir = (idx === 1 || idx === 4 || idx === 6 || idx === 7) ? 1 : -1;
              multiRotors.push({ obj, dir });
              const disc = new THREE.Mesh(smallBlurGeo, smallBlurMat);
              disc.userData._isRotorBlurDisc = true;
              disc.userData._noCelOutline = true;
              disc.userData._noCelCrease = true;
              disc.visible = false;
              obj.add(disc);
              multiBlurDiscs.push(disc);
            }
            if (obj.isMesh && !obj.userData._isRotorBlurDisc) {
              obj.castShadow = true;
              obj.receiveShadow = true;
              if (obj.material) {
                const mapMat = (m) => { if (m) m.side = THREE.DoubleSide; return m; };
                obj.material = Array.isArray(obj.material) ? obj.material.map(mapMat) : mapMat(obj.material);
              }
            }
          });

          // Reconstruct MainRotor & TailRotor pivots for re-exported R22 liveries that flattened parent empties
          root.updateMatrixWorld(true);
          if (!foundMain && (fallbackMainBlades || fallbackMainHub)) {
            const mrPivot = new THREE.Group();
            mrPivot.name = 'MainRotor';
            const pivotCenter = new THREE.Vector3(0, 0.926, -0.138);
            if (fallbackMainBlades) {
              const mb = new THREE.Box3().setFromObject(fallbackMainBlades);
              mb.getCenter(pivotCenter);
            }
            mrPivot.position.copy(pivotCenter);
            root.add(mrPivot);
            mrPivot.updateMatrixWorld(true);
            if (fallbackMainHub) mrPivot.attach(fallbackMainHub);
            if (fallbackMainBlades) mrPivot.attach(fallbackMainBlades);
            foundMain = mrPivot;
          }
          if (!foundTail && fallbackTailMesh) {
            const trPivot = new THREE.Group();
            trPivot.name = 'TailRotor';
            const tb = new THREE.Box3().setFromObject(fallbackTailMesh);
            const tc = new THREE.Vector3();
            tb.getCenter(tc);
            trPivot.position.copy(tc);
            root.add(trPivot);
            trPivot.updateMatrixWorld(true);
            trPivot.attach(fallbackTailMesh);
            foundTail = trPivot;
          }

          const wrap = new THREE.Group();
          wrap.add(root);
          wrap.updateMatrixWorld(true);

          // Exact 1:1 Jetson ONE personal eVTOL scale vs R22 (~3.12m length, ~1.70m width, ~1.37m height)
          const scale = 0.85;
          wrap.scale.setScalar(scale);
          wrap.updateMatrixWorld(true);

          const scaledBox = new THREE.Box3().setFromObject(wrap);
          const cx = 0.5 * (scaledBox.min.x + scaledBox.max.x);
          const cz = 0.5 * (scaledBox.min.z + scaledBox.max.z);
          wrap.position.set(-cx, -1.22 - scaledBox.min.y, -cz);
          wrap.updateMatrixWorld(true);

          // Snap all nav/strobe/beacon/landing lights flush onto Spark's exact 1:1 scaled frame & front motor pods!
          const chassisNode = root.getObjectByName('Chassis') || root;
          const chassisBox = new THREE.Box3().setFromObject(chassisNode);
          const r1 = root.getObjectByName('Rotor_1');
          const r5 = root.getObjectByName('Rotor_5');
          const r2 = root.getObjectByName('Rotor_2');
          const r6 = root.getObjectByName('Rotor_6');
          if (r1 && r5 && r2 && r6) {
            const p1 = new THREE.Vector3(); r1.getWorldPosition(p1);
            const p5 = new THREE.Vector3(); r5.getWorldPosition(p5);
            const p2 = new THREE.Vector3(); r2.getWorldPosition(p2);
            const p6 = new THREE.Vector3(); r6.getWorldPosition(p6);
            this.models.spark.portNavPos.set(p1.x + 0.04, 0.5 * (p1.y + p5.y), p1.z);
            this.models.spark.stbdNavPos.set(p2.x - 0.04, 0.5 * (p2.y + p6.y), p2.z);
          }
          if (!chassisBox.isEmpty()) {
            this.models.spark.beaconPos.set(0, chassisBox.max.y + 0.01, -0.18);
            this.models.spark.strobePos.set(0, chassisBox.max.y - 0.22, chassisBox.min.z + 0.34);
            this.models.spark.aftNavPos.set(0, 0.5 * (chassisBox.min.y + chassisBox.max.y), chassisBox.min.z + 0.05);
            this.models.spark.searchPos.set(0, chassisBox.min.y + 0.28, chassisBox.max.z - 0.06);
          }

          wrap.name = `spark_livery_${liveryId}`;
          wrap.visible = false;
          spkGroup.add(wrap);
          if (window.applyGlobalCelShading) {
            window.applyGlobalCelShading(wrap, { isHelicopter: true, outlineWidth: 0.012, addCreases: false });
          }

          this._liveryVariants.spark[liveryId] = {
            wrap,
            mainRotor: this.models.spark.mainRotor,
            tailRotor: this.models.spark.tailRotor,
            multiRotors,
            multiBlurDiscs,
            multiBlurMat: smallBlurMat,
            scale
          };
          if ((this.activeLiveries && this.activeLiveries.spark) === liveryId) {
            this._activateFleetVariant('spark', liveryId);
          }

          console.log(
            `[GLB] Loaded Spark eVTOL (${liveryId}):`,
            'scale=', scale,
            'coaxialRotors=', multiRotors.length
          );
        },
        undefined,
        (err) => {
          delete this._liveryLoading[key];
          console.error(`[GLB] Failed to load Spark (${liveryId}):`, err);
        }
      );
    }

    /**
     * Blue Jay (Westland-Bell 47G Sioux AH.1, assets/liveries/bluejay_*.glb)
     * Free starter helicopter alongside Robin. 1:1 11.32m main rotor + Bell stabilizer bar,
     * welded steel-tube truss tail boom, twin saddle fuel tanks, and opaque slate-grey bubble canopy.
     */
    _buildBlueJayAirframe() {
      const bjGroup = new THREE.Group();
      bjGroup.visible = false;
      this.bodyTiltGroup.add(bjGroup);

      const blurGeo = new THREE.CircleGeometry(4.2, 44);
      blurGeo.rotateX(-Math.PI / 2);
      const blurMat = new THREE.MeshBasicMaterial({
        map: createFleetRotorBlurTexture(2),
        transparent: true,
        opacity: 0.48,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const bjBlurDisc = new THREE.Mesh(blurGeo, blurMat);
      bjBlurDisc.userData._noCelOutline = true;
      bjBlurDisc.userData._noCelCrease = true;
      bjBlurDisc.userData._isRotorBlurDisc = true;

      const fallbackMainRotor = new THREE.Group();
      const fallbackTailRotor = new THREE.Group();
      bjGroup.add(fallbackMainRotor, fallbackTailRotor);

      this._blueJayGroup = bjGroup;
      this.models.bluejay = {
        group: bjGroup,
        mainRotor: fallbackMainRotor,
        rotorBlurDisc: bjBlurDisc,
        tailRotor: fallbackTailRotor,
        bladeAssemblies: [],
        strobePos: new THREE.Vector3(0, 0.55, -2.96),
        beaconPos: new THREE.Vector3(0, 0.88, -6.55),
        searchPos: new THREE.Vector3(0, -0.88, 1.78),
        hookMountY: -0.92
      };

      this._liveryVariants = this._liveryVariants || {};
      this._liveryVariants.bluejay = this._liveryVariants.bluejay || {};
      this.activeLiveries = this.activeLiveries || {};
      if (!this.activeLiveries.bluejay) this.activeLiveries.bluejay = 'stock';
      // Lazy-load Blue Jay GLB on first setModel/setLivery
    }

    _loadBlueJayVariant(liveryId, url) {
      if (typeof THREE.GLTFLoader === 'undefined') return;
      const bjGroup = this._blueJayGroup || (this.models.bluejay && this.models.bluejay.group);
      if (!bjGroup) return;
      this._liveryVariants = this._liveryVariants || {};
      this._liveryVariants.bluejay = this._liveryVariants.bluejay || {};
      this._liveryLoading = this._liveryLoading || {};
      const key = `bluejay:${liveryId}`;
      if (this._liveryVariants.bluejay[liveryId] || this._liveryLoading[key]) return;
      this._liveryLoading[key] = true;

      const loader = new THREE.GLTFLoader();
      const clearGlassMat = new THREE.MeshToonMaterial({
        color: 0x475569,
        transparent: false,
        opacity: 1.0,
        depthWrite: true,
        side: THREE.DoubleSide
      });

      loader.load(
        url,
        (gltf) => {
          delete this._liveryLoading[key];
          const root = gltf.scene;
          let foundMain = null;
          let foundTail = null;

          root.traverse((obj) => {
            if (obj.name === 'MainRotor') foundMain = obj;
            if (obj.name === 'TailRotor') foundTail = obj;
            if (obj.name === 'Cylinder.001' || obj.name === 'Cylinder001') fallbackMainHub = obj;
            if (obj.name === 'Plane.001' || obj.name === 'Plane001') fallbackMainBlades = obj;
            if (obj.name === 'Circle.007' || obj.name === 'Circle007') fallbackTailMesh = obj;
            if (obj.isMesh) {
              const nm = (obj.name || '').toLowerCase();
              if (nm === 'glass' || nm.includes('window')) {
                obj.material = clearGlassMat;
                obj.castShadow = false;
                obj.receiveShadow = false;
                obj.userData._noCelOutline = true;
                return;
              }
              obj.castShadow = true;
              obj.receiveShadow = true;
              if (obj.material) {
                const mapMat = (m) => {
                  if (!m) return m;
                  const mn = (m.name || '').toLowerCase();
                  if (mn.includes('glass')) return clearGlassMat;
                  m.side = THREE.DoubleSide;
                  return m;
                };
                obj.material = Array.isArray(obj.material) ? obj.material.map(mapMat) : mapMat(obj.material);
              }
            }
          });

          // Reconstruct MainRotor & TailRotor pivots for re-exported R22 liveries that flattened parent empties
          root.updateMatrixWorld(true);
          if (!foundMain && (fallbackMainBlades || fallbackMainHub)) {
            const mrPivot = new THREE.Group();
            mrPivot.name = 'MainRotor';
            const pivotCenter = new THREE.Vector3(0, 0.926, -0.138);
            if (fallbackMainBlades) {
              const mb = new THREE.Box3().setFromObject(fallbackMainBlades);
              mb.getCenter(pivotCenter);
            }
            mrPivot.position.copy(pivotCenter);
            root.add(mrPivot);
            mrPivot.updateMatrixWorld(true);
            if (fallbackMainHub) mrPivot.attach(fallbackMainHub);
            if (fallbackMainBlades) mrPivot.attach(fallbackMainBlades);
            foundMain = mrPivot;
          }
          if (!foundTail && fallbackTailMesh) {
            const trPivot = new THREE.Group();
            trPivot.name = 'TailRotor';
            const tb = new THREE.Box3().setFromObject(fallbackTailMesh);
            const tc = new THREE.Vector3();
            tb.getCenter(tc);
            trPivot.position.copy(tc);
            root.add(trPivot);
            trPivot.updateMatrixWorld(true);
            trPivot.attach(fallbackTailMesh);
            foundTail = trPivot;
          }

          const wrap = new THREE.Group();
          wrap.add(root);
          wrap.updateMatrixWorld(true);

          // Exact 1:1 Bell 47G Sioux scale (11.32m true tip-to-tip rotor diameter) + exact radial tip distance for full-length blur disc!
          let scale = 1.0;
          let rawTipRadius = 5.66;
          if (foundMain && foundMain.geometry && foundMain.geometry.attributes.position) {
            const mPos = foundMain.geometry.attributes.position;
            let maxR = 0;
            for (let i = 0; i < mPos.count; i++) {
              const r = Math.hypot(mPos.getX(i), mPos.getZ(i));
              if (r > maxR) maxR = r;
            }
            if (maxR > 1.0) {
              rawTipRadius = maxR;
              scale = 5.66 / maxR;
            }
          }
          wrap.scale.setScalar(scale);
          wrap.updateMatrixWorld(true);

          // Ground exact lowest skid vertex flush on y = -1.22 & center (x=0, z=0) on MainRotor mast
          const tmpV = new THREE.Vector3();
          let trueMinY = Infinity;
          root.traverse((obj) => {
            if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
            if (obj.name === 'MainRotor' || obj.name === 'TailRotor') return;
            const pos = obj.geometry.attributes.position;
            const mat = obj.matrixWorld;
            for (let i = 0; i < pos.count; i++) {
              tmpV.fromBufferAttribute(pos, i).applyMatrix4(mat);
              if (tmpV.y < trueMinY) trueMinY = tmpV.y;
            }
          });
          const scaledBox = new THREE.Box3().setFromObject(wrap);
          if (!isFinite(trueMinY)) trueMinY = scaledBox.min.y;

          let cgX = 0;
          let cgZ = 0;
          if (foundMain) {
            const mastPos = new THREE.Vector3();
            foundMain.getWorldPosition(mastPos);
            cgX = mastPos.x;
            cgZ = mastPos.z;
          }
          wrap.position.set(-cgX, -1.22 - trueMinY, -cgZ);
          wrap.updateMatrixWorld(true);

          // Flush light mounts for Bell 47G
          this.models.bluejay.searchPos.set(0.04, -0.89, 1.78);
          this.models.bluejay.portNavPos = new THREE.Vector3(0.84, 0.72, -0.10);
          this.models.bluejay.stbdNavPos = new THREE.Vector3(-0.84, 0.72, -0.10);
          this.models.bluejay.aftNavPos = new THREE.Vector3(0, 0.62, -6.55);
          this.models.bluejay.beaconPos.set(0, 0.56, -2.96);
          this.models.bluejay.strobePos.set(0, 0.78, -6.55);
          this.models.bluejay.hookMountY = -0.92;

          wrap.name = `bluejay_livery_${liveryId}`;
          wrap.visible = false;
          bjGroup.add(wrap);
          if (window.applyGlobalCelShading) {
            window.applyGlobalCelShading(wrap, { isHelicopter: true, outlineWidth: 0.013, addCreases: false });
          }

          this._liveryVariants.bluejay[liveryId] = {
            wrap,
            mainRotor: foundMain,
            tailRotor: foundTail,
            scale,
            rawTipRadius
          };
          if ((this.activeLiveries && this.activeLiveries.bluejay) === liveryId) {
            this._activateFleetVariant('bluejay', liveryId);
          }

          console.log(
            `[GLB] Loaded Blue Jay Bell 47G (${liveryId}):`,
            'scale=', +scale.toFixed(4),
            'rawTipRadius=', +rawTipRadius.toFixed(3),
            'mainRotor=', Boolean(foundMain),
            'tailRotor=', Boolean(foundTail)
          );
        },
        undefined,
        (err) => {
          delete this._liveryLoading[key];
          console.error(`[GLB] Failed to load Blue Jay (${liveryId}):`, err);
        }
      );
    }

    /**
     * Phoenix (Cel-Shaded / Toon-Textured Twin-Turbine Utility Helicopter: assets/phoenix.glb)
     * Uses Three.js MeshToonMaterial with a crisp 4-band NearestFilter stepped gradientMap,
     * a blazing Phoenix vermilion/sunset-orange/gold/cream comic livery, cel-shaded cobalt canopy glass,
     * crisp comic ink crease outlines (EdgesGeometry), true 1:1 scale (10.8m rotor),
     * dead-center MainRotor alignment over (0, 0), and flush mounted lights!
     */
    _buildPhoenixAirframe() {
      const phx = new THREE.Group();
      phx.visible = false;
      this.bodyTiltGroup.add(phx);

      const fallbackMainRotor = new THREE.Group();
      const fallbackTailRotor = new THREE.Group();
      phx.add(fallbackMainRotor, fallbackTailRotor);

      const phxBlurGeo = new THREE.CircleGeometry(7.05, 48);
      phxBlurGeo.rotateX(-Math.PI / 2);
      const phxBlurDisc = new THREE.Mesh(
        phxBlurGeo,
        new THREE.MeshBasicMaterial({
          map: createMD500RotorBlurTexture(),
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      fallbackMainRotor.add(phxBlurDisc);

      this.models.phoenix = {
        group: phx,
        mainRotor: fallbackMainRotor,
        rotorBlurDisc: phxBlurDisc,
        tailRotor: fallbackTailRotor,
        bladeAssemblies: [],
        strobePos: new THREE.Vector3(0, 0.72, -3.5),
        beaconPos: new THREE.Vector3(0, 1.85, -7.8),
        searchPos: new THREE.Vector3(0, -0.45, 3.2)
      };

      this._phxGroup = phx;
      this._phxBlurDisc = phxBlurDisc;
      this._liveryVariants = this._liveryVariants || {};
      this._liveryVariants.phoenix = this._liveryVariants.phoenix || {};
      this.activeLiveries = this.activeLiveries || {};
      if (!this.activeLiveries.phoenix) this.activeLiveries.phoenix = 'stock';
      const defaultPhxUrl = window.__PHOENIX_GLB_URL || 'assets/liveries/phoenix_skycrane.glb';
      // Lazy-load Phoenix GLB on first setModel/setLivery
    }

    _loadPhoenixVariant(liveryId, url) {
      if (typeof THREE.GLTFLoader === 'undefined') return;
      const phx = this._phxGroup || (this.models.phoenix && this.models.phoenix.group);
      const phxBlurDisc = this._phxBlurDisc || (this.models.phoenix && this.models.phoenix.rotorBlurDisc);
      if (!phx) return;
      this._liveryVariants = this._liveryVariants || {};
      this._liveryVariants.phoenix = this._liveryVariants.phoenix || {};
      this._liveryLoading = this._liveryLoading || {};
      const key = `phoenix:${liveryId}`;
      if (this._liveryVariants.phoenix[liveryId] || this._liveryLoading[key]) return;
      this._liveryLoading[key] = true;

      const loader = new THREE.GLTFLoader();

      // Build a crisp 4-band stepped cel-shading gradient map (NearestFilter -> hard anime/toon bands!)
      const gradData = new Uint8Array([
        72, 72, 72, 255,
        136, 136, 136, 255,
        204, 204, 204, 255,
        255, 255, 255, 255
      ]);
      const toonGrad = new THREE.DataTexture(gradData, 4, 1, THREE.RGBAFormat);
      toonGrad.minFilter = THREE.NearestFilter;
      toonGrad.magFilter = THREE.NearestFilter;
      toonGrad.generateMipmaps = false;
      toonGrad.needsUpdate = true;

      const makeToon = (hex, extra = {}) =>
        new THREE.MeshToonMaterial(
          Object.assign(
            {
              color: hex,
              gradientMap: toonGrad,
              side: THREE.DoubleSide
            },
            extra
          )
        );

      const matRotor = makeToon(0x334155);
      const matGlass = makeToon(0x475569, {
        transparent: false,
        opacity: 1.0,
        depthWrite: true
      });
      const inkLineMat = new THREE.LineBasicMaterial({
        color: 0x090d14,
        transparent: true,
        opacity: 0.92
      });
      const inkHullMat = new THREE.MeshBasicMaterial({
        color: 0x090d14,
        side: THREE.BackSide
      });

      loader.load(
        url,
        (gltf) => {
          delete this._liveryLoading[key];
          const root = gltf.scene;
          let foundMain = null;
          let foundTail = null;
          const outlineMeshes = [];

          root.traverse((obj) => {
            if (obj.name === 'MainRotor') foundMain = obj;
            if (obj.name === 'TailRotor') foundTail = obj;
            if (obj.name === 'Cylinder.001' || obj.name === 'Cylinder001') fallbackMainHub = obj;
            if (obj.name === 'Plane.001' || obj.name === 'Plane001') fallbackMainBlades = obj;
            if (obj.name === 'Circle.007' || obj.name === 'Circle007') fallbackTailMesh = obj;
            if (obj.isMesh) {
              obj.castShadow = true;
              obj.receiveShadow = true;
              const nm = (obj.name || '').toLowerCase();
              if (nm.includes('window')) {
                obj.material = matGlass;
              } else if (nm === 'mainrotor' || nm === 'tailrotor' || nm === 'static_prop') {
                obj.material = matRotor;
                outlineMeshes.push(obj);
              } else {
                const toToon = (m) => {
                  if (!m) return makeToon(0xffffff);
                  if (m.map) {
                    return new THREE.MeshToonMaterial({
                      color: 0xffffff,
                      map: m.map,
                      gradientMap: toonGrad,
                      side: THREE.DoubleSide
                    });
                  }
                  return makeToon(m.color ? m.color.getHex() : 0x263140);
                };
                obj.material = Array.isArray(obj.material) ? obj.material.map(toToon) : toToon(obj.material);
                outlineMeshes.push(obj);
              }
            }
          });

          // Fix phoenix.glb MainRotor baked geometry offset & snap hub dead-center onto the fuselage mast BEFORE outlines!
          if (foundMain && foundMain.isMesh && foundMain.geometry) {
            foundMain.geometry.translate(-0.005, 0, 0.96);
            foundMain.geometry.computeBoundingBox();
            foundMain.geometry.computeBoundingSphere();
            foundMain.position.x += 0.025;
            foundMain.position.z -= 0.35;
          }

          // Add bold comic-book ink outlines:
          // 1) Thick BackSide inverted-hull silhouette shell (true multi-pixel thickness on all WebGL GPUs!)
          // 2) Crisp dark crease lines along sharp panel edges (EdgesGeometry)
          for (const mesh of outlineMeshes) {
            if (!mesh.geometry) continue;
            const hullGeo = mesh.geometry.clone();
            if (!hullGeo.attributes.normal) hullGeo.computeVertexNormals();
            const posAttr = hullGeo.attributes.position;
            const normAttr = hullGeo.attributes.normal;
            const nm = (mesh.name || '').toLowerCase();
            const inflate =
              nm === 'object001' || nm === 'mainrotor' || nm === 'tailrotor' || nm === 'static_prop'
                ? 0.011
                : 0.017; // sleek crisp comic outline!
            for (let i = 0; i < posAttr.count; i++) {
              posAttr.setXYZ(
                i,
                posAttr.getX(i) + normAttr.getX(i) * inflate,
                posAttr.getY(i) + normAttr.getY(i) * inflate,
                posAttr.getZ(i) + normAttr.getZ(i) * inflate
              );
            }
            posAttr.needsUpdate = true;
            const hullMesh = new THREE.Mesh(hullGeo, inkHullMat);
            hullMesh.castShadow = false;
            hullMesh.receiveShadow = false;
            hullMesh.userData._isCelOutline = true;
            mesh.userData._celOutlined = true;
            mesh.add(hullMesh);

            const edges = new THREE.EdgesGeometry(mesh.geometry, 26);
            const lines = new THREE.LineSegments(edges, inkLineMat);
            lines.renderOrder = 1;
            lines.userData._isCelOutline = true;
            mesh.add(lines);
          }

          // Reconstruct MainRotor & TailRotor pivots for re-exported R22 liveries that flattened parent empties
          root.updateMatrixWorld(true);
          if (!foundMain && (fallbackMainBlades || fallbackMainHub)) {
            const mrPivot = new THREE.Group();
            mrPivot.name = 'MainRotor';
            const pivotCenter = new THREE.Vector3(0, 0.926, -0.138);
            if (fallbackMainBlades) {
              const mb = new THREE.Box3().setFromObject(fallbackMainBlades);
              mb.getCenter(pivotCenter);
            }
            mrPivot.position.copy(pivotCenter);
            root.add(mrPivot);
            mrPivot.updateMatrixWorld(true);
            if (fallbackMainHub) mrPivot.attach(fallbackMainHub);
            if (fallbackMainBlades) mrPivot.attach(fallbackMainBlades);
            foundMain = mrPivot;
          }
          if (!foundTail && fallbackTailMesh) {
            const trPivot = new THREE.Group();
            trPivot.name = 'TailRotor';
            const tb = new THREE.Box3().setFromObject(fallbackTailMesh);
            const tc = new THREE.Vector3();
            tb.getCenter(tc);
            trPivot.position.copy(tc);
            root.add(trPivot);
            trPivot.updateMatrixWorld(true);
            trPivot.attach(fallbackTailMesh);
            foundTail = trPivot;
          }

          const wrap = new THREE.Group();
          wrap.add(root);
          wrap.updateMatrixWorld(true);

          // Exact 1:1 Airbus AS350 / H125 Écureuil scale vs R22 (7.67m): 10.69m main rotor diameter
          let scale = 0.733;
          if (foundMain && foundMain.geometry && foundMain.geometry.boundingBox) {
            const bb = foundMain.geometry.boundingBox;
            // Exact radius from centered hub (0, 0) to furthest blade tip
            const maxR = Math.max(
              Math.abs(bb.min.x),
              Math.abs(bb.max.x),
              Math.abs(bb.min.z),
              Math.abs(bb.max.z)
            );
            if (maxR > 1.0) scale = 10.69 / (maxR * 2);
          }
          wrap.scale.setScalar(scale);
          wrap.updateMatrixWorld(true);

          // Center (x = 0, z = 0) directly on symmetric landing-skid X-center & MainRotor Z-mast, and ground skids flush at y = -1.22
          const scaledBox = new THREE.Box3().setFromObject(wrap);
          const tmpV = new THREE.Vector3();
          let fMinX = Infinity, fMaxX = -Infinity;
          const skidCutY = scaledBox.min.y + 0.18;
          root.traverse((obj) => {
            if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
            if (obj.name === 'MainRotor' || obj.name === 'TailRotor') return;
            const pos = obj.geometry.attributes.position;
            const mat = obj.matrixWorld;
            for (let i = 0; i < pos.count; i++) {
              tmpV.fromBufferAttribute(pos, i).applyMatrix4(mat);
              if (tmpV.y <= skidCutY) {
                if (tmpV.x < fMinX) fMinX = tmpV.x;
                if (tmpV.x > fMaxX) fMaxX = tmpV.x;
              }
            }
          });
          let cgX = isFinite(fMinX) && isFinite(fMaxX) ? (fMinX + fMaxX) * 0.5 : (scaledBox.min.x + scaledBox.max.x) * 0.5;
          let cgZ = (scaledBox.min.z + scaledBox.max.z) * 0.5;

          const mainPivot = foundMain;
          if (foundMain) {
            const hubWorld = new THREE.Vector3();
            foundMain.getWorldPosition(hubWorld);
            cgX = hubWorld.x;
            cgZ = hubWorld.z;
          }

          wrap.position.set(
            -cgX,
            -1.22 - scaledBox.min.y,
            -cgZ
          );
          wrap.updateMatrixWorld(true);

          // Measure exact fuselage, nose, tail-fin, and belly coordinates for flush light mounting
          const finalBox = new THREE.Box3().setFromObject(wrap);
          const finalSize = new THREE.Vector3();
          finalBox.getSize(finalSize);
          const rotorBandY = finalBox.max.y - finalSize.y * 0.22;

          let noseMaxZ = -Infinity;
          let cabinMaxX = 1.05;
          let cabinMinX = -1.05;
          let tailMinZ = Infinity;
          let tailRearY = 0.6;
          let tailTopY = -Infinity;
          let tailTopZ = finalBox.min.z;
          let bellyMinY = -0.72;

          root.traverse((obj) => {
            if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
            if (obj.name === 'MainRotor' || obj.name === 'TailRotor') return;
            const pos = obj.geometry.attributes.position;
            const mat = obj.matrixWorld;
            for (let i = 0; i < pos.count; i++) {
              tmpV.fromBufferAttribute(pos, i).applyMatrix4(mat);
              if (tmpV.y < rotorBandY) {
                if (tmpV.y > -0.85 && Math.abs(tmpV.x) < 0.75 && tmpV.z > noseMaxZ) {
                  noseMaxZ = tmpV.z;
                }
                if (tmpV.z > -1.0 && tmpV.z < 1.8 && tmpV.y > -0.75 && tmpV.y < 0.55) {
                  if (tmpV.x > cabinMaxX) cabinMaxX = tmpV.x;
                  if (tmpV.x < cabinMinX) cabinMinX = tmpV.x;
                }
                if (Math.abs(tmpV.x) < 0.55 && Math.abs(tmpV.z) < 0.75 && tmpV.y > -0.92) {
                  if (tmpV.y < bellyMinY) bellyMinY = tmpV.y;
                }
                if (tmpV.z < tailMinZ && Math.abs(tmpV.x) < 0.55) {
                  tailMinZ = tmpV.z;
                  tailRearY = tmpV.y;
                }
              }
            }
          });

          let chinLowest = Infinity;
          let boomTopY = -Infinity;
          const midTailZ = isFinite(tailMinZ) ? tailMinZ * 0.58 : -4.2;
          root.traverse((obj) => {
            if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
            if (obj.name === 'MainRotor' || obj.name === 'TailRotor') return;
            const pos = obj.geometry.attributes.position;
            const mat = obj.matrixWorld;
            for (let i = 0; i < pos.count; i++) {
              tmpV.fromBufferAttribute(pos, i).applyMatrix4(mat);
              if (isFinite(noseMaxZ) && tmpV.z > noseMaxZ - 0.55 && tmpV.y > -0.88 && Math.abs(tmpV.x) < 0.55) {
                if (tmpV.y < chinLowest) chinLowest = tmpV.y;
              }
              if (isFinite(tailMinZ) && tmpV.z < tailMinZ + 1.4 && Math.abs(tmpV.x) < 0.45) {
                if (tmpV.y > tailTopY) {
                  tailTopY = tmpV.y;
                  tailTopZ = tmpV.z;
                }
              }
              if (Math.abs(tmpV.z - midTailZ) < 0.45 && Math.abs(tmpV.x) < 0.40) {
                if (tmpV.y > boomTopY) boomTopY = tmpV.y;
              }
            }
          });

          const noseChinY = isFinite(chinLowest) ? Math.min(-0.18, chinLowest + 0.14) : -0.45;
          this.models.phoenix.searchPos.set(0, noseChinY, isFinite(noseMaxZ) ? noseMaxZ - 0.04 : 3.2);
          this.models.phoenix.portNavPos = new THREE.Vector3(cabinMaxX + 0.03, -0.10, 0.35);
          this.models.phoenix.stbdNavPos = new THREE.Vector3(cabinMinX - 0.03, -0.10, 0.35);
          this.models.phoenix.aftNavPos = new THREE.Vector3(
            0,
            Math.max(0.0, Math.min(2.2, tailRearY)),
            isFinite(tailMinZ) ? tailMinZ - 0.04 : -8.5
          );
          this.models.phoenix.beaconPos.set(
            0,
            isFinite(tailTopY) ? tailTopY + 0.06 : 2.1,
            isFinite(tailTopZ) ? tailTopZ : -7.8
          );
          this.models.phoenix.strobePos.set(
            0,
            isFinite(boomTopY) ? boomTopY + 0.06 : 0.85,
            midTailZ
          );
          this.models.phoenix.hookMountY = Math.max(-0.92, bellyMinY - 0.02);

          if (!this._phoenixStripped) {
            this._phoenixStripped = true;
            while (phx.children.length > 0) {
              phx.remove(phx.children[0]);
            }
          }
          wrap.name = `phoenix_livery_${liveryId}`;
          wrap.visible = false;
          phx.add(wrap);
          if (window.applyGlobalCelShading) {
            window.applyGlobalCelShading(wrap, { isHelicopter: true, outlineWidth: 0.014, addCreases: false });
          }

          this._liveryVariants.phoenix[liveryId] = {
            wrap,
            mainRotor: mainPivot,
            tailRotor: foundTail,
            scale
          };
          if ((this.activeLiveries && this.activeLiveries.phoenix) === liveryId) {
            this._activateFleetVariant('phoenix', liveryId);
          }

          console.log(
            `[GLB] Loaded Phoenix (${liveryId}):`,
            'scale=', +scale.toFixed(4),
            'mainRotor=', Boolean(foundMain),
            'tailRotor=', Boolean(foundTail)
          );
        },
        undefined,
        (err) => {
          delete this._liveryLoading[key];
          console.error(`[GLB] Failed to load Phoenix (${liveryId}):`, err);
        }
      );
    }

    /**
     * Authentic UH-60M Black Hawk 4-MFD Glass Cockpit Interior (visible in Cockpit View!)
     * Modeled directly from the UH-60M photo: sweeping curved glare shield, 4 large square MFDs
     * (with live rotating Topographic GPS + live Artificial Horizon & Fuel Qty on the pilot's screens),
     * angled center avionics pedestal, collective lever, curved S-bend cyclic stick, rudder pedals,
     * center windshield mullion post with flexible vent duct, wiper arm, and unobstructed panoramic view!
     */
    _buildUH60CockpitInterior() {
      const ck = new THREE.Group();
      ck.visible = false;
      this.uh60CockpitGroup = ck;
      this.bodyTiltGroup.add(ck);

      const glareMat = new THREE.MeshStandardMaterial({ color: 0x2a2f33, roughness: 0.78, metalness: 0.12 });
      const dashBlack = new THREE.MeshStandardMaterial({ color: 0x111518, roughness: 0.65, metalness: 0.25 });
      const bezelMat = new THREE.MeshStandardMaterial({ color: 0x1e242a, roughness: 0.45, metalness: 0.55 });
      const pillarMat = new THREE.MeshStandardMaterial({ color: 0x171b1e, roughness: 0.58, metalness: 0.35 });
      const chromeStick = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.82 });
      const oliveNose = new THREE.MeshStandardMaterial({ color: 0x262e23, roughness: 0.62, metalness: 0.14 });
      const yellowBtn = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
      const redBtn = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      const greenLed = new THREE.MeshBasicMaterial({ color: 0x22c55e });
      const copilotScreenMat = new THREE.MeshBasicMaterial({ color: 0x0a1c36 });

      // 1. Sweeping Curved Glare Shield & Main Instrument Panel (z = +2.85, y = +0.46)
      const glareTop = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.065, 0.42), glareMat);
      glareTop.position.set(0, 0.54, 2.86);
      glareTop.rotation.x = 0.08;
      ck.add(glareTop);

      // Rounded padded front brow lip along the glare shield
      const glareLip = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 2.26, 12), glareMat);
      glareLip.rotation.z = Math.PI / 2;
      glareLip.position.set(0, 0.545, 2.66);
      ck.add(glareLip);

      // Main angled instrument panel backing board
      const mainDash = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.44, 0.12), dashBlack);
      mainDash.position.set(0, 0.31, 2.88);
      mainDash.rotation.x = -0.22;
      ck.add(mainDash);

      // Helper to build a rugged square UH-60M MFD with illuminated perimeter OSB keys
      const buildUhMfd = (cx, tex, isLive) => {
        const g = new THREE.Group();
        g.position.set(cx, 0.32, 2.82);
        g.rotation.x = -0.22;
        const outer = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.34, 0.03), bezelMat);
        g.add(outer);
        const screenMat = isLive
          ? new THREE.MeshBasicMaterial({ map: tex })
          : copilotScreenMat;
        const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.31, 0.27), screenMat);
        scr.position.set(0, 0, -0.017);
        scr.rotation.y = Math.PI; // face pilot (-Z)
        g.add(scr);
        // Perimeter OSB buttons (top/bottom/left/right)
        for (let b = -2; b <= 2; b++) {
          const bt = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.014, 0.012), glareMat);
          bt.position.set(b * 0.055, 0.154, -0.018);
          const bb = bt.clone();
          bb.position.y = -0.154;
          g.add(bt, bb);
        }
        ck.add(g);
      };

      // Looking forward (+Z) from right pilot seat (-X):
      // Pilot's LEFT MFD (x = -0.32) = Live GPS Moving Map; Pilot's RIGHT MFD (x = -0.76) = Live Attitude + Fuel Qty!
      buildUhMfd(-0.32, this.cockpitGpsTex, true);
      buildUhMfd(-0.76, this.cockpitFuelTex, true);
      // Copilot's dual MFDs on the left side (+X)
      buildUhMfd(0.38, null, false);
      buildUhMfd(0.82, null, false);

      // Center Standby Instrument & Master Caution Cluster (x = +0.03)
      const stbyBox = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.05), bezelMat);
      stbyBox.position.set(0.03, 0.34, 2.82);
      stbyBox.rotation.x = -0.22;
      ck.add(stbyBox);
      const stbyDisp = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.10), new THREE.MeshBasicMaterial({ color: 0x0e3a52 }));
      stbyDisp.position.set(0.03, 0.40, 2.79);
      stbyDisp.rotation.x = -0.22;
      stbyDisp.rotation.y = Math.PI;
      ck.add(stbyDisp);
      // Master Warning / Caution annunciator strip
      for (let i = 0; i < 4; i++) {
        const led = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.014, 0.01), i === 0 ? greenLed : yellowBtn);
        led.position.set(-0.02 + i * 0.036, 0.25, 2.79);
        ck.add(led);
      }

      // 2. Wide Center Avionics Pedestal (between pilot & copilot seats!)
      const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 1.15), dashBlack);
      pedestal.position.set(0.02, -0.02, 2.38);
      pedestal.rotation.x = 0.22;
      ck.add(pedestal);
      // Tactile CDU keypad & radio toggle rows on pedestal top
      const cduPad = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.42), bezelMat);
      cduPad.position.set(0.02, 0.19, 2.48);
      cduPad.rotation.x = 0.22;
      ck.add(cduPad);
      const cduScr = new THREE.Mesh(new THREE.PlaneGeometry(0.20, 0.14), new THREE.MeshBasicMaterial({ color: 0x06291a }));
      cduScr.position.set(-0.08, 0.22, 2.60);
      cduScr.rotation.x = -Math.PI / 2 + 0.22;
      ck.add(cduScr);

      // 3. Left-Hand Collective Lever (just left of pilot's seat, beside center pedestal)
      const collArm = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.44, 10), chromeStick);
      collArm.position.set(-0.22, 0.08, 2.28);
      collArm.rotation.x = 0.85;
      const collHead = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.075, 0.14), dashBlack);
      collHead.position.set(-0.22, 0.22, 2.44);
      const collSw = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.022, 0.022), yellowBtn);
      collSw.position.set(-0.22, 0.265, 2.46);
      ck.add(collArm, collHead, collSw);

      // 4. Curved S-Bend Pilot Cyclic Stick (directly in front of right pilot seat x = -0.52)
      const cycCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.52, -0.32, 2.66),
        new THREE.Vector3(-0.52, -0.06, 2.68),
        new THREE.Vector3(-0.52, 0.10, 2.54),
        new THREE.Vector3(-0.52, 0.22, 2.56)
      ]);
      const cycTube = new THREE.Mesh(new THREE.TubeGeometry(cycCurve, 14, 0.022, 8, false), pillarMat);
      ck.add(cycTube);
      const cycGrip = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.11, 0.068), bezelMat);
      cycGrip.position.set(-0.52, 0.25, 2.56);
      const cycHat = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.02, 8), redBtn);
      cycHat.rotation.x = Math.PI / 2;
      cycHat.position.set(-0.54, 0.28, 2.52);
      const cycTrim = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.018), yellowBtn);
      cycTrim.position.set(-0.50, 0.28, 2.52);
      ck.add(cycGrip, cycHat, cycTrim);

      // Anti-torque rudder pedals down in footwell
      [-0.36, -0.68].forEach((px) => {
        const ped = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.15, 0.03), chromeStick);
        ped.position.set(px, -0.22, 2.94);
        ck.add(ped);
      });

      // 5. Heavy Black Angled Windshield Pillars, Center Mullion Post + Ribbed Air Duct & Wiper!
      const centerPost = new THREE.Mesh(new THREE.BoxGeometry(0.085, 1.05, 0.09), pillarMat);
      centerPost.position.set(0.0, 0.88, 2.74);
      centerPost.rotation.x = -0.68;
      ck.add(centerPost);

      // Iconic ribbed flexible defogger air hose curving along the center windshield post (from photo!)
      const ductCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.08, 0.56, 2.92),
        new THREE.Vector3(0.07, 0.84, 2.74),
        new THREE.Vector3(0.09, 1.15, 2.48)
      ]);
      const ductMesh = new THREE.Mesh(new THREE.TubeGeometry(ductCurve, 14, 0.032, 8, false), glareMat);
      ck.add(ductMesh);

      // Left & Right heavy A-pillars + side door posts + overhead header bar
      [-1.12, 1.12].forEach((ax) => {
        const aPil = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.08, 0.09), pillarMat);
        aPil.position.set(ax, 0.86, 2.72);
        aPil.rotation.x = -0.68;
        ck.add(aPil);
      });
      const topHeader = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.10, 0.24), pillarMat);
      topHeader.position.set(0, 1.24, 2.34);
      ck.add(topHeader);

      // Windshield wiper arm parked cleanly along the lower-left base of the right windshield (unobstructed view!)
      const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.42, 0.016), dashBlack);
      wiper.position.set(-0.26, 0.58, 2.94);
      wiper.rotation.x = -0.68;
      wiper.rotation.z = 1.18;
      ck.add(wiper);

      // Sloped exterior Olive-Drab Black Hawk nose cowling visible over the glare shield!
      const noseHood = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.28, 1.15), oliveNose);
      noseHood.position.set(0, 0.22, 3.62);
      noseHood.rotation.x = 0.24;
      ck.add(noseHood);
    }

    setMultiplayerBalanced(enabled) {
      this.mpBalanced = Boolean(enabled);
      const id = this.modelId || 'r22';
      if (this.mpBalanced) {
        this.maxCapacity = 1;
        this.ropeMaxLen = 15.5;
        this.smartLineMagnet = false;
        this.winchSpeedMult = 1.0;
      } else {
        this.maxCapacity = id === 'paladin' ? 4 : (id === 'uh60' || id === 'gull') ? 3 : (id === 'md500' || id === 'phoenix' || id === 'albatross') ? 2 : 1;
        this.ropeMaxLen = id === 'md500' || id === 'littlebird' || id === 'phoenix' || id === 'gull' || id === 'albatross' || id === 'paladin' ? 21.5 : 15.5;
        this.smartLineMagnet = id === 'littlebird' || id === 'md500' || id === 'gull' || id === 'paladin';
        this.winchSpeedMult = id === 'littlebird' ? 2.0 : 1.0;
      }
    }

    setModel(modelId) {
      if (this.cockpit) this.cockpit.forceRestore();
      const id = this.models[modelId] ? modelId : 'r22';
      this.modelId = id;
      for (const key of Object.keys(this.models)) {
        this.models[key].group.visible = key === id;
      }
      // Lazy-load active livery (defaults to 'stock') on first display so boot never downloads unused GLBs!
      const activeLid = (this.activeLiveries && this.activeLiveries[id]) || 'stock';
      const hasLoaded = id === 'r22'
        ? Boolean(this._r22Variants && this._r22Variants[activeLid])
        : Boolean(this._liveryVariants && this._liveryVariants[id] && this._liveryVariants[id][activeLid]);
      const isLoading = Boolean(this._liveryLoading && this._liveryLoading[`${id}:${activeLid}`]);
      if (!hasLoaded && !isLoading) {
        this.setLivery(id, activeLid);
      }
      const active = this.models[id];
      this.setMultiplayerBalanced(this.mpBalanced);
      this.mainRotor = active.mainRotor;
      this.rotorBlurDisc = active.rotorBlurDisc;
      this.tailRotor = active.tailRotor;
      this.bladeAssemblies = active.bladeAssemblies;

      if (this.strobeLight && active.strobePos) this.strobeLight.position.copy(active.strobePos);
      if (this.beaconLight && active.beaconPos) this.beaconLight.position.copy(active.beaconPos);
      if (this.searchLight && active.searchPos) this.searchLight.position.copy(active.searchPos);
      if (this.landingLenses && active.searchPos) {
        for (const item of this.landingLenses) {
          item.lens.position.set(item.lx, active.searchPos.y, active.searchPos.z);
          item.flare.position.set(item.lx, active.searchPos.y, active.searchPos.z + 0.05);
        }
      }
      const pPos = active.portNavPos || { x: 0.64, y: -0.14, z: 0.18 };
      const sPos = active.stbdNavPos || { x: -0.64, y: -0.14, z: 0.18 };
      const aPos = active.aftNavPos || { x: 0, y: 0.28, z: -4.76 };
      if (this.portNavLight) {
        this.portNavLight.bulb.position.set(pPos.x, pPos.y, pPos.z);
        this.portNavLight.flare.position.set(pPos.x, pPos.y, pPos.z);
      }
      if (this.portNavGlow) this.portNavGlow.position.set(pPos.x + 0.06, pPos.y, pPos.z);
      if (this.stbdNavLight) {
        this.stbdNavLight.bulb.position.set(sPos.x, sPos.y, sPos.z);
        this.stbdNavLight.flare.position.set(sPos.x, sPos.y, sPos.z);
      }
      if (this.stbdNavGlow) this.stbdNavGlow.position.set(sPos.x - 0.06, sPos.y, sPos.z);
      if (this.aftNavLight) {
        this.aftNavLight.bulb.position.set(aPos.x, aPos.y, aPos.z);
        this.aftNavLight.flare.position.set(aPos.x, aPos.y, aPos.z);
      }
      if (this.hookMount) {
        this.hookMount.position.y = active.hookMountY !== undefined ? active.hookMountY : -0.76;
      }
      // Ensure blades match current crash/intact state
      for (const b of this.bladeAssemblies) {
        if (!this.bladesBroken) {
          b.outerGroup.visible = true;
          b.holder.rotation.set(0, b.baseRotY, 0.025);
        }
      }
      if (this.uh60ExtGroup) this.uh60ExtGroup.visible = true;
      if (this.uh60CockpitGroup) this.uh60CockpitGroup.visible = false;
      if (this.cockpitConsoleGroup) {
        this.cockpitConsoleGroup.visible = false;
      }
      if (this.pilotGroup) {
        this.pilotGroup.visible = false;
      }
      if (this.seatsGroup) {
        this.seatsGroup.visible = false;
      }
      if (this._silhouetteActive) {
        this.setSilhouetteMode(true);
      }
    }

    /**
     * Pure pitch-black unlit silhouette mode for locked helicopters in the Hangar showroom
     * (zero light, zero color until purchased!).
     */
    setSilhouetteMode(locked) {
      if (this.cockpit) this.cockpit.forceRestore();
      this._silhouetteActive = Boolean(locked);
      if (!this._blackSilhouetteMat) {
        this._blackSilhouetteMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
      }
      if (this.uh60ExtGroup) this.uh60ExtGroup.visible = true;
      if (this.uh60CockpitGroup) this.uh60CockpitGroup.visible = false;
      if (this.cockpitConsoleGroup) {
        this.cockpitConsoleGroup.visible = false;
      }
      if (this.pilotGroup) {
        this.pilotGroup.visible = false;
      }
      if (this.seatsGroup) {
        this.seatsGroup.visible = false;
      }
      const blurDiscSet = new Set();
      Object.values(this.models).forEach((m) => {
        if (m && m.rotorBlurDisc) blurDiscSet.add(m.rotorBlurDisc);
      });
      if (this.rotorBlurDisc) blurDiscSet.add(this.rotorBlurDisc);

      this.bodyTiltGroup.traverse((obj) => {
        if (blurDiscSet.has(obj)) {
          if (!this._silhouetteActive && obj.userData && obj.userData._origMat) {
            obj.material = obj.userData._origMat;
            delete obj.userData._origMat;
          }
          return;
        }
        if (obj.userData && obj.userData._isCockpitInterior) return;
        if (obj.userData && obj.userData._isCelOutline) {
          if (obj.isLineSegments) obj.visible = !this._silhouetteActive;
          return;
        }
        if (obj.isMesh) {
          if (this._silhouetteActive) {
            if (!obj.userData._origMat) obj.userData._origMat = obj.material;
            obj.material = this._blackSilhouetteMat;
          } else if (obj.userData._origMat) {
            obj.material = obj.userData._origMat;
            delete obj.userData._origMat;
          }
        } else if (obj.isSprite) {
          obj.visible = !this._silhouetteActive;
        }
      });
      if (this.rotorBlurDisc && this._silhouetteActive) {
        this.rotorBlurDisc.visible = false;
      }
      if (this.strobeLight) this.strobeLight.visible = !this._silhouetteActive;
      if (this.beaconLight) this.beaconLight.visible = !this._silhouetteActive;
      if (this.portNavGlow) this.portNavGlow.intensity = this._silhouetteActive ? 0 : 0.75;
      if (this.stbdNavGlow) this.stbdNavGlow.intensity = this._silhouetteActive ? 0 : 0.75;
      if (this.searchLight && this._silhouetteActive) this.searchLight.intensity = 0;
    }

    _buildLongLine() {
      // Crisp 4-band cel-shading toon gradient matching the rest of the world & aircraft
      const gradData = new Uint8Array([82, 82, 82, 255, 145, 145, 145, 255, 208, 208, 208, 255, 255, 255, 255, 255]);
      const toonGrad = new THREE.DataTexture(gradData, 4, 1, THREE.RGBAFormat);
      toonGrad.minFilter = THREE.NearestFilter;
      toonGrad.magFilter = THREE.NearestFilter;
      toonGrad.generateMipmaps = false;
      toonGrad.needsUpdate = true;

      // Pre-allocate multi-segment flexible 3D tube (14 segments x 6 radial sides) for organic rope flex!
      this._ropeSegs = 14;
      this._ropeRadSegs = 6;
      const rings = this._ropeSegs + 1;
      const radSegs = this._ropeRadSegs;
      const vertCount = rings * radSegs;
      const indices = [];
      for (let i = 0; i < this._ropeSegs; i++) {
        for (let j = 0; j < radSegs; j++) {
          const a = i * radSegs + j;
          const b = i * radSegs + ((j + 1) % radSegs);
          const c = (i + 1) * radSegs + j;
          const d = (i + 1) * radSegs + ((j + 1) % radSegs);
          indices.push(a, c, b, b, c, d);
        }
      }

      const makeTubeGeo = () => {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(vertCount * 3), 3));
        geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(vertCount * 3), 3));
        geo.setIndex(indices);
        return geo;
      };

      this.cableMesh = new THREE.Mesh(
        makeTubeGeo(),
        new THREE.MeshToonMaterial({ color: 0xeaeef6, gradientMap: toonGrad })
      );
      this.cableMesh.frustumCulled = false;
      this.cableMesh.userData._noCelOutline = true;
      this.ropeGroup.add(this.cableMesh);

      // Matching cel-shaded dark BackSide outline tube so the flexing rope pops cleanly from every angle!
      this.cableOutlineMesh = new THREE.Mesh(
        makeTubeGeo(),
        new THREE.MeshBasicMaterial({ color: 0x0b111c, side: THREE.BackSide })
      );
      this.cableOutlineMesh.frustumCulled = false;
      this.cableOutlineMesh.userData._noCelOutline = true;
      this.ropeGroup.add(this.cableOutlineMesh);

      // Reusable scratch vectors for zero-GC per-frame Bézier rope flex updates
      this._ropeFlexVec = new THREE.Vector3();
      this._ropeBowTarget = new THREE.Vector3();
      this._ropeP1 = new THREE.Vector3();
      this._ropePts = Array.from({ length: rings }, () => new THREE.Vector3());
      this._ropeTan = new THREE.Vector3();
      this._ropeSide = new THREE.Vector3();
      this._ropeBinorm = new THREE.Vector3();
      this._ropeUpRef = new THREE.Vector3();
      this._lastWindVec = null;

      // High-visibility cel-shaded orange marker float ball (rides along the curved rope!)
      this.swivelBall = new THREE.Mesh(
        new THREE.SphereGeometry(0.27, 12, 10),
        new THREE.MeshToonMaterial({
          color: 0xff551a,
          emissive: 0x7c2d12,
          emissiveIntensity: 0.25,
          gradientMap: toonGrad
        })
      );
      const swivelOutline = new THREE.Mesh(
        new THREE.SphereGeometry(0.31, 12, 10),
        new THREE.MeshBasicMaterial({ color: 0x0b111c, side: THREE.BackSide })
      );
      swivelOutline.userData._noCelOutline = true;
      this.swivelBall.add(swivelOutline);
      this.ropeGroup.add(this.swivelBall);

      // Cel-shaded gold cargo hook
      this.hookMesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.32, 0),
        new THREE.MeshToonMaterial({ color: 0xfbbf24, gradientMap: toonGrad })
      );
      const hookOutline = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.365, 0),
        new THREE.MeshBasicMaterial({ color: 0x0b111c, side: THREE.BackSide })
      );
      hookOutline.userData._noCelOutline = true;
      this.hookMesh.add(hookOutline);
      this.ropeGroup.add(this.hookMesh);

      this.ropeGroup.add(this.bundleGroup);

      // High-visibility cel-shaded Bambi Bucket (shown on the long line in Wildfire Mode!)
      this.bambiBucketMode = false;
      this.bambiBucketFill = 0;
      const bucketGrp = new THREE.Group();
      const matOrange = new THREE.MeshToonMaterial({ color: 0xf97316, side: THREE.DoubleSide });
      const matDark = new THREE.MeshToonMaterial({ color: 0x1e293b });
      const matRim = new THREE.MeshToonMaterial({ color: 0xfacc15 });
      const matWater = new THREE.MeshToonMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.28
      });

      // 4 suspension straps from hook swivel (0,0,0) down to bucket rim (y = -1.35)
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.55, 5), matDark);
        strap.position.set(Math.cos(a) * 0.42, -0.68, Math.sin(a) * 0.42);
        strap.rotation.z = Math.cos(a) * 0.52;
        strap.rotation.x = -Math.sin(a) * 0.52;
        bucketGrp.add(strap);
      }
      // Yellow upper floatation rim ring
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.085, 8, 18), matRim);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = -1.36;
      bucketGrp.add(rim);

      // Tapered orange canvas Bambi Bucket shell
      const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.52, 1.48, 16, 1, true), matOrange);
      shell.position.y = -2.1;
      shell.castShadow = true;
      bucketGrp.add(shell);

      // Bottom dump valve assembly
      const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.24, 0.42, 12), matDark);
      valve.position.y = -3.0;
      bucketGrp.add(valve);

      // Rising turquoise water surface inside the bucket
      const waterDisc = new THREE.Mesh(new THREE.CircleGeometry(0.76, 16), matWater);
      waterDisc.rotation.x = -Math.PI / 2;
      waterDisc.position.y = -2.65;
      waterDisc.visible = false;
      bucketGrp.add(waterDisc);

      bucketGrp.visible = false;
      this.bambiBucketGroup = bucketGrp;
      this.bambiWaterDisc = waterDisc;
      this.bundleGroup.add(bucketGrp);

      this.hookReticle = new THREE.Mesh(
        new THREE.RingGeometry(0.9, 1.25, 20),
        new THREE.MeshBasicMaterial({
          color: 0xfbbf24,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.65
        })
      );
      this.hookReticle.rotation.x = -Math.PI / 2;
      this.hookReticle.visible = false;
      this.scene.add(this.hookReticle);
    }

    setBambiBucketMode(enabled) {
      this.bambiBucketMode = Boolean(enabled);
      if (this.bambiBucketGroup) this.bambiBucketGroup.visible = this.bambiBucketMode;
      if (this.hookMesh) this.hookMesh.visible = !this.bambiBucketMode;
      if (this.bambiBucketMode) {
        this.bambiBucketFill = 0;
        this.setBambiBucketFill(0);
      }
    }

    setBambiBucketFill(frac) {
      this.bambiBucketFill = THREE.MathUtils.clamp(frac || 0, 0, 1);
      if (this.bambiWaterDisc) {
        this.bambiWaterDisc.visible = this.bambiBucketMode && this.bambiBucketFill > 0.03;
        this.bambiWaterDisc.position.y = THREE.MathUtils.lerp(-2.65, -1.44, this.bambiBucketFill);
        const rScale = THREE.MathUtils.lerp(0.66, 1.0, this.bambiBucketFill);
        this.bambiWaterDisc.scale.setScalar(rScale);
      }
    }

    /**
     * Enables/disables the Crop Dusting spray boom rig (twin 6.2m side booms, 10 brass nozzles, fuselage-fitted struts, no rope, no chem tank).
     * Built lazily ONLY when entering Crop Dusting, and completely removed from the scene when exiting!
     */
    setCropDustMode(enabled) {
      const next = Boolean(enabled);
      this.cropDustMode = next;
      if (next) {
        this.releaseAllTrees();
        this.ropeLowered = false;
        if (this.ropeGroup) this.ropeGroup.visible = false;
        if (this.hookReticle) this.hookReticle.visible = false;
        this._buildCropBoomsForActiveModel();
        this._cropSprayPuffs = this._cropSprayPuffs || [];
        this._cropSprayAccum = 0;
      } else {
        if (this.cropBoomGroup) {
          if (this.cropBoomGroup.parent) this.cropBoomGroup.parent.remove(this.cropBoomGroup);
          this.cropBoomGroup = null;
        }
        if (this._cropSprayPuffs && this._cropSprayPuffs.length > 0) {
          for (const pf of this._cropSprayPuffs) {
            if (pf.mesh && pf.mesh.parent) pf.mesh.parent.remove(pf.mesh);
          }
          this._cropSprayPuffs = [];
        }
        if (this.ropeGroup) this.ropeGroup.visible = true;
      }
    }

    _buildCropBoomsForActiveModel() {
      if (this.cropBoomGroup) {
        if (this.cropBoomGroup.parent) this.cropBoomGroup.parent.remove(this.cropBoomGroup);
        this.cropBoomGroup = null;
      }
      const g = new THREE.Group();
      g.name = 'crop_dust_booms';
      const gradMap = window.WorldModule && window.WorldModule.getToonGradientMap ? window.WorldModule.getToonGradientMap() : null;
      const mPipe = new THREE.MeshToonMaterial({ color: 0xdbeafe, gradientMap: gradMap });
      const mStrut = new THREE.MeshToonMaterial({ color: 0x334155, gradientMap: gradMap });
      const mNozzle = new THREE.MeshToonMaterial({ color: 0xd97706, gradientMap: gradMap });
      const mTip = new THREE.MeshToonMaterial({ color: 0xef4444, gradientMap: gradMap });

      // Measure active helicopter fuselage bounds so struts ALWAYS meet the actual model cleanly!
      let fuseHalfW = 0.72;
      let boomY = -0.78;
      let upperAttachY = 0.05;
      let fwdAttachZ = 0.95;
      const boomZ = -0.18;
      const activeEntry = this.models && this.models[this.currentModelId];
      if (activeEntry && activeEntry.group) {
        try {
          activeEntry.group.updateMatrixWorld(true);
          const box = new THREE.Box3();
          const tmpBox = new THREE.Box3();
          const invBody = new THREE.Matrix4().copy(this.bodyTiltGroup.matrixWorld).invert();
          activeEntry.group.traverse((child) => {
            if (!child.isMesh || !child.visible) return;
            const n = (child.name || '').toLowerCase();
            if (n.includes('rotor') || n.includes('blade') || n.includes('disc') || n.includes('outline')) return;
            tmpBox.setFromObject(child);
            tmpBox.applyMatrix4(invBody);
            // Focus on central cabin region (|z| < 2.2) to measure cabin width & belly height accurately
            if (tmpBox.min.z < 2.2 && tmpBox.max.z > -2.2) {
              box.union(tmpBox);
            }
          });
          if (!box.isEmpty()) {
            const halfW = Math.max(Math.abs(box.min.x), Math.abs(box.max.x));
            fuseHalfW = THREE.MathUtils.clamp(halfW * 0.62, 0.48, 1.35);
            boomY = THREE.MathUtils.clamp(box.min.y + 0.34, -1.35, -0.45);
            upperAttachY = THREE.MathUtils.clamp(boomY + 0.72, -0.55, 0.55);
            fwdAttachZ = THREE.MathUtils.clamp(box.max.z * 0.52, 0.65, 1.85);
          }
        } catch (_) {}
      }

      // Helper to build a strut cylinder connecting exact 3D points A -> B (guarantees flush fuselage contact!)
      const addStrutBetween = (ax, ay, az, bx, by, bz, radius) => {
        const pA = new THREE.Vector3(ax, ay, az);
        const pB = new THREE.Vector3(bx, by, bz);
        const diff = new THREE.Vector3().subVectors(pB, pA);
        const len = diff.length();
        if (len < 0.05) return;
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 6), mStrut);
        cyl.position.copy(pA).addScaledVector(diff, 0.5);
        cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), diff.normalize());
        g.add(cyl);
      };

      // Main transverse spray boom bar spanning ±6.2m (12.4m total spray swath, booms only — no chem tank!)
      const boomHalf = 6.2;
      const mainBar = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, boomHalf * 2, 8), mPipe);
      mainBar.rotation.z = Math.PI / 2;
      mainBar.position.set(0, boomY, boomZ);
      g.add(mainBar);

      for (const side of [-1, 1]) {
        // Red wingtip end-caps
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), mTip);
        cap.position.set(side * boomHalf, boomY, boomZ);
        g.add(cap);

        // Outer upper diagonal strut: boom (side * 4.2) -> fuselage upper mount (inset slightly inside cabin wall)
        addStrutBetween(
          side * 4.2, boomY, boomZ,
          side * (fuseHalfW * 0.72), upperAttachY, boomZ + 0.08,
          0.028
        );
        // Inner vertical/angled belly clamp strut: boom -> fuselage lower side
        addStrutBetween(
          side * (fuseHalfW + 0.55), boomY, boomZ,
          side * (fuseHalfW * 0.55), boomY + 0.42, boomZ,
          0.030
        );
        // Forward drag-brace strut: boom -> forward fuselage chin mount
        addStrutBetween(
          side * 3.1, boomY, boomZ,
          side * (fuseHalfW * 0.60), boomY + 0.16, fwdAttachZ,
          0.024
        );
      }

      // 10 downward brass spray nozzles spaced cleanly along both booms
      this._cropNozzleLocalXs = [-5.8, -4.6, -3.4, -2.2, -1.1, 1.1, 2.2, 3.4, 4.6, 5.8];
      for (const nx of this._cropNozzleLocalXs) {
        const noz = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 6), mNozzle);
        noz.rotation.x = Math.PI;
        noz.position.set(nx, boomY - 0.11, boomZ);
        g.add(noz);
      }
      this._cropBoomLocalY = boomY - 0.16;
      this._cropBoomLocalZ = boomZ;

      if (typeof window.applyGlobalCelShading === 'function') {
        window.applyGlobalCelShading(g, { isHelicopter: true, outlineWidth: 0.014, addCreases: false });
      }
      this.cropBoomGroup = g;
      if (this.bodyTiltGroup) this.bodyTiltGroup.add(g);
    }

    updateCropSpray(dt, isSpraying, getGroundYFn) {
      if (!this.cropDustMode) return;
      if (!this._cropSprayPuffs) this._cropSprayPuffs = [];
      if (!this._cropPuffGeo) {
        this._cropPuffGeo = new THREE.IcosahedronGeometry(0.48, 1);
      }

      if (isSpraying && !this.crashed && !this.onGround && this.cropBoomGroup) {
        this._cropSprayAccum = (this._cropSprayAccum || 0) + dt;
        if (this._cropSprayAccum >= 0.038) {
          this._cropSprayAccum = 0;
          const xs = this._cropNozzleLocalXs || [-5.4, -3.6, -1.8, 1.8, 3.6, 5.4];
          this.root.updateMatrixWorld(true);
          // Emit Concept A sculpted billowing cel-shaded mist clouds from alternating boom nozzles!
          const startOff = Math.floor(Math.random() * 2);
          for (let i = startOff; i < xs.length; i += 2) {
            if (this._cropSprayPuffs.length >= 135) break;
            const localPt = new THREE.Vector3(xs[i], this._cropBoomLocalY !== undefined ? this._cropBoomLocalY : -0.95, this._cropBoomLocalZ !== undefined ? this._cropBoomLocalZ : -0.18);
            const worldPt = localPt.applyMatrix4(this.bodyTiltGroup.matrixWorld);
            const kind = (i % 4 === 0) ? 'crop_mint' : 'crop_white';
            const m = (window.CelCloudFactory && window.CelCloudFactory.createPuff)
              ? window.CelCloudFactory.createPuff(kind)
              : new THREE.Mesh(this._cropPuffGeo, new THREE.MeshToonMaterial({ color: 0xf8fafc }));
            m.position.copy(worldPt);
            m.scale.setScalar(0.32);
            this.scene.add(m);
            this._cropSprayPuffs.push({
              mesh: m,
              vx: this.velocity.x * 0.28 + (Math.random() - 0.5) * 1.8,
              vy: -5.4 - Math.random() * 2.0,
              vz: this.velocity.z * 0.28 + (Math.random() - 0.5) * 1.8,
              spinX: (Math.random() - 0.5) * 1.4,
              spinY: (Math.random() - 0.5) * 1.6,
              peakScale: 1.45 + Math.random() * 0.55,
              age: 0,
              maxAge: 1.25 + Math.random() * 0.45
            });
          }
        }
      }

      for (let i = this._cropSprayPuffs.length - 1; i >= 0; i--) {
        const pf = this._cropSprayPuffs[i];
        pf.age += dt;
        if (pf.age >= pf.maxAge) {
          if (pf.mesh.parent) pf.mesh.parent.remove(pf.mesh);
          this._cropSprayPuffs.splice(i, 1);
          continue;
        }
        const t = pf.age / pf.maxAge;
        pf.mesh.position.x += pf.vx * dt;
        pf.mesh.position.y += pf.vy * dt;
        pf.mesh.position.z += pf.vz * dt;
        pf.mesh.rotation.x += pf.spinX * dt;
        pf.mesh.rotation.y += pf.spinY * dt;
        pf.vx *= Math.exp(-1.9 * dt);
        pf.vz *= Math.exp(-1.9 * dt);
        const gY = typeof getGroundYFn === 'function' ? getGroundYFn(pf.mesh.position.x, pf.mesh.position.z) : 0;
        if (pf.mesh.position.y < gY + 0.85) {
          pf.mesh.position.y = gY + 0.85;
          pf.vy = 0.25; // gently billow & roll along the top of the corn/wheat rows!
          pf.vx += (Math.random() - 0.5) * 4.5 * dt;
          pf.vz += (Math.random() - 0.5) * 4.5 * dt;
        }
        // Wind Waker / Concept A puff curve: swell rapidly into a sculpted cloud, hold, then pop-shrink cleanly!
        let sc;
        if (t < 0.70) {
          const grow = Math.min(1, t / 0.45);
          sc = 0.32 + (pf.peakScale - 0.32) * (1 - Math.pow(1 - grow, 2.2));
        } else {
          const shrink = (t - 0.70) / 0.30;
          sc = Math.max(0.01, pf.peakScale * (1 - shrink * shrink));
        }
        pf.mesh.scale.setScalar(sc);
      }
    }

    _buildHoverReticle() {
      const group = new THREE.Group();
      const outer = new THREE.Mesh(
        new THREE.RingGeometry(1.4, 1.72, 28),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.38
        })
      );
      outer.rotation.x = -Math.PI / 2;
      const inner = new THREE.Mesh(
        new THREE.CircleGeometry(0.26, 16),
        new THREE.MeshBasicMaterial({
          color: 0xfef08a,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.55
        })
      );
      inner.rotation.x = -Math.PI / 2;
      group.add(outer, inner);
      this.hoverReticle = group;
      this.scene.add(group);
    }

    getLocalForward(out = new THREE.Vector3()) {
      return out.set(0, 0, 1).applyQuaternion(this.quaternion).normalize();
    }

    getLocalUp(out = new THREE.Vector3()) {
      return out.set(0, 1, 0).applyQuaternion(this.quaternion).normalize();
    }

    getLocalRight(out = new THREE.Vector3()) {
      return out.set(-1, 0, 0).applyQuaternion(this.quaternion).normalize();
    }

    getBellyWorldPos(out = new THREE.Vector3()) {
      return out.set(0, -0.78, 0.05).applyQuaternion(this.quaternion).add(this.position);
    }

    deployRope() {
      this.ropeLowered = true;
      return true;
    }

    retractRope() {
      if (this.carriedTrees.length > 0) return false;
      this.ropeLowered = false;
      return true;
    }

    detachCarriedTree() {
      if (this.carriedTrees.length === 0) return null;
      const item = this.carriedTrees.pop();
      this.bundleGroup.updateMatrixWorld(true);
      const worldPos = new THREE.Vector3();
      const worldQuat = new THREE.Quaternion();
      item.mesh.getWorldPosition(worldPos);
      item.mesh.getWorldQuaternion(worldQuat);
      this.bundleGroup.remove(item.mesh);
      return {
        type: item.type,
        mesh: item.mesh,
        position: worldPos,
        quaternion: worldQuat,
        velocity: this.hookVel.clone()
      };
    }

    detachAllCarriedTrees() {
      if (this.carriedTrees.length === 0) return [];
      this.bundleGroup.updateMatrixWorld(true);
      const out = [];
      let idx = 0;
      while (this.carriedTrees.length > 0) {
        const item = this.carriedTrees.pop();
        const worldPos = new THREE.Vector3();
        const worldQuat = new THREE.Quaternion();
        item.mesh.getWorldPosition(worldPos);
        item.mesh.getWorldQuaternion(worldQuat);
        this.bundleGroup.remove(item.mesh);
        const spreadVel = this.hookVel.clone();
        if (idx > 0) {
          spreadVel.x += (idx === 1 ? -0.45 : 0.45);
          spreadVel.z += (idx === 1 ? 0.35 : -0.35);
        }
        out.push({
          type: item.type,
          mesh: item.mesh,
          position: worldPos,
          quaternion: worldQuat,
          velocity: spreadVel
        });
        idx++;
      }
      return out;
    }

    attachTree(typeDef, slungMesh) {
      if (this.carriedTrees.length >= this.maxCapacity) return false;
      const slot = this.carriedTrees.length;
      const isCompactCargo = Boolean(
        typeDef &&
        (typeDef.isCow ||
          typeDef.cowRef ||
          typeDef.isSupply ||
          typeDef.isTowerCrate ||
          typeDef.key === 'cow' ||
          typeDef.key === 'supply' ||
          typeDef.key === 'tower_crate' ||
          typeDef.id === 'cow' ||
          typeDef.id === 'supply' ||
          typeDef.id === 'tower_crate')
      );
      const yOff = isCompactCargo ? -1.15 : -4.2;
      if (slot === 0) {
        slungMesh.position.set(0, yOff, 0);
        slungMesh.rotation.set(0.05, 0, -0.05);
      } else if (slot === 1) {
        slungMesh.position.set(-0.74, yOff - 0.12, 0.42);
        slungMesh.rotation.set(0.10, 2.1, 0.14);
      } else if (slot === 2) {
        slungMesh.position.set(0.74, yOff - 0.12, -0.40);
        slungMesh.rotation.set(-0.09, 4.2, -0.14);
      } else {
        slungMesh.position.set(0.06, yOff - 0.16, -0.82);
        slungMesh.rotation.set(-0.11, 1.05, 0.10);
      }
      this.bundleGroup.add(slungMesh);
      this.carriedTrees.push({ type: typeDef, mesh: slungMesh });
      return true;
    }

    releaseAllTrees() {
      const dropped = [];
      for (const item of this.carriedTrees) {
        this.bundleGroup.remove(item.mesh);
        dropped.push(item.type);
      }
      this.carriedTrees = [];
      return dropped;
    }

    getTotalCarryWeight() {
      let w = 0;
      for (const item of this.carriedTrees) {
        const wt = item && item.type && typeof item.type.weight === 'number' ? item.type.weight : 1.0;
        w += wt;
      }
      return w;
    }

    updateLongLinePhysics(dt, getSurfaceHeightFn, magnetTargetPos = null, windVec = null) {
      // Stash wind vector purely for visual rope flex (physics unchanged!)
      this._lastWindVec = windVec || null;
      const belly = this.getBellyWorldPos();
      const longLen = this.ropeMaxLen || 15.5;
      const targetLen = this.ropeLowered || this.carriedTrees.length > 0 ? longLen : 1.4;

      const maxReelDelta = 12.0 * (this.winchSpeedMult || 1.0) * dt;
      if (Math.abs(targetLen - this.ropeLength) <= maxReelDelta) {
        this.ropeLength = targetLen;
      } else {
        this.ropeLength += Math.sign(targetLen - this.ropeLength) * maxReelDelta;
      }

      const hasTrees = this.carriedTrees.length > 0;
      const airDrag = hasTrees ? 0.48 : 0.55;
      const pendulumGravity = hasTrees ? 11.5 : 16.0;
      this.hookVel.y -= pendulumGravity * dt;

      // Storm wind drag on the dangling rope & slung cargo!
      if (windVec && this.ropeLength > 2.5) {
        const windAero = hasTrees ? 0.52 : 0.78;
        this.hookVel.x += (windVec.x - this.hookVel.x) * windAero * dt;
        this.hookVel.z += (windVec.z - this.hookVel.z) * windAero * dt;
      }

      // Upgraded Smart Line (Sparrow & Peregrine): gentle magnetic guidance toward the target tree when close to grab radius!
      if (
        this.smartLineMagnet &&
        this.ropeLowered &&
        this.carriedTrees.length < this.maxCapacity &&
        magnetTargetPos
      ) {
        const dx = magnetTargetPos.x - this.hookPos.x;
        const dz = magnetTargetPos.z - this.hookPos.z;
        const dy = magnetTargetPos.y - this.hookPos.y;
        const distXZ = Math.hypot(dx, dz);
        if (distXZ > 0.15 && distXZ < 9.5 && Math.abs(dy) < 8.0) {
          const pullStrength = (1.0 - distXZ / 9.5) * 14.5;
          this.hookVel.x += (dx / distXZ) * pullStrength * dt;
          this.hookVel.z += (dz / distXZ) * pullStrength * dt;
          const damp = Math.exp(-1.4 * (1.0 - distXZ / 9.5) * dt);
          this.hookVel.x *= damp;
          this.hookVel.z *= damp;
        }
      }

      this.hookVel.multiplyScalar(Math.exp(-airDrag * dt));

      this.hookPos.addScaledVector(this.hookVel, dt);

      const hookSurfaceY = getSurfaceHeightFn(this.hookPos.x, this.hookPos.z);
      const minHookY = Math.min(belly.y - 1.2, hookSurfaceY + (hasTrees ? 4.35 : 0.45));
      if (this.hookPos.y < minHookY) {
        this.hookPos.y = minHookY;
        if (this.hookVel.y < 0) this.hookVel.y *= -0.15;
        this.hookVel.x *= 0.88;
        this.hookVel.z *= 0.88;
      }

      const delta = this.hookPos.clone().sub(belly);
      const dist = delta.length();
      if (dist > 0.0001) {
        const dir = delta.divideScalar(dist);
        if (dist > this.ropeLength || this.ropeLength < 2.2) {
          this.hookPos.copy(belly).addScaledVector(dir, this.ropeLength);
          const relVel = this.hookVel.clone().sub(this.velocity);
          const radialRelVel = relVel.dot(dir);
          if (radialRelVel > 0) {
            this.hookVel.addScaledVector(dir, -radialRelVel);
          }
        }
      } else {
        this.hookPos.copy(belly);
        this.hookPos.y -= this.ropeLength;
      }

      const ropeTensionVec = new THREE.Vector3();
      if (hasTrees && dist > 0.01) {
        const dir = this.hookPos.clone().sub(belly).normalize();
        const pullStrength = this.getTotalCarryWeight() * 1.4;
        ropeTensionVec.copy(dir).multiplyScalar(pullStrength);
      }
      return { belly, hookSurfaceY, ropeTensionVec };
    }

    breakBlades() {
      if (this.bladesBroken) return;
      this.bladesBroken = true;
      this.crashed = true;
      if (this.rotorBlurDisc) this.rotorBlurDisc.visible = false;

      // Bend inner blade stubs sharply & launch outer broken blade halves spinning away!
      this.root.updateMatrixWorld(true);
      this.bladeAssemblies.forEach((b, idx) => {
        const wPos = new THREE.Vector3();
        const wQuat = new THREE.Quaternion();
        b.outerGroup.getWorldPosition(wPos);
        b.outerGroup.getWorldQuaternion(wQuat);

        // Hide original outer section and spawn a detached spinning physics clone
        b.outerGroup.visible = false;
        const flying = b.outerGroup.clone();
        flying.visible = true;
        flying.position.copy(wPos);
        flying.quaternion.copy(wQuat);
        this.scene.add(flying);

        const launchAng = this.mainRotor.rotation.y + idx * Math.PI + (Math.random() - 0.5) * 0.6;
        const speed = 18 + Math.random() * 14;
        const vel = new THREE.Vector3(
          this.velocity.x + Math.cos(launchAng) * speed,
          Math.max(4, this.velocity.y + 6 + Math.random() * 7),
          this.velocity.z + Math.sin(launchAng) * speed
        );
        const spin = new THREE.Vector3(
          (Math.random() - 0.5) * 22,
          (Math.random() - 0.5) * 26,
          (Math.random() - 0.5) * 22
        );
        this.detachedBlades.push({ mesh: flying, vel, spin, life: 7.0 });

        // Visibly bend & crumple the remaining inner blade stub on the rotor hub!
        b.holder.rotation.z = idx === 0 ? 0.68 : -0.52;
        b.holder.rotation.x = idx === 0 ? 0.35 : -0.45;
      });
    }

    updateVisuals(dt, timeSec, groundY, hookGroundY, lowLightFactor = 0.0) {
      if (!this._hangarStatic) {
        const rotorSpeed = (22 + this.collective * 18) * this.rotorRpm;
        this.mainRotor.rotation.y += dt * rotorSpeed;
        this.tailRotor.rotation.x += dt * (rotorSpeed * 1.6);
        if (this.rotorBlurDisc && this.rotorBlurDisc.parent !== this.mainRotor) {
          this.rotorBlurDisc.rotation.y += dt * rotorSpeed;
        }
        // Multi-rotor coaxial eVTOL support (Spark 8x counter-rotating electric rotors)
        const _spkVar = (this.modelId === 'spark' && this._liveryVariants && this._liveryVariants.spark)
          ? this._liveryVariants.spark[(this.activeLiveries && this.activeLiveries.spark) || 'stock']
          : null;
        if (_spkVar && _spkVar.multiRotors) {
          const eSpeed = rotorSpeed * 1.75;
          for (let i = 0; i < _spkVar.multiRotors.length; i++) {
            const mr = _spkVar.multiRotors[i];
            mr.obj.rotation.y += dt * eSpeed * mr.dir;
          }
        }
      }

      // Update 8 individual small coaxial rotor blur discs on Spark
      const _spkBlurVar = (this.modelId === 'spark' && this._liveryVariants && this._liveryVariants.spark)
        ? this._liveryVariants.spark[(this.activeLiveries && this.activeLiveries.spark) || 'stock']
        : null;
      if (_spkBlurVar && _spkBlurVar.multiBlurDiscs && _spkBlurVar.multiBlurMat) {
        const showDiscs = !(this._hangarStatic || this._silhouetteActive || this.bladesBroken) && (this.rotorRpm || 0) > 0.08;
        _spkBlurVar.multiBlurMat.opacity = showDiscs
          ? THREE.MathUtils.clamp(0.34 + this.collective * 0.34, 0.34, 0.68) * this.rotorRpm
          : 0.0;
        for (let i = 0; i < _spkBlurVar.multiBlurDiscs.length; i++) {
          _spkBlurVar.multiBlurDiscs[i].visible = showDiscs;
        }
      }

      // Dynamic centrifugal blade lift: drooped/tilted stationary blades smoothly rise onto a dead-level spinning plane as RPM climbs!
      const spinLift = (this._hangarStatic || this.bladesBroken)
        ? 0.0
        : THREE.MathUtils.smoothstep(this.rotorRpm || 0, 0.12, 0.80);
      const coneLift = spinLift * Math.max(0, this.collective || 0);
      this._updateMainRotorDroopLift(this.mainRotor, spinLift, coneLift);

      if (this.rotorBlurDisc) {
        if (this._hangarStatic || this._silhouetteActive || this.bladesBroken) {
          this.rotorBlurDisc.visible = false;
        } else {
          this.rotorBlurDisc.visible = true;
          this.rotorBlurDisc.material.opacity =
            THREE.MathUtils.clamp(0.32 + this.collective * 0.36, 0.32, 0.66) * this.rotorRpm;
        }
      }

      // Animate flying detached broken rotor blade debris
      for (let i = this.detachedBlades.length - 1; i >= 0; i--) {
        const db = this.detachedBlades[i];
        db.life -= dt;
        db.vel.y -= 19.6 * dt;
        db.mesh.position.addScaledVector(db.vel, dt);
        db.mesh.rotation.x += db.spin.x * dt;
        db.mesh.rotation.y += db.spin.y * dt;
        db.mesh.rotation.z += db.spin.z * dt;
        if (db.mesh.position.y < groundY + 0.15) {
          db.mesh.position.y = groundY + 0.15;
          db.vel.multiplyScalar(0.35);
          db.vel.y = Math.abs(db.vel.y) * 0.25;
          db.spin.multiplyScalar(0.5);
        }
        if (db.life <= 0) {
          this.scene.remove(db.mesh);
          this.detachedBlades.splice(i, 1);
        }
      }

      // Double-flash white aviation strobe + rhythmic red anti-collision beacon
      const strobePhase = (timeSec * 1.15) % 1.0;
      this.strobeLight.visible =
        !this.exploded &&
        ((strobePhase > 0.0 && strobePhase < 0.07) || (strobePhase > 0.14 && strobePhase < 0.21));
      this.beaconLight.visible = !this.exploded && Math.sin(timeSec * 4.5) > 0.25;

      // Scale real shadow-casting landing lights & optical lens flares (never toggle castShadow to prevent shader stalls!)
      const lightsActive = this.landingLightsOn && !this.exploded;
      const beamStrength = lightsActive ? Math.max(0.0, lowLightFactor) : 0.0;
      if (this.searchLight) {
        this.searchLight.intensity = lightsActive ? beamStrength * 4.8 : 0;
      }
      for (const fl of this.landingLensFlares) {
        fl.visible = lightsActive && beamStrength > 0.05;
        fl.material.opacity = 0.25 + beamStrength * 0.65;
      }
      for (const ng of this.navGlowMeshes) {
        ng.visible = !this.exploded;
        ng.material.opacity = 0.25 + lowLightFactor * 0.68;
      }
      if (this.portNavGlow && this.stbdNavGlow) {
        const navInt = this.exploded ? 0 : 0.08 + lowLightFactor * 0.95;
        this.portNavGlow.intensity = navInt;
        this.stbdNavGlow.intensity = navInt;
      }

      this.root.position.copy(this.position);
      this.bodyTiltGroup.quaternion.copy(this.quaternion);

      const belly = this.getBellyWorldPos(this._vBelly);
      const span = this._vSpan.copy(this.hookPos).sub(belly);
      const len = Math.max(0.2, span.length());
      const ropeDir = this._vDir.copy(span).divideScalar(len);

      // Update purely visual cel-shaded flexible Bézier rope (zero impact on swing/drop physics!)
      const hasHeavyLoad = this.carriedTrees.length > 0 || (this.bambiBucketMode && (this.bambiBucketFill || 0) > 0.25);
      // Taut under load, more supple when unloaded or slack
      const tensionScale = hasHeavyLoad ? 0.34 : 1.0;
      const lenScale = THREE.MathUtils.clamp((len - 1.5) / 14.0, 0, 1.25);

      // 1) Realistic helicopter longline catenary droop + aerodynamic flex (purely visual — hook physics untouched!)
      // When trailing diagonally behind a moving heli, gravity & cable inertia make the midpoint
      // sag BELOW the belly-to-hook chord (concave-up catenary) rather than arching upward.
      const avgVx = (this.velocity.x + this.hookVel.x) * 0.5;
      const avgVz = (this.velocity.z + this.hookVel.z) * 0.5;
      const relVx = this.hookVel.x - this.velocity.x;
      const relVz = this.hookVel.z - this.velocity.z;
      const horizTrail = Math.hypot(belly.x - this.hookPos.x, belly.z - this.hookPos.z);
      const airSpd = Math.hypot(avgVx, avgVz);
      const bow = this._ropeBowTarget;
      const catenarySag = (horizTrail * 0.11 + airSpd * 0.035) * lenScale * tensionScale;
      bow.set(
        (avgVx * 0.036 - relVx * 0.028) * lenScale * tensionScale,
        -catenarySag,
        (avgVz * 0.036 - relVz * 0.028) * lenScale * tensionScale
      );

      // 2) Storm crosswind downwind bow when gusts hit
      if (this._lastWindVec && len > 2.2) {
        bow.x += this._lastWindVec.x * 0.065 * lenScale * tensionScale;
        bow.z += this._lastWindVec.z * 0.065 * lenScale * tensionScale;
      }

      // 3) Natural slack / catenary droop when hook sits near the ground or line isn't fully taut
      const slack = Math.max(0, (this.ropeLength || len) - len);
      if (slack > 0.12 && len > 1.2) {
        const sag = Math.min(2.4, Math.sqrt(slack) * 0.92);
        bow.y -= sag;
        // Gentle lateral drape so slack cable bows gracefully instead of kinking straight down
        bow.x += Math.sin(timeSec * 1.4) * sag * 0.18;
        bow.z += Math.cos(timeSec * 1.1) * sag * 0.18;
      }

      // 4) Subtle live aerodynamic ripple along the midpoint when flying fast
      if (airSpd > 3.5 && len > 2.5) {
        const flutter = Math.min(0.18, airSpd * 0.0065) * lenScale * tensionScale;
        bow.x += Math.sin(timeSec * 8.5) * flutter;
        bow.z += Math.cos(timeSec * 7.2) * flutter;
      }

      // Clamp visual bow so it always stays natural, sleek, and never wild
      const maxBow = Math.min(2.3, len * 0.22);
      const bowMag = bow.length();
      if (bowMag > maxBow && bowMag > 0.0001) {
        bow.multiplyScalar(maxBow / bowMag);
      }
      const flexLerp = 1 - Math.exp(-9.5 * Math.min(0.05, Math.max(0.001, dt || 0.016)));
      this._ropeFlexVec.lerp(bow, flexLerp);

      // Control point P1 = midpoint + flex offset
      const p1 = this._ropeP1
        .copy(belly)
        .add(this.hookPos)
        .multiplyScalar(0.5)
        .add(this._ropeFlexVec);

      // Sample quadratic Bézier curve B(t) across all segments
      const segs = this._ropeSegs || 14;
      const radSegs = this._ropeRadSegs || 6;
      const pts = this._ropePts;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const omt = 1 - t;
        const a = omt * omt;
        const b = 2 * omt * t;
        const c = t * t;
        pts[i].set(
          a * belly.x + b * p1.x + c * this.hookPos.x,
          a * belly.y + b * p1.y + c * this.hookPos.y,
          a * belly.z + b * p1.z + c * this.hookPos.z
        );
      }

      // Build inner cel-shaded rope tube + outer dark cel-outline tube in-place (zero allocations!)
      const innerPos = this.cableMesh.geometry.attributes.position.array;
      const innerNorm = this.cableMesh.geometry.attributes.normal.array;
      const outPos = this.cableOutlineMesh.geometry.attributes.position.array;
      const outNorm = this.cableOutlineMesh.geometry.attributes.normal.array;
      const rInner = 0.056;
      const rOuter = 0.096;

      for (let i = 0; i <= segs; i++) {
        const pCur = pts[i];
        if (i === 0) {
          this._ropeTan.copy(pts[1]).sub(pts[0]);
        } else if (i === segs) {
          this._ropeTan.copy(pts[segs]).sub(pts[segs - 1]);
        } else {
          this._ropeTan.copy(pts[i + 1]).sub(pts[i - 1]);
        }
        const tLen = this._ropeTan.length();
        if (tLen > 0.0001) this._ropeTan.divideScalar(tLen);
        else this._ropeTan.set(0, -1, 0);

        // Stable orthonormal frame along the curve
        if (Math.abs(this._ropeTan.x) < 0.85) this._ropeUpRef.set(1, 0, 0);
        else this._ropeUpRef.set(0, 0, 1);
        this._ropeSide.crossVectors(this._ropeTan, this._ropeUpRef).normalize();
        this._ropeBinorm.crossVectors(this._ropeSide, this._ropeTan).normalize();

        for (let j = 0; j < radSegs; j++) {
          const ang = (j / radSegs) * Math.PI * 2;
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          const nx = this._ropeSide.x * ca + this._ropeBinorm.x * sa;
          const ny = this._ropeSide.y * ca + this._ropeBinorm.y * sa;
          const nz = this._ropeSide.z * ca + this._ropeBinorm.z * sa;
          const idx = (i * radSegs + j) * 3;
          innerPos[idx] = pCur.x + nx * rInner;
          innerPos[idx + 1] = pCur.y + ny * rInner;
          innerPos[idx + 2] = pCur.z + nz * rInner;
          innerNorm[idx] = nx;
          innerNorm[idx + 1] = ny;
          innerNorm[idx + 2] = nz;

          outPos[idx] = pCur.x + nx * rOuter;
          outPos[idx + 1] = pCur.y + ny * rOuter;
          outPos[idx + 2] = pCur.z + nz * rOuter;
          outNorm[idx] = nx;
          outNorm[idx + 1] = ny;
          outNorm[idx + 2] = nz;
        }
      }
      this.cableMesh.geometry.attributes.position.needsUpdate = true;
      this.cableMesh.geometry.attributes.normal.needsUpdate = true;
      this.cableOutlineMesh.geometry.attributes.position.needsUpdate = true;
      this.cableOutlineMesh.geometry.attributes.normal.needsUpdate = true;

      const showSwivel = len > 2.6;
      this.swivelBall.visible = showSwivel;
      if (showSwivel) {
        // Ride right along the flexing Bézier curve at t = 0.68!
        const ts = 0.68;
        const om = 1 - ts;
        this.swivelBall.position.set(
          om * om * belly.x + 2 * om * ts * p1.x + ts * ts * this.hookPos.x,
          om * om * belly.y + 2 * om * ts * p1.y + ts * ts * this.hookPos.y,
          om * om * belly.z + 2 * om * ts * p1.z + ts * ts * this.hookPos.z
        );
      }

      // Align bundle/bucket seamlessly to the bottom tangent of the flexing line
      const endTan = this._ropeTan.copy(pts[segs]).sub(pts[Math.max(0, segs - 2)]);
      if (endTan.lengthSq() > 0.0001) endTan.normalize();
      else endTan.copy(ropeDir);

      this.hookMesh.position.copy(this.hookPos);
      this.bundleGroup.position.copy(this.hookPos);
      this.bundleGroup.quaternion.setFromUnitVectors(this._vDownAxis, endTan);

      this.hoverReticle.position.set(this.position.x, groundY + 0.25, this.position.z);
      const alt = Math.max(0, this.position.y - groundY);
      this.hoverReticle.scale.setScalar(THREE.MathUtils.clamp(1 + alt * 0.018, 0.85, 2.2));

      if (!this.cropDustMode && (this.ropeLowered || this.carriedTrees.length > 0)) {
        this.hookReticle.visible = true;
        this.hookReticle.position.set(this.hookPos.x, hookGroundY + 0.28, this.hookPos.z);
      } else {
        this.hookReticle.visible = false;
      }
      if (this.cropDustMode && this.ropeGroup) {
        this.ropeGroup.visible = false;
      }
    }

    reset(startPos, startYaw = Math.PI / 2) {
      this.releaseAllTrees();
      if (startPos) {
        this.position.copy(startPos);
      } else {
        this.position.set(-16, 1.28, 10);
      }
      this.velocity.set(0, 0, 0);
      this.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), startYaw);
      this.angularVelocity.set(0, 0, 0);
      this.collective = 0.18;
      this.rotorRpm = 0.92;
      this.fuel = 100;
      this.fuelEmpty = false;
      this.bladesBroken = false;
      this.exploded = false;
      this.crashed = false;
      this.onGround = true;
      this._hangarStatic = false;
      if (this._silhouetteActive) this.setSilhouetteMode(false);
      this.bodyTiltGroup.visible = true;
      if (this._ropeFlexVec) this._ropeFlexVec.set(0, 0, 0);
      if (this.ropeGroup) this.ropeGroup.visible = !this.cropDustMode;
      if (this.hoverReticle) this.hoverReticle.visible = true;
      if (this.hookReticle) this.hookReticle.visible = false;

      for (const b of this.bladeAssemblies) {
        b.holder.rotation.set(0, b.baseRotY, 0.026);
        b.outerGroup.visible = true;
      }
      if (this.rotorBlurDisc) this.rotorBlurDisc.visible = true;
      for (const db of this.detachedBlades) {
        this.scene.remove(db.mesh);
      }
      this.detachedBlades = [];
      this.ropeLowered = false;
      this.ropeLength = 1.4;
      this.hookPos.set(this.position.x, this.position.y - 0.85, this.position.z);
      this.hookVel.set(0, 0, 0);
    }
  }

  /**
   * Builds a cel-shaded turbine exhaust vent mounted flush on the rear of the
   * Eurocopter Sparrow (md500) top mast fairing (y ≈ 1.40, z ≈ -1.46..-1.69).
   * Shared by both local Helicopter and multiplayer RemoteHeliVisual.
   */
  window.buildSparrowMastExhaustVent = function buildSparrowMastExhaustVent() {
    const ventGroup = new THREE.Group();
    ventGroup.name = 'SparrowMastExhaustVent';
    ventGroup.userData.persistAcrossLiveries = true;
    // Rear face of Sparrow top mast sits at z ≈ -1.44..-1.50 around y = 1.40
    ventGroup.position.set(0, 1.41, -1.46);
    ventGroup.rotation.x = 0.06; // subtle downward tilt following upper cowling contour

    const collarMat = new THREE.MeshToonMaterial({ color: 0x3b424c });
    const nozzleMat = new THREE.MeshToonMaterial({ color: 0x677280 });
    const rimMat = new THREE.MeshToonMaterial({ color: 0x2a3038 });
    const boreMat = new THREE.MeshBasicMaterial({ color: 0x0b0d11, side: THREE.DoubleSide });

    // 1. Sleek tapered dark gunmetal cowling collar tucked cleanly into rear of mast
    const collarGeo = new THREE.CylinderGeometry(0.155, 0.195, 0.26, 14);
    collarGeo.rotateX(Math.PI / 2);
    const collar = new THREE.Mesh(collarGeo, collarMat);
    collar.scale.set(1.22, 0.86, 1.0);
    collar.position.set(0, 0, -0.02);
    collar.castShadow = true;
    collar.receiveShadow = true;
    ventGroup.add(collar);

    // 2. Heat-tinted stainless turbine exhaust duct protruding slightly past the collar (open-ended)
    const nozzleGeo = new THREE.CylinderGeometry(0.128, 0.145, 0.16, 14, 1, true);
    nozzleGeo.rotateX(Math.PI / 2);
    const nozzle = new THREE.Mesh(nozzleGeo, nozzleMat);
    nozzle.scale.set(1.18, 0.86, 1.0);
    nozzle.position.set(0, -0.005, -0.155);
    nozzle.castShadow = true;
    nozzle.receiveShadow = true;
    ventGroup.add(nozzle);

    // 3. Crisp outer exhaust lip rim
    const rimGeo = new THREE.TorusGeometry(0.126, 0.015, 8, 16);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.scale.set(1.18, 0.86, 1.0);
    rim.position.set(0, -0.005, -0.234);
    ventGroup.add(rim);

    // 4. Soot-black hollow interior bore (recessed inside open nozzle, no outline/crease)
    const boreGeo = new THREE.CircleGeometry(0.124, 14);
    boreGeo.rotateY(Math.PI); // face -Z (aft)
    const bore = new THREE.Mesh(boreGeo, boreMat);
    bore.scale.set(1.16, 0.84, 1.0);
    bore.position.set(0, -0.005, -0.205);
    bore.userData._noCelOutline = true;
    bore.userData._noCelCrease = true;
    ventGroup.add(bore);

    // Inner soot-dark duct wall liner so oblique angles look genuinely hollow
    const linerGeo = new THREE.CylinderGeometry(0.122, 0.122, 0.06, 14, 1, true);
    linerGeo.rotateX(Math.PI / 2);
    const liner = new THREE.Mesh(linerGeo, boreMat);
    liner.scale.set(1.16, 0.84, 1.0);
    liner.position.set(0, -0.005, -0.205);
    liner.userData._noCelOutline = true;
    liner.userData._noCelCrease = true;
    ventGroup.add(liner);

    if (window.applyGlobalCelShading) {
      window.applyGlobalCelShading(ventGroup, { outlineWidth: 0.011, addCreases: true, creaseAngle: 28 });
    }
    return ventGroup;
  };

  window.Helicopter = Helicopter;
})();
