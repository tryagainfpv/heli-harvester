(function () {
  'use strict';

  // ---------------------------------------------------------------------------
  // Indoor Aircraft Hangar (home base) - rendered as its own THREE.Scene.
  // Floor sits at y = 0, helicopter is parked at the origin.
  // ---------------------------------------------------------------------------
  // Standard (single-player) layout is 48 x 38 m. The multiplayer lobby builds a wider/deeper
  // 4-bay variant: walls move out and each corner's props move with them via region groups.
  const BX = 24; // base half width (x) used for prop layout
  const BZ = 19; // base half depth (z) used for prop layout
  let HX = BX; // active half width (set per instance before building)
  let HZ = BZ; // active half depth
  const H = 12; // wall height
  const WALL_T = 0.4;
  const SUN_DIR = new THREE.Vector3(1.0, -0.5, 0.3).normalize();
  let WINDOWS = [-12, -4, 4, 12].map((z) => ({ z, w: 4.2, y0: 3.4, y1: 8.8 }));

  function canvasTex(w, h, draw, repeat) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    draw(ctx, w, h);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 8;
    if (repeat) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeat[0], repeat[1]);
    }
    return tex;
  }

  const lam = (color, extra) => new THREE.MeshLambertMaterial(Object.assign({ color }, extra || {}));

  function box(parent, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  }

  function cyl(parent, rt, rb, h, segs, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segs), mat);
    m.position.set(x, y, z);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  }

  function placed(parent, x, z, ry) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = ry || 0;
    parent.add(g);
    return g;
  }

  // Seeded RNG so the hangar always looks the same
  function makeRng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  class HangarEnvironment {
    constructor(renderer, opts = {}) {
      this.wide = Boolean(opts.wide);
      HX = this.wide ? 38 : BX;
      HZ = this.wide ? 25 : BZ;
      WINDOWS = (this.wide ? [-15, -5, 5, 15] : [-12, -4, 4, 12]).map((z) => ({ z, w: 4.2, y0: 3.4, y1: 8.8 }));
      this.dx = HX - BX;
      this.dz = HZ - BZ;
      this.renderer = renderer;
      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x1b2430);
      this.floorY = 0;
      this.heliAnchor = new THREE.Vector3(0, 0, 0);
      // Multiplayer: 4 staggered parking bays (slot 0 = host on the left)
      this.bays = this.wide
        ? [
            { x: -20.25, z: -6.0, yaw: 0.88 },
            { x: -6.75, z: -10.0, yaw: 0.88 },
            { x: 6.75, z: -6.0, yaw: 0.88 },
            { x: 20.25, z: -10.0, yaw: 0.88 }
          ]
        : null;
      this.lineupCenter = new THREE.Vector3(0, 0, this.wide ? -8 : 0);
      this.bounds = { minX: -HX + 1.6, maxX: HX - 1.6, minZ: -HZ + 1.6, maxZ: HZ - 1.6, minY: 0.7, maxY: H - 1.2 };
      this.time = 0;
      this.rng = makeRng(20261215);
      this.M = this._makeMaterials();
      this._build();
    }

    _makeMaterials() {
      return {
        red: lam(0xdc2626),
        darkRed: lam(0x991b1b),
        blue: lam(0x2563eb),
        darkBlue: lam(0x1e3a8a),
        yellow: lam(0xeab308),
        orange: lam(0xea580c),
        teal: lam(0x0d9488),
        green: lam(0x15803d),
        steel: lam(0x64748b),
        darkSteel: lam(0x334155),
        black: lam(0x1f2937),
        silver: lam(0xcbd5e1),
        white: lam(0xf1f5f9),
        wood: lam(0x9a6b3f),
        darkWood: lam(0x6b4423),
        cardboard: lam(0xc19a6b),
        tape: lam(0xe7d3a8),
        couch: lam(0x3f5a73),
        cushion: lam(0x4f6f8c),
        rug: lam(0x7c2d12),
        rugBorder: lam(0xd6b77a),
        leaf: lam(0x2f855a),
        pot: lam(0xb45309),
        skin: lam(0xf5d0a9),
        glass: lam(0x93c5fd, { transparent: true, opacity: 0.55 }),
        glowWarm: new THREE.MeshBasicMaterial({ color: 0xfff1c9 }),
        glowGreen: new THREE.MeshBasicMaterial({ color: 0x4ade80 }),
        glowBlue: new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      };
    }

    _build() {
      this.arch = new THREE.Group();
      this.arch.name = 'hangar_architecture';
      this.props = new THREE.Group();
      this.props.name = 'hangar_props';
      this.fx = new THREE.Group();
      this.fx.name = 'hangar_fx';
      this.scene.add(this.arch, this.props, this.fx);

      // Region groups: corner / wall props shift outward with the walls in the wide variant
      const region = (x, z) => {
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        this.props.add(g);
        return g;
      };
      const dx = this.dx;
      const dz = this.dz;
      this.gNW = region(-dx, -dz);
      this.gNE = region(dx, -dz);
      this.gSW = region(-dx, dz);
      this.gSE = region(dx, dz);
      this.gE = region(dx, 0);
      this.gW = region(-dx, 0);
      this.gS = region(0, dz);
      this.gN = region(0, -dz);

      this._buildLights();
      this._buildShell();
      this._buildFloor();
      this._buildCeiling();

      this._buildLounge();
      this._buildWorkshop();
      this._buildShelvesAndStorage();
      this._buildOffice();
      this._buildMisc();

      // Shadows + game-wide cel shading (3-band toon + ink outlines) on all props
      this.props.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      if (typeof window.applyGlobalCelShading === 'function') {
        window.applyGlobalCelShading(this.arch, { outlineWidth: 0.01, minOutlineRad: 0.25, addCreases: true, creaseAngle: 32 });
        window.applyGlobalCelShading(this.props, { outlineWidth: 0.011, minOutlineRad: 0.04, addCreases: true, creaseAngle: 30 });
      }

      this._buildBeamsAndDust();
    }

    // ------------------------------------------------------------------ Lights
    _buildLights() {
      const hemi = new THREE.HemisphereLight(0xe3edf7, 0x5a4e42, 0.4);
      this.scene.add(hemi);

      // Low afternoon sun streaming through the west windows (casts window patches on the floor)
      const sun = new THREE.DirectionalLight(0xffe4b5, 1.85);
      const sunTarget = new THREE.Object3D();
      sunTarget.position.set(-4, 0, 3);
      sun.position.copy(sunTarget.position).addScaledVector(SUN_DIR, this.wide ? -60 : -46);
      sun.target = sunTarget;
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      const sc = sun.shadow.camera;
      const sb = Math.max(HX, HZ) + 10;
      sc.left = -sb;
      sc.right = sb;
      sc.top = sb;
      sc.bottom = -sb;
      sc.near = 1;
      sc.far = this.wide ? 150 : 110;
      sun.shadow.bias = -0.0006;
      sun.shadow.normalBias = 0.03;
      this.scene.add(sun, sunTarget);
      this.sun = sun;

      // Soft cool bounce light from the room so the parked aircraft reads clearly
      const fill = new THREE.DirectionalLight(0xd6e6ff, 0.36);
      fill.position.set(14, 18, 20);
      this.scene.add(fill);

      // Warm overhead pendant lamps
      this.lampPositions = this.wide
        ? [
            [-15, -8],
            [15, -8],
            [-15, 8],
            [15, 8]
          ]
        : [
            [-8, -6],
            [8, -6],
            [-8, 7],
            [8, 7]
          ];
      for (const [lx, lz] of this.lampPositions) {
        const pl = new THREE.PointLight(0xffd9a0, 0.32, this.wide ? 34 : 26, 1.6);
        pl.position.set(lx, H - 2.9, lz);
        this.scene.add(pl);
      }
    }

    // ------------------------------------------------------------------ Shell
    _buildShell() {
      const ribTex = canvasTex(256, 256, (ctx, w, h) => {
        ctx.fillStyle = '#c3cad3';
        ctx.fillRect(0, 0, w, h);
        for (let x = 0; x < w; x += 32) {
          const g = ctx.createLinearGradient(x, 0, x + 32, 0);
          g.addColorStop(0, '#aeb6c1');
          g.addColorStop(0.45, '#d4dae2');
          g.addColorStop(0.55, '#d4dae2');
          g.addColorStop(1, '#a3acb8');
          ctx.fillStyle = g;
          ctx.fillRect(x, 0, 32, h);
        }
        ctx.fillStyle = 'rgba(80,90,105,0.18)';
        for (let i = 0; i < 260; i++) ctx.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
      });
      const wallMat = (lenM, hM) => {
        const t = ribTex.clone();
        t.needsUpdate = true;
        t.wrapS = THREE.RepeatWrapping;
        t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(lenM / 3.2, hM / 3.2);
        return new THREE.MeshLambertMaterial({ map: t });
      };
      const add = (w, h, d, x, y, z, mat) => {
        const m = box(this.arch, w, h, d, mat || wallMat(Math.max(w, d), h), x, y, z);
        m.castShadow = true;
        m.receiveShadow = true;
        return m;
      };

      // North (hangar door wall), South & East walls are solid
      add(HX * 2 + WALL_T * 2, H, WALL_T, 0, H / 2, -HZ - WALL_T / 2);
      add(HX * 2 + WALL_T * 2, H, WALL_T, 0, H / 2, HZ + WALL_T / 2);
      add(WALL_T, H, HZ * 2, HX + WALL_T / 2, H / 2, 0);

      // West wall is built around 4 tall window openings so real sunlight passes through
      const wx = -HX - WALL_T / 2;
      const y0 = WINDOWS[0].y0;
      const y1 = WINDOWS[0].y1;
      add(WALL_T, y0, HZ * 2, wx, y0 / 2, 0);
      add(WALL_T, H - y1, HZ * 2, wx, (H + y1) / 2, 0);
      const edges = [-HZ];
      for (const win of WINDOWS) edges.push(win.z - win.w / 2, win.z + win.w / 2);
      edges.push(HZ);
      for (let i = 0; i < edges.length; i += 2) {
        const za = edges[i];
        const zb = edges[i + 1];
        add(WALL_T, y1 - y0, zb - za, wx, (y0 + y1) / 2, (za + zb) / 2);
      }

      // Window glass (glowing daylight) + mullions that cast crisp shadow lines on the floor
      const skyGlass = new THREE.MeshBasicMaterial({ color: 0xeef7ff, toneMapped: false });
      const frameMat = lam(0x2b3442);
      for (const win of WINDOWS) {
        const glass = new THREE.Mesh(new THREE.PlaneGeometry(win.w, win.y1 - win.y0), skyGlass);
        glass.rotation.y = Math.PI / 2;
        glass.position.set(-HX - WALL_T + 0.02, (win.y0 + win.y1) / 2, win.z);
        this.arch.add(glass);
        const cy = (win.y0 + win.y1) / 2;
        const hh = win.y1 - win.y0;
        const mullions = [
          [0.12, hh, 0.12, cy, win.z],
          [0.12, 0.12, win.w, cy, win.z],
          [0.12, 0.12, win.w, win.y0 + hh * 0.75, win.z],
          [0.12, 0.12, win.w, win.y0 + hh * 0.25, win.z]
        ];
        for (const [mw, mh, md, my, mz] of mullions) {
          const mm = box(this.arch, mw, mh, md, frameMat, -HX - WALL_T / 2, my, mz);
          mm.castShadow = true;
        }
        // Sill
        const sill = box(this.arch, 0.5, 0.12, win.w + 0.3, frameMat, -HX + 0.05, win.y0 - 0.06, win.z);
        sill.castShadow = true;
      }

      // Dark painted wainscot band around the base of every wall
      const wainMat = lam(0x334155);
      box(this.arch, HX * 2, 1.25, 0.12, wainMat, 0, 0.625, -HZ + 0.06).receiveShadow = true;
      box(this.arch, HX * 2, 1.25, 0.12, wainMat, 0, 0.625, HZ - 0.06).receiveShadow = true;
      box(this.arch, 0.12, 1.25, HZ * 2, wainMat, HX - 0.06, 0.625, 0).receiveShadow = true;
      box(this.arch, 0.12, 1.25, HZ * 2, wainMat, -HX + 0.06, 0.625, 0).receiveShadow = true;
      const stripeMat = lam(0xeab308);
      box(this.arch, HX * 2, 0.1, 0.14, stripeMat, 0, 1.3, -HZ + 0.07);
      box(this.arch, HX * 2, 0.1, 0.14, stripeMat, 0, 1.3, HZ - 0.07);
      box(this.arch, 0.14, 0.1, HZ * 2, stripeMat, HX - 0.07, 1.3, 0);
      box(this.arch, 0.14, 0.1, HZ * 2, stripeMat, -HX + 0.07, 1.3, 0);

      // Steel I-beam columns along the walls
      const colMat = lam(0x3b4a5e);
      for (let x = -HX + 8; x <= HX - 8; x += 8) {
        box(this.arch, 0.5, H, 0.45, colMat, x, H / 2, -HZ + 0.25).castShadow = true;
        box(this.arch, 0.5, H, 0.45, colMat, x, H / 2, HZ - 0.25).castShadow = true;
      }
      const eastCols = this.wide ? [-HZ + 0.3, -16, -8, 0, 8, 16, HZ - 0.3] : [-HZ + 0.3, -8, 0, 8, HZ - 0.3];
      for (const z of eastCols) {
        box(this.arch, 0.45, H, 0.5, colMat, HX - 0.25, H / 2, z).castShadow = true;
      }

      // Big segmented hangar door on the north wall + glowing clerestory windows above it
      const doorMat = lam(0x8a96a6);
      const doorSeam = lam(0x5b6676);
      box(this.arch, 20.4, 9.2, 0.18, doorSeam, 0, 4.6, -HZ + 0.09).receiveShadow = true;
      for (let i = 0; i < 6; i++) {
        const py = 0.78 + i * 1.5;
        const p = box(this.arch, 20, 1.38, 0.12, doorMat, 0, py, -HZ + 0.22);
        p.receiveShadow = true;
      }
      for (let x = -9; x <= 9; x += 3) {
        box(this.arch, 0.1, 9.0, 0.1, doorSeam, x, 4.6, -HZ + 0.3);
      }
      for (let i = 0; i < 4; i++) {
        const cx = -7.5 + i * 5;
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.3), skyGlass);
        pane.position.set(cx, 10.4, -HZ + 0.03);
        this.arch.add(pane);
        box(this.arch, 4.4, 0.12, 0.14, frameMat, cx, 9.7, -HZ + 0.06);
        box(this.arch, 4.4, 0.12, 0.14, frameMat, cx, 11.1, -HZ + 0.06);
      }

      // Personnel door on the south wall
      const pd = placed(this.arch, 4, HZ - 0.08, Math.PI);
      box(pd, 1.2, 2.3, 0.08, lam(0x2563eb), 0, 1.15, 0);
      box(pd, 1.4, 0.1, 0.12, frameMat, 0, 2.35, 0);
      box(pd, 0.08, 0.04, 0.1, lam(0xcbd5e1), 0.42, 1.05, 0.06);
      const exitSign = canvasTex(128, 48, (ctx) => {
        ctx.fillStyle = '#15803d';
        ctx.fillRect(0, 0, 128, 48);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 30px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('EXIT', 64, 35);
      });
      const exit = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.22), new THREE.MeshBasicMaterial({ map: exitSign }));
      exit.position.set(0, 2.62, 0.05);
      pd.add(exit);

      // Company banner (matches the title card colours) on the east wall
      const banner = canvasTex(1024, 140, (ctx, w, h) => {
        ctx.fillStyle = '#16302a';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 8;
        ctx.strokeRect(10, 10, w - 20, h - 20);
        ctx.font = '900 76px "Arial Black", Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#f8fafc';
        ctx.fillText('HELI-', w * 0.33, h * 0.53);
        ctx.fillStyle = '#facc15';
        ctx.fillText('HARVEST', w * 0.62, h * 0.53);
      });
      const bannerMesh = new THREE.Mesh(new THREE.PlaneGeometry(11, 1.5), new THREE.MeshLambertMaterial({ map: banner }));
      bannerMesh.rotation.y = -Math.PI / 2;
      bannerMesh.position.set(HX - 0.1, 7.6, -2.5);
      this.arch.add(bannerMesh);

      // Safety sign + wall clock
      const safety = canvasTex(256, 160, (ctx, w, h) => {
        ctx.fillStyle = '#facc15';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#111827';
        ctx.fillRect(0, 0, w, 44);
        ctx.fillStyle = '#facc15';
        ctx.font = 'bold 30px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('CAUTION', w / 2, 33);
        ctx.fillStyle = '#111827';
        ctx.font = 'bold 26px Arial';
        ctx.fillText('KEEP CLEAR OF', w / 2, 92);
        ctx.fillText('ROTOR BLADES', w / 2, 130);
      });
      const safetyMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.0), new THREE.MeshLambertMaterial({ map: safety }));
      safetyMesh.position.set(-13, 3.2, -HZ + 0.14);
      this.arch.add(safetyMesh);
      const safety2 = safetyMesh.clone();
      safety2.rotation.y = -Math.PI / 2;
      safety2.position.set(HX - 0.14, 3.4, 9.5);
      this.arch.add(safety2);

      const clockTex = canvasTex(128, 128, (ctx) => {
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(64, 64, 60, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#111827';
        ctx.stroke();
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          ctx.fillStyle = '#111827';
          ctx.fillRect(64 + Math.cos(a) * 48 - 2, 64 + Math.sin(a) * 48 - 2, 5, 5);
        }
        ctx.lineCap = 'round';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(64, 64);
        ctx.lineTo(64 + 26, 64 - 14);
        ctx.stroke();
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(64, 64);
        ctx.lineTo(64 - 6, 64 - 44);
        ctx.stroke();
      });
      const clock = new THREE.Mesh(new THREE.CircleGeometry(0.42, 28), new THREE.MeshLambertMaterial({ map: clockTex }));
      clock.rotation.y = Math.PI;
      clock.position.set(18.5 + this.dx, 4.4, HZ - 0.14);
      this.arch.add(clock);
    }

    // ------------------------------------------------------------------ Floor
    _buildFloor() {
      const tileTex = canvasTex(1024, 1024, (ctx, w, h) => {
        const n = 8;
        const s = w / n;
        ctx.fillStyle = '#7d858f';
        ctx.fillRect(0, 0, w, h);
        for (let ix = 0; ix < n; ix++) {
          for (let iz = 0; iz < n; iz++) {
            const v = 178 + Math.floor(Math.random() * 14) - ((ix + iz) % 2) * 10;
            ctx.fillStyle = `rgb(${v + 4},${v + 4},${v + 6})`;
            ctx.fillRect(ix * s + 3, iz * s + 3, s - 6, s - 6);
            const g = ctx.createLinearGradient(ix * s, iz * s, ix * s + s, iz * s + s);
            g.addColorStop(0, 'rgba(255,255,255,0.10)');
            g.addColorStop(1, 'rgba(0,0,0,0.06)');
            ctx.fillStyle = g;
            ctx.fillRect(ix * s + 3, iz * s + 3, s - 6, s - 6);
          }
        }
        ctx.fillStyle = 'rgba(70,78,90,0.10)';
        for (let i = 0; i < 2600; i++) ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }, [HX * 2 / 8, HZ * 2 / 8]);

      const floorGeo = new THREE.PlaneGeometry(HX * 2, HZ * 2);
      const hasReflector = typeof THREE.Reflector === 'function';
      if (hasReflector) {
        const pr = Math.min(window.devicePixelRatio || 1, 1.25);
        const mirror = new THREE.Reflector(floorGeo, {
          clipBias: 0.003,
          textureWidth: Math.round(window.innerWidth * pr * 0.6),
          textureHeight: Math.round(window.innerHeight * pr * 0.6),
          color: 0xa7b0bb
        });
        mirror.rotation.x = -Math.PI / 2;
        mirror.position.y = 0;
        this.arch.add(mirror);
        this.mirror = mirror;
      }
      const tiles = new THREE.Mesh(
        floorGeo,
        new THREE.MeshStandardMaterial({
          map: tileTex,
          roughness: 0.22,
          metalness: 0.05,
          transparent: hasReflector,
          opacity: hasReflector ? 0.8 : 1.0
        })
      );
      tiles.rotation.x = -Math.PI / 2;
      tiles.position.y = 0.012;
      tiles.receiveShadow = true;
      this.arch.add(tiles);

      // Painted floor markings: single helipad (solo hangar) or 4 numbered bays (multiplayer lobby)
      const paintWhite = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
      const paintYellow = new THREE.MeshLambertMaterial({ color: 0xfacc15 });
      if (this.wide) {
        this._buildBayMarkings(paintWhite, paintYellow);
        return;
      }
      const ring = new THREE.Mesh(new THREE.RingGeometry(6.2, 6.5, 64), paintWhite);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.02;
      ring.receiveShadow = true;
      this.arch.add(ring);
      const hBar = (w, d, x, z) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), paintWhite);
        m.rotation.x = -Math.PI / 2;
        m.position.set(x, 0.021, z);
        m.receiveShadow = true;
        this.arch.add(m);
      };
      hBar(0.55, 4.2, -1.3, 0);
      hBar(0.55, 4.2, 1.3, 0);
      hBar(2.1, 0.5, 0, 0);
      const line = (w, d, x, z) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), paintYellow);
        m.rotation.x = -Math.PI / 2;
        m.position.set(x, 0.02, z);
        m.receiveShadow = true;
        this.arch.add(m);
      };
      const bx = 11.5;
      const bz = 9.5;
      line(bx * 2, 0.2, 0, -bz);
      line(bx * 2, 0.2, 0, bz);
      line(0.2, bz * 2, -bx, 0);
      line(0.2, bz * 2, bx, 0);
      // Hatched corners
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          for (let k = 0; k < 4; k++) {
            const m = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.18), paintYellow);
            m.rotation.x = -Math.PI / 2;
            m.rotation.z = Math.PI / 4 * sx * sz;
            m.position.set(sx * (bx - 0.7 - k * 0.45), 0.02, sz * (bz - 0.7));
            this.arch.add(m);
          }
        }
      }
    }

    _buildBayMarkings(paintWhite, paintYellow) {
      const flat = (geo, mat, x, z, rz = 0) => {
        const m = new THREE.Mesh(geo, mat);
        m.rotation.x = -Math.PI / 2;
        m.rotation.z = rz;
        m.position.set(x, 0.02, z);
        m.receiveShadow = true;
        this.arch.add(m);
        return m;
      };
      this.bays.forEach((bay, i) => {
        flat(new THREE.RingGeometry(6.0, 6.3, 64), paintWhite, bay.x, bay.z);
        const numTex = canvasTex(256, 256, (ctx, w, h) => {
          ctx.clearRect(0, 0, w, h);
          ctx.fillStyle = '#facc15';
          ctx.font = '900 200px "Arial Black", Arial';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(i + 1), w / 2, h / 2 + 10);
        });
        const num = flat(
          new THREE.PlaneGeometry(2.4, 2.4),
          new THREE.MeshLambertMaterial({ map: numTex, transparent: true, depthWrite: false }),
          bay.x,
          bay.z + 4.6
        );
        num.position.y = 0.022;
        // Short lead-in line from the taxi lane to each bay
        flat(new THREE.PlaneGeometry(0.2, 3.2), paintYellow, bay.x, bay.z + 8.0);
      });
      // Taxi lane in front of the lineup with hatched ends
      const laneZ = this.bays.reduce((m, b) => Math.max(m, b.z), -99) + 9.8;
      const laneHalf = Math.abs(this.bays[0].x) + 8;
      flat(new THREE.PlaneGeometry(laneHalf * 2, 0.22), paintYellow, 0, laneZ);
      flat(new THREE.PlaneGeometry(laneHalf * 2, 0.22), paintYellow, 0, laneZ + 1.2);
      for (const sx of [-1, 1]) {
        for (let k = 0; k < 5; k++) {
          flat(new THREE.PlaneGeometry(1.2, 0.18), paintYellow, sx * (laneHalf - 0.6 - k * 0.5), laneZ + 0.6, (Math.PI / 4) * sx);
        }
      }
    }

    // ------------------------------------------------------------------ Ceiling
    _buildCeiling() {
      const roofMat = lam(0x2a3442);
      const roof = box(this.arch, HX * 2 + 1, 0.5, HZ * 2 + 1, roofMat, 0, H + 0.25, 0);
      roof.castShadow = true;
      const trussMat = lam(0x445468);
      for (let x = -HX + 4; x <= HX - 4; x += 8) {
        box(this.arch, 0.3, 0.35, HZ * 2, trussMat, x, H - 1.8, 0).castShadow = true;
        box(this.arch, 0.3, 0.3, HZ * 2, trussMat, x, H - 0.25, 0);
        for (let z = -HZ + 2; z <= HZ - 2; z += 3) {
          box(this.arch, 0.14, 1.55, 0.14, trussMat, x, H - 1.0, z);
          const diag = box(this.arch, 0.12, 2.1, 0.12, trussMat, x, H - 1.0, z + 1.5);
          diag.rotation.x = 0.78;
        }
      }
      for (const z of this.wide ? [-16, 0, 16] : [-12, 0, 12]) {
        box(this.arch, HX * 2, 0.22, 0.22, trussMat, 0, H - 1.95, z);
      }
      // Pendant lamps
      const shadeMat = lam(0x1f2937, { side: THREE.DoubleSide });
      for (const [lx, lz] of this.lampPositions) {
        cyl(this.arch, 0.02, 0.02, 2.3, 6, lam(0x111827), lx, H - 1.6, lz);
        const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.85, 0.6, 18, 1, true), shadeMat);
        shade.position.set(lx, H - 2.85, lz);
        this.arch.add(shade);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), new THREE.MeshBasicMaterial({ color: 0xfff3d6, toneMapped: false }));
        bulb.position.set(lx, H - 3.05, lz);
        this.arch.add(bulb);
      }
    }

    // ------------------------------------------------------------------ Lounge (NW corner)
    _buildLounge() {
      const M = this.M;
      const P = this.gNW;

      // Rug
      box(P, 7.2, 0.03, 5.6, M.rugBorder, -17.6, 0.03, -14.6);
      box(P, 6.6, 0.035, 5.0, M.rug, -17.6, 0.04, -14.6);

      // TV stand + flat screen TV against the north wall
      const tv = placed(P, -17.6, -18.55, 0);
      box(tv, 2.6, 0.55, 0.5, M.darkWood, 0, 0.3, 0);
      box(tv, 2.5, 0.04, 0.02, M.black, 0, 0.3, 0.26);
      box(tv, 0.5, 0.05, 0.3, M.black, 0, 0.6, 0);
      box(tv, 0.1, 0.35, 0.08, M.black, 0, 0.8, -0.05);
      box(tv, 2.3, 1.32, 0.08, M.black, 0, 1.6, 0);
      const tvTex = canvasTex(512, 288, (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#0c4a6e');
        g.addColorStop(1, '#0f766e');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(110, 120, 46, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 34px Arial';
        ctx.fillText('ORCHARD WEATHER', 190, 92);
        ctx.font = 'bold 26px Arial';
        ctx.fillText('CLEAR SKIES', 190, 138);
        ctx.fillText('WIND 4 KT  ·  48°F', 190, 176);
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(0, h - 44, w, 44);
        ctx.fillStyle = '#facc15';
        ctx.font = 'bold 20px Arial';
        ctx.fillText('HHTV  ·  GREAT FLYING DAY FOR TREE LIFTS', 18, h - 15);
      });
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(2.18, 1.2), new THREE.MeshBasicMaterial({ map: tvTex }));
      screen.position.set(0, 1.6, 0.045);
      tv.add(screen);
      // Game console + speakers on the stand
      box(tv, 0.42, 0.08, 0.3, M.white, -0.75, 0.62, 0.02);
      box(tv, 0.22, 0.5, 0.22, M.black, -1.15, 0.83, 0);
      box(tv, 0.22, 0.5, 0.22, M.black, 1.15, 0.83, 0);

      // Couch facing the TV
      const couch = placed(P, -17.6, -11.7, Math.PI);
      box(couch, 2.6, 0.42, 0.95, M.couch, 0, 0.26, 0);
      box(couch, 2.6, 0.75, 0.25, M.couch, 0, 0.75, -0.38);
      box(couch, 0.25, 0.62, 0.95, M.couch, -1.38, 0.5, 0);
      box(couch, 0.25, 0.62, 0.95, M.couch, 1.38, 0.5, 0);
      box(couch, 1.22, 0.16, 0.72, M.cushion, -0.63, 0.55, 0.08);
      box(couch, 1.22, 0.16, 0.72, M.cushion, 0.63, 0.55, 0.08);
      box(couch, 1.18, 0.5, 0.16, M.cushion, -0.63, 0.88, -0.22, -0.12, 0, 0);
      box(couch, 1.18, 0.5, 0.16, M.cushion, 0.63, 0.88, -0.22, -0.12, 0, 0);
      box(couch, 0.4, 0.34, 0.14, M.orange, -1.0, 0.8, -0.05, -0.2, 0.3, 0);
      for (const fx of [-1.4, 1.4]) for (const fz of [-0.4, 0.4]) box(couch, 0.08, 0.06, 0.08, M.black, fx, 0.03, fz);

      // Armchair angled toward the TV
      const arm = placed(P, -21.5, -15.0, Math.PI / 2 + 0.35);
      box(arm, 1.0, 0.42, 0.9, M.couch, 0, 0.26, 0);
      box(arm, 1.0, 0.72, 0.22, M.couch, 0, 0.75, -0.36);
      box(arm, 0.2, 0.58, 0.9, M.couch, -0.5, 0.48, 0);
      box(arm, 0.2, 0.58, 0.9, M.couch, 0.5, 0.48, 0);
      box(arm, 0.78, 0.15, 0.66, M.cushion, 0, 0.55, 0.06);

      // Coffee table with RC helicopter + transmitter
      const table = placed(P, -17.6, -14.7, 0);
      box(table, 1.7, 0.08, 0.85, M.wood, 0, 0.46, 0);
      box(table, 1.55, 0.04, 0.7, M.darkWood, 0, 0.16, 0);
      for (const tx of [-0.75, 0.75]) for (const tz of [-0.33, 0.33]) box(table, 0.07, 0.44, 0.07, M.darkWood, tx, 0.23, tz);
      this._buildRcHeli(table, -0.25, 0.5, 0.02);
      this._buildRcRemote(table, 0.5, 0.5, 0.12);
      // Mug + magazines
      cyl(table, 0.045, 0.04, 0.1, 12, M.white, 0.62, 0.55, -0.22);
      box(table, 0.3, 0.015, 0.22, M.blue, 0.3, 0.505, -0.25, 0, 0.2, 0);
      box(table, 0.3, 0.015, 0.22, M.red, 0.33, 0.52, -0.24, 0, -0.15, 0);

      // Mini fridge next to the couch (with drinks on top)
      const fridge = placed(P, -14.6, -12.0, Math.PI / 2);
      box(fridge, 0.6, 0.86, 0.6, M.white, 0, 0.45, 0);
      box(fridge, 0.56, 0.6, 0.03, M.silver, 0, 0.36, 0.31);
      box(fridge, 0.56, 0.2, 0.03, M.silver, 0, 0.77, 0.31);
      box(fridge, 0.03, 0.4, 0.04, M.darkSteel, 0.22, 0.38, 0.34);
      box(fridge, 0.6, 0.03, 0.03, M.black, 0, 0.67, 0.31);
      for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) box(fridge, 0.02, 0.02, 0.02, M.black, -0.24 + i * 0.03, 0.2 + k * 0.03, -0.31);
      cyl(fridge, 0.033, 0.033, 0.12, 12, M.red, -0.12, 0.94, 0.05);
      cyl(fridge, 0.033, 0.033, 0.12, 12, M.green, 0.0, 0.94, -0.06);
      cyl(fridge, 0.033, 0.033, 0.12, 12, M.blue, 0.12, 0.94, 0.08);

      // Floor lamp
      const lamp = placed(P, -21.6, -12.0, 0);
      cyl(lamp, 0.22, 0.25, 0.04, 16, M.black, 0, 0.02, 0);
      cyl(lamp, 0.02, 0.02, 1.7, 8, M.black, 0, 0.88, 0);
      const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.36, 16, 1, true), lam(0xf5e6c8, { side: THREE.DoubleSide }));
      lampShade.position.set(0, 1.78, 0);
      lamp.add(lampShade);

      // Potted plant in the corner
      const plant = placed(P, -22.4, -17.6, 0);
      cyl(plant, 0.3, 0.24, 0.5, 14, M.pot, 0, 0.25, 0);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.9, 6), M.leaf);
        leaf.position.set(Math.cos(a) * 0.14, 0.9, Math.sin(a) * 0.14);
        leaf.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45);
        plant.add(leaf);
      }
      const leafTop = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.1, 6), M.leaf);
      leafTop.position.set(0, 1.05, 0);
      plant.add(leafTop);
    }

    _buildRcHeli(parent, x, y, z) {
      const M = this.M;
      const rc = new THREE.Group();
      rc.position.set(x, y, z);
      rc.rotation.y = 0.6;
      parent.add(rc);
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), M.red);
      body.scale.set(1.0, 0.85, 1.55);
      body.position.set(0, 0.11, 0.02);
      rc.add(body);
      const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 10), lam(0x1e293b));
      canopy.scale.set(0.95, 0.75, 1.0);
      canopy.position.set(0, 0.125, 0.085);
      rc.add(canopy);
      box(rc, 0.152, 0.02, 0.06, M.white, 0, 0.11, 0.0);
      cyl(rc, 0.014, 0.02, 0.26, 8, M.red, 0, 0.12, -0.2, Math.PI / 2, 0, 0);
      box(rc, 0.008, 0.07, 0.05, M.white, 0, 0.15, -0.32);
      box(rc, 0.07, 0.006, 0.02, M.black, 0.012, 0.15, -0.33, 0, 0, Math.PI / 2);
      // Skids
      for (const sx of [-0.055, 0.055]) {
        cyl(rc, 0.005, 0.005, 0.22, 6, M.black, sx, 0.012, 0.01, Math.PI / 2, 0, 0);
        box(rc, 0.006, 0.05, 0.006, M.black, sx, 0.04, 0.06);
        box(rc, 0.006, 0.05, 0.006, M.black, sx, 0.04, -0.04);
      }
      // Rotor
      cyl(rc, 0.008, 0.008, 0.06, 8, M.black, 0, 0.2, 0.02);
      box(rc, 0.5, 0.004, 0.032, M.black, 0, 0.232, 0.02, 0, 0.4, 0);
      cyl(rc, 0.016, 0.016, 0.014, 10, M.yellow, 0, 0.234, 0.02);
    }

    _buildRcRemote(parent, x, y, z) {
      const M = this.M;
      const r = new THREE.Group();
      r.position.set(x, y, z);
      r.rotation.y = -0.35;
      parent.add(r);
      box(r, 0.22, 0.035, 0.15, lam(0x374151), 0, 0.02, 0);
      box(r, 0.08, 0.002, 0.05, M.glowBlue, 0, 0.039, -0.035);
      for (const sx of [-0.06, 0.06]) {
        cyl(r, 0.012, 0.012, 0.01, 10, M.black, sx, 0.042, 0.03);
        cyl(r, 0.004, 0.004, 0.04, 6, M.silver, sx, 0.06, 0.03);
        cyl(r, 0.008, 0.008, 0.01, 8, M.black, sx, 0.082, 0.03);
      }
      cyl(r, 0.004, 0.003, 0.16, 6, M.black, 0.08, 0.1, -0.07, -0.35, 0, -0.25);
      box(r, 0.012, 0.012, 0.012, M.red, -0.02, 0.042, 0.06);
      box(r, 0.012, 0.012, 0.012, M.green, 0.02, 0.042, 0.06);
    }

    // ------------------------------------------------------------------ Workshop (east wall)
    _buildWorkshop() {
      const P = this.gE;
      const xWall = BX - 0.12;
      this._buildWorkbench(P, xWall - 0.45, -10.6, -Math.PI / 2, 0);
      this._buildWorkbench(P, xWall - 0.45, -3.2, -Math.PI / 2, 1);
      this._buildToolChest(P, xWall - 0.36, -13.9, -Math.PI / 2, this.M.red, true);
      this._buildToolChest(P, xWall - 0.36, -6.9, -Math.PI / 2, this.M.blue, true);
      this._buildToolChest(P, xWall - 0.36, 0.55, -Math.PI / 2, this.M.red, false);
      this._buildToolChest(P, xWall - 0.36, 2.15, -Math.PI / 2, this.M.black, true);
      this._buildAirCompressor(P, xWall - 0.6, 4.6, -Math.PI / 2);
      this._buildShopVac(P, xWall - 0.6, 6.2);
      this._buildLadder(P, 21.6, 10.5, -0.5);
      if (!this.wide) this._buildToolCart(P, 13.2, -7.2, -0.7);
      this._buildEngineStand(P, 18.2, 6.4, -0.9);
      this._buildToolChest(this.gNE, 15.8, -12.6, 0.4, this.M.red, false);
    }

    _buildWorkbench(parent, x, z, ry, variant) {
      const M = this.M;
      const b = placed(parent, x, z, ry);
      const L = 3.2;
      // Top + frame
      box(b, L, 0.08, 0.85, M.wood, 0, 0.92, 0);
      for (const lx of [-L / 2 + 0.08, L / 2 - 0.08]) {
        for (const lz of [-0.36, 0.36]) box(b, 0.07, 0.88, 0.07, M.darkSteel, lx, 0.44, lz);
      }
      box(b, L - 0.1, 0.05, 0.78, M.darkSteel, 0, 0.24, 0);
      box(b, L, 0.12, 0.04, M.darkSteel, 0, 0.82, 0.41);
      // Drawer unit under one side
      box(b, 0.8, 0.5, 0.7, M.red, L / 2 - 0.55, 0.6, 0.0);
      for (let i = 0; i < 3; i++) box(b, 0.5, 0.025, 0.02, M.silver, L / 2 - 0.55, 0.45 + i * 0.15, 0.36);
      // Pegboard with tools
      const peg = canvasTex(512, 220, (ctx, w, h) => {
        ctx.fillStyle = '#c9a26b';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#7a5a33';
        for (let px = 10; px < w; px += 20) for (let py = 10; py < h; py += 20) ctx.fillRect(px, py, 4, 4);
      });
      const pegMesh = new THREE.Mesh(new THREE.BoxGeometry(L, 1.35, 0.04), new THREE.MeshLambertMaterial({ map: peg }));
      pegMesh.position.set(0, 1.75, -0.4);
      b.add(pegMesh);
      box(b, L, 0.06, 0.25, M.darkSteel, 0, 2.48, -0.3);
      box(b, L - 0.4, 0.05, 0.08, M.glowWarm, 0, 2.44, -0.22);
      // Hanging wrenches (graduated sizes)
      for (let i = 0; i < 7; i++) {
        const len = 0.18 + i * 0.03;
        box(b, 0.03, len, 0.012, M.silver, -1.35 + i * 0.09, 2.05 - len / 2, -0.37);
      }
      // Hammer
      box(b, 0.035, 0.32, 0.02, M.darkWood, -0.55, 1.78, -0.37);
      box(b, 0.14, 0.05, 0.04, M.darkSteel, -0.55, 1.95, -0.37);
      // Screwdrivers
      const sdCols = [M.red, M.yellow, M.blue, M.green, M.orange];
      sdCols.forEach((mat, i) => {
        cyl(b, 0.016, 0.016, 0.1, 8, mat, -0.2 + i * 0.07, 1.98, -0.36);
        cyl(b, 0.005, 0.005, 0.14, 6, M.silver, -0.2 + i * 0.07, 1.86, -0.36);
      });
      // Saw + level + extension cord coil
      box(b, 0.5, 0.12, 0.012, M.silver, 0.55, 1.6, -0.37, 0, 0, 0.1);
      box(b, 0.08, 0.1, 0.02, M.red, 0.32, 1.63, -0.37);
      box(b, 0.7, 0.05, 0.03, M.yellow, 0.75, 2.12, -0.36);
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.025, 8, 18), M.orange);
      coil.position.set(1.3, 1.6, -0.35);
      b.add(coil);

      // Bench vise
      const v = new THREE.Group();
      v.position.set(-L / 2 + 0.3, 0.96, 0.25);
      b.add(v);
      box(v, 0.2, 0.1, 0.18, M.darkBlue, 0, 0.05, 0);
      box(v, 0.22, 0.14, 0.06, M.darkBlue, 0, 0.16, -0.06);
      box(v, 0.22, 0.14, 0.06, M.darkBlue, 0, 0.16, 0.08);
      cyl(v, 0.012, 0.012, 0.3, 6, M.silver, 0, 0.12, 0.2, Math.PI / 2, 0, 0);

      // Power tools on the bench
      if (variant === 0) {
        this._buildDrill(b, -0.35, 0.96, 0.12, 0.4);
        this._buildCircularSaw(b, 0.45, 0.96, 0.05, -0.3);
        // Small parts bins
        for (let i = 0; i < 4; i++) box(b, 0.16, 0.1, 0.22, [M.blue, M.red, M.yellow, M.teal][i], 1.0 + (i % 2) * 0.18, 1.01 + Math.floor(i / 2) * 0.11, -0.25);
      } else {
        this._buildAngleGrinder(b, -0.2, 0.96, 0.15, 0.5);
        this._buildBenchGrinder(b, 0.6, 0.96, -0.12);
        this._buildDrill(b, 1.15, 0.96, 0.2, -0.8);
        // Rag + oil can
        box(b, 0.25, 0.02, 0.2, M.blue, -0.75, 0.97, 0.0, 0, 0.4, 0);
        cyl(b, 0.05, 0.06, 0.14, 12, M.yellow, -0.95, 1.03, -0.2);
      }
    }

    _buildDrill(parent, x, y, z, ry) {
      const M = this.M;
      const d = new THREE.Group();
      d.position.set(x, y, z);
      d.rotation.y = ry;
      parent.add(d);
      box(d, 0.1, 0.06, 0.12, M.black, 0, 0.03, 0);
      box(d, 0.045, 0.16, 0.055, M.yellow, 0, 0.14, 0.01, 0.15, 0, 0);
      box(d, 0.06, 0.08, 0.2, M.yellow, 0, 0.25, 0.04);
      cyl(d, 0.022, 0.018, 0.05, 10, M.black, 0, 0.25, 0.165, Math.PI / 2, 0, 0);
      cyl(d, 0.004, 0.004, 0.06, 6, M.silver, 0, 0.25, 0.21, Math.PI / 2, 0, 0);
    }

    _buildCircularSaw(parent, x, y, z, ry) {
      const M = this.M;
      const s = new THREE.Group();
      s.position.set(x, y, z);
      s.rotation.y = ry;
      parent.add(s);
      box(s, 0.22, 0.015, 0.34, M.silver, 0, 0.008, 0);
      const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 20, 1, false, 0, Math.PI), M.silver);
      guard.rotation.z = Math.PI / 2;
      guard.position.set(0.04, 0.02, 0);
      s.add(guard);
      cyl(s, 0.055, 0.055, 0.12, 14, M.red, -0.05, 0.08, 0, 0, 0, Math.PI / 2);
      box(s, 0.035, 0.1, 0.16, M.black, -0.02, 0.16, -0.04, 0.3, 0, 0);
    }

    _buildAngleGrinder(parent, x, y, z, ry) {
      const M = this.M;
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = ry;
      parent.add(g);
      cyl(g, 0.035, 0.03, 0.26, 12, M.teal, 0, 0.04, 0, 0, 0, Math.PI / 2);
      box(g, 0.06, 0.06, 0.07, M.darkSteel, 0.15, 0.04, 0);
      cyl(g, 0.065, 0.065, 0.008, 18, M.darkSteel, 0.17, 0.004, 0);
      cyl(g, 0.012, 0.012, 0.1, 6, M.black, 0.15, 0.05, 0.08, Math.PI / 2, 0, 0);
    }

    _buildBenchGrinder(parent, x, y, z) {
      const M = this.M;
      const g = new THREE.Group();
      g.position.set(x, y, z);
      parent.add(g);
      box(g, 0.2, 0.04, 0.16, M.darkSteel, 0, 0.02, 0);
      cyl(g, 0.07, 0.07, 0.2, 14, M.green, 0, 0.12, 0, 0, 0, Math.PI / 2);
      for (const sx of [-0.15, 0.15]) {
        cyl(g, 0.075, 0.075, 0.035, 16, M.silver, sx, 0.12, 0, 0, 0, Math.PI / 2);
        const gd = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.05, 16, 1, false, 0, Math.PI), M.green);
        gd.rotation.set(0, 0, Math.PI / 2);
        gd.position.set(sx, 0.125, 0);
        g.add(gd);
      }
    }

    _buildToolChest(parent, x, z, ry, mat, tall) {
      const M = this.M;
      const t = placed(parent, x, z, ry);
      const W = 1.3;
      box(t, W, 0.9, 0.62, mat, 0, 0.56, 0);
      box(t, W + 0.04, 0.05, 0.66, M.black, 0, 1.03, 0);
      for (let i = 0; i < 5; i++) {
        const dy = 0.22 + i * 0.16;
        box(t, W - 0.12, 0.12, 0.02, mat, 0, dy, 0.31);
        box(t, W * 0.6, 0.025, 0.035, M.silver, 0, dy + 0.02, 0.33);
      }
      if (tall) {
        box(t, W - 0.08, 0.48, 0.52, mat, 0, 1.3, -0.04);
        box(t, W - 0.06, 0.07, 0.54, mat, 0, 1.58, -0.04);
        for (let i = 0; i < 2; i++) {
          const dy = 1.17 + i * 0.18;
          box(t, W - 0.2, 0.13, 0.02, mat, 0, dy, 0.23);
          box(t, W * 0.5, 0.022, 0.03, M.silver, 0, dy + 0.02, 0.25);
        }
      } else {
        // open top work surface with a socket set
        box(t, 0.42, 0.06, 0.24, M.black, -0.28, 1.09, 0.05);
        for (let i = 0; i < 6; i++) cyl(t, 0.016, 0.016, 0.05, 8, M.silver, -0.44 + i * 0.065, 1.13, 0.05);
      }
      box(t, 0.05, 0.05, 0.5, M.silver, W / 2 + 0.06, 0.92, 0);
      for (const wx of [-W / 2 + 0.12, W / 2 - 0.12]) for (const wz of [-0.22, 0.22]) cyl(t, 0.055, 0.055, 0.05, 10, M.black, wx, 0.06, wz, 0, 0, Math.PI / 2);
    }

    _buildAirCompressor(parent, x, z, ry) {
      const M = this.M;
      const c = placed(parent, x, z, ry);
      cyl(c, 0.3, 0.3, 1.1, 18, M.red, 0, 0.42, 0, 0, 0, Math.PI / 2);
      box(c, 0.5, 0.3, 0.42, M.black, 0.1, 0.86, 0);
      cyl(c, 0.12, 0.12, 0.08, 14, M.darkSteel, -0.3, 0.86, 0.12, Math.PI / 2, 0, 0);
      cyl(c, 0.06, 0.06, 0.03, 12, M.white, 0.42, 0.62, 0.22, Math.PI / 2, 0, 0);
      for (const wx of [-0.45, 0.45]) cyl(c, 0.1, 0.1, 0.06, 12, M.black, wx, 0.1, 0.26, Math.PI / 2, 0, 0);
      const hose = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.02, 8, 22), M.yellow);
      hose.position.set(0.0, 0.42, 0.34);
      c.add(hose);
    }

    _buildShopVac(parent, x, z) {
      const M = this.M;
      const v = placed(parent, x, z, 0);
      cyl(v, 0.26, 0.23, 0.55, 16, M.yellow, 0, 0.36, 0);
      cyl(v, 0.27, 0.27, 0.16, 16, M.black, 0, 0.7, 0);
      const hose = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.03, 8, 16, Math.PI * 1.3), M.black);
      hose.position.set(0.15, 0.6, 0.18);
      hose.rotation.y = 0.8;
      v.add(hose);
    }

    _buildLadder(parent, x, z, ry) {
      const M = this.M;
      const l = placed(parent, x, z, ry);
      const legs = [[-0.32, 0.4], [0.32, 0.4], [-0.32, -0.4], [0.32, -0.4]];
      for (const [lx, lz] of legs) box(l, 0.06, 2.1, 0.06, M.yellow, lx, 1.0, lz, Math.sign(lz) * 0.19, 0, 0);
      for (let i = 0; i < 5; i++) {
        const y = 0.35 + i * 0.36;
        const off = 0.4 - y * 0.19;
        box(l, 0.64, 0.04, 0.12, M.silver, 0, y, off);
      }
      box(l, 0.72, 0.06, 0.3, M.yellow, 0, 2.02, 0);
    }

    _buildToolCart(parent, x, z, ry) {
      const M = this.M;
      const c = placed(parent, x, z, ry);
      for (const y of [0.2, 0.55, 0.9]) {
        box(c, 0.9, 0.04, 0.5, M.red, 0, y, 0);
        box(c, 0.9, 0.06, 0.02, M.red, 0, y + 0.04, 0.25);
        box(c, 0.9, 0.06, 0.02, M.red, 0, y + 0.04, -0.25);
      }
      for (const lx of [-0.43, 0.43]) for (const lz of [-0.23, 0.23]) {
        box(c, 0.03, 0.9, 0.03, M.darkSteel, lx, 0.5, lz);
        cyl(c, 0.04, 0.04, 0.04, 10, M.black, lx, 0.04, lz, 0, 0, Math.PI / 2);
      }
      box(c, 0.03, 0.03, 0.5, M.silver, 0.5, 1.0, 0);
      this._buildDrill(c, -0.2, 0.92, 0.0, 1.2);
      box(c, 0.3, 0.12, 0.2, M.blue, 0.2, 0.98, 0.05);
      box(c, 0.4, 0.08, 0.3, M.yellow, 0, 0.62, 0);
      cyl(c, 0.05, 0.05, 0.2, 10, M.green, -0.3, 0.32, 0.05);
      cyl(c, 0.05, 0.05, 0.2, 10, M.orange, -0.15, 0.32, -0.05);
    }

    _buildEngineStand(parent, x, z, ry) {
      const M = this.M;
      const e = placed(parent, x, z, ry);
      box(e, 1.2, 0.08, 0.1, M.red, 0, 0.12, 0);
      box(e, 0.1, 0.08, 1.0, M.red, -0.5, 0.12, 0);
      box(e, 0.08, 1.0, 0.08, M.red, -0.5, 0.6, 0);
      for (const [cx, cz] of [[0.55, 0], [-0.5, 0.45], [-0.5, -0.45]]) cyl(e, 0.05, 0.05, 0.05, 10, M.black, cx, 0.05, cz, 0, 0, Math.PI / 2);
      // Turboshaft engine
      cyl(e, 0.28, 0.32, 0.9, 18, M.silver, 0.05, 1.05, 0, 0, 0, Math.PI / 2);
      cyl(e, 0.33, 0.33, 0.08, 18, M.darkSteel, 0.42, 1.05, 0, 0, 0, Math.PI / 2);
      cyl(e, 0.2, 0.26, 0.3, 16, M.darkSteel, -0.5, 1.05, 0, 0, 0, Math.PI / 2);
      box(e, 0.3, 0.2, 0.3, M.darkSteel, 0.1, 1.38, 0);
      for (let i = 0; i < 5; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.015, 6, 20), M.darkSteel);
        ring.rotation.y = Math.PI / 2;
        ring.position.set(-0.3 + i * 0.15, 1.05, 0);
        e.add(ring);
      }
      cyl(e, 0.04, 0.04, 0.5, 8, M.orange, 0.0, 1.3, 0.25, 0, 0, Math.PI / 2);
    }

    // ------------------------------------------------------------------ Shelving + storage
    _buildShelvesAndStorage() {
      const P = this.gS;
      // North wall shelving (east of the hangar door)
      this._buildShelf(this.gNE, 13.9, -18.35, 0, 1);
      this._buildShelf(this.gNE, 19.3, -18.35, 0, 2);
      // South wall shelving (south-west)
      this._buildShelf(this.gSW, -13.6, 18.35, Math.PI, 3);
      this._buildShelf(this.gSW, -19.0, 18.35, Math.PI, 4);
      // Pallets with boxes
      this._buildPalletStack(this.gNE, 22.0, -15.0, 0.2, 5);
      this._buildPalletStack(P, 8.8, 16.8, -0.15, 6);
      this._buildPalletStack(P, 11.6, 17.2, 0.1, 7);
      // Oil drums
      const drums = [
        [-2.0, 17.6, this.M.blue],
        [-1.2, 17.9, this.M.red],
        [-1.6, 17.0, this.M.blue],
        [-0.6, 17.2, this.M.green]
      ];
      for (const [dx, dz, mat] of drums) this._buildDrum(P, dx, dz, mat);
      // Spare main rotor blades leaning on the south wall
      for (let i = 0; i < 3; i++) {
        const b = placed(P, -6.5 + i * 0.5, BZ - 0.55, Math.PI);
        box(b, 0.32, 5.2, 0.05, this.M.black, 0, 2.55, 0.0, -0.1, 0, 0);
        box(b, 0.33, 0.35, 0.06, this.M.yellow, 0, 5.0, -0.25, -0.1, 0, 0);
      }
      // Tire stack (west wall)
      for (let i = 0; i < 4; i++) {
        const tire = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.14, 10, 20), this.M.black);
        tire.rotation.x = Math.PI / 2;
        tire.position.set(-22.6, 0.15 + i * 0.28, -7.8 + (i % 2) * 0.05);
        this.gW.add(tire);
      }
    }

    _buildShelf(parent, x, z, ry, seed) {
      const M = this.M;
      const rng = makeRng(seed * 977 + 13);
      const s = placed(parent, x, z, ry);
      const W = 4.8;
      const D = 1.0;
      const Hs = 3.4;
      for (const ux of [-W / 2, 0, W / 2]) for (const uz of [-D / 2, D / 2]) box(s, 0.09, Hs, 0.09, M.darkSteel, ux, Hs / 2, uz);
      for (const ux of [-W / 2, W / 2]) {
        box(s, 0.03, 1.6, 0.05, M.steel, ux, 1.7, 0, 0.55, 0, 0);
        box(s, 0.03, 1.6, 0.05, M.steel, ux, 1.7, 0, -0.55, 0, 0);
      }
      const decks = [0.25, 1.15, 2.05, 2.95];
      for (const y of decks) box(s, W + 0.1, 0.06, D + 0.04, M.orange, 0, y, 0);
      const boxMats = [M.cardboard, M.cardboard, M.cardboard, M.blue, M.teal, M.red];
      decks.forEach((y, tier) => {
        let cx = -W / 2 + 0.15;
        while (cx < W / 2 - 0.4) {
          const kind = rng();
          if (tier === 2 && kind < 0.35) {
            // Spare tail rotor / skid tubes
            const len = 1.4 + rng() * 0.6;
            if (cx + len > W / 2 - 0.1) break;
            cyl(s, 0.05, 0.05, len, 10, M.silver, cx + len / 2, y + 0.08, -0.15, 0, 0, Math.PI / 2);
            cyl(s, 0.05, 0.05, len, 10, M.silver, cx + len / 2, y + 0.08, 0.15, 0, 0, Math.PI / 2);
            cx += len + 0.15;
          } else if (tier === 1 && kind < 0.25) {
            // Tires
            const tire = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.1, 10, 18), M.black);
            tire.position.set(cx + 0.38, y + 0.41, 0);
            s.add(tire);
            cx += 0.85;
          } else if (tier === 0 && kind < 0.3) {
            // Oil jugs
            for (let k = 0; k < 3; k++) cyl(s, 0.1, 0.1, 0.32, 10, [M.yellow, M.blue, M.red][k], cx + 0.12 + k * 0.24, y + 0.19, 0.1);
            cx += 0.8;
          } else if (kind < 0.42) {
            // Coloured parts bins
            for (let k = 0; k < 2; k++) box(s, 0.38, 0.26, 0.55, [M.blue, M.red, M.yellow, M.teal][Math.floor(rng() * 4)], cx + 0.2 + k * 0.42, y + 0.16, 0.15);
            cx += 0.9;
          } else {
            const bw = 0.55 + rng() * 0.5;
            const bh = 0.35 + rng() * 0.45;
            const bd = 0.55 + rng() * 0.3;
            if (cx + bw > W / 2 - 0.1) break;
            const mat = boxMats[Math.floor(rng() * boxMats.length)];
            box(s, bw, bh, bd, mat, cx + bw / 2, y + 0.03 + bh / 2, 0.05, 0, (rng() - 0.5) * 0.15, 0);
            if (mat === M.cardboard) box(s, bw + 0.005, 0.02, 0.12, M.tape, cx + bw / 2, y + 0.04 + bh, 0.05);
            cx += bw + 0.08;
          }
        }
      });
      // Long rotor blade resting flush on top shelf deck
      box(s, 4.4, 0.05, 0.28, M.darkSteel, 0, decks[3] + 0.055, 0.15);
      box(s, 0.45, 0.06, 0.29, M.red, 2.0, decks[3] + 0.055, 0.15);
    }

    _buildPalletStack(parent, x, z, ry, seed) {
      const M = this.M;
      const rng = makeRng(seed * 331 + 7);
      const p = placed(parent, x, z, ry);
      box(p, 1.2, 0.04, 1.0, M.wood, 0, 0.13, 0);
      for (const bz of [-0.42, 0, 0.42]) box(p, 1.2, 0.1, 0.12, M.darkWood, 0, 0.05, bz);
      box(p, 1.2, 0.03, 1.0, M.wood, 0, 0.17, 0);
      let y = 0.19;
      for (let layer = 0; layer < 3; layer++) {
        const bh = 0.38 + rng() * 0.18;
        for (const [ox, oz] of [[-0.29, -0.24], [0.29, -0.24], [-0.29, 0.24], [0.29, 0.24]]) {
          if (layer === 2 && rng() < 0.4) continue;
          box(p, 0.56, bh, 0.46, M.cardboard, ox, y + bh / 2, oz, 0, (rng() - 0.5) * 0.1, 0);
          box(p, 0.565, 0.02, 0.1, M.tape, ox, y + bh + 0.005, oz);
        }
        y += bh;
      }
      box(p, 1.22, 0.02, 0.04, M.black, 0, 0.6, 0.5);
    }

    _buildDrum(parent, x, z, mat) {
      const M = this.M;
      const d = placed(parent, x, z, 0);
      cyl(d, 0.3, 0.3, 0.88, 18, mat, 0, 0.44, 0);
      for (const y of [0.3, 0.6]) {
        const r = new THREE.Mesh(new THREE.TorusGeometry(0.302, 0.015, 6, 22), M.darkSteel);
        r.rotation.x = Math.PI / 2;
        r.position.y = y;
        d.add(r);
      }
      cyl(d, 0.04, 0.04, 0.02, 8, M.silver, 0.15, 0.89, 0.05);
    }

    // ------------------------------------------------------------------ Office (SE corner)
    _buildOffice() {
      const M = this.M;
      const P = this.gSE;
      const desk = placed(P, 18.6, BZ - 0.55, Math.PI);
      box(desk, 2.0, 0.06, 0.85, M.wood, 0, 0.76, 0);
      box(desk, 0.5, 0.72, 0.8, M.darkSteel, 0.7, 0.37, 0);
      for (let i = 0; i < 3; i++) box(desk, 0.36, 0.02, 0.02, M.silver, 0.7, 0.2 + i * 0.22, 0.41);
      box(desk, 0.05, 0.72, 0.75, M.darkSteel, -0.95, 0.37, 0);
      box(desk, 1.9, 0.3, 0.03, M.darkSteel, 0, 0.55, -0.4);
      // Dual monitors
      const monTexA = canvasTex(320, 200, (ctx, w, h) => {
        ctx.fillStyle = '#0b1220';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(52,211,153,0.35)';
        for (let x = 0; x < w; x += 20) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
        for (let y = 0; y < h; y += 20) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(30, 160);
        ctx.bezierCurveTo(90, 60, 180, 150, 280, 40);
        ctx.stroke();
        ctx.fillStyle = '#34d399';
        ctx.font = 'bold 18px monospace';
        ctx.fillText('ROUTE: ORCHARD 7', 14, 26);
      });
      const monTexB = canvasTex(320, 200, (ctx, w, h) => {
        ctx.fillStyle = '#111827';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 18px monospace';
        ctx.fillText('FLEET STATUS', 14, 28);
        const rows = [
          'ROBIN     READY',
          'BLUE JAY  READY',
          'KESTREL   READY',
          'SPARROW   SERVICE',
          'PEREGRINE READY',
          'PHOENIX   READY',
          'RAVEN     READY',
          'GULL      READY'
        ];
        ctx.font = '13px monospace';
        rows.forEach((r, i) => {
          ctx.fillStyle = r.includes('SERVICE') ? '#f97316' : '#4ade80';
          ctx.fillText(r, 14, 52 + i * 18);
        });
      });
      const mon = (tex, ox, ry) => {
        const m = new THREE.Group();
        m.position.set(ox, 0.79, -0.1);
        m.rotation.y = ry;
        desk.add(m);
        box(m, 0.25, 0.02, 0.18, M.black, 0, 0.01, 0);
        box(m, 0.05, 0.3, 0.04, M.black, 0, 0.16, -0.03);
        box(m, 0.62, 0.38, 0.04, M.black, 0, 0.42, 0);
        const s = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.34), new THREE.MeshBasicMaterial({ map: tex }));
        s.position.set(0, 0.42, 0.022);
        m.add(s);
      };
      mon(monTexA, -0.35, 0.18);
      mon(monTexB, 0.33, -0.18);
      box(desk, 0.5, 0.02, 0.16, M.black, 0, 0.8, 0.18);
      box(desk, 0.07, 0.025, 0.11, M.black, 0.38, 0.8, 0.2);
      cyl(desk, 0.045, 0.04, 0.11, 12, M.red, -0.75, 0.84, 0.15);
      // Desk lamp
      cyl(desk, 0.08, 0.09, 0.02, 12, M.black, -0.82, 0.8, -0.2);
      cyl(desk, 0.012, 0.012, 0.4, 6, M.black, -0.82, 0.98, -0.2, 0.3, 0, 0);
      const dl = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.12, 12, 1, true), lam(0x16a34a, { side: THREE.DoubleSide }));
      dl.position.set(-0.82, 1.16, -0.1);
      dl.rotation.x = 2.3;
      desk.add(dl);
      // PC tower with glowing front strip
      box(desk, 0.22, 0.48, 0.48, M.black, -0.6, 0.24, 0.05);
      box(desk, 0.012, 0.36, 0.01, M.glowBlue, -0.6, 0.28, 0.295);
      // Office chair
      const chair = placed(P, 18.4, BZ - 1.55, 0.35);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        box(chair, 0.05, 0.04, 0.34, M.black, Math.sin(a) * 0.16, 0.08, Math.cos(a) * 0.16, 0, a, 0);
        cyl(chair, 0.03, 0.03, 0.04, 8, M.black, Math.sin(a) * 0.32, 0.03, Math.cos(a) * 0.32, 0, 0, Math.PI / 2);
      }
      cyl(chair, 0.03, 0.03, 0.36, 8, M.silver, 0, 0.27, 0);
      box(chair, 0.5, 0.08, 0.48, M.black, 0, 0.48, 0);
      box(chair, 0.46, 0.55, 0.07, M.black, 0, 0.82, -0.24, -0.08, 0, 0);
      for (const sx of [-0.27, 0.27]) {
        box(chair, 0.04, 0.2, 0.04, M.black, sx, 0.6, 0);
        box(chair, 0.06, 0.03, 0.26, M.black, sx, 0.7, 0.02);
      }
      // Filing cabinet + whiteboard
      const fc = placed(P, 21.3, BZ - 0.4, Math.PI);
      box(fc, 0.5, 1.3, 0.6, M.steel, 0, 0.65, 0);
      for (let i = 0; i < 4; i++) box(fc, 0.2, 0.03, 0.03, M.silver, 0, 0.25 + i * 0.3, 0.31);
      cyl(fc, 0.12, 0.1, 0.18, 10, M.green, 0, 1.39, 0);
      const wb = canvasTex(512, 256, (ctx, w, h) => {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 10;
        ctx.strokeRect(0, 0, w, h);
        ctx.fillStyle = '#1d4ed8';
        ctx.font = 'bold 30px "Comic Sans MS", Arial';
        ctx.fillText('SHIFT GOALS', 28, 50);
        ctx.fillStyle = '#b91c1c';
        ctx.font = '26px "Comic Sans MS", Arial';
        ctx.fillText('- 40 trees in the truck!', 28, 98);
        ctx.fillText('- check oil + fuel', 28, 138);
        ctx.fillStyle = '#15803d';
        ctx.fillText('- buy the RAVEN', 28, 178);
        ctx.strokeStyle = '#111827';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(400, 150, 48, 22, 0, 0, Math.PI * 2);
        ctx.moveTo(330, 120);
        ctx.lineTo(470, 120);
        ctx.moveTo(400, 128);
        ctx.lineTo(400, 120);
        ctx.moveTo(448, 150);
        ctx.lineTo(500, 140);
        ctx.stroke();
      });
      const wbMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.5), new THREE.MeshLambertMaterial({ map: wb }));
      wbMesh.rotation.y = Math.PI;
      wbMesh.position.set(13.6, 2.3, BZ - 0.14);
      P.add(wbMesh);
      box(P, 3.0, 0.05, 0.12, M.silver, 13.6, 1.52, BZ - 0.2);
    }

    // ------------------------------------------------------------------ Misc
    _buildMisc() {
      const M = this.M;
      const P = this.props;
      // Airport tug parked by the west wall in the sun
      const tug = placed(this.gW, -19.2, 6.2, 0.55);
      box(tug, 1.42, 0.54, 2.75, M.yellow, 0, 0.58, 0);
      box(tug, 1.56, 0.14, 0.74, M.darkSteel, 0, 0.8, 0.86);
      box(tug, 1.56, 0.14, 0.74, M.darkSteel, 0, 0.8, -0.86);
      box(tug, 1.28, 0.3, 0.96, M.yellow, 0, 0.96, 0.78, 0.1, 0, 0);
      box(tug, 1.54, 0.22, 0.18, M.black, 0, 0.46, 1.44);
      box(tug, 1.54, 0.22, 0.18, M.black, 0, 0.46, -1.44);
      box(tug, 0.54, 0.14, 0.48, M.black, 0, 0.94, -0.14);
      box(tug, 0.54, 0.46, 0.12, M.black, 0, 1.2, -0.36);
      for (const px of [-0.58, 0.58]) for (const pz of [-0.46, 0.38]) box(tug, 0.06, 0.92, 0.06, M.darkSteel, px, 1.34, pz);
      box(tug, 1.28, 0.07, 0.96, M.darkSteel, 0, 1.82, -0.04);
      cyl(tug, 0.1, 0.12, 0.18, 10, new THREE.MeshBasicMaterial({ color: 0xfbbf24 }), 0, 1.94, -0.04);
      for (const wx of [-0.76, 0.76]) for (const wz of [-0.86, 0.86]) {
        cyl(tug, 0.34, 0.34, 0.26, 14, M.black, wx, 0.34, wz, 0, 0, Math.PI / 2);
        cyl(tug, 0.17, 0.17, 0.28, 10, M.silver, wx, 0.34, wz, 0, 0, Math.PI / 2);
      }
      cyl(tug, 0.045, 0.045, 2.2, 8, M.yellow, 0, 0.38, 2.52, Math.PI / 2, 0, 0);
      box(tug, 0.56, 0.08, 0.16, M.red, 0, 0.38, 3.62);

      // Fire extinguishers on wall brackets
      const ext = (g, x, z, ry) => {
        const e = placed(g, x, z, ry);
        cyl(e, 0.09, 0.09, 0.5, 12, M.red, 0, 1.0, 0);
        cyl(e, 0.03, 0.03, 0.08, 8, M.black, 0, 1.29, 0);
        box(e, 0.12, 0.03, 0.02, M.black, 0.05, 1.32, 0);
        box(e, 0.2, 0.06, 0.06, M.darkSteel, 0, 0.8, -0.08);
      };
      ext(this.gSW, -BX + 0.25, 16.2, Math.PI / 2);
      ext(this.gNE, BX - 0.25, -16.0, -Math.PI / 2);
      ext(this.gN, -12.6, -BZ + 0.25, 0);
      if (this.wide) return;

      // Traffic cones by the aircraft bay
      const cone = (x, z) => {
        const c = placed(P, x, z, 0);
        box(c, 0.36, 0.04, 0.36, M.black, 0, 0.02, 0);
        cyl(c, 0.04, 0.16, 0.6, 12, M.orange, 0, 0.33, 0);
        cyl(c, 0.105, 0.125, 0.09, 12, M.white, 0, 0.36, 0);
      };
      cone(11.9, 9.9);
      cone(-11.9, 9.9);
      cone(11.9, -9.9);

      // Wheel chocks + tow bar resting on the floor near the bay
      box(P, 0.3, 0.16, 0.22, M.yellow, 6.8, 0.08, 10.6, 0, 0.3, 0);
      box(P, 0.3, 0.16, 0.22, M.yellow, 7.3, 0.08, 10.7, 0, -0.2, 0);
      cyl(P, 0.04, 0.04, 2.4, 8, M.red, -8.5, 0.06, 10.8, 0, 0, Math.PI / 2 + 0.1);
    }

    // ------------------------------------------------------------------ Light beams + dust
    _buildBeamsAndDust() {
      const beamMat = new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color(0xfff0cc) },
          uOpacity: { value: 0.3 },
          uTime: { value: 0 }
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uOpacity;
          uniform float uTime;
          varying vec2 vUv;
          void main() {
            float side = pow(sin(3.14159 * clamp(vUv.x, 0.0, 1.0)), 1.6);
            float along = 1.0 - vUv.y * 0.82;
            float shimmer = 0.9 + 0.1 * sin(uTime * 0.7 + vUv.y * 6.0);
            gl_FragColor = vec4(uColor, uOpacity * side * along * shimmer);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide
      });
      this.beamMat = beamMat;

      const toFloor = (p) => {
        const t = (p.y - 0.02) / -SUN_DIR.y;
        return p.clone().addScaledVector(SUN_DIR, t);
      };
      this.beamVolumes = [];
      for (const win of WINDOWS) {
        const x = -HX;
        const W = [
          new THREE.Vector3(x, win.y1, win.z - win.w / 2),
          new THREE.Vector3(x, win.y1, win.z + win.w / 2),
          new THREE.Vector3(x, win.y0, win.z + win.w / 2),
          new THREE.Vector3(x, win.y0, win.z - win.w / 2)
        ];
        const F = W.map(toFloor);
        const pos = [];
        const uv = [];
        for (let i = 0; i < 4; i++) {
          const j = (i + 1) % 4;
          // two triangles: W_i, W_j, F_j / W_i, F_j, F_i
          const quad = [
            [W[i], 0, 0],
            [W[j], 1, 0],
            [F[j], 1, 1],
            [W[i], 0, 0],
            [F[j], 1, 1],
            [F[i], 0, 1]
          ];
          for (const [p, u, v] of quad) {
            pos.push(p.x, p.y, p.z);
            uv.push(u, v);
          }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        const beam = new THREE.Mesh(g, beamMat);
        beam.renderOrder = 5;
        beam.frustumCulled = false;
        this.fx.add(beam);
        this.beamVolumes.push({ W, F });
      }

      // Floating dust motes (dense inside the sun shafts, sparse in the rest of the hangar)
      const COUNT = 900;
      const positions = new Float32Array(COUNT * 3);
      const phases = new Float32Array(COUNT);
      const brights = new Float32Array(COUNT);
      const rng = this.rng;
      for (let i = 0; i < COUNT; i++) {
        let p;
        if (i < COUNT * 0.75) {
          const vol = this.beamVolumes[i % this.beamVolumes.length];
          const a = rng();
          const b = rng();
          const top = vol.W[0].clone().lerp(vol.W[1], a);
          const bot = vol.W[3].clone().lerp(vol.W[2], a);
          const start = top.lerp(bot, b);
          const end = toFloor(start);
          p = start.lerp(end, 0.05 + rng() * 0.9);
          p.x += (rng() - 0.5) * 0.4;
          p.z += (rng() - 0.5) * 0.4;
          brights[i] = 0.7 + rng() * 0.3;
        } else {
          p = new THREE.Vector3((rng() - 0.5) * HX * 1.8, 0.5 + rng() * (H - 2), (rng() - 0.5) * HZ * 1.8);
          brights[i] = 0.18 + rng() * 0.15;
        }
        positions[i * 3] = p.x;
        positions[i * 3 + 1] = p.y;
        positions[i * 3 + 2] = p.z;
        phases[i] = rng() * Math.PI * 2;
      }
      const dg = new THREE.BufferGeometry();
      dg.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      dg.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
      dg.setAttribute('aBright', new THREE.BufferAttribute(brights, 1));
      const dustMat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uSize: { value: 0.1 },
          uScale: { value: (this.renderer && this.renderer.getPixelRatio ? this.renderer.getPixelRatio() : 1) * 420.0 }
        },
        vertexShader: `
          attribute float aPhase;
          attribute float aBright;
          uniform float uTime;
          uniform float uSize;
          uniform float uScale;
          varying float vBright;
          void main() {
            vec3 p = position;
            p.x += sin(uTime * 0.21 + aPhase) * 0.35;
            p.y += sin(uTime * 0.13 + aPhase * 1.7) * 0.45;
            p.z += cos(uTime * 0.17 + aPhase * 1.3) * 0.35;
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            vBright = aBright * (0.75 + 0.25 * sin(uTime * 1.3 + aPhase * 3.0));
            gl_PointSize = uSize * uScale / max(0.5, -mv.z);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: `
          varying float vBright;
          void main() {
            vec2 c = gl_PointCoord - 0.5;
            float d = length(c);
            float a = smoothstep(0.5, 0.0, d);
            gl_FragColor = vec4(vec3(1.0, 0.95, 0.82), a * vBright);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      this.dustMat = dustMat;
      const dust = new THREE.Points(dg, dustMat);
      dust.frustumCulled = false;
      dust.renderOrder = 6;
      this.fx.add(dust);
    }

    update(dt) {
      this.time += dt;
      if (this.beamMat) this.beamMat.uniforms.uTime.value = this.time;
      if (this.dustMat) this.dustMat.uniforms.uTime.value = this.time;
    }
  }

  window.HangarEnvironment = HangarEnvironment;
})();
