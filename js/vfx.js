/* ============================================================================
 * Heli-Harvest — 3D Cel-Shaded Visual Effects System (js/vfx.js)
 * Three.js r147.0 UMD (global THREE), zero per-frame allocations, pooled VFX.
 * ========================================================================== */
(function (global) {
  'use strict';

  var THREE = global.THREE;
  if (!THREE) {
    console.warn('[VfxSystem] THREE global not found.');
    return;
  }

  /* --------------------------------------------------------------------------
   * Per-Model Exhaust Nozzle Defaults (Heli local space: +Z nose, -Z tail, +Y up)
   * ------------------------------------------------------------------------ */
  var EXHAUST_CONFIG = {
    r22: [
      { pos: [0.0, -0.45, -1.28], dir: [0.0, -0.10, -1.0], radius: 0.22, isPiston: true }
    ],
    service1a: [
      { pos: [0.0, 0.36, -2.80], dir: [0.0, 0.0, -1.0], radius: 0.30, isPiston: false }
    ],
    md500: [
      { pos: [0.0, 1.40, -1.73], dir: [0.0, 0.04, -1.0], radius: 0.24, isPiston: false }
    ],
    littlebird: [
      { pos: [0.46, 1.18, -2.00], dir: [0.12, 0.04, -1.0], radius: 0.26, isPiston: false },
      { pos: [-0.46, 1.18, -2.00], dir: [-0.12, 0.04, -1.0], radius: 0.26, isPiston: false }
    ],
    phoenix: [
      { pos: [0.72, 2.08, -2.02], dir: [0.92, 0.08, -0.35], radius: 0.30, isPiston: false },
      { pos: [-0.72, 2.08, -2.02], dir: [-0.92, 0.08, -0.35], radius: 0.30, isPiston: false }
    ],
    uh60: [
      { pos: [0.24, 2.18, -3.32], dir: [0.06, 0.22, -0.97], radius: 0.26, isPiston: false },
      { pos: [-0.24, 2.18, -3.32], dir: [-0.06, 0.22, -0.97], radius: 0.26, isPiston: false }
    ],
    gull: [
      { pos: [0.87, 2.17, -3.36], dir: [0.32, 0.08, -0.94], radius: 0.28, isPiston: false },
      { pos: [-0.87, 2.17, -3.36], dir: [-0.32, 0.08, -0.94], radius: 0.28, isPiston: false }
    ],
    bluejay: [
      { pos: [0.06, -0.76, -0.82], dir: [0.08, -0.26, -0.96], radius: 0.18, isPiston: true }
    ],
    spark: [], // 100% electric eVTOL — zero exhaust smoke or heat shimmer!
    panther: [
      { pos: [-0.02, 0.91, -2.82], dir: [0.0, 0.22, -0.97], radius: 0.24, isPiston: false }
    ],
    albatross: [
      { pos: [0.46, 1.33, -2.65], dir: [0.24, 0.10, -0.96], radius: 0.24, isPiston: false },
      { pos: [-0.46, 1.33, -2.65], dir: [-0.24, 0.10, -0.96], radius: 0.24, isPiston: false }
    ],
    paladin: [
      { pos: [1.08, 1.60, -1.68], dir: [0.58, 0.10, -0.81], radius: 0.30, isPiston: false },
      { pos: [-1.08, 1.60, -1.68], dir: [-0.58, 0.10, -0.81], radius: 0.30, isPiston: false }
    ]
  };

  /* --------------------------------------------------------------------------
   * Scratch Objects (Zero per-frame allocations)
   * ------------------------------------------------------------------------ */
  var UP_VEC = new THREE.Vector3(0, 1, 0);
  var _v0 = new THREE.Vector3();
  var _v1 = new THREE.Vector3();
  var _v2 = new THREE.Vector3();
  var _v3 = new THREE.Vector3();
  var _scaleVec = new THREE.Vector3();
  var _quat = new THREE.Quaternion();
  var _euler = new THREE.Euler();
  var _mat4 = new THREE.Matrix4();
  var _zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
  var _color = new THREE.Color();

  /* --------------------------------------------------------------------------
   * Cel-Shaded Palette Constants
   * ------------------------------------------------------------------------ */
  var INK_HEX = 0x0b0f17;

  var FIRE_COLORS = [
    new THREE.Color(0xfde047), // 0: bright comic yellow core
    new THREE.Color(0xf97316), // 1: vivid comic orange
    new THREE.Color(0xea580c), // 2: deep red-orange
    new THREE.Color(0xdc2626), // 3: fiery red
    new THREE.Color(0x1f2937), // 4: dark charcoal smoke
    new THREE.Color(0x27303f)  // 5: outer billowing charcoal
  ];

  var SPARK_COLORS = [
    new THREE.Color(0xffffff),
    new THREE.Color(0xfacc15),
    new THREE.Color(0xff6b00),
    new THREE.Color(0xea580c)
  ];

  var NEEDLE_COLORS = [
    new THREE.Color(0x14532d),
    new THREE.Color(0x15803d),
    new THREE.Color(0x16a34a),
    new THREE.Color(0x15803d),
    new THREE.Color(0x14532d)
  ];

  var BARK_COLORS = [
    new THREE.Color(0x6b4226),
    new THREE.Color(0x854d0e),
    new THREE.Color(0x5c361e),
    new THREE.Color(0x784421)
  ];

  var DEBRIS_HOT = new THREE.Color(0xff6b00);
  var DEBRIS_GOLD = new THREE.Color(0xf97316);
  var DEBRIS_CHAR = new THREE.Color(0x111827);

  var DUST_GROUND_COLORS = [0x78553a, 0x63432b, 0x8c6240];
  var DUST_WALL_COLORS = [0x5c6b57, 0x4a5946, 0x6b7c65];
  var DUST_SLICE_COLORS = [0x16a34a, 0x15803d, 0x22c55e];
  var METAL_SMOKE_COLORS = [0x475569, 0x334155, 0x526071];
  var EXHAUST_WISP_COLORS = [0x334155, 0x475569];

  /* --------------------------------------------------------------------------
   * Helpers: Stepped Toon Gradient & Custom Geometries
   * ------------------------------------------------------------------------ */
  function createToonGradientTexture() {
    var data = new Uint8Array([
      95, 95, 95, 255,
      180, 180, 180, 255,
      255, 255, 255, 255
    ]);
    var tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
  }

  function createStarburstGeometry(points, outerRadius, innerRadius, thickness) {
    var count = points * 2;
    var positions = [];
    var i, angle, r, x, y, z, nextAngle, nextR, nx, ny, nz;

    for (i = 0; i < count; i++) {
      angle = (i / count) * Math.PI * 2;
      r = (i % 2 === 0) ? outerRadius : innerRadius;
      x = Math.cos(angle) * r;
      y = Math.sin(angle) * r;
      z = (i % 2 === 0) ? ((i % 4 === 0) ? 0.08 : -0.08) : 0.0;

      nextAngle = ((i + 1) / count) * Math.PI * 2;
      nextR = ((i + 1) % 2 === 0) ? outerRadius : innerRadius;
      nx = Math.cos(nextAngle) * nextR;
      ny = Math.sin(nextAngle) * nextR;
      nz = ((i + 1) % 2 === 0) ? (((i + 1) % 4 === 0) ? 0.08 : -0.08) : 0.0;

      // Front face triangle
      positions.push(0, 0, thickness, x, y, z, nx, ny, nz);
      // Back face triangle (reversed winding)
      positions.push(0, 0, -thickness, nx, ny, nz, x, y, z);
    }

    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.computeVertexNormals();
    return geo;
  }

  function createNeedleTuftGeometry() {
    // Crisp flat-diamond pine needle cluster (2 crossed diamond fronds, bold comic scale)
    var positions = [
      // Frond A (XY plane)
      0, 0.42, 0,   -0.20, 0.0, 0.03,   0, -0.28, 0,
      0, 0.42, 0,    0, -0.28, 0,       0.20, 0.0, -0.03,
      // Frond B (ZY plane, angled)
      0, 0.38, 0,    0.03, -0.02, -0.20, 0, -0.26, 0,
      0, 0.38, 0,    0, -0.26, 0,       -0.03, -0.02, 0.20
    ];
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.computeVertexNormals();
    return geo;
  }

  /* --------------------------------------------------------------------------
   * Heat Shimmer GLSL Shaders
   * ------------------------------------------------------------------------ */
  var HEAT_SHIMMER_VERT = [
    'uniform float uTime;',
    'uniform float uPower;',
    'varying vec3 vLocalPos;',
    'varying vec3 vViewNormal;',
    'varying vec3 vViewDir;',
    'void main() {',
    '  vec3 pos = position;',
    '  float n1 = sin(pos.x * 11.0 + uTime * 16.0 + pos.y * 8.0);',
    '  float n2 = cos(pos.z * 13.0 - uTime * 19.0 + pos.y * 10.0);',
    '  float n3 = sin((pos.x - pos.z) * 9.0 - uTime * 23.0);',
    '  float amp = (0.10 + 0.08 * uPower);',
    '  pos += normal * ((n1 * 0.45 + n2 * 0.35 + n3 * 0.20) * amp);',
    '  vLocalPos = pos;',
    '  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);',
    '  vViewNormal = normalize(normalMatrix * normal);',
    '  vViewDir = normalize(-mvPos.xyz);',
    '  gl_Position = projectionMatrix * mvPos;',
    '}'
  ].join('\n');

  var HEAT_SHIMMER_FRAG = [
    'uniform float uTime;',
    'uniform float uPower;',
    'uniform float uIsPiston;',
    'uniform vec3 uColorHot;',
    'uniform vec3 uColorCool;',
    'varying vec3 vLocalPos;',
    'varying vec3 vViewNormal;',
    'varying vec3 vViewDir;',
    'void main() {',
    '  float ndotv = abs(dot(normalize(vViewNormal), normalize(vViewDir)));',
    '  float softRound = pow(ndotv, 1.65);',
    '  float ripple1 = sin(vLocalPos.y * 26.0 - uTime * 28.0 + vLocalPos.x * 14.0) * 0.5 + 0.5;',
    '  float ripple2 = cos(vLocalPos.y * 38.0 - uTime * 36.0 - vLocalPos.z * 18.0) * 0.5 + 0.5;',
    '  float band = smoothstep(0.22, 0.85, ripple1 * 0.6 + ripple2 * 0.4);',
    '  float peakAlpha = mix(0.28, 0.16, uIsPiston);',
    '  float powerFactor = clamp(0.45 + 0.55 * uPower, 0.3, 1.15);',
    '  float alpha = softRound * mix(0.30, 1.0, band) * peakAlpha * powerFactor;',
    '  if (alpha < 0.008) discard;',
    '  vec3 col = mix(uColorHot, uColorCool, 1.0 - band * 0.7);',
    '  gl_FragColor = vec4(col, alpha);',
    '}'
  ].join('\n');

  function createHeatShimmerMaterial(isPiston) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0.0 },
        uPower: { value: 0.5 },
        uIsPiston: { value: isPiston ? 1.0 : 0.0 },
        uColorHot: { value: new THREE.Color(1.0, 0.86, 0.65) },
        uColorCool: { value: new THREE.Color(0.35, 0.42, 0.50) }
      },
      vertexShader: HEAT_SHIMMER_VERT,
      fragmentShader: HEAT_SHIMMER_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending
    });
  }

  function randRange(min, max) {
    return min + Math.random() * (max - min);
  }

  function readOrigin(origin, out) {
    if (origin) {
      out.set(origin.x || 0, origin.y || 0, origin.z || 0);
    } else {
      out.set(0, 0, 0);
    }
    return out;
  }

  function readNormal(normalDir, out) {
    if (normalDir) {
      out.set(normalDir.x || 0, normalDir.y || 0, normalDir.z || 0);
      if (out.lengthSq() > 0.0001) {
        return out.normalize();
      }
    }
    return out.set(0, 1, 0);
  }

  /* --------------------------------------------------------------------------
   * VfxSystem
   * ------------------------------------------------------------------------ */
  class VfxSystem {
    constructor(scene) {
      this.scene = scene || null;
      this.group = new THREE.Group();
      this.group.name = 'VfxSystemRoot';
      if (this.scene) {
        this.scene.add(this.group);
      }

      this._elapsed = 0;
      this._toonGradient = createToonGradientTexture();

      // Shared ink outline material (BackSide cel-shaded comic outline)
      this._inkOutlineMat = new THREE.MeshBasicMaterial({
        color: INK_HEX,
        side: THREE.BackSide
      });

      // Initialize all pools
      this._initSparkPool(110);
      this._initPuffPool(80);
      this._initStarPool(8);
      this._initShockwavePool(6);
      this._initDebrisPool(36);
      this._initTreePool(64, 40);
      this._initExhaustWispPool(120);

      // Per-aircraft exhaust shimmer entries: key -> { modelId, ports: [...] }
      this.exhaustEntries = new Map();
    }

    /* ------------------------------------------------------------------------
     * Pool Initializers
     * ---------------------------------------------------------------------- */
    _initSparkPool(count) {
      var geo = new THREE.OctahedronGeometry(0.062, 0);
      var mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      var mesh = new THREE.InstancedMesh(geo, mat, count);
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

      this._sparkMesh = mesh;
      this._sparkCount = count;
      this._sparkCursor = 0;
      this._sparks = new Array(count);

      for (var i = 0; i < count; i++) {
        mesh.setMatrixAt(i, _zeroMat);
        mesh.setColorAt(i, SPARK_COLORS[0]);
        this._sparks[i] = {
          active: false,
          age: 0,
          life: 0.4,
          px: 0, py: 0, pz: 0,
          vx: 0, vy: 0, vz: 0,
          width: 1.0,
          stretch: 1.0,
          gravity: 22.0
        };
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      this.group.add(mesh);
    }

    _initPuffPool(count) {
      var geo = new THREE.IcosahedronGeometry(1.0, 1);
      this._puffGeo = geo;
      this._puffCount = count;
      this._puffCursor = 0;
      this._puffs = new Array(count);

      for (var i = 0; i < count; i++) {
        var mat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          fog: true
        });
        var mesh = new THREE.Mesh(geo, mat);
        mesh.visible = false;
        mesh.frustumCulled = false;

        var outline = new THREE.Mesh(geo, this._inkOutlineMat);
        outline.scale.setScalar(1.09);
        mesh.add(outline);

        this.group.add(mesh);

        this._puffs[i] = {
          active: false,
          mode: 0, // 0 = fire->smoke ramp, 1 = solid tint dust/smoke
          age: 0,
          life: 1.0,
          px: 0, py: 0, pz: 0,
          vx: 0, vy: 0, vz: 0,
          rx: 0, ry: 0, rz: 0,
          vrx: 0, vry: 0, vrz: 0,
          startScale: 0.4,
          peakScale: 1.2,
          buoyancy: 3.0,
          drag: 2.2,
          baseColorHex: 0x94a3b8,
          mesh: mesh,
          mat: mat
        };
      }
    }

    _initStarPool(count) {
      var geo = createStarburstGeometry(9, 1.0, 0.36, 0.22);
      this._starGeo = geo;
      this._starCount = count;
      this._starCursor = 0;
      this._stars = new Array(count);

      for (var i = 0; i < count; i++) {
        var mat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
        var mesh = new THREE.Mesh(geo, mat);
        mesh.visible = false;
        mesh.frustumCulled = false;

        var outline = new THREE.Mesh(geo, this._inkOutlineMat);
        outline.scale.setScalar(1.13);
        mesh.add(outline);

        this.group.add(mesh);

        this._stars[i] = {
          active: false,
          age: 0,
          life: 0.16,
          maxScale: 1.0,
          spin: 8.0,
          mesh: mesh,
          mat: mat
        };
      }
    }

    _initShockwavePool(count) {
      var geo = new THREE.TorusGeometry(0.9, 0.13, 6, 24);
      geo.rotateX(Math.PI * 0.5);
      var outlineGeo = new THREE.TorusGeometry(0.9, 0.19, 6, 24);
      outlineGeo.rotateX(Math.PI * 0.5);

      this._shockGeo = geo;
      this._shockOutlineGeo = outlineGeo;
      this._shockCount = count;
      this._shockCursor = 0;
      this._shockwaves = new Array(count);

      for (var i = 0; i < count; i++) {
        var mat = new THREE.MeshBasicMaterial({
          color: 0xfef08a,
          transparent: true,
          opacity: 0.95,
          depthWrite: false
        });
        var outlineMat = new THREE.MeshBasicMaterial({
          color: INK_HEX,
          side: THREE.BackSide,
          transparent: true,
          opacity: 0.9,
          depthWrite: false
        });
        var mesh = new THREE.Mesh(geo, mat);
        mesh.visible = false;
        mesh.frustumCulled = false;

        var outline = new THREE.Mesh(outlineGeo, outlineMat);
        mesh.add(outline);

        this.group.add(mesh);

        this._shockwaves[i] = {
          active: false,
          age: 0,
          life: 0.42,
          startRadius: 0.4,
          endRadius: 6.0,
          mesh: mesh,
          mat: mat,
          outlineMat: outlineMat
        };
      }
    }

    _initDebrisPool(count) {
      var geo = new THREE.BoxGeometry(0.32, 0.22, 0.42);
      var mat = new THREE.MeshToonMaterial({
        color: 0xffffff,
        gradientMap: this._toonGradient
      });
      var mesh = new THREE.InstancedMesh(geo, mat, count);
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

      this._debrisMesh = mesh;
      this._debrisCount = count;
      this._debrisCursor = 0;
      this._debris = new Array(count);

      for (var i = 0; i < count; i++) {
        mesh.setMatrixAt(i, _zeroMat);
        mesh.setColorAt(i, DEBRIS_HOT);
        this._debris[i] = {
          active: false,
          age: 0,
          life: 1.4,
          px: 0, py: 0, pz: 0,
          vx: 0, vy: 0, vz: 0,
          rx: 0, ry: 0, rz: 0,
          vrx: 0, vry: 0, vrz: 0,
          scale: 1.0,
          hot: true
        };
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      this.group.add(mesh);
    }

    _initTreePool(needleCount, barkCount) {
      var i;
      // Pine needle tufts
      var needleGeo = createNeedleTuftGeometry();
      var needleMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        side: THREE.DoubleSide
      });
      var needleMesh = new THREE.InstancedMesh(needleGeo, needleMat, needleCount);
      needleMesh.frustumCulled = false;
      needleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

      this._needleMesh = needleMesh;
      this._needleCount = needleCount;
      this._needleCursor = 0;
      this._needles = new Array(needleCount);

      for (i = 0; i < needleCount; i++) {
        needleMesh.setMatrixAt(i, _zeroMat);
        needleMesh.setColorAt(i, NEEDLE_COLORS[0]);
        this._needles[i] = {
          active: false,
          age: 0,
          life: 1.0,
          px: 0, py: 0, pz: 0,
          vx: 0, vy: 0, vz: 0,
          rx: 0, ry: 0, rz: 0,
          vrx: 0, vry: 0, vrz: 0,
          scale: 1.0
        };
      }
      needleMesh.instanceMatrix.needsUpdate = true;
      if (needleMesh.instanceColor) needleMesh.instanceColor.needsUpdate = true;
      this.group.add(needleMesh);

      // Bark / wood-chip splinters
      var barkGeo = new THREE.BoxGeometry(0.16, 0.52, 0.11);
      var barkMat = new THREE.MeshToonMaterial({
        color: 0xffffff,
        gradientMap: this._toonGradient
      });
      var barkMesh = new THREE.InstancedMesh(barkGeo, barkMat, barkCount);
      barkMesh.frustumCulled = false;
      barkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

      this._barkMesh = barkMesh;
      this._barkCount = barkCount;
      this._barkCursor = 0;
      this._barks = new Array(barkCount);

      for (i = 0; i < barkCount; i++) {
        barkMesh.setMatrixAt(i, _zeroMat);
        barkMesh.setColorAt(i, BARK_COLORS[0]);
        this._barks[i] = {
          active: false,
          age: 0,
          life: 1.0,
          px: 0, py: 0, pz: 0,
          vx: 0, vy: 0, vz: 0,
          rx: 0, ry: 0, rz: 0,
          vrx: 0, vry: 0, vrz: 0,
          scale: 1.0
        };
      }
      barkMesh.instanceMatrix.needsUpdate = true;
      if (barkMesh.instanceColor) barkMesh.instanceColor.needsUpdate = true;
      this.group.add(barkMesh);
    }

    _initExhaustWispPool(count) {
      var geo = new THREE.IcosahedronGeometry(1.0, 0);
      this._wispGeo = geo;
      this._wispCount = count;
      this._wispCursor = 0;
      this._wisps = new Array(count);

      for (var i = 0; i < count; i++) {
        var mat = new THREE.MeshBasicMaterial({
          color: 0x334155,
          transparent: true,
          opacity: 0.0,
          depthWrite: false
        });
        var mesh = new THREE.Mesh(geo, mat);
        mesh.visible = false;
        mesh.frustumCulled = false;
        this.group.add(mesh);

        this._wisps[i] = {
          active: false,
          age: 0,
          life: 0.7,
          px: 0, py: 0, pz: 0,
          vx: 0, vy: 0, vz: 0,
          rx: 0, ry: 0, rz: 0,
          vrx: 0, vry: 0, vrz: 0,
          startScale: 0.35,
          endScale: 1.4,
          maxOpacity: 0.16,
          mesh: mesh,
          mat: mat
        };
      }
    }

    /* ------------------------------------------------------------------------
     * Low-Level Pool Spawners
     * ---------------------------------------------------------------------- */
    _emitSpark(px, py, pz, vx, vy, vz, life, width, stretch, gravity) {
      var idx = this._sparkCursor;
      this._sparkCursor = (idx + 1) % this._sparkCount;
      var s = this._sparks[idx];
      s.active = true;
      s.age = 0;
      s.life = life;
      s.px = px; s.py = py; s.pz = pz;
      s.vx = vx; s.vy = vy; s.vz = vz;
      s.width = width;
      s.stretch = stretch;
      s.gravity = gravity;
    }

    _emitPuff(mode, px, py, pz, vx, vy, vz, life, startScale, peakScale, buoyancy, drag, colorHex) {
      var idx = this._puffCursor;
      this._puffCursor = (idx + 1) % this._puffCount;
      var p = this._puffs[idx];
      p.active = true;
      p.mode = mode;
      p.age = 0;
      p.life = life;
      p.px = px; p.py = py; p.pz = pz;
      p.vx = vx; p.vy = vy; p.vz = vz;
      p.rx = randRange(0, 6.28);
      p.ry = randRange(0, 6.28);
      p.rz = randRange(0, 6.28);
      p.vrx = randRange(-2.5, 2.5);
      p.vry = randRange(-2.5, 2.5);
      p.vrz = randRange(-2.5, 2.5);
      p.startScale = startScale;
      p.peakScale = peakScale;
      p.buoyancy = buoyancy;
      p.drag = drag;
      p.baseColorHex = colorHex || 0x94a3b8;

      if (mode === 0) {
        // Inner core fireball: bright yellow -> orange -> red-orange
        p.mat.color.copy(FIRE_COLORS[0]);
      } else if (mode === 2) {
        // Mid fireball: starts immediately vivid orange -> red -> charcoal
        p.mat.color.copy(FIRE_COLORS[1]);
      } else if (mode === 3) {
        // Outer billowing charcoal smoke framing the fire
        p.mat.color.setHex(p.baseColorHex || 0x27303f);
      } else {
        p.mat.color.setHex(p.baseColorHex);
      }

      p.mesh.position.set(px, py, pz);
      p.mesh.scale.setScalar(startScale);
      p.mesh.visible = true;
    }

    _emitStar(px, py, pz, maxScale, life, colorHex) {
      var idx = this._starCursor;
      this._starCursor = (idx + 1) % this._starCount;
      var st = this._stars[idx];
      st.active = true;
      st.age = 0;
      st.life = life || 0.16;
      st.maxScale = maxScale || 1.0;
      st.spin = (Math.random() < 0.5 ? -1 : 1) * randRange(7.0, 13.0);
      st.mat.color.setHex(colorHex || 0xfffbeb);
      st.mesh.position.set(px, py, pz);
      st.mesh.rotation.set(randRange(0, 6.28), randRange(0, 6.28), randRange(0, 6.28));
      st.mesh.scale.setScalar(maxScale * 0.5);
      st.mesh.visible = true;
    }

    _emitShockwave(px, py, pz, startRadius, endRadius, life, colorHex) {
      var idx = this._shockCursor;
      this._shockCursor = (idx + 1) % this._shockCount;
      var sw = this._shockwaves[idx];
      sw.active = true;
      sw.age = 0;
      sw.life = life || 0.42;
      sw.startRadius = startRadius;
      sw.endRadius = endRadius;
      sw.mat.color.setHex(colorHex || 0xfef08a);
      sw.mat.opacity = 0.95;
      sw.outlineMat.opacity = 0.9;
      sw.mesh.position.set(px, py, pz);
      sw.mesh.scale.set(startRadius, 1.0, startRadius);
      sw.mesh.visible = true;
    }

    _emitDebris(px, py, pz, vx, vy, vz, life, scale, hot) {
      var idx = this._debrisCursor;
      this._debrisCursor = (idx + 1) % this._debrisCount;
      var d = this._debris[idx];
      d.active = true;
      d.age = 0;
      d.life = life;
      d.px = px; d.py = py; d.pz = pz;
      d.vx = vx; d.vy = vy; d.vz = vz;
      d.rx = randRange(0, 6.28);
      d.ry = randRange(0, 6.28);
      d.rz = randRange(0, 6.28);
      d.vrx = randRange(-10, 10);
      d.vry = randRange(-10, 10);
      d.vrz = randRange(-10, 10);
      d.scale = scale;
      d.hot = hot;
    }

    _emitNeedle(px, py, pz, vx, vy, vz, life, scale, colorIdx) {
      var idx = this._needleCursor;
      this._needleCursor = (idx + 1) % this._needleCount;
      var n = this._needles[idx];
      n.active = true;
      n.age = 0;
      n.life = life;
      n.px = px; n.py = py; n.pz = pz;
      n.vx = vx; n.vy = vy; n.vz = vz;
      n.rx = randRange(0, 6.28);
      n.ry = randRange(0, 6.28);
      n.rz = randRange(0, 6.28);
      n.vrx = randRange(-8, 8);
      n.vry = randRange(-8, 8);
      n.vrz = randRange(-8, 8);
      n.scale = scale;
      this._needleMesh.setColorAt(idx, NEEDLE_COLORS[colorIdx % NEEDLE_COLORS.length]);
      if (this._needleMesh.instanceColor) this._needleMesh.instanceColor.needsUpdate = true;
    }

    _emitBark(px, py, pz, vx, vy, vz, life, scale, colorIdx) {
      var idx = this._barkCursor;
      this._barkCursor = (idx + 1) % this._barkCount;
      var b = this._barks[idx];
      b.active = true;
      b.age = 0;
      b.life = life;
      b.px = px; b.py = py; b.pz = pz;
      b.vx = vx; b.vy = vy; b.vz = vz;
      b.rx = randRange(0, 6.28);
      b.ry = randRange(0, 6.28);
      b.rz = randRange(0, 6.28);
      b.vrx = randRange(-11, 11);
      b.vry = randRange(-11, 11);
      b.vrz = randRange(-11, 11);
      b.scale = scale;
      this._barkMesh.setColorAt(idx, BARK_COLORS[colorIdx % BARK_COLORS.length]);
      if (this._barkMesh.instanceColor) this._barkMesh.instanceColor.needsUpdate = true;
    }

    _emitExhaustWisp(px, py, pz, vx, vy, vz, radius, isPiston, power) {
      var idx = this._wispCursor;
      this._wispCursor = (idx + 1) % this._wispCount;
      var w = this._wisps[idx];
      w.active = true;
      w.age = 0;
      w.life = isPiston ? randRange(0.50, 0.80) : randRange(0.65, 1.05);
      w.px = px; w.py = py; w.pz = pz;
      w.vx = vx; w.vy = vy; w.vz = vz;
      w.rx = randRange(0, 6.28);
      w.ry = randRange(0, 6.28);
      w.rz = randRange(0, 6.28);
      w.vrx = randRange(-2.0, 2.0);
      w.vry = randRange(-2.0, 2.0);
      w.vrz = randRange(-2.0, 2.0);
      var radScale = Math.max(0.65, Math.min(1.15, radius / 0.30));
      w.startScale = randRange(0.14, 0.22) * radScale;
      w.endScale = randRange(0.45, 0.72) * radScale;
      var pFactor = Math.max(0.45, Math.min(1.1, 0.65 + 0.40 * power));
      // Very faint exhaust smoke wisps right out of the exhaust port
      w.maxOpacity = (isPiston ? 0.09 : 0.16) * pFactor;

      // Sooty dark-gray tint so wisps read clearly against bright sky & snow
      w.mat.color.setHex(EXHAUST_WISP_COLORS[idx & 1]);
      w.mat.opacity = 0.0;
      w.mesh.position.set(px, py, pz);
      w.mesh.scale.setScalar(w.startScale);
      w.mesh.visible = true;
    }

    /* ------------------------------------------------------------------------
     * Public API: Gameplay VFX Spawners
     * ---------------------------------------------------------------------- */
    spawnMetalSparks(origin, normalDir, intensity) {
      var inten = (intensity === undefined || intensity === null) ? 1.0 : Math.max(0.2, Math.min(intensity, 3.0));
      var o = readOrigin(origin, _v0);
      var n = readNormal(normalDir, _v1);

      // 1. Crisp fiery gold-orange comic starburst at contact point (0.75m max radius)
      this._emitStar(
        o.x + n.x * 0.12,
        o.y + n.y * 0.12,
        o.z + n.z * 0.12,
        0.75 * Math.min(1.25, Math.sqrt(inten)),
        0.15,
        0xfde047
      );

      // 2. 26-34 high-contrast directional spark streaks fanning outward from normalDir
      var sparkCount = Math.min(44, Math.max(26, Math.round(30 * inten)));
      for (var i = 0; i < sparkCount; i++) {
        var speed = randRange(9.5, 22.0) * (0.8 + 0.3 * inten);
        var spread = 0.85;
        var dx = n.x * 1.15 + randRange(-spread, spread);
        var dy = n.y * 1.15 + randRange(-0.25, spread);
        var dz = n.z * 1.15 + randRange(-spread, spread);
        var len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1.0;
        dx /= len; dy /= len; dz /= len;

        this._emitSpark(
          o.x + randRange(-0.10, 0.10),
          o.y + randRange(-0.10, 0.10),
          o.z + randRange(-0.10, 0.10),
          dx * speed,
          dy * speed + randRange(1.2, 4.0),
          dz * speed,
          randRange(0.28, 0.58),
          randRange(0.95, 1.35),
          randRange(1.35, 2.05),
          21.0
        );
      }

      // 3. Only 2-3 small quick dark-gray metallic smoke wisps (0.14..0.24m -> max 0.40m)
      var puffCount = Math.min(3, Math.max(2, Math.round(2.4 * inten)));
      for (var p = 0; p < puffCount; p++) {
        var col = METAL_SMOKE_COLORS[p % METAL_SMOKE_COLORS.length];
        this._emitPuff(
          1,
          o.x + randRange(-0.18, 0.18),
          o.y + randRange(-0.14, 0.18),
          o.z + randRange(-0.18, 0.18),
          n.x * randRange(1.0, 2.6) + randRange(-1.1, 1.1),
          n.y * randRange(0.8, 2.2) + randRange(0.5, 1.5),
          n.z * randRange(1.0, 2.6) + randRange(-1.1, 1.1),
          randRange(0.36, 0.56),
          randRange(0.14, 0.24),
          randRange(0.30, 0.40),
          1.8,
          3.2,
          col
        );
      }
    }

    spawnCelExplosion(origin, scale) {
      var sc = (scale === undefined || scale === null) ? 1.0 : Math.max(0.3, Math.min(scale, 3.5));
      var o = readOrigin(origin, _v0);
      var i, theta, elev, horiz, spd;

      // 1. Crisp comic flash star at core (vivid yellow-orange)
      this._emitStar(o.x, o.y + 0.4 * sc, o.z, 2.1 * sc, 0.18, 0xfde047);

      // 2. Vivid comic orange-gold shockwave ring(s) with bold dark outline
      this._emitShockwave(o.x, o.y + 0.18, o.z, 0.55 * sc, 7.6 * sc, 0.46, 0xf97316);
      if (sc >= 0.85) {
        this._emitShockwave(o.x, o.y + 0.32, o.z, 0.35 * sc, 5.2 * sc, 0.32, 0xfacc15);
      }

      // 3a. Inner core puffs (4-5 puffs): bright yellow -> vivid orange -> red-orange
      var coreCount = Math.min(6, Math.max(4, Math.round(4.5 * Math.sqrt(sc))));
      for (i = 0; i < coreCount; i++) {
        theta = (i / coreCount) * Math.PI * 2 + randRange(-0.4, 0.4);
        spd = randRange(3.2, 6.8) * Math.sqrt(sc);
        this._emitPuff(
          0,
          o.x + randRange(-0.85, 0.85) * sc,
          o.y + randRange(0.0, 1.1) * sc,
          o.z + randRange(-0.85, 0.85) * sc,
          Math.cos(theta) * spd,
          randRange(2.4, 5.8) * Math.sqrt(sc),
          Math.sin(theta) * spd,
          randRange(0.65, 1.05) * (0.85 + 0.2 * sc),
          randRange(0.65, 1.15) * sc,
          randRange(1.25, 1.85) * sc,
          randRange(3.4, 5.2),
          randRange(2.2, 3.0),
          0xfde047
        );
      }

      // 3b. Mid fireball puffs (10-12 puffs): vivid orange -> fiery red -> dark charcoal
      var midCount = Math.min(14, Math.max(10, Math.round(11 * Math.sqrt(sc))));
      for (i = 0; i < midCount; i++) {
        theta = (i / midCount) * Math.PI * 2 + randRange(-0.35, 0.35);
        elev = randRange(-0.1, 0.85);
        horiz = Math.cos(elev);
        spd = randRange(5.5, 13.5) * Math.sqrt(sc);
        this._emitPuff(
          2,
          o.x + randRange(-1.85, 1.85) * sc,
          o.y + randRange(0.0, 1.95) * sc,
          o.z + randRange(-1.85, 1.85) * sc,
          Math.cos(theta) * horiz * spd,
          Math.sin(elev) * spd + randRange(2.2, 5.2),
          Math.sin(theta) * horiz * spd,
          randRange(0.95, 1.55) * (0.85 + 0.2 * sc),
          randRange(0.55, 1.35) * sc,
          randRange(1.30, 2.05) * sc,
          randRange(3.6, 5.8),
          randRange(2.0, 2.9),
          0xf97316
        );
      }

      // 3c. Outer billowing dark charcoal smoke puffs (10-12 puffs) framing the bright fire
      var smokeCount = Math.min(14, Math.max(10, Math.round(11 * Math.sqrt(sc))));
      for (i = 0; i < smokeCount; i++) {
        theta = (i / smokeCount) * Math.PI * 2 + randRange(-0.4, 0.4);
        elev = randRange(0.05, 0.95);
        horiz = Math.cos(elev);
        spd = randRange(6.0, 14.0) * Math.sqrt(sc);
        var smokeHex = (i % 2 === 0) ? 0x27303f : 0x1e293b;
        this._emitPuff(
          3,
          o.x + randRange(-2.2, 2.2) * sc,
          o.y + randRange(0.15, 2.2) * sc,
          o.z + randRange(-2.2, 2.2) * sc,
          Math.cos(theta) * horiz * spd,
          Math.sin(elev) * spd + randRange(3.2, 6.8),
          Math.sin(theta) * horiz * spd,
          randRange(1.20, 1.95) * (0.85 + 0.2 * sc),
          randRange(0.65, 1.45) * sc,
          randRange(1.45, 2.25) * sc,
          randRange(4.2, 6.6),
          randRange(1.8, 2.6),
          smokeHex
        );
      }

      // 4. Larger, hotter fiery orange-black tumbling debris chunks (0.22..0.45m)
      var debrisCount = Math.min(22, Math.max(10, Math.round(16 * Math.sqrt(sc))));
      for (i = 0; i < debrisCount; i++) {
        var dAng = randRange(0, Math.PI * 2);
        var dSpd = randRange(5.5, 15.0) * Math.sqrt(sc);
        this._emitDebris(
          o.x + randRange(-0.8, 0.8) * sc,
          o.y + randRange(0.15, 1.0) * sc,
          o.z + randRange(-0.8, 0.8) * sc,
          Math.cos(dAng) * dSpd,
          randRange(6.5, 14.5) * Math.sqrt(sc),
          Math.sin(dAng) * dSpd,
          randRange(1.2, 2.1),
          randRange(0.85, 1.45) * Math.sqrt(sc),
          i < Math.floor(debrisCount * 0.7)
        );
      }

      // 5. Burst of ~30 high-contrast hot sparks
      var sparkCount = Math.min(40, Math.max(22, Math.round(30 * Math.sqrt(sc))));
      for (i = 0; i < sparkCount; i++) {
        var sTheta = randRange(0, Math.PI * 2);
        var sPhi = randRange(0.05, 1.35);
        var sSpd = randRange(10.0, 24.0) * Math.sqrt(sc);
        this._emitSpark(
          o.x + randRange(-0.5, 0.5) * sc,
          o.y + randRange(0.1, 0.6) * sc,
          o.z + randRange(-0.5, 0.5) * sc,
          Math.cos(sTheta) * Math.cos(sPhi) * sSpd,
          Math.sin(sPhi) * sSpd + 3.0,
          Math.sin(sTheta) * Math.cos(sPhi) * sSpd,
          randRange(0.34, 0.74),
          randRange(1.0, 1.45),
          randRange(1.4, 2.2),
          20.0
        );
      }
    }

    spawnTreeImpact(origin, kind, intensity) {
      var mode = kind || 'wall';
      var inten = (intensity === undefined || intensity === null) ? 1.0 : Math.max(0.25, Math.min(intensity, 3.0));
      var o = readOrigin(origin, _v0);
      var i, ang, spd;

      var puffPalette = DUST_WALL_COLORS;
      var needleCount = Math.min(24, Math.max(14, Math.round(17 * inten)));
      var barkCount = Math.min(14, Math.max(8, Math.round(10 * inten)));
      var puffCount = Math.min(4, Math.max(3, Math.round(3.5 * inten)));

      if (mode === 'ground') {
        puffPalette = DUST_GROUND_COLORS;
        needleCount = Math.max(10, Math.round(needleCount * 0.7));
        barkCount = Math.min(16, Math.max(10, Math.round(barkCount * 1.2)));
      } else if (mode === 'slice') {
        puffPalette = DUST_SLICE_COLORS;
        needleCount = Math.min(26, Math.max(16, Math.round(needleCount * 1.2)));
        // Crisp emerald-gold rope-cut flash + spark pop
        this._emitStar(o.x, o.y, o.z, 0.72 * Math.min(1.25, Math.sqrt(inten)), 0.15, 0x22c55e);
        var sliceSparks = Math.min(22, Math.max(12, Math.round(16 * inten)));
        for (i = 0; i < sliceSparks; i++) {
          ang = randRange(0, Math.PI * 2);
          spd = randRange(7.5, 16.5) * Math.sqrt(inten);
          this._emitSpark(
            o.x, o.y, o.z,
            Math.cos(ang) * spd,
            randRange(3.0, 9.0),
            Math.sin(ang) * spd,
            randRange(0.24, 0.50),
            randRange(0.95, 1.3),
            randRange(1.25, 1.85),
            21.0
          );
        }
      }

      // Bold pine needle tufts (0.30..0.55m, 14-20+ fanning cleanly outward)
      for (i = 0; i < needleCount; i++) {
        ang = (i / needleCount) * Math.PI * 2 + randRange(-0.35, 0.35);
        spd = randRange(3.4, 9.2) * Math.sqrt(inten);
        var colorIdx = (mode === 'slice')
          ? (1 + (i % 2))
          : (i % NEEDLE_COLORS.length);
        this._emitNeedle(
          o.x + Math.cos(ang) * randRange(0.15, 0.55),
          o.y + randRange(-0.25, 0.55),
          o.z + Math.sin(ang) * randRange(0.15, 0.55),
          Math.cos(ang) * spd,
          randRange(3.2, 8.2) * Math.sqrt(inten),
          Math.sin(ang) * spd,
          randRange(0.75, 1.45),
          randRange(0.95, 1.55),
          colorIdx
        );
      }

      // Bold brown bark / wood-chip splinters (0.30..0.55m, 8-12+)
      for (i = 0; i < barkCount; i++) {
        ang = (i / barkCount) * Math.PI * 2 + randRange(-0.4, 0.4);
        spd = randRange(3.8, 9.8) * Math.sqrt(inten);
        this._emitBark(
          o.x + Math.cos(ang) * randRange(0.1, 0.45),
          o.y + randRange(-0.2, 0.45),
          o.z + Math.sin(ang) * randRange(0.1, 0.45),
          Math.cos(ang) * spd,
          randRange(3.6, 8.8) * Math.sqrt(inten),
          Math.sin(ang) * spd,
          randRange(0.7, 1.35),
          randRange(0.85, 1.35),
          i % BARK_COLORS.length
        );
      }

      // Compact ink-outlined dust / bark / emerald puffs (0.22..0.38m -> max 0.65m)
      for (i = 0; i < puffCount; i++) {
        ang = (i / puffCount) * Math.PI * 2 + randRange(-0.4, 0.4);
        spd = randRange(1.4, 3.6) * Math.sqrt(inten);
        this._emitPuff(
          1,
          o.x + Math.cos(ang) * randRange(0.12, 0.38),
          o.y + randRange(-0.15, 0.30),
          o.z + Math.sin(ang) * randRange(0.12, 0.38),
          Math.cos(ang) * spd,
          randRange(1.0, 2.8),
          Math.sin(ang) * spd,
          randRange(0.46, 0.78),
          randRange(0.22, 0.38),
          randRange(0.48, 0.65),
          1.3,
          2.8,
          puffPalette[i % puffPalette.length]
        );
      }
    }

    /* ------------------------------------------------------------------------
     * Public API: Aircraft Exhaust Heat Shimmer & Fume Wisps
     * ---------------------------------------------------------------------- */
    _createExhaustEntry(modelId) {
      var cfgList = EXHAUST_CONFIG[modelId] || EXHAUST_CONFIG.service1a;
      if (global.HHHeat && global.HHHeat.on) {
        var haze = cfgList.length ? global.HHHeat.make() : null;
        if (haze) this.group.add(haze);
        return { modelId: modelId, ports: [], cfg: cfgList, heat: haze };
      }
      var ports = new Array(cfgList.length);

      for (var i = 0; i < cfgList.length; i++) {
        var cfg = cfgList[i];
        var radius = cfg.radius || 0.28;
        var isPiston = !!cfg.isPiston;

        // Small irregular round heat-shimmer pocket right at the mouth of the exhaust
        var geo = new THREE.IcosahedronGeometry(radius, 2);
        geo.scale(1.0, 1.32, 1.0);
        geo.translate(0, radius * 0.68, 0);

        var mat = createHeatShimmerMaterial(isPiston);
        var mesh = new THREE.Mesh(geo, mat);
        mesh.visible = false;
        mesh.frustumCulled = false;
        this.group.add(mesh);

        ports[i] = {
          cfg: cfg,
          mesh: mesh,
          mat: mat,
          geo: geo,
          emitAccum: Math.random() * 0.5
        };
      }

      return {
        modelId: modelId,
        ports: ports
      };
    }

    updateAircraftExhaust(key, modelId, rootObj, opts) {
      if (key === undefined || key === null) return;

      var entry = this.exhaustEntries.get(key);
      var active = !!(opts && opts.active && rootObj);

      if (!active) {
        if (entry) {
          if (entry.heat) entry.heat.visible = false;
          for (var h = 0; h < entry.ports.length; h++) {
            entry.ports[h].mesh.visible = false;
          }
        }
        return;
      }

      // Rebuild entry if new or modelId changed
      if (!entry || entry.modelId !== modelId) {
        if (entry) {
          this.removeAircraftExhaust(key);
        }
        entry = this._createExhaustEntry(modelId);
        this.exhaustEntries.set(key, entry);
      }

      var power = (opts.power !== undefined && opts.power !== null)
        ? Math.max(0.0, Math.min(opts.power, 1.5))
        : 0.5;
      var stepDt = (opts.dt !== undefined && opts.dt !== null)
        ? Math.min(Math.max(opts.dt, 0.0), 0.1)
        : 0.0167;
      var vel = opts.velocity || null;
      var avx = vel ? (vel.x || 0) : 0;
      var avy = vel ? (vel.y || 0) : 0;
      var avz = vel ? (vel.z || 0) : 0;

      if (typeof rootObj.updateWorldMatrix === 'function') {
        rootObj.updateWorldMatrix(true, false);
      } else {
        rootObj.updateMatrixWorld(true);
      }
      var worldMat = rootObj.matrixWorld;

      if (entry.heat) { // real heat haze: js/heat.js bends the picture behind the exhaust
        global.HHHeat.place(entry.heat, entry.cfg, worldMat, vel, power, stepDt, this._elapsed);
        return;
      }

      var ports = entry.ports;
      for (var i = 0; i < ports.length; i++) {
        var port = ports[i];
        var cfg = port.cfg;
        var isPiston = !!cfg.isPiston;

        // World port position
        _v0.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]).applyMatrix4(worldMat);

        // World exhaust direction
        _v1.set(cfg.dir[0], cfg.dir[1], cfg.dir[2]).transformDirection(worldMat);
        if (_v1.lengthSq() < 0.0001) {
          _v1.set(0, 0, -1);
        } else {
          _v1.normalize();
        }

        // Update shimmer plume transform & uniforms
        var mesh = port.mesh;
        mesh.position.copy(_v0);
        _quat.setFromUnitVectors(UP_VEC, _v1);
        mesh.quaternion.copy(_quat);

        var lenScale = 0.85 + 0.28 * power;
        var radScale = 0.88 + 0.20 * power;
        mesh.scale.set(radScale, lenScale, radScale);
        mesh.visible = true;

        port.mat.uniforms.uTime.value = this._elapsed;
        port.mat.uniforms.uPower.value = power;

        // Emit very faint exhaust fume wisps from the exact same exhaust nozzle location
        var emitRate = isPiston
          ? (4.5 + 3.0 * power)
          : (8.5 + 5.5 * power);
        port.emitAccum += stepDt * emitRate;

        var spawned = 0;
        while (port.emitAccum >= 1.0 && spawned < 2) {
          port.emitAccum -= 1.0;
          spawned++;

          var jetSpeed = (isPiston ? 2.2 : 3.6) * (0.65 + 0.45 * power);
          var jitter = cfg.radius * 0.14;
          this._emitExhaustWisp(
            _v0.x + randRange(-jitter, jitter),
            _v0.y + randRange(-jitter, jitter),
            _v0.z + randRange(-jitter, jitter),
            avx * 0.45 + _v1.x * jetSpeed + randRange(-0.30, 0.30),
            avy * 0.45 + _v1.y * jetSpeed + randRange(0.25, 0.65),
            avz * 0.45 + _v1.z * jetSpeed + randRange(-0.30, 0.30),
            cfg.radius,
            isPiston,
            power
          );
        }
      }
    }

    removeAircraftExhaust(key) {
      var entry = this.exhaustEntries.get(key);
      if (!entry) return;
      if (entry.heat) {
        this.group.remove(entry.heat);
        entry.heat.material.dispose();
      }
      for (var i = 0; i < entry.ports.length; i++) {
        var port = entry.ports[i];
        this.group.remove(port.mesh);
        port.geo.dispose();
        port.mat.dispose();
      }
      this.exhaustEntries.delete(key);
    }

    hideAllExhaust() {
      this.exhaustEntries.forEach(function (entry) {
        if (entry.heat) entry.heat.visible = false;
        for (var i = 0; i < entry.ports.length; i++) {
          entry.ports[i].mesh.visible = false;
        }
      });
    }

    /* ------------------------------------------------------------------------
     * Public API: Per-Frame Update (Zero Allocations)
     * ---------------------------------------------------------------------- */
    update(dt, timeSec) {
      var step = Math.min(Math.max(dt || 0, 0), 0.1);
      if (timeSec !== undefined && timeSec !== null) {
        this._elapsed = timeSec;
      } else {
        this._elapsed += step;
      }

      if (step <= 0) return;

      this._updateSparks(step);
      this._updatePuffs(step);
      this._updateStars(step);
      this._updateShockwaves(step);
      this._updateDebris(step);
      this._updateTreeParticles(step);
      this._updateExhaustWisps(step);
    }

    _updateSparks(dt) {
      var sparks = this._sparks;
      var mesh = this._sparkMesh;
      var dirtyMatrix = false;
      var dirtyColor = false;

      for (var i = 0; i < this._sparkCount; i++) {
        var s = sparks[i];
        if (!s.active) continue;

        s.age += dt;
        if (s.age >= s.life) {
          s.active = false;
          mesh.setMatrixAt(i, _zeroMat);
          dirtyMatrix = true;
          continue;
        }

        var t = s.age / s.life;
        s.vy -= s.gravity * dt;
        var drag = Math.max(0, 1.0 - 1.4 * dt);
        s.vx *= drag;
        s.vz *= drag;

        s.px += s.vx * dt;
        s.py += s.vy * dt;
        s.pz += s.vz * dt;

        // Orient along velocity vector
        _v2.set(s.vx, s.vy, s.vz);
        var speed = _v2.length();
        if (speed > 0.001) {
          _v2.multiplyScalar(1.0 / speed);
          _quat.setFromUnitVectors(UP_VEC, _v2);
        } else {
          _quat.identity();
        }

        var fade = 1.0 - t;
        var w = s.width * (0.45 + 0.55 * fade);
        var len = Math.max(3.2, speed * 0.95) * s.stretch * (0.35 + 0.65 * fade);

        _v3.set(s.px, s.py, s.pz);
        _scaleVec.set(w, len, w);
        _mat4.compose(_v3, _quat, _scaleVec);
        mesh.setMatrixAt(i, _mat4);
        dirtyMatrix = true;

        // High-contrast fiery cel ramp: brief white core -> gold -> bright orange -> deep orange
        var cIdx = t < 0.12 ? 0 : (t < 0.36 ? 1 : (t < 0.72 ? 2 : 3));
        mesh.setColorAt(i, SPARK_COLORS[cIdx]);
        dirtyColor = true;
      }

      if (dirtyMatrix) mesh.instanceMatrix.needsUpdate = true;
      if (dirtyColor && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }

    _updatePuffs(dt) {
      var puffs = this._puffs;
      for (var i = 0; i < this._puffCount; i++) {
        var p = puffs[i];
        if (!p.active) continue;

        p.age += dt;
        if (p.age >= p.life) {
          p.active = false;
          p.mesh.visible = false;
          continue;
        }

        var t = p.age / p.life;
        var damp = Math.max(0, 1.0 - p.drag * dt);
        p.vx *= damp;
        p.vy = p.vy * damp + p.buoyancy * dt;
        p.vz *= damp;

        p.px += p.vx * dt;
        p.py += p.vy * dt;
        p.pz += p.vz * dt;

        p.rx += p.vrx * dt;
        p.ry += p.vry * dt;
        p.rz += p.vrz * dt;

        // Punchy comic expand -> billow -> crisp shrink at end of life
        var sc;
        if (t < 0.22) {
          var k1 = t / 0.22;
          sc = p.startScale + (p.peakScale - p.startScale) * (1.0 - (1.0 - k1) * (1.0 - k1));
        } else if (t < 0.72) {
          var k2 = (t - 0.22) / 0.50;
          sc = p.peakScale * (1.0 + 0.16 * k2);
        } else {
          var k3 = (t - 0.72) / 0.28;
          sc = p.peakScale * 1.16 * (1.0 - k3 * k3);
        }
        if (sc < 0.001) sc = 0.001;

        p.mesh.position.set(p.px, p.py, p.pz);
        p.mesh.rotation.set(p.rx, p.ry, p.rz);
        p.mesh.scale.setScalar(sc);

        // Staged fireball color ramps
        if (p.mode === 0) {
          // Inner core: bright yellow -> vivid orange -> red-orange
          if (t < 0.28) {
            p.mat.color.copy(FIRE_COLORS[0]);
          } else if (t < 0.62) {
            p.mat.color.copy(FIRE_COLORS[1]);
          } else {
            p.mat.color.copy(FIRE_COLORS[2]);
          }
        } else if (p.mode === 2) {
          // Mid fireball: starts vivid orange -> fiery red -> dark charcoal smoke
          if (t < 0.28) {
            p.mat.color.copy(FIRE_COLORS[1]);
          } else if (t < 0.56) {
            p.mat.color.copy(FIRE_COLORS[3]);
          } else {
            p.mat.color.copy(FIRE_COLORS[4]);
          }
        }
      }
    }

    _updateStars(dt) {
      var stars = this._stars;
      for (var i = 0; i < this._starCount; i++) {
        var st = stars[i];
        if (!st.active) continue;

        st.age += dt;
        if (st.age >= st.life) {
          st.active = false;
          st.mesh.visible = false;
          continue;
        }

        var t = st.age / st.life;
        var sc;
        if (t < 0.28) {
          sc = st.maxScale * (0.45 + 0.65 * (t / 0.28));
        } else {
          var k = (t - 0.28) / 0.72;
          sc = st.maxScale * 1.1 * (1.0 - k * k);
        }
        st.mesh.rotation.z += st.spin * dt;
        st.mesh.rotation.y += st.spin * 0.6 * dt;
        st.mesh.scale.setScalar(Math.max(0.01, sc));

        if (t > 0.42) {
          st.mat.color.setHex(0xf59e0b);
        }
      }
    }

    _updateShockwaves(dt) {
      var waves = this._shockwaves;
      for (var i = 0; i < this._shockCount; i++) {
        var sw = waves[i];
        if (!sw.active) continue;

        sw.age += dt;
        if (sw.age >= sw.life) {
          sw.active = false;
          sw.mesh.visible = false;
          continue;
        }

        var t = sw.age / sw.life;
        var easeOut = 1.0 - (1.0 - t) * (1.0 - t);
        var rad = sw.startRadius + (sw.endRadius - sw.startRadius) * easeOut;
        var thickY = Math.max(0.15, 1.15 * (1.0 - t));

        sw.mesh.scale.set(rad, thickY, rad);
        var alpha = (1.0 - t) * (1.0 - t * 0.55);
        sw.mat.opacity = 0.92 * alpha;
        sw.outlineMat.opacity = 0.92 * alpha;
      }
    }

    _updateDebris(dt) {
      var debris = this._debris;
      var mesh = this._debrisMesh;
      var dirtyMatrix = false;
      var dirtyColor = false;

      for (var i = 0; i < this._debrisCount; i++) {
        var d = debris[i];
        if (!d.active) continue;

        d.age += dt;
        if (d.age >= d.life) {
          d.active = false;
          mesh.setMatrixAt(i, _zeroMat);
          dirtyMatrix = true;
          continue;
        }

        var t = d.age / d.life;
        d.vy -= 18.5 * dt;
        d.px += d.vx * dt;
        d.py += d.vy * dt;
        d.pz += d.vz * dt;

        // Bounce near ground plane
        if (d.py < 0.2) {
          d.py = 0.2;
          if (d.vy < 0) {
            d.vy = -d.vy * 0.45;
            d.vx *= 0.72;
            d.vz *= 0.72;
            d.vrx *= 0.75;
            d.vry *= 0.75;
            d.vrz *= 0.75;
          }
        }

        d.rx += d.vrx * dt;
        d.ry += d.vry * dt;
        d.rz += d.vrz * dt;

        var sc = d.scale * (t > 0.75 ? (1.0 - (t - 0.75) / 0.25) : 1.0);
        _v3.set(d.px, d.py, d.pz);
        _euler.set(d.rx, d.ry, d.rz);
        _quat.setFromEuler(_euler);
        _scaleVec.setScalar(Math.max(0.001, sc));
        _mat4.compose(_v3, _quat, _scaleVec);
        mesh.setMatrixAt(i, _mat4);
        dirtyMatrix = true;

        if (d.hot) {
          if (t < 0.25) {
            mesh.setColorAt(i, DEBRIS_GOLD);
          } else if (t < 0.55) {
            mesh.setColorAt(i, DEBRIS_HOT);
          } else {
            mesh.setColorAt(i, DEBRIS_CHAR);
          }
        } else {
          mesh.setColorAt(i, DEBRIS_CHAR);
        }
        dirtyColor = true;
      }

      if (dirtyMatrix) mesh.instanceMatrix.needsUpdate = true;
      if (dirtyColor && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }

    _updateTreeParticles(dt) {
      var i, p, t, sc, damp;
      var dirtyNeedles = false;
      var dirtyBarks = false;

      // Pine needle tufts (lighter, fluttery air drag)
      for (i = 0; i < this._needleCount; i++) {
        p = this._needles[i];
        if (!p.active) continue;

        p.age += dt;
        if (p.age >= p.life) {
          p.active = false;
          this._needleMesh.setMatrixAt(i, _zeroMat);
          dirtyNeedles = true;
          continue;
        }

        t = p.age / p.life;
        damp = Math.max(0, 1.0 - 2.2 * dt);
        p.vx *= damp;
        p.vz *= damp;
        p.vy = p.vy * damp - 8.5 * dt;

        p.px += p.vx * dt;
        p.py += p.vy * dt;
        p.pz += p.vz * dt;

        if (p.py < 0.12) {
          p.py = 0.12;
          p.vy = 0;
          p.vx *= 0.8;
          p.vz *= 0.8;
        }

        p.rx += p.vrx * dt;
        p.ry += p.vry * dt;
        p.rz += p.vrz * dt;

        sc = p.scale * (t > 0.70 ? (1.0 - (t - 0.70) / 0.30) : 1.0);
        _v3.set(p.px, p.py, p.pz);
        _euler.set(p.rx, p.ry, p.rz);
        _quat.setFromEuler(_euler);
        _scaleVec.setScalar(Math.max(0.001, sc));
        _mat4.compose(_v3, _quat, _scaleVec);
        this._needleMesh.setMatrixAt(i, _mat4);
        dirtyNeedles = true;
      }

      // Bark / wood-chip splinters (heavier tumble)
      for (i = 0; i < this._barkCount; i++) {
        p = this._barks[i];
        if (!p.active) continue;

        p.age += dt;
        if (p.age >= p.life) {
          p.active = false;
          this._barkMesh.setMatrixAt(i, _zeroMat);
          dirtyBarks = true;
          continue;
        }

        t = p.age / p.life;
        p.vy -= 16.5 * dt;
        p.px += p.vx * dt;
        p.py += p.vy * dt;
        p.pz += p.vz * dt;

        if (p.py < 0.14) {
          p.py = 0.14;
          if (p.vy < 0) {
            p.vy = -p.vy * 0.35;
            p.vx *= 0.7;
            p.vz *= 0.7;
          }
        }

        p.rx += p.vrx * dt;
        p.ry += p.vry * dt;
        p.rz += p.vrz * dt;

        sc = p.scale * (t > 0.75 ? (1.0 - (t - 0.75) / 0.25) : 1.0);
        _v3.set(p.px, p.py, p.pz);
        _euler.set(p.rx, p.ry, p.rz);
        _quat.setFromEuler(_euler);
        _scaleVec.setScalar(Math.max(0.001, sc));
        _mat4.compose(_v3, _quat, _scaleVec);
        this._barkMesh.setMatrixAt(i, _mat4);
        dirtyBarks = true;
      }

      if (dirtyNeedles) this._needleMesh.instanceMatrix.needsUpdate = true;
      if (dirtyBarks) this._barkMesh.instanceMatrix.needsUpdate = true;
    }

    _updateExhaustWisps(dt) {
      var wisps = this._wisps;
      for (var i = 0; i < this._wispCount; i++) {
        var w = wisps[i];
        if (!w.active) continue;

        w.age += dt;
        if (w.age >= w.life) {
          w.active = false;
          w.mesh.visible = false;
          continue;
        }

        var t = w.age / w.life;
        var damp = Math.max(0, 1.0 - 2.6 * dt);
        w.vx *= damp;
        w.vy = w.vy * damp + 1.1 * dt;
        w.vz *= damp;

        w.px += w.vx * dt;
        w.py += w.vy * dt;
        w.pz += w.vz * dt;

        w.rx += w.vrx * dt;
        w.ry += w.vry * dt;
        w.rz += w.vrz * dt;

        var sc = w.startScale + (w.endScale - w.startScale) * t;
        // Smooth fade-in then long gentle fade-out
        var fade = (t < 0.18) ? (t / 0.18) : (1.0 - (t - 0.18) / 0.82);
        w.mat.opacity = w.maxOpacity * fade * fade;

        w.mesh.position.set(w.px, w.py, w.pz);
        w.mesh.rotation.set(w.rx, w.ry, w.rz);
        w.mesh.scale.setScalar(sc);
      }
    }

    /* ------------------------------------------------------------------------
     * Public API: Clear All Active VFX
     * ---------------------------------------------------------------------- */
    clear() {
      var i;

      for (i = 0; i < this._sparkCount; i++) {
        this._sparks[i].active = false;
        this._sparkMesh.setMatrixAt(i, _zeroMat);
      }
      this._sparkMesh.instanceMatrix.needsUpdate = true;

      for (i = 0; i < this._puffCount; i++) {
        this._puffs[i].active = false;
        this._puffs[i].mesh.visible = false;
      }

      for (i = 0; i < this._starCount; i++) {
        this._stars[i].active = false;
        this._stars[i].mesh.visible = false;
      }

      for (i = 0; i < this._shockCount; i++) {
        this._shockwaves[i].active = false;
        this._shockwaves[i].mesh.visible = false;
      }

      for (i = 0; i < this._debrisCount; i++) {
        this._debris[i].active = false;
        this._debrisMesh.setMatrixAt(i, _zeroMat);
      }
      this._debrisMesh.instanceMatrix.needsUpdate = true;

      for (i = 0; i < this._needleCount; i++) {
        this._needles[i].active = false;
        this._needleMesh.setMatrixAt(i, _zeroMat);
      }
      this._needleMesh.instanceMatrix.needsUpdate = true;

      for (i = 0; i < this._barkCount; i++) {
        this._barks[i].active = false;
        this._barkMesh.setMatrixAt(i, _zeroMat);
      }
      this._barkMesh.instanceMatrix.needsUpdate = true;

      for (i = 0; i < this._wispCount; i++) {
        this._wisps[i].active = false;
        this._wisps[i].mesh.visible = false;
      }

      this.hideAllExhaust();
    }
  }

  // ============================================================================
  // Concept A: Billowing Cel-Cloud Puff Factory (Crop Dusting & Bambi Bucket)
  // Sculpted 3-lobe cumulus clusters with crisp 2-tone toon shading & dark comic ink outlines!
  // Zero per-puff geometry or material allocation for silky-smooth 60 FPS!
  // ============================================================================
  var _celCloudAssets = null;
  function getCelCloudAssets() {
    if (_celCloudAssets) return _celCloudAssets;
    // Crisp 3-step toon gradient (bright sunlit crest + soft cool shadow band, Wind Waker / Ghibli style)
    var gradData = new Uint8Array([
      152, 168, 186, 255,
      218, 232, 244, 255,
      255, 255, 255, 255
    ]);
    var gradTex = new THREE.DataTexture(gradData, 3, 1, THREE.RGBAFormat);
    gradTex.minFilter = THREE.NearestFilter;
    gradTex.magFilter = THREE.NearestFilter;
    gradTex.generateMipmaps = false;
    gradTex.needsUpdate = true;

    var mainGeo = new THREE.IcosahedronGeometry(0.62, 1);
    var lobeGeoA = new THREE.IcosahedronGeometry(0.46, 1);
    var lobeGeoB = new THREE.IcosahedronGeometry(0.38, 1);
    var inkMat = new THREE.MeshBasicMaterial({
      color: 0x1e293b,
      side: THREE.BackSide
    });
    var waterInkMat = new THREE.MeshBasicMaterial({
      color: 0x0f2942,
      side: THREE.BackSide
    });

    var mats = {
      crop_white: new THREE.MeshToonMaterial({ color: 0xf8fafc, gradientMap: gradTex }),
      crop_mint:  new THREE.MeshToonMaterial({ color: 0xe6f7ee, gradientMap: gradTex }),
      water_foam: new THREE.MeshToonMaterial({ color: 0xf8fafc, gradientMap: gradTex }),
      water_mist: new THREE.MeshToonMaterial({ color: 0xbae6fd, gradientMap: gradTex }),
      water_core: new THREE.MeshToonMaterial({ color: 0x38bdf8, gradientMap: gradTex })
    };

    _celCloudAssets = { mainGeo: mainGeo, lobeGeoA: lobeGeoA, lobeGeoB: lobeGeoB, inkMat: inkMat, waterInkMat: waterInkMat, mats: mats };
    return _celCloudAssets;
  }

  function createCelCloudPuff(kind) {
    var a = getCelCloudAssets();
    var mat = a.mats[kind] || a.mats.crop_white;
    var outlineMat = (kind && kind.indexOf('water') === 0) ? a.waterInkMat : a.inkMat;
    var g = new THREE.Group();
    g.userData._noCelOutline = true;

    // Main central cloud lobe + dark ink silhouette hull
    var m0 = new THREE.Mesh(a.mainGeo, mat);
    var o0 = new THREE.Mesh(a.mainGeo, outlineMat);
    o0.scale.setScalar(1.09);
    g.add(m0, o0);

    // Secondary sculpted cumulus lobe (+X, slight +Y)
    var m1 = new THREE.Mesh(a.lobeGeoA, mat);
    m1.position.set(0.42, 0.14, 0.12);
    var o1 = new THREE.Mesh(a.lobeGeoA, outlineMat);
    o1.position.copy(m1.position);
    o1.scale.setScalar(1.10);
    g.add(m1, o1);

    // Third smaller cumulus lobe (-X, -Z) for organic puffy silhouette
    var m2 = new THREE.Mesh(a.lobeGeoB, mat);
    m2.position.set(-0.36, -0.06, -0.22);
    var o2 = new THREE.Mesh(a.lobeGeoB, outlineMat);
    o2.position.copy(m2.position);
    o2.scale.setScalar(1.11);
    g.add(m2, o2);

    g.rotation.set(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
    return g;
  }

  // Free GPU buffers and canvas textures of a mode's props that are about to be dropped for good.
  // Materials are left alone on purpose: disposing them would evict cached shaders and hitch the next start.
  global.disposeModeProps = function (root) {
    if (!root) return;
    root.traverse(function (o) {
      if (o.geometry && !o.isSprite && !(o.geometry.userData && o.geometry.userData._sharedForestGeo)) o.geometry.dispose();
      [].concat(o.material || []).forEach(function (m) {
        if (m && m.map && m.map.isCanvasTexture) m.map.dispose();
      });
    });
  };

  global.VfxSystem = VfxSystem;
  global.VFX_EXHAUST_CONFIG = EXHAUST_CONFIG;
  global.CelCloudFactory = { createPuff: createCelCloudPuff };
})(typeof window !== 'undefined' ? window : this);
