/* ============================================================================
 * Bespoke Cel-Shaded Cockpit View System (All 6 Aircraft — Right-Seat Pilot)
 * ----------------------------------------------------------------------------
 * Each helicopter has a DISTINCT, reference-inspired cockpit silhouette:
 *   1. ROBIN (r22)       — Trapezoidal R22 center pod, single center bow +
 *                          hanging compass, curved lower nose bowl, T-bar cyclic
 *   2. SPARROW (md500)   — Rounded olive-taupe EC135 clamshell hood, grey face,
 *                          goose-neck cyclic, low slanted console & grab handles
 *   3. PEREGRINE (littlebird) — Rounded black tactical glass turret + side-wing
 *                          display, overhead horizontal crossbar w/ dual lamps
 *   4. KESTREL (service1a) — Tall narrow steel utility TOWER + left-mounted GPS
 *                          pod, wide open floor-to-ceiling view & coiled cord
 *   5. RAVEN (uh60)      — Wide heavy padded black military multi-tier brow,
 *                          center engine-tape column splitting dual MFDs, heavy
 *                          overhead switch rack & coiled mic cord
 *   6. PHOENIX (phoenix) — Swept angular chevron orange/charcoal sport dash,
 *                          angled dual MFDs, cyan HUD combiner & faceted canopy
 *
 * All MFD displays enforce exact 4:5 portrait aspect ratio (256x320 = 0.80)
 * so circles (horizon & fuel dial) are NEVER squished.
 * Cyclic stick, collective lever, and left/right rudder pedals all animate live!
 * ==========================================================================*/
(function () {
  'use strict';

  const MAX_CUTS = 8;
  const MFD_ASPECT = 256 / 320; // 0.80 exact portrait aspect ratio of cockpitGpsTex & cockpitFuelTex

  let _toonGrad = null;
  function getToonGrad() {
    if (_toonGrad) return _toonGrad;
    const data = new Uint8Array([
      48, 48, 48, 255,
      138, 138, 138, 255,
      235, 235, 235, 255
    ]);
    const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    _toonGrad = tex;
    return tex;
  }

  function toonMat(color, opts = {}) {
    return new THREE.MeshToonMaterial({
      color,
      gradientMap: getToonGrad(),
      emissive: opts.emissive || 0x000000,
      emissiveIntensity: opts.emissiveIntensity || 0,
      side: opts.side || THREE.FrontSide
    });
  }

  function makeClearGlass(opacity = 0.03, tint = 0xd6ecff) {
    return new THREE.MeshBasicMaterial({
      color: tint,
      transparent: true,
      opacity,
      depthWrite: false,
      side: THREE.FrontSide,
      fog: false
    });
  }

  function makeFloorGlass(tint = 0xbfe3ff, opacity = 0.025) {
    return new THREE.MeshBasicMaterial({
      color: tint,
      transparent: true,
      opacity,
      depthWrite: false,
      side: THREE.FrontSide,
      fog: false
    });
  }

  // Crisp cel-shaded analog gauge dial texture
  const _dialTexCache = {};
  function getDialTex(kind, accent = '#38bdf8') {
    const key = kind + '_' + accent;
    if (_dialTexCache[key]) return _dialTexCache[key];
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0b1018';
    ctx.beginPath();
    ctx.arc(64, 64, 60, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.strokeStyle = kind === 'TRQ' ? '#22c55e' : accent;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(64, 64, 46, Math.PI * 0.78, Math.PI * 1.92);
    ctx.stroke();
    if (kind === 'TRQ' || kind === 'ASI') {
      ctx.strokeStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(64, 64, 46, Math.PI * 1.92, Math.PI * 2.15);
      ctx.stroke();
    }

    ctx.strokeStyle = '#e2e8f0';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI * 0.5;
      const r0 = i % 3 === 0 ? 37 : 42;
      ctx.lineWidth = i % 3 === 0 ? 3 : 1.6;
      ctx.beginPath();
      ctx.moveTo(64 + Math.cos(a) * r0, 64 + Math.sin(a) * r0);
      ctx.lineTo(64 + Math.cos(a) * 51, 64 + Math.sin(a) * 51);
      ctx.stroke();
    }

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(kind, 64, 45);

    const nAng = kind === 'ASI' ? -2.2 : kind === 'ALT' ? -0.9 : kind === 'TRQ' ? -0.4 : -1.5;
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(64 - Math.cos(nAng) * 10, 64 - Math.sin(nAng) * 10);
    ctx.lineTo(64 + Math.cos(nAng) * 42, 64 + Math.sin(nAng) * 42);
    ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(64, 64, 6, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(c);
    _dialTexCache[key] = tex;
    return tex;
  }

  let _radioTex = null;
  function getRadioTex() {
    if (_radioTex) return _radioTex;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#11161e';
    ctx.fillRect(0, 0, 256, 256);

    const drawUnit = (y, h, title, freq1, freq2, col) => {
      ctx.fillStyle = '#1b2330';
      ctx.fillRect(8, y, 240, h);
      ctx.strokeStyle = '#090c11';
      ctx.lineWidth = 3;
      ctx.strokeRect(8, y, 240, h);
      ctx.fillStyle = '#64748b';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(title, 16, y + 16);
      ctx.fillStyle = '#05080d';
      ctx.fillRect(16, y + 22, 164, h - 30);
      ctx.fillStyle = col;
      ctx.font = 'bold 18px monospace';
      ctx.fillText(freq1, 24, y + 44);
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 14px monospace';
      ctx.fillText(freq2, 114, y + 44);
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(214, y + h * 0.54, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#090c11';
      ctx.lineWidth = 2;
      ctx.stroke();
    };

    drawUnit(8, 58, 'COM1 / VHF', '122.80', '118.45', '#4ade80');
    drawUnit(72, 58, 'NAV1 / VOR', '114.20', '109.90', '#38bdf8');
    drawUnit(136, 54, 'XPDR ALT', '1200', 'VFR', '#facc15');
    drawUnit(196, 52, 'HOOK / ELT', 'ARMED', 'NORM', '#fb923c');

    _radioTex = new THREE.CanvasTexture(c);
    return _radioTex;
  }

  let _annunTex = null;
  function getAnnunTex() {
    if (_annunTex) return _annunTex;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 48;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#090d13';
    ctx.fillRect(0, 0, 256, 48);
    const cells = [
      ['ENG', '#166534', '#4ade80'],
      ['RPM', '#166534', '#4ade80'],
      ['HYD', '#166534', '#4ade80'],
      ['HOOK', '#854d0e', '#facc15'],
      ['GEN', '#166534', '#4ade80'],
      ['WARN', '#3f1d1d', '#991b1b']
    ];
    cells.forEach(([txt, bg, fg], i) => {
      const x = 6 + i * 41;
      ctx.fillStyle = bg;
      ctx.fillRect(x, 8, 37, 32);
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, 8, 37, 32);
      ctx.fillStyle = fg;
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(txt, x + 18.5, 28);
    });
    _annunTex = new THREE.CanvasTexture(c);
    return _annunTex;
  }

  // Tall vertical Military Engine-Tape / Caution Column texture (Raven Photo 3!)
  let _engTapeTex = null;
  function getEngTapeTex() {
    if (_engTapeTex) return _engTapeTex;
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#080c10';
    ctx.fillRect(0, 0, 128, 256);
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 124, 252);
    // Top green LED annunciator rows
    for (let r = 0; r < 3; r++) {
      for (let col = 0; col < 3; col++) {
        ctx.fillStyle = r === 0 ? '#22c55e' : r === 1 ? '#15803d' : '#f59e0b';
        ctx.fillRect(10 + col * 37, 10 + r * 18, 32, 12);
      }
    }
    // 4 vertical engine tape bars (TRQ1, TRQ2, TGT1, TGT2)
    const labels = ['T1', 'T2', 'N1', 'N2'];
    const fills = [0.72, 0.70, 0.84, 0.82];
    labels.forEach((lb, i) => {
      const x = 14 + i * 26;
      ctx.fillStyle = '#111827';
      ctx.fillRect(x, 76, 18, 148);
      const fh = Math.round(140 * fills[i]);
      ctx.fillStyle = i < 2 ? '#22c55e' : '#38bdf8';
      ctx.fillRect(x + 2, 222 - fh, 14, fh);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(lb, x + 9, 242);
    });
    _engTapeTex = new THREE.CanvasTexture(c);
    return _engTapeTex;
  }

  const _inkLineMat = new THREE.LineBasicMaterial({ color: 0x0d1118 });
  const _inkHullCache = {};
  function getInkHullMat(thickness, color = 0x0d1118) {
    const key = thickness.toFixed(4) + '_' + color;
    if (_inkHullCache[key]) return _inkHullCache[key];
    const mat = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uInk = { value: thickness };
      shader.vertexShader = shader.vertexShader
        .replace('void main() {', 'uniform float uInk;\nvoid main() {')
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n  transformed += normalize(normal) * uInk;'
        );
    };
    mat.customProgramCacheKey = () => 'ck_ink3_' + key;
    _inkHullCache[key] = mat;
    return mat;
  }

  function addInkOutline(mesh, thickness = 0.005, color = 0x0d1118, addEdges = true) {
    if (!mesh || !mesh.geometry) return mesh;
    const out = new THREE.Mesh(mesh.geometry, getInkHullMat(thickness, color));
    out.userData._noCelOutline = true;
    out.userData._isCockpitOutline = true;
    mesh.add(out);
    if (addEdges) {
      const edges = new THREE.EdgesGeometry(mesh.geometry, 26);
      const line = new THREE.LineSegments(edges, _inkLineMat);
      line.userData._noCelOutline = true;
      line.userData._isCockpitOutline = true;
      mesh.add(line);
    }
    mesh.userData._noCelOutline = true;
    return mesh;
  }

  function addBox(parent, w, h, d, pos, mat, opts = {}) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(pos[0], pos[1], pos[2]);
    if (opts.rot) m.rotation.set(opts.rot[0], opts.rot[1], opts.rot[2]);
    if (opts.ink !== false) addInkOutline(m, opts.ink || 0.005, 0x0d1118, opts.edges !== false);
    parent.add(m);
    return m;
  }

  function addCyl(parent, rt, rb, h, segs, pos, mat, opts = {}) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segs), mat);
    m.position.set(pos[0], pos[1], pos[2]);
    if (opts.rot) m.rotation.set(opts.rot[0], opts.rot[1], opts.rot[2]);
    if (opts.ink !== false) addInkOutline(m, opts.ink || 0.0045, 0x0d1118, opts.edges !== false);
    parent.add(m);
    return m;
  }

  function addExtrude(parent, shape, depth, pos, mat, opts = {}) {
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: opts.bevel !== false,
      bevelThickness: opts.bevelSize || 0.012,
      bevelSize: opts.bevelSize || 0.012,
      bevelSegments: 2
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(pos[0], pos[1], pos[2]);
    if (opts.rot) m.rotation.set(opts.rot[0], opts.rot[1], opts.rot[2]);
    if (opts.ink !== false) addInkOutline(m, opts.ink || 0.0055, 0x0d1118, opts.edges !== false);
    parent.add(m);
    return m;
  }

  function addPillar(parent, a, b, rad, mat, segs = 6, ink = 0.006) {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const dir = vb.clone().sub(va);
    const len = dir.length();
    if (len < 0.001) return null;
    const geo = new THREE.CylinderGeometry(rad, rad * 1.04, len, segs);
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(va).add(vb).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    if (ink > 0) addInkOutline(m, ink);
    parent.add(m);
    return m;
  }

  // Coiled spiral headset/mic cord (Photo 1 & Photo 3 signature detail!)
  function addCoiledCord(parent, topPos, length, radius, turns, mat) {
    const pts = [];
    const steps = turns * 10;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = t * turns * Math.PI * 2;
      pts.push(new THREE.Vector3(
        topPos[0] + Math.cos(a) * radius,
        topPos[1] - t * length,
        topPos[2] + Math.sin(a) * radius
      ));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.TubeGeometry(curve, steps, 0.0045, 5, false);
    const m = new THREE.Mesh(geo, mat || toonMat(0x11151c));
    addInkOutline(m, 0.0022, 0x05070a, false);
    parent.add(m);
    return m;
  }

  // Single EXACT 4:5 portrait MFD unit (ZERO squishing!)
  function addSingleMfd(parent, tex, opts) {
    const g = new THREE.Group();
    g.position.set(...opts.pos);
    if (opts.rot) g.rotation.set(...opts.rot);
    const scrH = opts.scrH || 0.21;
    const scrW = scrH * MFD_ASPECT; // GUARANTEED exact 256:320 = 4:5 aspect ratio!
    const pad = opts.bezelPad || 0.018;
    const bezelMat = toonMat(opts.bezelColor || 0x10151d);
    const keyMat = toonMat(0x334155);

    const well = new THREE.Mesh(new THREE.BoxGeometry(scrW + pad * 2, scrH + pad * 2, 0.016), bezelMat);
    well.position.set(0, 0, 0);
    addInkOutline(well, 0.0032);
    g.add(well);

    if (tex) {
      const scr = new THREE.Mesh(
        new THREE.PlaneGeometry(scrW, scrH),
        new THREE.MeshBasicMaterial({ map: tex })
      );
      scr.position.set(0, 0, -0.0095);
      scr.rotation.y = Math.PI; // face aft (-Z) toward pilot
      g.add(scr);
    }

    // Perimeter OSB softkeys along bottom bezel
    for (let i = -2; i <= 2; i++) {
      const k = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.006, 0.006), keyMat);
      k.position.set(i * (scrW * 0.20), -scrH * 0.5 - pad * 0.52, -0.008);
      g.add(k);
    }
    parent.add(g);
    return g;
  }

  function addAnalogDial(parent, pos, radius, kind, accent = '#38bdf8', bezelMat) {
    const g = new THREE.Group();
    g.position.set(...pos);
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.12, radius * 1.16, 0.014, 16),
      bezelMat || toonMat(0x1e2530)
    );
    rim.rotation.x = Math.PI * 0.5;
    addInkOutline(rim, 0.0025, 0x0d1118, false);
    g.add(rim);
    const face = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 18),
      new THREE.MeshBasicMaterial({ map: getDialTex(kind, accent) })
    );
    face.position.z = -0.008;
    face.rotation.y = Math.PI;
    g.add(face);
    parent.add(g);
    return g;
  }

  function addSwitchRow(parent, startPos, count, spacing, toggleColor = 0xcbd5e1) {
    const baseMat = toonMat(0x0f141c);
    const swMat = toonMat(toggleColor);
    const g = new THREE.Group();
    g.position.set(...startPos);
    for (let i = 0; i < count; i++) {
      const x = (i - (count - 1) * 0.5) * spacing;
      const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.008, 6), baseMat);
      nut.rotation.x = Math.PI * 0.5;
      nut.position.set(x, 0, -0.003);
      g.add(nut);
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0026, 0.0020, 0.018, 6), swMat);
      pin.rotation.x = Math.PI * 0.5 + (i % 2 === 0 ? -0.32 : 0.28);
      pin.position.set(x, 0, -0.011);
      g.add(pin);
    }
    parent.add(g);
    return g;
  }

  function addCopilotSeat(parent, pos, scale, cushionColor, accentColor) {
    const g = new THREE.Group();
    g.position.set(...pos);
    g.scale.setScalar(scale);
    const cMat = toonMat(cushionColor);
    const fMat = toonMat(0x1f2630);
    const beltMat = toonMat(accentColor || 0xdc2626);
    addBox(g, 0.44, 0.09, 0.44, [0, 0, 0], cMat, { ink: 0.005 });
    addBox(g, 0.42, 0.56, 0.09, [0, 0.30, -0.20], cMat, { rot: [-0.14, 0, 0], ink: 0.005 });
    addBox(g, 0.07, 0.46, 0.14, [-0.21, 0.26, -0.15], fMat, { rot: [-0.14, 0, 0], ink: 0.004 });
    addBox(g, 0.07, 0.46, 0.14, [0.21, 0.26, -0.15], fMat, { rot: [-0.14, 0, 0], ink: 0.004 });
    addBox(g, 0.24, 0.15, 0.08, [0, 0.66, -0.24], fMat, { rot: [-0.10, 0, 0], ink: 0.0045 });
    addBox(g, 0.045, 0.48, 0.018, [-0.11, 0.32, -0.14], beltMat, { rot: [-0.14, 0, 0.06], ink: 0.002 });
    addBox(g, 0.045, 0.48, 0.018, [0.11, 0.32, -0.14], beltMat, { rot: [-0.14, 0, -0.06], ink: 0.002 });
    parent.add(g);
    return g;
  }

  // Cyclic stick builder: 'tbar' (R22), 'gooseneck' (EC135 Photo 2), 'modern' (Fighter/Utility)
  function addCyclicStick(parent, pos, scale, style = 'modern', accentColor = 0xef4444) {
    const pivot = new THREE.Group();
    pivot.position.set(...pos);
    pivot.scale.setScalar(scale);
    const bootMat = toonMat(0x181e26);
    const shaftMat = toonMat(style === 'gooseneck' ? 0xcbd5e1 : 0x334155);
    const gripMat = toonMat(0x1a2028);
    const btnMat = toonMat(accentColor);
    const trimMat = toonMat(0xfacc15);

    addCyl(pivot, 0.032, 0.062, 0.09, 10, [0, 0.045, 0], bootMat, { ink: 0.004 });

    if (style === 'tbar') {
      // Iconic R22 center-post asymmetric teetering T-bar (Photo 5)
      addCyl(pivot, 0.016, 0.020, 0.40, 8, [0, 0.24, 0.02], shaftMat, { rot: [0.10, 0, 0], ink: 0.0035 });
      addCyl(pivot, 0.014, 0.014, 0.48, 8, [0, 0.44, 0.04], shaftMat, { rot: [0, 0, Math.PI * 0.5], ink: 0.0035 });
      [-0.24, 0.24].forEach((gx) => {
        addCyl(pivot, 0.019, 0.017, 0.13, 8, [gx, 0.47, 0.00], gripMat, { rot: [0.32, 0, 0], ink: 0.003 });
        addCyl(pivot, 0.007, 0.007, 0.012, 6, [gx, 0.53, -0.02], btnMat, { ink: false });
      });
    } else if (style === 'gooseneck') {
      // Iconic EC135 chrome S-curved goose-neck cyclic (Photo 2!)
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.06, 0),
        new THREE.Vector3(0, 0.18, 0.12),
        new THREE.Vector3(0, 0.30, 0.10),
        new THREE.Vector3(0, 0.36, 0.01)
      ]);
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.014, 8, false), shaftMat);
      addInkOutline(tube, 0.0035, 0x0d1118, false);
      pivot.add(tube);
      addCyl(pivot, 0.022, 0.018, 0.14, 8, [0, 0.43, 0.0], gripMat, { rot: [-0.18, 0, 0], ink: 0.0035 });
      addBox(pivot, 0.066, 0.052, 0.046, [0, 0.50, -0.01], gripMat, { rot: [-0.18, 0, 0], ink: 0.0035 });
      addCyl(pivot, 0.010, 0.010, 0.012, 8, [0, 0.51, -0.034], trimMat, { rot: [Math.PI * 0.5, 0, 0], ink: false });
      addCyl(pivot, 0.007, 0.007, 0.012, 6, [-0.018, 0.49, -0.034], btnMat, { rot: [Math.PI * 0.5, 0, 0], ink: false });
    } else {
      addCyl(pivot, 0.015, 0.019, 0.34, 8, [0, 0.22, 0.03], shaftMat, { rot: [0.16, 0, 0], ink: 0.0035 });
      addCyl(pivot, 0.022, 0.018, 0.15, 8, [0, 0.42, 0.04], gripMat, { rot: [-0.22, 0, 0], ink: 0.004 });
      addBox(pivot, 0.068, 0.058, 0.048, [0, 0.50, 0.02], gripMat, { rot: [-0.20, 0, 0], ink: 0.0035 });
      addCyl(pivot, 0.011, 0.011, 0.014, 8, [0, 0.51, -0.005], trimMat, { rot: [Math.PI * 0.5, 0, 0], ink: false });
      addCyl(pivot, 0.007, 0.007, 0.012, 6, [-0.018, 0.49, -0.005], btnMat, { rot: [Math.PI * 0.5, 0, 0], ink: false });
      addCyl(pivot, 0.007, 0.007, 0.012, 6, [0.018, 0.49, -0.005], toonMat(0x38bdf8), { rot: [Math.PI * 0.5, 0, 0], ink: false });
    }
    parent.add(pivot);
    return pivot;
  }

  // Animated collective lever (returns pivot group!)
  function addCollective(parent, pos, scale, accentColor = 0xf59e0b) {
    const pivot = new THREE.Group();
    pivot.position.set(...pos);
    pivot.scale.setScalar(scale);
    const armMat = toonMat(0x28313e);
    const gripMat = toonMat(0x161b22);
    addCyl(pivot, 0.014, 0.016, 0.44, 8, [0, 0.08, 0.19], armMat, { rot: [1.18, 0, 0], ink: 0.0035 });
    addCyl(pivot, 0.022, 0.022, 0.14, 8, [0, 0.16, 0.37], gripMat, { rot: [1.18, 0, 0], ink: 0.0035 });
    addBox(pivot, 0.054, 0.046, 0.075, [0, 0.20, 0.45], toonMat(0x1f2733), { rot: [0.35, 0, 0], ink: 0.0035 });
    addBox(pivot, 0.016, 0.012, 0.018, [0, 0.228, 0.45], toonMat(accentColor), { ink: false });
    parent.add(pivot);
    return pivot;
  }

  // Animated Left & Right Rudder Pedals (returns { left, right, baseZ } so they physically depress with yaw!)
  function addRudderPedals(parent, centerPos, spread, scale) {
    const pMat = toonMat(0x334155);
    const padMat = toonMat(0x141921);
    const makePedal = (dx) => {
      const g = new THREE.Group();
      g.position.set(centerPos[0] + dx, centerPos[1], centerPos[2]);
      g.scale.setScalar(scale);
      addCyl(g, 0.010, 0.010, 0.17, 6, [0, 0.05, 0.02], pMat, { rot: [-0.25, 0, 0], ink: 0.003 });
      addBox(g, 0.078, 0.115, 0.018, [0, 0.12, 0.0], padMat, { rot: [-0.22, 0, 0], ink: 0.003 });
      parent.add(g);
      return g;
    };
    // From right-seat pilot POV looking +Z: +X is pilot's LEFT foot, -X is pilot's RIGHT foot!
    const left = makePedal(spread * 0.5);
    const right = makePedal(-spread * 0.5);
    return { left, right, baseZ: centerPos[2] };
  }

  function addCenterPedestal(dash, opts) {
    const p = new THREE.Group();
    p.position.set(...opts.pos);
    p.rotation.set(opts.rotX || -0.22, opts.rotY || 0, 0);
    const w = opts.width || 0.30;
    const h = opts.height || 0.44;
    const d = opts.depth || 0.28;
    const bodyMat = opts.bodyMat || toonMat(0x1f2733);
    const topMat = toonMat(0x141a22);
    const leverMat = toonMat(opts.accentColor || 0xf59e0b);

    addBox(p, w, h, d, [0, 0, 0], bodyMat, { ink: 0.005 });
    const rad = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 0.84, h * 0.56),
      new THREE.MeshBasicMaterial({ map: getRadioTex() })
    );
    rad.position.set(0, h * 0.14, -d * 0.5 - 0.003);
    rad.rotation.y = Math.PI;
    p.add(rad);
    addSwitchRow(p, [0, -h * 0.28, -d * 0.5 - 0.003], opts.switches || 6, (w * 0.72) / (opts.switches || 6), opts.switchColor || 0x38bdf8);
    addBox(p, w * 0.92, 0.016, d * 0.84, [0, h * 0.5 + 0.006, 0], topMat, { ink: 0.003 });
    if (opts.levers !== false) {
      [-w * 0.18, w * 0.18].forEach((lx) => {
        addCyl(p, 0.005, 0.005, 0.044, 6, [lx, h * 0.5 + 0.025, -d * 0.18], toonMat(0x475569), { rot: [-0.32, 0, 0], ink: 0.002 });
        addBox(p, 0.022, 0.014, 0.024, [lx, h * 0.5 + 0.048, -d * 0.21], leverMat, { ink: 0.002 });
      });
    }
    dash.add(p);
    return p;
  }

  function addFloorWindow(parent, pos, size, frameColor = 0x1e2631, glassMat) {
    const [sx, , sz] = size;
    const planeGeo = new THREE.PlaneGeometry(sx, sz);
    planeGeo.rotateX(-Math.PI / 2);
    const pane = new THREE.Mesh(planeGeo, glassMat || makeFloorGlass());
    pane.position.set(...pos);
    pane.renderOrder = 2;
    pane.userData._noCelOutline = true;
    parent.add(pane);

    const railMat = toonMat(frameColor);
    const t = Math.max(0.024, sx * 0.024);
    [
      [0, -sz * 0.5, sx + t, t],
      [0, sz * 0.5, sx + t, t],
      [-sx * 0.5, 0, t, sz],
      [sx * 0.5, 0, t, sz],
      [0, 0, t * 0.8, sz]
    ].forEach(([x, z, w, d]) => {
      addBox(parent, w, 0.022, d, [pos[0] + x, pos[1] + 0.004, pos[2] + z], railMat, { ink: 0.004 });
    });
  }

  function makeCutMaterial(src, cutUniforms) {
    const m = src.clone();
    m.name = (src.name || '') + '__ckcut';
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uCkInv = cutUniforms.uCkInv;
      shader.uniforms.uCkMin = cutUniforms.uCkMin;
      shader.uniforms.uCkMax = cutUniforms.uCkMax;
      shader.uniforms.uCkCount = cutUniforms.uCkCount;
      shader.vertexShader = shader.vertexShader
        .replace('void main() {', 'varying vec3 vCkWorld;\nvoid main() {')
        .replace(
          '#include <project_vertex>',
          '#include <project_vertex>\n  vCkWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;'
        );
      shader.fragmentShader = shader.fragmentShader.replace(
        'void main() {',
        `varying vec3 vCkWorld;
uniform mat4 uCkInv;
uniform vec3 uCkMin[${MAX_CUTS}];
uniform vec3 uCkMax[${MAX_CUTS}];
uniform int uCkCount;
void main() {
  vec3 ckL = (uCkInv * vec4(vCkWorld, 1.0)).xyz;
  for (int i = 0; i < ${MAX_CUTS}; i++) {
    if (i >= uCkCount) break;
    if (all(greaterThan(ckL, uCkMin[i])) && all(lessThan(ckL, uCkMax[i]))) discard;
  }`
      );
    };
    m.customProgramCacheKey = () => 'ckcut_' + (src.type || '') + '_' + (src.flatShading ? 'f' : 's');
    return m;
  }

  /* ==========================================================================
   * 6 COMPLETELY DISTINCT, REFERENCE-MATCHED CEL-SHADED COCKPITS
   * ========================================================================*/
  const CONFIGS = {
    // ========================================================================
    // 1. ROBIN (r22) — Reference Photo 5: Robinson R22 Minimalist Bubble Pod
    //    - Inverted trapezoidal black pod in wide open bubble canopy
    //    - Single slim black center windshield bow with hanging compass box
    //    - Smooth curved black lower nose bowl + signature T-bar cyclic
    // ========================================================================
    r22: {
      eye: [-0.25, 0.24, 0.28],
      fov: 78,
      isGlass: (mesh) => {
        const nm = (mesh.name || '').toLowerCase();
        const mn = mesh.material && mesh.material.name ? mesh.material.name.toLowerCase() : '';
        return nm.includes('slice004') || nm.includes('slice.004') || nm.includes('cube008') || nm.includes('cube.008') || mn === 'material.003' || Boolean(mesh.material && mesh.material.transparent);
      },
      cuts: [{ min: [-0.95, -0.98, -0.15], max: [0.95, 0.85, 1.75] }],
      build: (g, heli, mgr) => {
        const blackMat = toonMat(0x161a21);
        const podMat = toonMat(0x1e242d);
        const creamMat = toonMat(0xd8d4ca);

        addFloorWindow(g, [0, -0.58, 0.82], [1.04, 0.01, 1.06], 0x1e242d, mgr.floorGlassMat);

        // Curved lower fiberglass nose lip sweeping around the bottom of the bubble (Photo 5!)
        const bowlCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.56, -0.46, 0.60),
          new THREE.Vector3(-0.52, -0.34, 1.15),
          new THREE.Vector3(0.0, -0.28, 1.38),
          new THREE.Vector3(0.52, -0.34, 1.15),
          new THREE.Vector3(0.56, -0.46, 0.60)
        ]);
        const bowl = new THREE.Mesh(new THREE.TubeGeometry(bowlCurve, 22, 0.036, 7, false), blackMat);
        addInkOutline(bowl, 0.005, 0x090c11, false);
        g.add(bowl);

        // Signature R22 Inverted-Trapezoid Shield Pod (Photo 5!)
        const dash = new THREE.Group();
        dash.position.set(0.0, -0.05, 1.00);
        dash.rotation.set(0.14, 0.06, 0);

        const trap = new THREE.Shape();
        trap.moveTo(-0.27, 0.14);
        trap.lineTo(0.27, 0.14);
        trap.quadraticCurveTo(0.32, 0.13, 0.30, 0.06);
        trap.lineTo(0.24, -0.14);
        trap.lineTo(-0.24, -0.14);
        trap.lineTo(-0.30, 0.06);
        trap.quadraticCurveTo(-0.32, 0.13, -0.27, 0.14);
        addExtrude(dash, trap, 0.14, [0, 0, 0.01], podMat, { bevelSize: 0.014, ink: 0.0055 });

        // Compact 4:5 portrait MFDs nestled side-by-side inside the R22 pod
        addSingleMfd(dash, heli.cockpitGpsTex, { pos: [0.095, -0.005, 0.0], scrH: 0.185, bezelPad: 0.012, bezelColor: 0x0c1016 });
        addSingleMfd(dash, heli.cockpitFuelTex, { pos: [-0.095, -0.005, 0.0], scrH: 0.185, bezelPad: 0.012, bezelColor: 0x0c1016 });
        // Tiny outer corner round dials (ASI / ALT)
        addAnalogDial(dash, [-0.23, 0.04, 0.0], 0.032, 'ASI', '#38bdf8', blackMat);
        addAnalogDial(dash, [0.23, 0.04, 0.0], 0.032, 'ALT', '#4ade80', blackMat);

        // Narrow slim R22 vertical lower pedestal (radio + red/yellow T-handles)
        addBox(dash, 0.21, 0.42, 0.16, [0, -0.34, 0.08], blackMat, { ink: 0.005 });
        const rad = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.18), new THREE.MeshBasicMaterial({ map: getRadioTex() }));
        rad.position.set(0, -0.24, -0.003);
        rad.rotation.y = Math.PI;
        dash.add(rad);
        addSwitchRow(dash, [0, -0.38, -0.003], 5, 0.030, 0xe2e8f0);
        // Mixture & Carb-Heat T-handles
        addBox(dash, 0.026, 0.011, 0.026, [-0.045, -0.44, -0.02], toonMat(0xef4444), { ink: 0.002 });
        addBox(dash, 0.026, 0.011, 0.026, [0.045, -0.44, -0.02], toonMat(0xfacc15), { ink: 0.002 });
        g.add(dash);

        // Signature SINGLE slim black center windshield bow + square hanging compass box (Photo 5!)
        addPillar(g, [0.0, 0.08, 1.18], [0.0, 0.68, 0.56], 0.016, blackMat, 6, 0.005);
        addBox(g, 0.072, 0.072, 0.068, [0.0, 0.36, 0.90], blackMat, { ink: 0.004 });
        addAnalogDial(g, [0.0, 0.36, 0.862], 0.026, 'HDG', '#facc15', blackMat);

        // Far-back side door bows (keeping the entire front bubble 100% panoramic!)
        addPillar(g, [-0.56, -0.48, 0.40], [-0.48, 0.64, 0.24], 0.024, creamMat, 6, 0.006);
        addPillar(g, [0.56, -0.48, 0.40], [0.48, 0.64, 0.24], 0.024, creamMat, 6, 0.006);
        addPillar(g, [-0.48, 0.64, 0.24], [0.0, 0.68, 0.56], 0.022, blackMat, 6, 0.005);
        addPillar(g, [0.48, 0.64, 0.24], [0.0, 0.68, 0.56], 0.022, blackMat, 6, 0.005);

        // Animated R22 T-Bar Cyclic, Collective & Rudder Pedals
        const cyclic = addCyclicStick(g, [0.0, -0.54, 0.56], 0.92, 'tbar', 0xef4444);
        const coll = addCollective(g, [-0.04, -0.46, 0.18], 0.86, 0xf59e0b);
        const pedals = addRudderPedals(g, [-0.27, -0.54, 1.18], 0.26, 0.88);
        addCopilotSeat(g, [0.28, -0.42, 0.18], 0.86, 0x2a3240, 0xdc2626);

        g.userData.animCyclic = cyclic;
        g.userData.animColl = coll;
        g.userData.animPedals = pedals;
      }
    },

    // ========================================================================
    // 2. SPARROW (md500 — Eurocopter EC135) — Reference Photo 2
    //    - Deep rounded olive-taupe clamshell cowling wrapping around the dash
    //    - Light-grey European instrument face + twin 4:5 MFDs + 4 round dials
    //    - Chrome S-curved goose-neck cyclic + black A-pillars w/ grab handles
    // ========================================================================
    md500: {
      eye: [-0.34, 0.34, 0.78],
      fov: 76,
      isGlass: (mesh) => {
        const nm = mesh.name || '';
        const mn = mesh.material && mesh.material.name ? mesh.material.name.toLowerCase() : '';
        return (
          nm === 'Object_40' || nm === 'Object_42' || nm === 'Object_20' ||
          nm === 'Object_22' || nm === 'Object_24' || nm === 'Object_26' ||
          mn === 'material_0' || mn.includes('glass') || Boolean(mesh.material && mesh.material.transparent)
        );
      },
      cuts: [{ min: [-0.95, -1.06, 0.25], max: [0.95, 0.92, 2.25] }],
      build: (g, heli, mgr) => {
        const hoodOlive = toonMat(0x6b6a56); // Exact Photo 2 olive-taupe rounded clamshell hood!
        const faceGrey = toonMat(0x8c959e);  // Exact Photo 2 light slate-grey instrument face!
        const darkMat = toonMat(0x161b22);
        const sillMat = toonMat(0xcbd2d9);

        addFloorWindow(g, [0, -0.68, 1.46], [1.14, 0.01, 1.04], 0x1e252e, mgr.floorGlassMat);
        addBox(g, 0.14, 0.10, 1.44, [-0.64, -0.62, 1.24], sillMat, { ink: 0.006 });
        addBox(g, 0.14, 0.10, 1.44, [0.64, -0.62, 1.24], sillMat, { ink: 0.006 });

        // EC135 Deep Rounded Clamshell Hood Dash (Photo 2!)
        const dash = new THREE.Group();
        dash.position.set(-0.06, 0.04, 1.50);
        dash.rotation.set(0.14, 0.08, 0);

        // Arched clamshell outer shroud (wider rounded dome curving down BOTH sides!)
        const arch = new THREE.Shape();
        arch.moveTo(-0.46, -0.18);
        arch.lineTo(-0.48, 0.08);
        arch.quadraticCurveTo(-0.46, 0.22, -0.28, 0.23);
        arch.lineTo(0.28, 0.23);
        arch.quadraticCurveTo(0.46, 0.22, 0.48, 0.08);
        arch.lineTo(0.46, -0.18);
        arch.lineTo(0.41, -0.18);
        arch.lineTo(0.42, 0.07);
        arch.quadraticCurveTo(0.40, 0.17, 0.26, 0.18);
        arch.lineTo(-0.26, 0.18);
        arch.quadraticCurveTo(-0.40, 0.17, -0.42, 0.07);
        arch.lineTo(-0.41, -0.18);
        arch.closePath();
        addExtrude(dash, arch, 0.30, [0, 0, -0.05], hoodOlive, { bevelSize: 0.012, ink: 0.006 });

        // Light-grey recessed instrument backing face
        addBox(dash, 0.84, 0.34, 0.14, [0, 0.0, 0.09], faceGrey, { ink: 0.005 });
        const ann = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.038), new THREE.MeshBasicMaterial({ map: getAnnunTex() }));
        ann.position.set(-0.14, 0.145, 0.016);
        ann.rotation.y = Math.PI;
        dash.add(ann);

        // Twin 4:5 portrait MFDs (zero squishing!)
        addSingleMfd(dash, heli.cockpitGpsTex, { pos: [0.06, -0.01, 0.015], scrH: 0.215, bezelPad: 0.014, bezelColor: 0x11161e });
        addSingleMfd(dash, heli.cockpitFuelTex, { pos: [-0.15, -0.01, 0.015], scrH: 0.215, bezelPad: 0.014, bezelColor: 0x11161e });
        // Analog standby gauges flanking both sides (Photo 2)
        addAnalogDial(dash, [-0.34, 0.06, 0.016], 0.042, 'ASI', '#38bdf8', darkMat);
        addAnalogDial(dash, [-0.34, -0.06, 0.016], 0.042, 'ALT', '#4ade80', darkMat);
        addAnalogDial(dash, [0.27, 0.06, 0.016], 0.044, 'TRQ', '#f59e0b', darkMat);
        addAnalogDial(dash, [0.27, -0.06, 0.016], 0.044, 'VSI', '#38bdf8', darkMat);

        // Low slanted grey & black center switch console sloping between seats (Photo 2!)
        addCenterPedestal(dash, {
          pos: [0.06, -0.42, -0.04],
          rotX: -0.44,
          width: 0.28,
          height: 0.44,
          depth: 0.24,
          bodyMat: sillMat,
          accentColor: 0xef4444,
          switchColor: 0x38bdf8,
          switches: 6,
          levers: false
        });
        g.add(dash);

        // Black angled A-pillars with curved black interior grab handles (Photo 2!)
        addPillar(g, [-0.64, -0.58, 1.88], [-0.54, 0.76, 1.16], 0.032, darkMat, 6, 0.007);
        addPillar(g, [0.64, -0.58, 1.88], [0.54, 0.76, 1.16], 0.032, darkMat, 6, 0.007);
        // Starboard interior grab handle on right A-pillar!
        const grabCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.60, 0.02, 1.56),
          new THREE.Vector3(-0.54, 0.14, 1.46),
          new THREE.Vector3(-0.57, 0.28, 1.38)
        ]);
        const grab = new THREE.Mesh(new THREE.TubeGeometry(grabCurve, 10, 0.014, 6, false), darkMat);
        addInkOutline(grab, 0.003, 0x05070a, false);
        g.add(grab);
        addPillar(g, [-0.64, -0.58, 0.86], [-0.56, 0.76, 0.66], 0.030, darkMat, 6, 0.007);
        addPillar(g, [0.64, -0.58, 0.86], [0.56, 0.76, 0.66], 0.030, darkMat, 6, 0.007);
        addPillar(g, [-0.54, 0.76, 1.16], [0.54, 0.76, 1.16], 0.032, darkMat, 6, 0.007);

        // Signature Chrome Goose-Neck Cyclic + Collective + Animated Rudder Pedals
        const cyclic = addCyclicStick(g, [-0.34, -0.62, 1.18], 1.0, 'gooseneck', 0xef4444);
        const coll = addCollective(g, [-0.04, -0.52, 0.72], 0.96, 0x38bdf8);
        const pedals = addRudderPedals(g, [-0.34, -0.62, 1.72], 0.30, 0.96);
        addCopilotSeat(g, [0.34, -0.46, 0.66], 0.96, 0x2d3540, 0x111827);

        g.userData.animCyclic = cyclic;
        g.userData.animColl = coll;
        g.userData.animPedals = pedals;
      }
    },

    // ========================================================================
    // 3. PEREGRINE (littlebird — MD-902 Explorer) — Reference Photo 4
    //    - Compact rounded black central tactical glass turret + cantilevered
    //      side-wing tactical display on swing-arm bracket
    //    - Horizontal black tubular overhead crossbar w/ twin spotlight cans!
    // ========================================================================
    littlebird: {
      eye: [-0.38, 0.48, 1.32],
      fov: 76,
      // Hide Peregrine's exterior curved glass meshes in Cockpit View ONLY (eliminates light/overlap artifacting!)
      hide: (mesh) => {
        const nm = (mesh.name || '').toLowerCase();
        const mn = mesh.material && mesh.material.name ? mesh.material.name.toLowerCase() : '';
        return nm.includes('glass') || mn.includes('glass') || Boolean(mesh.material && mesh.material.transparent);
      },
      cuts: [{ min: [-1.05, -1.08, 0.65], max: [1.05, 1.10, 2.75] }],
      build: (g, heli, mgr) => {
        const blackMat = toonMat(0x141820);
        const slateMat = toonMat(0x232b37);
        const tubeMat = toonMat(0x1c222b);

        addFloorWindow(g, [0, -0.58, 1.98], [1.24, 0.01, 1.04], 0x161c24, mgr.floorGlassMat);
        addBox(g, 0.14, 0.11, 1.56, [-0.68, -0.52, 1.78], blackMat, { ink: 0.006 });
        addBox(g, 0.14, 0.11, 1.56, [0.68, -0.52, 1.78], blackMat, { ink: 0.006 });

        // Compact Rounded-Corner Central Tactical Glass Turret (Photo 4!)
        const dash = new THREE.Group();
        dash.position.set(0.0, 0.18, 2.04);
        dash.rotation.set(0.12, 0.06, 0);

        const turret = new THREE.Shape();
        turret.moveTo(-0.30, -0.18);
        turret.lineTo(0.30, -0.18);
        turret.quadraticCurveTo(0.35, -0.17, 0.35, -0.10);
        turret.lineTo(0.35, 0.16);
        turret.quadraticCurveTo(0.35, 0.23, 0.27, 0.23);
        turret.lineTo(-0.27, 0.23);
        turret.quadraticCurveTo(-0.35, 0.23, -0.35, 0.16);
        turret.lineTo(-0.35, -0.10);
        turret.quadraticCurveTo(-0.35, -0.17, -0.30, -0.18);
        addExtrude(dash, turret, 0.18, [0, 0, 0.01], blackMat, { bevelSize: 0.012, ink: 0.006 });

        // Twin tall 4:5 portrait glass MFDs side-by-side in the central turret
        addSingleMfd(dash, heli.cockpitGpsTex, { pos: [0.11, 0.02, 0.0], scrH: 0.24, bezelPad: 0.013, bezelColor: 0x0c1016 });
        addSingleMfd(dash, heli.cockpitFuelTex, { pos: [-0.11, 0.02, 0.0], scrH: 0.24, bezelPad: 0.013, bezelColor: 0x0c1016 });
        // Caution strip below screens
        const ann = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.038), new THREE.MeshBasicMaterial({ map: getAnnunTex() }));
        ann.position.set(0, -0.145, -0.003);
        ann.rotation.y = Math.PI;
        dash.add(ann);

        // Cantilevered Side-Wing Tactical Display mounted on swing-arm bracket (Photo 4!)
        addBox(dash, 0.10, 0.036, 0.03, [-0.39, 0.0, 0.04], tubeMat, { ink: 0.003 });
        const wing = new THREE.Group();
        wing.position.set(-0.52, 0.0, -0.02);
        wing.rotation.y = -0.24;
        addBox(wing, 0.22, 0.19, 0.024, [0, 0, 0.012], blackMat, { ink: 0.004 });
        addAnalogDial(wing, [-0.05, 0.042, -0.002], 0.038, 'TRQ', '#4ade80', slateMat);
        addAnalogDial(wing, [0.05, 0.042, -0.002], 0.038, 'ASI', '#38bdf8', slateMat);
        addAnalogDial(wing, [0.0, -0.045, -0.002], 0.038, 'ALT', '#facc15', slateMat);
        dash.add(wing);

        // Compact narrow black FMS center pedestal
        addCenterPedestal(dash, {
          pos: [0.0, -0.42, 0.02],
          rotX: -0.26,
          width: 0.28,
          height: 0.44,
          depth: 0.28,
          bodyMat: blackMat,
          accentColor: 0x4ade80,
          switchColor: 0x4ade80,
          switches: 7
        });
        g.add(dash);

        // Photo 4 Signature: Black A-pillars + HORIZONTAL OVERHEAD CROSSBAR (high above horizon!) with twin spotlight cans & compass!
        addPillar(g, [-0.68, -0.48, 2.44], [-0.58, 0.92, 1.66], 0.030, blackMat, 6, 0.007);
        addPillar(g, [0.68, -0.48, 2.44], [0.58, 0.92, 1.66], 0.030, blackMat, 6, 0.007);
        addPillar(g, [-0.60, 0.74, 1.84], [0.60, 0.74, 1.84], 0.016, tubeMat, 6, 0.004); // high overhead crossbar!
        // Twin vertical NVG/map spotlight cans hanging off the high crossbar
        [-0.36, 0.36].forEach((lx) => {
          addCyl(g, 0.032, 0.026, 0.10, 10, [lx, 0.72, 1.83], blackMat, { ink: 0.004 });
        });
        // Upper center compass housing
        addBox(g, 0.09, 0.09, 0.08, [0, 0.78, 1.82], blackMat, { ink: 0.004 });
        addAnalogDial(g, [0, 0.78, 1.776], 0.032, 'HDG', '#4ade80', blackMat);
        addPillar(g, [-0.58, 0.92, 1.66], [0.58, 0.92, 1.66], 0.032, blackMat, 6, 0.007);

        // Animated Controls & Co-Pilot Seat
        const cyclic = addCyclicStick(g, [-0.38, -0.52, 1.72], 1.04, 'modern', 0x38bdf8);
        const coll = addCollective(g, [-0.04, -0.42, 1.24], 0.98, 0x4ade80);
        const pedals = addRudderPedals(g, [-0.38, -0.52, 2.24], 0.32, 1.0);
        addCopilotSeat(g, [0.38, -0.36, 1.18], 1.02, 0x1e2530, 0x0ea5e9);

        g.userData.animCyclic = cyclic;
        g.userData.animColl = coll;
        g.userData.animPedals = pedals;
      }
    },

    // ========================================================================
    // 4. KESTREL (service1a) — Reference Photo 1: Tall Narrow Vertical Tower!
    //    - Tall narrow steel-grey vertical instrument TOWER up the centerline
    //    - Left-side cantilevered GPS MFD pod bolted off the tower (Photo 1!)
    //    - Massive floor-to-ceiling panoramic visibility on BOTH sides
    //    - Center vertical windshield post + coiled black headset cord on right!
    // ========================================================================
    service1a: {
      eye: [-0.30, 0.28, 0.40],
      fov: 78,
      cuts: [{ min: [-1.18, -0.98, -0.25], max: [1.18, 0.85, 2.30] }],
      build: (g, heli, mgr) => {
        const towerMat = toonMat(0x526273); // Photo 1 weathered industrial steel-grey tower
        const darkMat = toonMat(0x161d26);
        const navyMat = toonMat(0x243447);

        addFloorWindow(g, [0, -0.58, 0.98], [1.14, 0.01, 1.04], 0x243447, mgr.floorGlassMat);

        // Tall Narrow Centerline Instrument TOWER (Photo 1!)
        const tower = new THREE.Group();
        tower.position.set(0.0, -0.14, 1.12);
        tower.rotation.set(0.08, 0.05, 0);

        // Main tall narrow steel column
        addBox(tower, 0.34, 0.86, 0.20, [0, 0, 0.10], towerMat, { ink: 0.006 });
        // Rounded top cap
        addBox(tower, 0.36, 0.036, 0.22, [0, 0.445, 0.09], darkMat, { ink: 0.005 });

        // Upper Tower: 4:5 Portrait PFD/Fuel MFD + 2 stacked analog dials beside/above it
        addSingleMfd(tower, heli.cockpitFuelTex, { pos: [-0.055, 0.22, -0.004], scrH: 0.21, bezelPad: 0.012, bezelColor: 0x0f151e });
        addAnalogDial(tower, [0.10, 0.30, -0.004], 0.042, 'ASI', '#38bdf8', darkMat);
        addAnalogDial(tower, [0.10, 0.19, -0.004], 0.042, 'ALT', '#4ade80', darkMat);
        addAnalogDial(tower, [0.10, 0.08, -0.004], 0.042, 'TRQ', '#facc15', darkMat);

        // Cantilevered Side-Mounted GPS MFD Pod bolted off the LEFT (+X) side of the tower (EXACT Photo 1!)
        addBox(tower, 0.06, 0.04, 0.04, [0.19, 0.24, 0.04], darkMat, { ink: 0.003 });
        addSingleMfd(tower, heli.cockpitGpsTex, {
          pos: [0.305, 0.24, -0.01],
          rot: [0, -0.14, 0],
          scrH: 0.21,
          bezelPad: 0.014,
          bezelColor: 0x10161f
        });

        // Middle & Lower Tower: Annunciator bar + Radio stack + Vertical breaker/switch column + Yellow HOOK arm
        const ann = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.034), new THREE.MeshBasicMaterial({ map: getAnnunTex() }));
        ann.position.set(0, 0.03, -0.004);
        ann.rotation.y = Math.PI;
        tower.add(ann);
        const rad = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.22), new THREE.MeshBasicMaterial({ map: getRadioTex() }));
        rad.position.set(0, -0.13, -0.004);
        rad.rotation.y = Math.PI;
        tower.add(rad);
        addSwitchRow(tower, [0, -0.29, -0.004], 6, 0.042, 0xfacc15);
        addBox(tower, 0.075, 0.042, 0.018, [-0.09, -0.36, -0.006], toonMat(0xfacc15), { ink: 0.003 });
        addBox(tower, 0.022, 0.022, 0.024, [-0.09, -0.36, -0.014], toonMat(0xef4444), { ink: 0.002 });
        g.add(tower);

        // Center vertical windshield post rising straight from top of the tower
        addPillar(g, [0.0, 0.31, 1.18], [0.0, 0.74, 0.76], 0.022, darkMat, 6, 0.006);

        // Minimal rear door pillars (preserving Photo 1's massive open bubble view!)
        addPillar(g, [-0.58, -0.48, 0.50], [-0.50, 0.72, 0.34], 0.028, navyMat, 6, 0.007);
        addPillar(g, [0.58, -0.48, 0.50], [0.50, 0.72, 0.34], 0.028, navyMat, 6, 0.007);
        addPillar(g, [-0.50, 0.72, 0.34], [0.0, 0.74, 0.76], 0.026, darkMat, 6, 0.006);
        addPillar(g, [0.50, 0.72, 0.34], [0.0, 0.74, 0.76], 0.026, darkMat, 6, 0.006);

        // Animated Controls & Co-Pilot Seat
        const cyclic = addCyclicStick(g, [-0.30, -0.54, 0.78], 0.94, 'modern', 0xfacc15);
        const coll = addCollective(g, [-0.02, -0.46, 0.34], 0.90, 0xfacc15);
        const pedals = addRudderPedals(g, [-0.30, -0.54, 1.30], 0.28, 0.90);
        addCopilotSeat(g, [0.30, -0.40, 0.28], 0.90, 0x1e293b, 0xfacc15);

        g.userData.animCyclic = cyclic;
        g.userData.animColl = coll;
        g.userData.animPedals = pedals;
      }
    },

    // ========================================================================
    // 5. RAVEN (uh60 — Heavy Military Utility) — Reference Photo 3!
    //    - Massive wide padded matte-black multi-tier military glare shield
    //    - Central vertical Engine-Tape / Caution column splitting the 2 MFDs
    //    - Heavy armored black A-pillars, thick overhead switch rack + coiled cord
    //    - Wide flat military avionics center console & twin chin bubble glass
    // ========================================================================
    uh60: {
      eye: [-0.52, 0.84, 2.18],
      fov: 78,
      cuts: [{ min: [-1.58, -0.82, 1.55], max: [1.58, 1.62, 4.50] }],
      build: (g, heli, mgr) => {
        const armorBlack = toonMat(0x161a1f);
        const tacticalDark = toonMat(0x22282d);
        const oliveMat = toonMat(0x364431);

        addFloorWindow(g, [0, -0.34, 3.04], [1.82, 0.014, 1.24], 0x1c231c, mgr.floorGlassMat);
        addBox(g, 0.20, 0.16, 1.90, [-1.00, -0.26, 2.75], oliveMat, { ink: 0.008 });
        addBox(g, 0.20, 0.16, 1.90, [1.00, -0.26, 2.75], oliveMat, { ink: 0.008 });

        // Photo 3: Massive Wide Multi-Tier Padded Black Military Glare Shield & Tactical Dash
        const dash = new THREE.Group();
        dash.position.set(0.0, 0.44, 3.12);
        dash.rotation.set(0.12, 0.04, 0);

        // Wide matte-black military dash face
        addBox(dash, 1.62, 0.44, 0.30, [0, 0, 0.15], tacticalDark, { ink: 0.008 });

        // Contoured double-hump padded military glare shield brow (Photo 3!)
        const brow = new THREE.Shape();
        brow.moveTo(-0.84, 0.18);
        brow.quadraticCurveTo(-0.86, 0.29, -0.68, 0.30);
        brow.lineTo(-0.22, 0.30);
        brow.lineTo(-0.14, 0.34);
        brow.lineTo(0.14, 0.34);
        brow.lineTo(0.22, 0.30);
        brow.lineTo(0.68, 0.30);
        brow.quadraticCurveTo(0.86, 0.29, 0.84, 0.18);
        brow.closePath();
        addExtrude(dash, brow, 0.44, [0, 0, -0.06], armorBlack, { bevelSize: 0.018, ink: 0.008 });

        // Central vertical Military Engine-Tape & Caution column SPLITTING the two 4:5 MFDs (EXACT Photo 3!)
        const engCol = new THREE.Mesh(
          new THREE.PlaneGeometry(0.20, 0.36),
          new THREE.MeshBasicMaterial({ map: getEngTapeTex() })
        );
        engCol.position.set(0.0, 0.0, -0.004);
        engCol.rotation.y = Math.PI;
        dash.add(engCol);

        // Two crisp 4:5 portrait tactical MFDs flanking the central engine-tape column!
        addSingleMfd(dash, heli.cockpitGpsTex, { pos: [0.30, 0.0, -0.004], scrH: 0.34, bezelPad: 0.018, bezelColor: 0x0d1115 });
        addSingleMfd(dash, heli.cockpitFuelTex, { pos: [-0.30, 0.0, -0.004], scrH: 0.34, bezelPad: 0.018, bezelColor: 0x0d1115 });

        // Starboard outer military standby dials (Photo 3 right-hand cluster)
        addAnalogDial(dash, [-0.58, 0.08, -0.004], 0.060, 'ASI', '#38bdf8', armorBlack);
        addAnalogDial(dash, [-0.58, -0.08, -0.004], 0.060, 'ALT', '#4ade80', armorBlack);
        addAnalogDial(dash, [-0.72, 0.0, -0.004], 0.056, 'TRQ', '#f59e0b', armorBlack);

        // Wide flat military center avionics console packed with radios & switches
        addCenterPedestal(dash, {
          pos: [0.0, -0.58, 0.04],
          rotX: -0.32,
          width: 0.56,
          height: 0.64,
          depth: 0.48,
          bodyMat: armorBlack,
          accentColor: 0xef4444,
          switchColor: 0x4ade80,
          switches: 8
        });
        g.add(dash);

        // Heavy Armored Black A-Pillars + Center Post + Heavy Overhead Switch Rack + Coiled Mic Cord (Photo 3!)
        addPillar(g, [-1.00, -0.22, 3.62], [-0.88, 1.44, 2.58], 0.058, armorBlack, 6, 0.009);
        addPillar(g, [1.00, -0.22, 3.62], [0.88, 1.44, 2.58], 0.058, armorBlack, 6, 0.009);
        addPillar(g, [0.0, 0.74, 3.24], [0.0, 1.44, 2.64], 0.044, armorBlack, 6, 0.008);
        addPillar(g, [-0.88, 1.44, 2.58], [0.88, 1.44, 2.58], 0.056, armorBlack, 6, 0.009);
        // Heavy Overhead Military Circuit-Breaker & Switch Rack
        addBox(g, 0.84, 0.16, 0.86, [0, 1.44, 2.34], armorBlack, { ink: 0.008 });
        addSwitchRow(g, [0, 1.35, 2.52], 10, 0.068, 0xe2e8f0);
        addCoiledCord(g, [-0.34, 1.38, 2.66], 0.34, 0.020, 8, armorBlack);

        // Heavy Animated Military Controls & Co-Pilot Seat
        const cyclic = addCyclicStick(g, [-0.52, -0.26, 2.66], 1.38, 'modern', 0xef4444);
        const coll = addCollective(g, [-0.06, -0.14, 2.08], 1.32, 0xef4444);
        const pedals = addRudderPedals(g, [-0.52, -0.26, 3.38], 0.42, 1.30);
        addCopilotSeat(g, [0.52, -0.04, 1.98], 1.32, 0x263124, 0x16a34a);

        g.userData.animCyclic = cyclic;
        g.userData.animColl = coll;
        g.userData.animPedals = pedals;
      }
    },

    // ========================================================================
    // 6. PHOENIX (phoenix) — Stylized High-Performance Cel-Shaded Twin-Turbine
    //    - Swept angular chevron fighter/sport dash matching Phoenix's livery
    //    - Bold orange outer cowling cheeks + charcoal recessed MFD bay
    //    - Dual 4:5 portrait MFDs angled slightly toward pilot + HUD combiner
    // ========================================================================
    phoenix: {
      eye: [-0.42, 0.98, 1.78],
      fov: 76,
      hide: (mesh) => {
        const nm = (mesh.name || '').toLowerCase();
        return nm.includes('window') || Boolean(mesh.material && mesh.material.transparent);
      },
      cuts: [{ min: [-1.18, -0.52, 1.05], max: [1.18, 1.62, 3.25] }],
      build: (g, heli, mgr) => {
        const orangeMat = toonMat(0xf59e3d);
        const charcMat = toonMat(0x1b222d);
        const hoodMat = toonMat(0x11161f);
        const accentMat = toonMat(0x38bdf8);

        addFloorWindow(g, [0, -0.14, 2.48], [1.38, 0.012, 1.04], 0x1b222d, mgr.floorGlassMat);
        addBox(g, 0.16, 0.12, 1.66, [-0.76, -0.08, 2.24], orangeMat, { ink: 0.007 });
        addBox(g, 0.16, 0.12, 1.66, [0.76, -0.08, 2.24], orangeMat, { ink: 0.007 });

        // Swept Angular Chevron Sport Dash matching Phoenix's faceted comic-book livery!
        const dash = new THREE.Group();
        dash.position.set(-0.08, 0.64, 2.52);
        dash.rotation.set(0.12, 0.08, 0);

        const chev = new THREE.Shape();
        chev.moveTo(-0.56, -0.18);
        chev.lineTo(0.56, -0.18);
        chev.lineTo(0.62, 0.08);
        chev.lineTo(0.46, 0.20);
        chev.lineTo(0.0, 0.24);
        chev.lineTo(-0.46, 0.20);
        chev.lineTo(-0.62, 0.08);
        chev.closePath();
        addExtrude(dash, chev, 0.22, [0, 0, 0.02], charcMat, { bevelSize: 0.014, ink: 0.007 });

        // Bold sculpted orange outer side cowling wings + lower chevron accent bar
        addBox(dash, 0.11, 0.24, 0.28, [-0.56, 0.03, 0.10], orangeMat, { rot: [0, 0, 0.22], ink: 0.006 });
        addBox(dash, 0.11, 0.24, 0.28, [0.56, 0.03, 0.10], orangeMat, { rot: [0, 0, -0.22], ink: 0.006 });
        addBox(dash, 1.12, 0.034, 0.24, [0, -0.19, 0.11], orangeMat, { ink: 0.006 });

        // Sleek cyan HUD combiner frame on right-pilot brow
        const hudGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.13), makeClearGlass(0.08, 0x38bdf8));
        hudGlass.position.set(-0.24, 0.295, 0.02);
        hudGlass.rotation.x = -0.28;
        hudGlass.renderOrder = 3;
        dash.add(hudGlass);
        addBox(dash, 0.26, 0.018, 0.028, [-0.24, 0.225, 0.02], accentMat, { ink: 0.003 });
        addPillar(dash, [-0.36, 0.225, 0.02], [-0.36, 0.355, 0.055], 0.008, charcMat, 6, 0.003);
        addPillar(dash, [-0.12, 0.225, 0.02], [-0.12, 0.355, 0.055], 0.008, charcMat, 6, 0.003);

        // Annunciator strip + EXACT 4:5 portrait MFDs + flanking sport gauges (flush on front of chevron face!)
        const ann = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.042), new THREE.MeshBasicMaterial({ map: getAnnunTex() }));
        ann.position.set(-0.08, 0.155, 0.001);
        ann.rotation.y = Math.PI;
        dash.add(ann);
        addSingleMfd(dash, heli.cockpitGpsTex, { pos: [0.02, -0.01, -0.001], scrH: 0.23, bezelPad: 0.015, bezelColor: 0x0d121a });
        addSingleMfd(dash, heli.cockpitFuelTex, { pos: [-0.21, -0.01, -0.001], scrH: 0.23, bezelPad: 0.015, bezelColor: 0x0d121a });
        addAnalogDial(dash, [0.26, 0.055, 0.001], 0.048, 'ASI', '#f59e3d', charcMat);
        addAnalogDial(dash, [0.26, -0.06, 0.001], 0.048, 'ALT', '#38bdf8', charcMat);
        addAnalogDial(dash, [0.40, 0.0, 0.001], 0.052, 'TRQ', '#f59e3d', charcMat);

        // Sporty swept center throttle & avionics console
        addCenterPedestal(dash, {
          pos: [0.08, -0.47, 0.03],
          rotX: -0.22,
          width: 0.36,
          height: 0.50,
          depth: 0.34,
          bodyMat: charcMat,
          accentColor: 0xf59e3d,
          switchColor: 0xf59e3d,
          switches: 7
        });
        g.add(dash);

        // Sweeping Cel-Shaded Orange Canopy Arch & Overhead Console
        addPillar(g, [-0.76, -0.04, 2.94], [-0.62, 1.46, 2.14], 0.038, orangeMat, 6, 0.008);
        addPillar(g, [0.76, -0.04, 2.94], [0.62, 1.46, 2.14], 0.038, orangeMat, 6, 0.008);
        addPillar(g, [-0.76, -0.04, 1.84], [-0.64, 1.46, 1.56], 0.038, orangeMat, 6, 0.008);
        addPillar(g, [0.76, -0.04, 1.84], [0.64, 1.46, 1.56], 0.038, orangeMat, 6, 0.008);
        addPillar(g, [-0.62, 1.46, 2.14], [0.62, 1.46, 2.14], 0.040, orangeMat, 6, 0.008);
        addBox(g, 0.40, 0.10, 0.64, [0, 1.48, 1.88], hoodMat, { ink: 0.007 });

        // Animated Controls & Racing-Bolstered Co-Pilot Seat
        const cyclic = addCyclicStick(g, [-0.42, -0.08, 2.20], 1.12, 'modern', 0xf59e3d);
        const coll = addCollective(g, [-0.04, 0.04, 1.70], 1.06, 0xf59e3d);
        const pedals = addRudderPedals(g, [-0.42, -0.08, 2.74], 0.34, 1.06);
        addCopilotSeat(g, [0.42, 0.10, 1.62], 1.08, 0x1e2530, 0xf59e3d);

        g.userData.animCyclic = cyclic;
        g.userData.animColl = coll;
        g.userData.animPedals = pedals;
      }
    },

    // ========================================================================
    // 7. GULL (gull) — HAL ALH Dhruv Modern Twin-Turbine Glass Cockpit
    //    - Wide sculpted dark-slate composite glareshield w/ sky-blue accent
    //    - Center twin-turbine engine-tape column splitting dual 4:5 MFDs
    //    - Dual-post sloped canopy frame + overhead turbine fire/switch panel
    // ========================================================================
    gull: {
      eye: [-0.46, 0.88, 3.35],
      fov: 76,
      hide: (mesh) => {
        const nm = (mesh.name || '').toLowerCase();
        return nm === 'glass' || nm.includes('window') || Boolean(mesh.material && mesh.material.transparent);
      },
      cuts: [{ min: [-1.55, -0.85, 1.75], max: [1.55, 2.35, 5.95] }],
      build: (g, heli, mgr) => {
        const slateMat = toonMat(0x1e293b);
        const browMat = toonMat(0x0f172a);
        const trimMat = toonMat(0x38bdf8);
        const panelMat = toonMat(0x273449);

        // Wide lower chin/floor viewport for clean longline visibility
        addFloorWindow(g, [0, -0.22, 4.05], [1.46, 0.012, 1.06], 0x1e293b, mgr.floorGlassMat);
        addBox(g, 0.16, 0.12, 1.78, [-0.82, -0.14, 3.78], slateMat, { ink: 0.007 });
        addBox(g, 0.16, 0.12, 1.78, [0.82, -0.14, 3.78], slateMat, { ink: 0.007 });

        // Wide HAL Dhruv contoured composite glareshield & glass instrument bay
        const dash = new THREE.Group();
        dash.position.set(-0.04, 0.56, 4.10);
        dash.rotation.set(0.11, 0.04, 0);

        const brow = new THREE.Shape();
        brow.moveTo(-0.66, -0.20);
        brow.lineTo(0.66, -0.20);
        brow.lineTo(0.70, 0.08);
        brow.lineTo(0.56, 0.21);
        brow.lineTo(-0.56, 0.21);
        brow.lineTo(-0.70, 0.08);
        brow.closePath();
        addExtrude(dash, brow, 0.26, [0, 0, 0.02], panelMat, { bevelSize: 0.014, ink: 0.007 });

        // Padded dark-navy composite glare-shield lip + sky-blue accent molding
        addBox(dash, 1.38, 0.055, 0.34, [0, 0.225, 0.12], browMat, { ink: 0.006 });
        addBox(dash, 1.32, 0.018, 0.03, [0, 0.195, -0.005], trimMat, { ink: 0.003 });

        // Annunciator bar + Dual 4:5 portrait MFDs split by twin-turbine engine tape column!
        const ann = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.042), new THREE.MeshBasicMaterial({ map: getAnnunTex() }));
        ann.position.set(-0.14, 0.158, 0.001);
        ann.rotation.y = Math.PI;
        dash.add(ann);

        const engCol = new THREE.Mesh(new THREE.PlaneGeometry(0.115, 0.23), new THREE.MeshBasicMaterial({ map: getEngTapeTex() }));
        engCol.position.set(-0.14, -0.01, 0.001);
        engCol.rotation.y = Math.PI;
        dash.add(engCol);

        addSingleMfd(dash, heli.cockpitGpsTex, { pos: [0.06, -0.01, -0.001], scrH: 0.23, bezelPad: 0.014, bezelColor: 0x0b111c });
        addSingleMfd(dash, heli.cockpitFuelTex, { pos: [-0.34, -0.01, -0.001], scrH: 0.23, bezelPad: 0.014, bezelColor: 0x0b111c });
        addAnalogDial(dash, [0.34, 0.055, 0.001], 0.048, 'ASI', '#38bdf8', browMat);
        addAnalogDial(dash, [0.34, -0.06, 0.001], 0.048, 'ALT', '#38bdf8', browMat);
        addAnalogDial(dash, [0.50, 0.0, 0.001], 0.052, 'TRQ', '#22c55e', browMat);

        // Center twin-turbine avionics & radio pedestal
        addCenterPedestal(dash, {
          pos: [0.06, -0.49, 0.05],
          rotX: -0.20,
          width: 0.38,
          height: 0.52,
          depth: 0.36,
          bodyMat: slateMat,
          accentColor: 0x38bdf8,
          switchColor: 0x38bdf8,
          switches: 8
        });
        g.add(dash);

        // Sloped ALH Dhruv canopy pillars, slim center windscreen divider & overhead turbine console
        addPillar(g, [-0.82, -0.08, 4.58], [-0.68, 1.46, 3.72], 0.040, slateMat, 6, 0.008);
        addPillar(g, [0.82, -0.08, 4.58], [0.68, 1.46, 3.72], 0.040, slateMat, 6, 0.008);
        addPillar(g, [0.0, 0.76, 4.44], [0.0, 1.46, 3.72], 0.022, browMat, 6, 0.006);
        addPillar(g, [-0.82, -0.08, 3.40], [-0.70, 1.46, 3.12], 0.038, slateMat, 6, 0.008);
        addPillar(g, [0.82, -0.08, 3.40], [0.70, 1.46, 3.12], 0.038, slateMat, 6, 0.008);
        addPillar(g, [-0.68, 1.46, 3.72], [0.68, 1.46, 3.72], 0.042, slateMat, 6, 0.008);
        addBox(g, 0.44, 0.10, 0.66, [0, 1.48, 3.44], browMat, { ink: 0.007 });

        // Live-Animated Cyclic, Collective, Rudder Pedals & Co-Pilot Seat
        const cyclic = addCyclicStick(g, [-0.46, -0.14, 3.76], 1.12, 'modern', 0x38bdf8);
        const coll = addCollective(g, [-0.05, -0.02, 3.26], 1.06, 0x38bdf8);
        const pedals = addRudderPedals(g, [-0.46, -0.14, 4.30], 0.34, 1.06);
        addCopilotSeat(g, [0.46, 0.04, 3.18], 1.10, 0x1e293b, 0x38bdf8);

        g.userData.animCyclic = cyclic;
        g.userData.animColl = coll;
        g.userData.animPedals = pedals;
      }
    },

    // ========================================================================
    // 8. BLUE JAY (bluejay) — Bell 47G Vintage Goldfish-Bowl Bubble Cockpit
    //    - Ultra-open panoramic 270° bubble view with slim overhead tubular bow
    //    - Compact vintage center pedestal console (4 classic analog dials +
    //      dual 4:5 portrait MFDs) leaving massive downward/side visibility
    //    - Curved vintage gooseneck cyclic, tubular pedals & canvas bench seat
    // ========================================================================
    bluejay: {
      eye: [-0.34, 0.44, 0.72],
      fov: 80,
      hide: (mesh) => {
        const nm = (mesh.name || '').toLowerCase();
        return nm === 'glass' || nm.includes('window') || Boolean(mesh.material && mesh.material.transparent);
      },
      cuts: [{ min: [-1.15, -0.95, -0.35], max: [1.15, 1.35, 2.45] }],
      build: (g, heli, mgr) => {
        const steelMat = toonMat(0x283240);
        const consoleMat = toonMat(0x161d26);
        const jayMat = toonMat(0x1d63b8);
        const brassMat = toonMat(0xd97706);

        // Expansive panoramic goldfish-bowl floor/chin glass (best downward hook view!)
        addFloorWindow(g, [0, -0.58, 1.36], [1.24, 0.010, 1.02], 0x283240, mgr.floorGlassMat);
        // Slim lower tubular steel chin rails framing the bubble floor
        addPillar(g, [-0.66, -0.54, 0.65], [-0.54, -0.54, 1.82], 0.022, steelMat, 8, 0.005);
        addPillar(g, [0.66, -0.54, 0.65], [0.54, -0.54, 1.82], 0.022, steelMat, 8, 0.005);
        addPillar(g, [-0.54, -0.54, 1.82], [0.54, -0.54, 1.82], 0.024, jayMat, 8, 0.005);

        // Compact Bell 47G Vintage Center Pedestal Instrument Pod (low profile -> huge bubble visibility!)
        const pod = new THREE.Group();
        pod.position.set(-0.04, -0.02, 1.48);
        pod.rotation.set(0.18, 0.14, 0);

        const podShape = new THREE.Shape();
        podShape.moveTo(-0.30, -0.22);
        podShape.lineTo(0.30, -0.22);
        podShape.lineTo(0.32, 0.14);
        podShape.lineTo(0.22, 0.24);
        podShape.lineTo(-0.22, 0.24);
        podShape.lineTo(-0.32, 0.14);
        podShape.closePath();
        addExtrude(pod, podShape, 0.20, [0, 0, 0.02], consoleMat, { bevelSize: 0.012, ink: 0.006 });

        // Vintage aluminum top bezel cap + annunciator strip
        addBox(pod, 0.56, 0.028, 0.22, [0, 0.245, 0.10], steelMat, { ink: 0.005 });
        const ann = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.036), new THREE.MeshBasicMaterial({ map: getAnnunTex() }));
        ann.position.set(0, 0.185, 0.001);
        ann.rotation.y = Math.PI;
        pod.add(ann);

        // Compact Dual 4:5 Portrait MFDs + Vintage Analog Dials
        addSingleMfd(pod, heli.cockpitGpsTex, { pos: [0.115, 0.025, -0.001], scrH: 0.195, bezelPad: 0.011, bezelColor: 0x0b1017 });
        addSingleMfd(pod, heli.cockpitFuelTex, { pos: [-0.115, 0.025, -0.001], scrH: 0.195, bezelPad: 0.011, bezelColor: 0x0b1017 });
        addAnalogDial(pod, [0.18, -0.145, 0.001], 0.044, 'ASI', '#60a5fa', steelMat);
        addAnalogDial(pod, [0.06, -0.145, 0.001], 0.044, 'ALT', '#60a5fa', steelMat);
        addAnalogDial(pod, [-0.06, -0.145, 0.001], 0.044, 'TRQ', '#22c55e', steelMat);
        addAnalogDial(pod, [-0.18, -0.145, 0.001], 0.044, 'RPM', '#f59e0b', steelMat);

        // Slim tubular pedestal support leg down to the floor + vintage toggle switch box
        addBox(pod, 0.24, 0.36, 0.18, [0, -0.39, 0.06], steelMat, { ink: 0.005 });
        addBox(pod, 0.26, 0.024, 0.03, [0, -0.23, -0.005], jayMat, { ink: 0.003 });
        g.add(pod);

        // Iconic slim Bell 47G overhead bubble hoop & hanging vintage spherical wet compass (zero bulky pillars!)
        addPillar(g, [-0.66, -0.54, 0.65], [-0.56, 0.96, 0.72], 0.022, jayMat, 8, 0.005);
        addPillar(g, [0.66, -0.54, 0.65], [0.56, 0.96, 0.72], 0.022, jayMat, 8, 0.005);
        addPillar(g, [-0.56, 0.96, 0.72], [0.56, 0.96, 0.72], 0.024, steelMat, 8, 0.005);
        addPillar(g, [0.0, 0.96, 0.72], [0.0, 0.86, 1.38], 0.016, steelMat, 8, 0.004);
        // Hanging wet compass on overhead tube
        const comp = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), consoleMat);
        comp.position.set(0.0, 0.80, 1.38);
        g.add(comp);
        addBox(g, 0.03, 0.05, 0.03, [0.0, 0.84, 1.38], brassMat, { ink: 0.003 });

        // Vintage Gooseneck Cyclic, Collective, Exposed Rudder Pedals & Co-Pilot Bench Seat
        const cyclic = addCyclicStick(g, [-0.34, -0.54, 1.16], 1.02, 'curved', 0x1d63b8);
        const coll = addCollective(g, [-0.02, -0.44, 0.76], 0.96, 0x1d63b8);
        const pedals = addRudderPedals(g, [-0.34, -0.54, 1.66], 0.30, 0.96);
        addCopilotSeat(g, [0.34, -0.34, 0.68], 0.96, 0x2a3441, 0x1d63b8);

        g.userData.animCyclic = cyclic;
        g.userData.animColl = coll;
        g.userData.animPedals = pedals;
      }
    },

    // ========================================================================
    // 9. PALADIN (paladin) — Sikorsky SH-60B Seahawk Tactical Glass Cockpit
    //    - Wide armored dark-charcoal naval glareshield with amber-gold accent
    //    - Dual 4:5 portrait tactical MFDs + twin GE T700 engine-tape column
    //    - Wide center sonar/avionics pedestal, sloped Seahawk twin-windscreen
    //      center post & overhead T700 power-quadrant console
    // ========================================================================
    paladin: {
      eye: [-0.48, 0.72, 2.72],
      fov: 76,
      hide: (mesh) => {
        const nm = (mesh.name || '').toLowerCase();
        return nm === 'glass' || nm.includes('window') || Boolean(mesh.material && mesh.material.transparent);
      },
      cuts: [{ min: [-1.55, -0.95, 1.25], max: [1.55, 2.30, 5.85] }],
      build: (g, heli, mgr) => {
        const armorMat = toonMat(0x18202c);
        const browMat = toonMat(0x0c1118);
        const panelMat = toonMat(0x243040);
        const amberMat = toonMat(0xf59e0b);

        // Lower Seahawk chin-bubble floor viewport for crisp longline sightlines
        addFloorWindow(g, [0, -0.34, 3.42], [1.52, 0.012, 1.08], 0x18202c, mgr.floorGlassMat);
        addBox(g, 0.16, 0.12, 1.82, [-0.84, -0.26, 3.16], armorMat, { ink: 0.007 });
        addBox(g, 0.16, 0.12, 1.82, [0.84, -0.26, 3.16], armorMat, { ink: 0.007 });

        // Wide angular SH-60B Seahawk tactical glareshield & dual-MFD bay
        const dash = new THREE.Group();
        dash.position.set(-0.04, 0.42, 3.48);
        dash.rotation.set(0.10, 0.03, 0);

        const brow = new THREE.Shape();
        brow.moveTo(-0.70, -0.22);
        brow.lineTo(0.70, -0.22);
        brow.lineTo(0.74, 0.08);
        brow.lineTo(0.60, 0.22);
        brow.lineTo(-0.60, 0.22);
        brow.lineTo(-0.74, 0.08);
        brow.closePath();
        addExtrude(dash, brow, 0.28, [0, 0, 0.02], panelMat, { bevelSize: 0.014, ink: 0.007 });

        // Padded dark armored glare-shield hood + amber tactical caution strip
        addBox(dash, 1.44, 0.058, 0.36, [0, 0.235, 0.13], browMat, { ink: 0.006 });
        addBox(dash, 1.36, 0.018, 0.03, [0, 0.205, -0.005], amberMat, { ink: 0.003 });

        // Master caution annunciator + Twin GE T700 engine tape + Dual 4:5 portrait MFDs
        const ann = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.042), new THREE.MeshBasicMaterial({ map: getAnnunTex() }));
        ann.position.set(-0.14, 0.166, 0.001);
        ann.rotation.y = Math.PI;
        dash.add(ann);

        const engCol = new THREE.Mesh(new THREE.PlaneGeometry(0.115, 0.23), new THREE.MeshBasicMaterial({ map: getEngTapeTex() }));
        engCol.position.set(-0.14, -0.01, 0.001);
        engCol.rotation.y = Math.PI;
        dash.add(engCol);

        addSingleMfd(dash, heli.cockpitGpsTex, { pos: [0.06, -0.01, -0.001], scrH: 0.23, bezelPad: 0.014, bezelColor: 0x090e16 });
        addSingleMfd(dash, heli.cockpitFuelTex, { pos: [-0.34, -0.01, -0.001], scrH: 0.23, bezelPad: 0.014, bezelColor: 0x090e16 });
        addAnalogDial(dash, [0.35, 0.058, 0.001], 0.048, 'ASI', '#f59e0b', browMat);
        addAnalogDial(dash, [0.35, -0.062, 0.001], 0.048, 'RAD', '#f59e0b', browMat);
        addAnalogDial(dash, [0.52, 0.0, 0.001], 0.054, 'TRQ', '#22c55e', browMat);

        // Wide center naval avionics / comms pedestal
        addCenterPedestal(dash, {
          pos: [0.06, -0.50, 0.06],
          rotX: -0.22,
          width: 0.42,
          height: 0.54,
          depth: 0.38,
          bodyMat: armorMat,
          accentColor: 0xf59e0b,
          switchColor: 0xf59e0b,
          switches: 10
        });
        g.add(dash);

        // Iconic sloped Sikorsky SH-60B canopy posts, center post & overhead T700 power quadrant
        addPillar(g, [-0.84, -0.20, 3.96], [-0.70, 1.34, 3.10], 0.044, armorMat, 6, 0.008);
        addPillar(g, [0.84, -0.20, 3.96], [0.70, 1.34, 3.10], 0.044, armorMat, 6, 0.008);
        addPillar(g, [0.0, 0.64, 3.84], [0.0, 1.34, 3.10], 0.026, browMat, 6, 0.006);
        addPillar(g, [-0.84, -0.20, 2.78], [-0.72, 1.34, 2.50], 0.042, armorMat, 6, 0.008);
        addPillar(g, [0.84, -0.20, 2.78], [0.72, 1.34, 2.50], 0.042, armorMat, 6, 0.008);
        addPillar(g, [-0.70, 1.34, 3.10], [0.70, 1.34, 3.10], 0.044, armorMat, 6, 0.008);
        addBox(g, 0.48, 0.11, 0.70, [0, 1.36, 2.82], browMat, { ink: 0.007 });

        // Live-Animated Cyclic, Collective, Rudder Pedals & Armored Co-Pilot Seat
        const cyclic = addCyclicStick(g, [-0.48, -0.26, 3.14], 1.14, 'modern', 0xf59e0b);
        const coll = addCollective(g, [-0.06, -0.14, 2.64], 1.08, 0xf59e0b);
        const pedals = addRudderPedals(g, [-0.48, -0.26, 3.68], 0.34, 1.08);
        addCopilotSeat(g, [0.48, -0.08, 2.56], 1.12, 0x18202c, 0xf59e0b);

        g.userData.animCyclic = cyclic;
        g.userData.animColl = coll;
        g.userData.animPedals = pedals;
      }
    },

    // ========================================================================
    // 10. ALBATROSS (albatross) — Airbus AS365 Dauphin Panoramic Glass Cockpit
    //    - Sleek curved European slate-charcoal glareshield with cyan accent
    //    - Dual 4:5 portrait GPS & Fuel MFDs + twin Arriel 2C engine tape
    //    - Sloped aerodynamic Dauphin panoramic windscreen & chin viewport
    // ========================================================================
    albatross: {
      eye: [-0.38, 0.36, 2.18],
      fov: 76,
      hide: (mesh) => {
        const nm = (mesh.name || '').toLowerCase();
        return nm === 'glass' || nm.includes('window') || Boolean(mesh.material && mesh.material.transparent);
      },
      cuts: [{ min: [-1.18, -0.88, 0.80], max: [1.18, 1.48, 4.45] }],
      build: (g, heli, mgr) => {
        const cabinMat = toonMat(0x1e293b);
        const browMat = toonMat(0x0f172a);
        const panelMat = toonMat(0x2b394d);
        const cyanMat = toonMat(0x38bdf8);

        // Dauphin chin viewport floor glass for clear vertical longline sightlines
        addFloorWindow(g, [0, -0.52, 2.86], [1.28, 0.012, 0.96], 0x1e293b, mgr.floorGlassMat);
        addBox(g, 0.14, 0.10, 1.56, [-0.72, -0.44, 2.60], cabinMat, { ink: 0.007 });
        addBox(g, 0.14, 0.10, 1.56, [0.72, -0.44, 2.60], cabinMat, { ink: 0.007 });

        // Sleek curved Dauphin twin-engine glass-cockpit instrument console
        const dash = new THREE.Group();
        dash.position.set(-0.02, 0.10, 2.94);
        dash.rotation.set(0.11, 0.02, 0);

        const brow = new THREE.Shape();
        brow.moveTo(-0.62, -0.20);
        brow.lineTo(0.62, -0.20);
        brow.lineTo(0.66, 0.08);
        brow.lineTo(0.50, 0.21);
        brow.lineTo(-0.50, 0.21);
        brow.lineTo(-0.66, 0.08);
        brow.closePath();
        addExtrude(dash, brow, 0.26, [0, 0, 0.02], panelMat, { bevelSize: 0.014, ink: 0.007 });

        addBox(dash, 1.28, 0.052, 0.34, [0, 0.225, 0.12], browMat, { ink: 0.006 });
        addBox(dash, 1.20, 0.016, 0.028, [0, 0.195, -0.004], cyanMat, { ink: 0.003 });

        const ann = new THREE.Mesh(new THREE.PlaneGeometry(0.50, 0.040), new THREE.MeshBasicMaterial({ map: getAnnunTex() }));
        ann.position.set(-0.10, 0.158, 0.001);
        ann.rotation.y = Math.PI;
        dash.add(ann);

        const engCol = new THREE.Mesh(new THREE.PlaneGeometry(0.105, 0.215), new THREE.MeshBasicMaterial({ map: getEngTapeTex() }));
        engCol.position.set(-0.10, -0.01, 0.001);
        engCol.rotation.y = Math.PI;
        dash.add(engCol);

        addSingleMfd(dash, heli.cockpitGpsTex, { pos: [0.09, -0.01, -0.001], scrH: 0.215, bezelPad: 0.013, bezelColor: 0x090e16 });
        addSingleMfd(dash, heli.cockpitFuelTex, { pos: [-0.29, -0.01, -0.001], scrH: 0.215, bezelPad: 0.013, bezelColor: 0x090e16 });
        addAnalogDial(dash, [0.34, 0.055, 0.001], 0.044, 'ASI', '#38bdf8', browMat);
        addAnalogDial(dash, [0.34, -0.058, 0.001], 0.044, 'ALT', '#38bdf8', browMat);
        addAnalogDial(dash, [0.49, 0.0, 0.001], 0.050, 'TRQ', '#22c55e', browMat);

        addCenterPedestal(dash, {
          pos: [0.04, -0.46, 0.05],
          rotX: -0.22,
          width: 0.36,
          height: 0.48,
          depth: 0.34,
          bodyMat: cabinMat,
          accentColor: 0x38bdf8,
          switchColor: 0x38bdf8,
          switches: 8
        });
        g.add(dash);

        // Sloped Dauphin panoramic windshield posts & overhead twin-Arriel console
        addPillar(g, [-0.72, -0.36, 3.36], [-0.58, 0.96, 2.52], 0.038, cabinMat, 6, 0.007);
        addPillar(g, [0.72, -0.36, 3.36], [0.58, 0.96, 2.52], 0.038, cabinMat, 6, 0.007);
        addPillar(g, [0.0, 0.32, 3.24], [0.0, 0.96, 2.52], 0.022, browMat, 6, 0.005);
        addPillar(g, [-0.72, -0.36, 2.26], [-0.60, 0.96, 2.02], 0.036, cabinMat, 6, 0.007);
        addPillar(g, [0.72, -0.36, 2.26], [0.60, 0.96, 2.02], 0.036, cabinMat, 6, 0.007);
        addPillar(g, [-0.58, 0.96, 2.52], [0.58, 0.96, 2.52], 0.038, cabinMat, 6, 0.007);
        addBox(g, 0.40, 0.095, 0.62, [0, 0.98, 2.26], browMat, { ink: 0.006 });

        const cyclic = addCyclicStick(g, [-0.38, -0.46, 2.58], 1.04, 'modern', 0x38bdf8);
        const coll = addCollective(g, [-0.04, -0.36, 2.12], 1.00, 0x38bdf8);
        const pedals = addRudderPedals(g, [-0.38, -0.46, 3.10], 0.30, 1.00);
        addCopilotSeat(g, [0.38, -0.30, 2.04], 1.02, 0x1e293b, 0x38bdf8);

        g.userData.animCyclic = cyclic;
        g.userData.animColl = coll;
        g.userData.animPedals = pedals;
      }
    },

    // ========================================================================
    // 11. PANTHER (panther) — Sud-Aviation SA342 Gazelle Panoramic Bubble Cockpit
    //    - Compact French scout center instrument stack with emerald-lime accent
    //    - Wide unobstructed wrap-around bubble canopy & floor chin viewport
    //    - Dual 4:5 portrait GPS & Fuel MFDs + Astazou turbine gauges
    // ========================================================================
    panther: {
      eye: [-0.30, 0.14, 1.56],
      fov: 78,
      hide: (mesh) => {
        const nm = (mesh.name || '').toLowerCase();
        return nm === 'glass' || nm.includes('window') || Boolean(mesh.material && mesh.material.transparent);
      },
      cuts: [{ min: [-0.96, -0.88, 0.40], max: [0.96, 1.10, 3.20] }],
      build: (g, heli, mgr) => {
        const scoutMat = toonMat(0x1a2220);
        const browMat = toonMat(0x0d1210);
        const panelMat = toonMat(0x283330);
        const limeMat = toonMat(0x84cc16);

        // Panoramic Gazelle lower nose bubble floor glass
        addFloorWindow(g, [0, -0.60, 2.18], [1.06, 0.012, 0.86], 0x1a2220, mgr.floorGlassMat);
        addBox(g, 0.12, 0.09, 1.32, [-0.58, -0.54, 1.94], scoutMat, { ink: 0.006 });
        addBox(g, 0.12, 0.09, 1.32, [0.58, -0.54, 1.94], scoutMat, { ink: 0.006 });

        // Compact central Gazelle tactical instrument console (leaves huge peripheral visibility!)
        const dash = new THREE.Group();
        dash.position.set(-0.02, -0.10, 2.24);
        dash.rotation.set(0.12, 0.02, 0);

        const brow = new THREE.Shape();
        brow.moveTo(-0.50, -0.18);
        brow.lineTo(0.50, -0.18);
        brow.lineTo(0.54, 0.06);
        brow.lineTo(0.40, 0.18);
        brow.lineTo(-0.40, 0.18);
        brow.lineTo(-0.54, 0.06);
        brow.closePath();
        addExtrude(dash, brow, 0.22, [0, 0, 0.02], panelMat, { bevelSize: 0.012, ink: 0.006 });

        addBox(dash, 1.04, 0.044, 0.28, [0, 0.195, 0.10], browMat, { ink: 0.005 });
        addBox(dash, 0.96, 0.014, 0.024, [0, 0.168, -0.004], limeMat, { ink: 0.003 });

        const ann = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.036), new THREE.MeshBasicMaterial({ map: getAnnunTex() }));
        ann.position.set(-0.06, 0.136, 0.001);
        ann.rotation.y = Math.PI;
        dash.add(ann);

        const engCol = new THREE.Mesh(new THREE.PlaneGeometry(0.090, 0.190), new THREE.MeshBasicMaterial({ map: getEngTapeTex() }));
        engCol.position.set(-0.06, -0.01, 0.001);
        engCol.rotation.y = Math.PI;
        dash.add(engCol);

        addSingleMfd(dash, heli.cockpitGpsTex, { pos: [0.11, -0.01, -0.001], scrH: 0.190, bezelPad: 0.012, bezelColor: 0x090e10 });
        addSingleMfd(dash, heli.cockpitFuelTex, { pos: [-0.23, -0.01, -0.001], scrH: 0.190, bezelPad: 0.012, bezelColor: 0x090e10 });
        addAnalogDial(dash, [0.34, 0.045, 0.001], 0.040, 'ASI', '#84cc16', browMat);
        addAnalogDial(dash, [0.34, -0.052, 0.001], 0.040, 'TRQ', '#f59e0b', browMat);

        addCenterPedestal(dash, {
          pos: [0.02, -0.40, 0.04],
          rotX: -0.22,
          width: 0.30,
          height: 0.42,
          depth: 0.28,
          bodyMat: scoutMat,
          accentColor: 0x84cc16,
          switchColor: 0x84cc16,
          switches: 6
        });
        g.add(dash);

        // Slim Gazelle bubble-canopy arches
        addPillar(g, [-0.62, -0.46, 2.62], [-0.46, 0.68, 1.84], 0.026, scoutMat, 6, 0.006);
        addPillar(g, [0.62, -0.46, 2.62], [0.46, 0.68, 1.84], 0.026, scoutMat, 6, 0.006);
        addPillar(g, [-0.62, -0.46, 1.62], [-0.48, 0.68, 1.44], 0.026, scoutMat, 6, 0.006);
        addPillar(g, [0.62, -0.46, 1.62], [0.48, 0.68, 1.44], 0.026, scoutMat, 6, 0.006);
        addPillar(g, [-0.46, 0.68, 1.84], [0.46, 0.68, 1.84], 0.028, scoutMat, 6, 0.006);
        addBox(g, 0.32, 0.075, 0.48, [0, 0.70, 1.64], browMat, { ink: 0.005 });

        const cyclic = addCyclicStick(g, [-0.30, -0.54, 1.94], 0.94, 'modern', 0x84cc16);
        const coll = addCollective(g, [-0.03, -0.44, 1.54], 0.90, 0x84cc16);
        const pedals = addRudderPedals(g, [-0.30, -0.54, 2.40], 0.26, 0.92);
        addCopilotSeat(g, [0.30, -0.38, 1.46], 0.92, 0x1a2220, 0x84cc16);

        g.userData.animCyclic = cyclic;
        g.userData.animColl = coll;
        g.userData.animPedals = pedals;
      }
    },

    // ========================================================================
    // 12. SPARK (spark) — Jetson ONE Open-Air Electric eVTOL Sports Cockpit
    //    - Ultra-open futuristic motorsport exo-cage with unobstructed 360 view
    //    - Compact carbon-fiber central eVTOL telemetry pod & electric-cyan trim
    //    - Dual 4:5 portrait GPS & Electric Power MFDs + racing joystick
    // ========================================================================
    spark: {
      eye: [0.0, 0.08, 0.32],
      fov: 80,
      hide: (mesh) => {
        const n = (mesh.name || '').toLowerCase();
        return n.includes('spark_pilot') || n.includes('pilot');
      },
      cuts: [{ min: [-0.62, -0.78, -0.10], max: [0.62, 0.58, 1.55] }],
      build: (g, heli, mgr) => {
        const carbonMat = toonMat(0x14171f);
        const browMat = toonMat(0x0a0d12);
        const cyanMat = toonMat(0x22d3ee);

        // Compact floating eVTOL carbon center dash pod
        const dash = new THREE.Group();
        dash.position.set(0.0, -0.22, 1.18);
        dash.rotation.set(0.22, 0.0, 0);

        addBox(dash, 0.74, 0.28, 0.14, [0, 0, 0.02], carbonMat, { ink: 0.006 });
        addBox(dash, 0.76, 0.032, 0.18, [0, 0.155, 0.04], browMat, { ink: 0.005 });
        addBox(dash, 0.70, 0.014, 0.022, [0, 0.132, -0.042], cyanMat, { ink: 0.003 });

        addSingleMfd(dash, heli.cockpitGpsTex, { pos: [0.16, -0.01, -0.052], scrH: 0.185, bezelPad: 0.011, bezelColor: 0x060a10 });
        addSingleMfd(dash, heli.cockpitFuelTex, { pos: [-0.16, -0.01, -0.052], scrH: 0.185, bezelPad: 0.011, bezelColor: 0x060a10 });
        g.add(dash);

        // Side-mounted eVTOL fighter joystick (right) & electric power throttle (left)
        const cyclic = addCyclicStick(g, [-0.36, -0.52, 0.78], 0.82, 'modern', 0x22d3ee);
        const coll = addCollective(g, [0.36, -0.48, 0.62], 0.80, 0x22d3ee);
        const pedals = addRudderPedals(g, [0.0, -0.58, 1.24], 0.28, 0.82);

        g.userData.animCyclic = cyclic;
        g.userData.animColl = coll;
        g.userData.animPedals = pedals;
      }
    }
  };

  class CockpitManager {
    constructor(heli) {
      this.heli = heli;
      this.active = false;
      this.appliedKey = null;
      this.appliedModel = null;
      this.glassMat = makeClearGlass();
      this.floorGlassMat = makeFloorGlass();
      this.extras = {};
      this.cutUniforms = {};
      this.swapped = [];
      this.hidden = [];
      // Smoothed live control positions for silky cockpit animation
      this._smPitch = 0;
      this._smRoll = 0;
      this._smYaw = 0;
      this._smColl = 0.18;
    }

    has(modelId) {
      return Boolean(CONFIGS[modelId]);
    }

    config(modelId) {
      return CONFIGS[modelId] || null;
    }

    getEyeWorld(out) {
      const cfg = CONFIGS[this.heli.modelId];
      if (!cfg) return null;
      this.heli.root.updateMatrixWorld(true);
      this.heli.bodyTiltGroup.updateWorldMatrix(true, false);
      return out.set(cfg.eye[0], cfg.eye[1], cfg.eye[2]).applyMatrix4(this.heli.bodyTiltGroup.matrixWorld);
    }

    _modelKey(id) {
      const grp = this.heli.models[id] && this.heli.models[id].group;
      if (!grp) return id;
      const last = grp.children[grp.children.length - 1];
      return id + ':' + grp.children.length + ':' + (last ? last.uuid : '');
    }

    _getCutUniforms(id, cfg) {
      if (this.cutUniforms[id]) return this.cutUniforms[id];
      const mins = [];
      const maxs = [];
      for (let i = 0; i < MAX_CUTS; i++) {
        const c = cfg.cuts && cfg.cuts[i];
        mins.push(c ? new THREE.Vector3(...c.min) : new THREE.Vector3());
        maxs.push(c ? new THREE.Vector3(...c.max) : new THREE.Vector3());
      }
      const u = {
        uCkInv: { value: new THREE.Matrix4() },
        uCkMin: { value: mins },
        uCkMax: { value: maxs },
        uCkCount: { value: cfg.cuts ? Math.min(MAX_CUTS, cfg.cuts.length) : 0 }
      };
      this.cutUniforms[id] = u;
      return u;
    }

    _buildExtras(id, cfg) {
      if (this.extras[id]) return this.extras[id];
      const g = new THREE.Group();
      g.name = 'cockpitExtras_' + id;
      g.userData._isCockpitInterior = true;
      if (typeof cfg.build === 'function') cfg.build(g, this.heli, this);
      g.traverse((o) => {
        o.userData._isCockpitInterior = true;
        o.userData._noCelOutline = true;
      });
      g.visible = false;
      this.heli.bodyTiltGroup.add(g);
      this.extras[id] = g;
      return g;
    }

    _hideAllExtras(exceptId = null) {
      for (const k of Object.keys(this.extras)) {
        if (this.extras[k]) this.extras[k].visible = k === exceptId;
      }
    }

    _apply(id) {
      const cfg = CONFIGS[id];
      const grp = this.heli.models[id].group;
      const cutU = cfg.cuts && cfg.cuts.length ? this._getCutUniforms(id, cfg) : null;
      const cutCache = new Map();
      grp.traverse((obj) => {
        if (obj.userData && obj.userData._isCockpitInterior) return;
        if (obj.userData && obj.userData._isCelOutline) {
          if (obj.visible) {
            obj.visible = false;
            this.hidden.push(obj);
          }
          return;
        }
        if (!obj.isMesh || !obj.material) return;
        if (obj === this.heli.rotorBlurDisc || obj.name === '__menuBlurDisc') return;
        if (cfg.hide && cfg.hide(obj)) {
          if (obj.visible) {
            obj.visible = false;
            this.hidden.push(obj);
          }
          return;
        }
        // Hide exterior model glass/transparent window meshes in Cockpit View ONLY so there is
        // zero multi-layer glare, zero fog-haze, and 100% crystal-clear visibility (restored automatically on exit!)
        const hasTransparentMat = Array.isArray(obj.material)
          ? obj.material.some((m) => m && m.transparent)
          : Boolean(obj.material.transparent);
        if ((cfg.isGlass && cfg.isGlass(obj)) || hasTransparentMat) {
          if (obj.visible) {
            obj.visible = false;
            this.hidden.push(obj);
          }
          return;
        }
        if (cutU) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          const repl = mats.map((m) => {
            if (!m || m.isLineBasicMaterial || m.transparent) return m;
            if (!cutCache.has(m)) cutCache.set(m, makeCutMaterial(m, cutU));
            return cutCache.get(m);
          });
          this.swapped.push({ mesh: obj, orig: obj.material });
          obj.material = Array.isArray(obj.material) ? repl : repl[0];
        }
      });
      this.appliedModel = id;
      this.appliedKey = this._modelKey(id);
    }

    _restore() {
      for (const s of this.swapped) s.mesh.material = s.orig;
      for (const o of this.hidden) o.visible = true;
      this.swapped = [];
      this.hidden = [];
      this._hideAllExtras(null);
      this.appliedModel = null;
      this.appliedKey = null;
    }

    forceRestore() {
      this._restore();
    }

    update(inCockpit) {
      const id = this.heli.modelId;
      const cfg = CONFIGS[id];
      const want = Boolean(inCockpit && cfg && !this.heli._silhouetteActive && !this.heli._hangarStatic);
      if (!want) {
        if (this.appliedModel) this._restore();
        else this._hideAllExtras(null);
        return Boolean(cfg);
      }
      if (this.appliedModel !== id || this.appliedKey !== this._modelKey(id)) {
        this._restore();
        this._apply(id);
      }
      const extras = this._buildExtras(id, cfg);
      this._hideAllExtras(id);
      extras.visible = true;

      if (this.heli.cockpitConsoleGroup) this.heli.cockpitConsoleGroup.visible = false;
      if (this.heli.seatsGroup) this.heli.seatsGroup.visible = false;
      if (this.heli.uh60CockpitGroup) this.heli.uh60CockpitGroup.visible = false;

      // Smoothly animate cyclic stick, collective lever & rudder pedals with real pilot inputs!
      const alpha = 0.22;
      this._smPitch += ((this.heli.pitchInput || 0) - this._smPitch) * alpha;
      this._smRoll += ((this.heli.rollInput || 0) - this._smRoll) * alpha;
      this._smYaw += ((this.heli.yawInput || 0) - this._smYaw) * alpha;
      const targetColl = THREE.MathUtils.clamp(
        (this.heli.collective || 0) + (this.heli.collInput || 0) * 0.14,
        0,
        1.15
      );
      this._smColl += (targetColl - this._smColl) * 0.18;

      if (extras.userData.animCyclic) {
        // Pitch forward (+1) tilts cyclic forward (+X rot); Roll right (+1) tilts cyclic right (-Z rot in heli coords)
        extras.userData.animCyclic.rotation.x = this._smPitch * 0.24;
        extras.userData.animCyclic.rotation.z = this._smRoll * 0.24;
      }
      if (extras.userData.animColl) {
        // Wide, clearly visible collective pull travel (up to ~34° as you pull full collective!)
        extras.userData.animColl.rotation.x = -this._smColl * 0.56;
      }
      if (extras.userData.animPedals) {
        const ped = extras.userData.animPedals;
        // Yaw left (+1): left pedal pushes forward (+Z), right pedal pulls back (-Z)
        const travel = this._smYaw * 0.085;
        const tilt = this._smYaw * 0.24;
        ped.left.position.z = ped.baseZ + travel;
        ped.left.rotation.x = tilt;
        ped.right.position.z = ped.baseZ - travel;
        ped.right.rotation.x = -tilt;
      }

      const u = this.cutUniforms[id];
      if (u) {
        this.heli.root.updateMatrixWorld(true);
        this.heli.bodyTiltGroup.updateWorldMatrix(true, false);
        u.uCkInv.value.copy(this.heli.bodyTiltGroup.matrixWorld).invert();
      }
      return true;
    }
  }

  window.CockpitManager = CockpitManager;
  window.COCKPIT_CONFIGS = CONFIGS;
})();
