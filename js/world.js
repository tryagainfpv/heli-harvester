(function () {
  // =========================================================================
  // GLOBAL CEL-SHADING / TOON ENGINE (Applies Phoenix-style 4-band stepped
  // MeshToonMaterial + scale-independent GPU view-space comic ink outlines
  // to EVERY world object, tree, grass, building, vehicle, NPC, & helicopter,
  // including any future imported 3D models!)
  // =========================================================================
  const CEL_MAT_CACHE = new WeakMap();
  const CEL_HULL_CACHE = {};
  let CEL_GRAD_TEX = null;
  let CEL_CREASE_MAT = null;
  let SWAY_HULL_MAT = null;

  function getCelGradientTex() {
    if (CEL_GRAD_TEX) return CEL_GRAD_TEX;
    // Crisp high-contrast 3-band graphic cel ramp (deep shadow -> saturated midtone -> bright sunlit pop!)
    const data = new Uint8Array([
      74, 74, 74, 255,
      168, 168, 168, 255,
      248, 248, 248, 255
    ]);
    CEL_GRAD_TEX = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
    CEL_GRAD_TEX.minFilter = THREE.NearestFilter;
    CEL_GRAD_TEX.magFilter = THREE.NearestFilter;
    CEL_GRAD_TEX.generateMipmaps = false;
    CEL_GRAD_TEX.needsUpdate = true;
    return CEL_GRAD_TEX;
  }

  function getCelHullMat(widthMeters = 0.032, distFactor = 0.0042, maxMult = 4.5) {
    const key = widthMeters.toFixed(3) + '_' + distFactor.toFixed(4) + '_' + maxMult.toFixed(1);
    if (CEL_HULL_CACHE[key]) return CEL_HULL_CACHE[key];
    const mat = new THREE.MeshLambertMaterial({
      color: 0x0e1018,
      emissive: 0x0b0d14,
      side: THREE.BackSide,
      fog: true
    });
    const uCelParams = { value: new THREE.Vector3(widthMeters, widthMeters * maxMult, distFactor) };
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uCelParams = uCelParams;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform vec3 uCelParams;`
        )
        .replace(
          '#include <project_vertex>',
          `vec4 mvPosition = vec4( transformed, 1.0 );
          #ifdef USE_INSTANCING
            mvPosition = instanceMatrix * mvPosition;
          #endif
          mvPosition = modelViewMatrix * mvPosition;
          float celDist = max(1.0, -mvPosition.z);
          // Smoothly fade ink hull thickness past 130m so distant trees & hills read as clean silhouettes, never black blotches!
          float celDistFade = 1.0 - smoothstep(130.0, 340.0, celDist);
          float celWidth = clamp(celDist * uCelParams.z, uCelParams.x, uCelParams.y) * celDistFade;
          // Note: BackSide enables FLIP_SIDED in Three.js which negates transformedNormal,
          // so subtracting celNView expands the inverted-hull silhouette OUTWARD!
          vec3 celNView = length(transformedNormal) > 0.0001 ? normalize(transformedNormal) : vec3(0.0, 1.0, 0.0);
          mvPosition.xyz -= celNView * celWidth;
          gl_Position = projectionMatrix * mvPosition;`
        );
    };
    mat.customProgramCacheKey = () => 'cel_hull_dist_u_v2';
    CEL_HULL_CACHE[key] = mat;
    return mat;
  }

  function getCelCreaseMat() {
    if (CEL_CREASE_MAT) return CEL_CREASE_MAT;
    CEL_CREASE_MAT = new THREE.LineBasicMaterial({
      color: 0x090d14,
      transparent: true,
      opacity: 0.88
    });
    return CEL_CREASE_MAT;
  }

  function convertSingleMatToToon(mat) {
    if (!mat) return mat;
    if (mat.isMeshToonMaterial) {
      if (!mat.gradientMap) {
        mat.gradientMap = getCelGradientTex();
        mat.needsUpdate = true;
      }
      return mat;
    }
    if (mat.isMeshBasicMaterial || mat.isShaderMaterial || mat.isSpriteMaterial || mat.isLineBasicMaterial || mat.isPointsMaterial) {
      return mat;
    }
    if (CEL_MAT_CACHE.has(mat)) return CEL_MAT_CACHE.get(mat);

    const col = mat.color ? mat.color.clone() : new THREE.Color(0xffffff);
    // Slightly boost color vibrance & lift very dark drab colors so comic cel-shading bands POP!
    const hsl = { h: 0, s: 0, l: 0 };
    col.getHSL(hsl);
    if (hsl.s > 0.04) hsl.s = Math.min(1.0, hsl.s * 1.18);
    if (hsl.l > 0.04 && hsl.l < 0.35) hsl.l = Math.min(0.42, hsl.l * 1.22);
    col.setHSL(hsl.h, hsl.s, hsl.l);

    // Strip normalMap & bumpMap so surfaces have clean, crisp flat cel-shaded comic planes!
    const toon = new THREE.MeshToonMaterial({
      color: col,
      gradientMap: getCelGradientTex(),
      map: mat.map || null,
      emissive: mat.emissive ? mat.emissive.clone() : new THREE.Color(0x000000),
      emissiveMap: mat.emissiveMap || null,
      emissiveIntensity: mat.emissiveIntensity !== undefined ? mat.emissiveIntensity : 1.0,
      transparent: Boolean(mat.transparent),
      opacity: mat.opacity !== undefined ? mat.opacity : 1.0,
      alphaTest: mat.alphaTest || 0,
      depthWrite: mat.depthWrite !== undefined ? mat.depthWrite : true,
      side: mat.side !== undefined ? mat.side : THREE.FrontSide,
      vertexColors: Boolean(mat.vertexColors),
      fog: mat.fog !== undefined ? mat.fog : true
    });
    toon.name = mat.name || '';
    CEL_MAT_CACHE.set(mat, toon);
    return toon;
  }

  let CEL_WINDOW_LINE_MAT = null;
  function getCelWindowLineMat() {
    if (CEL_WINDOW_LINE_MAT) return CEL_WINDOW_LINE_MAT;
    CEL_WINDOW_LINE_MAT = new THREE.LineBasicMaterial({
      color: 0x070a10,
      transparent: true,
      opacity: 0.96
    });
    return CEL_WINDOW_LINE_MAT;
  }

  function isGlassMatName(name) {
    return /glass|window|canopy|windshield|windscreen|vitre|verre|\bgrass\b/i.test(name || '');
  }

  function isOpaqueSlateGlassColor(mat) {
    if (!mat || !mat.color || mat.map) return false;
    const h = mat.color.getHex();
    // Matches our standard opaque helicopter window tint (0x475569) and enhanced glass tint (0x4a627a)
    return h === 0x475569 || h === 0x4a627a || h === 0x52657c || h === 0x4f637a;
  }

  function isHeliPaintMatName(matName, meshName, isHeliContext, hasMap) {
    const combo = ((matName || '') + ' ' + (meshName || '')).toLowerCase();
    if (/spark_paint|rotor|blade|blur|prop|wheel|tire|skid|gear|exhaust|pilot|seat|glass|window|canopy|windshield|mfd|screen|gauge/.test(combo)) {
      return false;
    }
    if (/_paint\b|fuselage.*paint|heli.*paint|hull.*paint|_tex\b|^material\.00[12]$/i.test(matName || '')) return true;
    return Boolean(isHeliContext && hasMap);
  }

  // Injects subtle, crisp riveted aircraft body-panel seams under vinyl livery wraps (triplanar object-space, distance-faded!)
  function enhanceHeliVinylPaintMat(toon) {
    if (!toon || toon.userData._heliVinylEnhanced) return toon;
    toon.userData._heliVinylEnhanced = true;
    const prevCompile = toon.onBeforeCompile;
    toon.onBeforeCompile = (shader) => {
      if (typeof prevCompile === 'function') prevCompile(shader);
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vHeliObjPos;
          varying vec3 vHeliObjNorm;
          varying float vHeliViewDist;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float hhObjScale = length(vec3(modelMatrix[0][0], modelMatrix[0][1], modelMatrix[0][2]));
          vHeliObjPos = position * max(0.001, hhObjScale);
          vHeliObjNorm = normalize(normal);`
        )
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          vHeliViewDist = max(1.0, -mvPosition.z);`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vHeliObjPos;
          varying vec3 vHeliObjNorm;
          varying float vHeliViewDist;
          float hhPanelHash(vec2 p) {
            return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
          }
          // Returns vec3(seamDarken, rivetDarken, panelTint) for a 2D coordinate in aircraft meters
          vec3 hhEvalPanel2D(vec2 uv) {
            vec2 cell = floor(uv);
            vec2 f = fract(uv);
            // Crisp thin recessed panel seam along panel borders
            float dEdge = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
            float seam = 1.0 - smoothstep(0.012, 0.026, dEdge);
            // Subtle light catch bevel right next to the seam (makes vinyl look pressed into metal seams)
            float bevel = smoothstep(0.018, 0.032, dEdge) * (1.0 - smoothstep(0.032, 0.056, dEdge));
            // Rows of tiny crisp aircraft rivets flanking the panel seams
            float riv = 0.0;
            float rOff = 0.062;
            if (f.y < 0.11 || f.y > 0.89) {
              float ry = min(abs(f.y - rOff), abs(f.y - (1.0 - rOff)));
              float rx = abs(fract(f.x * 10.0) - 0.5) / 10.0;
              riv = max(riv, 1.0 - smoothstep(0.009, 0.017, length(vec2(rx, ry))));
            }
            if (f.x < 0.11 || f.x > 0.89) {
              float rx = min(abs(f.x - rOff), abs(f.x - (1.0 - rOff)));
              float ry = abs(fract(f.y * 7.0) - 0.5) / 7.0;
              riv = max(riv, 1.0 - smoothstep(0.009, 0.017, length(vec2(rx, ry))));
            }
            float pTone = (hhPanelHash(cell) - 0.5) * 0.055;
            return vec3(seam, riv, pTone + bevel * 0.065);
          }`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          {
            // Triplanar aircraft skin panels & rivets (works on BOTH textured vinyl wraps & solid paint!)
            float detailFade = 1.0 - smoothstep(14.0, 42.0, vHeliViewDist);
            if (detailFade > 0.01) {
              vec3 an = abs(normalize(vHeliObjNorm));
              vec3 w = pow(an, vec3(4.0));
              w /= max(0.0001, w.x + w.y + w.z);
              // Scale into realistic ~0.95m x 0.65m helicopter aluminum/composite sheet panels
              vec3 pX = hhEvalPanel2D(vHeliObjPos.zy * vec2(1.05, 1.45));
              vec3 pY = hhEvalPanel2D(vHeliObjPos.xz * vec2(1.35, 1.05));
              vec3 pZ = hhEvalPanel2D(vHeliObjPos.xy * vec2(1.35, 1.45));
              vec3 pr = pX * w.x + pY * w.y + pZ * w.z;
              float rivetFade = 1.0 - smoothstep(9.0, 24.0, vHeliViewDist);
              float shade = 1.0 + pr.z * detailFade - pr.x * 0.24 * detailFade - pr.y * 0.22 * rivetFade;
              diffuseColor.rgb *= clamp(shade, 0.68, 1.08);
            }
          }`
        );
    };
    toon.customProgramCacheKey = () => 'heli_vinyl_panel_v1';
    toon.needsUpdate = true;
    return toon;
  }

  // Enriches helicopter glass materials with crisp cel-shaded slate aviation tint + diagonal sky shine band!
  function enhanceHeliGlassMat(toon) {
    if (!toon || toon.userData._heliGlassEnhanced) return toon;
    toon.userData._heliGlassEnhanced = true;
    // Cool crisp cel-shaded aviation slate-blue tint (replaces dull flat gray)
    toon.color.setHex(0x4a627a);
    const prevCompile = toon.onBeforeCompile;
    toon.onBeforeCompile = (shader) => {
      if (typeof prevCompile === 'function') prevCompile(shader);
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vGlassViewPos;
          varying vec3 vGlassViewNorm;`
        )
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          vGlassViewPos = -mvPosition.xyz;
          vGlassViewNorm = normalize(normalMatrix * normal);`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vGlassViewPos;
          varying vec3 vGlassViewNorm;`
        )
        .replace(
          '#include <dithering_fragment>',
          `{
            vec3 V = normalize(vGlassViewPos);
            vec3 N = normalize(vGlassViewNorm);
            float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
            // Crisp comic diagonal sky-reflection bands across the glass surface
            vec3 R = reflect(-V, N);
            float diag = R.y * 0.72 + R.x * 0.45 + R.z * 0.18;
            float shineMain = smoothstep(0.32, 0.36, diag) * (1.0 - smoothstep(0.54, 0.58, diag));
            float shineThin = smoothstep(0.62, 0.65, diag) * (1.0 - smoothstep(0.69, 0.72, diag));
            float gloss = clamp(shineMain * 0.30 + shineThin * 0.18, 0.0, 0.34);
            // Subtle dark rim tint near grazing edges so glass looks recessed & crisp
            float rimDark = (1.0 - smoothstep(0.18, 0.45, ndv)) * 0.24;
            gl_FragColor.rgb = gl_FragColor.rgb * (1.0 - rimDark) + vec3(0.76, 0.88, 0.98) * gloss;
          }
          #include <dithering_fragment>`
        );
    };
    toon.customProgramCacheKey = () => 'heli_cel_glass_v1';
    toon.needsUpdate = true;
    return toon;
  }

  // Extracts ONLY the glass-material faces from a multi-material mesh and outlines every window perimeter in dark ink!
  function addGlassPerimeterOutlines(mesh, glassIndices) {
    if (!mesh || !mesh.geometry || mesh.userData._glassOutlined) return;
    mesh.userData._glassOutlined = true;
    const geo = mesh.geometry;
    const posAttr = geo.attributes && geo.attributes.position;
    if (!posAttr) return;
    const lineMat = getCelWindowLineMat();

    // Case 1: Entire mesh is a dedicated window/glass mesh
    if (!Array.isArray(mesh.material) || !geo.groups || geo.groups.length === 0) {
      const edges = new THREE.EdgesGeometry(geo, 22);
      if (edges.attributes.position && edges.attributes.position.count > 0) {
        const lines = new THREE.LineSegments(edges, lineMat);
        lines.renderOrder = 2;
        lines.userData._isCelOutline = true;
        mesh.add(lines);
      }
      return;
    }

    // Case 2: Glass is one or more material groups inside a merged fuselage mesh -> extract glass triangles!
    const idxAttr = geo.index;
    const verts = [];
    for (let g = 0; g < geo.groups.length; g++) {
      const grp = geo.groups[g];
      if (!glassIndices.has(grp.materialIndex)) continue;
      const start = grp.start;
      const end = grp.start + grp.count;
      if (idxAttr) {
        for (let k = start; k < end; k++) {
          const vi = idxAttr.getX(k);
          verts.push(posAttr.getX(vi), posAttr.getY(vi), posAttr.getZ(vi));
        }
      } else {
        for (let k = start; k < end; k++) {
          verts.push(posAttr.getX(k), posAttr.getY(k), posAttr.getZ(k));
        }
      }
    }
    if (verts.length < 9) return;
    const subGeo = new THREE.BufferGeometry();
    subGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    const edges = new THREE.EdgesGeometry(subGeo, 22);
    subGeo.dispose();
    if (edges.attributes.position && edges.attributes.position.count > 0) {
      const lines = new THREE.LineSegments(edges, lineMat);
      lines.renderOrder = 2;
      lines.userData._isCelOutline = true;
      mesh.add(lines);
    }
  }

  window.applyGlobalCelShading = function applyGlobalCelShading(rootObj, opts = {}) {
    if (!rootObj) return;
    const outlineWidth = opts.outlineWidth !== undefined ? opts.outlineWidth : 0.013;
    const minOutlineRad = opts.minOutlineRad !== undefined ? opts.minOutlineRad : 0.05;
    const addCreases = opts.addCreases !== undefined ? Boolean(opts.addCreases) : true;
    const maxCreaseVerts = opts.maxCreaseVerts !== undefined ? opts.maxCreaseVerts : 32000;
    const creaseAngle = opts.creaseAngle !== undefined ? opts.creaseAngle : 26;
    const includeInstancedOutlines = opts.includeInstancedOutlines !== undefined ? opts.includeInstancedOutlines : true;
    const isBgPass = Boolean(opts.isBg);
    const hullMat = getCelHullMat(outlineWidth, 0.0016, 3.5);
    // Crisp, sleek distance-scaled comic ink silhouettes for instanced forest trees, autumn canopies & boulders!
    const instHullMat = getCelHullMat(Math.max(outlineWidth * 1.8, 0.026), 0.0028, 4.5);
    const creaseMat = getCelCreaseMat();

    const toProcess = [];
    rootObj.traverse((obj) => {
      if (obj.userData && obj.userData._isCelOutline) return;
      if (obj.isMesh || obj.isInstancedMesh) {
        toProcess.push(obj);
      }
    });

    for (let i = 0; i < toProcess.length; i++) {
      const obj = toProcess[i];
      if (!obj.geometry || !obj.material) continue;

      // 1. Convert PBR/Lambert materials to punchy 3-band stepped MeshToonMaterial
      const isHeliContext = Boolean(opts.isHelicopter) || /_livery_|_stock|heli/i.test(rootObj.name || '');
      const meshGlassIndices = new Set();
      if (Array.isArray(obj.material)) {
        obj.material = obj.material.map((m, mi) => {
          const t = convertSingleMatToToon(m);
          if (t && t.isMeshToonMaterial) {
            if (isHeliContext) t.flatShading = false;
            if (isGlassMatName(t.name) || (isHeliContext && (isGlassMatName(obj.name) || isOpaqueSlateGlassColor(m) || isOpaqueSlateGlassColor(t)))) {
              t.side = THREE.DoubleSide;
              enhanceHeliGlassMat(t);
              meshGlassIndices.add(mi);
            } else if (isHeliPaintMatName(t.name, obj.name, isHeliContext, Boolean(t.map))) {
              enhanceHeliVinylPaintMat(t);
            }
          }
          return t;
        });
      } else {
        const origMat = obj.material;
        obj.material = convertSingleMatToToon(origMat);
        const t = obj.material;
        if (t && t.isMeshToonMaterial) {
          if (isHeliContext) t.flatShading = false;
          if (isGlassMatName(t.name) || (isHeliContext && (isGlassMatName(obj.name) || isOpaqueSlateGlassColor(origMat) || isOpaqueSlateGlassColor(t)))) {
            t.side = THREE.DoubleSide;
            enhanceHeliGlassMat(t);
            meshGlassIndices.add(0);
          } else if (isHeliPaintMatName(t.name, obj.name, isHeliContext, Boolean(t.map))) {
            enhanceHeliVinylPaintMat(t);
          }
        }
      }

      // Always outline helicopter window/glass perimeters in crisp dark ink (even if _noCelOutline was set on Glass to skip fat hull!)
      if (meshGlassIndices.size > 0) {
        addGlassPerimeterOutlines(obj, meshGlassIndices);
      }

      // 2. Skip outlines if already added, explicitly opted out, or transparent/flat/huge terrain
      if (obj.userData._celOutlined || obj.userData._noCelOutline) continue;
      const firstMat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
      if (!firstMat || firstMat.isMeshBasicMaterial) continue;
      if (firstMat.transparent && firstMat.opacity < 0.85) continue;

      const geoType = obj.geometry.type || '';
      if (geoType === 'PlaneGeometry' || geoType === 'RingGeometry' || geoType === 'CircleGeometry') continue;
      if (!obj.geometry.attributes || !obj.geometry.attributes.position) continue;
      if (!obj.geometry.attributes.normal) obj.geometry.computeVertexNormals();
      if (!obj.geometry.boundingSphere) obj.geometry.computeBoundingSphere();
      obj.updateMatrixWorld(true);
      const wScale = new THREE.Vector3();
      obj.getWorldScale(wScale);
      const maxWScale = Math.max(Math.abs(wScale.x), Math.abs(wScale.y), Math.abs(wScale.z));
      const rad = (obj.geometry.boundingSphere ? obj.geometry.boundingSphere.radius : 0) * (maxWScale || 1);
      if (rad < minOutlineRad || rad > 65) continue; // skip tiny bolts/dust and giant terrain/sky/mountain backdrops

      obj.userData._celOutlined = true;

      if (obj.isInstancedMesh) {
        obj.frustumCulled = false;
        if (!includeInstancedOutlines) continue;
        if (rad < 0.35) continue;
        if (!obj.parent) continue;
        const isHarvestCrown = window.HHLook && (obj.geometry === SHARED_SPRUCE_CROWN_GEO || obj.geometry === SHARED_SPRUCE_SNOW_GEO);
        if (isHarvestCrown && !SWAY_HULL_MAT) SWAY_HULL_MAT = window.HHLook.swayOrchard(getCelHullMat(0.0264, 0.0029, 4.5));
        const outInst = new THREE.InstancedMesh(obj.geometry, isHarvestCrown ? SWAY_HULL_MAT : instHullMat, obj.count);
        outInst.instanceMatrix = obj.instanceMatrix;
        outInst.position.copy(obj.position);
        outInst.quaternion.copy(obj.quaternion);
        outInst.scale.copy(obj.scale);
        outInst.castShadow = false;
        outInst.receiveShadow = false;
        outInst.frustumCulled = false;
        outInst.userData._isCelOutline = true;
        if (obj.userData && obj.userData._isDistantFoliage) {
          outInst.userData._isDistantFoliageOutline = true;
        }
        obj.parent.add(outInst);
      } else {
        const outMesh = new THREE.Mesh(obj.geometry, hullMat);
        outMesh.castShadow = false;
        outMesh.receiveShadow = false;
        outMesh.userData._isCelOutline = true;
        if (isBgPass) outMesh.userData._isBgCelOutline = true;
        obj.add(outMesh);

        if (addCreases && !obj.userData._noCelCrease && obj.geometry.attributes.position.count <= maxCreaseVerts) {
          const edges = new THREE.EdgesGeometry(obj.geometry, creaseAngle);
          if (edges.attributes.position && edges.attributes.position.count > 0) {
            const lines = new THREE.LineSegments(edges, creaseMat);
            lines.renderOrder = 1;
            lines.userData._isCelOutline = true;
            obj.add(lines);
          }
        }
      }
    }
  };

  // Pre-compiles every helicopter cel-shading WebGL program ONCE during boot so switching helicopters/liveries never freezes ANGLE/D3D11!
  window.prewarmHeliShaders = function prewarmHeliShaders(renderer, scene, camera, doRender = false) {
    if (!renderer || !scene || !camera) return;
    const dummyGeo = new THREE.BoxGeometry(0.01, 0.01, 0.01);
    // Add a vertex color attribute copy so vertexColors=true permutation also compiles cleanly if ever used
    const dummyVCGeo = dummyGeo.clone();
    const vcCount = dummyVCGeo.attributes.position.count;
    dummyVCGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(vcCount * 3).fill(1), 3));
    const dummyTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat);
    dummyTex.needsUpdate = true;
    const grad = getCelGradientTex();
    const hullMat = getCelHullMat(0.013, 0.0016, 3.5);
    const mats = [
      enhanceHeliVinylPaintMat(new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: grad, map: dummyTex, side: THREE.FrontSide })),
      enhanceHeliVinylPaintMat(new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: grad, map: dummyTex, side: THREE.DoubleSide })),
      enhanceHeliVinylPaintMat(new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: grad, map: dummyTex, side: THREE.DoubleSide, transparent: true, alphaTest: 0.08 })),
      enhanceHeliVinylPaintMat(new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: grad, map: dummyTex, emissive: 0x111111, emissiveMap: dummyTex, side: THREE.FrontSide })),
      enhanceHeliVinylPaintMat(new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: grad, side: THREE.FrontSide })),
      enhanceHeliVinylPaintMat(new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: grad, side: THREE.DoubleSide })),
      enhanceHeliGlassMat(new THREE.MeshToonMaterial({ color: 0x4a627a, gradientMap: grad, side: THREE.DoubleSide })),
      new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: grad, map: dummyTex, side: THREE.FrontSide }),
      new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: grad, map: dummyTex, side: THREE.DoubleSide }),
      new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: grad, map: dummyTex, side: THREE.DoubleSide, transparent: true, alphaTest: 0.08 }),
      new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: grad, map: dummyTex, emissive: 0x111111, emissiveMap: dummyTex, side: THREE.FrontSide }),
      new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: grad, side: THREE.FrontSide }),
      new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: grad, side: THREE.DoubleSide }),
      new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: grad, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
      hullMat
    ];
    const grp = new THREE.Group();
    grp.position.set(0, 1.5, 0);
    for (const m of mats) {
      // Compile BOTH receiveShadow=true and receiveShadow=false permutations (e.g. glass/decals vs fuselage)
      for (const rShad of [true, false]) {
        const mesh = new THREE.Mesh(dummyGeo, m);
        mesh.frustumCulled = false;
        mesh.castShadow = rShad;
        mesh.receiveShadow = rShad;
        grp.add(mesh);
      }
    }
    const vcMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: grad, vertexColors: true, side: THREE.DoubleSide });
    const vcMesh = new THREE.Mesh(dummyVCGeo, vcMat);
    vcMesh.frustumCulled = false;
    vcMesh.receiveShadow = true;
    grp.add(vcMesh);

    scene.add(grp);
    try {
      if (doRender) {
        renderer.render(scene, camera);
      } else {
        renderer.compile(scene, camera);
      }
    } catch (_) {}
    scene.remove(grp);
    dummyGeo.dispose();
    dummyVCGeo.dispose();
    dummyTex.dispose();
    vcMat.dispose();
    for (const m of mats) {
      if (m !== hullMat) m.dispose();
    }
  };

  const WORLD_RADIUS = 1600;
  const HIGHWAY_X = -16;
  const TRUCK_POS = new THREE.Vector3(-2.6, 0, -22);
  const TRUCK_DROP_POS = new THREE.Vector3(-2.6, 0, -26.9);
  const CIV_FUEL_TRUCK_X = -2.2;
  const MIL_FUEL_TRUCK_X = 2.6; // Parked deep in the flat grassy shoulder so the wide M35A2 Heavy LZ Pad is well clear of highway traffic!
  const FUEL_TRUCK_POS = new THREE.Vector3(CIV_FUEL_TRUCK_X, 0, 16);
  const FUEL_PAD_CENTER = new THREE.Vector3(CIV_FUEL_TRUCK_X, 1.68, 14.2);
  const HELI_START_POS = new THREE.Vector3(CIV_FUEL_TRUCK_X, 2.9, 14.2);
  const DROP_RINGS = { bullseye: 5.5, inner: 11.5, outer: 19.0 };

  const TREE_TYPES = {
    spruce: {
      key: 'spruce',
      label: 'Oregon Noble Spruce',
      points: 150,
      weight: 1.15,
      scale: 1.0
    },
    blueSpruce: {
      key: 'blueSpruce',
      label: 'Colorado Blue Spruce',
      points: 250,
      weight: 1.35,
      scale: 1.12
    }
  };

  // ============================================================================
  // PROCEDURAL MAP GENERATOR STATE (3x Orchard Shapes, Seeded Hills & Seasons)
  // ============================================================================
  function makeRng(seed) {
    let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
    return () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  let MAP_STATE = null;

  function rollNewMapConfig(opts = {}) {
    const q = new URLSearchParams(window.location.search || '');
    const seed =
      typeof opts.seed === 'number'
        ? opts.seed
        : q.has('seed')
          ? parseInt(q.get('seed'), 10) || 4219
          : Math.floor(Math.random() * 900000) + 1000;
    const rng = makeRng(seed);

    // Normal Harvest mode: 75% Autumn, 25% Late Summer (Winter is reserved exclusively for Snowstorm mode!)
    let season = opts.season || q.get('season');
    if (season !== 'autumn' && season !== 'summer' && season !== 'winter') {
      const sr = rng();
      season = sr < 0.75 ? 'autumn' : 'summer';
    }

    // Weighted shape roll: 45% Irregular Organic, 20% Round/Oval, 20% Square/Rect, 15% Split Orchard
    let shape = opts.shape || q.get('shape');
    if (shape !== 'irregular' && shape !== 'round' && shape !== 'square' && shape !== 'split') {
      const hr = rng();
      shape = hr < 0.45 ? 'irregular' : hr < 0.65 ? 'round' : hr < 0.85 ? 'square' : 'split';
    }

    // Center & organic Fourier boundary harmonics for the 5x orchard footprint
    const cx = 348 + (rng() - 0.5) * 34;
    const cz = (rng() - 0.5) * 38;
    const rx = shape === 'square' ? 300 : 315 + (rng() - 0.5) * 30;
    const rz = shape === 'square' ? 280 : 295 + (rng() - 0.5) * 32;
    const harmonics = [
      { k: 2, amp: 0.14 + rng() * 0.12, ph: rng() * Math.PI * 2 },
      { k: 3, amp: 0.10 + rng() * 0.11, ph: rng() * Math.PI * 2 },
      { k: 4, amp: 0.06 + rng() * 0.08, ph: rng() * Math.PI * 2 },
      { k: 5, amp: 0.04 + rng() * 0.05, ph: rng() * Math.PI * 2 }
    ];

    // Extra organic lobe for irregular shape (creates dramatic bays & peninsulas like the sketch!)
    const lobes = [];
    if (shape === 'irregular') {
      const lobeCount = 2 + Math.floor(rng() * 2);
      for (let i = 0; i < lobeCount; i++) {
        const ang = (i / lobeCount) * Math.PI * 2 + (rng() - 0.5) * 1.1;
        lobes.push({
          x: cx + Math.cos(ang) * (rx * (0.48 + rng() * 0.24)),
          z: cz + Math.sin(ang) * (rz * (0.48 + rng() * 0.24)),
          rx: 120 + rng() * 75,
          rz: 112 + rng() * 70
        });
      }
    }

    // Split orchard divider parameters (either north/south wooded belt or mid-meadow wooded ridge)
    const splitAxis = rng() < 0.55 ? 'z' : 'x';
    const splitCenter = splitAxis === 'z' ? (rng() - 0.5) * 60 : 355 + (rng() - 0.5) * 52;
    const splitHalfWidth = 30 + rng() * 14;
    const splitWavePh = rng() * Math.PI * 2;

    // Seeded rolling hill clusters inside the 5x orchard (always flat near highway/trucks!)
    const hills = [];
    const hillCount = 6 + Math.floor(rng() * 2);
    for (let i = 0; i < hillCount; i++) {
      hills.push({
        x: 185 + rng() * 465,
        z: -280 + rng() * 560,
        radius: 65 + rng() * 58,
        height: 9.0 + rng() * 15.0
      });
    }

    MAP_STATE = {
      seed,
      season,
      shape,
      cx,
      cz,
      rx,
      rz,
      harmonics,
      lobes,
      splitAxis,
      splitCenter,
      splitHalfWidth,
      splitWavePh,
      hills,
      ponds: [],
      settlementPonds: [],
      orchardClusters: [],
      farmFields: [],
      woodlandClearings: [],
      dirtRoads: [],
      roadCurved: q.get('road') === 'straight' ? false : q.get('road') === 'curved' ? true : rng() < 0.70,
      roadNorthBow: -(26 + rng() * 64),
      roadSouthSweep: (rng() < 0.65 ? 1 : -1) * (105 + rng() * 145),
      roadNorthSweep: (rng() < 0.55 ? 1 : -1) * (95 + rng() * 135),
      roadFarWaveAmp: 50 + rng() * 75,
      roadFarWaveFreq: 0.0021 + rng() * 0.0011,
      wavePhA: rng() * Math.PI * 2,
      wavePhB: rng() * Math.PI * 2,
      nurseryMaxX: 165,
      musicalPadsArena: opts.musicalPadsArena || null,
      gameplayExclusions: Array.isArray(opts.gameplayExclusions) ? opts.gameplayExclusions : []
    };

    // 1. Build ONE full Main Dirt Road Circuit branching off the highway (north) -> looping N/E/S around orchard -> back to highway (south)!
    const southJuncZ = 355;
    const northJuncZ = -475;
    const mainLoopCtrl = [
      new THREE.Vector3(getRoadX(southJuncZ) + 5.2, 0, southJuncZ),
      new THREE.Vector3(165 + (rng() - 0.5) * 30, 0, 445 + (rng() - 0.5) * 28),
      new THREE.Vector3(495 + (rng() - 0.5) * 40, 0, 485 + (rng() - 0.5) * 30),
      new THREE.Vector3(775 + (rng() - 0.5) * 30, 0, 345 + (rng() - 0.5) * 30),
      new THREE.Vector3(845 + (rng() - 0.5) * 30, 0, 45 + (rng() - 0.5) * 40),
      new THREE.Vector3(810 + (rng() - 0.5) * 30, 0, -255 + (rng() - 0.5) * 30),
      new THREE.Vector3(695 + (rng() - 0.5) * 30, 0, -475 + (rng() - 0.5) * 24),
      new THREE.Vector3(445 + (rng() - 0.5) * 35, 0, -535 + (rng() - 0.5) * 24),
      new THREE.Vector3(185 + (rng() - 0.5) * 30, 0, -520 + (rng() - 0.5) * 24),
      new THREE.Vector3(getRoadX(northJuncZ) + 5.2, 0, northJuncZ)
    ];
    const mainCurve = new THREE.CatmullRomCurve3(mainLoopCtrl, false, 'catmullrom', 0.45);
    const mainPts = mainCurve.getPoints(96).map((p) => ({ x: p.x, z: p.z }));
    MAP_STATE.dirtRoads.push({ pts: mainPts, halfW: 3.9, isMain: true });

    // 2. Scatter scenic woodland settlements INSIDE & OUTSIDE the main dirt road circuit (all connected via offshoot driveways!)
    const settlementSpecs = [
      // Small cabins (both inside between orchard & dirt loop, and outside past dirt loop)
      { type: 'cabin', radius: 21, minX: 40, maxX: 250, minZ: 315, maxZ: 405 },
      { type: 'cabin', radius: 21, minX: 140, maxX: 460, minZ: -645, maxZ: -575 },
      { type: 'cabin', radius: 21, minX: 540, maxX: 730, minZ: 280, maxZ: 425 },
      { type: 'cabin', radius: 21, minX: 580, maxX: 745, minZ: -395, maxZ: -250 },
      // Large Farms (clustered buildings + HUGE fenced pasture w/ watering pond & animated animals) outside dirt circuit
      { type: 'farm', radius: 74, minX: 930, maxX: 1120, minZ: -220, maxZ: 220 },
      { type: 'farm', radius: 74, minX: 130, maxX: 430, minZ: 595, maxZ: 790 },
      // Massive Ranches (clustered buildings + MASSIVE fenced range w/ watering pond & animated animals) outside dirt circuit
      { type: 'ranch', radius: 88, minX: 590, maxX: 980, minZ: 605, maxZ: 880 },
      { type: 'ranch', radius: 88, minX: 560, maxX: 960, minZ: -860, maxZ: -640 }
    ];
    const junctions = []; // where driveways meet the main dirt road
    for (let sIdx = 0; sIdx < settlementSpecs.length; sIdx++) {
      const sp = settlementSpecs[sIdx];
      for (let tries = 0; tries < 64; tries++) {
        const sx = sp.minX + rng() * (sp.maxX - sp.minX);
        const sz = sp.minZ + rng() * (sp.maxZ - sp.minZ);
        if (Math.abs(sx - getRoadX(sz)) < sp.radius + 36) continue;
        if (Math.abs(sz - getRiverZ(sx)) < getRiverHalfWidth(sx) + sp.radius + 22) continue;
        if (isInsideOrchardMask(sx, sz, sp.radius + 22)) continue;
        // Keep settlement yard off the main dirt road itself
        let tooCloseMain = false;
        let bestJx = mainPts[0].x;
        let bestJz = mainPts[0].z;
        let bestD = Infinity;
        for (let k = 2; k < mainPts.length - 2; k++) {
          const d = Math.hypot(mainPts[k].x - sx, mainPts[k].z - sz);
          if (d < (sp.type === 'cabin' ? sp.radius + 14 : 42)) {
            tooCloseMain = true;
            break;
          }
          const taken = junctions.some((j) => {
            const gap = Math.hypot(j.x - mainPts[k].x, j.z - mainPts[k].z);
            if (gap >= 30) return false;
            return gap > 1 || (j.ux * (sx - j.x) + j.uz * (sz - j.z)) / (d || 1) > -0.85;
          });
          if (d < bestD && !taken) {
            bestD = d;
            bestJx = mainPts[k].x;
            bestJz = mainPts[k].z;
          }
        }
        if (tooCloseMain || bestD > 420) continue;
        if ((sx - getRoadX(sz)) * (bestJx - getRoadX(bestJz)) < 0) continue; // never send a driveway across the highway
        if (MAP_STATE.woodlandClearings.some((c) => Math.hypot(c.x - sx, c.z - sz) < c.radius + sp.radius + 45)) continue;
        const baseY = getTerrainHeight(sx, sz);
        if (baseY < 0.5 || baseY > 38) continue;

        // Orient building entrance (+Z local) dead-on toward its junction on the main dirt road!
        const vx = bestJx - sx;
        const vz = bestJz - sz;
        const vLen = Math.hypot(vx, vz) || 1;
        const ux = vx / vLen;
        const uz = vz / vLen;
        const rotY = Math.atan2(ux, uz);

        // Straight-in gate alignment: driveway curves from main dirt road -> aligns straight with gate -> runs cleanly INSIDE the gate into the yard!
        const yardInDist = sp.type === 'ranch' ? 14.0 : sp.type === 'farm' ? 14.0 : 8.5;
        const approachDist = sp.type === 'ranch' ? 36.0 : sp.type === 'farm' ? 34.0 : 17.5;
        const gateInX = sx + ux * yardInDist;
        const gateInZ = sz + uz * yardInDist;
        const gateOutX = sx + ux * approachDist;
        const gateOutZ = sz + uz * approachDist;

        // Gentle organic curve between main road junction and straight gate approach (keeping perpendicular entry through the gate!)
        const perpX = -uz;
        const perpZ = ux;
        const bend = (rng() - 0.5) * Math.min(26, Math.max(0, bestD - approachDist) * 0.28);
        const midX = (bestJx + gateOutX) * 0.5 + perpX * bend;
        const midZ = (bestJz + gateOutZ) * 0.5 + perpZ * bend;

        const ctrlPts =
          bestD > approachDist + 14
            ? [
                new THREE.Vector3(bestJx, 0, bestJz),
                new THREE.Vector3(midX, 0, midZ),
                new THREE.Vector3(gateOutX, 0, gateOutZ),
                new THREE.Vector3(gateInX, 0, gateInZ)
              ]
            : [
                new THREE.Vector3(bestJx, 0, bestJz),
                new THREE.Vector3(gateOutX, 0, gateOutZ),
                new THREE.Vector3(gateInX, 0, gateInZ)
              ];

        const spurCurve = new THREE.CatmullRomCurve3(ctrlPts, false, 'catmullrom', 0.35);
        const spurSegs = Math.max(10, Math.min(32, Math.round(bestD / 12)));
        const spurPts = spurCurve.getPoints(spurSegs).map((p) => ({ x: p.x, z: p.z }));
        MAP_STATE.dirtRoads.push({ pts: spurPts, halfW: 2.75, isMain: false });
        junctions.push({ x: bestJx, z: bestJz, ux: -ux, uz: -uz });

        MAP_STATE.woodlandClearings.push({
          type: sp.type,
          x: sx,
          z: sz,
          y: baseY,
          radius: sp.radius,
          rotY
        });
        // Register farm & ranch pasture watering ponds for grass exclusion (sculpted 32-seg natural earthen basin & bank!)
        if (sp.type === 'farm' || sp.type === 'ranch') {
          const pLocX = sp.type === 'ranch' ? 46.0 : 34.0;
          const pLocZ = sp.type === 'ranch' ? -26.0 : -18.0;
          const cR = Math.cos(rotY);
          const sR = Math.sin(rotY);
          const pwx = sx + pLocX * cR + pLocZ * sR;
          const pwz = sz - pLocX * sR + pLocZ * cR;
          MAP_STATE.settlementPonds.push({
            x: pwx,
            z: pwz,
            rx: sp.type === 'ranch' ? 15.6 : 12.4,
            rz: sp.type === 'ranch' ? 10.8 : 8.8,
            rot: rotY,
            rimY: baseY,
            waterY: baseY - 0.15
          });
        }
        break;
      }
    }

    // Precompute fast bounding boxes for each dirt road polyline (used for forest clearing & MFD topo map)
    const boundRoad = (dr) => {
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (const p of dr.pts) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.z < minZ) minZ = p.z;
        if (p.z > maxZ) maxZ = p.z;
      }
      dr.minX = minX - dr.halfW - 10;
      dr.maxX = maxX + dr.halfW + 10;
      dr.minZ = minZ - dr.halfW - 10;
      dr.maxZ = maxZ + dr.halfW + 10;
    };
    MAP_STATE.dirtRoads.forEach(boundRoad);

    // Occasional scenic farm ponds inside the orchard (~65% of maps get 1-2 ponds; opts.forcePonds or ?pond=1 forces 2, ?pond=0 disables)
    const pondParam = q.get('pond');
    const wantPonds = opts.forceNoPonds
      ? 0
      : (typeof opts.forcePonds === 'number'
        ? opts.forcePonds
        : (pondParam === '0' ? 0 : pondParam === '1' ? 2 : rng() < 0.65 ? (rng() < 0.45 ? 2 : 1) : 0));
    for (let pIdx = 0; pIdx < wantPonds; pIdx++) {
      for (let tries = 0; tries < 60; tries++) {
        const px = 215 + rng() * 320;
        const pz = -205 + rng() * 410;
        if (!isInsideOrchardMask(px, pz, -30)) continue;
        // Keep ponds clear of highway, dirt roads, harvest lanes, and other ponds
        if (Math.abs(px - getRoadX(pz)) < 68) continue;
        if (isOnDirtRoad(px, pz, 34)) continue;
        if (MAP_STATE.ponds.some((op) => Math.hypot(op.x - px, op.z - pz) < 130)) continue;
        const rx = 21 + rng() * 14;
        const rz = 14 + rng() * 10;
        const rot = (rng() - 0.5) * Math.PI;
        // Sample pre-pond terrain across 8 rim points + center so pond sits on gentle ground with intact 360° banks!
        const cRot = Math.cos(rot);
        const sRot = Math.sin(rot);
        let minRim = getTerrainHeight(px, pz);
        let maxRim = minRim;
        let sumRim = minRim;
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          const lx = Math.cos(a) * rx * 1.25;
          const lz = Math.sin(a) * rz * 1.25;
          const rh = getTerrainHeight(px + lx * cRot - lz * sRot, pz + lx * sRot + lz * cRot);
          if (rh < minRim) minRim = rh;
          if (rh > maxRim) maxRim = rh;
          sumRim += rh;
        }
        const avgRim = sumRim / 9;
        if (avgRim > 11.5 || maxRim - minRim > (tries < 35 ? 2.6 : 4.2)) continue;
        const rimY = Math.max(0.85, Math.min(maxRim, Math.max(minRim + 0.35, avgRim)));
        MAP_STATE.ponds.push({
          x: px,
          z: pz,
          rx,
          rz,
          rot,
          wobPh: rng() * Math.PI * 2,
          rimY,
          waterY: Math.max(0.25, rimY - 0.52)
        });
        break;
      }
    }

    // Random organic tree clusters INSIDE the mature orchard: STRICTLY 1 to 3 clusters max per map!
    // Placed well clear of the highway, helipad, fuel pad, truck, barn, nursery (x < 195), ponds & harvest lanes.
    if (!opts.forceNoOrchardClusters) {
      const wantClusters = 1 + Math.floor(rng() * 3); // strictly 1, 2, or 3
      const clusterThemes = ['broadleaf', 'conifer', 'mixed', 'birch'];
      for (let cIdx = 0; cIdx < wantClusters; cIdx++) {
        let placed = false;
        for (let tries = 0; tries < 70; tries++) {
          const relaxed = tries >= 45;
          const cr = 13.5 + rng() * 5.0; // 13.5..18.5m organic mini-grove footprint
          const cx = 200 + rng() * 390;  // strictly in mature orchard (x >= 200), clear of nursery & Tower Stack pads
          const cz = -240 + rng() * 480;
          if (!isInsideOrchardMask(cx, cz, -(cr + (relaxed ? 8 : 15)))) continue;
          if (isInsideOrchardPond(cx, cz, cr + 14)) continue;
          if (!relaxed && getHarvestLaneDist(cx, cz) < cr + 4.5) continue;
          if (relaxed && getHarvestLaneDist(cx, cz) < cr * 0.55) continue;
          if (Math.hypot(cx - 12, cz + 55) < 48) continue;
          if (Math.hypot(cx - TRUCK_POS.x, cz - TRUCK_POS.z) < 60) continue;
          if (Math.hypot(cx - FUEL_TRUCK_POS.x, cz - FUEL_TRUCK_POS.z) < 60) continue;
          if (MAP_STATE.orchardClusters.some((oc) => Math.hypot(oc.x - cx, oc.z - cz) < (relaxed ? 88 : 115))) continue;
          const baseY = getTerrainHeight(cx, cz);
          if (baseY < 0.3 || baseY > 36) continue;
          MAP_STATE.orchardClusters.push({
            x: cx,
            z: cz,
            y: baseY,
            radius: cr,
            theme: clusterThemes[Math.floor(rng() * clusterThemes.length)],
            treeCount: 3 + Math.floor(rng() * 4), // 3..6 trees per mini-grove
            seed: Math.floor(rng() * 100000) + cIdx * 977
          });
          placed = true;
          break;
        }
        if (!placed && MAP_STATE.orchardClusters.length >= 3) break;
      }
      // Hard safety clamp: never allow more than 3 orchard clusters
      if (MAP_STATE.orchardClusters.length > 3) {
        MAP_STATE.orchardClusters.length = 3;
      }
    }

    // Orchard lanes used to stop dead at the forest edge. Where there is a clear run (no river, yard or
    // other road in the way) up to four of them carry on and join the main dirt road.
    if (MAP_STATE.gameplayExclusions.length === 0 && !MAP_STATE.musicalPadsArena) {
      const laneAcross = [
        (x) => -185 + Math.sin(x * 0.011 + 0.5) * 14,
        (x) => -62 + Math.sin(x * 0.014) * 11 + Math.cos(x * 0.009) * 5,
        (x) => 62 + Math.cos(x * 0.014) * 11 - Math.sin(x * 0.009) * 5,
        (x) => 185 + Math.cos(x * 0.011 - 0.4) * 14
      ];
      const laneAlong = [
        (z) => 180 + Math.sin(z * 0.018) * 10,
        (z) => 320 + Math.cos(z * 0.016 + 0.8) * 12,
        (z) => 460 + Math.sin(z * 0.017 - 0.6) * 12,
        (z) => 585 + Math.cos(z * 0.019 + 1.2) * 10
      ];
      const ends = [];
      for (const f of laneAcross) for (let x = 686; x > 260; x -= 4) if (isInsideOrchardMask(x, f(x), 0)) { ends.push({ x, z: f(x), dx: 1, dz: 0 }); break; }
      for (const f of laneAlong) for (const sg of [1, -1]) for (let z = 331; z > 90; z -= 4) if (isInsideOrchardMask(f(z * sg), z * sg, 0)) { ends.push({ x: f(z * sg), z: z * sg, dx: 0, dz: sg }); break; }
      const links = [];
      for (const e of ends) {
        let best = null;
        for (let k = 4; k < mainPts.length - 4; k++) {
          const p = mainPts[k];
          const L = Math.hypot(p.x - e.x, p.z - e.z) || 1;
          if (L < 30 || L > 330 || (best && L >= best.L)) continue;
          if (((p.x - e.x) * e.dx + (p.z - e.z) * e.dz) / L < 0.72) continue;
          const tx = mainPts[k + 1].x - mainPts[k - 1].x;
          const tz = mainPts[k + 1].z - mainPts[k - 1].z;
          if (Math.abs((p.x - e.x) * tx + (p.z - e.z) * tz) / (L * (Math.hypot(tx, tz) || 1)) > 0.5) continue;
          if (junctions.some((j) => Math.hypot(j.x - p.x, j.z - p.z) < 55)) continue;
          best = { L, p };
        }
        if (!best) continue;
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(best.p.x, 0, best.p.z),
          new THREE.Vector3(e.x + e.dx * best.L * 0.42 + (best.p.x - e.x) * 0.12, 0, e.z + e.dz * best.L * 0.42 + (best.p.z - e.z) * 0.12),
          new THREE.Vector3(e.x, 0, e.z),
          new THREE.Vector3(e.x - e.dx * 7, 0, e.z - e.dz * 7)
        ], false, 'catmullrom', 0.4);
        const pts = curve.getPoints(Math.max(12, Math.round(best.L / 10))).map((p) => ({ x: p.x, z: p.z }));
        const clear = pts.every((p, i) =>
          Math.abs(p.z - getRiverZ(p.x)) > getRiverHalfWidth(p.x) + 12 &&
          Math.abs(p.x - getRoadX(p.z)) > 30 &&
          !isInsideSettlementYard(p.x, p.z, 14) &&
          !isInsideOrchardPond(p.x, p.z, 8) &&
          (i < 2 || !isOnDirtRoad(p.x, p.z, 6)));
        if (clear) links.push({ L: best.L, pts, j: best.p });
      }
      links.sort((a, b) => a.L - b.L);
      let made = 0;
      for (const l of links) {
        if (made >= 4) break;
        if (junctions.some((j) => Math.hypot(j.x - l.j.x, j.z - l.j.z) < 55)) continue;
        if (l.pts.some((p, i) => i > 1 && isOnDirtRoad(p.x, p.z, 6))) continue;
        const dr = { pts: l.pts, halfW: 3.2, isMain: false, isLane: true };
        boundRoad(dr);
        MAP_STATE.dirtRoads.push(dr);
        junctions.push({ x: l.j.x, z: l.j.z, ux: 0, uz: 0 });
        made++;
      }
    }

    // =========================================================================
    // LARGE VALLEY FARMLAND QUILT (GRID-LIKE CORNFIELDS & SOYBEAN FIELDS)
    // Replaces much of the middle scattered forest between the dense orchard
    // perimeter forest and the dense exterior foothill/mountain forest, with
    // dirt/gravel access roads running cleanly between every adjacent parcel!
    // =========================================================================
    if (!opts.forceNoFarmland) {
      const cellW = 168;
      const cellH = 148;
      const roadInset = 5.2; // 10.4m total dirt access road between adjacent parcels
      const gridOriginX = -820;
      const gridOriginZ = -1040;
      const cols = 13; // x: -820 .. +1364
      const rows = 14; // z: -1040 .. +1032

      const parcelPointValid = (px, pz) => {
        // Stay inside the flat-to-gently-rolling middle valley (keep exterior foothill/mountain forest dense!)
        const distC = Math.hypot(px - 260, pz);
        if (distC > 1340) return false;
        // Preserve the dense forest wall surrounding the orchard (fades naturally out to ~105m from orchard edge)
        if (isInsideOrchardMask(px, pz, 102)) return false;
        // Keep clear of highway, staging yard, barn/sawmill apron & river riparian belt
        if (Math.abs(px - getRoadX(pz)) < 22) return false;
        if (px > -65 && px < 48 && pz > -105 && pz < 62) return false;
        if (Math.abs(pz - getRiverZ(px)) < getRiverHalfWidth(px) + 28) return false;
        // Keep clear of woodland farm/ranch/cabin building yards so fields extend right up to them!
        for (let i = 0; i < MAP_STATE.woodlandClearings.length; i++) {
          const c = MAP_STATE.woodlandClearings[i];
          const pad = c.type === 'cabin' ? 14 : 10;
          if (Math.hypot(px - c.x, pz - c.z) < c.radius + pad) return false;
        }
        const h = getTerrainHeight(px, pz);
        if (h < 0.2 || h > 30) return false;
        return true;
      };

      // Nothing may stand or run in the crops: yards and pastures, dirt roads, the highway, the river, the orchard
      const blocked = (px, pz) =>
        isInsideSettlementYard(px, pz, 12) ||
        isOnDirtRoad(px, pz, 9) ||
        Math.abs(px - getRoadX(pz)) < 24 ||
        Math.abs(pz - getRiverZ(px)) < getRiverHalfWidth(px) + 16 ||
        isInsideOrchardMask(px, pz, 30);
      const sideBesideRoad = (line, from, to, alongZ) => {
        for (let k = 0; k <= 10; k++) {
          const v = from + ((to - from) * k) / 10;
          if (alongZ ? runsBesideDirtRoad(line, v, true) : runsBesideDirtRoad(v, line, false)) return true;
        }
        return false;
      };
      const CELL = 8;
      const clearRects = (x0, x1, z0, z1) => {
        const nx = Math.round((x1 - x0) / CELL);
        const nz = Math.round((z1 - z0) / CELL);
        const sx = (x1 - x0) / nx;
        const sz = (z1 - z0) / nz;
        const bad = [];
        let any = false;
        for (let i = 0; i <= nx; i++) {
          bad.push([]);
          for (let j = 0; j <= nz; j++) {
            const b = blocked(x0 + i * sx, z0 + j * sz);
            bad[i].push(b);
            any = any || b;
          }
        }
        if (!any) return [{ x0, x1, z0, z1, cut: false }];
        const out = [];
        for (let n = 0; n < 2; n++) {
          let best = null;
          for (let a = 0; a < nx; a++) {
            const run = new Array(nz + 1).fill(true);
            for (let i = a; i <= nx; i++) {
              for (let j = 0; j <= nz; j++) if (bad[i][j]) run[j] = false;
              if (i === a) continue;
              let start = -1;
              for (let j = 0; j <= nz + 1; j++) {
                if (j <= nz && run[j]) { if (start < 0) start = j; continue; }
                if (start >= 0) {
                  const w = (i - a) * sx;
                  const h = (j - 1 - start) * sz;
                  if (w >= 44 && h >= 44 && (!best || w * h > best.area)) best = { area: w * h, a, i, s: start, e: j - 1 };
                  start = -1;
                }
              }
            }
          }
          if (!best) break;
          out.push({ x0: x0 + best.a * sx, x1: x0 + best.i * sx, z0: z0 + best.s * sz, z1: z0 + best.e * sz, cut: true });
          for (let i = Math.max(0, best.a - 2); i <= Math.min(nx, best.i + 2); i++) for (let j = Math.max(0, best.s - 2); j <= Math.min(nz, best.e + 2); j++) bad[i][j] = true;
        }
        return out;
      };

      for (let gx = 0; gx < cols; gx++) {
        for (let gz = 0; gz < rows; gz++) {
          const x0 = gridOriginX + gx * cellW + roadInset;
          const x1 = gridOriginX + (gx + 1) * cellW - roadInset;
          const z0 = gridOriginZ + gz * cellH + roadInset;
          const z1 = gridOriginZ + (gz + 1) * cellH - roadInset;
          const cx = (x0 + x1) * 0.5;
          const cz = (z0 + z1) * 0.5;

          // Check 5 sample points (center + 4 inset corners) so every parcel sits cleanly in valley farmland
          if (
            !parcelPointValid(cx, cz) ||
            !parcelPointValid(x0 + 12, z0 + 12) ||
            !parcelPointValid(x1 - 12, z0 + 12) ||
            !parcelPointValid(x0 + 12, z1 - 12) ||
            !parcelPointValid(x1 - 12, z1 - 12)
          ) {
            continue;
          }
          // Leave ~10% natural wooded pockets scattered organically between farm blocks
          const pocketHash = Math.sin((gx + 1.3) * 12.9898 + (gz + 2.7) * 78.233 + MAP_STATE.seed * 0.01) * 43758.5453;
          const pocketRnd = pocketHash - Math.floor(pocketHash);
          if (pocketRnd < 0.10) continue;

          const crop = ((gx + gz + Math.floor(pocketRnd * 3)) % 2 === 0) ? 'corn' : 'soybean';
          const rowAxis = ((gx * 3 + gz) % 2 === 0) ? 'z' : 'x';
          const shade = Math.floor(pocketRnd * 3); // 0, 1, or 2 ripeness variation

          for (const q of clearRects(x0, x1, z0, z1)) {
            MAP_STATE.farmFields.push({
              gx,
              gz,
              minX: q.x0,
              maxX: q.x1,
              minZ: q.z0,
              maxZ: q.z1,
              cx: (q.x0 + q.x1) * 0.5,
              cz: (q.z0 + q.z1) * 0.5,
              crop,
              rowAxis,
              shade,
              roadInset,
              cut: q.cut,
              // field tracks run only along true parcel lines, and never right beside a dirt road
              trackL: q.x0 === x0 && !sideBesideRoad(x0 - roadInset, q.z0, q.z1, true),
              trackR: q.x1 === x1 && !sideBesideRoad(x1 + roadInset, q.z0, q.z1, true),
              trackT: q.z0 === z0 && !sideBesideRoad(z0 - roadInset, q.x0, q.x1, false),
              trackB: q.z1 === z1 && !sideBesideRoad(z1 + roadInset, q.x0, q.x1, false)
            });
          }
        }
      }
    }

    return MAP_STATE;
  }

  function getFarmFieldAt(x, z, pad = 0) {
    if (!MAP_STATE || !MAP_STATE.farmFields || MAP_STATE.farmFields.length === 0) return null;
    const fields = MAP_STATE.farmFields;
    for (let i = 0; i < fields.length; i++) {
      const f = fields[i];
      if (x >= f.minX - pad && x <= f.maxX + pad && z >= f.minZ - pad && z <= f.maxZ + pad) {
        return f;
      }
    }
    return null;
  }

  function isOnFarmAccessRoad(x, z, pad = 0) {
    if (!MAP_STATE || !MAP_STATE.farmFields || MAP_STATE.farmFields.length === 0) return false;
    const fields = MAP_STATE.farmFields;
    for (let i = 0; i < fields.length; i++) {
      const f = fields[i];
      const rPad = f.roadInset + 1.0 + pad;
      if (x >= f.minX - rPad && x <= f.maxX + rPad && z >= f.minZ - rPad && z <= f.maxZ + rPad) {
        if (x < f.minX - pad || x > f.maxX + pad || z < f.minZ - pad || z > f.maxZ + pad) {
          if ((x < f.minX && f.trackL) || (x > f.maxX && f.trackR) || (z < f.minZ && f.trackT) || (z > f.maxZ && f.trackB)) return true;
        }
      }
    }
    return false;
  }

  function runsBesideDirtRoad(x, z, alongZ) {
    const roads = (MAP_STATE && MAP_STATE.dirtRoads) || [];
    for (const dr of roads) {
      if (x < dr.minX - 8 || x > dr.maxX + 8 || z < dr.minZ - 8 || z > dr.maxZ + 8) continue;
      const lim2 = (dr.halfW + 14) * (dr.halfW + 14);
      for (let i = 0; i < dr.pts.length - 1; i++) {
        const a = dr.pts[i];
        const abx = dr.pts[i + 1].x - a.x;
        const abz = dr.pts[i + 1].z - a.z;
        const len2 = abx * abx + abz * abz || 1;
        const t = Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / len2));
        const dx = x - (a.x + abx * t);
        const dz = z - (a.z + abz * t);
        if (dx * dx + dz * dz > lim2) continue;
        const along = Math.abs(alongZ ? abz : abx) / Math.sqrt(len2);
        if (along > 0.72) return true;
      }
    }
    return false;
  }

  // Building yards of the outer cabins, farms and ranches, including their fenced pastures
  function isInsideSettlementYard(x, z, pad = 0) {
    const list = (MAP_STATE && MAP_STATE.woodlandClearings) || [];
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      const dx = x - c.x;
      const dz = z - c.z;
      if (dx * dx + dz * dz < (c.radius + pad) * (c.radius + pad)) return true;
      if (c.type === 'cabin') continue;
      const cr = Math.cos(c.rotY);
      const sr = Math.sin(c.rotY);
      const lx = dx * cr - dz * sr;
      const lz = dx * sr + dz * cr;
      const b = c.type === 'farm' ? [-38, 74, -64, 30] : [-44, 88, -80, 32];
      if (lx > b[0] - pad && lx < b[1] + pad && lz > b[2] - pad && lz < b[3] + pad) return true;
    }
    return false;
  }

  function isInsideFarmlandZone(x, z, pad = 0) {
    if (!MAP_STATE || !MAP_STATE.farmFields || MAP_STATE.farmFields.length === 0) return false;
    const fields = MAP_STATE.farmFields;
    for (let i = 0; i < fields.length; i++) {
      const f = fields[i];
      const m = f.roadInset + pad;
      if (x >= f.minX - m && x <= f.maxX + m && z >= f.minZ - m && z <= f.maxZ + m) {
        return true;
      }
    }
    return false;
  }

  function isInsideOrchardCluster(x, z, margin = 0) {
    if (!MAP_STATE || !MAP_STATE.orchardClusters || MAP_STATE.orchardClusters.length === 0) return false;
    for (let i = 0; i < MAP_STATE.orchardClusters.length; i++) {
      const c = MAP_STATE.orchardClusters[i];
      const r = c.radius + margin;
      const dx = x - c.x;
      const dz = z - c.z;
      if (dx * dx + dz * dz <= r * r) return true;
    }
    return false;
  }

  function getOrchardPondNormDist(x, z, pond) {
    const dx = x - pond.x;
    const dz = z - pond.z;
    const c = Math.cos(-pond.rot);
    const s = Math.sin(-pond.rot);
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    const ang = Math.atan2(lz, lx);
    const wob = 1.0 + Math.sin(ang * 2 + pond.wobPh) * 0.14 + Math.cos(ang * 3 - pond.wobPh) * 0.08;
    const nx = lx / (pond.rx * wob);
    const nz = lz / (pond.rz * wob);
    return Math.hypot(nx, nz);
  }

  function isInsideOrchardPond(x, z, margin = 0) {
    if (!MAP_STATE || !MAP_STATE.ponds || MAP_STATE.ponds.length === 0) return false;
    for (let i = 0; i < MAP_STATE.ponds.length; i++) {
      const pond = MAP_STATE.ponds[i];
      const padScale = margin !== 0 ? 1 + margin / Math.min(pond.rx, pond.rz) : 1;
      if (getOrchardPondNormDist(x, z, pond) <= padScale) return true;
    }
    return false;
  }

  function getSettlementPondNormDist(x, z, sp) {
    const dx = x - sp.x;
    const dz = z - sp.z;
    const c = Math.cos(-sp.rot);
    const s = Math.sin(-sp.rot);
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    return Math.hypot(lx / sp.rx, lz / sp.rz);
  }

  function isInsideSettlementPond(x, z, margin = 0) {
    if (!MAP_STATE || !MAP_STATE.settlementPonds || MAP_STATE.settlementPonds.length === 0) return false;
    for (let i = 0; i < MAP_STATE.settlementPonds.length; i++) {
      const sp = MAP_STATE.settlementPonds[i];
      const padScale = margin !== 0 ? 1 + margin / Math.min(sp.rx, sp.rz) : 1;
      if (getSettlementPondNormDist(x, z, sp) <= padScale) return true;
    }
    return false;
  }

  function isOnDirtRoad(x, z, pad = 0) {
    if (!MAP_STATE || !MAP_STATE.dirtRoads || MAP_STATE.dirtRoads.length === 0) return false;
    const roads = MAP_STATE.dirtRoads;
    for (let r = 0; r < roads.length; r++) {
      const dr = roads[r];
      if (x < dr.minX - pad || x > dr.maxX + pad || z < dr.minZ - pad || z > dr.maxZ + pad) continue;
      const thresh2 = (dr.halfW + pad) * (dr.halfW + pad);
      const pts = dr.pts;
      for (let i = 0; i < pts.length - 1; i++) {
        const ax = pts[i].x, az = pts[i].z;
        const bx = pts[i + 1].x, bz = pts[i + 1].z;
        const abx = bx - ax, abz = bz - az;
        const len2 = abx * abx + abz * abz || 1;
        let t = ((x - ax) * abx + (z - az) * abz) / len2;
        if (t < 0) t = 0;
        else if (t > 1) t = 1;
        const dx = x - (ax + abx * t);
        const dz = z - (az + abz * t);
        if (dx * dx + dz * dz <= thresh2) return true;
      }
    }
    return false;
  }

  // Procedural highway centerline X(z): straight past the truck/helipad yard (|z|<=85),
  // smoothly curving around the orchard and sweeping all the way to the map edges (z = ±1920)
  function getRoadX(z) {
    if (!MAP_STATE || !MAP_STATE.roadCurved || Math.abs(z) <= 85) return HIGHWAY_X;
    const m = MAP_STATE;
    let off = 0;
    if (z > 85) {
      const u = z - 85;
      const wNear = THREE.MathUtils.smoothstep(u, 0, 230);
      const wSweep = THREE.MathUtils.smoothstep(z, 260, 700);
      const wFar = THREE.MathUtils.smoothstep(z, 440, 1220);
      if (m.roadSouthSweep > 0) {
        // Hug west side of orchard, then sweep gracefully eastward around the south end of the orchard!
        off = -22 * wNear * (1 - wSweep) + m.roadSouthSweep * wSweep + Math.sin((z - 440) * m.roadFarWaveFreq) * m.roadFarWaveAmp * wFar;
      } else {
        off = m.roadSouthSweep * wNear + Math.sin((z - 220) * m.roadFarWaveFreq) * m.roadFarWaveAmp * wFar;
      }
    } else {
      const u = -z - 85;
      const wNear = THREE.MathUtils.smoothstep(u, 0, 230);
      const wFar = THREE.MathUtils.smoothstep(-z, 440, 1180);
      off = m.roadNorthBow * wNear + m.roadNorthSweep * wFar + Math.sin((-z - 440) * m.roadFarWaveFreq) * m.roadFarWaveAmp * wFar;
    }
    return THREE.MathUtils.clamp(HIGHWAY_X + off, -520, 480);
  }

  const _roadTanOut = { dx: 0, dz: 5, yaw: 0, nx: 1, nz: 0 };
  function getRoadTangent(z) {
    const dx = getRoadX(z + 2.5) - getRoadX(z - 2.5);
    const dz = 5.0;
    const len = Math.hypot(dx, dz) || 1;
    _roadTanOut.dx = dx;
    _roadTanOut.dz = dz;
    _roadTanOut.yaw = Math.atan2(dx, dz);
    _roadTanOut.nx = dz / len;
    _roadTanOut.nz = -dx / len;
    return _roadTanOut;
  }

  // Evaluate whether (x, z) lies inside the current shift's procedural 5x orchard footprint
  function isInsideGameplayExclusion(x, z, pad = 0) {
    if (!MAP_STATE) return false;
    if (MAP_STATE.musicalPadsArena) {
      const ma = MAP_STATE.musicalPadsArena;
      if (Math.hypot(x - ma.x, z - ma.z) < ma.radius + 10 + pad) return true;
    }
    const ex = MAP_STATE.gameplayExclusions;
    if (Array.isArray(ex) && ex.length > 0) {
      for (let i = 0; i < ex.length; i++) {
        const g = ex[i];
        if (!g) continue;
        if (typeof g.radius === 'number') {
          if (Math.hypot(x - g.x, z - g.z) < g.radius + pad) return true;
        } else if (typeof g.minX === 'number') {
          if (x >= g.minX - pad && x <= g.maxX + pad && z >= g.minZ - pad && z <= g.maxZ + pad) return true;
        }
      }
    }
    return false;
  }

  function isInsideOrchardMask(x, z, pad = 0) {
    if (!MAP_STATE) rollNewMapConfig();
    const m = MAP_STATE;
    // Never overlap curved highway/staging apron or north river channel
    const roadEdgeX = Math.max(22, getRoadX(z) + 32);
    if (x < roadEdgeX - pad || x > 685 + pad) return false;
    if (Math.abs(z - getRiverZ(x)) < getRiverHalfWidth(x) + 14 - pad) return false;

    // Front nursery connector tongue near the road so the orchard always meets the nursery cleanly
    if (x >= roadEdgeX - pad && x <= 172 + pad && Math.abs(z) <= 125 + pad) {
      if (m.shape !== 'split' || m.splitAxis !== 'z' || Math.abs(z - m.splitCenter) > m.splitHalfWidth - pad) {
        return true;
      }
    }

    let inside = false;
    const dx = x - m.cx;
    const dz = z - m.cz;
    if (m.shape === 'square') {
      const ex = m.rx + pad;
      const ez = m.rz + pad;
      const wobX = Math.sin(z * 0.02 + m.wavePhA) * 10;
      const wobZ = Math.cos(x * 0.02 + m.wavePhB) * 10;
      const nx = Math.abs(dx + wobX) / ex;
      const nz = Math.abs(dz + wobZ) / ez;
      // Soft beveled farm corners (superellipse p = 4)
      inside = Math.pow(nx, 4) + Math.pow(nz, 4) <= 1.0;
    } else if (m.shape === 'round') {
      const ang = Math.atan2(dz, dx);
      const wob = 1.0 + Math.sin(ang * 3 + m.wavePhA) * 0.06 + Math.cos(ang * 5 + m.wavePhB) * 0.03;
      const ex = (m.rx + pad) * wob;
      const ez = (m.rz + pad) * wob;
      inside = (dx * dx) / (ex * ex) + (dz * dz) / (ez * ez) <= 1.0;
    } else {
      // Irregular Organic (45%) & Split base (15%): multi-harmonic Fourier contour + overlapping lobes!
      const ang = Math.atan2(dz, dx);
      let rMul = 0.88;
      for (const h of m.harmonics) {
        rMul += Math.sin(ang * h.k + h.ph) * h.amp;
      }
      const ex = (m.rx + pad) * rMul;
      const ez = (m.rz + pad) * rMul;
      inside = (dx * dx) / (ex * ex) + (dz * dz) / (ez * ez) <= 1.0;
      if (!inside && m.lobes.length > 0) {
        for (const lb of m.lobes) {
          const ldx = x - lb.x;
          const ldz = z - lb.z;
          const lrx = lb.rx + pad;
          const lrz = lb.rz + pad;
          if ((ldx * ldx) / (lrx * lrx) + (ldz * ldz) / (lrz * lrz) <= 1.0) {
            inside = true;
            break;
          }
        }
      }
    }

    // Carve wooded divider belt on Split Orchard maps!
    if (inside && m.shape === 'split') {
      if (m.splitAxis === 'z') {
        const divZ = m.splitCenter + Math.sin(x * 0.018 + m.splitWavePh) * 18;
        if (Math.abs(z - divZ) < m.splitHalfWidth - pad) return false;
      } else {
        const divX = m.splitCenter + Math.sin(z * 0.018 + m.splitWavePh) * 18;
        if (Math.abs(x - divX) < m.splitHalfWidth - pad) return false;
      }
    }

    return inside;
  }

  // Initialize default map config on script load
  rollNewMapConfig();

  // River centerline Z as a function of X (flows along the north edge of the 5x orchard!)
  function getRiverZ(x) {
    return -365 + Math.sin(x * 0.007) * 32 + Math.cos(x * 0.003) * 16;
  }

  function getRiverHalfWidth(x) {
    return 17 + Math.sin(x * 0.02 + 1.0) * 3.5;
  }

  function getTerrainHeight(x, z) {
    if (!MAP_STATE) rollNewMapConfig();
    const m = MAP_STATE;

    // River channel carving
    const rz = getRiverZ(x);
    const rw = getRiverHalfWidth(x);
    const distRiver = Math.abs(z - rz);
    const riverCarve = 1.0 - THREE.MathUtils.smoothstep(distRiver, rw * 0.72, rw + 22);

    // Guaranteed flat curved highway, truck loading zone, fuel helipad & barn/silo yard!
    const distFromRoad = Math.abs(x - getRoadX(z));
    const roadBlend = THREE.MathUtils.smoothstep(distFromRoad, 16.5, 46);
    const truckApron =
      THREE.MathUtils.smoothstep(Math.hypot(x - TRUCK_POS.x, z - TRUCK_POS.z), 28, 56) *
      THREE.MathUtils.smoothstep(Math.hypot(x - FUEL_TRUCK_POS.x, z - FUEL_TRUCK_POS.z), 28, 56) *
      THREE.MathUtils.smoothstep(Math.hypot(x - 14, z + 65), 28, 52);
    const flatBlend = roadBlend * truckApron;

    // Gentle upward grade across the front nursery zone + seeded organic micro-undulation
    const frontGradient = THREE.MathUtils.smoothstep(x, 22, 165) * 3.6;
    const microRoll =
      (Math.sin(x * 0.020 + m.wavePhA) * Math.cos(z * 0.019 + m.wavePhB) * 1.15 +
        Math.cos((x + z) * 0.015 + m.wavePhA) * 0.75) *
      flatBlend;

    // Seeded procedural hill clusters across the 3x orchard
    let hillSum = 0;
    const hillMask = THREE.MathUtils.smoothstep(x, 125, 175);
    for (let i = 0; i < m.hills.length; i++) {
      const hl = m.hills[i];
      const d2 = ((x - hl.x) * (x - hl.x) + (z - hl.z) * (z - hl.z)) / (hl.radius * hl.radius);
      if (d2 < 9.0) {
        hillSum += Math.exp(-d2) * hl.height;
      }
    }
    hillSum *= hillMask;

    // Gentle hills west of the highway (x < -32)
    const westMask = THREE.MathUtils.smoothstep(-x, 32, 76);
    const westHills =
      (Math.sin(x * 0.015 + m.wavePhA) * Math.cos(z * 0.014 + m.wavePhB) * 7.5 + 8.0) * westMask;

    // Rolling forested foothills & rising Cascade mountain lower slopes!
    // Smoothly transitions from flat valley floor (r < 950m) -> rolling foothills (950..1850m)
    // -> steep forested mountain flanks (1650..3250m) so 3D trees climb naturally up the mountainsides.
    const dxC = x - 260;
    const distCenter = Math.hypot(dxC, z);
    const rimAng = Math.atan2(z, dxC);
    const ridgeUndul =
      0.72 +
      Math.sin(rimAng * 5 + m.wavePhA) * 0.24 +
      Math.cos(rimAng * 9 - m.wavePhB) * 0.16 +
      Math.sin(rimAng * 15 + distCenter * 0.0022) * 0.10;
    const foothills =
      THREE.MathUtils.smoothstep(distCenter, 920, 1950) *
      (42.0 + Math.sin(x * 0.0045 + m.wavePhA) * Math.cos(z * 0.0042 + m.wavePhB) * 18.0) *
      ridgeUndul;
    const mountainBase =
      Math.pow(THREE.MathUtils.smoothstep(distCenter, 1650, 3250), 1.35) *
      285.0 *
      ridgeUndul;
    const rim = foothills + mountainBase;

    let h = (frontGradient + microRoll + hillSum + westHills + rim) * flatBlend;
    // Gently level small building pads for woodland cabins, farms & ranches so structures sit flush
    if (m.woodlandClearings && m.woodlandClearings.length > 0) {
      for (let i = 0; i < m.woodlandClearings.length; i++) {
        const c = m.woodlandClearings[i];
        const dc = Math.hypot(x - c.x, z - c.z);
        if (dc < c.radius + 14) {
          const padBlend = 1.0 - THREE.MathUtils.smoothstep(dc, c.radius * 0.65, c.radius + 14);
          h = THREE.MathUtils.lerp(h, c.y, padBlend);
        }
      }
    }
    // Musical Helipads Mode: guaranteed dead-flat leveled clearing in the center of the fixed orchard!
    if (m.musicalPadsArena) {
      const a = m.musicalPadsArena;
      const da = Math.hypot(x - a.x, z - a.z);
      if (da < a.radius + 44) {
        const arenaBlend = 1.0 - THREE.MathUtils.smoothstep(da, a.radius + 8, a.radius + 44);
        h = THREE.MathUtils.lerp(h, a.y, arenaBlend);
      }
    }
    // Carve smooth riverbed down to y = -5.5 (water surface sits at y = -1.8)
    h = THREE.MathUtils.lerp(h, -5.5, riverCarve);
    // Carve smooth shallow basins with intact 360° raised perimeter banks for every procedural orchard pond!
    if (m.ponds && m.ponds.length > 0) {
      for (let i = 0; i < m.ponds.length; i++) {
        const pond = m.ponds[i];
        const nd = getOrchardPondNormDist(x, z, pond);
        if (nd < 1.85) {
          const rimTarget = pond.rimY !== undefined ? pond.rimY : pond.waterY + 0.52;
          // 1. Smoothly level a generous intact 360° bank plateau (nd = 0.94..1.85) so water NEVER leaks or clips into hillsides!
          const bankBlend = 1.0 - THREE.MathUtils.smoothstep(nd, 1.15, 1.85);
          h = THREE.MathUtils.lerp(h, Math.max(h, rimTarget), bankBlend);
          const rimSmooth = 1.0 - THREE.MathUtils.smoothstep(nd, 1.02, 1.65);
          h = THREE.MathUtils.lerp(h, rimTarget, rimSmooth * 0.85);
          // 2. Carve a natural shallow farm-pond basin (max 1.25m deep — never a giant deep sinkhole!)
          const pondCarve = 1.0 - THREE.MathUtils.smoothstep(nd, 0.48, 1.02);
          h = THREE.MathUtils.lerp(h, pond.waterY - 1.25, pondCarve);
        }
      }
    }
    // Gently dip terrain right inside the center of Farm & Ranch watering ponds so the sculpted 32-seg basin sits cleanly with zero terrain poke-through!
    if (m.settlementPonds && m.settlementPonds.length > 0) {
      for (let i = 0; i < m.settlementPonds.length; i++) {
        const sp = m.settlementPonds[i];
        const nd = getSettlementPondNormDist(x, z, sp);
        if (nd < 1.08) {
          const dip = 1.0 - THREE.MathUtils.smoothstep(nd, 0.55, 1.08);
          h = THREE.MathUtils.lerp(h, sp.rimY - 1.35, dip);
        }
      }
    }
    // Carve a clean ground-level shallow-to-moderate basin with intact banks for Wildfire Mode's lake!
    if (m.wildfireLake) {
      const lk = m.wildfireLake;
      const nd = Math.hypot((x - lk.x) / lk.rx, (z - lk.z) / lk.rz);
      if (nd < 1.65) {
        const minRim = lk.waterY + 0.95;
        const rimLift = 1.0 - THREE.MathUtils.smoothstep(nd, 1.02, 1.65);
        h = THREE.MathUtils.lerp(h, Math.max(h, minRim), rimLift);
        const basinCarve = 1.0 - THREE.MathUtils.smoothstep(nd, 0.48, 1.06);
        h = THREE.MathUtils.lerp(h, lk.waterY - 2.15, basinCarve);
      }
    }
    return h;
  }

  // Merge an array of indexed BufferGeometries (position, normal, uv) into a single BufferGeometry
  function mergeGeometries(geos) {
    let totalVerts = 0;
    let totalIdx = 0;
    for (const g of geos) {
      totalVerts += g.attributes.position.count;
      totalIdx += g.index ? g.index.count : g.attributes.position.count;
    }
    const positions = new Float32Array(totalVerts * 3);
    const normals = new Float32Array(totalVerts * 3);
    const uvs = new Float32Array(totalVerts * 2);
    const indices = new Uint32Array(totalIdx);

    let vOff = 0;
    let iOff = 0;
    for (const g of geos) {
      const p = g.attributes.position;
      const n = g.attributes.normal;
      const u = g.attributes.uv;
      positions.set(p.array, vOff * 3);
      normals.set(n.array, vOff * 3);
      if (u) uvs.set(u.array, vOff * 2);

      if (g.index) {
        const idxArr = g.index.array;
        for (let k = 0; k < idxArr.length; k++) {
          indices[iOff + k] = idxArr[k] + vOff;
        }
        iOff += idxArr.length;
      } else {
        for (let k = 0; k < p.count; k++) {
          indices[iOff + k] = vOff + k;
        }
        iOff += p.count;
      }
      vOff += p.count;
    }

    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    out.setIndex(new THREE.BufferAttribute(indices, 1));
    return out;
  }

  // Procedural 512x512 spruce bough texture with hundreds of individual needles
  function createSpruceNeedleTexture(isBlueSpruce) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 512, 512);

    const drawShoot = (x0, y0, angle, length, depth) => {
      const x1 = x0 + Math.cos(angle) * length;
      const y1 = y0 + Math.sin(angle) * length;

      ctx.strokeStyle = '#3f2a1d';
      ctx.lineWidth = Math.max(1.5, 6 - depth * 2);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();

      const needleCount = Math.floor(length * 0.85);
      for (let i = 0; i < needleCount; i++) {
        const t = i / needleCount;
        const bx = x0 + (x1 - x0) * t;
        const by = y0 + (y1 - y0) * t;
        const nLen = (14 + Math.random() * 14) * (1 - t * 0.45);

        [-1, 1].forEach((side) => {
          const nAng = angle + side * (0.48 + Math.random() * 0.42);
          const nx = bx + Math.cos(nAng) * nLen;
          const ny = by + Math.sin(nAng) * nLen;
          const r = Math.random();
          if (isBlueSpruce) {
            ctx.strokeStyle = r > 0.72 ? '#4d8b7d' : r > 0.35 ? '#23594f' : '#163d38';
          } else {
            ctx.strokeStyle = r > 0.75 ? '#4c7c32' : r > 0.35 ? '#265322' : '#173717';
          }
          ctx.lineWidth = 1.6 + Math.random() * 0.8;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(nx, ny);
          ctx.stroke();
        });
      }

      if (depth < 2) {
        const branches = depth === 0 ? 6 : 3;
        for (let b = 1; b <= branches; b++) {
          const frac = 0.16 + (b / (branches + 0.5)) * 0.72;
          const sx = x0 + (x1 - x0) * frac;
          const sy = y0 + (y1 - y0) * frac;
          const subLen = length * (0.58 - frac * 0.34);
          drawShoot(sx, sy, angle - 0.62, subLen, depth + 1);
          drawShoot(sx, sy, angle + 0.62, subLen, depth + 1);
        }
      }
    };

    drawShoot(256, 495, -Math.PI / 2, 445, 0);

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }

  // =========================================================================
  // SHARED HANDCRAFTED CEL-FRIENDLY ARCHITECTURAL TEXTURES
  // (Fieldstone masonry, standing-seam metal roofs, board-and-batten barn
  // siding, clapboard farmhouse siding, corrugated silo staves & barn quilt!)
  // =========================================================================
  function ensureArchitecturalTextures() {
    if (!window._hhRanchStoneTex) {
      const sc = document.createElement('canvas');
      sc.width = 256;
      sc.height = 256;
      const sctx = sc.getContext('2d');
      sctx.fillStyle = '#5c4d3c';
      sctx.fillRect(0, 0, 256, 256);
      const stoneCols = ['#c8b392', '#b59d7a', '#d7c6a5', '#9e8869', '#bfa684', '#cbb796', '#8f7a5e'];
      let sr = 1337;
      const srng = () => { sr = (sr * 16807) % 2147483647; return (sr - 1) / 2147483646; };
      let ry = 2;
      while (ry < 254) {
        const rowH = 16 + Math.floor(srng() * 14);
        let rx = 2 - Math.floor(srng() * 12);
        while (rx < 256) {
          const bw = 20 + Math.floor(srng() * 26);
          const bh = Math.max(10, rowH - 3 + Math.floor((srng() - 0.5) * 4));
          sctx.fillStyle = stoneCols[Math.floor(srng() * stoneCols.length)];
          sctx.fillRect(rx, ry, bw - 3, bh);
          sctx.fillStyle = 'rgba(255,248,230,0.16)';
          sctx.fillRect(rx, ry, bw - 3, 2);
          rx += bw;
        }
        ry += rowH;
      }
      const stex = new THREE.CanvasTexture(sc);
      stex.wrapS = THREE.RepeatWrapping;
      stex.wrapT = THREE.RepeatWrapping;
      stex.repeat.set(3, 1.5);
      stex.encoding = THREE.sRGBEncoding;
      window._hhRanchStoneTex = stex;
    }
    if (!window._hhMetalRoofTex) {
      const mc = document.createElement('canvas');
      mc.width = 256;
      mc.height = 256;
      const mctx = mc.getContext('2d');
      mctx.fillStyle = '#9aa6b2';
      mctx.fillRect(0, 0, 256, 256);
      for (let sx = 0; sx < 256; sx += 16) {
        mctx.fillStyle = '#64748b';
        mctx.fillRect(sx, 0, 2, 256);
        mctx.fillStyle = '#cbd5e1';
        mctx.fillRect(sx + 2, 0, 2, 256);
      }
      const mtex = new THREE.CanvasTexture(mc);
      mtex.wrapS = THREE.RepeatWrapping;
      mtex.wrapT = THREE.RepeatWrapping;
      mtex.repeat.set(3, 2);
      mtex.encoding = THREE.sRGBEncoding;
      window._hhMetalRoofTex = mtex;
    }
    if (!window._hhBarnWoodTex) {
      const bc = document.createElement('canvas');
      bc.width = 256;
      bc.height = 256;
      const bctx = bc.getContext('2d');
      bctx.fillStyle = '#9b2419';
      bctx.fillRect(0, 0, 256, 256);
      let br = 4201;
      const brng = () => { br = (br * 16807) % 2147483647; return (br - 1) / 2147483646; };
      for (let x = 0; x < 256; x += 16) {
        const shade = brng() > 0.5 ? 'rgba(255,220,200,0.07)' : 'rgba(40,6,4,0.12)';
        bctx.fillStyle = shade;
        bctx.fillRect(x, 0, 14, 256);
        // Raised vertical batten strip & crisp shadow edge
        bctx.fillStyle = 'rgba(42,8,6,0.52)';
        bctx.fillRect(x + 13, 0, 2, 256);
        bctx.fillStyle = 'rgba(255,190,170,0.14)';
        bctx.fillRect(x + 15, 0, 1, 256);
      }
      const btex = new THREE.CanvasTexture(bc);
      btex.wrapS = THREE.RepeatWrapping;
      btex.wrapT = THREE.RepeatWrapping;
      btex.repeat.set(3, 1.5);
      btex.encoding = THREE.sRGBEncoding;
      window._hhBarnWoodTex = btex;
    }
    if (!window._hhClapboardTex) {
      const cc = document.createElement('canvas');
      cc.width = 256;
      cc.height = 256;
      const cctx = cc.getContext('2d');
      cctx.fillStyle = '#f2ead9';
      cctx.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 16) {
        cctx.fillStyle = y % 32 === 0 ? 'rgba(130,115,92,0.10)' : 'rgba(255,255,255,0.12)';
        cctx.fillRect(0, y, 256, 13);
        cctx.fillStyle = 'rgba(65,55,44,0.34)';
        cctx.fillRect(0, y + 13, 256, 3);
      }
      const ctex = new THREE.CanvasTexture(cc);
      ctex.wrapS = THREE.RepeatWrapping;
      ctex.wrapT = THREE.RepeatWrapping;
      ctex.repeat.set(2.5, 2.5);
      ctex.encoding = THREE.sRGBEncoding;
      window._hhClapboardTex = ctex;
    }
    if (!window._hhSiloMetalTex) {
      const sc = document.createElement('canvas');
      sc.width = 256;
      sc.height = 256;
      const sctx = sc.getContext('2d');
      sctx.fillStyle = '#b7c2cc';
      sctx.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 24) {
        sctx.fillStyle = y % 48 === 0 ? 'rgba(255,255,255,0.18)' : 'rgba(70,82,96,0.12)';
        sctx.fillRect(0, y, 256, 22);
        sctx.fillStyle = 'rgba(42,52,64,0.48)';
        sctx.fillRect(0, y + 22, 256, 2);
      }
      for (let x = 0; x < 256; x += 32) {
        sctx.fillStyle = 'rgba(48,58,70,0.30)';
        sctx.fillRect(x, 0, 2, 256);
      }
      const smtex = new THREE.CanvasTexture(sc);
      smtex.wrapS = THREE.RepeatWrapping;
      smtex.wrapT = THREE.RepeatWrapping;
      smtex.repeat.set(2, 3);
      smtex.encoding = THREE.sRGBEncoding;
      window._hhSiloMetalTex = smtex;
    }
    if (!window._hhBarnQuiltTex) {
      const qc = document.createElement('canvas');
      qc.width = 128;
      qc.height = 128;
      const qctx = qc.getContext('2d');
      qctx.fillStyle = '#1e3a5f';
      qctx.fillRect(0, 0, 128, 128);
      qctx.strokeStyle = '#f8fafc';
      qctx.lineWidth = 8;
      qctx.strokeRect(4, 4, 120, 120);
      // 8-point Oregon Star Quilt pattern
      qctx.fillStyle = '#facc15';
      qctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 === 0 ? 50 : 21;
        const px = 64 + Math.cos(a) * r;
        const py = 64 + Math.sin(a) * r;
        if (i === 0) qctx.moveTo(px, py);
        else qctx.lineTo(px, py);
      }
      qctx.closePath();
      qctx.fill();
      qctx.fillStyle = '#dc2626';
      qctx.beginPath();
      qctx.moveTo(64, 34); qctx.lineTo(94, 64); qctx.lineTo(64, 94); qctx.lineTo(34, 64);
      qctx.closePath();
      qctx.fill();
      qctx.fillStyle = '#fef3c7';
      qctx.beginPath();
      qctx.arc(64, 64, 11, 0, Math.PI * 2);
      qctx.fill();
      const qtex = new THREE.CanvasTexture(qc);
      qtex.encoding = THREE.sRGBEncoding;
      window._hhBarnQuiltTex = qtex;
    }
  }

  function createBarkTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#4a3121';
    ctx.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#321f14' : '#5e402c';
      ctx.fillRect(Math.random() * 128, Math.random() * 256, 3 + Math.random() * 6, 18 + Math.random() * 32);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createHighwayTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 1024;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#292d33';
    ctx.fillRect(0, 0, 512, 1024);

    // Subtle darkened wheel-track tire wear lanes in both directions
    [138, 196, 316, 374].forEach((wx) => {
      const grd = ctx.createLinearGradient(wx - 28, 0, wx + 28, 0);
      grd.addColorStop(0, 'rgba(15, 18, 22, 0)');
      grd.addColorStop(0.5, 'rgba(15, 18, 22, 0.34)');
      grd.addColorStop(1, 'rgba(15, 18, 22, 0)');
      ctx.fillStyle = grd;
      ctx.fillRect(wx - 28, 0, 56, 1024);
    });

    // High-frequency mineral asphalt aggregate speckle
    for (let i = 0; i < 12000; i++) {
      const g = 34 + Math.floor(Math.random() * 34);
      ctx.fillStyle = `rgb(${g},${g},${g + 3})`;
      ctx.fillRect(Math.random() * 512, Math.random() * 1024, 2, 2);
    }

    // Subtle sealed tar-crack lines across rural Oregon highway
    ctx.strokeStyle = 'rgba(12, 14, 17, 0.72)';
    ctx.lineWidth = 2.2;
    for (let k = 0; k < 14; k++) {
      let cx = 24 + Math.random() * 464;
      let cy = Math.random() * 1024;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 6; s++) {
        cx += (Math.random() - 0.5) * 44;
        cy += 12 + Math.random() * 28;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }

    // Gravel dust feathering along outer asphalt edges
    [0, 494].forEach((ex, idx) => {
      const g = ctx.createLinearGradient(idx === 0 ? 0 : 512, 0, idx === 0 ? 28 : 484, 0);
      g.addColorStop(0, 'rgba(125, 114, 98, 0.62)');
      g.addColorStop(1, 'rgba(125, 114, 98, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(idx === 0 ? 0 : 484, 0, 28, 1024);
    });

    // Subtle organic cel-shaded dark asphalt tar-patch blotches (signature stylized rally road texture!)
    for (let i = 0; i < 42; i++) {
      const bx = 36 + Math.random() * 440;
      const by = Math.random() * 1024;
      const br = 12 + Math.random() * 26;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(18, 21, 26, 0.24)' : 'rgba(62, 68, 76, 0.16)';
      ctx.beginPath();
      ctx.ellipse(bx, by, br * 0.72, br * 1.15, (Math.random() - 0.5) * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp weathered white fog lines & double yellow centerlines
    ctx.fillStyle = 'rgba(244, 246, 240, 0.94)';
    ctx.fillRect(32, 0, 13, 1024);
    ctx.fillRect(467, 0, 13, 1024);
    ctx.fillStyle = 'rgba(242, 186, 22, 0.95)';
    ctx.fillRect(242, 0, 10, 1024);
    ctx.fillRect(260, 0, 10, 1024);

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 68);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 8;
    return tex;
  }

  function createRiverWaterTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1e4252';
    ctx.fillRect(0, 0, 256, 256);

    // Flowing current streaks & sunlit golden ripples
    for (let i = 0; i < 140; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const len = 18 + Math.random() * 44;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(253, 224, 150, 0.22)' : 'rgba(125, 190, 210, 0.16)';
      ctx.fillRect(x, y, len, 2 + Math.random() * 2.5);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(28, 2);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createStylizedWaterMaterial(opts = {}) {
    const uniforms = THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uDet: { value: getPainterlyDetailTex() },
        uCelWater: { value: window.ENV && window.ENV.celWater === false ? 0.0 : 1.0 },
        uFlowDir: { value: new THREE.Vector2(opts.flowX !== undefined ? opts.flowX : -1.0, opts.flowZ !== undefined ? opts.flowZ : 0.0) },
        uFlowSpeed: { value: opts.flowSpeed !== undefined ? opts.flowSpeed : 1.5 },
        uShallowColor: { value: new THREE.Color(opts.shallowColor !== undefined ? opts.shallowColor : 0x3fa796) },
        uMidColor: { value: new THREE.Color(opts.midColor !== undefined ? opts.midColor : 0x166e7d) },
        uDeepColor: { value: new THREE.Color(opts.deepColor !== undefined ? opts.deepColor : 0x0d3d52) },
        uFoamColor: { value: new THREE.Color(opts.foamColor !== undefined ? opts.foamColor : 0xf1f8f5) },
        uSunDir: { value: new THREE.Vector3(0.45, 0.72, -0.52).normalize() },
        uSunColor: { value: new THREE.Color(0xfff7ed) },
        uHorizonColor: { value: new THREE.Color(0xd4e7f4) },
        uSkyTopColor: { value: new THREE.Color(0x4b87c4) },
        uIsWinter: { value: opts.isWinter ? 1.0 : 0.0 },
        uStroke: { value: opts.stroke !== undefined ? opts.stroke : 0.35 },
        uShore: { value: opts.shore !== undefined ? opts.shore : 12.0 },
        uOpacity: { value: opts.opacity !== undefined ? opts.opacity : 0.94 }
      }
    ]);

    const vertexShader = `
      attribute float aDepth;
      attribute vec2 aFlow;
      varying vec2 vFlow;
      uniform float uTime;
      uniform float uIsWinter;
      varying vec3 vWorldPos;
      varying float vDepth;
      #include <fog_pars_vertex>
      void main() {
        vDepth = aDepth;
        vFlow = aFlow;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float waveMask = smoothstep(0.05, 0.28, aDepth) * (1.0 - uIsWinter);
        float bob = (sin(wp.x * 0.28 + uTime * 1.9) * cos(wp.z * 0.24 + uTime * 1.55)) * 0.055 * waveMask;
        wp.y += bob;
        vWorldPos = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `;

    const fragmentShader = `
      uniform float uTime;
      uniform sampler2D uDet;
      uniform float uCelWater;
      uniform vec2 uFlowDir;
      uniform float uFlowSpeed;
      uniform vec3 uShallowColor;
      uniform vec3 uMidColor;
      uniform vec3 uDeepColor;
      uniform vec3 uFoamColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSkyTopColor;
      uniform float uIsWinter;
      uniform float uOpacity;
      varying vec3 vWorldPos;
      varying float vDepth;
      varying vec2 vFlow;
      uniform float uStroke;
      uniform float uShore;
      uniform vec4 uWash;
      float wH(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
      float wN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(wH(i), wH(i+vec2(1.,0.)), f.x), mix(wH(i+vec2(0.,1.)), wH(i+vec2(1.,1.)), f.x), f.y); }
      #include <fog_pars_fragment>

      void main() {
        vec2 p = vWorldPos.xz;
        vec3 sunD = normalize(uSunDir);
        if (uIsWinter > 0.5) {
          // Stylized cel-shaded frozen winter ice with crisp glacier bands & crack lines
          float n1 = texture2D(uDet, p / 24.0).a;
          float n2 = texture2D(uDet, p / 9.5 + vec2(0.31, -0.17)).b;
          float band = vDepth + (n1 - 0.5) * 0.22;
          vec3 iceCol = mix(vec3(0.84, 0.94, 0.99), vec3(0.66, 0.84, 0.95), smoothstep(0.25, 0.32, band));
          iceCol = mix(iceCol, vec3(0.52, 0.74, 0.89), smoothstep(0.62, 0.70, band));
          float crack = abs(n1 - 0.5) * 2.0;
          float crackLine = 1.0 - smoothstep(0.0, 0.04, crack);
          float sheen = smoothstep(0.72, 0.78, fract((p.x * 0.045 + p.y * 0.025) + n2 * 0.15));
          iceCol = mix(iceCol, vec3(0.96, 0.99, 1.0), crackLine * 0.52 + sheen * 0.22);
          float shoreFrost = 1.0 - smoothstep(0.04, 0.18, vDepth);
          iceCol = mix(iceCol, vec3(0.95, 0.98, 1.0), shoreFrost * 0.65);
          gl_FragColor = vec4(iceCol, 0.96);
          #include <fog_fragment>
          return;
        }

        // Flat tones with clean, slowly moving contours. No grain: every edge is a shape someone could have inked.
        float viewD = length(cameraPosition - vWorldPos);
        float fine = 1.0 - smoothstep(60.0, 190.0, viewD);
        vec2 fd = normalize(uFlowDir + vec2(1e-4));
        vec2 q = mix(vec2(dot(p, fd), dot(p, vec2(-fd.y, fd.x))), vFlow, step(0.5, vFlow.y));
        float adv = uTime * uFlowSpeed;
        float a = wN(p * 0.105 + fd * -adv * 0.10);
        float b = wN(p * 0.21 + vec2(uTime * 0.05, -uTime * 0.04) - fd * adv * 0.16);
        float w = a + b;
        vec3 N = normalize(vec3((a - 0.5) * 0.9, 3.1, (b - 0.5) * 0.9));
        float d = clamp(vDepth + (a - 0.5) * 0.13 + (b - 0.5) * 0.07, -1.0, 1.2) ;
        vec3 col = mix(uShallowColor * 1.12, uShallowColor * 0.78 + uMidColor * 0.22, smoothstep(0.17, 0.185, d));
        col = mix(col, uMidColor * 1.10, smoothstep(0.34, 0.355, d));
        col = mix(col, mix(uMidColor, uDeepColor, 0.62), smoothstep(0.62, 0.635, d));

        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        vec3 skyRefl = mix(uHorizonColor, uSkyTopColor, 0.55);
        float fq = smoothstep(0.30, 0.34, fresnel) * 0.30 + smoothstep(0.60, 0.66, fresnel) * 0.24;
        float sunElev = clamp(sunD.y * 2.2 + 0.35, 0.28, 1.12);
        col = mix(col, skyRefl, fq);
        col *= (0.48 + uSunColor * 0.48 * sunElev);

        // current strokes: long thin light marks that slide downstream and break up
        float s1 = wN(vec2(q.x * 0.060 - adv * 0.24, q.y * 1.55));
        float s2 = wN(vec2(q.x * 0.10 - adv * 0.32 + 40.0, q.y * 2.7 + 9.0));
        float brk = wN(vec2(q.x * 0.05 - adv * 0.12, q.y * 0.16) + 70.0);
        float px = clamp(viewD * 0.0022, 0.010, 0.12);
        float stroke = (1.0 - smoothstep(0.016, 0.016 + px, abs(s1 - 0.66))) * smoothstep(0.50, 0.56, brk);
        stroke = max(stroke, (1.0 - smoothstep(0.018, 0.018 + px, abs(s2 - 0.70))) * smoothstep(0.55, 0.60, 1.0 - brk) * 0.7);
        stroke *= uStroke * (1.0 - smoothstep(140.0, 420.0, viewD) * 0.75);
        col = mix(col, mix(col, skyRefl, 0.55) + vec3(0.06), stroke * 0.55 * smoothstep(0.16, 0.30, d));

        // light net over the shallows
        if (fine > 0.02 && d < 0.62) {
          vec2 cp = p * 0.62 + vec2(a, b) * 0.9 - fd * adv * 0.10, ci = floor(cp), cf = fract(cp);
          float m1 = 9.0, m2 = 9.0;
          for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j)); float h = wH(ci + g);
            vec2 o = 0.5 + 0.40 * sin(uTime * 0.55 + 6.2831 * vec2(h, fract(h * 7.31)));
            float dd = length(g + o - cf);
            if (dd < m1) { m2 = m1; m1 = dd; } else if (dd < m2) m2 = dd;
          }
          float net = 1.0 - smoothstep(0.045, 0.045 + px * 1.6, m2 - m1);
          col += vec3(0.10, 0.145, 0.125) * net * fine * sunElev * (1.0 - smoothstep(0.30, 0.60, d));
        }

        // Crisp cel-stepped solar sparkle reflection on water ripples
        vec3 reflDir = reflect(-V, N);
        float sunSpec = max(dot(reflDir, sunD), 0.0);
        // broken into short glints lying across the sun's direction, so a low sun lays a glittering path, not a solid patch
        vec2 vd = normalize(sunD.xz + vec2(1e-4)); vec2 gp = vec2(dot(p, vec2(-vd.y, vd.x)) * 0.42, dot(p, vd) * 1.35);
        float path = smoothstep(0.90, 0.992, sunSpec);
        float gl = wN(gp + vec2(uTime * 0.5, uTime * 0.9)) * 0.62 + wN(gp * 2.3 - uTime * 0.8) * 0.38;
        float sparkle = smoothstep(0.0, 0.03, gl - (0.86 - 0.28 * path)) * step(0.01, path) * 0.66 + path * 0.07;
        col += uSunColor * sparkle * smoothstep(-0.02, 0.14, sunD.y);

        // rotor wash: a pressed-flat patch under the blades and broken rings racing outward
        if (uWash.z > 0.01) {
          vec2 rel = p - uWash.xy; float wd = length(rel), R = uWash.w;
          if (wd < R * 4.2) {
            vec2 dir = rel / max(wd, 0.01);
            float ph = wd * 2.5 - uTime * 13.0 + (wN(rel * 0.42) - 0.5) * 2.0;
            float cell = floor(ph / 6.2831);
            float taper = smoothstep(0.36, 0.66, wN(dir * 3.6 + mod(cell, 61.0) * 7.1)); // each arc thins to a point at both ends
            float env = smoothstep(R * 0.55, R * 0.95, wd) * (1.0 - smoothstep(R * 2.0, R * 4.0, wd));
            float thr = 1.012 - 0.085 * taper * env;
            float ring = smoothstep(thr, thr + 0.016, sin(ph) * 0.5 + 0.5) * step(0.02, taper) * smoothstep(0.0, 0.12, env);
            float flatP = (1.0 - smoothstep(R * 0.78, R * 0.84, wd + (wN(rel * 0.8 + uTime * 1.7) - 0.5) * 2.4));
            col = mix(col, col * 1.18 + vec3(0.035, 0.055, 0.055), flatP * uWash.z);
            col = mix(col, uFoamColor * (0.62 + 0.36 * sunElev), ring * uWash.z * 0.85);
          }
        }

        // shoreline: a solid white lip, a gap, then a thinner line that laps in and out and breaks apart
        float e = vDepth * uShore + (a - 0.5) * 1.1 + (b - 0.5) * 0.7;
        float lap = 2.0 + sin(uTime * 0.9 + a * 9.0) * 0.45;
        float lip = 1.0 - smoothstep(0.97, 1.02, e);
        float line = (1.0 - smoothstep(0.13, 0.20 + px, abs(e - lap))) * smoothstep(0.38, 0.44, wN(p * 0.33 + 5.0 + uTime * 0.05));
        float foamMask = max(lip, line * 0.85);
        col = mix(col, uFoamColor * (0.62 + 0.36 * sunElev), foamMask * 0.90);
        float alpha = smoothstep(0.30, 0.35, e) * mix(0.80, uOpacity, smoothstep(0.10, 0.40, d));
        alpha = max(alpha, foamMask * 0.95 * smoothstep(0.30, 0.35, e));
        gl_FragColor = vec4(col, alpha);
        #ifdef USE_FOG
          #ifdef FOG_EXP2
            float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
          #else
            float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
          #endif
          vec3 vDirW = normalize(vWorldPos - cameraPosition);
          float sGlow = pow(max(dot(vDirW, sunD), 0.0), 6.0);
          vec3 hazeC = mix(fogColor, uSunColor, sGlow * 0.30);
          gl_FragColor.rgb = mix( gl_FragColor.rgb, hazeC, fogFactor );
        #endif
      }
    `;

    uniforms.uWash = window.HHWash ? window.HHWash.U.uWash : { value: new THREE.Vector4(0, 0, 0, 5) }; // shared, so set after the merge above
    return new THREE.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      transparent: true,
      fog: true,
      depthWrite: false
    });
  }

  // Winding muddy/rutted dirt harvest lanes dividing the 5x orchard into realistic hillside tree-farm blocks
  function getHarvestLaneDist(x, z) {
    if (x < 16 || x > 690 || z < -335 || z > 335) return 999;

    const zFarN = -185 + Math.sin(x * 0.011 + 0.5) * 14;
    const zNorth = -62 + Math.sin(x * 0.014) * 11 + Math.cos(x * 0.009) * 5;
    const zSouth = 62 + Math.cos(x * 0.014) * 11 - Math.sin(x * 0.009) * 5;
    const zFarS = 185 + Math.cos(x * 0.011 - 0.4) * 14;

    const dFarN = Math.abs(z - zFarN) - 4.0;
    const dNorth = Math.abs(z - zNorth) - 4.4;
    const dSouth = Math.abs(z - zSouth) - 4.4;
    const dFarS = Math.abs(z - zFarS) - 4.0;

    const x1 = 180 + Math.sin(z * 0.018) * 10;
    const x2 = 320 + Math.cos(z * 0.016 + 0.8) * 12;
    const x3 = 460 + Math.sin(z * 0.017 - 0.6) * 12;
    const x4 = 585 + Math.cos(z * 0.019 + 1.2) * 10;

    const d1 = Math.abs(x - x1) - 3.6;
    const d2 = Math.abs(x - x2) - 3.6;
    const d3 = Math.abs(x - x3) - 3.6;
    const d4 = Math.abs(x - x4) - 3.6;

    return Math.min(dFarN, dNorth, dSouth, dFarS, d1, d2, d3, d4);
  }

  // Build ONE merged multi-whorl stylized Christmas-tree crown geometry:
  // 5 alternating jagged bough tiers with drooping tips, tucked notches & baked underside AO vertex colors!
  // Preserves exact height (7.10m) & baseRadius (2.15m) so winter snow caps & 1:1 hitboxes align seamlessly.
  function buildMergedSpruceCrownGeo() {
    if (window.ENV && window.ENV.stylizedTrees === false) {
      const parts = [];
      const tiers = [
        { y: 1.95, r: 2.15, h: 2.45, rot: 0.0 },
        { y: 3.45, r: 1.72, h: 2.25, rot: 0.52 },
        { y: 4.88, r: 1.24, h: 2.00, rot: 1.05 },
        { y: 6.22, r: 0.72, h: 1.75, rot: 1.57 }
      ];
      tiers.forEach((t) => {
        const cone = new THREE.ConeGeometry(t.r, t.h, 6, 1, false);
        cone.rotateY(t.rot);
        cone.translate(0, t.y, 0);
        parts.push(cone);
      });
      const merged = mergeGeometries(parts);
      const count = merged.attributes.position.count;
      const white = new Float32Array(count * 3);
      white.fill(1.0);
      merged.setAttribute('color', new THREE.BufferAttribute(white, 3));
      merged.computeVertexNormals();
      return merged;
    }

    const pos = [];
    const col = [];
    const uvs = [];
    const idx = [];

    // 5 lush overlapping jagged bough whorls from y=0.72 up to apex y=7.10 (base radius = 2.15m)
    const tiers = [
      { y0: 0.90, y1: 3.25, r: 2.02, segs: 10, rot: 0.00, shade: 0.84, droop: 0.24 },
      { y0: 2.05, y1: 4.35, r: 1.66, segs: 10, rot: 0.62, shade: 0.92, droop: 0.21 },
      { y0: 3.22, y1: 5.38, r: 1.30, segs: 10, rot: 1.25, shade: 1.00, droop: 0.18 },
      { y0: 4.42, y1: 6.32, r: 0.90, segs: 8,  rot: 1.88, shade: 1.07, droop: 0.14 },
      { y0: 5.52, y1: 7.10, r: 0.52, segs: 8,  rot: 2.50, shade: 1.14, droop: 0.10 }
    ];

    let vBase = 0;
    for (let ti = 0; ti < tiers.length; ti++) {
      const t = tiers[ti];
      const n = t.segs;
      // Vertex 0: upper apex
      const topIdx = vBase++;
      pos.push(0, t.y1, 0);
      const topBri = Math.min(1.18, t.shade * 1.08);
      col.push(topBri * 0.96, topBri * 1.04, topBri * 0.94);
      uvs.push(0.5, 1.0);

      // Vertices 1..n: alternating outer drooping bough tips (1.07*r) & tucked inner notches (0.76*r)
      const rimStart = vBase;
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2 + t.rot;
        const isTip = (i % 2 === 0);
        const rad = t.r * (isTip ? 1.065 : 0.755);
        const ry = t.y0 + (isTip ? -t.droop : t.droop * 0.42);
        pos.push(Math.cos(ang) * rad, ry, Math.sin(ang) * rad);
        const bBri = t.shade * (isTip ? 1.02 : 0.74);
        col.push(bBri * (isTip ? 1.0 : 0.88), bBri, bBri * (isTip ? 0.96 : 1.06));
        uvs.push(i / n, 0.0);
        vBase++;
      }

      // Vertex n+1: recessed shaded underside center (creates lush dark bough shadow underneath each tier!)
      const botIdx = vBase++;
      pos.push(0, t.y0 + 0.34, 0);
      const underBri = t.shade * 0.44;
      col.push(underBri * 0.85, underBri * 0.96, underBri * 1.12);
      uvs.push(0.5, 0.0);

      for (let i = 0; i < n; i++) {
        const a = rimStart + i;
        const b = rimStart + ((i + 1) % n);
        // Outward-facing upper bough slope (CCW viewed from outside)
        idx.push(b, a, topIdx);
        // Shaded underside bough skirt
        idx.push(a, b, botIdx);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  // Build crisp cel-shaded snow caps hugging the outer sloping edge of EVERY spruce bough layer (for Winter maps!)
  function buildMergedSpruceSnowGeo() {
    const parts = [];
    const tiers = [
      { y: 1.95, r: 2.15, h: 2.45, rot: 0.0 },
      { y: 3.45, r: 1.72, h: 2.25, rot: 0.52 },
      { y: 4.88, r: 1.24, h: 2.00, rot: 1.05 },
      { y: 6.22, r: 0.72, h: 1.75, rot: 1.57 }
    ];

    tiers.forEach((t, idx) => {
      if (idx < tiers.length - 1) {
        const snowBandH = t.h * 0.34;
        const rim = new THREE.CylinderGeometry(t.r * 0.60, t.r * 1.055, snowBandH, 6, 1, false);
        rim.rotateY(t.rot);
        rim.translate(0, t.y - t.h * 0.30 + 0.08, 0);
        parts.push(rim);
      } else {
        const cap = new THREE.ConeGeometry(t.r * 1.05, t.h * 0.70, 6, 1, false);
        cap.rotateY(t.rot);
        cap.translate(0, t.y + t.h * 0.16, 0);
        parts.push(cap);
      }
    });

    const merged = mergeGeometries(parts);
    merged.computeVertexNormals();
    return merged;
  }

  let SHARED_SPRUCE_MAT = null;
  let SHARED_BLUE_SPRUCE_MAT = null;
  let SHARED_BARK_MAT = null;
  let SHARED_SNOW_CAP_MAT = null;
  // Global Environment Overhaul feature toggles (so any visual upgrade can be toggled cleanly!)
  window.ENV = Object.assign({
    atmosphere: true,
    painterlyTerrain: true,
    celWater: true,
    stylizedTrees: true,
    boulders: true,
    bladeGrass: true
  }, window.ENV || {});

  // 512x512 Procedural 4-Channel Painterly Detail Texture (adapted from cel-open-world gfx.js)
  // R = 9,000 painted grass-fibre brushstrokes | G = 2-scale Voronoi gravel/pebbles
  // B = fractured Voronoi rock cliff facets    | A = 3-octave tileable soft painterly noise
  let SHARED_PAINTERLY_DET_TEX = null;
  function getPainterlyDetailTex() {
    if (SHARED_PAINTERLY_DET_TEX) return SHARED_PAINTERLY_DET_TEX;
    const S = 512;
    const D = new Uint8Array(S * S * 4);
    const rng = makeRng(5051);
    const tileNoise = (seed, freq) => {
      const r = makeRng(seed);
      const g = new Float32Array(freq * freq);
      for (let i = 0; i < g.length; i++) g[i] = r();
      return (u, v) => {
        const X = ((u % freq) + freq) % freq;
        const Y = ((v % freq) + freq) % freq;
        const x0 = Math.floor(X), y0 = Math.floor(Y);
        const fx = X - x0, fy = Y - y0;
        const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
        const x1 = (x0 + 1) % freq, y1 = (y0 + 1) % freq;
        const a0 = g[y0 * freq + x0] + (g[y0 * freq + x1] - g[y0 * freq + x0]) * sx;
        const a1 = g[y1 * freq + x0] + (g[y1 * freq + x1] - g[y1 * freq + x0]) * sx;
        return a0 + (a1 - a0) * sy;
      };
    };
    const nA = tileNoise(11, 8);
    const nB = tileNoise(12, 32);
    const nC = tileNoise(13, 128);
    const makeCells = (n) => {
      const pts = [];
      for (let i = 0; i < n * n; i++) pts.push([rng(), rng(), rng()]);
      return (u, v) => {
        const X = u * n, Y = v * n;
        const xi = Math.floor(X), yi = Math.floor(Y);
        let d1 = 9, d2 = 9, id = 0;
        for (let j = -1; j <= 1; j++) {
          const gy = ((yi + j) % n + n) % n;
          for (let i = -1; i <= 1; i++) {
            const gx = ((xi + i) % n + n) % n;
            const q = pts[gy * n + gx];
            const d = Math.hypot(xi + i + q[0] - X, yi + j + q[1] - Y);
            if (d < d1) { d2 = d1; d1 = d; id = q[2]; }
            else if (d < d2) d2 = d;
          }
        }
        return [d1, d2, id];
      };
    };
    const g1 = makeCells(46);
    const g2 = makeCells(18);
    const rk = makeCells(9);
    const sstep = (e0, e1, x) => {
      const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
      return t * t * (3 - 2 * t);
    };
    for (let y = 0; y < S; y++) {
      const v = y / S;
      for (let x = 0; x < S; x++) {
        const u = x / S;
        const k = (y * S + x) * 4;
        const a1 = nA(u * 8, v * 8);
        const a2 = nB(u * 32, v * 32);
        const a3 = nC(u * 128, v * 128);
        D[k + 3] = Math.round((a1 * 0.50 + a2 * 0.35 + a3 * 0.15) * 255);
        const s = g1(u, v), q = g2(u, v);
        let gr = 0.42 + a3 * 0.12;
        if (s[2] > 0.45) {
          gr = gr + (0.50 + s[2] * 0.45 - gr) * sstep(0.42, 0.30, s[0]) - (s[0] > 0.34 && s[0] < 0.48 ? 0.16 : 0);
        }
        if (q[2] > 0.80) {
          gr = gr + (0.62 + q[2] * 0.30 - gr) * sstep(0.30, 0.22, q[0]);
        }
        D[k + 1] = Math.round(Math.max(0, Math.min(1, gr)) * 255);
        const f = rk(u + a2 * 0.05, v + a2 * 0.05);
        const rockVal = 0.35 + f[2] * 0.42 + a2 * 0.18 - (f[1] - f[0] < 0.07 ? 0.32 : 0);
        D[k + 2] = Math.round(Math.max(0, Math.min(1, rockVal)) * 255);
        D[k] = 110;
      }
    }
    // Paint 9,000 crisp directional grass-fibre brushstrokes into R channel
    for (let q = 0; q < 9000; q++) {
      let x = rng() * S, y = rng() * S;
      const ang = -1.57 + (rng() - 0.5) * 1.5;
      const len = 8 + rng() * 16;
      const tone = 60 + rng() * 180;
      for (let i = 0; i < len; i++) {
        const ix = ((x | 0) % S + S) % S;
        const iy = ((y | 0) % S + S) % S;
        const k = (iy * S + ix) * 4;
        D[k] = Math.round(D[k] + (tone - D[k]) * 0.8);
        x += Math.cos(ang);
        y += Math.sin(ang);
      }
    }
    const tex = new THREE.DataTexture(D, S, S, THREE.RGBAFormat, THREE.UnsignedByteType);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    SHARED_PAINTERLY_DET_TEX = tex;
    return tex;
  }

  let SHARED_SPRUCE_CROWN_GEO = null;
  let SHARED_SPRUCE_TRUNK_GEO = null;
  let SHARED_SPRUCE_SNOW_GEO = null;

  function ensureSharedTreeAssets() {
    if (SHARED_SPRUCE_MAT) return;
    SHARED_SPRUCE_MAT = new THREE.MeshToonMaterial({
      color: 0x184c24,
      vertexColors: true,
      gradientMap: getCelGradientTex()
    });
    SHARED_BLUE_SPRUCE_MAT = new THREE.MeshToonMaterial({
      color: 0x1a4b49,
      vertexColors: true,
      gradientMap: getCelGradientTex()
    });
    SHARED_BARK_MAT = new THREE.MeshToonMaterial({
      color: 0x6b4226,
      gradientMap: getCelGradientTex()
    });
    SHARED_SNOW_CAP_MAT = new THREE.MeshToonMaterial({
      color: 0xf4f9ff,
      gradientMap: getCelGradientTex()
    });
    if (window.HHLook) [SHARED_SPRUCE_MAT, SHARED_BLUE_SPRUCE_MAT, SHARED_SNOW_CAP_MAT].forEach(window.HHLook.swayOrchard);
    SHARED_SPRUCE_CROWN_GEO = buildMergedSpruceCrownGeo();
    SHARED_SPRUCE_TRUNK_GEO = new THREE.CylinderGeometry(0.08, 0.24, 3.2, 6);
    SHARED_SPRUCE_TRUNK_GEO.translate(0, 1.6, 0);
    SHARED_SPRUCE_SNOW_GEO = buildMergedSpruceSnowGeo();
  }

  // Standalone detailed spruce mesh for slinging under the R22 or stacking in the truck
  function createDetailedSpruceMesh(typeDef) {
    ensureSharedTreeAssets();
    const group = new THREE.Group();
    const boughMat = typeDef.key === 'blueSpruce' ? SHARED_BLUE_SPRUCE_MAT : SHARED_SPRUCE_MAT;
    const trunk = new THREE.Mesh(SHARED_SPRUCE_TRUNK_GEO, SHARED_BARK_MAT);
    const crown = new THREE.Mesh(SHARED_SPRUCE_CROWN_GEO, boughMat);
    trunk.castShadow = true;
    crown.castShadow = true;
    group.add(trunk, crown);
    if (MAP_STATE && MAP_STATE.season === 'winter') {
      const snowCap = new THREE.Mesh(SHARED_SPRUCE_SNOW_GEO, SHARED_SNOW_CAP_MAT);
      snowCap.castShadow = true;
      group.add(snowCap);
    }
    group.scale.setScalar(typeDef.scale);
    if (window.applyGlobalCelShading) {
      window.applyGlobalCelShading(group, { outlineWidth: 0.014 });
    }
    return group;
  }

  // =========================================================================
  // High-Detail Procedural Clothing Textures & Multi-Polygon NPC Builder
  // =========================================================================
  const CLOTHING_TEX_CACHE = {};
  // Silky Gaussian radial optical lens flare texture (zero hard circle edges, zero geometric cones!)
  let SOFT_FLARE_TEX = null;
  function getSoftFlareTex() {
    if (SOFT_FLARE_TEX) return SOFT_FLARE_TEX;
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(128, 128);
    for (let py = 0; py < 128; py++) {
      for (let px = 0; px < 128; px++) {
        const dx = (px - 63.5) / 63.5;
        const dy = (py - 63.5) / 63.5;
        const r2 = dx * dx + dy * dy;
        const r = Math.sqrt(r2);
        const core = Math.exp(-r2 * 44.0);
        const bloom = Math.exp(-r2 * 6.8) * 0.4;
        const edgeMask = Math.max(0, 1.0 - r * r);
        const a = Math.min(1, (core + bloom) * edgeMask);
        const idx = (py * 128 + px) * 4;
        img.data[idx] = 255;
        img.data[idx + 1] = 255;
        img.data[idx + 2] = 255;
        img.data[idx + 3] = Math.round(a * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
    SOFT_FLARE_TEX = new THREE.CanvasTexture(c);
    return SOFT_FLARE_TEX;
  }

  function makeOpticalFlare(colorHex, scale, opacity = 0.8) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getSoftFlareTex(),
        color: colorHex,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    sp.scale.set(scale, scale, 1);
    return sp;
  }

  const NIGHT_LIGHTS = {
    workerFlares: [],
    workerAnchors: [],
    vehicleFlares: [],
    truckSpots: []
  };

  // Scratch objects to keep hot per-frame loops 100% GC-free
  const _TMP_COL = new THREE.Color();
  const _TMP_SUN_DIR = new THREE.Vector3();
  const _TMP_WPOS = new THREE.Vector3();
  const _TMP_WDIR = new THREE.Vector3();
  const _TMP_QUAT = new THREE.Quaternion();

  function createFlannelTexture(baseHex, stripe1Hex, stripe2Hex) {
    const key = `flannel_${baseHex}_${stripe1Hex}_${stripe2Hex}`;
    if (CLOTHING_TEX_CACHE[key]) return CLOTHING_TEX_CACHE[key];
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 128, 128);

    // Classic woven lumberjack plaid pattern
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = stripe1Hex;
    for (let i = 0; i < 128; i += 32) {
      ctx.fillRect(i, 0, 14, 128);
      ctx.fillRect(0, i, 128, 14);
    }
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = stripe2Hex;
    for (let i = 16; i < 128; i += 32) {
      ctx.fillRect(i, 0, 4, 128);
      ctx.fillRect(0, i, 128, 4);
    }
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#0f172a';
    for (let i = 24; i < 128; i += 32) {
      ctx.fillRect(i, 0, 2, 128);
      ctx.fillRect(0, i, 128, 2);
    }
    // Subtle cotton weave grain
    ctx.globalAlpha = 0.1;
    for (let y = 0; y < 128; y += 2) {
      ctx.fillStyle = y % 4 === 0 ? '#ffffff' : '#000000';
      ctx.fillRect(0, y, 128, 1);
    }
    ctx.globalAlpha = 1.0;

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    CLOTHING_TEX_CACHE[key] = tex;
    return tex;
  }

  function createDenimTexture(baseHex, fadeHex) {
    const key = `denim_${baseHex}_${fadeHex}`;
    if (CLOTHING_TEX_CACHE[key]) return CLOTHING_TEX_CACHE[key];
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 128, 128);

    // Twill weave diagonal & vertical denim texture
    for (let i = 0; i < 128; i += 3) {
      ctx.fillStyle = i % 6 === 0 ? fadeHex : 'rgba(15,23,42,0.18)';
      ctx.fillRect(i, 0, 1, 128);
    }
    // Subtle knee fade patch
    const grad = ctx.createRadialGradient(64, 68, 6, 64, 68, 42);
    grad.addColorStop(0, 'rgba(226, 232, 240, 0.18)');
    grad.addColorStop(1, 'rgba(226, 232, 240, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    // Orange topstitch seam line
    ctx.strokeStyle = 'rgba(217, 119, 6, 0.45)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(6, 128);
    ctx.moveTo(122, 0);
    ctx.lineTo(122, 128);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    CLOTHING_TEX_CACHE[key] = tex;
    return tex;
  }

  function createHiVisVestTexture(vestHex, trimHex) {
    const key = `vest_${vestHex}_${trimHex}`;
    if (CLOTHING_TEX_CACHE[key]) return CLOTHING_TEX_CACHE[key];
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = vestHex;
    ctx.fillRect(0, 0, 128, 128);

    // Breathable hi-vis mesh dots
    ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
    for (let y = 0; y < 128; y += 4) {
      for (let x = (y % 8 === 0 ? 0 : 2); x < 128; x += 4) {
        ctx.fillRect(x, y, 1.5, 1.5);
      }
    }
    // Contrast backing stripes + crisp silver reflective bands
    ctx.fillStyle = trimHex;
    ctx.fillRect(0, 62, 128, 16);
    ctx.fillRect(0, 94, 128, 16);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, 66, 128, 8);
    ctx.fillRect(0, 98, 128, 8);

    // Vertical reflective suspender strips
    ctx.fillStyle = trimHex;
    ctx.fillRect(24, 0, 14, 128);
    ctx.fillRect(90, 0, 14, 128);
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(27, 0, 8, 128);
    ctx.fillRect(93, 0, 8, 128);

    // Dark center zipper & edge binding
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(62, 0, 4, 128);
    ctx.fillRect(0, 123, 128, 5);

    const tex = new THREE.CanvasTexture(canvas);
    CLOTHING_TEX_CACHE[key] = tex;
    return tex;
  }

  function createTechSuitTexture() {
    if (CLOTHING_TEX_CACHE.techSuit) return CLOTHING_TEX_CACHE.techSuit;
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#1e293b'; // Flame-retardant Nomex navy/slate coverall
    ctx.fillRect(0, 0, 128, 128);

    // Subtle ripstop grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 128; i += 8) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 128);
      ctx.moveTo(0, i);
      ctx.lineTo(128, i);
      ctx.stroke();
    }
    // Reinforced dark charcoal knee/pocket panels & red aviation piping
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(16, 46, 36, 26);
    ctx.fillRect(76, 46, 36, 26);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, 114, 128, 4);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, 118, 128, 5);

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    CLOTHING_TEX_CACHE.techSuit = tex;
    return tex;
  }

  const NPC_OUTFIT_PRESETS = [
    {
      flannel: ['#991b1b', '#111827', '#f8fafc'], // Classic Crimson/Black Lumberjack Plaid
      denim: ['#1e3a5f', '#3b5984'],
      vestColor: 0xd9f99d,
      vestHex: '#bef264',
      vestTrim: '#65a30d',
      hatColor: 0xf97316,
      skin: 0xe6b89c,
      beard: 0x3b2314,
      glasses: false
    },
    {
      flannel: ['#14532d', '#0f172a', '#d97706'], // Oregon Forest Green & Gold Plaid
      denim: ['#254b7a', '#5278a8'],
      vestColor: 0xfb923c,
      vestHex: '#f97316',
      vestTrim: '#9a3412',
      hatColor: 0xfacc15,
      skin: 0xd9a482,
      beard: null,
      glasses: true
    },
    {
      flannel: ['#1e40af', '#0f172a', '#93c5fd'], // Royal Blue & Slate Plaid
      denim: ['#1f2937', '#475569'],
      vestColor: 0xd9f99d,
      vestHex: '#bef264',
      vestTrim: '#65a30d',
      hatColor: 0xf8fafc,
      skin: 0xefc6aa,
      beard: 0x4b5563,
      glasses: false
    },
    {
      flannel: ['#9a3412', '#1c1917', '#fde68a'], // Autumn Rust & Cream Plaid
      denim: ['#1d3557', '#457b9d'],
      vestColor: 0xd9f99d,
      vestHex: '#bef264',
      vestTrim: '#65a30d',
      hatColor: 0xf97316,
      skin: 0xe2b192,
      beard: null,
      glasses: true
    },
    {
      flannel: ['#854d0e', '#292524', '#fef08a'], // Golden Amber & Espresso Plaid
      denim: ['#2c4c74', '#6082ad'],
      vestColor: 0xfb923c,
      vestHex: '#f97316',
      vestTrim: '#9a3412',
      hatColor: 0xfacc15,
      skin: 0xc99272,
      beard: 0x29180d,
      glasses: false
    },
    {
      flannel: ['#7f1d1d', '#1e293b', '#cbd5e1'], // Burgundy & Navy Plaid
      denim: ['#172554', '#334155'],
      vestColor: 0xd9f99d,
      vestHex: '#bef264',
      vestTrim: '#65a30d',
      hatColor: 0xf8fafc,
      skin: 0xedd0bc,
      beard: null,
      glasses: true
    }
  ];

  // Stylized cel-shaded comic face texture (expressive eyes, brows, smile, optional beard/shades)
  function createComicFaceTexture(skinInt, beardInt, hasGlasses) {
    const key = `face_${skinInt}_${beardInt || 'none'}_${hasGlasses ? 1 : 0}`;
    if (CLOTHING_TEX_CACHE[key]) return CLOTHING_TEX_CACHE[key];
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const skinCol = new THREE.Color(skinInt);
    const skinHex = '#' + skinCol.getHexString();
    const shadeHex = '#' + skinCol.clone().multiplyScalar(0.84).getHexString();
    const blushHex = '#' + skinCol.clone().lerp(new THREE.Color(0xd96b52), 0.28).getHexString();

    ctx.fillStyle = skinHex;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle warm hair/neck shadow at back & top of head (face is centered at u = 0.5 -> x = 128)
    const hairHex = beardInt ? '#' + new THREE.Color(beardInt).getHexString() : '#3a2618';
    ctx.fillStyle = hairHex;
    ctx.fillRect(0, 0, 256, 78);
    // Back of head hair (left & right edges of cylindrical UV wrap)
    ctx.fillRect(0, 0, 68, 178);
    ctx.fillRect(188, 0, 68, 178);
    // Sideburns framing face
    ctx.fillRect(68, 72, 16, 62);
    ctx.fillRect(172, 72, 16, 62);

    // Warm rosy cheek shading
    ctx.fillStyle = blushHex;
    ctx.beginPath();
    ctx.ellipse(98, 146, 13, 8, 0, 0, Math.PI * 2);
    ctx.ellipse(158, 146, 13, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle nose bridge & tip shadow
    ctx.fillStyle = shadeHex;
    ctx.beginPath();
    ctx.ellipse(128, 144, 7, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Expressive eyebrows
    ctx.strokeStyle = hairHex;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(96, 112);
    ctx.quadraticCurveTo(108, 106, 118, 111);
    ctx.moveTo(138, 111);
    ctx.quadraticCurveTo(148, 106, 160, 112);
    ctx.stroke();

    if (hasGlasses) {
      // Sleek wrap-around safety sunglasses painted cleanly onto face
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(92, 116, 30, 18, 6);
      ctx.roundRect(134, 116, 30, 18, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(121, 121, 14, 4);
      // Specular comic slash highlight on lenses
      ctx.strokeStyle = 'rgba(186,230,253,0.65)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(98, 130); ctx.lineTo(108, 120);
      ctx.moveTo(140, 130); ctx.lineTo(150, 120);
      ctx.stroke();
    } else {
      // Crisp stylized eyes with sclera, iris, pupil & catchlight
      [108, 148].forEach((ex) => {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(ex, 126, 9, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(ex, 126, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex - 2, 124, 1.8, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Optional organic sculpted beard / mustache
    if (beardInt) {
      ctx.fillStyle = hairHex;
      ctx.beginPath();
      ctx.moveTo(80, 152);
      ctx.quadraticCurveTo(96, 168, 128, 166);
      ctx.quadraticCurveTo(160, 168, 176, 152);
      ctx.lineTo(174, 212);
      ctx.quadraticCurveTo(128, 232, 82, 212);
      ctx.closePath();
      ctx.fill();
      // Mustache curve
      ctx.beginPath();
      ctx.ellipse(128, 162, 19, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Friendly confident smile
    ctx.strokeStyle = beardInt ? '#d4a383' : '#7c3f2c';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(116, 170);
    ctx.quadraticCurveTo(128, 178, 140, 170);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    CLOTHING_TEX_CACHE[key] = tex;
    return tex;
  }

  // Unified sculpted torso texture: flannel/Nomex + hi-vis vest + reflective stripes + belt all on ONE smooth mesh!
  function createOrganicTorsoTexture(isFuelTech, preset) {
    const key = `org_torso_${isFuelTech ? 'fuel' : preset.flannel[0]}_${preset.vestHex}`;
    if (CLOTHING_TEX_CACHE[key]) return CLOTHING_TEX_CACHE[key];
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');

    // Base: hi-vis vest color across mid torso, shirt/suit at top shoulders & collar, pants/belt at bottom
    const vestHex = isFuelTech ? '#f97316' : preset.vestHex;
    const vestTrim = isFuelTech ? '#9a3412' : preset.vestTrim;
    const shirtHex = isFuelTech ? '#334155' : preset.flannel[0];
    const plaidLine = isFuelTech ? '#475569' : preset.flannel[1];
    const pantsHex = isFuelTech ? '#334155' : preset.denim[0];

    // 1. Shirt/suit background (upper chest/neck & sleeves edge)
    ctx.fillStyle = shirtHex;
    ctx.fillRect(0, 0, 256, 256);
    if (!isFuelTech) {
      ctx.fillStyle = plaidLine;
      for (let x = 0; x < 256; x += 24) ctx.fillRect(x, 0, 6, 256);
      for (let y = 0; y < 256; y += 24) ctx.fillRect(0, y, 256, 6);
    }

    // 2. High-Vis Safety Vest panel (y = 32..204) with crisp V-neck opening at front (x = 128)
    ctx.fillStyle = vestHex;
    ctx.fillRect(0, 34, 256, 168);
    // V-neck collar cutout showing shirt/Nomex underneath
    ctx.fillStyle = shirtHex;
    ctx.beginPath();
    ctx.moveTo(104, 34);
    ctx.lineTo(128, 92);
    ctx.lineTo(152, 34);
    ctx.closePath();
    ctx.fill();
    // Dark vest zipper & piping seam
    ctx.strokeStyle = vestTrim;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(128, 92); ctx.lineTo(128, 202);
    ctx.moveTo(104, 34); ctx.lineTo(128, 92); ctx.lineTo(152, 34);
    ctx.stroke();

    // 3. Crisp Dual Horizontal & Vertical Silver-White Reflective Safety Stripes
    const drawReflect = (x, y, w, h) => {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y + Math.floor(h * 0.25), w, Math.max(2, Math.floor(h * 0.35)));
    };
    drawReflect(0, 128, 256, 16);
    drawReflect(0, 168, 256, 16);
    // Vertical suspender reflective strips (front & back)
    drawReflect(88, 34, 14, 150);
    drawReflect(154, 34, 14, 150);
    drawReflect(22, 34, 14, 150);
    drawReflect(220, 34, 14, 150);

    // 4. Lower hips / trousers + dark leather work belt & brass buckle!
    ctx.fillStyle = pantsHex;
    ctx.fillRect(0, 202, 256, 54);
    ctx.fillStyle = '#3b2110';
    ctx.fillRect(0, 198, 256, 16);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(118, 199, 20, 14);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(123, 203, 10, 6);

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    CLOTHING_TEX_CACHE[key] = tex;
    return tex;
  }

  // Unified sculpted arm texture: flannel sleeve (rolled at elbow -> bare skin forearm) OR Nomex sleeve + reflective wrist band!
  function createOrganicArmTexture(isFuelTech, preset) {
    const key = `org_arm_${isFuelTech ? 'fuel' : preset.flannel[0]}_${preset.skin}`;
    if (CLOTHING_TEX_CACHE[key]) return CLOTHING_TEX_CACHE[key];
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 256;
    const ctx = c.getContext('2d');
    const skinHex = '#' + new THREE.Color(preset.skin).getHexString();

    if (isFuelTech) {
      ctx.fillStyle = '#3b495c';
      ctx.fillRect(0, 0, 128, 256);
      // Subtle elbow crease shading & reflective wrist safety band
      ctx.fillStyle = '#2d3848';
      ctx.fillRect(0, 118, 128, 16);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 198, 128, 24);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(0, 200, 128, 20);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 206, 128, 8);
    } else {
      // Upper flannel plaid sleeve (top 54%), rolled cuff band, warm skin forearm below!
      ctx.fillStyle = preset.flannel[0];
      ctx.fillRect(0, 0, 128, 146);
      ctx.fillStyle = preset.flannel[1];
      for (let x = 0; x < 128; x += 22) ctx.fillRect(x, 0, 5, 146);
      for (let y = 0; y < 146; y += 22) ctx.fillRect(0, y, 128, 5);
      // Rolled-up flannel cuff crease
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 138, 128, 10);
      ctx.fillStyle = preset.flannel[2];
      ctx.fillRect(0, 132, 128, 8);
      // Bare forearm skin
      ctx.fillStyle = skinHex;
      ctx.fillRect(0, 148, 128, 108);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    CLOTHING_TEX_CACHE[key] = tex;
    return tex;
  }

  // Smooth rounded aviation helmet texture (painted racing stripe + vent detail, zero boxy 3D strips!)
  function createFuelHelmetTexture() {
    if (CLOTHING_TEX_CACHE.fuel_helm) return CLOTHING_TEX_CACHE.fuel_helm;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 0, 256, 128);
    // Crisp crimson + navy center aviation stripe along top centerline (u = 0.25 & u = 0.75 or u = 0.5)
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(114, 0, 28, 128);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(118, 0, 20, 128);
    // Subtle dark lower rubber trim rim
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 114, 256, 14);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    CLOTHING_TEX_CACHE.fuel_helm = tex;
    return tex;
  }

  /**
   * Builds an organic, stylized cel-shaded human worker NPC (anatomically sculpted torso with
   * chest & lumbar S-curve, organically bent arms with rolled flannel sleeves, curved trouser legs
   * & sculpted boots, jawline head with painted comic face — zero boxy robot joints!).
   */
  // =========================================================================
  // Rigged CC0 Animated Ground Crew Character Cache & SkinnedMesh Cloner
  // (Quaternius Ultimate Modular Men & Women Workers + Skeletal AnimationClips)
  // =========================================================================
  const CREW_GLB_CACHE = { male: null, female: null };

  function cloneSkinnedGltf(source) {
    const sourceLookup = new Map();
    const cloneLookup = new Map();
    const clone = source.clone(true);
    const parallelTraverse = (a, b, cb) => {
      cb(a, b);
      for (let i = 0; i < a.children.length; i++) {
        if (b.children[i]) parallelTraverse(a.children[i], b.children[i], cb);
      }
    };
    parallelTraverse(source, clone, (srcNode, clnNode) => {
      sourceLookup.set(clnNode, srcNode);
      cloneLookup.set(srcNode, clnNode);
    });
    clone.traverse((node) => {
      if (!node.isSkinnedMesh) return;
      const srcMesh = sourceLookup.get(node);
      if (!srcMesh || !srcMesh.skeleton) return;
      const srcBones = srcMesh.skeleton.bones;
      node.skeleton = srcMesh.skeleton.clone();
      node.bindMatrix.copy(srcMesh.bindMatrix);
      node.skeleton.bones = srcBones.map((b) => cloneLookup.get(b) || b);
      node.bind(node.skeleton, node.bindMatrix);
      node.frustumCulled = false;
    });
    return clone;
  }

  const mix2 = (a, b, t) => a + (b - a) * t;

  function lerpAngleShort(cur, target, alpha) {
    let diff = target - cur;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff)); // one step, can never spin
    return cur + diff * Math.min(1, alpha);
  }

  function createDetailedWorker(options = {}) {
    const isFuelTech = !!options.isFuelTech;
    const preset = NPC_OUTFIT_PRESETS[(options.variant || 0) % NPC_OUTFIT_PRESETS.length];
    const hatColor = options.hatColor !== undefined ? options.hatColor : preset.hatColor;

    // Use loaded CC0 Quaternius Rigged Animated Worker GLB when available!
    const useFemale =
      !isFuelTech &&
      ((options.gender === 'female' && CREW_GLB_CACHE.female) ||
        (options.gender !== 'male' && (options.variant || 0) % 2 === 1 && CREW_GLB_CACHE.female));
    const glbEntry = useFemale
      ? CREW_GLB_CACHE.female
      : CREW_GLB_CACHE.male || CREW_GLB_CACHE.female;

    if (glbEntry && glbEntry.scene) {
      const root = new THREE.Group();
      const model = cloneSkinnedGltf(glbEntry.scene);
      model.scale.setScalar(1.04);
      root.add(model);

      const gradTex = getCelGradientTex();
      const vestPalette = [0x84cc16, 0xf97316, 0xfacc15, 0xa3e635, 0xfb923c, 0x38bdf8];
      const vestHex = isFuelTech ? 0xb91c1c : vestPalette[(options.variant || 0) % vestPalette.length];
      const hatHex = isFuelTech ? 0xdc2626 : hatColor;
      const shirtHex = isFuelTech ? 0x1e3a5f : preset.shirt || 0x334155;
      const pantsHex = isFuelTech ? 0x2c3a4f : (preset.denim ? preset.denim[0] : 0x2b4570);

      model.traverse((obj) => {
        if (!obj.isMesh) return;
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false;
        // Never add static BackSide outline shells to SkinnedMeshes (static outlines would freeze in T-pose!)
        obj.userData._noCelOutline = true;
        obj.userData._noCelCrease = true;

        const srcMats = Array.isArray(obj.material) ? obj.material : [obj.material];
        const toonMats = srcMats.map((m) => {
          const mName = (m && m.name) || '';
          let col = m && m.color ? m.color.clone() : new THREE.Color(0x94a3b8);
          if (mName === 'Worker_Yellow') col.setHex(hatHex);
          else if (mName === 'Worker_Vest') col.setHex(vestHex);
          else if (mName === 'Skin') col.setHex(preset.skin);
          else if (mName === 'White' || mName === 'LightBrown') col.setHex(shirtHex);
          else if (mName === 'Brown2' || mName === 'DarkBrown') {
            if (obj.name === 'Worker_Legs') col.setHex(pantsHex);
          }
          return new THREE.MeshToonMaterial({
            color: col,
            map: m && m.map ? m.map : null,
            gradientMap: gradTex,
            side: m && m.side !== undefined ? m.side : THREE.FrontSide
          });
        });
        obj.material = Array.isArray(obj.material) ? toonMats : toonMats[0];
      });

      // Set up Three.js AnimationMixer with all 8 baked Quaternius skeletal actions!
      const mixer = new THREE.AnimationMixer(model);
      const actions = {};
      for (const clip of glbEntry.animations || []) {
        const key = clip.name;
        const act = mixer.clipAction(clip);
        actions[key] = act;
      }

      let currentAnim = null;
      const playAnim = (name, opts = {}) => {
        const targetName = actions[name] ? name : actions.Idle ? 'Idle' : Object.keys(actions)[0];
        if (!targetName) return;
        const nextAct = actions[targetName];
        const ts = typeof opts.timeScale === 'number' ? opts.timeScale : 1.0;
        nextAct.timeScale = ts;
        if (currentAnim === targetName) return;
        const fade = typeof opts.fade === 'number' ? opts.fade : 0.18;
        const prevAct = currentAnim ? actions[currentAnim] : null;
        nextAct.enabled = true;
        nextAct.setLoop(opts.loop === false ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
        nextAct.clampWhenFinished = opts.loop === false;
        nextAct.reset();
        if (prevAct) {
          prevAct.crossFadeTo(nextAct, fade, false);
        } else {
          nextAct.fadeIn(0.05);
        }
        nextAct.play();
        currentAnim = targetName;
      };

      // Start immediately in Idle with randomized phase offset so crew never bob in unison!
      playAnim('Idle', { fade: 0.01 });
      mixer.update(Math.random() * 1.4);

      const updateAnim = (dt) => {
        if (rigOut._hh) window.HHCrew.release(rigOut); // put posed arms and legs back before the next frame of the walk cycle
        if (dt > 0) mixer.update(Math.min(0.1, dt));
      };

      // Locate real skeleton bones for Headlamp, Marshalling Wands & Handheld Tools (note: CharacterArmature scale = 100 -> props use 0.01!)
      const headBone = model.getObjectByName('Head');
      const handLBone = model.getObjectByName('HandL') || model.getObjectByName('Hand.L');
      const handRBone = model.getObjectByName('HandR') || model.getObjectByName('Hand.R');

      const rightHandSocket = new THREE.Group();
      rightHandSocket.scale.setScalar(0.01);
      if (handRBone) handRBone.add(rightHandSocket);
      else root.add(rightHandSocket);

      const leftHandSocket = new THREE.Group();
      leftHandSocket.scale.setScalar(0.01);
      if (handLBone) handLBone.add(leftHandSocket);
      else root.add(leftHandSocket);

      // Sleek Hard-Hat Headlamp + Night Optical Flare mounted cleanly to real Head bone!
      const headAnchor = new THREE.Group();
      if (headBone) {
        headAnchor.scale.setScalar(0.01);
        headAnchor.position.set(0, 0.0025, 0.00125);
        headBone.add(headAnchor);
      } else {
        headAnchor.position.set(0, 1.78, 0.16);
        root.add(headAnchor);
      }
      const hlBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.058, 0.036, 0.036),
        new THREE.MeshToonMaterial({ color: 0x18202c, gradientMap: gradTex })
      );
      hlBox.userData._noCelOutline = true;
      const hlLens = new THREE.Mesh(
        new THREE.CircleGeometry(0.016, 10),
        new THREE.MeshBasicMaterial({ color: 0xe8f4ff })
      );
      hlLens.position.set(0, 0, 0.02);
      const hlFlare = makeOpticalFlare(0xdbeafe, 0.36, 0.8);
      hlFlare.position.set(0, 0, 0.035);
      headAnchor.add(hlBox, hlLens, hlFlare);
      NIGHT_LIGHTS.workerFlares.push({ flare: hlFlare, lens: hlLens });
      if (isFuelTech || options.withPointLight) {
        NIGHT_LIGHTS.workerAnchors.push(headAnchor);
      }

      // Glowing Orange Aviation Marshalling Wands (toggled on for Foreman & Fuel Tech when guiding aircraft!)
      const wandHandleMat = new THREE.MeshToonMaterial({ color: 0x111827, gradientMap: gradTex });
      const wandGlowMat = new THREE.MeshBasicMaterial({ color: 0xff5500 });
      const makeWand = () => {
        const wg = new THREE.Group();
        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.16, 8), wandHandleMat);
        handle.position.y = 0.08;
        const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.028, 0.46, 10), wandGlowMat);
        cone.position.y = 0.38;
        const tipGlow = makeOpticalFlare(0xff6b00, 0.62, 0.92);
        tipGlow.position.y = 0.56;
        handle.userData._noCelOutline = true;
        cone.userData._noCelOutline = true;
        wg.add(handle, cone, tipGlow);
        wg.position.set(0, 0.08, 0.03);
        wg.visible = false;
        return wg;
      };
      const leftWand = makeWand();
      const rightWand = makeWand();
      leftHandSocket.add(leftWand);
      rightHandSocket.add(rightWand);
      const setWandsVisible = (vis) => {
        leftWand.visible = Boolean(vis);
        rightWand.visible = Boolean(vis);
      };

      // Backward-compatible dummy limb objects (so legacy snapshots never throw)
      const leftArm = new THREE.Group();
      const rightArm = new THREE.Group();
      const leftLeg = new THREE.Group();
      const rightLeg = new THREE.Group();
      const headGroup = headAnchor;

      const rigOut = {
        root,
        model,
        isSkinned: true,
        mixer,
        actions,
        playAnim,
        updateAnim,
        getCurrentAnim: () => currentAnim || 'Idle',
        setWandsVisible,
        rightHandSocket,
        leftHandSocket,
        leftArm,
        rightArm,
        leftLeg,
        rightLeg,
        headGroup
      };
      return rigOut;
    }

    const root = new THREE.Group();
    const markOrganic = (mesh) => {
      mesh.userData._noCelCrease = true;
      return mesh;
    };

    const skinMat = new THREE.MeshStandardMaterial({ color: preset.skin, roughness: 0.72 });
    const faceMat = new THREE.MeshStandardMaterial({
      map: createComicFaceTexture(preset.skin, isFuelTech ? null : preset.beard, !isFuelTech && preset.glasses),
      roughness: 0.74
    });
    const leatherMat = new THREE.MeshStandardMaterial({ color: 0x3f2310, roughness: 0.85 });
    const soleMat = new THREE.MeshStandardMaterial({ color: 0x18202c, roughness: 0.92 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.35, metalness: 0.6 });
    const radioMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.65 });

    const pantsMat = isFuelTech
      ? new THREE.MeshStandardMaterial({ color: 0x3b495c, roughness: 0.78 })
      : new THREE.MeshStandardMaterial({
          map: createDenimTexture(preset.denim[0], preset.denim[1]),
          roughness: 0.88
        });

    const armMat = new THREE.MeshStandardMaterial({
      map: createOrganicArmTexture(isFuelTech, preset),
      roughness: 0.82
    });

    const torsoMat = new THREE.MeshStandardMaterial({
      map: createOrganicTorsoTexture(isFuelTech, preset),
      roughness: 0.72
    });

    const gloveMat = isFuelTech
      ? new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 })
      : new THREE.MeshStandardMaterial({ color: 0xa15216, roughness: 0.82 });

    // --- 1. Continuous Anatomically Curved Legs (subtle forward knee + backward calf curve + sculpted boot!) ---
    const legProfile = [
      new THREE.Vector2(0.064, -0.75), // ankle
      new THREE.Vector2(0.082, -0.62), // lower shin
      new THREE.Vector2(0.098, -0.46), // athletic calf curve
      new THREE.Vector2(0.088, -0.34), // subtle knee taper
      new THREE.Vector2(0.112, -0.14), // full upper thigh
      new THREE.Vector2(0.118, 0.02),  // hip socket
      new THREE.Vector2(0.01, 0.04)
    ];
    const legGeo = new THREE.LatheGeometry(legProfile, 14);
    // Add natural anatomical S-curve along leg height (slight forward knee, slight backward calf!)
    const lPos = legGeo.attributes.position;
    for (let i = 0; i < lPos.count; i++) {
      const ly = lPos.getY(i);
      const t = THREE.MathUtils.clamp((-ly) / 0.75, 0, 1); // 0 at hip, 1 at ankle
      const kneeFwd = Math.sin(t * Math.PI) * 0.022;
      const calfBack = t > 0.45 ? -Math.sin(((t - 0.45) / 0.55) * Math.PI) * 0.018 : 0;
      lPos.setZ(i, lPos.getZ(i) + kneeFwd + calfBack);
    }
    legGeo.computeVertexNormals();

    const makeLeg = (xOff) => {
      const pivot = new THREE.Group();
      pivot.position.set(xOff, 0.87, 0);

      const legMesh = markOrganic(new THREE.Mesh(legGeo, pantsMat));
      legMesh.scale.set(0.95, 1.0, 1.04);
      legMesh.castShadow = true;

      // Sculpted organic hiking/work boot (smooth rounded vamp + heel + subtle sole!)
      const bootBody = markOrganic(new THREE.Mesh(new THREE.SphereGeometry(0.092, 12, 10), leatherMat));
      bootBody.scale.set(0.86, 0.76, 1.46);
      bootBody.position.set(0, -0.80, 0.045);
      bootBody.castShadow = true;

      const bootSole = markOrganic(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.084, 0.034, 12), soleMat));
      bootSole.scale.set(0.94, 1.0, 1.54);
      bootSole.position.set(0, -0.855, 0.045);

      pivot.add(legMesh, bootBody, bootSole);
      return pivot;
    };

    const leftLeg = makeLeg(0.122);
    const rightLeg = makeLeg(-0.122);
    root.add(leftLeg, rightLeg);

    // --- 2. ONE Anatomically Sculpted Human Torso (Chest projection + lumbar S-curve + shoulder slope!) ---
    const torsoProfile = [
      new THREE.Vector2(0.01, 0.79),
      new THREE.Vector2(0.195, 0.83), // hip curve
      new THREE.Vector2(0.212, 0.92), // pelvis / belt line
      new THREE.Vector2(0.192, 1.05), // natural tapered waist
      new THREE.Vector2(0.228, 1.24), // ribcage
      new THREE.Vector2(0.254, 1.38), // broad athletic chest
      new THREE.Vector2(0.236, 1.47), // rounded shoulder slope
      new THREE.Vector2(0.118, 1.53), // trapezius into neck
      new THREE.Vector2(0.072, 1.56)
    ];
    const torsoGeo = new THREE.LatheGeometry(torsoProfile, 18);
    torsoGeo.rotateY(-Math.PI / 2); // front u = 0.5 faces +Z
    // Sculpt natural front-to-back human spinal S-curve (forward chest, subtle lower-back sway!)
    const tPos = torsoGeo.attributes.position;
    for (let i = 0; i < tPos.count; i++) {
      const ty = tPos.getY(i);
      const tz = tPos.getZ(i);
      const tn = THREE.MathUtils.clamp((ty - 0.80) / 0.75, 0, 1);
      // Forward chest swell around tn = 0.72, slight lumbar inward curve at back around tn = 0.35
      let zShift = Math.sin((tn - 0.35) * Math.PI * 1.1) * 0.018;
      if (tz > 0 && tn > 0.48 && tn < 0.88) {
        zShift += Math.sin(((tn - 0.48) / 0.40) * Math.PI) * 0.024; // natural pectoral/vest fullness
      }
      if (tz < 0 && tn > 0.05 && tn < 0.35) {
        zShift -= Math.sin(((tn - 0.05) / 0.30) * Math.PI) * 0.018; // subtle hip/glute contour
      }
      tPos.setZ(i, tz + zShift);
    }
    torsoGeo.computeVertexNormals();

    const torsoMesh = markOrganic(new THREE.Mesh(torsoGeo, torsoMat));
    torsoMesh.scale.set(1.16, 1.0, 0.72);
    torsoMesh.castShadow = true;
    torsoMesh.receiveShadow = true;
    root.add(torsoMesh);

    // Compact Waist Walkie-Talkie Radio (neatly tucked on right hip)
    const radioGroup = new THREE.Group();
    radioGroup.position.set(-0.245, 0.96, 0.02);
    radioGroup.rotation.z = -0.1;
    const radioBody = markOrganic(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.105, 0.042), radioMat));
    const radioAnt = markOrganic(new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.17, 6), radioMat));
    radioAnt.position.set(-0.01, 0.135, -0.005);
    radioGroup.add(radioBody, radioAnt);
    root.add(radioGroup);

    // --- 3. Sculpted Organic Neck & Expressive Stylized Head ---
    const neck = markOrganic(new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.076, 0.14, 12), skinMat));
    neck.position.set(0, 1.57, 0.006);
    root.add(neck);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.72, 0.012);

    const headProfile = [
      new THREE.Vector2(0.008, -0.145),
      new THREE.Vector2(0.070, -0.125),
      new THREE.Vector2(0.112, -0.075),
      new THREE.Vector2(0.138, -0.005),
      new THREE.Vector2(0.144, 0.065),
      new THREE.Vector2(0.128, 0.125),
      new THREE.Vector2(0.072, 0.162),
      new THREE.Vector2(0.006, 0.172)
    ];
    const headGeo = new THREE.LatheGeometry(headProfile, 18);
    headGeo.rotateY(-Math.PI / 2);
    const cranium = markOrganic(new THREE.Mesh(headGeo, faceMat));
    cranium.scale.set(0.96, 1.0, 1.04);
    cranium.castShadow = true;
    headGroup.add(cranium);

    const nose = markOrganic(new THREE.Mesh(new THREE.SphereGeometry(0.021, 8, 8), skinMat));
    nose.scale.set(0.82, 1.15, 1.05);
    nose.position.set(0, -0.018, 0.142);
    nose.userData._noCelOutline = true;
    headGroup.add(nose);

    if (!isFuelTech) {
      [-0.136, 0.136].forEach((ex) => {
        const ear = markOrganic(new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), skinMat));
        ear.scale.set(0.45, 1.1, 0.75);
        ear.position.set(ex, -0.005, -0.01);
        ear.userData._noCelOutline = true;
        headGroup.add(ear);
      });
    }

    if (isFuelTech) {
      // Sleek Rounded Aviation Flight-Line Helmet (painted crimson/navy crown stripe + smooth visor & earcups)
      const helmMat = new THREE.MeshStandardMaterial({ map: createFuelHelmetTexture(), roughness: 0.35 });
      const visorMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.18 });
      const headsetMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 });

      const helmShell = markOrganic(
        new THREE.Mesh(
          new THREE.SphereGeometry(0.168, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.66),
          helmMat
        )
      );
      helmShell.rotation.y = -Math.PI / 2;
      helmShell.position.y = 0.025;
      helmShell.castShadow = true;

      const visor = markOrganic(
        new THREE.Mesh(
          new THREE.CylinderGeometry(0.168, 0.166, 0.088, 16, 1, true, -Math.PI * 0.35, Math.PI * 0.7),
          visorMat
        )
      );
      visor.position.set(0, 0.018, 0.006);
      visor.userData._noCelOutline = true;

      [-0.168, 0.168].forEach((ex) => {
        const cup = markOrganic(new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), headsetMat));
        cup.scale.set(0.54, 1.15, 0.94);
        cup.position.set(ex, 0.0, -0.01);
        headGroup.add(cup);
      });

      const boomCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.165, -0.018, 0.01),
        new THREE.Vector3(-0.14, -0.055, 0.11),
        new THREE.Vector3(-0.035, -0.068, 0.16)
      ]);
      const boomArm = markOrganic(new THREE.Mesh(new THREE.TubeGeometry(boomCurve, 10, 0.007, 6, false), metalMat));
      boomArm.userData._noCelOutline = true;
      const micFoam = markOrganic(new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), headsetMat));
      micFoam.position.set(-0.028, -0.068, 0.166);
      micFoam.userData._noCelOutline = true;

      headGroup.add(helmShell, visor, boomArm, micFoam);
    } else {
      const hatMat = new THREE.MeshStandardMaterial({ color: hatColor, roughness: 0.42 });
      const hatDome = markOrganic(
        new THREE.Mesh(
          new THREE.SphereGeometry(0.162, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
          hatMat
        )
      );
      hatDome.scale.set(1.0, 0.95, 1.06);
      hatDome.position.y = 0.052;
      hatDome.castShadow = true;

      const hatBrim = markOrganic(new THREE.Mesh(new THREE.CylinderGeometry(0.176, 0.184, 0.018, 16), hatMat));
      hatBrim.scale.set(1.0, 1.0, 1.14);
      hatBrim.position.set(0, 0.052, 0.025);

      headGroup.add(hatDome, hatBrim);
    }

    // --- 4b. Sleek Headlamp ---
    const hlBox = markOrganic(new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.032, 0.032), soleMat));
    hlBox.position.set(0, 0.088, 0.168);
    hlBox.userData._noCelOutline = true;
    const hlLens = new THREE.Mesh(
      new THREE.CircleGeometry(0.014, 10),
      new THREE.MeshBasicMaterial({ color: 0xe8f4ff })
    );
    hlLens.position.set(0, 0.088, 0.186);

    const hlFlare = makeOpticalFlare(0xdbeafe, 0.34, 0.78);
    hlFlare.position.set(0, 0.088, 0.204);
    headGroup.add(hlBox, hlLens, hlFlare);
    NIGHT_LIGHTS.workerFlares.push({ flare: hlFlare, lens: hlLens });

    if (isFuelTech || options.withPointLight) {
      NIGHT_LIGHTS.workerAnchors.push(headGroup);
    }

    root.add(headGroup);

    // --- 5. Anatomically Curved Organic Arms (natural slight elbow bend + rolled flannel sleeve -> skin forearm + sculpted hand!) ---
    const armProfile = [
      new THREE.Vector2(0.042, -0.50), // wrist
      new THREE.Vector2(0.056, -0.35), // forearm muscle
      new THREE.Vector2(0.062, -0.25), // natural elbow
      new THREE.Vector2(0.074, -0.10), // bicep
      new THREE.Vector2(0.084, 0.0),   // rounded deltoid shoulder cap
      new THREE.Vector2(0.060, 0.055),
      new THREE.Vector2(0.008, 0.075)
    ];
    const armGeo = new THREE.LatheGeometry(armProfile, 14);
    // Curve the arm naturally forward at the elbow & forearm (no stiff straight robot rods!)
    const aPos = armGeo.attributes.position;
    for (let i = 0; i < aPos.count; i++) {
      const ay = aPos.getY(i);
      if (ay < -0.18) {
        const bendT = (-ay - 0.18) / 0.32; // 0 at elbow -> 1 at wrist
        aPos.setZ(i, aPos.getZ(i) + bendT * 0.078);
      }
    }
    armGeo.computeVertexNormals();

    const makeArm = (xOff) => {
      const pivot = new THREE.Group();
      pivot.position.set(xOff, 1.42, 0.008);

      const armMesh = markOrganic(new THREE.Mesh(armGeo, armMat));
      armMesh.castShadow = true;

      // Sculpted organic gloved hand + thumb aligned with curved wrist (+0.078 Z)
      const hand = markOrganic(new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), gloveMat));
      hand.scale.set(0.84, 1.18, 0.72);
      hand.position.set(0, -0.545, 0.088);
      const thumb = markOrganic(new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), gloveMat));
      thumb.scale.set(0.85, 1.4, 0.85);
      thumb.position.set(Math.sign(xOff) * -0.036, -0.525, 0.108);
      thumb.userData._noCelOutline = true;

      pivot.add(armMesh, hand, thumb);
      pivot.rotation.z = Math.sign(xOff) * 0.10;
      return pivot;
    };

    const leftArm = makeArm(0.295);
    const rightArm = makeArm(-0.295);
    root.add(leftArm, rightArm);

    return {
      root,
      isSkinned: false,
      playAnim: () => {},
      updateAnim: () => {},
      getCurrentAnim: () => 'Idle',
      setWandsVisible: () => {},
      rightHandSocket: null,
      leftHandSocket: null,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      headGroup
    };
  }

  // Articulated High-Vis Ground Crew Worker
  class GroundWorker {
    constructor(scene, variant = 0, hatColorHex = 0xf97316) {
      this.scene = scene;
      this.variant = variant;
      this.hatColorHex = hatColorHex;
      this.root = new THREE.Group();
      this.position = new THREE.Vector3(0, 0, 0);
      this.homePos = new THREE.Vector3(0, 0, 0);
      this.treePos = new THREE.Vector3(0, 0, 0);
      this.state = 'waiting';
      this.hookProgress = 0;

      this.leftArm = null;
      this.rightArm = null;
      this.leftLeg = null;
      this.rightLeg = null;

      this._buildMesh();
      this.scene.add(this.root);
    }

    _buildMesh() {
      const rig = createDetailedWorker({
        variant: this.variant,
        hatColor: this.hatColorHex,
        isFuelTech: false,
        withPointLight: true
      });
      this.rig = rig;
      this.root.add(rig.root);
      this.leftArm = rig.leftArm;
      this.rightArm = rig.rightArm;
      this.leftLeg = rig.leftLeg;
      this.rightLeg = rig.rightLeg;
      this.headGroup = rig.headGroup;
    }

    playAnim(name, opts) {
      if (this.rig && this.rig.playAnim) this.rig.playAnim(name, opts);
    }

    updateAnim(dt) {
      if (this.rig && this.rig.updateAnim) this.rig.updateAnim(dt);
    }

    getCurrentAnim() {
      return this.rig && this.rig.getCurrentAnim ? this.rig.getCurrentAnim() : 'Idle';
    }

    _faceToward(tx, tz, dt, rate = 9.0) {
      const dx = tx - this.position.x;
      const dz = tz - this.position.z;
      if (dx * dx + dz * dz < 0.002) return;
      const desired = Math.atan2(dx, dz);
      this.root.rotation.y = lerpAngleShort(this.root.rotation.y, desired, 1 - Math.exp(-rate * dt));
    }

    assignToTree(tree) {
      if (!tree) {
        this.root.visible = false;
        return;
      }
      this.root.visible = true;
      this.treePos.copy(tree.position);
      const hx = tree.position.x - 3.2;
      const hz = tree.position.z + 1.8;
      const hy = getTerrainHeight(hx, hz);
      this.homePos.set(hx, hy, hz);
      this.position.copy(this.homePos);
      this.root.position.copy(this.position);
      this.state = 'waiting';
      this.hookProgress = 0;
    }

    getHandsWorldPos(out = new THREE.Vector3()) {
      return out.set(this.position.x, this.position.y + 1.95, this.position.z);
    }

    update(dt, timeSec, heli, selectedTree) {
      if (!this.root.visible) return false;

      let hookedNow = false;
      const hookPos = heli.hookPos;
      const distHookToWorker = Math.hypot(hookPos.x - this.position.x, hookPos.z - this.position.z);
      const distHookToTree = selectedTree
        ? Math.hypot(hookPos.x - selectedTree.position.x, hookPos.z - selectedTree.position.z)
        : 999;

      if (this.state === 'waiting') {
        this._faceToward(heli.position.x, heli.position.z, dt, 7.5);
        const heliHoriz = Math.hypot(heli.position.x - this.position.x, heli.position.z - this.position.z);
        const heliAlt = heli.position.y - this.position.y;
        const underWash = heliHoriz < 10.5 && heliAlt < 13.0 && heliAlt > 1.0;

        if (this.rig && this.rig.isSkinned) {
          if (underWash) {
            this.playAnim('Duck', { fade: 0.2, timeScale: 1.0 });
          } else {
            this.playAnim('Wave', { fade: 0.22, timeScale: 1.05 });
          }
        } else {
          this.rightArm.rotation.x = -Math.PI * 0.85;
          this.rightArm.rotation.z = -0.35 + Math.sin(timeSec * 8) * 0.35;
          this.leftArm.rotation.x = -0.15;
          this.leftArm.rotation.z = 0.15;
          this.leftLeg.rotation.x = 0;
          this.rightLeg.rotation.x = 0;
          if (this.headGroup) {
            this.headGroup.rotation.x = -0.22 + Math.sin(timeSec * 1.8) * 0.05;
            this.headGroup.rotation.y = Math.sin(timeSec * 1.2) * 0.14;
          }
        }

        const maxCap = heli.maxCapacity || 1;
        const maxHookGrabY = this.position.y + (heli.carriedTrees.length > 0 ? 11.5 : 8.5);
        if (
          heli.ropeLowered &&
          heli.carriedTrees.length < maxCap &&
          selectedTree &&
          distHookToTree < 8.8 &&
          hookPos.y < maxHookGrabY
        ) {
          this.state = 'chasing_rope';
          this.hookProgress = 0;
        }
      } else if (this.state === 'chasing_rope') {
        // Crew sprints athletically toward the swinging rope hook while it stays inside the target circle!
        const maxHookGrabY = this.position.y + (heli.carriedTrees.length > 0 ? 11.5 : 8.5);
        if (!selectedTree || !heli.ropeLowered || distHookToTree > 10.0 || hookPos.y > maxHookGrabY + 1.5) {
          this.state = 'waiting';
          this.hookProgress = 0;
        } else {
          const dx = hookPos.x - this.position.x;
          const dz = hookPos.z - this.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.65) {
            const step = Math.min(dist, 6.5 * dt);
            this.position.x += (dx / dist) * step;
            this.position.z += (dz / dist) * step;
            this.position.y = getTerrainHeight(this.position.x, this.position.z);
            this._faceToward(hookPos.x, hookPos.z, dt, 11.0);
            if (this.rig && this.rig.isSkinned) {
              this.playAnim('Run', { fade: 0.14, timeScale: 1.28 });
            } else {
              this.leftLeg.rotation.x = Math.sin(timeSec * 12.5) * 0.58;
              this.rightLeg.rotation.x = -Math.sin(timeSec * 12.5) * 0.58;
            }
          } else {
            if (this.rig && this.rig.isSkinned) {
              this.playAnim('Interact', { fade: 0.14, timeScale: 1.35 });
            } else {
              this.leftLeg.rotation.x = 0;
              this.rightLeg.rotation.x = 0;
            }
          }
          if (!this.rig || !this.rig.isSkinned) {
            this.leftArm.rotation.x = -Math.PI * 0.65;
            this.rightArm.rotation.x = -Math.PI * 0.65;
            this.leftArm.rotation.z = 0.25;
            this.rightArm.rotation.z = -0.25;
          }

          const hookSpd = heli.hookVel ? Math.hypot(heli.hookVel.x, heli.hookVel.z) : 0;
          // Must physically reach the hook while the pilot holds it steady enough to grab!
          if (dist < 2.4 && hookPos.y < maxHookGrabY && hookSpd < 7.0) {
            this.state = 'grabbing';
            this.hookProgress = 0;
          }
        }
      } else if (this.state === 'grabbing') {
        // Crew has grabbed the rope -> briskly carries it over to the tree trunk and cinches it on!
        if (!selectedTree || !heli.ropeLowered || distHookToTree > 11.5 || hookPos.y > this.position.y + 10.5) {
          this.state = 'waiting';
          this.hookProgress = 0;
        } else {
          const targetX = selectedTree.position.x;
          const targetZ = selectedTree.position.z;
          const dx = targetX - this.position.x;
          const dz = targetZ - this.position.z;
          const dist = Math.hypot(dx, dz);

          if (dist > 1.2) {
            const step = Math.min(dist, 5.2 * dt);
            this.position.x += (dx / dist) * step;
            this.position.z += (dz / dist) * step;
            this.position.y = getTerrainHeight(this.position.x, this.position.z);
            this._faceToward(targetX, targetZ, dt, 10.0);
            if (this.rig && this.rig.isSkinned) {
              this.playAnim('Run', { fade: 0.15, timeScale: 1.1 });
            } else {
              this.leftLeg.rotation.x = Math.sin(timeSec * 10.5) * 0.52;
              this.rightLeg.rotation.x = -Math.sin(timeSec * 10.5) * 0.52;
            }
          } else {
            this._faceToward(targetX, targetZ, dt, 10.0);
            if (this.rig && this.rig.isSkinned) {
              this.playAnim('Interact', { fade: 0.12, timeScale: 1.75 });
            } else {
              this.leftLeg.rotation.x = 0;
              this.rightLeg.rotation.x = 0;
            }
            // Quick choker cinch onto tree trunk (~0.40s once at the trunk!)
            this.hookProgress += dt / 0.40;
          }

          if (!this.rig || !this.rig.isSkinned) {
            this.leftArm.rotation.x = -Math.PI * 0.78;
            this.rightArm.rotation.x = -Math.PI * 0.78;
            this.leftArm.rotation.z = 0.2;
            this.rightArm.rotation.z = -0.2;
          }

          const hands = this.getHandsWorldPos();
          heli.hookPos.lerp(hands, Math.min(1, dt * 8.5));
          heli.hookVel.multiplyScalar(Math.exp(-8 * dt));

          if (this.hookProgress >= 1.0) {
            hookedNow = true;
            this.state = 'clear';
          }
        }
      } else if (this.state === 'clear') {
        const dx = this.homePos.x - this.position.x;
        const dz = this.homePos.z - this.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.35) {
          const step = Math.min(dist, 2.8 * dt);
          this.position.x += (dx / dist) * step;
          this.position.z += (dz / dist) * step;
          this.position.y = getTerrainHeight(this.position.x, this.position.z);
          this._faceToward(this.homePos.x, this.homePos.z, dt, 9.0);
          if (this.rig && this.rig.isSkinned) {
            this.playAnim('Walk', { fade: 0.16, timeScale: 1.25 });
          } else {
            this.leftLeg.rotation.x = Math.sin(timeSec * 6.5) * 0.42;
            this.rightLeg.rotation.x = -Math.sin(timeSec * 6.5) * 0.42;
          }
        } else {
          this._faceToward(heli.position.x, heli.position.z, dt, 8.0);
          if (this.rig && this.rig.isSkinned) {
            this.playAnim('Wave', { fade: 0.18, timeScale: 1.15 });
          } else {
            this.leftLeg.rotation.x = 0;
            this.rightLeg.rotation.x = 0;
          }
        }
        if (!this.rig || !this.rig.isSkinned) {
          this.root.lookAt(heli.position.x, this.position.y, heli.position.z);
          this.leftArm.rotation.x = -Math.PI * 0.85;
          this.rightArm.rotation.x = -Math.PI * 0.85;
          this.leftArm.rotation.z = 0.3 + Math.sin(timeSec * 10) * 0.25;
          this.rightArm.rotation.z = -0.3 - Math.sin(timeSec * 10) * 0.25;
        }
      }

      this.updateAnim(dt);
      this.root.position.copy(this.position);
      return hookedNow;
    }
  }

  // Field Picker Team: 1 high-vis picker NPC + 1 Side-by-Side Utility Vehicle (UTV)
  // Drives across the orchard to stage at a tree, hops out to hook the rope, then drives to the next tree!
  class PickerTeam {
    constructor(scene, worldRef, teamIndex, bodyColorHex, hatColorHex) {
      this.scene = scene;
      this.world = worldRef;
      this.teamIndex = teamIndex;
      this.assignedTree = null;

      // States: 'driving' | 'waiting' | 'grabbing' | 'clear' | 'boarding'
      this.state = 'waiting';
      this.hookProgress = 0;
      this.clearTimer = 0;
      this.dustTimer = 0;

      // UTV transform state
      this.utvGroup = new THREE.Group();
      this.utvPos = new THREE.Vector3(60, 0, 0);
      this.utvYaw = 0;
      this.utvSpeed = 0;
      this.utvParkPos = new THREE.Vector3(60, 0, 0);
      this.utvWheels = [];
      this.utvBeacon = null;
      this.enterTimer = 0;

      // Picker NPC transform state (distinct flannel, jeans, hi-vis vest, hard hat & belt radio!)
      this.worker = new GroundWorker(scene, 3 + teamIndex, hatColorHex);
      this.pickerInUtv = false;

      this._buildUtvMesh(bodyColorHex);
      this.scene.add(this.utvGroup);
    }

    /**
     * Faithful Sport Side-by-Side UTV (Polaris RZR-style) modeled from the 3-view drawing (Fig. 3):
     * - Wide stance knobby tires with exposed front/rear A-arms & angled coilover shocks
     * - Tapered aggressive front nose, dark hex grille, angled LED headlights, sloped hood & fenders
     * - Low contoured half-doors, dual high-back sport bucket seats with headrests
     * - Swept tubular ROPS roll-cage with diagonal rear down-bars & front whip antenna
     * - Sculpted rear haunches, compact cargo deck, rear taillights & exposed trailing arms
     */
    _buildUtvMesh(bodyColorHex) {
      if (window.HHCrew) {
        this.utv = window.HHCrew.buildUtv(this.teamIndex % 2 ? 'crew' : 'sport', bodyColorHex);
        this.utvWheels = this.utv.wheels;
        this.utvGroup.add(this.utv.root);
        this.utvBeacon = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 0.11), new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
        this.utvBeacon.position.set(0, this.utv.roof + 0.02, this.utv.S.zd - 0.25);
        this.utvGroup.add(this.utvBeacon);
        return;
      }
      // Randomly / alternately assign each crew either the Polaris RZR XP Turbo S or Polaris Ranger Diesel Crew (cel-shaded!)
      const variants = (this.world && this.world.crewUtvVariants) || [];
      const chosenScene =
        variants.length > 0
          ? variants[this.teamIndex % variants.length]
          : this.world && this.world.crewUtvScene;
      if (chosenScene) {
        const clone = chosenScene.clone(true);
        const gradTex = getCelGradientTex();
        this.utvWheels = [];
        this.utvBeacon = null;

        clone.traverse((obj) => {
          if (!obj.isMesh) return;
          obj.castShadow = true;
          obj.receiveShadow = true;

          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          const newMats = mats.map((m) => {
            const hasTex = Boolean(m && m.map);
            const col = hasTex
              ? new THREE.Color(0xffffff)
              : m && m.color
              ? m.color.clone()
              : new THREE.Color(0x94a3b8);
            const toon = new THREE.MeshToonMaterial({
              color: col,
              map: hasTex ? m.map : null,
              gradientMap: gradTex,
              transparent: Boolean(m && m.transparent),
              opacity: m && typeof m.opacity === 'number' ? m.opacity : 1.0,
              side: m && m.side !== undefined ? m.side : THREE.FrontSide
            });
            return toon;
          });
          obj.material = Array.isArray(obj.material) ? newMats : newMats[0];
        });

        // Apply crisp cel-shaded outlines ONLY to main UTV body/cab (not tiny bolts/trim!) & keep shadow casters lean
        clone.traverse((o) => {
          if (o.isMesh) {
            if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
            const r = o.geometry.boundingSphere ? o.geometry.boundingSphere.radius : 0;
            if (r < 0.65) {
              o.castShadow = false;
              o.userData._noCelOutline = true;
            }
          }
        });
        if (window.applyGlobalCelShading) {
          window.applyGlobalCelShading(clone, { outlineWidth: 0.012, addCreases: false, minOutlineRad: 0.75 });
        }

        // Subtle flashing rooftop amber safety beacon for orchard visibility
        this.utvBeacon = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.08, 0.11),
          new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
        );
        this.utvBeacon.position.set(0, 1.92, 0.15);
        clone.add(this.utvBeacon);

        this.utvGroup.add(clone);
        return;
      }

      const bodyMat = new THREE.MeshPhysicalMaterial({
        color: bodyColorHex,
        roughness: 0.28,
        metalness: 0.22,
        clearcoat: 0.8
      });
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.35 });
      const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.94 });
      const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.8 });
      const shockMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.5 });
      const seatMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });

      // 1. Central lower tub & skid chassis (high ground clearance ~0.36m)
      const lowerTub = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.34, 2.35), darkMat);
      lowerTub.position.set(0, 0.54, 0.0);
      lowerTub.castShadow = true;
      this.utvGroup.add(lowerTub);

      // Tapered sculpted front hood & nose fascia (+Z forward)
      const hood = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.32, 1.05), bodyMat);
      hood.position.set(0, 0.92, 0.98);
      hood.rotation.x = 0.22; // sleek forward slope matching side view
      hood.castShadow = true;

      const noseCone = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.36, 0.42), bodyMat);
      noseCone.position.set(0, 0.78, 1.54);
      noseCone.rotation.x = 0.28;

      const frontGrille = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.26, 0.08), seatMat);
      frontGrille.position.set(0, 0.76, 1.74);

      // Tubular front brush bumper
      const frontBumper = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.92, 8), darkMat);
      frontBumper.rotation.z = Math.PI / 2;
      frontBumper.position.set(0, 0.62, 1.78);
      this.utvGroup.add(hood, noseCone, frontGrille, frontBumper);

      // Angled aggressive LED headlights (+ Real Soft-Penumbra UTV Headlight SpotLight!) & red rear taillights
      [-0.38, 0.38].forEach((hx) => {
        const hl = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.09, 0.06),
          new THREE.MeshBasicMaterial({ color: 0xfff8e1 })
        );
        hl.position.set(hx, 0.88, 1.62);
        hl.rotation.z = hx > 0 ? -0.25 : 0.25;
        hl.rotation.y = hx > 0 ? 0.32 : -0.32;
        const uFlare = makeOpticalFlare(0xffeec4, 0.62, 0.72);
        uFlare.position.set(hx, 0.88, 1.7);
        this.utvGroup.add(hl, uFlare);
        NIGHT_LIGHTS.vehicleFlares.push(uFlare);

        const tl = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, 0.1, 0.06),
          new THREE.MeshBasicMaterial({ color: 0xef4444 })
        );
        tl.position.set(hx * 1.35, 1.04, -1.56);
        tl.rotation.z = hx > 0 ? 0.2 : -0.2;
        this.utvGroup.add(tl);
      });

      // Flared front & rear fender arches + contoured half-doors (matching Fig. 3 side view!)
      [-1, 1].forEach((side) => {
        const frontFender = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.78), bodyMat);
        frontFender.position.set(side * 0.66, 1.0, 1.08);
        frontFender.rotation.x = 0.16;
        frontFender.castShadow = true;

        const halfDoor = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.56, 1.06), bodyMat);
        halfDoor.position.set(side * 0.64, 0.84, 0.08);
        halfDoor.castShadow = true;

        const rearHaunch = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 1.12), bodyMat);
        rearHaunch.position.set(side * 0.66, 1.04, -0.96);
        rearHaunch.rotation.x = -0.1;
        rearHaunch.castShadow = true;

        this.utvGroup.add(frontFender, halfDoor, rearHaunch);
      });

      // Sculpted rear tail fascia & compact rear utility deck
      const rearDeck = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.26, 0.96), darkMat);
      rearDeck.position.set(0, 1.04, -1.04);
      const rearFascia = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.48, 0.22), bodyMat);
      rearFascia.position.set(0, 0.86, -1.52);
      this.utvGroup.add(rearDeck, rearFascia);

      // 2. Dual High-Back Sport Bucket Seats with Headrests (items 24 & 26 in Fig. 3!)
      [-0.32, 0.32].forEach((sx) => {
        const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.48), seatMat);
        cushion.position.set(sx, 0.68, -0.02);
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.58, 0.12), seatMat);
        back.position.set(sx, 1.02, -0.26);
        back.rotation.x = -0.2;
        const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.11), seatMat);
        headrest.position.set(sx, 1.38, -0.34);
        headrest.rotation.x = -0.1;
        this.utvGroup.add(cushion, back, headrest);
      });

      // Dashboard & steering wheel (item 34)
      const dash = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.26, 0.28), darkMat);
      dash.position.set(0, 0.98, 0.56);
      const steerWheel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.024, 6, 12), seatMat);
      steerWheel.position.set(0.32, 1.08, 0.36);
      steerWheel.rotation.x = 0.55;
      this.utvGroup.add(dash, steerWheel);

      // 3. Swept Tubular ROPS Roll-Cage (items 22, 27, 39) + Front Whip Antenna (item 29)
      const makeCageTube = (pts, rad = 0.032) => {
        const curve = new THREE.CatmullRomCurve3(pts);
        const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, rad, 7, false), darkMat);
        mesh.castShadow = true;
        this.utvGroup.add(mesh);
      };

      [-0.56, 0.56].forEach((cx) => {
        // Continuous raked A-pillar -> curved roof rail -> canted B-pillar -> diagonal rear down-bar to rear haunch!
        makeCageTube([
          new THREE.Vector3(cx, 1.05, 0.64),
          new THREE.Vector3(cx * 0.9, 1.66, 0.26),
          new THREE.Vector3(cx * 0.88, 1.72, -0.38),
          new THREE.Vector3(cx * 0.96, 1.44, -0.82),
          new THREE.Vector3(cx * 1.06, 1.18, -1.42)
        ]);
        // B-pillar vertical brace down behind seats
        makeCageTube([
          new THREE.Vector3(cx * 0.88, 1.7, -0.44),
          new THREE.Vector3(cx * 0.94, 1.12, -0.58)
        ], 0.026);
      });

      // Front & rear overhead roll-cage crossbars
      [0.24, -0.42].forEach((cz) => {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.02, 7), darkMat);
        bar.rotation.z = Math.PI / 2;
        bar.position.set(0, 1.69, cz);
        this.utvGroup.add(bar);
      });

      // Front fender whip antenna (item 29)
      const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.014, 0.78, 5), darkMat);
      whip.position.set(-0.52, 1.38, 1.14);
      whip.rotation.x = -0.22;
      this.utvGroup.add(whip);

      // Flashing amber safety beacon on rear roof crossbar
      this.utvBeacon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.11, 0.14, 10),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b })
      );
      this.utvBeacon.position.set(0, 1.78, -0.42);
      this.utvGroup.add(this.utvBeacon);

      // 4. Wide-Stance Exposed Long-Travel A-Arms, Coilover Shocks (item 42) & Big Knobby Tires!
      const wheelSpecs = [
        [-0.94, 0.44, 1.16],
        [0.94, 0.44, 1.16],
        [-0.94, 0.44, -1.12],
        [0.94, 0.44, -1.12]
      ];
      wheelSpecs.forEach(([wx, wy, wz]) => {
        const side = Math.sign(wx);

        // Exposed upper & lower tubular A-arm links
        [0.44, 0.56].forEach((ay) => {
          const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.62, 6), darkMat);
          arm.rotation.z = Math.PI / 2 + side * 0.14;
          arm.position.set(side * 0.58, ay, wz);
          this.utvGroup.add(arm);
        });

        // Angled coilover shock spring (yellow coil over dark damper!)
        const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.56, 8), shockMat);
        shock.position.set(side * 0.62, 0.74, wz);
        shock.rotation.z = side * 0.34;
        this.utvGroup.add(shock);

        // Big aggressive knobby off-road wheel & beadlock rim
        const wGrp = new THREE.Group();
        wGrp.position.set(wx, wy, wz);
        const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.34, 14), tireMat);
        tire.rotation.z = Math.PI / 2;
        tire.castShadow = true;
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.36, 10), rimMat);
        rim.rotation.z = Math.PI / 2;
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.38, 8), darkMat);
        hub.rotation.z = Math.PI / 2;
        wGrp.add(tire, rim, hub);
        this.utvGroup.add(wGrp);
        this.utvWheels.push(wGrp);
      });
    }

    _computeParkSpot(tree) {
      // Park the UTV neatly in the open lane beside the assigned spruce tree
      const px = tree.position.x - 4.8;
      const pz = tree.position.z + 2.8;
      const py = getTerrainHeight(px, pz);
      return new THREE.Vector3(px, py, pz);
    }

    _alignUtvToTerrain() {
      const x = this.utvPos.x;
      const z = this.utvPos.z;
      const y = getTerrainHeight(x, z);
      this.utvPos.y = y;
      this.utvGroup.position.copy(this.utvPos);

      // Sample slight terrain slope along forward & right axes so all 4 tires sit flush on hills
      const fwdX = Math.sin(this.utvYaw);
      const fwdZ = Math.cos(this.utvYaw);
      const hFront = getTerrainHeight(x + fwdX * 1.2, z + fwdZ * 1.2);
      const hBack = getTerrainHeight(x - fwdX * 1.2, z - fwdZ * 1.2);
      const pitch = Math.atan2(hBack - hFront, 2.4);

      this.utvGroup.rotation.order = 'YXZ';
      this.utvGroup.rotation.set(pitch, this.utvYaw, 0);
    }

    // where to walk next: straight there, or by way of the buggy's corner if it is in the way
    _walkVia(x, z) {
      const w = this.worker.position, p = window.HHCrew.around(this.utv, this.utvPos, this.utvYaw, w.x, w.z, x, z);
      this._via = p[0] !== x || p[1] !== z;
      return p;
    }

    // ride: 0 = standing beside the door, 1 = sat down with the door shut
    _setRide(ride, turn = 0) {
      this.ride = ride;
      const G = this.utvGroup, u = this.utv, spot = window.HHCrew.standSpot(u);
      G.updateMatrixWorld(true);
      spot.applyMatrix4(G.matrixWorld);
      window.HHCrew.ride(G, u, this.worker, ride, turn, getTerrainHeight(spot.x, spot.z));
    }

    // for the replay camera
    getRideState() {
      return this.utv ? { ride: this.pickerInUtv ? this.ride || 0 : -1, turn: this.utv.turn, spin: this.utvWheels[0].rotation.x, pitch: this.utvGroup.rotation.x, saw: this.state === 'cutting' ? this._sawing || 0 : 0 } : null;
    }

    applyRideState(a, b, t) {
      if (!this.utv || !a) return;
      const n = b || a;
      this.utvGroup.rotation.x = a.pitch + (n.pitch - a.pitch) * t;
      for (const w of this.utvWheels) w.rotation.x = a.spin + (n.spin - a.spin) * t;
      this.worker.root.rotation.order = 'XYZ';
      const saw = a.saw ? this._ensureChainsawProp() : this._chainsawMesh;
      if (saw) saw.visible = Boolean(a.saw);
      if (a.saw) window.HHCrew.holdSaw(this.worker, saw, a.saw === 2, t * 0.033);
      if (a.ride < 0) { this.utv.door.rotation.y = 0; return; }
      this._setRide(n.ride < 0 ? a.ride : a.ride + (n.ride - a.ride) * t, a.turn);
    }

    _seatPickerInUtv(turn = 0) {
      this.pickerInUtv = true;
      if (this.utv) {
        this.worker.playAnim('Idle', { fade: 0.15, timeScale: 0.6 });
        this._setRide(1, turn);
        return;
      }
      // Place picker cleanly in the UTV driver's seat (local +X = +0.34)
      const sinY = Math.sin(this.utvYaw);
      const cosY = Math.cos(this.utvYaw);
      const seatX = this.utvPos.x + cosY * 0.34 - sinY * 0.04;
      const seatZ = this.utvPos.z - sinY * 0.34 - cosY * 0.04;
      const seatY = this.utvPos.y + (this.worker.rig && this.worker.rig.isSkinned ? 0.06 : 0.12);
      this.worker.position.set(seatX, seatY, seatZ);
      this.worker.root.position.set(seatX, seatY, seatZ);
      this.worker.root.rotation.set(0, this.utvYaw, 0);
      if (this.worker.rig && this.worker.rig.isSkinned) {
        this.worker.root.scale.setScalar(0.84);
        this.worker.playAnim('Duck', { fade: 0.15, timeScale: 0.55 });
      } else {
        this.worker.leftLeg.rotation.x = -1.25;
        this.worker.rightLeg.rotation.x = -1.25;
        this.worker.leftArm.rotation.set(-0.95, 0, 0.15);
        this.worker.rightArm.rotation.set(-0.95, 0, -0.15);
      }
    }

    stageImmediatelyAt(tree) {
      this.assignedTree = tree;
      this.utvParkPos.copy(this._computeParkSpot(tree));
      this.utvPos.copy(this.utvParkPos);
      this.utvYaw = Math.PI * 0.35;
      this._alignUtvToTerrain();
      this.pickerInUtv = false;
      this.ride = 0;
      if (this.utv) { this.utv.door.rotation.y = 0; this.worker.root.rotation.set(0, 0, 0); }
      this.worker.root.scale.setScalar(1.0);
      // Pre-fell initial staged trees so they are already cut & lying on their sides ready for pickup
      if (tree && !tree.harvested && !tree.felled && this.world && typeof this.world.fellTree === 'function') {
        this.world.fellTree(tree, true);
      }
      this.worker.assignToTree(tree);
      this.state = 'waiting';
      this.cutTimer = 0;
      this.hookProgress = 0;
      this.clearTimer = 0;
    }

    _ensureChainsawProp() {
      if (this._chainsawMesh) return this._chainsawMesh;
      if (this.utv && this.worker.rig && this.worker.rig.isSkinned) {
        const saw = window.HHCrew.buildSaw();
        saw.visible = false;
        this.worker.root.add(saw);
        return (this._chainsawMesh = saw);
      }
      const g = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.22, 0.36),
        new THREE.MeshToonMaterial({ color: 0xf97316, gradientMap: getCelGradientTex() })
      );
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.10, 0.62),
        new THREE.MeshToonMaterial({ color: 0xcbd5e1, gradientMap: getCelGradientTex() })
      );
      bar.position.set(0, -0.02, 0.46);
      g.add(body, bar);
      if (this.worker.rig && this.worker.rig.rightHandSocket) {
        g.position.set(0, 0.06, 0.14);
        g.rotation.set(0.15, 0, 0);
        g.visible = false;
        this.worker.rig.rightHandSocket.add(g);
      } else {
        g.position.set(0, -0.42, 0.14);
        g.rotation.x = Math.PI * 0.45;
        g.visible = false;
        this.worker.rightArm.add(g);
      }
      this._chainsawMesh = g;
      return g;
    }

    dispatchToTree(tree, startPosOverride = null) {
      this.assignedTree = tree;
      this.utvParkPos.copy(this._computeParkSpot(tree));
      this.utvSpeed = 0; // always start off slow from a standstill and build speed!
      if (startPosOverride) {
        this.utvPos.copy(startPosOverride);
        this.utvYaw = Math.atan2(this.utvParkPos.x - this.utvPos.x, this.utvParkPos.z - this.utvPos.z);
        this._alignUtvToTerrain();
      }
      this.state = 'driving';
      this.hookProgress = 0;
      this.clearTimer = 0;
      this._seatPickerInUtv();
    }

    update(dt, timeSec, heli, isActiveTarget, pickNextTreeFn) {
      // Flash amber rooftop UTV safety beacon
      if (this.utvBeacon) {
        const flash = Math.sin(timeSec * 8 + this.teamIndex * 2.1) > 0.15;
        this.utvBeacon.material.color.setHex(flash ? 0xfbbf24 : 0x78350f);
      }

      if (this.state === 'driving') {
        if (!this.assignedTree || this.assignedTree.harvested) {
          const next = pickNextTreeFn(this);
          if (next) {
            this.assignedTree = next;
            this.utvParkPos.copy(this._computeParkSpot(next));
          } else {
            return false;
          }
        }

        const dx = this.utvParkPos.x - this.utvPos.x;
        const dz = this.utvParkPos.z - this.utvPos.z;
        const dist = Math.hypot(dx, dz);

        const passed = this.utv && dist < 1.4 && dx * Math.sin(this.utvYaw) + dz * Math.cos(this.utvYaw) < 0;
        if (this.utv && (dist <= 0.12 || passed)) this.utvParkPos.set(this.utvPos.x, 0, this.utvPos.z); // park right here, no snapping
        if (this.utv ? dist <= 0.12 || passed : dist <= 1.2 && this.utvSpeed < 1.8) {
          // Rolled smoothly to a stop beside next tree; picker hops out to fell the tree!
          this.utvSpeed = 0;
          this.utvPos.copy(this.utvParkPos);
          this._alignUtvToTerrain();
          if (this.utv) { // open the door and step down before walking over
            this.state = 'exiting';
            this.rideTimer = 0;
            return false;
          }
          this.pickerInUtv = false;
          this.worker.root.scale.setScalar(1.0);
          this.worker.assignToTree(this.assignedTree);
          if (this.assignedTree && !this.assignedTree.felled && !this.assignedTree.harvested) {
            this.state = 'cutting';
            this.cutTimer = 2.4;
            this._cutChipTimer = 0;
            this._ensureChainsawProp().visible = true;
          } else {
            this.state = 'waiting';
          }
          return false;
        }

        // Smooth scale steering & realistic acceleration/braking curve (starts slow -> builds to ~6.2 m/s)
        const desiredYaw = Math.atan2(dx, dz);
        let diff = desiredYaw - this.utvYaw;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff)); // one step, can never spin
        this.utvYaw += Math.sign(diff) * Math.min(Math.abs(diff), 1.9 * dt);

        // Brake smoothly as we approach the parking spot; otherwise accelerate gently from 0
        const maxCruise = 6.2;
        // Brakes later than it used to, which buys back the time spent on the doors
        const targetSpeed = this.utv ? Math.min(maxCruise, Math.max(0.4, Math.sqrt(dist * 2 * 2.3))) : dist < 14 ? Math.max(0.8, (dist / 14) * maxCruise) : maxCruise;
        if (this.utvSpeed < targetSpeed) {
          this.utvSpeed = Math.min(targetSpeed, this.utvSpeed + 1.35 * dt);
        } else {
          this.utvSpeed = Math.max(targetSpeed, this.utvSpeed - (this.utv ? 3.2 : 2.4) * dt);
        }

        this.utvPos.x += Math.sin(this.utvYaw) * this.utvSpeed * dt;
        this.utvPos.z += Math.cos(this.utvYaw) * this.utvSpeed * dt;
        this._alignUtvToTerrain();
        this.worker.updateAnim(dt);
        this._seatPickerInUtv(THREE.MathUtils.clamp(diff * 1.6, -1, 1));

        // Spin knobby off-road wheels proportionally to actual speed
        for (const w of this.utvWheels) {
          w.rotation.x += (this.utvSpeed * dt) / (this.utv ? this.utv.S.R : 0.45);
        }

        // Rich billowing golden-brown dust cloud trailing behind both rear tires!
        if (this.utvSpeed > 0.9) {
          this.dustTimer -= dt;
          const interval = THREE.MathUtils.clamp(0.18 - this.utvSpeed * 0.018, 0.055, 0.16);
          if (this.dustTimer <= 0) {
            this.dustTimer = interval;
            const sinY = Math.sin(this.utvYaw);
            const cosY = Math.cos(this.utvYaw);
            [-0.85, 0.85].forEach((side) => {
              const bx = this.utvPos.x - sinY * 1.45 + cosY * side;
              const bz = this.utvPos.z - cosY * 1.45 - sinY * side;
              this.world.spawnUtvDust(
                new THREE.Vector3(bx, this.utvPos.y + 0.35, bz),
                this.utvSpeed,
                sinY,
                cosY
              );
            });
          }
        }
        return false;
      }

      if (this.state === 'exiting') {
        this.rideTimer += dt;
        this.worker.updateAnim(dt);
        this._setRide(Math.max(0, 1 - this.rideTimer / 1.2));
        if (this.rideTimer < 1.2) return false;
        this.pickerInUtv = false;
        const w = this.worker, x = w.position.x, z = w.position.z, face = this.utvYaw - 1.35;
        w.assignToTree(this.assignedTree); // sets his home spot, then he walks there from the door
        w.position.set(x, getTerrainHeight(x, z), z);
        w.root.position.copy(w.position);
        w.root.rotation.set(0, face, 0);
        if (this.assignedTree && !this.assignedTree.felled && !this.assignedTree.harvested) {
          this.state = 'cutting';
          this.cutTimer = 2.4;
          this._cutChipTimer = 0;
          this._ensureChainsawProp().visible = true;
        } else {
          w.state = 'clear';
          this.state = 'waiting';
        }
        return false;
      }

      if (this.state === 'entering' && this.utv) {
        this.rideTimer += dt;
        this.worker.updateAnim(dt);
        this._setRide(Math.min(1, this.rideTimer / 1.3));
        if (this.rideTimer >= 1.3) {
          const nextTree = pickNextTreeFn(this);
          if (nextTree) this.dispatchToTree(nextTree);
          else this.rideTimer = 1.3; // nobody needs him yet: wait in the seat
        }
        return false;
      }

      if (this.state === 'entering') {
        // Brief pause as picker climbs into the UTV bucket seat before rolling out
        this._seatPickerInUtv();
        this.worker.updateAnim(dt);
        this.enterTimer -= dt;
        if (this.enterTimer <= 0) {
          const nextTree = pickNextTreeFn(this);
          if (nextTree) {
            this.dispatchToTree(nextTree);
          } else {
            this.state = 'waiting';
          }
        }
        return false;
      }

      if (this.state === 'boarding') {
        // Picker walks calmly back to the UTV driver door at natural human walking pace
        let doorX = this.utvPos.x + Math.cos(this.utvYaw) * 1.25;
        let doorZ = this.utvPos.z - Math.sin(this.utvYaw) * 1.25;
        if (this.utv) {
          this.utvGroup.updateMatrixWorld(true);
          const spot = window.HHCrew.standSpot(this.utv).applyMatrix4(this.utvGroup.matrixWorld);
          doorX = spot.x;
          doorZ = spot.z;
        }
        if (this.utv) [doorX, doorZ] = this._walkVia(doorX, doorZ);
        const dx = doorX - this.worker.position.x;
        const dz = doorZ - this.worker.position.z;
        const dist = Math.hypot(dx, dz);

        if (!this._via && dist <= (this.utv ? 0.12 : 0.45)) {
          this.state = 'entering';
          if (this.utv) {
            this.rideTimer = 0;
            this.pickerInUtv = true;
            this.worker.playAnim('Idle', { fade: 0.2, timeScale: 0.6 });
            return false;
          }
          this.enterTimer = 0.75;
          this._seatPickerInUtv();
          return false;
        }

        const step = Math.min(dist, (this.utv ? 2.9 : 2.25) * dt);
        this.worker.position.x += (dx / dist) * step;
        this.worker.position.z += (dz / dist) * step;
        this.worker.position.y = getTerrainHeight(this.worker.position.x, this.worker.position.z);
        this.worker.root.position.copy(this.worker.position);
        this.worker._faceToward(doorX, doorZ, dt, 9.0);
        if (this.worker.rig && this.worker.rig.isSkinned) {
          this.worker.playAnim('Walk', { fade: 0.18, timeScale: this.utv ? 1.35 : 1.05 });
          this.worker.updateAnim(dt);
        } else {
          this.worker.leftLeg.rotation.x = Math.sin(timeSec * 6.5) * 0.42;
          this.worker.rightLeg.rotation.x = -Math.sin(timeSec * 6.5) * 0.42;
          this.worker.leftArm.rotation.set(-0.15, 0, 0.1);
          this.worker.rightArm.rotation.set(-0.15, 0, -0.1);
        }
        return false;
      }

      if (this.state === 'cutting') {
        // Picker walks right up to the trunk and saws the tree down so it falls sideways!
        if (!this.assignedTree || this.assignedTree.harvested) {
          if (this._chainsawMesh) this._chainsawMesh.visible = false;
          this.state = 'boarding';
          return false;
        }
        const treePos = this.assignedTree.position;
        let cutX = treePos.x - 1.35;
        let cutZ = treePos.z + 0.85;
        if (this.utv) [cutX, cutZ] = this._walkVia(cutX, cutZ);
        const dx = cutX - this.worker.position.x;
        const dz = cutZ - this.worker.position.z;
        const dist = Math.hypot(dx, dz);
        const saw = this._ensureChainsawProp();
        saw.visible = true;

        if (dist > 0.35 || this._via) {
          const step = Math.min(dist, (this.utv ? 3.1 : 2.35) * dt);
          this.worker.position.x += (dx / dist) * step;
          this.worker.position.z += (dz / dist) * step;
          this.worker.position.y = getTerrainHeight(this.worker.position.x, this.worker.position.z);
          this.worker.root.position.copy(this.worker.position);
          this.worker._faceToward(this.utv ? cutX : treePos.x, this.utv ? cutZ : treePos.z, dt, 9.0);
          if (this.worker.rig && this.worker.rig.isSkinned) {
            this.worker.playAnim('Walk', { fade: 0.16, timeScale: this.utv ? 1.4 : 1.05 });
          } else {
            this.worker.leftLeg.rotation.x = Math.sin(timeSec * 7.0) * 0.42;
            this.worker.rightLeg.rotation.x = -Math.sin(timeSec * 7.0) * 0.42;
          }
        } else {
          this.worker._faceToward(treePos.x, treePos.z, dt, 9.0);
          if (this.worker.rig && this.worker.rig.isSkinned) {
            this.worker.playAnim(this.utv ? 'Idle' : 'Interact', { fade: 0.14, timeScale: this.utv ? 0.5 : 1.55 });
          } else {
            this.worker.leftLeg.rotation.x = 0;
            this.worker.rightLeg.rotation.x = 0;
            const buzz = Math.sin(timeSec * 36) * 0.08;
            this.worker.rightArm.rotation.set(-1.15 + buzz, 0, -0.12);
            this.worker.leftArm.rotation.set(-1.05 - buzz, 0, 0.25);
          }

          this.cutTimer -= dt;
          this._cutChipTimer = (this._cutChipTimer || 0) - dt;
          if (this._cutChipTimer <= 0) {
            this._cutChipTimer = 0.28;
            this.world.spawnBurst(
              new THREE.Vector3(treePos.x, treePos.y + 0.65, treePos.z),
              0xd97706,
              3
            );
          }

          if (this.cutTimer <= 0) {
            saw.visible = false;
            this.world.fellTree(this.assignedTree, false);
            this.state = 'waiting';
          }
        }
        this.worker.updateAnim(dt);
        this._sawing = saw.visible ? (dist > 0.35 || this._via ? 1 : 2) : 0;
        if (this.utv && saw.visible) window.HHCrew.holdSaw(this.worker, saw, this._sawing === 2, timeSec);
        return false;
      }

      if (this.state === 'clear') {
        // Wave all-clear briefly after hooking the tree, then jog back to the UTV to head to next tree!
        this.worker.update(dt, timeSec, heli, null);
        this.clearTimer -= dt;
        if (this.clearTimer <= 0) {
          this.state = 'boarding';
        }
        return false;
      }

      // 'waiting' or 'grabbing'
      if (isActiveTarget && this.assignedTree && !this.assignedTree.harvested) {
        const hooked = this.worker.update(dt, timeSec, heli, this.assignedTree);
        if (hooked) {
          this.state = 'clear';
          this.clearTimer = 1.6;
          return true;
        }
      } else {
        // Staged on standby at his tree: track helicopter naturally, duck under rotor wash, or give occasional nod!
        this.worker._faceToward(heli.position.x, heli.position.z, dt, 6.0);
        if (this.worker.rig && this.worker.rig.isSkinned) {
          const hDist = Math.hypot(heli.position.x - this.worker.position.x, heli.position.z - this.worker.position.z);
          const hAlt = heli.position.y - this.worker.position.y;
          if (hDist < 10.0 && hAlt < 12.5 && hAlt > 1.0) {
            this.worker.playAnim('Duck', { fade: 0.2, timeScale: 1.0 });
          } else {
            this.worker.playAnim('Idle', { fade: 0.25, timeScale: 1.0 });
          }
          this.worker.updateAnim(dt);
        } else {
          this.worker.leftLeg.rotation.x = 0;
          this.worker.rightLeg.rotation.x = 0;
          this.worker.leftArm.rotation.set(-0.1, 0, 0.12);
          this.worker.rightArm.rotation.set(-0.1, 0, -0.12);
        }
      }

      return false;
    }
  }

  // Small team of 3 high-vis NPCs standing beside the highway logging truck
  // If you drop a tree outside the truck bed, they run over, lift it together, and load it into the truck!
  class TruckCrew {
    constructor(scene, worldRef) {
      this.scene = scene;
      this.world = worldRef;
      this.truckBedPos = TRUCK_DROP_POS.clone();
      this.members = [];
      this.queue = [];
      this.activeJob = null; // { treeEntry, phase: 'toTree' | 'toTruck' | 'return', carriers: [m0, m1] }
      this.cheerTimer = 0;

      const homeCoords = [
        [TRUCK_POS.x + 4.3, TRUCK_POS.z - 9.4, 0xf97316], // orange hard hat (rear trailer)
        [TRUCK_POS.x + 4.5, TRUCK_POS.z - 4.8, 0xfacc15], // yellow hard hat (mid trailer)
        [TRUCK_POS.x + 4.1, TRUCK_POS.z + 0.6, 0xf8fafc]  // white hard hat (foreman near cab)
      ];

      homeCoords.forEach(([x, z, hatCol], idx) => {
        const rig = this._createMemberRig(hatCol, idx);
        const y = Math.max(0.05, getTerrainHeight(x, z));
        const home = new THREE.Vector3(x, y, z);
        rig.root.position.copy(home);
        this.scene.add(rig.root);
        this.members.push({
          ...rig,
          position: home.clone(),
          home
        });
      });
    }

    _createMemberRig(hatColorHex, variantIdx = 0) {
      return createDetailedWorker({
        variant: variantIdx,
        hatColor: hatColorHex,
        isFuelTech: false
      });
    }

    celebrate() {
      this.cheerTimer = 2.2;
    }

    assignGroundTree(treeEntry) {
      // treeEntry: { mesh, type, position }
      this.queue.push(treeEntry);
    }

    reset() {
      for (const q of this.queue) {
        this.scene.remove(q.mesh);
      }
      this.queue = [];
      if (this.activeJob && this.activeJob.treeEntry && this.activeJob.treeEntry.mesh) {
        this.scene.remove(this.activeJob.treeEntry.mesh);
      }
      this.activeJob = null;
      this.cheerTimer = 0;
      for (const m of this.members) {
        m.position.copy(m.home);
        m.root.position.copy(m.home);
      }
    }

    _getTruckObstacles() {
      const isMil = Boolean(this.world && this.world.isMilitaryFuelTruck);
      return [
        // 18-Wheeler logging semi tractor + long open-top dump trailer (cab at +Z, rear tailgate at -Z)
        {
          minX: TRUCK_POS.x - 2.35,
          maxX: TRUCK_POS.x + 2.35,
          minZ: TRUCK_POS.z - 11.9,
          maxZ: TRUCK_POS.z + 9.8
        },
        // Mobile helipad refueling truck (Civilian semi OR wider M35A2 Heavy LZ Pad)
        {
          minX: FUEL_TRUCK_POS.x - (isMil ? 5.65 : 3.3),
          maxX: FUEL_TRUCK_POS.x + (isMil ? 5.65 : 3.3),
          minZ: FUEL_TRUCK_POS.z - (isMil ? 11.5 : 6.3),
          maxZ: FUEL_TRUCK_POS.z + (isMil ? 11.8 : 9.7)
        }
      ];
    }

    _clampOutsideTrucks(x, z, pad = 0.75) {
      let cx = x;
      let cz = z;
      for (const box of this._getTruckObstacles()) {
        const minX = box.minX - pad;
        const maxX = box.maxX + pad;
        const minZ = box.minZ - pad;
        const maxZ = box.maxZ + pad;
        if (cx > minX && cx < maxX && cz > minZ && cz < maxZ) {
          const dW = Math.abs(cx - minX);
          const dE = Math.abs(maxX - cx);
          const dN = Math.abs(cz - minZ);
          const dS = Math.abs(maxZ - cz);
          const m = Math.min(dW, dE, dN, dS);
          if (m === dN) cz = minZ;
          else if (m === dS) cz = maxZ;
          else if (m === dE) cx = maxX;
          else cx = minX;
        }
      }
      return { x: cx, z: cz };
    }

    _segmentBlocked(x0, z0, x1, z1) {
      const boxes = this._getTruckObstacles();
      const dist = Math.hypot(x1 - x0, z1 - z0);
      const steps = Math.max(8, Math.ceil(dist / 0.8));
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const x = x0 + (x1 - x0) * t;
        const z = z0 + (z1 - z0) * t;
        for (const b of boxes) {
          if (x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ) {
            return true;
          }
        }
      }
      return false;
    }

    _buildTruckSafePath(fromX, fromZ, rawToX, rawToZ) {
      const start = this._clampOutsideTrucks(fromX, fromZ, 0.35);
      const goal = this._clampOutsideTrucks(rawToX, rawToZ, 0.65);

      if (!this._segmentBlocked(start.x, start.z, goal.x, goal.z)) {
        return [goal];
      }

      // Visibility-graph Dijkstra over start, 4 outer clearance corners per truck, and goal
      const nodes = [start];
      const cornerPad = 1.15;
      for (const b of this._getTruckObstacles()) {
        nodes.push(
          { x: b.minX - cornerPad, z: b.minZ - cornerPad },
          { x: b.maxX + cornerPad, z: b.minZ - cornerPad },
          { x: b.minX - cornerPad, z: b.maxZ + cornerPad },
          { x: b.maxX + cornerPad, z: b.maxZ + cornerPad }
        );
      }
      nodes.push(goal);

      const n = nodes.length;
      const dist = new Array(n).fill(Infinity);
      const prev = new Array(n).fill(-1);
      const visited = new Array(n).fill(false);
      dist[0] = 0;

      for (let iter = 0; iter < n; iter++) {
        let u = -1;
        let best = Infinity;
        for (let i = 0; i < n; i++) {
          if (!visited[i] && dist[i] < best) {
            best = dist[i];
            u = i;
          }
        }
        if (u === -1 || u === n - 1) break;
        visited[u] = true;

        for (let v = 0; v < n; v++) {
          if (visited[v]) continue;
          const nu = nodes[u];
          const nv = nodes[v];
          if (this._segmentBlocked(nu.x, nu.z, nv.x, nv.z)) continue;
          const w = Math.hypot(nv.x - nu.x, nv.z - nu.z);
          if (dist[u] + w < dist[v]) {
            dist[v] = dist[u] + w;
            prev[v] = u;
          }
        }
      }

      if (prev[n - 1] === -1) {
        return [goal];
      }

      const path = [];
      let cur = n - 1;
      while (cur > 0) {
        path.push(nodes[cur]);
        cur = prev[cur];
      }
      path.reverse();
      return path;
    }

    _followPath(m, path, speed, dt, timeSec) {
      if (!path || path.length === 0) {
        m.leftLeg.rotation.x = 0;
        m.rightLeg.rotation.x = 0;
        return true;
      }
      const wp = path[0];
      const reached = this._moveMemberToward(m, wp.x, wp.z, speed, dt, timeSec);
      if (reached) {
        path.shift();
      }
      return path.length === 0;
    }

    _moveMemberToward(m, tx, tz, speed, dt, timeSec) {
      const dx = tx - m.position.x;
      const dz = tz - m.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= 0.45) {
        m.leftLeg.rotation.x = 0;
        m.rightLeg.rotation.x = 0;
        return true;
      }
      const step = Math.min(dist, speed * dt);
      m.position.x += (dx / dist) * step;
      m.position.z += (dz / dist) * step;

      // Soft safety clamp outside truck bodies
      const safe = this._clampOutsideTrucks(m.position.x, m.position.z, 0.15);
      m.position.x = safe.x;
      m.position.z = safe.z;

      m.position.y = Math.max(0.05, getTerrainHeight(m.position.x, m.position.z));
      m.root.position.copy(m.position);
      const desiredYaw = Math.atan2(dx, dz);
      m.root.rotation.y = lerpAngleShort(m.root.rotation.y, desiredYaw, 1 - Math.exp(-10 * dt));
      if (m.isSkinned) {
        m.playAnim(speed >= 5.8 ? 'Run' : 'Walk', { fade: 0.15, timeScale: speed >= 5.8 ? 1.18 : 1.15 });
      } else {
        m.leftLeg.rotation.x = Math.sin(timeSec * 14) * 0.65;
        m.rightLeg.rotation.x = -Math.sin(timeSec * 14) * 0.65;
      }
      return false;
    }

    update(dt, timeSec, heliPos, onLoadedCallback) {
      if (this.cheerTimer > 0) this.cheerTimer -= dt;

      // Start next pickup job if idle
      if (!this.activeJob && this.queue.length > 0) {
        const nextTree = this.queue.shift();
        const m0 = this.members[0];
        const m1 = this.members[1];
        const tp = this._clampOutsideTrucks(nextTree.position.x, nextTree.position.z, 1.1);
        this.activeJob = {
          treeEntry: nextTree,
          phase: 'toTree',
          carriers: [m0, m1],
          phaseTimer: 0,
          paths: [
            this._buildTruckSafePath(m0.position.x, m0.position.z, tp.x - 0.75, tp.z + 0.5),
            this._buildTruckSafePath(m1.position.x, m1.position.z, tp.x + 0.75, tp.z - 0.5)
          ]
        };
      }

      if (this.activeJob) {
        const job = this.activeJob;
        job.phaseTimer += dt;
        const [m0, m1] = job.carriers;
        // Rear tailgate loading spot (north -Z end of the 18-wheeler open-top dump trailer)
        const rearLoadZ = TRUCK_POS.z - 12.9;

        if (job.phase === 'toTree') {
          const r0 = this._followPath(m0, job.paths[0], 6.4, dt, timeSec);
          const r1 = this._followPath(m1, job.paths[1], 6.4, dt, timeSec);
          m0.leftArm.rotation.x = -0.35;
          m0.rightArm.rotation.x = -0.35;
          m1.leftArm.rotation.x = -0.35;
          m1.rightArm.rotation.x = -0.35;
          if ((r0 && r1) || job.phaseTimer > 14) {
            job.phase = 'toTruck';
            job.phaseTimer = 0;
            // Shortest collision-free path around the truck corners to the rear tailgate!
            job.paths = [
              this._buildTruckSafePath(m0.position.x, m0.position.z, TRUCK_POS.x + 0.95, rearLoadZ),
              this._buildTruckSafePath(m1.position.x, m1.position.z, TRUCK_POS.x - 0.95, rearLoadZ)
            ];
          }
        } else if (job.phase === 'toTruck') {
          const r0 = this._followPath(m0, job.paths[0], 5.0, dt, timeSec);
          const r1 = this._followPath(m1, job.paths[1], 5.0, dt, timeSec);

          m0.leftArm.rotation.x = -1.2;
          m0.rightArm.rotation.x = -1.2;
          m1.leftArm.rotation.x = -1.2;
          m1.rightArm.rotation.x = -1.2;

          const midX = (m0.position.x + m1.position.x) * 0.5;
          const midY = (m0.position.y + m1.position.y) * 0.5 + 1.15;
          const midZ = (m0.position.z + m1.position.z) * 0.5;
          const nextWp = job.paths[0][0] || { x: TRUCK_POS.x, z: this.truckBedPos.z };
          job.treeEntry.mesh.position.set(midX, midY, midZ);
          job.treeEntry.mesh.rotation.set(0, Math.atan2(nextWp.x - midX, nextWp.z - midZ), Math.PI / 2);

          if ((r0 && r1) || job.phaseTimer > 16) {
            // Heave tree into the back of the yellow logging truck bed!
            this.scene.remove(job.treeEntry.mesh);
            this.world.addDeliveredVisual(job.treeEntry.type);
            this.world.spawnBurst(
              new THREE.Vector3(this.truckBedPos.x, 3.0, this.truckBedPos.z),
              0x4ade80,
              18
            );
            if (onLoadedCallback) onLoadedCallback(job.treeEntry);
            job.phase = 'return';
            job.phaseTimer = 0;
            job.paths = [
              this._buildTruckSafePath(m0.position.x, m0.position.z, m0.home.x, m0.home.z),
              this._buildTruckSafePath(m1.position.x, m1.position.z, m1.home.x, m1.home.z)
            ];
          }
        } else if (job.phase === 'return') {
          const r0 = this._followPath(m0, job.paths[0], 5.4, dt, timeSec);
          const r1 = this._followPath(m1, job.paths[1], 5.4, dt, timeSec);
          m0.leftArm.rotation.x = 0;
          m0.rightArm.rotation.x = 0;
          m1.leftArm.rotation.x = 0;
          m1.rightArm.rotation.x = 0;
          if ((r0 && r1) || job.phaseTimer > 12) {
            this.activeJob = null;
          }
        }
      }

      // Idle / Aviation Foreman marshalling, rotor-wash ducking & Bullseye celebration for non-hauling crew!
      const busySet = new Set(this.activeJob ? this.activeJob.carriers : []);
      const distHeliToTruck = Math.hypot(heliPos.x - TRUCK_DROP_POS.x, heliPos.z - TRUCK_DROP_POS.z);
      for (let mIdx = 0; mIdx < this.members.length; mIdx++) {
        const m = this.members[mIdx];
        if (busySet.has(m)) {
          if (m.setWandsVisible) m.setWandsVisible(false);
          if (m.updateAnim) m.updateAnim(dt);
          continue;
        }
        const desiredYaw = Math.atan2(heliPos.x - m.position.x, heliPos.z - m.position.z);
        m.root.rotation.y = lerpAngleShort(m.root.rotation.y, desiredYaw, 1 - Math.exp(-7 * dt));
        const isForeman = mIdx === 2;
        const heliDistM = Math.hypot(heliPos.x - m.position.x, heliPos.z - m.position.z);
        const heliAltM = heliPos.y - m.position.y;
        const underWash = heliDistM < 10.5 && heliAltM < 13.0 && heliAltM > 1.2;
        const marshalling = isForeman && this.cheerTimer <= 0 && distHeliToTruck < 52 && distHeliToTruck > 8;

        if (m.setWandsVisible) m.setWandsVisible(marshalling || (isForeman && this.cheerTimer > 0));

        if (m.isSkinned) {
          if (this.cheerTimer > 0) {
            m.playAnim('Cheer', { fade: 0.14, timeScale: 1.15 });
          } else if (underWash) {
            m.playAnim('Duck', { fade: 0.2, timeScale: 1.0 });
          } else if (marshalling) {
            m.playAnim('Wave', { fade: 0.2, timeScale: 1.18 });
          } else {
            m.playAnim('Idle', { fade: 0.28, timeScale: 1.0 });
          }
          m.updateAnim(dt);
        } else {
          m.leftLeg.rotation.x = 0;
          m.rightLeg.rotation.x = 0;
          if (this.cheerTimer > 0) {
            m.leftArm.rotation.x = -Math.PI * 0.88;
            m.rightArm.rotation.x = -Math.PI * 0.88;
            m.leftArm.rotation.z = 0.25 + Math.sin(timeSec * 12) * 0.25;
            m.rightArm.rotation.z = -0.25 - Math.sin(timeSec * 12) * 0.25;
          } else {
            m.leftArm.rotation.x = -0.1;
            m.rightArm.rotation.x = -0.1;
            m.leftArm.rotation.z = 0.08;
            m.rightArm.rotation.z = -0.08;
          }
        }
      }
    }
  }

  class World {
    constructor(scene, deferredBuild = false) {
      NIGHT_LIGHTS.workerFlares = [];
      NIGHT_LIGHTS.workerAnchors = [];
      NIGHT_LIGHTS.vehicleFlares = [];
      NIGHT_LIGHTS.truckSpots = [];

      this.scene = scene;
      this.mapGroup = new THREE.Group();
      this.mapGroup.name = 'proceduralMapGroup';
      this.scene.add(this.mapGroup);
      this.mapState = MAP_STATE;
      this.snowParticles = null;
      this.sunLight = null;
      this.hemiLight = null;
      this.fillLight = null;
      this.skyDome = null;
      this.skyUniforms = null;
      this.lowLightFactor = 1.0;
      this.overtimeNightMode = false;
      this.dayProgress = 0.0;
      this.riverWaterTex = null;
      this.riverWaterMat = null;
      this.waterMaterials = [];
      this.mapObstacles = [];

      this.trees = [];
      this.fallingTrees = [];
      this.forestGrid = new Map();
      this._clearableInstances = [];
      this._areaClearedHidden = [];
      this._areaClearedForest = [];
      this.forestPackMeshes = [];
      this.forestUndergrowth = { bushes: [], flowers: [], grass: [], mushrooms: [], stones: [], stumps: [], logs: [] };
      this.wildfireMode = false;
      this.wildfireLake = null;
      this.wildfireStructures = [];
      this.fireTrees = [];
      this.fireTreeGrid = new Map();
      this.wildfireWind = { dirX: 1, dirZ: 0, angleRad: 0, deg: 90, speedKt: 10 };
      this.wildfireState = null;
      this.orchardTrunkInst = null;
      this.orchardSpruceInst = null;
      this.orchardBlueInst = null;

      this.stumps = [];
      this.harvestHistory = [];
      this._replayHarvestCount = -1;
      if (this.clearDeliveredVisuals) this.clearDeliveredVisuals();
      this.obstacles = [];
      this.targetRing = null;
      this.targetDiamond = null;
      this.truckTargetGroup = null;
      this.deliveredStackGroup = new THREE.Group();
      this.deliveredCount = 0;

      this.motesParticles = null;
      this.burstPool = [];
      this.washPool = [];
      this.dustPool = [];
      this.explosionPool = [];
      this.fuelCostPool = [];
      this.explosionFlashLight = null;
      this.explosionFlashLife = 0;
      this.explosionFlashMax = 0.75;
      this.nearestWorkerSpot = null;
      this.nearestUtvSpot = null;
      this.pickerTeams = [];
      this.truckCrew = null;

      if (!deferredBuild) {
        this._buildAllSync();
      }
    }

    _buildAllSync() {
      this._buildGoldenHourSky();
      this._buildDistantMountains();
      this._buildTerrain();
      this._buildOrchardPonds();
      this._buildRiver();
      this._buildHighwayAndTruck();
      this._populateOrchardTrees();
      this._buildMossyBoulders();
      this._buildDenseAutumnForest();
      this._buildWinterSnow();
      this._buildTargetMarkers();
      this._buildGoldenMotes();
      this._initPooledEffects();
      this._initCrews();
      if (window.applyGlobalCelShading) {
        window.applyGlobalCelShading(this.scene, { outlineWidth: 0.0085, addCreases: false, minOutlineRad: 0.28, isBg: true });
      }
      // Cull distant shadow-casting meshes outside the 480m sun shadow frustum to slash shadow-pass draw calls!
      const _shWp = new THREE.Vector3();
      this.scene.traverse((o) => {
        if (o.isMesh && o.castShadow && !o.isInstancedMesh) {
          o.getWorldPosition(_shWp);
          if (Math.hypot(_shWp.x - 240, _shWp.z) > 460) {
            o.castShadow = false;
          }
        }
      });
    }

    async buildAsync(onProgress) {
      const yieldFrame = () => new Promise((r) => setTimeout(r, 12));
      const report = async (pct, msg) => {
        if (onProgress) onProgress(pct, msg);
        await yieldFrame();
      };

      await report(10, 'Sculpting Cascade sky & mountain peaks...');
      this._buildGoldenHourSky();
      this._buildDistantMountains();

      await report(26, 'Generating Oregon valley terrain & flowing river...');
      this._buildTerrain();
      this._buildOrchardPonds();
      this._buildRiver();

      await report(40, 'Loading cel-shaded traffic, UTV & farm animal models...');
      const _withTimeout = (p, ms = 5000) => Promise.race([
        Promise.resolve(p).catch(() => {}),
        new Promise((r) => setTimeout(r, ms))
      ]);
      await Promise.all([
        _withTimeout(this._loadTrafficPack(), 5000),
        _withTimeout(this._loadCrewUtv(), 5000),
        _withTimeout(this._loadCrewModels(), 5000),
        _withTimeout(this._loadFarmAnimals(), 5000)
      ]);

      await report(46, 'Staging 18-wheeler, mobile refueling rig & barn...');
      this._buildHighwayAndTruck();
      this._buildHighwayRoadSurface();
      this._buildRanchAndBuildings();
      this._buildRiverDockAndBridgeTruss();
      this._buildGroundClutterAndSigns();
      this._buildWoodlandSettlements();
      this._buildFarmlandAndTractors();
      this._buildAtmosphericLife();
      this._buildHighwayTraffic();

      await report(62, 'Planting organic Christmas tree farm blocks...');
      this._populateOrchardTrees();
      this._buildMossyBoulders();

      await report(74, 'Loading low-poly forest pack assets...');
      await this._loadForestPack();

      await report(78, 'Growing surrounding seasonal forest...');
      this._buildDenseAutumnForest();
      this._buildWinterSnow();
      this._buildTargetMarkers();
      this._buildGoldenMotes();
      this._initPooledEffects();
      this._initCrews();
      if (window.applyGlobalCelShading) {
        window.applyGlobalCelShading(this.scene, { outlineWidth: 0.0085, addCreases: false, minOutlineRad: 0.28, isBg: true });
      }
      // Cull distant shadow-casting meshes outside the 480m sun shadow frustum to slash shadow-pass draw calls!
      const _shWp = new THREE.Vector3();
      this.scene.traverse((o) => {
        if (o.isMesh && o.castShadow && !o.isInstancedMesh) {
          o.getWorldPosition(_shWp);
          if (Math.hypot(_shWp.x - 240, _shWp.z) > 460) {
            o.castShadow = false;
          }
        }
      });
      this._batchScenery(true);
    }

    _batchScenery(withYard) {
      if (window.HHDress) window.HHDress.run(this); // yards, props, farm trees and window glass: looks only
      const groups = this.mapGroup.children.filter((o) => o.type === 'Group');
      if (withYard) for (const o of this.scene.children) if (o.userData._hhStatic) groups.push(o);
      if (withYard && this.pickerTeams) for (const t of this.pickerTeams) if (t.utvGroup && !t.utv) groups.push(t.utvGroup); // the new ones are already one piece, with doors and wheels that move
      window.HHLook.batchStatic(groups, [this], [this.deliveredStackGroup]);
    }

    _initCrews() {
      // 5 Field Picker Teams with Side-by-Side UTVs covering the full 5x orchard (near, mid, far back & wings!)
      this.pickerTeams = [
        new PickerTeam(this.scene, this, 0, 0xea580c, 0xf97316), // Blaze Orange UTV
        new PickerTeam(this.scene, this, 1, 0xd97706, 0xfacc15), // Safety Yellow UTV
        new PickerTeam(this.scene, this, 2, 0xb91c1c, 0xf8fafc), // Crimson Red UTV
        new PickerTeam(this.scene, this, 3, 0x0d9488, 0x5eead4), // Pacific Teal UTV
        new PickerTeam(this.scene, this, 4, 0x2563eb, 0x93c5fd)  // Cascade Blue UTV
      ];
      this.truckCrew = new TruckCrew(this.scene, this);
    }

    _initPooledEffects() {
      // 1. Pre-allocated explosion PointLight (permanently in scene -> ZERO shader recompiles on crash!)
      this.explosionFlashLight = new THREE.PointLight(0xff7b00, 0, 95);
      this.explosionFlashLight.position.set(0, -50, 0);
      this.scene.add(this.explosionFlashLight);

      // 2. Smart Pooled Nearest-Worker Headlamp SpotLight (replaces 4 separate SpotLights!)
      this.nearestWorkerSpot = new THREE.SpotLight(0xe6f3ff, 0, 24, Math.PI / 3.6, 0.92, 1.6);
      const nwTarget = new THREE.Object3D();
      this.scene.add(this.nearestWorkerSpot, nwTarget);
      this.nearestWorkerSpot.target = nwTarget;

      // 3. Smart Pooled Nearest-UTV Headlight SpotLight (replaces 3 separate SpotLights!)
      this.nearestUtvSpot = new THREE.SpotLight(0xffeec8, 0, 38, Math.PI / 3.4, 0.92, 1.55);
      const nuTarget = new THREE.Object3D();
      this.scene.add(this.nearestUtvSpot, nuTarget);
      this.nearestUtvSpot.target = nuTarget;

      // 4. Zero-GC Pre-Allocated Particle Pools (shared geometries, ZERO runtime new Mesh / dispose!)
      const burstGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
      for (let i = 0; i < 64; i++) {
        const m = new THREE.Mesh(burstGeo, new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
        m.visible = false;
        this.scene.add(m);
        this.burstPool.push({ mesh: m, vel: new THREE.Vector3(), life: 0, active: false });
      }

      // Zero-GC Floating "-$3" Fuel Cost Sprite Pool (rises out of fuel tank during refueling)
      const fcCanvas = document.createElement('canvas');
      fcCanvas.width = 160;
      fcCanvas.height = 96;
      const fcCtx = fcCanvas.getContext('2d');
      fcCtx.clearRect(0, 0, 160, 96);
      fcCtx.font = '900 54px "Segoe UI", Arial, sans-serif';
      fcCtx.textAlign = 'center';
      fcCtx.textBaseline = 'middle';
      fcCtx.lineWidth = 10;
      fcCtx.lineJoin = 'round';
      fcCtx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
      fcCtx.strokeText('-$3', 80, 50);
      fcCtx.fillStyle = '#f87171';
      fcCtx.fillText('-$3', 80, 50);
      const fcTex = new THREE.CanvasTexture(fcCanvas);
      fcTex.needsUpdate = true;
      for (let i = 0; i < 16; i++) {
        const sp = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: fcTex,
            transparent: true,
            opacity: 1,
            depthTest: true,
            depthWrite: false
          })
        );
        sp.scale.set(0.95, 0.57, 1);
        sp.visible = false;
        this.scene.add(sp);
        this.fuelCostPool.push({
          sprite: sp,
          vel: new THREE.Vector3(),
          phase: 0,
          life: 0,
          maxLife: 1.35,
          active: false
        });
      }

      const washGeo = new THREE.SphereGeometry(0.28, 4, 4);
      for (let i = 0; i < 44; i++) {
        const m = new THREE.Mesh(
          washGeo,
          new THREE.MeshBasicMaterial({ color: 0xc2a878, transparent: true, opacity: 0.45, depthWrite: false })
        );
        m.visible = false;
        this.scene.add(m);
        this.washPool.push({ mesh: m, vel: new THREE.Vector3(), life: 0, active: false });
      }

      const dustGeo = new THREE.DodecahedronGeometry(0.42, 0);
      for (let i = 0; i < 64; i++) {
        const m = new THREE.Mesh(
          dustGeo,
          new THREE.MeshLambertMaterial({ color: 0xc8a97e, transparent: true, opacity: 0.4, depthWrite: false })
        );
        m.visible = false;
        this.scene.add(m);
        this.dustPool.push({ mesh: m, vel: new THREE.Vector3(), life: 0, maxLife: 1, baseOpacity: 0.4, active: false });
      }

      const expGeo = new THREE.DodecahedronGeometry(0.8, 1);
      const fireColors = [0xfffbeb, 0xfde047, 0xf97316, 0xef4444];
      for (let i = 0; i < 48; i++) {
        const isSmoke = i >= 22;
        const m = new THREE.Mesh(
          expGeo,
          new THREE.MeshBasicMaterial({
            color: isSmoke ? (i % 2 === 0 ? 0x1e293b : 0x334155) : fireColors[i % fireColors.length],
            transparent: true,
            opacity: 0.85,
            depthWrite: false
          })
        );
        m.visible = false;
        this.scene.add(m);
        this.explosionPool.push({
          mesh: m,
          vel: new THREE.Vector3(),
          life: 0,
          maxLife: 1,
          grow: 4,
          isSmoke,
          active: false
        });
      }
    }

    _buildGoldenHourSky() {
      this.scene.fog = new THREE.FogExp2(0xd9a477, 0.00028);

      // High-res 2048x1024 painted golden-hour Pacific Northwest skybox with sunlit clouds
      const skyCanvas = document.createElement('canvas');
      skyCanvas.width = 2048;
      skyCanvas.height = 1024;
      const sctx = skyCanvas.getContext('2d');

      const skyGrad = sctx.createLinearGradient(0, 0, 0, 1024);
      skyGrad.addColorStop(0.0, '#132744');   // deep zenith navy
      skyGrad.addColorStop(0.22, '#27496d');  // crisp autumn blue
      skyGrad.addColorStop(0.38, '#6a7f99');  // soft slate-lavender transition
      skyGrad.addColorStop(0.455, '#dc8a58'); // warm coral-amber
      skyGrad.addColorStop(0.495, '#f9c784'); // glowing golden horizon
      skyGrad.addColorStop(0.525, '#c99364'); // valley haze band
      skyGrad.addColorStop(0.60, '#5a4630');  // earth reflection bounce
      skyGrad.addColorStop(1.0, '#2a2117');
      sctx.fillStyle = skyGrad;
      sctx.fillRect(0, 0, 2048, 1024);

      // Radiant golden sun glow & halo positioned to match directional sun (NE-E low)
      const sunX = 1480;
      const sunY = 472;
      const halo = sctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 340);
      halo.addColorStop(0.0, 'rgba(255, 252, 232, 1.0)');
      halo.addColorStop(0.12, 'rgba(255, 232, 175, 0.92)');
      halo.addColorStop(0.38, 'rgba(252, 178, 104, 0.45)');
      halo.addColorStop(0.75, 'rgba(220, 130, 80, 0.14)');
      halo.addColorStop(1.0, 'rgba(220, 130, 80, 0.0)');
      sctx.fillStyle = halo;
      sctx.fillRect(sunX - 360, sunY - 360, 720, 720);

      // Layered high-altitude cirrus & sunset-lit cumulus cloud banks
      for (let i = 0; i < 65; i++) {
        const cx = Math.random() * 2048;
        const cy = 220 + Math.random() * 235;
        const rx = 70 + Math.random() * 190;
        const ry = 10 + Math.random() * 24;
        const distSun = Math.hypot(cx - sunX, cy - sunY);
        const warm = Math.max(0, 1 - distSun / 620);

        // Cloud upper shaded body
        const topGrad = sctx.createRadialGradient(cx, cy - ry * 0.25, rx * 0.1, cx, cy, rx);
        topGrad.addColorStop(0, `rgba(${Math.round(170 + warm * 80)}, ${Math.round(135 + warm * 75)}, ${Math.round(140 + warm * 40)}, 0.42)`);
        topGrad.addColorStop(1, 'rgba(150, 120, 130, 0)');
        sctx.fillStyle = topGrad;
        sctx.beginPath();
        sctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        sctx.fill();

        // Warm golden sunlit cloud underside
        const underGrad = sctx.createRadialGradient(cx, cy + ry * 0.35, rx * 0.08, cx, cy + ry * 0.2, rx * 0.85);
        underGrad.addColorStop(0, `rgba(255, ${Math.round(195 + warm * 45)}, ${Math.round(120 + warm * 60)}, ${0.26 + warm * 0.35})`);
        underGrad.addColorStop(1, 'rgba(255, 180, 110, 0)');
        sctx.fillStyle = underGrad;
        sctx.beginPath();
        sctx.ellipse(cx, cy + ry * 0.35, rx * 0.85, ry * 0.55, 0, 0, Math.PI * 2);
        sctx.fill();
      }

      const envTex = new THREE.CanvasTexture(skyCanvas);
      envTex.mapping = THREE.EquirectangularReflectionMapping;
      envTex.encoding = THREE.sRGBEncoding;
      this.scene.environment = envTex;

      // Real-Time Dynamic GLSL Day/Night Atmospheric Sky Dome with Crisp 2-Tone Ghibli Painted Clouds!
      this.skyUniforms = {
        uZenithColor: { value: new THREE.Color(0x0b1630) },
        uMidSkyColor: { value: new THREE.Color(0x28365e) },
        uHorizonColor: { value: new THREE.Color(0xe57c55) },
        uGroundColor: { value: new THREE.Color(0x1f1916) },
        uSunDir: { value: new THREE.Vector3(0.95, 0.06, -0.3).normalize() },
        uSunColor: { value: new THREE.Color(0xff9c5b) },
        uStarOpacity: { value: 0.75 },
        uTime: { value: 0.0 },
        uDet: { value: getPainterlyDetailTex() },
        uCloudLight: { value: 1.0 },
        uCloud: { value: window.HHLook.getCloudTex() }
      };

      const skyMat = new THREE.ShaderMaterial({
        uniforms: this.skyUniforms,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        vertexShader: `
          varying vec3 vWorldDir;
          void main() {
            vec4 worldPos = modelMatrix * vec4(position, 1.0);
            vWorldDir = normalize(position);
            gl_Position = projectionMatrix * viewMatrix * worldPos;
          }
        `,
        fragmentShader: `
          uniform vec3 uZenithColor;
          uniform vec3 uMidSkyColor;
          uniform vec3 uHorizonColor;
          uniform vec3 uGroundColor;
          uniform vec3 uSunDir;
          uniform vec3 uSunColor;
          uniform float uStarOpacity;
          uniform float uTime;
          uniform sampler2D uDet;
          uniform sampler2D uCloud;
          uniform float uCloudLight;
          varying vec3 vWorldDir;

          float hash21(vec2 p) {
            p = fract(p * vec2(123.34, 456.21));
            p += dot(p, p + 45.32);
            return fract(p.x * p.y);
          }

          void main() {
            vec3 dir = normalize(vWorldDir);
            float h = dir.y;
            vec3 sunD = normalize(uSunDir);

            // Smooth vertical atmospheric sky gradient (vibrant cel zenith -> luminous horizon!)
            vec3 col;
            if (h >= 0.0) {
              float midT = smoothstep(0.0, 0.24, pow(max(h, 0.0), 0.82));
              float zenT = smoothstep(0.16, 0.82, h);
              col = mix(uHorizonColor, uMidSkyColor, midT);
              col = mix(col, uZenithColor, zenT);
            } else {
              col = mix(uHorizonColor, uGroundColor, smoothstep(0.0, -0.25, h));
            }

            // Moving Solar Disc + Atmospheric Mie Scattering Halo
            float sunDot = max(0.0, dot(dir, sunD));
            float sunAbove = smoothstep(-0.06, 0.04, sunD.y);
            float sunHalo = pow(sunDot, 10.0) * 0.34 + pow(sunDot, 80.0) * 0.55;
            float sunDisc = smoothstep(0.9992, 0.9996, sunDot) * 2.0;
            col += uSunColor * (sunHalo * (0.35 + sunAbove * 0.65) + sunDisc * sunAbove);

            float cloudA = 0.0;
            // Painted cumulus: real cloud shapes, lit from the sun in flat tones with a violet underside
            if (h > 0.0) {
              vec2 cuv = vec2(atan(dir.z, dir.x) * 0.15915494 + uTime * 0.00012, asin(clamp(h, 0.0, 1.0)) * 0.98);
              if (cuv.y < 0.985) {
                cloudA = smoothstep(0.35, 0.75, texture2D(uCloud, cuv).a);
                vec4 cl = texture2D(uCloud, cuv);
                vec2 cn = cl.rg * 2.0 - 1.0;
                vec3 east = normalize(vec3(-dir.z, 0.0, dir.x) + 1e-5);
                float side = dot(sunD, east), up = clamp(sunD.y * 1.5 + 0.35, 0.0, 1.0);
                float cz = sqrt(max(0.0, 1.0 - dot(cn, cn)));
                float lit = cn.x * side * 0.55 + cn.y * up * 0.95 + (cz - 0.5) * 0.45 + (cl.b - 0.5) * 0.30;
                float day = smoothstep(-0.05, 0.18, sunD.y);
                vec3 cTop = mix(uSunColor * 1.05, vec3(1.0, 0.99, 0.96), 0.30 + 0.55 * smoothstep(0.1, 0.5, sunD.y));
                vec3 cMid = mix(uHorizonColor, vec3(0.86, 0.90, 0.97), 0.45);
                vec3 cLow = mix(uMidSkyColor, uHorizonColor, 0.38) * 0.93;
                vec3 cc = mix(cLow, cMid, smoothstep(-0.16, -0.04, lit));
                cc = mix(cc, cTop, smoothstep(0.20, 0.32, lit));
                cc = mix(cLow, cc, smoothstep(0.04, 0.42, cl.b));
                cc += uSunColor * pow(sunDot, 24.0) * 0.45 * (1.0 - cl.a * 0.4);
                cc = mix(mix(uMidSkyColor, uHorizonColor, 0.10 + 0.22 * smoothstep(-0.16, 0.2, lit)) * 0.95, cc, day);
                cc *= uCloudLight * mix(vec3(0.62, 0.86, 1.35), vec3(1.0), uCloudLight);
                cc = mix(cc, uHorizonColor, (1.0 - smoothstep(0.02, 0.20, h)) * 0.55);
                col = mix(col, cc, smoothstep(0.35, 0.75, cl.a) * smoothstep(0.0, 0.03, h));
              }
            }

            // Subtle twinkling dawn & dusk stars near zenith
            if (uStarOpacity > 0.02 && h > 0.14) {
              vec2 sp = dir.xz / (h + 0.35) * 70.0;
              float sVal = hash21(floor(sp));
              if (sVal > 0.982) {
                float twinkle = 0.65 + 0.35 * sin(uTime * 3.2 + sVal * 920.0);
                float dotS = 1.0 - smoothstep(0.05, 0.05 + 0.13 * fract(sVal * 731.0), length(fract(sp) - 0.5));
                col += vec3(0.88, 0.93, 1.0) * smoothstep(0.14, 0.48, h) * uStarOpacity * twinkle * dotS * (1.0 - cloudA);
              }
            }

            gl_FragColor = vec4(col, 1.0);
          }
        `
      });

      this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(5200, 32, 20), skyMat);
      this.scene.add(this.skyDome);

      const hemi = new THREE.HemisphereLight(0xfde68a, 0x5c462e, 0.78);
      this.scene.add(hemi);
      this.hemiLight = hemi;

      const sun = new THREE.DirectionalLight(0xffb86b, 1.6);
      sun.position.set(180, 62, -110);
      sun.castShadow = true;
      sun.shadow.mapSize.width = 2048;
      sun.shadow.mapSize.height = 2048;
      sun.shadow.camera.near = 20;
      sun.shadow.camera.far = 520;
      const d = 190;
      sun.shadow.camera.left = -d;
      sun.shadow.camera.right = d;
      sun.shadow.camera.top = d;
      sun.shadow.camera.bottom = -d;
      sun.shadow.bias = -0.0004;
      this.scene.add(sun);
      this.scene.add(sun.target);
      this.sunLight = sun;

      const fill = new THREE.DirectionalLight(0x93c5fd, 0.38);
      fill.position.set(-140, 80, 110);
      this.scene.add(fill);
      this.fillLight = fill;

      // Initialize sky & lighting immediately to crisp early-morning Dawn (05:45 AM)!
      this.updateTimeOfDay(0.0, HELI_START_POS, 0.0);
    }

    /**
     * Smoothly drives the 12-minute Full Workday cycle (dayProgress 0.0 = 05:45 AM Dawn -> 1.0 = 07:45 PM Dusk):
     * - Moves the sun across the East -> South-high -> West sky arc
     * - Interpolates zenith/mid/horizon sky colors, fog, ambient hemisphere & directional shadows
     * - Automatically illuminates truck headlights, UTV headlights, and worker headlamps during Dawn & Dusk!
     */
    updateTimeOfDay(dayProgress, heliPos, timeSec) {
      this.dayProgress = THREE.MathUtils.clamp(dayProgress, 0, 1);
      const t = this.dayProgress;

      // Solar arc: 0.0 = just barely peeking over Eastern ridge (+3 deg), 0.5 = midday (+54 deg), 0.96 = Western sunset (+2 deg) -> 1.0 = Dusk (-4 deg)
      const solarAngle = t * Math.PI * 1.03 - 0.015;
      const elev = Math.sin(solarAngle) * 0.94 - 0.015;
      const horiz = Math.cos(solarAngle);
      // Sun rises East (+X, slight NE), arcs South (+Z), sets West (-X, slight NW)
      const sunDir = _TMP_SUN_DIR
        .set(horiz * 0.92, Math.sin(elev), Math.sin(solarAngle) * 0.42 - 0.16)
        .normalize();

      // Low-light darkness factor (1.0 at early dawn 05:45 AM and dusk 07:30+ PM, 0.0 during full daytime)
      const dawnFactor = 1.0 - THREE.MathUtils.smoothstep(t, 0.0, 0.21);
      const duskFactor = THREE.MathUtils.smoothstep(t, 0.79, 0.98);
      this.lowLightFactor = THREE.MathUtils.clamp(dawnFactor + duskFactor, 0, 1);

      // Keyframe atmospheric palettes across the 14-hour Pacific Northwest workday
      // Rule from cel-open-world: Shade is tinted cool blue/violet, NEVER muddy grey; fog matches horizon!
      const keys = [
        {
          t: 0.0, // 05:45 AM Early Dawn (indigo zenith, glowing peach-gold rim, cool violet shade)
          zenith: 0x0b1634,
          mid: 0x283868,
          horizon: 0xe6845e,
          fog: 0x5c4f6d,
          sunCol: 0xff9254,
          sunInt: 0.58,
          hemiSky: 0x6a80b8,
          hemiGnd: 0x23243b,
          hemiInt: 0.50,
          fillCol: 0x5d7ac4,
          fillInt: 0.30,
          stars: 0.78
        },
        {
          t: 0.12, // 07:25 AM Crisp Morning Golden Hour (warm gold sun, cool blue-slate shadows)
          zenith: 0x1d4a7c,
          mid: 0x5886b4,
          horizon: 0xf4cfa2,
          fog: 0xd4ccb8,
          sunCol: 0xffd599,
          sunInt: 1.58,
          hemiSky: 0xd8ecff,
          hemiGnd: 0x435472,
          hemiInt: 0.76,
          fillCol: 0x8bb6f2,
          fillInt: 0.42,
          stars: 0.08
        },
        {
          t: 0.3, // 10:00 AM Crisp Autumn Morning (vivid sky blue, warm sun, cool azure shadows)
          zenith: 0x1d5b9e,
          mid: 0x5fa2df,
          horizon: 0xd4e7f4,
          fog: 0x9dc3e2,
          sunCol: 0xfff3d4,
          sunInt: 1.88,
          hemiSky: 0xc4e6ff,
          hemiGnd: 0x455a78,
          hemiInt: 0.84,
          fillCol: 0x9bc6fc,
          fillInt: 0.48,
          stars: 0.0
        },
        {
          t: 0.52, // 01:00 PM Clear Bright Midday (high crisp sunlight, cool blue-slate shadow bounce)
          zenith: 0x19569c,
          mid: 0x5498db,
          horizon: 0xd2e8f7,
          fog: 0x9cc4e6,
          sunCol: 0xfff9ea,
          sunInt: 1.98,
          hemiSky: 0xd8f0ff,
          hemiGnd: 0x485e7c,
          hemiInt: 0.88,
          fillCol: 0xa5d0ff,
          fillInt: 0.50,
          stars: 0.0
        },
        {
          t: 0.78, // 04:45 PM Afternoon Golden Hour (rich amber sun, lush violet-indigo shadows!)
          zenith: 0x1e3668,
          mid: 0x5c6d9c,
          horizon: 0xf7b676,
          fog: 0xdfa67e,
          sunCol: 0xffb35c,
          sunInt: 1.72,
          hemiSky: 0xffe0ad,
          hemiGnd: 0x433d62,
          hemiInt: 0.76,
          fillCol: 0x8492d6,
          fillInt: 0.44,
          stars: 0.04
        },
        {
          t: 0.92, // 06:40 PM Deep Fiery Sunset (tangerine horizon, deep royal-violet shade)
          zenith: 0x132048,
          mid: 0x44396b,
          horizon: 0xf0754a,
          fog: 0x8f5b64,
          sunCol: 0xff743f,
          sunInt: 0.82,
          hemiSky: 0xe39278,
          hemiGnd: 0x2c2445,
          hemiInt: 0.54,
          fillCol: 0x6f7cc2,
          fillInt: 0.34,
          stars: 0.48
        },
        {
          t: 1.0, // 07:45 PM Twilight Dusk (End of Workday!)
          zenith: 0x070e24,
          mid: 0x182346,
          horizon: 0x7e424c,
          fog: 0x2a273c,
          sunCol: 0xc25444,
          sunInt: 0.24,
          hemiSky: 0x425382,
          hemiGnd: 0x16182c,
          hemiInt: 0.40,
          fillCol: 0x3c528c,
          fillInt: 0.24,
          stars: 0.92
        }
      ];

      let k0 = keys[0];
      let k1 = keys[keys.length - 1];
      for (let i = 0; i < keys.length - 1; i++) {
        if (t >= keys[i].t && t <= keys[i + 1].t) {
          k0 = keys[i];
          k1 = keys[i + 1];
          break;
        }
      }
      const span = Math.max(0.0001, k1.t - k0.t);
      const a = THREE.MathUtils.smoothstep((t - k0.t) / span, 0, 1);

      const lerpCol = (cA, cB, out) => out.setHex(cA).lerp(_TMP_COL.setHex(cB), a);

      if (this.skyUniforms) this.skyUniforms.uCloudLight.value = this.stormMode ? 0.16 : 1.0;
      if (this.stormMode) {
        // Midnight Blizzard Storm Override: pitch-dark overcast night sky, dim cold moonlight,
        // full lowLightFactor (heli searchlight + nav lights + truck headlights ON!), and thick storm haze!
        this.lowLightFactor = 1.0;
        const gInt = THREE.MathUtils.clamp(this.stormGustIntensity || 0, 0, 1);

        if (this.skyUniforms) {
          this.skyUniforms.uZenithColor.value.setHex(0x03060e);
          this.skyUniforms.uMidSkyColor.value.setHex(0x09111f);
          this.skyUniforms.uHorizonColor.value.setHex(0x162438).lerp(_TMP_COL.setHex(0x23364f), gInt * 0.65);
          this.skyUniforms.uSunColor.value.setHex(0x1b2b45);
          this.skyUniforms.uSunDir.value.set(0.25, 0.35, -0.9).normalize();
          this.skyUniforms.uStarOpacity.value = 0.0;
          this.skyUniforms.uTime.value = timeSec;
        }
        if (this.skyDome && heliPos) {
          this.skyDome.position.set(heliPos.x, 0, heliPos.z);
        }
        if (this.scene.fog) {
          // Dense cold night-blizzard haze that obscures vision and thickens further during gusts
          this.scene.fog.color.setHex(0x121e30).lerp(_TMP_COL.setHex(0x22334a), gInt * 0.72);
          this.scene.fog.density = 0.0054 + gInt * 0.0022;
        }
        if (this.hemiLight) {
          this.hemiLight.color.setHex(0x2d4366);
          this.hemiLight.groundColor.setHex(0x080d16);
          this.hemiLight.intensity = 0.36;
        }
        if (this.fillLight) {
          this.fillLight.color.setHex(0x253a5c);
          this.fillLight.intensity = 0.16;
        }
        if (this.sunLight && heliPos) {
          this.sunLight.color.setHex(0x6e8fb8);
          this.sunLight.intensity = 0.24;
          this.sunLight.position.set(heliPos.x + 80, 130, heliPos.z - 160);
          this.sunLight.target.position.set(heliPos.x, 0, heliPos.z);
          this.sunLight.target.updateMatrixWorld();
        }
      } else if (this.overtimeNightMode) {
        // Clear Starry Night Overtime Override: crisp moonlight, full stars,
        // full lowLightFactor (searchlight, nav lights, crew headlamps & truck floods ON!)
        this.lowLightFactor = 1.0;
        if (this.skyUniforms) {
          this.skyUniforms.uZenithColor.value.setHex(0x040916);
          this.skyUniforms.uMidSkyColor.value.setHex(0x0b152b);
          this.skyUniforms.uHorizonColor.value.setHex(0x162440);
          this.skyUniforms.uSunColor.value.setHex(0x8fb0e0);
          this.skyUniforms.uSunDir.value.set(0.28, 0.42, -0.86).normalize();
          this.skyUniforms.uStarOpacity.value = 1.0;
          this.skyUniforms.uTime.value = timeSec;
        }
        if (this.skyDome && heliPos) {
          this.skyDome.position.set(heliPos.x, 0, heliPos.z);
        }
        if (this.scene.fog) {
          this.scene.fog.color.setHex(0x0f1a2e);
          this.scene.fog.density = 0.00042;
        }
        if (this.hemiLight) {
          this.hemiLight.color.setHex(0x344b73);
          this.hemiLight.groundColor.setHex(0x0d1524);
          this.hemiLight.intensity = 0.42;
        }
        if (this.fillLight) {
          this.fillLight.color.setHex(0x2a4068);
          this.fillLight.intensity = 0.20;
        }
        if (this.sunLight && heliPos) {
          this.sunLight.color.setHex(0x93b4e8);
          this.sunLight.intensity = 0.36;
          this.sunLight.position.set(heliPos.x + 80, 140, heliPos.z - 160);
          this.sunLight.target.position.set(heliPos.x, 0, heliPos.z);
          this.sunLight.target.updateMatrixWorld();
        }
      } else {
        if (this.skyUniforms) {
          lerpCol(k0.zenith, k1.zenith, this.skyUniforms.uZenithColor.value);
          lerpCol(k0.mid, k1.mid, this.skyUniforms.uMidSkyColor.value);
          lerpCol(k0.horizon, k1.horizon, this.skyUniforms.uHorizonColor.value);
          lerpCol(k0.sunCol, k1.sunCol, this.skyUniforms.uSunColor.value);
          this.skyUniforms.uSunDir.value.copy(sunDir);
          this.skyUniforms.uStarOpacity.value = THREE.MathUtils.lerp(k0.stars, k1.stars, a);
          this.skyUniforms.uTime.value = timeSec;
        }
        if (this.skyDome && heliPos) {
          this.skyDome.position.set(heliPos.x, 0, heliPos.z);
        }
        if (this.scene.fog) {
          lerpCol(k0.fog, k1.fog, this.scene.fog.color);
          this.scene.fog.density = window.ENV.atmosphere
            ? (0.00024 + this.lowLightFactor * 0.00022)
            : (0.00026 + this.lowLightFactor * 0.00016);
        }
        if (this.hemiLight) {
          lerpCol(k0.hemiSky, k1.hemiSky, this.hemiLight.color);
          lerpCol(k0.hemiGnd, k1.hemiGnd, this.hemiLight.groundColor);
          // Cool blue/violet ambient shadow fill — low enough that direct sunlight creates crisp 3D cel pop!
          this.hemiLight.intensity = THREE.MathUtils.lerp(k0.hemiInt, k1.hemiInt, a) * 0.62;
        }
        if (this.fillLight) {
          lerpCol(k0.fillCol, k1.fillCol, this.fillLight.color);
          // Subtle sky rim only (never blasts out the shadow side of trees & hillsides!)
          this.fillLight.intensity = THREE.MathUtils.lerp(k0.fillInt, k1.fillInt, a) * 0.34;
        }
        if (this.sunLight && heliPos) {
          lerpCol(k0.sunCol, k1.sunCol, this.sunLight.color);
          // Punchy direct sunlight casting crisp shadows across meadows, roads, and trees!
          this.sunLight.intensity = THREE.MathUtils.lerp(k0.sunInt, k1.sunInt, a) * 0.78;
          // Keep shadow-casting sun direction smoothly following the moving solar arc
          const sunY = Math.max(24, sunDir.y * 260);
          this.sunLight.position.set(
            heliPos.x + sunDir.x * 240,
            sunY,
            heliPos.z + sunDir.z * 240
          );
          this.sunLight.target.position.set(heliPos.x, 0, heliPos.z);
          this.sunLight.target.updateMatrixWorld();
        }
      }

      // Sync stylized cel-shaded water shader uniforms with Time of Day & sun arc
      if (this.waterMaterials && this.waterMaterials.length > 0) {
        const sunC = this.sunLight ? this.sunLight.color : new THREE.Color(0xfff7ed);
        const horC = this.skyUniforms ? this.skyUniforms.uHorizonColor.value : new THREE.Color(0xd4e7f4);
        const topC = this.skyUniforms ? this.skyUniforms.uMidSkyColor.value : new THREE.Color(0x4b87c4);
        for (let wi = 0; wi < this.waterMaterials.length; wi++) {
          const wm = this.waterMaterials[wi];
          if (!wm || !wm.uniforms) continue;
          wm.uniforms.uTime.value = timeSec;
          wm.uniforms.uSunDir.value.copy(sunDir);
          wm.uniforms.uSunColor.value.copy(sunC);
          wm.uniforms.uHorizonColor.value.copy(horC);
          if (wm.uniforms.uSkyTopColor) wm.uniforms.uSkyTopColor.value.copy(topC);
        }
      }

      // Drive Dawn/Dusk Real Illumination: Soft-Edge Truck Headlights, Nearest UTV, & Nearest Worker Headlamp!
      const ll = this.lowLightFactor;
      if (window.HHDress) window.HHDress.U.uNight.value = ll;
      const lampsVisible = ll > 0.06;
      for (const wf of NIGHT_LIGHTS.workerFlares) {
        wf.flare.visible = lampsVisible;
        wf.flare.material.opacity = ll * 0.78;
        wf.lens.visible = lampsVisible;
      }
      for (const vf of NIGHT_LIGHTS.vehicleFlares) {
        vf.visible = lampsVisible;
        vf.material.opacity = ll * 0.78;
      }
      for (const ts of NIGHT_LIGHTS.truckSpots) {
        ts.intensity = ll * 1.9;
      }

      // Snap single pooled Worker Headlamp SpotLight to whichever worker (Fuel Tech or Field Picker) is closest to heli!
      if (this.nearestWorkerSpot) {
        if (lampsVisible && heliPos && NIGHT_LIGHTS.workerAnchors.length > 0) {
          let bestAnchor = null;
          let bestD2 = Infinity;
          for (const anc of NIGHT_LIGHTS.workerAnchors) {
            if (!anc.visible || (anc.parent && !anc.parent.visible)) continue;
            anc.getWorldPosition(_TMP_WPOS);
            const d2 = _TMP_WPOS.distanceToSquared(heliPos);
            if (d2 < bestD2) {
              bestD2 = d2;
              bestAnchor = anc;
            }
          }
          if (bestAnchor && bestD2 < 140 * 140) {
            bestAnchor.getWorldPosition(_TMP_WPOS);
            bestAnchor.getWorldQuaternion(_TMP_QUAT);
            _TMP_WDIR.set(0, -0.26, 1.0).applyQuaternion(_TMP_QUAT).normalize();
            this.nearestWorkerSpot.position.copy(_TMP_WPOS).addScaledVector(_TMP_WDIR, 0.25);
            this.nearestWorkerSpot.target.position.copy(_TMP_WPOS).addScaledVector(_TMP_WDIR, 6.5);
            this.nearestWorkerSpot.target.updateMatrixWorld();
            this.nearestWorkerSpot.intensity = ll * 2.4;
          } else {
            this.nearestWorkerSpot.intensity = 0;
          }
        } else {
          this.nearestWorkerSpot.intensity = 0;
        }
      }

      // Snap single pooled UTV Headlight SpotLight to the closest Field UTV (only when harvest props visible!)
      if (this.nearestUtvSpot) {
        if (lampsVisible && this.harvestPropsVisible !== false && heliPos && this.pickerTeams.length > 0) {
          let bestTeam = null;
          let bestD2 = Infinity;
          for (const team of this.pickerTeams) {
            const d2 = team.utvPos.distanceToSquared(heliPos);
            if (d2 < bestD2) {
              bestD2 = d2;
              bestTeam = team;
            }
          }
          if (bestTeam && bestD2 < 180 * 180) {
            const sy = Math.sin(bestTeam.utvYaw);
            const cy = Math.cos(bestTeam.utvYaw);
            this.nearestUtvSpot.position.set(
              bestTeam.utvPos.x + sy * 1.75,
              bestTeam.utvPos.y + 0.96,
              bestTeam.utvPos.z + cy * 1.75
            );
            this.nearestUtvSpot.target.position.set(
              bestTeam.utvPos.x + sy * 18.0,
              bestTeam.utvPos.y - 0.4,
              bestTeam.utvPos.z + cy * 18.0
            );
            this.nearestUtvSpot.target.updateMatrixWorld();
            this.nearestUtvSpot.intensity = ll * 2.2;
          } else {
            this.nearestUtvSpot.intensity = 0;
          }
        } else {
          this.nearestUtvSpot.intensity = 0;
        }
      }
    }

    _buildDistantMountains() {
      // 360-degree multi-layered Cascade Mountain Range + glaciated stratovolcanoes + foothill mist!
      const mtGroup = new THREE.Group();
      const centerX = 260;
      const centerZ = 0;

      // Procedural mottled evergreen-forest & alpine-stone skin texture for distant mountains
      // Neutral value (~205) so vertex colors cleanly tint lower slopes into faded dense forest
      // and upper peaks into crisp granite/slate stone faces!
      const skinCanv = document.createElement('canvas');
      skinCanv.width = 512;
      skinCanv.height = 512;
      const sCtx = skinCanv.getContext('2d');
      sCtx.fillStyle = '#cfd4d8';
      sCtx.fillRect(0, 0, 512, 512);
      // Soft organic cloud-like variation patches (broad hillside timber & rock bands)
      for (let i = 0; i < 260; i++) {
        const bx = Math.random() * 512;
        const by = Math.random() * 512;
        const br = 14 + Math.random() * 34;
        const g = sCtx.createRadialGradient(bx, by, 2, bx, by, br);
        const dark = i % 2 === 0;
        g.addColorStop(0, dark ? 'rgba(90, 108, 95, 0.26)' : 'rgba(235, 240, 236, 0.22)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        sCtx.fillStyle = g;
        sCtx.fillRect(bx - br, by - br, br * 2, br * 2);
      }
      // Fine mottled conifer-canopy / rocky-crag stippling (reads as dense distant forest on lower slopes)
      for (let i = 0; i < 11000; i++) {
        const x = Math.random() * 512;
        const y = Math.random() * 512;
        const dark = Math.random() < 0.55;
        const v = dark ? 95 + Math.floor(Math.random() * 65) : 165 + Math.floor(Math.random() * 75);
        const gBoost = dark ? 14 : 18;
        sCtx.fillStyle = `rgb(${v},${Math.min(255, v + gBoost)},${Math.max(0, v - 6)})`;
        const w = 1.6 + Math.random() * 3.0;
        const h = 2.6 + Math.random() * 5.8;
        sCtx.fillRect(x, y, w, h);
      }
      const mtnSkinTex = new THREE.CanvasTexture(skinCanv);
      mtnSkinTex.wrapS = THREE.RepeatWrapping;
      mtnSkinTex.wrapT = THREE.RepeatWrapping;
      mtnSkinTex.encoding = THREE.sRGBEncoding;

      const buildMountainRing = (innerR, outerR, maxH, segs, seed, snowLine) => {
        const geo = new THREE.RingGeometry(innerR, outerR, segs, 14);
        geo.rotateX(-Math.PI / 2);
        const pos = geo.attributes.position;
        const uvs = geo.attributes.uv;
        const colors = new Float32Array(pos.count * 3);

        const colForestDeep = new THREE.Color(0x0b3018);  // deep evergreen conifer carpet (cuts cleanly through haze!)
        const colForestMid = new THREE.Color(0x1b4d28);   // lush mid-slope Cascade pine forest
        const colTreeline = new THREE.Color(0x2f5136);    // ragged high-altitude alpine treeline
        const colStone = new THREE.Color(0x4b535d);       // bold dark alpine granite cliff face
        const colStoneLight = new THREE.Color(0x6e7884);  // sunlit slate rock ridge
        const colSnow = new THREE.Color(0xeef4fa);        // crisp summit snowcap
        const tmp = new THREE.Color();

        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const z = pos.getZ(i);
          const r = Math.hypot(x, z);
          const ang = Math.atan2(z, x);
          const radialT = THREE.MathUtils.clamp((r - innerR) / (outerR - innerR), 0, 1);
          const arch = Math.pow(Math.sin(radialT * Math.PI), 0.85);

          // Clean tiled polar UVs so the mottled forest/stone skin wraps evenly around the range
          if (uvs) {
            uvs.setXY(i, ((ang + Math.PI) / (Math.PI * 2)) * 28.0, radialT * 5.0);
          }

          // Multi-octave ridged alpine noise for sharp realistic crests & carved glacier bowls
          const n1 = 1 - Math.abs(Math.sin(ang * 5 + seed));
          const n2 = 1 - Math.abs(Math.cos(ang * 11 - seed * 1.7 + radialT * 2.4));
          const n3 = Math.sin(ang * 23 + r * 0.018) * 0.5 + 0.5;
          const n4 = Math.cos(ang * 39 - seed * 0.8 + radialT * 5.0) * 0.5 + 0.5;
          const ridge = 0.28 + n1 * 0.34 + n2 * 0.24 + n3 * 0.14 + n4 * 0.08;

          const h = Math.max(-12, arch * maxH * ridge - 12);
          pos.setY(i, h);

          // Organic jagged treeline: dense faded forest covers the lower ~60-66% of the mountain slopes,
          // creeping higher up sheltered gullies (n3) while leaving upper peaks as crisp alpine stone!
          const localPeakH = Math.max(180, maxH * (0.48 + n1 * 0.30 + n2 * 0.18));
          const hNorm = THREE.MathUtils.clamp(h / localPeakH, 0, 1.35);
          const treelineNorm = 0.58 + (n3 - 0.5) * 0.16 + Math.sin(ang * 17 + seed) * 0.05;
          const localSnow = snowLine * 1.28 - n3 * 36 + Math.sin(ang * 9) * 18;

          if (h > localSnow) {
            const st = THREE.MathUtils.clamp((h - localSnow) / 65, 0, 1);
            tmp.copy(colStoneLight).lerp(colSnow, st);
          } else if (hNorm > treelineNorm + 0.12) {
            // Pure upper-peak stone faces
            const rt = THREE.MathUtils.clamp((hNorm - (treelineNorm + 0.12)) / 0.32, 0, 1);
            tmp.copy(colStone).lerp(colStoneLight, rt * 0.75 + n4 * 0.25);
          } else if (hNorm > treelineNorm - 0.06) {
            // Organic jagged treeline transition from faded conifers to rocky crags
            const tt = THREE.MathUtils.clamp((hNorm - (treelineNorm - 0.06)) / 0.18, 0, 1);
            tmp.copy(colTreeline).lerp(colStone, tt);
          } else {
            // Dense faded evergreen forest carpeting the lower & mid mountain slopes
            const ft = THREE.MathUtils.clamp(hNorm / Math.max(0.2, treelineNorm - 0.06), 0, 1);
            tmp.copy(colForestDeep).lerp(colForestMid, ft * 0.78 + n4 * 0.22);
          }
          colors[i * 3] = tmp.r;
          colors[i * 3 + 1] = tmp.g;
          colors[i * 3 + 2] = tmp.b;
        }

        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geo.computeVertexNormals();
        const mat = new THREE.MeshToonMaterial({
          vertexColors: true,
          map: mtnSkinTex,
          gradientMap: getCelGradientTex()
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(centerX, 0, centerZ);
        mesh.userData._celOutlined = true;
        mesh.userData._noCelOutline = true;
        // Per cel-open-world look.md: ink fades out past 420m so distant mountains read as painterly layered alpine silhouettes, NOT black wireframes!
        return mesh;
      };

      // 3 overlapping distant Cascade elevation bands pushed far back behind the forested foothills!
      mtGroup.add(buildMountainRing(2550, 3750, 560, 140, 0.7, 420));
      mtGroup.add(buildMountainRing(3350, 4850, 960, 152, 2.3, 660));
      mtGroup.add(buildMountainRing(4300, 6200, 1520, 160, 4.9, 960));

      // Helper for iconic fluted Cascade stratovolcanoes (Mt. Hood, Mt. Jefferson, Three Sisters!)
      const buildGlaciatedPeak = (radius, height, px, py, pz, seed, snowStart) => {
        const g = new THREE.ConeGeometry(radius, height, 40, 20);
        const p = g.attributes.position;
        const uvs = g.attributes.uv;
        const cols = new Float32Array(p.count * 3);
        const colFDeep = new THREE.Color(0x0b3018);
        const colFMid = new THREE.Color(0x1b4d28);
        const colStone = new THREE.Color(0x4b535d);
        const colStoneHi = new THREE.Color(0x707a86);
        const colA = new THREE.Color(0xeef4fa);
        const tmp = new THREE.Color();

        for (let i = 0; i < p.count; i++) {
          let x = p.getX(i);
          const y = p.getY(i);
          let z = p.getZ(i);
          const ang = Math.atan2(z, x);
          const hn = (y + height * 0.5) / height;
          if (uvs) {
            uvs.setXY(i, ((ang + Math.PI) / (Math.PI * 2)) * 10.0, hn * 6.0);
          }
          // Realistic concave volcanic slope flare + asymmetric Cascade shoulder ridges & carved glacier gullies!
          const shoulder = 1.0 + Math.cos(ang * 2 + seed) * 0.24 + Math.sin(ang * 3 - seed) * 0.14;
          const gully = Math.sin(ang * 7 + seed) * 0.08 + Math.cos(ang * 13 - seed + hn * 5) * 0.05;
          const concaveFlare = 0.72 + 0.65 * Math.pow(1 - hn, 1.35);
          x *= shoulder * (1.0 + gully) * concaveFlare;
          z *= shoulder * (1.0 + gully) * concaveFlare;
          // Slightly blunt & craggy glaciated summit (eliminates artificial needle-cone tip)
          const ySculpt = hn > 0.92 ? y - (hn - 0.92) * height * 0.45 : y;
          p.setXYZ(i, x, ySculpt, z);

          // Lower ~56% of the volcano is wrapped in dense faded evergreen forest,
          // transitioning into jagged upper stone crags and high glacial snowcap!
          const treeThresh = 0.54 + gully * 0.95 + Math.sin(ang * 9 + seed) * 0.04;
          const snowThresh = Math.max(0.74, snowStart + 0.22) + gully * 0.55 - Math.cos(ang * 2 + seed) * 0.03;
          if (hn > snowThresh) {
            tmp.copy(colStoneHi).lerp(colA, THREE.MathUtils.clamp((hn - snowThresh) / 0.14, 0, 1));
          } else if (hn > treeThresh + 0.08) {
            const st = THREE.MathUtils.clamp((hn - (treeThresh + 0.08)) / Math.max(0.1, snowThresh - treeThresh), 0, 1);
            tmp.copy(colStone).lerp(colStoneHi, st);
          } else if (hn > treeThresh - 0.05) {
            const tt = THREE.MathUtils.clamp((hn - (treeThresh - 0.05)) / 0.13, 0, 1);
            tmp.copy(colFMid).lerp(colStone, tt);
          } else {
            const ft = THREE.MathUtils.clamp(hn / Math.max(0.15, treeThresh - 0.05), 0, 1);
            tmp.copy(colFDeep).lerp(colFMid, ft * 0.8 + (gully + 0.13) * 0.6);
          }
          cols[i * 3] = tmp.r;
          cols[i * 3 + 1] = tmp.g;
          cols[i * 3 + 2] = tmp.b;
        }
        g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
        g.computeVertexNormals();
        const m = new THREE.Mesh(
          g,
          new THREE.MeshToonMaterial({
            vertexColors: true,
            map: mtnSkinTex,
            gradientMap: getCelGradientTex()
          })
        );
        m.position.set(px, py, pz);
        m.userData._celOutlined = true;
        m.userData._noCelOutline = true;

        // Clean painterly glaciated peak silhouettes (no wireframe EdgesGeometry spiderwebs on distant peaks!)
        mtGroup.add(m);
      };

      // Iconic Mt. Hood (NE), Mt. Jefferson (E), and North/South Sister twin peaks (SE) towering far in the background
      buildGlaciatedPeak(1280, 1950, 4150, 740, -2350, 1.1, 0.46);
      buildGlaciatedPeak(1080, 1680, 4750, 620, 420, 2.7, 0.52);
      buildGlaciatedPeak(1020, 1540, 3850, 560, 2550, 4.2, 0.54);

      // Soft translucent drifting valley-mist / low cloud ribbons hugging the distant Cascade foothills
      const mistCanv = document.createElement('canvas');
      mistCanv.width = 256;
      mistCanv.height = 128;
      const mCtx = mistCanv.getContext('2d');
      const mGrd = mCtx.createRadialGradient(128, 64, 12, 128, 64, 124);
      mGrd.addColorStop(0, 'rgba(245, 240, 232, 0.42)');
      mGrd.addColorStop(0.55, 'rgba(235, 232, 228, 0.18)');
      mGrd.addColorStop(1, 'rgba(235, 232, 228, 0)');
      mCtx.fillStyle = mGrd;
      mCtx.fillRect(0, 0, 256, 128);
      const mistTex = new THREE.CanvasTexture(mistCanv);
      const mistMat = new THREE.SpriteMaterial({
        map: mistTex,
        transparent: true,
        opacity: 0.48,
        depthWrite: false
      });
      this.valleyMistSprites = [];
      for (let i = 0; i < 24; i++) {
        const ang = (i / 24) * Math.PI * 2;
        const rad = 2350 + (i % 3) * 340;
        const sp = new THREE.Sprite(mistMat);
        sp.position.set(centerX + Math.cos(ang) * rad, 130 + (i % 4) * 44, centerZ + Math.sin(ang) * rad);
        sp.scale.set(960 + (i % 3) * 260, 210 + (i % 2) * 75, 1);
        mtGroup.add(sp);
        this.valleyMistSprites.push({ sp, baseAng: ang, rad, speed: 0.0016 + (i % 3) * 0.0006 });
      }

      this.scene.add((this.mountainGroup = mtGroup));
    }

    _buildTerrain() {
      const size = 6800;
      const halfSize = size * 0.5;
      const segs = 340;
      const geo = new THREE.PlaneGeometry(size, size, segs, segs);
      geo.rotateX(-Math.PI / 2);
      const season = (MAP_STATE && MAP_STATE.season) || 'autumn';

      // Smooth valley-focused grid warp: ~6.0m spacing across the playable valley/ponds/roads while reaching ±3400m to Cascade peaks!
      const warpCoord = (u) => halfSize * (0.30 * u + 0.70 * u * u * u);
      const xs = new Float32Array(segs + 1);
      const zs = new Float32Array(segs + 1);
      for (let i = 0; i <= segs; i++) {
        const u = (i / segs) * 2 - 1;
        xs[i] = 260 + warpCoord(u);
        zs[i] = warpCoord(u);
      }
      const stride = segs + 1;
      const posInit = geo.attributes.position;
      for (let iz = 0; iz <= segs; iz++) {
        const wz = zs[iz];
        const rowOff = iz * stride;
        for (let ix = 0; ix <= segs; ix++) {
          const vi = rowOff + ix;
          posInit.setX(vi, xs[ix]);
          posInit.setZ(vi, wz);
        }
      }

      // Reuse detail texture once created so regenerating maps is instant (< 80ms)
      if (!this._terrainDetailTex) {
        const dtCanvas = document.createElement('canvas');
        dtCanvas.width = 512;
        dtCanvas.height = 512;
        const dctx = dtCanvas.getContext('2d');
        dctx.fillStyle = '#c5c0b2';
        dctx.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 220; i++) {
          const bx = Math.random() * 512;
          const by = Math.random() * 512;
          const br = 12 + Math.random() * 34;
          const g = dctx.createRadialGradient(bx, by, 2, bx, by, br);
          const dark = i % 2 === 0;
          g.addColorStop(0, dark ? 'rgba(92, 86, 68, 0.20)' : 'rgba(220, 214, 190, 0.18)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          dctx.fillStyle = g;
          dctx.fillRect(bx - br, by - br, br * 2, br * 2);
        }
        for (let i = 0; i < 12000; i++) {
          const x = Math.random() * 512;
          const y = Math.random() * 512;
          const v = 152 + Math.floor(Math.random() * 78);
          dctx.fillStyle = `rgb(${v},${v - 2},${v - 10})`;
          dctx.fillRect(x, y, 1.5 + Math.random() * 2.5, 2 + Math.random() * 5);
        }
        const detailTex = new THREE.CanvasTexture(dtCanvas);
        detailTex.wrapS = THREE.RepeatWrapping;
        detailTex.wrapT = THREE.RepeatWrapping;
        detailTex.repeat.set(220, 220);
        detailTex.encoding = THREE.sRGBEncoding;
        detailTex.anisotropy = 8;
        this._terrainDetailTex = detailTex;
      }
      const detailTex = this._terrainDetailTex;

      const pos = geo.attributes.position;
      const colors = new Float32Array(pos.count * 3);
      // Per-vertex biome weights: x = meadow/orchard grass (0..1), y = forest floor (0..1)
      const biomes = new Float32Array(pos.count * 2);

      // Season-specific cel-shaded terrain palettes (Autumn / Summer / Winter)
      const isSummer = season === 'summer';
      const isWinter = season === 'winter';
      const colGrass = new THREE.Color(isWinter ? 0xdce7f2 : isSummer ? 0x6ba644 : 0x729642);
      const colMoss = new THREE.Color(isWinter ? 0xc2d5e8 : isSummer ? 0x4b7d48 : 0x527848);
      const colDry = new THREE.Color(isWinter ? 0xeaf2fa : isSummer ? 0x8bc052 : 0x989e48);
      const colSoil = new THREE.Color(isWinter ? 0xaab9c8 : isSummer ? 0x5d4c34 : 0x634d34);
      const colDirtRoad = new THREE.Color(isWinter ? 0x9aa8b6 : 0x72573b);
      const colMudRut = new THREE.Color(isWinter ? 0x7d8d9e : 0x523e28);
      const colGravel = new THREE.Color(isWinter ? 0xb4c0cc : 0x7e7870);
      const colRiverBank = new THREE.Color(isWinter ? 0xc5d4e2 : 0x86693f);
      const colForestFloor = new THREE.Color(isWinter ? 0xc0d2e2 : isSummer ? 0x35542b : 0x4b3f27);
      const colFoothillPine = new THREE.Color(isWinter ? 0x9fb6cb : 0x26412b); // lush evergreen slope carpet matching mountain timberline
      const colAlpineScree = new THREE.Color(isWinter ? 0xcbd8e6 : 0x4d535c);
      const colFarmAccess = new THREE.Color(isWinter ? 0xaab7c4 : 0x8d7556);
      const colCornSoil = new THREE.Color(isWinter ? 0xb8c6d4 : 0x544128);
      const colCornA = new THREE.Color(isWinter ? 0xd3dfe9 : isSummer ? 0x488c32 : 0xc09e3e);
      const colCornB = new THREE.Color(isWinter ? 0xc6d5e3 : isSummer ? 0x5ba03a : 0xa48e3b);
      const colSoyA = new THREE.Color(isWinter ? 0xc9d7e4 : isSummer ? 0x64aa38 : 0x78963c);
      const colSoyB = new THREE.Color(isWinter ? 0xbfd0df : isSummer ? 0x82bc44 : 0xa4aa46);
      const tmpCol = new THREE.Color();

      const ys = new Float32Array(pos.count);
      const crops = new Float32Array(pos.count); // 1 = planted field, which keeps its own row colours
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const y = getTerrainHeight(x, z);
        pos.setY(i, y);
        ys[i] = y;

        const roadXHere = getRoadX(z);
        const distRoad = Math.abs(x - roadXHere);
        const distRiver = Math.abs(z - getRiverZ(x));
        const rw = getRiverHalfWidth(x);
        const laneDist = getHarvestLaneDist(x, z);
        const inOrchard = isInsideOrchardMask(x, z, 2.0);
        const nearPond = inOrchard && isInsideOrchardPond(x, z, 3.8);
        const onFarmTrack = x > roadXHere + 6 && inOrchard && !nearPond && laneDist < 0.85;
        const onBackDirt = !inOrchard && distRoad >= 12 && isOnDirtRoad(x, z, 2.5);

        let c;
        let grassW = 0.0;
        let forestW = 0.0;
        if (distRiver < rw + 9 || nearPond) {
          c = colRiverBank;
        } else if (distRoad < 7.6) {
          c = colGravel;
        } else if (onBackDirt) {
          c = colDirtRoad;
        } else if (onFarmTrack) {
          const rutFactor = Math.sin(laneDist * 2.4) * 0.5 + 0.5;
          c = tmpCol.copy(colDirtRoad).lerp(colMudRut, rutFactor * 0.55);
          grassW = 0.15;
        } else if (inOrchard) {
          grassW = 1.0;
          const patchA = Math.sin(x * 0.045 + Math.cos(z * 0.04)) * Math.cos(z * 0.048 - x * 0.022);
          const patchB = Math.sin((x + z) * 0.088) * Math.cos((x - z) * 0.076);
          if (patchA > 0.44 && patchB > 0.12) {
            c = tmpCol.copy(colSoil).lerp(colDry, 0.55);
            grassW = 0.55;
          } else if (patchA < -0.22) {
            c = tmpCol.copy(colMoss).lerp(colGrass, 0.45);
          } else {
            c = tmpCol.copy(colGrass).lerp(colDry, Math.max(0, patchB) * 0.48);
          }
        } else if (!inOrchard && isOnFarmAccessRoad(x, z, 1.0)) {
          c = colFarmAccess;
        } else if (!inOrchard && getFarmFieldAt(x, z)) {
          grassW = 0.35;
          crops[i] = 1;
          const ff = getFarmFieldAt(x, z);
          const rowCoord = ff.rowAxis === 'z' ? x : z;
          const stripe = Math.sin(rowCoord * 0.58) * 0.5 + 0.5;
          if (ff.crop === 'corn') {
            const baseCrop = ff.shade === 0 ? colCornA : colCornB;
            tmpCol.copy(colCornSoil).lerp(baseCrop, 0.45 + stripe * 0.55);
          } else {
            const baseSoy = ff.shade === 0 ? colSoyA : colSoyB;
            tmpCol.copy(colCornSoil).lerp(baseSoy, 0.55 + stripe * 0.45);
          }
          c = tmpCol;
        } else {
          // Smoothly transition valley forest floor -> deep evergreen foothills -> alpine rock high on mountain slopes
          const distC = Math.hypot(x - 260, z);
          const foothillBlend = THREE.MathUtils.smoothstep(distC, 820, 1650);
          forestW = 1.0 - THREE.MathUtils.smoothstep(y, 120, 210);
          tmpCol.copy(colForestFloor).lerp(colFoothillPine, Math.max(foothillBlend, THREE.MathUtils.smoothstep(y, 16, 58)));
          if (y > 185) {
            tmpCol.lerp(colAlpineScree, THREE.MathUtils.smoothstep(y, 185, 290));
          }
          c = tmpCol;
        }

        const n = Math.sin(x * 0.11) * Math.cos(z * 0.13) * (isWinter ? 0.02 : 0.03);
        colors[i * 3] = THREE.MathUtils.clamp(c.r + n, 0, 1);
        colors[i * 3 + 1] = THREE.MathUtils.clamp(c.g + n, 0, 1);
        colors[i * 3 + 2] = THREE.MathUtils.clamp(c.b + n * 0.6, 0, 1);
        biomes[i * 2] = grassW;
        biomes[i * 2 + 1] = forestW;
      }

      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.setAttribute('aBiome', new THREE.BufferAttribute(biomes, 2));
      geo.setAttribute('aCrop', new THREE.BufferAttribute(crops, 1));
      geo.computeVertexNormals();
      // Save exact warped terrain grid so roads, bridges & shoreline rocks sit 100% flush with zero ground clipping!
      this._terrainGrid = { size, segs, offsetX: 260, colors, biomes, xs, zs, ys };

      // Shared live uniforms for cel-shaded grass bands, forest leaf litter & rotor-wash white wind waves!
      this._terrainUniforms = this._terrainUniforms || {
        uWashHeli: { value: new THREE.Vector3(0, 0, 0) }, // x, z, strength (0..1)
        uWashTime: { value: 0.0 },
        uSeasonMode: { value: isWinter ? 2.0 : isSummer ? 1.0 : 0.0 },
        uGrassAlpha: { value: 0.0 }
      };
      if (!this._terrainUniforms.uGrassAlpha) {
        this._terrainUniforms.uGrassAlpha = { value: 0.0 };
      }
      this._terrainUniforms.uSeasonMode.value = isWinter ? 2.0 : isSummer ? 1.0 : 0.0;

      const mat = new THREE.MeshToonMaterial({
        color: 0xffffff,
        gradientMap: getCelGradientTex(),
        vertexColors: true
      });
      const uTerr = this._terrainUniforms;
      uTerr.uDet = uTerr.uDet || { value: getPainterlyDetailTex() };
      uTerr.uDet.value = getPainterlyDetailTex();
      uTerr.uCover = uTerr.uCover || { value: getPainterlyDetailTex() };
      uTerr.uCoverOn = uTerr.uCoverOn || { value: 0.0 };
      uTerr.uPainterly = { value: window.ENV.painterlyTerrain ? 1.0 : 0.0 };
      const skyU = this.skyUniforms;
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uWashHeli = uTerr.uWashHeli;
        shader.uniforms.uWashTime = uTerr.uWashTime;
        window.HHFire.bind(shader.uniforms);
        shader.uniforms.uSeasonMode = uTerr.uSeasonMode;
        shader.uniforms.uDet = uTerr.uDet;
        shader.uniforms.uPainterly = uTerr.uPainterly;
        shader.uniforms.uCover = uTerr.uCover;
        shader.uniforms.uCoverOn = uTerr.uCoverOn;
        shader.uniforms.uT = window.HHLook.U.uT;
        shader.uniforms.uGustDir = window.HHLook.U.uGustDir;
        if (skyU) {
          shader.uniforms.uSunDirT = skyU.uSunDir;
          shader.uniforms.uSunColT = skyU.uSunColor;
        } else {
          shader.uniforms.uSunDirT = { value: new THREE.Vector3(0.7, 0.5, -0.4).normalize() };
          shader.uniforms.uSunColT = { value: new THREE.Color(0xfff0d0) };
        }

        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            `#include <common>
            attribute vec2 aBiome;
            attribute float aCrop;
            varying float vCrop;
            varying vec3 vTerrWorldPos;
            varying vec2 vTerrBiome;
            varying float vTerrViewDist;
            varying float vTerrNormY;`
          )
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            vec4 terrWp = modelMatrix * vec4(position, 1.0);
            vTerrWorldPos = terrWp.xyz;
            vTerrBiome = aBiome;
            vCrop = aCrop;
            vTerrNormY = normalize(mat3(modelMatrix) * normal).y;`
          )
          .replace(
            '#include <project_vertex>',
            `#include <project_vertex>
            vTerrViewDist = max(1.0, -mvPosition.z);`
          );

        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
            uniform vec3 uWashHeli;
            uniform float uWashTime;
            uniform float uSeasonMode;
            uniform sampler2D uDet;
            uniform float uPainterly;
            uniform sampler2D uCover;
            uniform float uCoverOn;
            ${window.HHLook.GLSL_WIND}
            ${window.HHLook.GLSL_GRASS}
            ${window.HHLook.GLSL_SOIL}
            ${window.HHFire.GLSL}
            varying float vCrop;
            uniform vec3 uSunDirT;
            uniform vec3 uSunColT;
            varying vec3 vTerrWorldPos;
            varying vec2 vTerrBiome;
            varying float vTerrViewDist;
            varying float vTerrNormY;
            vec3 hhEmb;

            float pz(float x) {
              return floor(x * 4.0 + 0.5) * 0.25;
            }
            float terrHash(vec2 p) {
              return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
            }
            float terrNoise(vec2 p) {
              vec2 i = floor(p);
              vec2 f = fract(p);
              vec2 u = f * f * (3.0 - 2.0 * f);
              return mix(
                mix(terrHash(i + vec2(0.0, 0.0)), terrHash(i + vec2(1.0, 0.0)), u.x),
                mix(terrHash(i + vec2(0.0, 1.0)), terrHash(i + vec2(1.0, 1.0)), u.x),
                u.y
              );
            }
            float terrFbm(vec2 p) {
              return terrNoise(p) * 0.58 + terrNoise(p * 2.13 + vec2(17.3, 9.1)) * 0.28 + terrNoise(p * 4.41 - vec2(5.7, 23.4)) * 0.14;
            }`
          )
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
            {
              vec2 wp = vTerrWorldPos.xz;
              float grassMask = clamp(vTerrBiome.x, 0.0, 1.0);
              float forestMask = clamp(vTerrBiome.y, 0.0, 1.0);
              float isWinterS = step(1.5, uSeasonMode);
              float isSummerS = step(0.5, uSeasonMode) * (1.0 - isWinterS);
              float nearFade = 1.0 - smoothstep(42.0, 115.0, vTerrViewDist);
              float nearDet = 1.0 - smoothstep(28.0, 95.0, vTerrViewDist);
              float medFade = 1.0 - smoothstep(140.0, 380.0, vTerrViewDist);

              // 3-scale painterly 4-channel detail texture (R=grass strokes, G=Voronoi gravel, B=cracked rock, A=macro noise)
              vec4 d1 = texture2D(uDet, wp / 3.4);
              vec4 d2 = texture2D(uDet, wp.yx / 23.0 + vec2(0.37, 0.19));
              vec4 d3 = texture2D(uDet, wp / 97.0);
              float macroP = d3.a * 0.60 + d2.a * 0.40;

              // 0. TACTILE BRUSHED DIRT, HARVEST LANES & ROAD SHOULDERS (replaces blurry smooth beige!)
              if (uPainterly > 0.5 && isWinterS < 0.5) {
                float dirtBrush = 0.76 + 0.42 * pz(mix(0.5, d1.g, nearDet * 0.85 + 0.15)) + 0.20 * (pz(d2.a) - 0.5);
                diffuseColor.rgb *= mix(1.0, dirtBrush * 0.80, 1.0 - grassMask * 0.85);
              }

              // 1. PAINTERLY 3-SCALE BRUSHED CEL MEADOW GRASS (zero aerial tiling, crisp 4-step brushwork!)
              if (grassMask > 0.05) {
                float fineGrain = terrNoise(wp * vec2(5.2, 7.8)) * 0.65 + terrNoise(wp * 13.5) * 0.35;
                float tuftEdge = (d1.a - 0.5) * 0.24 + (d2.a - 0.5) * 0.14;
                float bandVal = macroP + tuftEdge * medFade;

                float b1 = smoothstep(0.37, 0.39, bandVal);
                float b2 = smoothstep(0.58, 0.60, bandVal);

                // Large landscape-scale organic blobs (~60m-110m) so meadows never look monotone
                float bigWarm = smoothstep(0.32, 0.70, d3.a * 0.7 + terrNoise(wp * 0.013 + vec2(11.4, -7.2)) * 0.3);
                float bigCool = smoothstep(0.34, 0.72, terrNoise(wp * 0.017 + vec2(-14.3, 9.8)));
                float bigDry  = smoothstep(0.58, 0.84, terrNoise(wp * 0.011 + vec2(27.1, 18.6)));
                float pBandT  = smoothstep(0.40, 0.58, d2.a);

                // Rich sunlit Firewatch/Ghibli meadow palette (vibrant olive-green + glowing golden autumn grass, ZERO muddy khaki!)
                vec3 gMidA = mix(vec3(0.088, 0.168, 0.030), vec3(0.072, 0.195, 0.032), isSummerS);
                vec3 gMidB = mix(vec3(0.142, 0.228, 0.038), vec3(0.118, 0.258, 0.040), isSummerS);
                vec3 gTipA = mix(vec3(0.205, 0.278, 0.048), vec3(0.168, 0.315, 0.048), isSummerS);
                vec3 gTipB = mix(vec3(0.285, 0.320, 0.058), vec3(0.225, 0.355, 0.056), isSummerS);

                vec3 gMid = mix(gMidA, gMidB, pBandT);
                vec3 gLit = mix(gTipA, gTipB, pBandT);
                vec3 gWarmTint = mix(vec3(0.325, 0.275, 0.056), vec3(0.245, 0.295, 0.052), isSummerS);
                vec3 gCoolTint = mix(vec3(0.052, 0.135, 0.034), vec3(0.042, 0.155, 0.036), isSummerS);
                vec3 gDryTint  = mix(vec3(0.340, 0.240, 0.052), vec3(0.260, 0.245, 0.050), isSummerS);

                gMid = mix(gMid, gWarmTint, bigWarm * 0.48);
                gLit = mix(gLit, gWarmTint * 1.25, bigWarm * 0.44);
                gMid = mix(gMid, gCoolTint, bigCool * 0.42);
                gLit = mix(gLit, gCoolTint * 1.38, bigCool * 0.34);
                gMid = mix(gMid, gDryTint,  bigDry * 0.42);
                gLit = mix(gLit, gDryTint * 1.22, bigDry * 0.34);

                vec3 gDeep = gMid * 0.72;
                if (isWinterS > 0.5) {
                  gDeep = vec3(0.42, 0.56, 0.74);
                  gMid  = vec3(0.64, 0.76, 0.88);
                  gLit  = vec3(0.84, 0.90, 0.96);
                }
                vec3 celGrass = mix(mix(gDeep, gMid, b1), gLit, b2 * 0.68);

                // Painterly 4-step grass-fibre brushstrokes + macro mottling (cel-open-world gfx.js signature look!)
                if (uPainterly > 0.5 && isWinterS < 0.5) {
                  float brush = 0.78 + 0.38 * pz(mix(0.5, d1.r, nearDet * 0.85 + 0.15)) + 0.26 * (pz(macroP) - 0.5);
                  celGrass *= brush;
                }

                // Subtle occasional Ghibli wildflowers (lavender / buttercup / cream)
                if (nearFade > 0.02 && isWinterS < 0.5) {
                  vec2 cell = floor(wp * 0.88);
                  vec2 f = fract(wp * 0.88) - 0.5;
                  float rnd = terrHash(cell);
                  if (rnd < 0.075) {
                    vec2 off = (vec2(terrHash(cell + 11.3), terrHash(cell + 19.7)) - 0.5) * 0.55;
                    float dFl = length(f - off);
                    float petal = (1.0 - smoothstep(0.024, 0.036, dFl)) * nearFade;
                    float ring = (smoothstep(0.030, 0.038, dFl) * (1.0 - smoothstep(0.038, 0.048, dFl))) * nearFade;
                    vec3 flCol = rnd < 0.038 ? vec3(0.86, 0.62, 0.94) : (rnd < 0.06 ? vec3(0.98, 0.88, 0.42) : vec3(0.96, 0.97, 0.92));
                    celGrass = mix(celGrass, vec3(0.14, 0.20, 0.12), ring * 0.55);
                    celGrass = mix(celGrass, flCol, petal * 0.90);
                  }
                }
                // Crisp organic grass-to-dirt verge edge modulated by painterly noise
                float vergeMask = clamp(grassMask + (d1.a - 0.5) * 0.22 * grassMask * (1.0 - grassMask) * 4.0, 0.0, 1.0);
                diffuseColor.rgb = mix(diffuseColor.rgb, celGrass, vergeMask * 0.96);
              }

              // 2. CEL-SHADED FOREST FLOOR WITH BRUSHED PINE DUFF & FALLEN LEAF LITTER
              if (forestMask > 0.05) {
                float fVal = macroP + (d1.a - 0.5) * 0.18 * medFade;
                float fb1 = smoothstep(0.36, 0.39, fVal);
                float fb2 = smoothstep(0.60, 0.63, fVal);

                vec3 fDark = mix(vec3(0.036, 0.026, 0.014), vec3(0.020, 0.050, 0.018), isSummerS);
                vec3 fMid  = mix(vec3(0.084, 0.060, 0.026), vec3(0.042, 0.102, 0.028), isSummerS);
                vec3 fMoss = mix(vec3(0.064, 0.120, 0.036), vec3(0.068, 0.160, 0.038), isSummerS);
                if (isWinterS > 0.5) {
                  fDark = vec3(0.28, 0.42, 0.58);
                  fMid  = vec3(0.46, 0.60, 0.76);
                  fMoss = vec3(0.66, 0.78, 0.89);
                }
                vec3 celForest = mix(mix(fDark, fMid, fb1), fMoss, fb2);
                if (uPainterly > 0.5 && isWinterS < 0.5) {
                  celForest *= (0.76 + 0.46 * pz(mix(0.5, d1.g, nearDet * 0.8 + 0.2)));
                  // Ground forest canopy darkening at aerial distance (prevents gaps showing from above!)
                  celForest *= (1.0 - 0.28 * forestMask * smoothstep(65.0, 420.0, vTerrViewDist));
                }

                // Crisp fallen autumn leaf litter & pine duff specks with subtle cel ink borders
                if (nearFade > 0.02 && isWinterS < 0.5) {
                  vec2 lCell = floor(wp * 0.72);
                  vec2 lf = fract(wp * 0.72) - 0.5;
                  float lr = terrHash(lCell + vec2(31.7, 14.2));
                  if (lr > 0.52) {
                    vec2 loff = (vec2(terrHash(lCell + 5.2), terrHash(lCell + 13.8)) - 0.5) * 0.52;
                    vec2 q = lf - loff;
                    float ang = lr * 6.2831;
                    float ca = cos(ang), sa = sin(ang);
                    vec2 rq = vec2(ca * q.x - sa * q.y, sa * q.x + ca * q.y);
                    float dLeaf = length(rq * vec2(1.0, 1.85));
                    float leafFill = (1.0 - smoothstep(0.048, 0.062, dLeaf)) * nearFade;
                    float leafEdge = (smoothstep(0.052, 0.064, dLeaf) * (1.0 - smoothstep(0.064, 0.078, dLeaf))) * nearFade;
                    vec3 leafCol = lr > 0.84
                      ? vec3(0.58, 0.11, 0.02)
                      : (lr > 0.68 ? vec3(0.64, 0.34, 0.03) : vec3(0.26, 0.06, 0.02));
                    if (isSummerS > 0.5) {
                      leafCol = lr > 0.75 ? vec3(0.24, 0.15, 0.04) : vec3(0.11, 0.20, 0.03);
                    }
                    celForest = mix(celForest, vec3(0.01, 0.01, 0.008), leafEdge * 0.68);
                    celForest = mix(celForest, leafCol, leafFill * 0.90);
                  }
                }
                diffuseColor.rgb = mix(diffuseColor.rgb, celForest, forestMask * 0.82);
              }

              // THE GRASS: same colour function as the blades, so the ground IS grass at any height or distance.
              float hhCover = 0.0;
              if (uCoverOn > 0.5) {
                vec2 cuv = (wp - vec2(-460.0, -720.0)) / 1440.0;
                vec4 cv = texture2D(uCover, cuv);
                vec2 e = abs(cuv - 0.5);
                float inside = 1.0 - smoothstep(0.475, 0.492, max(e.x, e.y));
                float outCover = smoothstep(0.35, 0.75, max(grassMask * step(0.6, grassMask), forestMask));
                hhCover = mix(outCover, cv.b, inside);
                float hhForest = mix(forestMask, cv.a, inside);
                // ragged, hand-cut edge where grass meets dirt
                float cutN = (d1.a - 0.5) * 0.34 + (hhN(wp * 0.42) - 0.5) * 0.44 + (d2.a - 0.5) * 0.12;
                float cut = hhCover + cutN * smoothstep(0.0, 0.10, hhCover) * (1.0 - smoothstep(0.90, 1.0, hhCover));
                float edge = smoothstep(0.46, 0.52, cut);
                // bare earth: trodden ground is one honest soil colour, whatever biome sits underneath it
                float bare = inside * (1.0 - smoothstep(0.25, 0.6, vCrop));
                if (bare > 0.01 && edge < 0.99) {
                  float own = clamp(1.0 - (grassMask + forestMask) * 1.6, 0.0, 1.0);
                  vec3 earth = mix(vec3(0.205, 0.126, 0.066), vec3(0.196, 0.130, 0.072), isSummerS);
                  // keep grey gravel grey; every brown shares one earth tone
                  float grey = 1.0 - smoothstep(0.16, 0.34, (vColor.r - vColor.b) / max(vColor.r, 0.05));
                  vec3 soilB = mix(earth, pow(vColor.rgb, vec3(2.2)) * 1.22, own * mix(0.22, 1.0, grey));
                  float wet = smoothstep(-0.75, -1.15, vTerrWorldPos.y + (hhN(wp * 0.5) - 0.5) * 0.5);
                  vec3 soil = hhSoil(wp, soilB, nearDet) * mix(1.0, 0.60, wet);
                  soil *= mix(1.0, 0.70, smoothstep(0.30, 0.34, cut));   // dark lip of turned earth under the turf
                  diffuseColor.rgb = mix(diffuseColor.rgb, soil, bare);
                }
                float gust = hhGust(wp);
                vec3 gcol = hhGrass(wp, hhForest, isSummerS) * (1.0 + (gust - 0.35) * 0.20);
                float stroke = pz(d1.r) - 0.5;
                gcol *= 1.0 + stroke * 0.34 * nearDet + (pz(d2.a) - 0.5) * 0.13 * medFade;
                hhCover = edge;
                diffuseColor.rgb = mix(diffuseColor.rgb, gcol, edge);
              }

              // 2.5 STEEP-SLOPE FRACTURED ROCK CLIFFS & SCREE (linear-RGB cel rock from uDet.b!)
              if (uPainterly > 0.5) {
                float ny = clamp(vTerrNormY, 0.0, 1.0);
                float rockMask = smoothstep(0.84, 0.74, ny + (d1.a - 0.5) * 0.14);
                rockMask = max(rockMask, smoothstep(170.0, 240.0, vTerrWorldPos.y + (d2.a - 0.5) * 42.0) * 0.85);
                if (rockMask > 0.02) {
                  vec3 rockBase = mix(vec3(0.115, 0.125, 0.150), vec3(0.20, 0.205, 0.225), pz(d2.a));
                  float rockCrack = texture2D(uDet, vec2(wp.x + wp.y, vTerrWorldPos.y * 1.6) / 11.0).b;
                  rockBase *= (0.62 + 0.60 * pz(mix(rockCrack, d1.b, 0.4)));
                  if (isWinterS > 0.5) rockBase = mix(rockBase, vec3(0.55, 0.64, 0.76), 0.55);
                  vec3 screeSoil = vec3(0.12, 0.075, 0.035) * (0.76 + 0.48 * pz(d1.g));
                  float screeMask = smoothstep(0.89, 0.82, ny + (d1.a - 0.5) * 0.10) * (1.0 - rockMask);
                  if (isWinterS < 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, screeSoil, screeMask * 0.55);
                  diffuseColor.rgb = mix(diffuseColor.rgb, rockBase, rockMask);
                }
              }

              // wildfire: burnt black ground with a ragged edge, and a warm stepped glow around the flames
              hhEmb = vec3(0.0);
              if (uFireOn > 0.5) {
                vec2 fr = hhFire(wp);
                float fj = (hhN(wp * 0.55) - 0.5) * 0.34 + (hhN(wp * 1.9) - 0.5) * 0.16;
                float sc = smoothstep(0.30, 0.36, fr.y + fj);
                vec3 ash = mix(vec3(0.034, 0.029, 0.028), vec3(0.098, 0.088, 0.084), smoothstep(0.62, 0.66, hhN(wp * 0.8 + 9.0)));
                diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.80, 0.52, 0.30), smoothstep(0.10, 0.22, fr.y + fj) * (1.0 - sc));
                diffuseColor.rgb = mix(diffuseColor.rgb, ash, sc);
                float g = fr.x + fj * 0.35 + 0.05 * sin(uFT * 7.0 + wp.x * 0.3);
                hhEmb = vec3(0.62, 0.170, 0.020) * (step(0.18, g) * 0.16 + step(0.42, g) * 0.22 + step(0.68, g) * 0.30);
                hhEmb += vec3(1.1, 0.28, 0.03) * sc * step(0.35, fr.x) * smoothstep(0.885, 0.90, hhN(wp * 2.3 + floor(uFT * 1.5) * 0.02));
              }

              // 3. ULTRA-SKINNY HAIRLINE ROTOR-WASH GRASS WAVES
              float washStr = uWashHeli.z;
              float washSurface = clamp(grassMask + forestMask * 0.45, 0.0, 1.0);
              if (washStr > 0.01 && washSurface > 0.08) {
                vec2 rel = wp - uWashHeli.xy;
                float dist = length(rel);
                if (dist > 1.8 && dist < 13.5) {
                  float ang = atan(rel.y, rel.x);
                  float radialEnv = smoothstep(2.0, 4.2, dist) * (1.0 - smoothstep(8.5, 13.2, dist));
                  float wobble = (terrNoise(vec2(ang * 3.0, dist * 0.45 - uWashTime * 1.8)) - 0.5) * 0.28;
                  float ring1 = fract(dist * 0.48 - uWashTime * 2.8 + wobble);
                  float ring2 = fract(dist * 0.39 - uWashTime * 2.3 + 0.51 - wobble * 0.8);

                  float thin1 = smoothstep(0.952, 0.964, ring1) * (1.0 - smoothstep(0.968, 0.978, ring1));
                  float seg1 = smoothstep(0.28, 0.74, sin(ang * 9.0 + uWashTime * 1.9 + floor(dist * 0.48 - uWashTime * 2.8) * 2.7));
                  float thin2 = smoothstep(0.955, 0.966, ring2) * (1.0 - smoothstep(0.970, 0.980, ring2));
                  float seg2 = smoothstep(0.32, 0.78, sin(ang * 7.0 - uWashTime * 1.5 + floor(dist * 0.39 - uWashTime * 2.3) * 4.1));

                  float grassRipple = (smoothstep(0.86, 0.955, ring1) * seg1 + smoothstep(0.88, 0.958, ring2) * seg2) * radialEnv * washStr * washSurface;
                  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.15 + vec3(0.03, 0.04, 0.01), clamp(grassRipple, 0.0, 1.0) * 0.28);

                  float whiteLine = clamp(max(thin1 * seg1, thin2 * seg2), 0.0, 1.0) * radialEnv * washStr * washSurface;
                  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.96, 1.0, 0.98), whiteLine * 0.82);
                }
              }
            }`
          )
          .replace(
            '#include <fog_fragment>',
            `#ifdef USE_FOG
              #ifdef FOG_EXP2
                float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
              #else
                float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
              #endif
              vec3 vDirTerr = normalize(vTerrWorldPos - cameraPosition);
              float sunGlow = pow(max(dot(vDirTerr, normalize(uSunDirT)), 0.0), 6.0);
              vec3 sunHazeCol = mix(fogColor, uSunColT, sunGlow * 0.32);
              gl_FragColor.rgb = mix( gl_FragColor.rgb, sunHazeCol, fogFactor );
            #endif`
          );
      };
      const hhPrev = mat.onBeforeCompile;
      mat.onBeforeCompile = (sh, r) => {
        hhPrev(sh, r);
        sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += hhEmb;').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { vec2 hw = vTerrWorldPos.xz; vec2 hj = vec2(hhN(hw * 0.16) + 0.6 * hhN(hw * 0.7), hhN(hw * 0.16 + 31.0) + 0.6 * hhN(hw * 0.7 + 17.0)) - 0.8;
            normal = normalize(normal + (viewMatrix * vec4(hj.x, 0.0, hj.y, 0.0)).xyz * 0.13); }`);
      };
      mat.customProgramCacheKey = () => 'terrain_cel_painterly_v6';
      const terrain = new THREE.Mesh(geo, mat);
      terrain.receiveShadow = true;
      terrain.frustumCulled = false;
      // runs before the scene is sorted, so trees are right on the very first frame after a camera cut
      this.scene.onBeforeRender = (r, sc, cam) => {
        window.HHLook.frame(cam);
        const q = window.HHLook.quality(), k = q === 'low' ? 0.35 : q === 'medium' ? 0.65 : 1;
        if (this._grassLayers) {
          const above = cam.position.y - this.getTerrainMeshHeight(cam.position.x, cam.position.z);
          for (const g of this._grassLayers) { g.mesh.geometry.instanceCount = Math.floor(g.full * k); g.mesh.visible = above < g.f1; }
        }
        window.HHLook.shadowBudget(this, window.game && window.game.heli);
      };
      terrain.userData._noCelOutline = true;
      this.mapGroup.add(terrain);

      // 1-Draw-Call Toroidal GPU 3D Blade Grass (opaque instanced blades, exact 1:1 terrain color, zero CPU cost, real-time shadows!)
      this._celGrassCarpet = null;
      this._buildBladeGrass(season);
    }

    // Exact GPU-triangle height query on the built warped terrain mesh (prevents roads/banks from ever clipping or floating!)
    getTerrainMeshHeight(x, z) {
      const tg = this._terrainGrid;
      if (!tg || !tg.xs || !tg.zs || !tg.ys) return getTerrainHeight(x, z);
      const { segs, xs, zs, ys } = tg;
      const findIdx = (arr, val) => {
        if (val <= arr[0]) return 0;
        if (val >= arr[segs]) return segs - 1;
        let lo = 0, hi = segs;
        while (hi - lo > 1) {
          const mid = (lo + hi) >> 1;
          if (arr[mid] <= val) lo = mid;
          else hi = mid;
        }
        return lo;
      };
      const ix = findIdx(xs, x);
      const iz = findIdx(zs, z);
      const x0 = xs[ix], x1 = xs[ix + 1];
      const z0 = zs[iz], z1 = zs[iz + 1];
      const fx = THREE.MathUtils.clamp((x - x0) / (x1 - x0 || 1), 0, 1);
      const fz = THREE.MathUtils.clamp((z - z0) / (z1 - z0 || 1), 0, 1);
      const stride = segs + 1;
      const yA = ys[iz * stride + ix];
      const yB = ys[(iz + 1) * stride + ix];
      const yC = ys[(iz + 1) * stride + (ix + 1)];
      const yD = ys[iz * stride + (ix + 1)];
      // Matches Three.js PlaneGeometry diagonal split (a,b,d) and (b,c,d)!
      if (fx + fz <= 1.0) {
        return yA + fx * (yD - yA) + fz * (yB - yA);
      }
      return yC + (1.0 - fx) * (yB - yC) + (1.0 - fz) * (yD - yC);
    }

    // GPU memory the map rebuild used to leave behind
    _disposeMapExtras() {
      if (window.HHFire) window.HHFire.off();
      this.mapGroup.traverse((o) => { if (o.isInstancedMesh && o.dispose) o.dispose(); });
      for (const k of ['_grassFieldTex', '_grassCoverTex']) if (this[k]) { this[k].dispose(); this[k] = null; }
      if (this._terrainUniforms && this._terrainUniforms.uCover) this._terrainUniforms.uCover.value = getPainterlyDetailTex();
      this._grassLayers = null;
    }

    _buildBladeGrass(season) {
      if (this._terrainUniforms.uCoverOn) this._terrainUniforms.uCoverOn.value = season === 'winter' ? 0.0 : 1.0;
      if (season === 'winter') return;
      const isSummer = season === 'summer';

      // 1. Bake compact 512x512 GPU Terrain Field Texture ONCE (~20ms, covers 1440m x 1440m valley!)
      // R = exact terrain height (m), G = smooth grass cover (0..1), B = forest floor mask (0..1), A = slope ny (0..1)
      const F_N = 512;
      const F_SIZE = 1440.0;
      const F_OFF_X = 260.0;
      const F_HALF = F_SIZE * 0.5;
      const F_CELL = F_SIZE / (F_N - 1);
      const fData = new Float32Array(F_N * F_N * 4);
      const clearings = (MAP_STATE && MAP_STATE.woodlandClearings) || [];
      // heights come from the finished ground mesh: same surface the blades stand on, and far quicker to read
      for (let j = 0; j < F_N; j++) {
        for (let i = 0; i < F_N; i++) {
          const k = (j * F_N + i) * 4;
          fData[k] = this.getTerrainMeshHeight(F_OFF_X - F_HALF + i * F_CELL, -F_HALF + j * F_CELL);
        }
      }

      for (let j = 0; j < F_N; j++) {
        const wz = -F_HALF + j * F_CELL;
        for (let i = 0; i < F_N; i++) {
          const wx = F_OFF_X - F_HALF + i * F_CELL;
          const here = (j * F_N + i) * 4;
          const h = fData[here];
          const sx = (fData[i < F_N - 1 ? here + 4 : here] - h) / F_CELL;
          const sz = (fData[j < F_N - 1 ? here + F_N * 4 : here] - h) / F_CELL;
          const ny = 1.0 / Math.sqrt(1.0 + sx * sx + sz * sz);

          // Smooth exclusion masks (strictly off highway asphalt, truck gravel pads, harvest dirt lanes, ponds, river, barns & crop rows)
          const distRoad = Math.abs(wx - getRoadX(wz));
          const roadMask = THREE.MathUtils.smoothstep(distRoad, 6.2, 8.2);
          // worn yard: noisy outline, narrower across than along the road, so it never reads as a disc
          const wob = Math.sin(wx * 0.31 + wz * 0.17) * 1.5 + Math.sin(wz * 0.43 - wx * 0.12 + 1.7) * 1.3 + Math.sin((wx + wz) * 0.83) * 0.7;
          const padMask =
            THREE.MathUtils.smoothstep(Math.hypot((wx - TRUCK_POS.x) * 1.25, (wz - TRUCK_POS.z) * 0.8) + wob, 13, 20) *
            THREE.MathUtils.smoothstep(Math.hypot((wx - FUEL_TRUCK_POS.x) * 1.25, (wz - FUEL_TRUCK_POS.z) * 0.8) + wob, 13, 20) *
            THREE.MathUtils.smoothstep(Math.hypot(wx - 12, wz + 55), 11, 17) *
            THREE.MathUtils.smoothstep(Math.hypot(wx - 12, wz + 82), 9, 15) *
            THREE.MathUtils.smoothstep(Math.hypot(wx - 30, wz + 48), 8, 13);
          const distRiver = Math.abs(wz - getRiverZ(wx));
          const rw = getRiverHalfWidth(wx);
          const riverMask = THREE.MathUtils.smoothstep(distRiver + wob * 0.8, rw + 3.0, rw + 8.0);
          const inOrch = isInsideOrchardMask(wx, wz, 2.5);
          const nearPond = isInsideSettlementPond(wx, wz, 2.6);
          let pondMask = 1.0;
          for (const pd of (MAP_STATE && MAP_STATE.ponds) || []) {
            if (Math.abs(wx - pd.x) < 60 && Math.abs(wz - pd.z) < 60) pondMask = Math.min(pondMask, THREE.MathUtils.smoothstep(getOrchardPondNormDist(wx, wz, pd) + wob * 0.014, 1.08, 1.24));
          }
          const laneMask = inOrch ? THREE.MathUtils.smoothstep(getHarvestLaneDist(wx, wz), 0.75, 2.35) : 1.0;
          const backRoadMask = !inOrch && isOnDirtRoad(wx, wz, 2.2) ? 0.0 : 1.0;
          const onCrop = !inOrch && (Boolean(getFarmFieldAt(wx, wz)) || isOnFarmAccessRoad(wx, wz, 1.0));
          const inExcl = isInsideGameplayExclusion(wx, wz, 2.0);
          const slopeMask = THREE.MathUtils.smoothstep(ny, 0.74, 0.86);
          const altMask = THREE.MathUtils.smoothstep(h, -1.7, -0.7) * (1.0 - THREE.MathUtils.smoothstep(105, 145, h));

          let clearMask = 1.0;
          for (let ci = 0; ci < clearings.length; ci++) {
            const cl = clearings[ci];
            const dCl = Math.hypot(wx - cl.x, wz - cl.z);
            if (dCl < 22) {
              clearMask = Math.min(clearMask, THREE.MathUtils.smoothstep(dCl, 12, 22));
            }
          }

          let cover = (!nearPond && !onCrop && !inExcl)
            ? roadMask * padMask * riverMask * pondMask * laneMask * backRoadMask * slopeMask * altMask * clearMask
            : 0.0;
          const forestW = (!inOrch && !onCrop && distRoad > 13 && distRiver > rw + 6) ? 1.0 : 0.0;

          const idx = (j * F_N + i) * 4;
          fData[idx] = h;
          fData[idx + 1] = cover;
          fData[idx + 2] = forestW;
          fData[idx + 3] = ny;
        }
      }

      const fieldTex = new THREE.DataTexture(fData, F_N, F_N, THREE.RGBAFormat, THREE.FloatType);
      fieldTex.minFilter = THREE.NearestFilter;
      fieldTex.magFilter = THREE.NearestFilter;
      fieldTex.wrapS = THREE.ClampToEdgeWrapping;
      fieldTex.wrapT = THREE.ClampToEdgeWrapping;
      fieldTex.generateMipmaps = false;
      fieldTex.needsUpdate = true;

      // Blades stand on the DRAWN ground (the mesh), and share its normal, so both take light the same way.
      const nData = new Uint8Array(F_N * F_N * 4);
      for (let j = 0; j < F_N; j++) {
        for (let i = 0; i < F_N; i++) {
          const k = (j * F_N + i) * 4;
          const l = fData[(j * F_N + Math.max(0, i - 1)) * 4], r = fData[(j * F_N + Math.min(F_N - 1, i + 1)) * 4];
          const u = fData[(Math.max(0, j - 1) * F_N + i) * 4], d = fData[(Math.min(F_N - 1, j + 1) * F_N + i) * 4];
          const nx = (l - r) / (2 * F_CELL), nz = (u - d) / (2 * F_CELL), il = 1 / Math.hypot(nx, 1, nz);
          nData[k] = Math.round((nx * il * 0.5 + 0.5) * 255);
          nData[k + 1] = Math.round((nz * il * 0.5 + 0.5) * 255);
          nData[k + 2] = Math.round(fData[k + 1] * 255);
          nData[k + 3] = Math.round(fData[k + 2] * 255);
        }
      }
      fieldTex.needsUpdate = true;
      const coverTex = new THREE.DataTexture(nData, F_N, F_N, THREE.RGBAFormat, THREE.UnsignedByteType);
      coverTex.minFilter = THREE.LinearMipmapLinearFilter;
      coverTex.magFilter = THREE.LinearFilter;
      coverTex.generateMipmaps = true;
      coverTex.anisotropy = 4;
      coverTex.needsUpdate = true;
      const uTerr = this._terrainUniforms;
      if (uTerr.uCover) uTerr.uCover.value = coverTex;
      this._grassFieldTex = fieldTex;
      this._grassCoverTex = coverTex;
      if (window.ENV && window.ENV.bladeGrass === false) return;

      // One tuft = 4 tapered blades. Three overlapping layers: fine near, broad far.
      // Every tuft has its own fade distance, and roots are painted the exact ground colour,
      // so the layers dissolve into the ground instead of ending at a circle.
      const base = new THREE.BufferGeometry();
      const bPos = [], bNorm = [], bIdx = [];
      for (let b = 0; b < 4; b++) {
        const k = bPos.length / 3;
        [[-1, 0], [1, 0], [-0.74, 0.5], [0.74, 0.5], [0, 1]].forEach((q) => { bPos.push(q[0], q[1], b); bNorm.push(0, 1, 0); });
        bIdx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3, k + 2, k + 3, k + 4);
      }
      const gRand = makeRng(((MAP_STATE && MAP_STATE.seed) || 4219) + 8821);
      const skyU = this.skyUniforms;
      this._grassLayers = [];
      const LAYERS = [
        { tile: 104, count: 56000, h: 1.0, w: 1.0, f0: 20, f1: 50 },
        { tile: 300, count: 34000, h: 1.25, w: 2.6, f0: 70, f1: 146 },
        { tile: 860, count: 24000, h: 1.7, w: 6.5, f0: 190, f1: 420 }
      ];
      LAYERS.forEach((ly, li) => {
        const geo = new THREE.InstancedBufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
        geo.setAttribute('normal', new THREE.Float32BufferAttribute(bNorm, 3));
        geo.setIndex(bIdx);
        const ofs = new Float32Array(ly.count * 4);
        for (let i = 0; i < ofs.length; i++) ofs[i] = gRand();
        geo.setAttribute('ofs', new THREE.InstancedBufferAttribute(ofs, 4));
        geo.instanceCount = ly.count;
        const mat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: getCelGradientTex(), side: THREE.DoubleSide });
        mat.onBeforeCompile = (shader) => {
          Object.assign(shader.uniforms, {
            uFieldTex: { value: fieldTex }, uCover: { value: coverTex }, uWashHeli: uTerr.uWashHeli, uWashTime: uTerr.uWashTime,
            uSeasonMode: uTerr.uSeasonMode, uLy: { value: new THREE.Vector4(ly.tile, ly.h, ly.w, 0) }, uFd: { value: new THREE.Vector2(ly.f0, ly.f1) },
            uSunDirG: skyU ? skyU.uSunDir : { value: new THREE.Vector3(0.7, 0.5, -0.4).normalize() },
            uSunColG: skyU ? skyU.uSunColor : { value: new THREE.Color(0xfff0d0) },
            uT: window.HHLook.U.uT, uGustDir: window.HHLook.U.uGustDir
          });
          window.HHFire.bind(shader.uniforms);
          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', `#include <common>
              attribute vec4 ofs;
              uniform sampler2D uFieldTex; uniform sampler2D uCover;
              uniform vec3 uWashHeli; uniform float uWashTime; uniform float uSeasonMode;
              uniform vec4 uLy; uniform vec2 uFd;
              varying vec3 vGrassCol; varying float vGrassT; varying vec3 vGrassWp; varying vec3 vGrassN; varying float vGrassTip;
              ${window.HHLook.GLSL_WIND}
              ${window.HHLook.GLSL_GRASS}
              ${window.HHFire.GLSL}
              float fieldH(vec2 p) {
                vec2 q = clamp((p - vec2(${(F_OFF_X - F_HALF).toFixed(1)}, -${F_HALF.toFixed(1)})) / ${F_CELL.toFixed(5)}, vec2(0.0), vec2(${(F_N - 1.001).toFixed(3)}));
                vec2 i = floor(q), f = q - i; float n = ${(1 / F_N).toFixed(8)};
                float a = texture2D(uFieldTex, (i + 0.5) * n).r, b = texture2D(uFieldTex, (i + vec2(1.5, 0.5)) * n).r;
                float c = texture2D(uFieldTex, (i + vec2(0.5, 1.5)) * n).r, d = texture2D(uFieldTex, (i + 1.5) * n).r;
                return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
              }`)
            .replace('#include <begin_vertex>', `#include <begin_vertex>
              float t = position.y; vGrassT = t;
              vec2 cPos = ofs.xy * uLy.x;
              vec2 root = cPos + floor((cameraPosition.xz - cPos) / uLy.x + 0.5) * uLy.x;
              float r = fract(ofs.w * 13.713);
              transformed = vec3(0.0, -9999.0, 0.0); vGrassCol = vec3(0.1); vGrassWp = transformed; vGrassN = vec3(0.0, 1.0, 0.0); vGrassTip = 0.0;
              vec2 relF = abs(root - vec2(${F_OFF_X.toFixed(1)}, 0.0));
              vec4 rc = projectionMatrix * viewMatrix * vec4(root.x, cameraPosition.y - uLy.w, root.y, 1.0);
              float flatD = distance(root, cameraPosition.xz);
              bool seen = flatD < uFd.y && flatD < mix(uFd.x, uFd.y, sqrt(ofs.z) * 0.72) + (uFd.y - uFd.x) * 0.28 && (flatD < 9.0 || (dot(root - cameraPosition.xz, vec2(-viewMatrix[0].z, -viewMatrix[2].z)) > -6.0 - abs(viewMatrix[1].z) * uFd.y && abs(rc.x) < abs(rc.w) * 1.25 + 14.0));
              if (seen && relF.x < ${(F_HALF - 6).toFixed(1)} && relF.y < ${(F_HALF - 6).toFixed(1)}) {
                float ang = ofs.z * 6.28318 + position.z * 1.5708;
                vec2 bDir = vec2(cos(ang), sin(ang));
                vec2 q = root + vec2(bDir.y, -bDir.x) * (0.05 + 0.15 * fract(ofs.w * 7.1 + position.z * 0.37)) * uLy.z;
                float gy = fieldH(q);
                float camDist = length(vec3(q.x, gy, q.y) - cameraPosition);
                // each tuft shrinks into the ground at its own distance: a dissolve, never a ring
                float own = mix(uFd.x, uFd.y, sqrt(ofs.z) * 0.72);
                float fade = 1.0 - smoothstep(own, own + (uFd.y - uFd.x) * 0.28, camDist);
                vec4 cv = texture2D(uCover, (q - vec2(${(F_OFF_X - F_HALF).toFixed(1)}, -${F_HALF.toFixed(1)})) / ${F_SIZE.toFixed(1)});
                float cover = smoothstep(0.30, 0.75, cv.b) * mix(1.0, 0.82, cv.a);
                vec2 fr = hhFire(q); float burnt = smoothstep(0.18, 0.40, fr.y + (r - 0.5) * 0.12); // fire takes the grass down
                float H = (0.27 + 0.30 * ofs.w + 0.13 * r) * uLy.y * cover * fade * (1.0 - burnt);
                if (H > 0.03) {
                  float gust = hhGust(q);
                  float wv = (0.25 + 1.0 * gust) * (0.65 + 0.35 * sin(uT * 2.6 + q.x * 0.55 + q.y * 0.31 + r * 2.0));
                  vec2 lean = bDir * (0.26 + 0.34 * fract(r * 5.3)) + uGustDir * wv * 0.75;
                  float up = 1.0 - 0.16 * gust;
                  float wStr = uWashHeli.z;
                  if (wStr > 0.01) {
                    vec2 wRel = q - uWashHeli.xy; float wDist = length(wRel);
                    if (wDist > 0.6 && wDist < 17.0) {
                      float wEnv = smoothstep(0.8, 3.2, wDist) * (1.0 - smoothstep(9.0, 16.5, wDist));
                      float push = wEnv * wStr * (0.65 + 0.35 * sin(wDist * 2.4 - uWashTime * 14.5)) * 1.6;
                      lean += wRel / wDist * push; up /= (1.0 + push * 1.35);
                    }
                  }
                  vec2 toCam = normalize(cameraPosition.xz - q + vec2(0.0001));
                  vec2 side = normalize(vec2(-toCam.y, toCam.x) + bDir * 0.35);
                  float bladeW = (0.026 * uLy.z + camDist * 0.0007) * (0.8 + 0.4 * r);
                  vec3 P = vec3(q.x, gy - 0.03, q.y);
                  P.xz += side * position.x * bladeW * (1.0 - t * 0.45) + lean * (t * t) * H;
                  P.y += t * H * up;
                  transformed = P; vGrassWp = P;
                  vec2 nn = cv.rg * 2.0 - 1.0;
                  vGrassN = normalize(vec3(nn.x, sqrt(max(0.05, 1.0 - dot(nn, nn))), nn.y));
                  vGrassTip = fade;
                  vec3 gc = hhGrass(root, cv.a, step(0.5, uSeasonMode));
                  gc *= 1.0 + (gust - 0.35) * 0.20;
                  gc = mix(gc, gc * vec3(0.80, 0.52, 0.30), smoothstep(0.08, 0.20, fr.y)) + vec3(0.20, 0.055, 0.006) * step(0.18, fr.x);
                  vGrassCol = gc;
                  vGrassT = t + (r - 0.5) * 0.22 * t;
                }
              }`);
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', `#include <common>
              uniform vec3 uSunDirG; uniform vec3 uSunColG;
              varying vec3 vGrassCol; varying float vGrassT; varying vec3 vGrassWp; varying vec3 vGrassN; varying float vGrassTip;`)
            .replace('#include <normal_fragment_begin>', `vec3 normal = normalize((viewMatrix * vec4(vGrassN, 0.0)).xyz); vec3 geometryNormal = normal;`)
            .replace('#include <color_fragment>', `#include <color_fragment>
              // three flat tones; they average to the ground colour, and melt into it as the tuft fades
              float tone = vGrassT < 0.34 ? 0.80 : (vGrassT < 0.70 ? 1.02 : 1.24);
              diffuseColor.rgb = vGrassCol * mix(1.0, tone, vGrassTip);`)
            .replace('#include <dithering_fragment>', `
              vec3 gV = normalize(vGrassWp - cameraPosition);
              gl_FragColor.rgb += vGrassCol * pow(max(dot(gV, normalize(uSunDirG)), 0.0), 4.0) * 0.30 * vGrassT * vGrassTip * uSunColG;
              #include <dithering_fragment>`);
        };
        mat.customProgramCacheKey = () => 'gpu_blade_grass_v5';
        const mesh = new THREE.Mesh(geo, mat);
        mesh.frustumCulled = false;
        mesh.castShadow = false;
        mesh.receiveShadow = true;
        mesh.userData._noCelOutline = true;
        mesh.renderOrder = 2;
        this.mapGroup.add(mesh);
        this._grassLayers.push({ mesh, full: ly.count, f1: ly.f1 });
      });
      this._bladeGrassMesh = this._grassLayers[0].mesh;
    }

    _build3DCelGrassCarpet(season) {
      const isWinter = season === 'winter';
      const isSummer = season === 'summer';
      if (isWinter) {
        this._celGrassCarpet = null;
        return;
      }

      // Ultra-lightweight 7-layer close-range GPU Shell Grass Blanket (1 draw call, ONLY visible when <19m AGL!)
      // Small 54m (27m radius, 93x smaller fill-rate!) soft-feathered patch that alpha-fades in smoothly when descending!
      const SIZE = 54;
      const SEGS = 28;
      const LAYERS = 7;
      const MAX_H = 0.34;

      const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEGS, SEGS);
      geo.rotateX(-Math.PI / 2);
      const posAttr = geo.attributes.position;
      const maskArr = new Float32Array(posAttr.count);
      const groundColArr = new Float32Array(posAttr.count * 3);
      const biomeArr = new Float32Array(posAttr.count * 2);
      const baseXZ = new Float32Array(posAttr.count * 2);
      for (let i = 0; i < posAttr.count; i++) {
        baseXZ[i * 2] = posAttr.getX(i);
        baseXZ[i * 2 + 1] = posAttr.getZ(i);
      }
      geo.setAttribute('aGrassMask', new THREE.BufferAttribute(maskArr, 1));
      geo.setAttribute('aGroundCol', new THREE.BufferAttribute(groundColArr, 3));
      geo.setAttribute('aGroundBiome', new THREE.BufferAttribute(biomeArr, 2));

      // Per-instance normalized shell height h in (0.14 .. 1.0)
      const shellHeights = new Float32Array(LAYERS);
      for (let l = 0; l < LAYERS; l++) {
        shellHeights[l] = (l + 1) / LAYERS;
      }
      geo.setAttribute('aShellH', new THREE.InstancedBufferAttribute(shellHeights, 1));

      const uTerr = this._terrainUniforms;
      const shellMat = new THREE.MeshToonMaterial({
        color: 0xffffff,
        gradientMap: getCelGradientTex(),
        side: THREE.FrontSide,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -2
      });
      shellMat.onBeforeCompile = (shader) => {
        shader.uniforms.uWashHeli = uTerr.uWashHeli;
        shader.uniforms.uWashTime = uTerr.uWashTime;
        shader.uniforms.uSeasonMode = uTerr.uSeasonMode;
        shader.uniforms.uGrassAlpha = uTerr.uGrassAlpha;

        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            `#include <common>
            attribute float aGrassMask;
            attribute vec3 aGroundCol;
            attribute vec2 aGroundBiome;
            attribute float aShellH;
            uniform vec3 uWashHeli;
            uniform float uWashTime;
            varying vec3 vShellWp;
            varying float vShellH;
            varying float vGrassMask;
            varying vec3 vGroundCol;
            varying vec2 vGroundBiome;
            varying float vShellDist;`
          )
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            vShellH = aShellH;
            vGrassMask = aGrassMask;
            vGroundCol = aGroundCol;
            vGroundBiome = aGroundBiome;
            vec4 baseWp = modelMatrix * vec4(transformed, 1.0);
            float vDist = length(baseWp.xz - uWashHeli.xy);
            float vEdgeFade = 1.0 - smoothstep(10.0, 25.5, vDist);
            float lift = aShellH * ${MAX_H.toFixed(3)} * clamp(aGrassMask, 0.0, 1.0) * vEdgeFade;
            transformed.y += lift;
            vec4 swp = modelMatrix * vec4(transformed, 1.0);
            vShellWp = swp.xyz;`
          )
          .replace(
            '#include <project_vertex>',
            `#include <project_vertex>
            vShellDist = max(1.0, -mvPosition.z);`
          );

        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
            uniform vec3 uWashHeli;
            uniform float uWashTime;
            uniform float uSeasonMode;
            uniform float uGrassAlpha;
            varying vec3 vShellWp;
            varying float vShellH;
            varying float vGrassMask;
            varying vec3 vGroundCol;
            varying vec2 vGroundBiome;
            varying float vShellDist;

            float shHash(vec2 p) {
              return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
            }
            float shNoise(vec2 p) {
              vec2 i = floor(p);
              vec2 f = fract(p);
              vec2 u = f * f * (3.0 - 2.0 * f);
              return mix(
                mix(shHash(i + vec2(0.0, 0.0)), shHash(i + vec2(1.0, 0.0)), u.x),
                mix(shHash(i + vec2(0.0, 1.0)), shHash(i + vec2(1.0, 1.0)), u.x),
                u.y
              );
            }`
          )
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
            {
              vec2 wp = vShellWp.xz;
              float h = vShellH;

              // Small soft noise-feathered close-range radius (10m..25m) that smoothly alpha-fades over the color-matched ground!
              float edgeDist = length(wp - uWashHeli.xy);
              float edgeNoise = (shNoise(wp * 0.14 + vec2(4.7, -8.3)) - 0.5) * 4.5;
              float edgeFade = 1.0 - smoothstep(10.0, 25.0, edgeDist + edgeNoise);
              float mask = vGrassMask * edgeFade;
              if (mask < 0.03 || uGrassAlpha < 0.01) discard;

              // Ambient rolling wind sway across the entire thick grass blanket
              float windWave = sin(wp.x * 0.22 + wp.y * 0.16 + uWashTime * 2.0);
              vec2 bendOff = vec2(windWave * 0.12, cos(wp.y * 0.20 + uWashTime * 1.7) * 0.08) * (h * h);

              // Live radial rotor-wash bending + razor-thin rippling grass wave crests!
              float washCrest = 0.0;
              float washBendGlow = 0.0;
              float wStr = uWashHeli.z;
              if (wStr > 0.01) {
                vec2 rel = wp - uWashHeli.xy;
                float d = length(rel);
                if (d > 0.7 && d < 15.0) {
                  vec2 dir = rel / max(0.001, d);
                  float ang = atan(rel.y, rel.x);
                  float env = smoothstep(0.9, 3.0, d) * (1.0 - smoothstep(8.5, 14.5, d));
                  float wPhase = d * 2.9 - uWashTime * 15.5 + sin(ang * 5.0 + uWashTime * 1.4) * 0.7;
                  float wOsc = sin(wPhase);
                  float bendAmt = env * wStr * (0.55 + 0.45 * wOsc) * 0.78 * (h * h);
                  bendOff -= dir * bendAmt;
                  // Broken radial wind-filament mask so waves read as razor-thin curved grass ripples, not solid rings
                  float streak = smoothstep(0.28, 0.74, shNoise(vec2(ang * 4.2 + d * 0.15, d * 0.35 - uWashTime * 1.8)));
                  washCrest = smoothstep(0.93, 0.996, wOsc) * env * wStr * streak * smoothstep(0.42, 0.92, h);
                  washBendGlow = smoothstep(0.35, 0.92, wOsc) * env * wStr * smoothstep(0.35, 0.95, h) * 0.18;
                }
              }

              // Domain-warped DUAL rotated fine grass-blade grids (~450 slender blades/m² -> silky Firewatch velvet, zero thick fingers!)
              vec2 warp = (vec2(shNoise(wp * 0.85), shNoise(wp * 0.85 + vec2(17.3, 9.1))) - 0.5) * 0.65;
              vec2 pBase = wp + warp + bendOff;

              // Distance-based anti-aliasing factor: razor-fine blades up close (<14m), silky painterly smooth from the air (>44m)!
              float distSoft = smoothstep(13.0, 46.0, vShellDist);

              // Grid A (fine slender primary blades up close, smoothly broadening with distance to stop sub-pixel shimmer!)
              vec2 gUV1 = pBase * 13.5;
              vec2 c1 = floor(gUV1);
              vec2 f1 = fract(gUV1) - 0.5;
              float r1 = shHash(c1);
              vec2 j1 = (vec2(shHash(c1 + 13.7), shHash(c1 + 29.3)) - 0.5) * 0.58;
              float d1 = length(f1 - j1);
              float h1 = mix(0.50 + 0.50 * r1, 0.82, distSoft * 0.65) * mask;
              float rad1 = mix(0.60, 0.06, pow(clamp(h / max(0.14, h1), 0.0, 1.0), 0.85));
              rad1 = mix(rad1, 0.82, distSoft * 0.82);
              bool hit1 = (h <= h1 && d1 <= rad1);

              // Grid B (37-deg rotated secondary fine blades filling all gaps for plush continuous density!)
              vec2 pRot = vec2(pBase.x * 0.7986 - pBase.y * 0.6018, pBase.x * 0.6018 + pBase.y * 0.7986);
              vec2 gUV2 = pRot * 17.2 + vec2(3.7, -5.2);
              vec2 c2 = floor(gUV2);
              vec2 f2 = fract(gUV2) - 0.5;
              float r2 = shHash(c2 + 41.1);
              vec2 j2 = (vec2(shHash(c2 + 53.3), shHash(c2 + 71.9)) - 0.5) * 0.58;
              float d2 = length(f2 - j2);
              float h2 = mix(0.46 + 0.54 * r2, 0.82, distSoft * 0.65) * mask;
              float rad2 = mix(0.56, 0.055, pow(clamp(h / max(0.14, h2), 0.0, 1.0), 0.85));
              rad2 = mix(rad2, 0.82, distSoft * 0.82);
              bool hit2 = (h <= h2 && d2 <= rad2);

              if (!hit1 && !hit2) discard;

              // EXACT 1:1 GROUND COLOR MATCH: compute the exact same terrain surface color beneath this grass pixel
              // (including brown dirt edges, mossy hollows, forest floor, and large organic autumn blobs!)
              float isSummerS = step(0.5, uSeasonMode) * (1.0 - step(1.5, uSeasonMode));
              float patchN = shNoise(wp * 0.042 + vec2(3.1, -2.4));
              float pBand = smoothstep(0.40, 0.58, patchN);

              float bigWarm = smoothstep(0.32, 0.70, shNoise(wp * 0.013 + vec2(11.4, -7.2)));
              float bigCool = smoothstep(0.34, 0.72, shNoise(wp * 0.017 + vec2(-14.3, 9.8)));
              float bigDry  = smoothstep(0.58, 0.84, shNoise(wp * 0.011 + vec2(27.1, 18.6)));

              vec3 gMidA = mix(vec3(0.068, 0.102, 0.034), vec3(0.058, 0.125, 0.034), isSummerS);
              vec3 gMidB = mix(vec3(0.112, 0.145, 0.042), vec3(0.095, 0.172, 0.042), isSummerS);
              vec3 gTipA = mix(vec3(0.148, 0.185, 0.054), vec3(0.128, 0.222, 0.050), isSummerS);
              vec3 gTipB = mix(vec3(0.195, 0.222, 0.064), vec3(0.168, 0.260, 0.058), isSummerS);

              vec3 gMid = mix(gMidA, gMidB, pBand);
              vec3 gLit = mix(gTipA, gTipB, pBand);
              vec3 warmMeadow = mix(vec3(0.175, 0.158, 0.048), vec3(0.155, 0.195, 0.046), isSummerS);
              vec3 coolMeadow = mix(vec3(0.042, 0.088, 0.046), vec3(0.036, 0.105, 0.046), isSummerS);
              vec3 dryTawny   = mix(vec3(0.165, 0.118, 0.042), vec3(0.145, 0.138, 0.040), isSummerS);

              gMid = mix(gMid, warmMeadow, bigWarm * 0.42);
              gLit = mix(gLit, warmMeadow * 1.38, bigWarm * 0.38);
              gMid = mix(gMid, coolMeadow, bigCool * 0.44);
              gLit = mix(gLit, coolMeadow * 1.45, bigCool * 0.34);
              gMid = mix(gMid, dryTawny,   bigDry * 0.36);
              gLit = mix(gLit, dryTawny * 1.28, bigDry * 0.30);

              vec3 celMeadow = mix(gMid * 0.86, gLit, 0.45);
              vec3 fDark = mix(vec3(0.038, 0.028, 0.014), vec3(0.022, 0.052, 0.018), isSummerS);
              vec3 fMid  = mix(vec3(0.088, 0.062, 0.026), vec3(0.044, 0.105, 0.028), isSummerS);
              vec3 celForest = mix(fDark, fMid, 0.65);

              // Start from the EXACT bilinearly sampled terrain vertex color beneath this blade (brown dirt, soil, moss, etc.)
              vec3 baseGround = vGroundCol;
              baseGround = mix(baseGround, celMeadow, clamp(vGroundBiome.x, 0.0, 1.0) * 0.92);
              baseGround = mix(baseGround, celForest, clamp(vGroundBiome.y, 0.0, 1.0) * 0.72);

              // Subtle root-to-tip shading directly on top of baseGround -> 1:1 color match everywhere!
              float relH = clamp(h / max(0.18, mask), 0.0, 1.0);
              float aoH = mix(0.65, relH, smoothstep(0.0, 0.55, edgeFade) * (1.0 - distSoft * 0.75));
              float shadeMul = mix(0.66, 1.14, smoothstep(0.05, 0.92, aoH));
              vec3 grassCol = baseGround * shadeMul;

              // Subtle wind-shimmer + razor-thin bright sunlit-white wave crests on bending rotor-wash tips!
              grassCol = mix(grassCol, baseGround * 1.30, washBendGlow);
              grassCol = mix(grassCol, vec3(0.88, 0.96, 0.72), washCrest * 0.82);
              diffuseColor.rgb = grassCol;
              // Smooth altitude + feathered edge + smooth path-mask transparency fade (ZERO harsh zig-zag edges!)
              diffuseColor.a = clamp(smoothstep(0.0, 0.55, edgeFade) * smoothstep(0.05, 0.65, vGrassMask) * uGrassAlpha, 0.0, 1.0);
            }`
          );
      };
      shellMat.customProgramCacheKey = () => 'cel_shell_grass_blanket_v11';

      const shellInst = new THREE.InstancedMesh(geo, shellMat, LAYERS);
      const idMat = new THREE.Matrix4();
      for (let l = 0; l < LAYERS; l++) {
        shellInst.setMatrixAt(l, idMat);
      }
      shellInst.instanceMatrix.needsUpdate = true;
      shellInst.frustumCulled = false;
      shellInst.castShadow = false;
      shellInst.receiveShadow = true;
      shellInst.userData._noCelOutline = true;
      this.mapGroup.add(shellInst);

      this._celGrassCarpet = {
        mesh: shellInst,
        geo,
        baseXZ,
        step: SIZE / SEGS,
        lastCx: 1e9,
        lastCz: 1e9
      };
      this._update3DCelGrassCarpet(95, -15);
    }

    _update3DCelGrassCarpet(hx, hz) {
      const cg = this._celGrassCarpet;
      if (!cg || !cg.mesh || !cg.geo) return;
      const step = cg.step;
      const cx = Math.round(hx / step) * step;
      const cz = Math.round(hz / step) * step;
      // Only snap & re-sample terrain heights when helicopter moves >= 2 grid steps (~8m), or once trees finish populating!
      const trees = this.trees || [];
      const treesChanged = cg._treeHashLen !== trees.length;
      if (!treesChanged && Math.abs(cx - cg.lastCx) < step * 2 && Math.abs(cz - cg.lastCz) < step * 2) return;
      cg.lastCx = cx;
      cg.lastCz = cz;

      cg.mesh.position.set(cx, 0, cz);
      const posAttr = cg.geo.attributes.position;
      const maskAttr = cg.geo.attributes.aGrassMask;
      const gColAttr = cg.geo.attributes.aGroundCol;
      const gBioAttr = cg.geo.attributes.aGroundBiome;
      const baseXZ = cg.baseXZ;
      const tg = this._terrainGrid;
      const tCols = tg ? tg.colors : null;
      const tBios = tg ? tg.biomes : null;
      const tSegs = tg ? tg.segs : 260;
      const tSize = tg ? tg.size : 6800;
      const tOffX = tg ? tg.offsetX : 260;
      const tStride = tSegs + 1;

      for (let i = 0; i < posAttr.count; i++) {
        const lx = baseXZ[i * 2];
        const lz = baseXZ[i * 2 + 1];
        const wx = cx + lx;
        const wz = cz + lz;
        const hC = getTerrainHeight(wx, wz);
        // Slope-adaptive vertical bias so grass NEVER sinks underneath steep convex hillsides!
        const hX = getTerrainHeight(wx + 2.2, wz);
        const hZ = getTerrainHeight(wx, wz + 2.2);
        const slope = Math.hypot(hX - hC, hZ - hC) / 2.2;
        posAttr.setY(i, hC + 0.04 + Math.min(0.35, slope * 0.20));

        // Bilinearly sample EXACT underlying terrain vertex color & smooth biome weights (1:1 match!)
        let gr = 0.09, gg = 0.13, gb = 0.04, gw = 0.0, fw = 0.0;
        if (tCols && tBios) {
          const fu = THREE.MathUtils.clamp(((wx - tOffX) / tSize + 0.5) * tSegs, 0, tSegs - 0.001);
          const fv = THREE.MathUtils.clamp((wz / tSize + 0.5) * tSegs, 0, tSegs - 0.001);
          const x0 = Math.floor(fu), z0 = Math.floor(fv);
          const tx = fu - x0, tz = fv - z0;
          const x1 = Math.min(tSegs, x0 + 1), z1 = Math.min(tSegs, z0 + 1);
          const i00 = z0 * tStride + x0;
          const i10 = z0 * tStride + x1;
          const i01 = z1 * tStride + x0;
          const i11 = z1 * tStride + x1;
          const w00 = (1 - tx) * (1 - tz);
          const w10 = tx * (1 - tz);
          const w01 = (1 - tx) * tz;
          const w11 = tx * tz;
          gr = tCols[i00 * 3] * w00 + tCols[i10 * 3] * w10 + tCols[i01 * 3] * w01 + tCols[i11 * 3] * w11;
          gg = tCols[i00 * 3 + 1] * w00 + tCols[i10 * 3 + 1] * w10 + tCols[i01 * 3 + 1] * w01 + tCols[i11 * 3 + 1] * w11;
          gb = tCols[i00 * 3 + 2] * w00 + tCols[i10 * 3 + 2] * w10 + tCols[i01 * 3 + 2] * w01 + tCols[i11 * 3 + 2] * w11;
          gw = tBios[i00 * 2] * w00 + tBios[i10 * 2] * w10 + tBios[i01 * 2] * w01 + tBios[i11 * 2] * w11;
          fw = tBios[i00 * 2 + 1] * w00 + tBios[i10 * 2 + 1] * w10 + tBios[i01 * 2 + 1] * w01 + tBios[i11 * 2 + 1] * w11;
        }
        // Convert sampled sRGB vertex color -> linear RGB to match Three.js MeshToonMaterial vertex color pipeline
        gColAttr.setXYZ(i, gr * gr, gg * gg, gb * gb);
        gBioAttr.setXY(i, gw, fw);

        // Smooth continuous grass mask (NO harsh binary zig-zag lines along dirt lanes, roads, or rivers!)
        const distRoad = Math.abs(wx - getRoadX(wz));
        const distRiver = Math.abs(wz - getRiverZ(wx));
        const rw = getRiverHalfWidth(wx);
        const roadFade = THREE.MathUtils.smoothstep(distRoad, 11.5, 16.0);
        const riverFade = THREE.MathUtils.smoothstep(distRiver, rw + 7.5, rw + 13.5);
        const inOrch = isInsideOrchardMask(wx, wz, 2.5);
        const nearPond = inOrch && isInsideOrchardPond(wx, wz, 4.5);
        const laneFade = inOrch ? THREE.MathUtils.smoothstep(getHarvestLaneDist(wx, wz), 0.72, 2.05) : 1.0;
        const onField = !inOrch && Boolean(getFarmFieldAt(wx, wz));
        const altFade = hC < 125 ? 1.0 : Math.max(0, 1.0 - (hC - 125) / 35.0);

        let m = 0.0;
        if (!nearPond && !onField) {
          // Use the terrain's own smooth biome weights so grass fades out identically to the ground path fade!
          const bioStrength = Math.max(gw, fw * 0.72);
          m = bioStrength * roadFade * riverFade * laneFade * altFade;
        }
        maskAttr.setX(i, m);
      }
      posAttr.needsUpdate = true;
      maskAttr.needsUpdate = true;
      gColAttr.needsUpdate = true;
      gBioAttr.needsUpdate = true;
    }

    _buildRiver() {
      // Winding flowing river ribbon along the north edge of the 5x orchard & deep forest!
      const xMin = -1250;
      const xMax = 1650;
      const segs = 420;
      const crossSegs = 30; // 7 vertices across width for smooth shoreline foam & depth bands!
      const rowStride = crossSegs + 1;
      const positions = [];
      const normals = [];
      const uvs = [];
      const depths = [];
      const flows = []; // metres along and across the current (+100 marks it as set)
      let along = 0;
      const indices = [];

      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const x = xMin + (xMax - xMin) * t;
        const rz = getRiverZ(x);
        if (i > 0) along -= Math.hypot((xMax - xMin) / segs, rz - getRiverZ(x - (xMax - xMin) / segs));
        const rw = getRiverHalfWidth(x) + 15; // runs in under both banks, so the ground itself draws the waterline

        for (let j = 0; j <= crossSegs; j++) {
          const vf = j / crossSegs; // 0 .. 1 across river
          const z = rz + (vf * 2 - 1) * rw;
          const bankDist = Math.max(0, 1.0 - Math.abs(vf * 2 - 1) * rw / (rw - 11.5)); // 0 at bank, 1 at center
          // depth of water over the ground as drawn, so tones and foam follow the visible bank
          const bed = this._terrainGrid ? this.getTerrainMeshHeight(x, z) : getTerrainHeight(x, z);
          const terrainDepth = THREE.MathUtils.clamp((-1.8 - bed) / 2.6, 0, 1);
          const dVal = THREE.MathUtils.clamp(Math.min(terrainDepth, 0.62) * 0.66 + bankDist * 0.34 * Math.min(1, terrainDepth * 5), 0, 1);
          flows.push(along, 100 + (vf * 2 - 1) * rw);

          positions.push(x, -1.8, z);
          normals.push(0, 1, 0);
          uvs.push(t * 28, vf);
          depths.push(dVal);
        }

        if (i < segs) {
          const row0 = i * rowStride;
          const row1 = (i + 1) * rowStride;
          for (let j = 0; j < crossSegs; j++) {
            indices.push(row0 + j, row0 + j + 1, row1 + j);
            indices.push(row0 + j + 1, row1 + j + 1, row1 + j);
          }
        }
      }

      const riverGeo = new THREE.BufferGeometry();
      riverGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      riverGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      riverGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      riverGeo.setAttribute('aDepth', new THREE.Float32BufferAttribute(depths, 1));
      riverGeo.setAttribute('aFlow', new THREE.Float32BufferAttribute(flows, 2));
      riverGeo.setIndex(indices);

      const riverMat = createStylizedWaterMaterial({
        flowX: -1.0,
        flowZ: 0.0,
        flowSpeed: 1.85,
        stroke: 1.0,
        shore: 7.5,
        shallowColor: 0x3ea896,
        midColor: 0x166d7a,
        deepColor: 0x0c3e52,
        isWinter: Boolean(MAP_STATE && MAP_STATE.season === 'winter')
      });
      this.riverWaterMat = riverMat;
      if (!this.waterMaterials) this.waterMaterials = [];
      this.waterMaterials.push(riverMat);

      const riverMesh = new THREE.Mesh(riverGeo, riverMat);
      riverMesh.receiveShadow = true;
      riverMesh.userData._noCelOutline = true;
      this.scene.add(riverMesh);

      // Soft feathered radial foam texture for natural river riffles
      const foamCanvas = document.createElement('canvas');
      foamCanvas.width = 64;
      foamCanvas.height = 64;
      const fctx = foamCanvas.getContext('2d');
      const fGrad = fctx.createRadialGradient(32, 32, 4, 32, 32, 30);
      fGrad.addColorStop(0.0, 'rgba(248, 250, 252, 0.38)');
      fGrad.addColorStop(0.55, 'rgba(226, 232, 240, 0.16)');
      fGrad.addColorStop(1.0, 'rgba(226, 232, 240, 0.0)');
      fctx.fillStyle = fGrad;
      fctx.fillRect(0, 0, 64, 64);
      const foamTex = new THREE.CanvasTexture(foamCanvas);

      // Riverbank stones, boulders & soft whitewater foam riffles along both shores
      const stoneGeo = new THREE.DodecahedronGeometry(1.0, 0);
      const stoneMat = window.HHLook.stoneMat(getCelGradientTex());
      const foamGeo = new THREE.PlaneGeometry(3.4, 2.2);
      foamGeo.rotateX(-Math.PI / 2);
      const foamMat = new THREE.MeshBasicMaterial({
        map: foamTex,
        transparent: true,
        depthWrite: false
      });

      const stoneCount = 150;
      const stoneInst = new THREE.InstancedMesh(stoneGeo, stoneMat, stoneCount);
      const foamInst = new THREE.InstancedMesh(foamGeo, foamMat, 45);
      const dummy = new THREE.Object3D();
      let fIdx = 0;

      for (let i = 0; i < stoneCount; i++) {
        const x = -260 + (i / stoneCount) * 720 + (Math.random() - 0.5) * 8;
        const inChannel = i % 4 === 0 && fIdx < 45;
        const side = i % 2 === 0 ? -1 : 1;
        const rz = inChannel
          ? getRiverZ(x) + (Math.random() - 0.5) * (getRiverHalfWidth(x) * 1.1)
          : getRiverZ(x) + side * (getRiverHalfWidth(x) + 1.2 + Math.random() * 6.5);
        const y = inChannel ? -2.2 : getTerrainHeight(x, rz);
        const sc = 0.7 + Math.random() * 1.9;
        dummy.position.set(x, y + sc * 0.25, rz);
        dummy.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
        dummy.scale.set(sc * 1.25, sc * 0.7, sc);
        dummy.updateMatrix();
        stoneInst.setMatrixAt(i, dummy.matrix);

        if (inChannel && fIdx < 45) {
          dummy.position.set(x, -1.72, rz);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(sc * 1.1, 1, sc * 0.8);
          dummy.updateMatrix();
          foamInst.setMatrixAt(fIdx++, dummy.matrix);
        }
      }
      stoneInst.castShadow = true;
      stoneInst.receiveShadow = true;
      stoneInst.userData._noCelOutline = true;
      const stoneInk = new THREE.InstancedMesh(stoneGeo, window.HHLook.stoneInk(), stoneCount);
      stoneInk.instanceMatrix = stoneInst.instanceMatrix;
      stoneInk.userData._isCelOutline = stoneInk.userData._noCelOutline = true;
      stoneInst.frustumCulled = stoneInk.frustumCulled = false;
      this.scene.add(stoneInst, stoneInk, foamInst);
    }

    _buildHighwayRoadSurface() {
      const roadGroup = new THREE.Group();

      // Precompute curved river bridge crossing so highway stays dead-level across the steel bridge deck!
      let bridgeZ = getRiverZ(HIGHWAY_X);
      for (let it = 0; it < 4; it++) {
        bridgeZ = getRiverZ(getRoadX(bridgeZ));
      }
      const bridgeX = getRoadX(bridgeZ);
      const bridgeYaw = getRoadTangent(bridgeZ).yaw;

      // 1. Curved full-map 2-lane rural asphalt highway ribbon spanning edge-to-edge (z = -1920..+1920)
      // Uses a 4-vertex cross-section (left shoulder skirt, left asphalt, right asphalt, right shoulder skirt)
      // conformed directly to getTerrainMeshHeight() so the highway NEVER clips into terrain or floats on curves!
      const zMin = -1920;
      const zMax = 1920;
      const segs = 480;
      const halfW = 5.75;
      const skirtW = 7.4;
      const rowStride = 4;
      const posArr = new Float32Array((segs + 1) * rowStride * 3);
      const normArr = new Float32Array((segs + 1) * rowStride * 3);
      const uvArr = new Float32Array((segs + 1) * rowStride * 2);
      const idxArr = new Uint32Array(segs * 3 * 6);

      let arcLen = 0;
      let prevX = getRoadX(zMin);
      let prevZ = zMin;

      for (let i = 0; i <= segs; i++) {
        const z = zMin + ((zMax - zMin) * i) / segs;
        const cx = getRoadX(z);
        if (i > 0) arcLen += Math.hypot(cx - prevX, z - prevZ);
        prevX = cx;
        prevZ = z;

        const tan = getRoadTangent(z);
        const slx = cx - tan.nx * skirtW;
        const slz = z - tan.nz * skirtW;
        const lx = cx - tan.nx * halfW;
        const lz = z - tan.nz * halfW;
        const rx = cx + tan.nx * halfW;
        const rz = z + tan.nz * halfW;
        const srx = cx + tan.nx * skirtW;
        const srz = z + tan.nz * skirtW;

        const onBridge = Math.abs(z - bridgeZ) < 29.8;
        let ySurf = 0.14;
        if (!onBridge) {
          const hL = this.getTerrainMeshHeight(lx, lz);
          const hC = this.getTerrainMeshHeight(cx, z);
          const hR = this.getTerrainMeshHeight(rx, rz);
          const hMax = Math.max(hL, hC, hR);
          // Smoothly blend up above any terrain triangle while staying anchored cleanly to the valley floor
          ySurf = Math.max(0.14, hMax + 0.085);
        }
        const ySkirtL = onBridge ? ySurf - 0.12 : Math.min(ySurf - 0.14, this.getTerrainMeshHeight(slx, slz) - 0.24);
        const ySkirtR = onBridge ? ySurf - 0.12 : Math.min(ySurf - 0.14, this.getTerrainMeshHeight(srx, srz) - 0.24);

        const baseV = i * rowStride;
        const vCoords = [
          [slx, ySkirtL, slz, 0.0],
          [lx, ySurf, lz, 0.02],
          [rx, ySurf, rz, 0.98],
          [srx, ySkirtR, srz, 1.0]
        ];
        const vCoord = arcLen / 52;
        for (let c = 0; c < rowStride; c++) {
          const vi = baseV + c;
          posArr[vi * 3] = vCoords[c][0];
          posArr[vi * 3 + 1] = vCoords[c][1];
          posArr[vi * 3 + 2] = vCoords[c][2];
          normArr[vi * 3 + 1] = 1;
          uvArr[vi * 2] = vCoords[c][3];
          uvArr[vi * 2 + 1] = vCoord;
        }

        if (i < segs) {
          const nextV = (i + 1) * rowStride;
          for (let c = 0; c < rowStride - 1; c++) {
            const base = (i * (rowStride - 1) + c) * 6;
            const a = baseV + c;
            const b = baseV + c + 1;
            const a2 = nextV + c;
            const b2 = nextV + c + 1;
            idxArr[base] = a;
            idxArr[base + 1] = a2;
            idxArr[base + 2] = b;
            idxArr[base + 3] = b;
            idxArr[base + 4] = a2;
            idxArr[base + 5] = b2;
          }
        }
      }

      const roadGeo = new THREE.BufferGeometry();
      roadGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      roadGeo.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
      roadGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
      roadGeo.setIndex(new THREE.BufferAttribute(idxArr, 1));
      roadGeo.computeVertexNormals();

      const roadTex = createHighwayTexture();
      roadTex.repeat.set(1, 1);
      const roadMat = new THREE.MeshStandardMaterial({
        map: roadTex,
        roughness: 0.85,
        metalness: 0.05,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2
      });
      const highway = new THREE.Mesh(roadGeo, roadMat);
      highway.receiveShadow = true;
      roadGroup.add(highway);

      // 2. Oregon River Bridge + Steel Warren Truss Arch + Solid Concrete Abutments aligned to curved highway crossing!
      const bridgeG = new THREE.Group();
      bridgeG.position.set(bridgeX, 0, bridgeZ);
      bridgeG.rotation.y = bridgeYaw;

      const concreteMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 });
      const steelBridgeMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.65 });
      const trussMat = new THREE.MeshStandardMaterial({ color: 0x3b4a3e, roughness: 0.52, metalness: 0.65 });

      const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.95, 58), concreteMat);
      bridgeDeck.position.set(0, -0.52, 0);
      bridgeDeck.castShadow = true;
      bridgeDeck.receiveShadow = true;
      bridgeG.add(bridgeDeck);

      // Solid concrete bridge abutments anchoring both ends cleanly into the riverbanks (zero floating deck ends!)
      [-29.2, 29.2].forEach((az) => {
        const abut = new THREE.Mesh(new THREE.BoxGeometry(14.8, 5.2, 3.2), concreteMat);
        abut.position.set(0, -2.55, az);
        abut.receiveShadow = true;
        bridgeG.add(abut);
      });

      const trussLen = 48;
      [-6.35, 6.35].forEach((bx) => {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.75, 58), concreteMat);
        curb.position.set(bx, 0.45, 0);
        curb.castShadow = true;
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 58), steelBridgeMat);
        topRail.position.set(bx, 1.55, 0);
        const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 58), steelBridgeMat);
        midRail.position.set(bx, 1.12, 0);
        bridgeG.add(curb, topRail, midRail);

        for (let bz = -27; bz <= 27; bz += 6) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.15, 0.16), steelBridgeMat);
          post.position.set(bx, 1.05, bz);
          bridgeG.add(post);
        }

        // Warren Steel Truss Arch
        const topChord = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, trussLen - 10), trussMat);
        topChord.position.set(bx, 7.2, 0);
        topChord.castShadow = true;
        bridgeG.add(topChord);
        for (let i = -3; i <= 3; i++) {
          const pz = i * 6.5;
          const vert = new THREE.Mesh(new THREE.BoxGeometry(0.26, 6.6, 0.26), trussMat);
          vert.position.set(bx, 3.9, pz);
          vert.castShadow = true;
          bridgeG.add(vert);
          if (i < 3) {
            const diag = new THREE.Mesh(new THREE.BoxGeometry(0.20, 8.6, 0.20), trussMat);
            diag.position.set(bx, 3.9, pz + 3.25);
            diag.rotation.x = i % 2 === 0 ? 0.72 : -0.72;
            bridgeG.add(diag);
          }
        }
        [-1, 1].forEach((endS) => {
          const endStrut = new THREE.Mesh(new THREE.BoxGeometry(0.32, 8.6, 0.32), trussMat);
          endStrut.position.set(bx, 3.9, endS * 21.8);
          endStrut.rotation.x = endS * 0.58;
          bridgeG.add(endStrut);
        });
      });
      for (let i = -3; i <= 3; i++) {
        const cross = new THREE.Mesh(new THREE.BoxGeometry(13.0, 0.26, 0.28), trussMat);
        cross.position.set(0, 7.2, i * 6.5);
        cross.castShadow = true;
        bridgeG.add(cross);
      }
      [-16, 0, 16].forEach((pz) => {
        const pier = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 7.5, 10), concreteMat);
        pier.position.set(0, -3.7, pz);
        bridgeG.add(pier);
      });
      roadGroup.add(bridgeG);

      // 3. Roadside utility poles + sagging catenary power lines (InstancedMesh + single LineSegments = 3 draw calls!)
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x4e3622, roughness: 0.92 });
      const wireMat = new THREE.LineBasicMaterial({ color: 0x1e293b });
      const polePts = [];
      for (let z = -960; z <= 960; z += 48) {
        if (Math.abs(z - bridgeZ) < 36) continue;
        const tan = getRoadTangent(z);
        const px = getRoadX(z) - tan.nx * 8.5;
        const pz = z - tan.nz * 8.5;
        const py = Math.max(0, getTerrainHeight(px, pz));
        polePts.push({ x: px, y: py, z: pz, yaw: tan.yaw, nx: tan.nx, nz: tan.nz });
      }
      if (polePts.length > 0) {
        const poleInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.2, 10.5, 6), poleMat, polePts.length);
        const armInst = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 0.16, 0.16), poleMat, polePts.length);
        poleInst.userData._noCelOutline = true;
        armInst.userData._noCelOutline = true;
        const dummy = new THREE.Object3D();
        for (let i = 0; i < polePts.length; i++) {
          const pp = polePts[i];
          dummy.position.set(pp.x, pp.y + 5.2, pp.z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          poleInst.setMatrixAt(i, dummy.matrix);
          dummy.position.set(pp.x, pp.y + 9.6, pp.z);
          dummy.rotation.set(0, pp.yaw, 0);
          dummy.updateMatrix();
          armInst.setMatrixAt(i, dummy.matrix);
        }
        poleInst.instanceMatrix.needsUpdate = true;
        armInst.instanceMatrix.needsUpdate = true;
        roadGroup.add(poleInst, armInst);
      }
      const wirePositions = [];
      for (let i = 0; i < polePts.length - 1; i++) {
        const p0 = polePts[i];
        const p1 = polePts[i + 1];
        if (Math.hypot(p1.x - p0.x, p1.z - p0.z) > 78) continue;
        for (const wOff of [-1.05, 1.05]) {
          const x0 = p0.x + p0.nx * wOff;
          const z0 = p0.z + p0.nz * wOff;
          const x1 = p1.x + p1.nx * wOff;
          const z1 = p1.z + p1.nz * wOff;
          for (let s = 0; s < 8; s++) {
            const t0 = s / 8;
            const t1 = (s + 1) / 8;
            wirePositions.push(
              x0 + (x1 - x0) * t0, p0.y + (p1.y - p0.y) * t0 + 9.65 - Math.sin(t0 * Math.PI) * 1.45, z0 + (z1 - z0) * t0,
              x0 + (x1 - x0) * t1, p0.y + (p1.y - p0.y) * t1 + 9.65 - Math.sin(t1 * Math.PI) * 1.45, z0 + (z1 - z0) * t1
            );
          }
        }
      }
      if (wirePositions.length > 0) {
        const wGeo = new THREE.BufferGeometry();
        wGeo.setAttribute('position', new THREE.Float32BufferAttribute(wirePositions, 3));
        roadGroup.add(new THREE.LineSegments(wGeo, wireMat));
      }

      // 4. Split-rail wooden fence bordering the orchard along the east side of the highway (InstancedMesh = 2 draw calls!)
      const fenceMat = new THREE.MeshStandardMaterial({ color: 0x6b4c32, roughness: 0.94 });
      const fPosts = [];
      for (let z = -150; z <= 150; z += 8) {
        if ((z > -48 && z < 38) || Math.abs(z + 58) < 9 || Math.abs(z - 52) < 9) continue;
        const tan = getRoadTangent(z);
        const fx = getRoadX(z) + tan.nx * 8.4;
        const fz = z + tan.nz * 8.4;
        const fy = Math.max(0, getTerrainHeight(fx, fz));
        fPosts.push({ fx, fy, fz, yaw: tan.yaw });
      }
      if (fPosts.length > 0) {
        const fpInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 1.3, 0.16), fenceMat, fPosts.length);
        const frInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 0.11, 8.0), fenceMat, fPosts.length * 2);
        fpInst.userData._noCelOutline = true;
        frInst.userData._noCelOutline = true;
        const dummy = new THREE.Object3D();
        for (let i = 0; i < fPosts.length; i++) {
          const fp = fPosts[i];
          dummy.position.set(fp.fx, fp.fy + 0.65, fp.fz);
          dummy.rotation.set(0, fp.yaw, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          fpInst.setMatrixAt(i, dummy.matrix);
          dummy.position.set(fp.fx + Math.sin(fp.yaw) * 4, fp.fy + 1.05, fp.fz + Math.cos(fp.yaw) * 4);
          dummy.updateMatrix();
          frInst.setMatrixAt(i * 2, dummy.matrix);
          dummy.position.y = fp.fy + 0.58;
          dummy.updateMatrix();
          frInst.setMatrixAt(i * 2 + 1, dummy.matrix);
        }
        fpInst.instanceMatrix.needsUpdate = true;
        frInst.instanceMatrix.needsUpdate = true;
        roadGroup.add(fpInst, frInst);
      }

      this.mapGroup.add(roadGroup);
    }

    _buildDirtRoadNetwork() {
      const roads = (MAP_STATE && MAP_STATE.dirtRoads) || [];
      if (roads.length === 0) return;

      // Packed gravel/dirt road texture with subtle twin wheel ruts & soft alpha-feathered grass edges!
      if (!this._dirtRoadTex) {
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 256;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#927b5c';
        ctx.fillRect(0, 0, 256, 256);
        // Subtle wheel tracks
        ctx.fillStyle = 'rgba(84, 64, 40, 0.32)';
        ctx.fillRect(62, 0, 34, 256);
        ctx.fillRect(160, 0, 34, 256);
        // Fine gravel speckle
        for (let i = 0; i < 2600; i++) {
          const v = 102 + Math.floor(Math.random() * 62);
          ctx.fillStyle = `rgba(${v},${Math.round(v * 0.85)},${Math.round(v * 0.66)},0.45)`;
          ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
        }
        // Soft alpha fade along left & right outer skirts so dirt roads melt organically into grass/soil (zero harsh cut edges!)
        ctx.globalCompositeOperation = 'destination-in';
        const gEdge = ctx.createLinearGradient(0, 0, 256, 0);
        gEdge.addColorStop(0.0, 'rgba(255,255,255,0.0)');
        gEdge.addColorStop(0.14, 'rgba(255,255,255,0.96)');
        gEdge.addColorStop(0.86, 'rgba(255,255,255,0.96)');
        gEdge.addColorStop(1.0, 'rgba(255,255,255,0.0)');
        ctx.fillStyle = gEdge;
        ctx.fillRect(0, 0, 256, 256);
        ctx.globalCompositeOperation = 'source-over';
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.encoding = THREE.sRGBEncoding;
        this._dirtRoadTex = tex;
      }

      const isWinter = MAP_STATE && MAP_STATE.season === 'winter';
      const dirtMat = new THREE.MeshStandardMaterial({
        map: this._dirtRoadTex,
        color: isWinter ? 0xcfd4d9 : 0xc49a72,
        roughness: 0.95,
        metalness: 0.02,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4
      });

      const grp = new THREE.Group();
      const timberDeckMat = new THREE.MeshStandardMaterial({
        color: isWinter ? 0x8b7e74 : 0x8b5e34,
        roughness: 0.92
      });
      const timberDarkMat = new THREE.MeshStandardMaterial({
        color: isWinter ? 0x5c524a : 0x5c3a1e,
        roughness: 0.94
      });
      const timberRailMat = new THREE.MeshStandardMaterial({
        color: isWinter ? 0x9e9288 : 0x9c6b3b,
        roughness: 0.9
      });
      const BRIDGE_DECK_Y = -0.22;

      for (const dr of roads) {
        let rawPts = dr.pts;
        if (!rawPts || rawPts.length < 2) continue;
        if (!dr.isMain) {
          // start at the edge of the main road, not its centre line, so wheel tracks never cross
          let cutLen = 2.6;
          rawPts = rawPts.slice();
          while (rawPts.length > 2 && cutLen > 0) {
            const a = rawPts[0];
            const b = rawPts[1];
            const L = Math.hypot(b.x - a.x, b.z - a.z);
            if (L > cutLen) {
              rawPts[0] = { x: a.x + ((b.x - a.x) * cutLen) / L, z: a.z + ((b.z - a.z) * cutLen) / L };
              break;
            }
            cutLen -= L;
            rawPts.shift();
          }
        }

        // Densify every dirt road polyline to <= 5.5m station spacing so the ribbon hugs EVERY hill & valley without clipping or floating!
        const pts = [rawPts[0]];
        for (let i = 0; i < rawPts.length - 1; i++) {
          const a = rawPts[i];
          const b = rawPts[i + 1];
          const segD = Math.hypot(b.x - a.x, b.z - a.z);
          const sub = Math.max(1, Math.ceil(segD / (i < 2 && !dr.isMain ? 2.2 : 5.5)));
          for (let s = 1; s <= sub; s++) {
            const t = s / sub;
            pts.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
          }
        }

        const n = pts.length;
        let total = 0;
        for (let i = 1; i < n; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
        // 5-vertex contoured cross-section: [left skirt, left road edge, center crown, right road edge, right skirt]
        const rowStride = 5;
        const skirtExtra = 1.25;
        const pos = new Float32Array(n * rowStride * 3);
        const norm = new Float32Array(n * rowStride * 3);
        const uv = new Float32Array(n * rowStride * 2);
        const idx = new Uint32Array((n - 1) * (rowStride - 1) * 6);

        let arc = 0;
        for (let i = 0; i < n; i++) {
          const p = pts[i];
          const pPrev = pts[Math.max(0, i - 1)];
          const pNext = pts[Math.min(n - 1, i + 1)];
          if (i > 0) arc += Math.hypot(p.x - pPrev.x, p.z - pPrev.z);
          const dx = pNext.x - pPrev.x;
          const dz = pNext.z - pPrev.z;
          const len = Math.hypot(dx, dz) || 1;
          const nx = -dz / len;
          const nz = dx / len;

          const mouth = Math.max(0, 1 - (dr.isMain ? Math.min(arc, total - arc) : arc) / 10);
          const hw = dr.halfW + 3.4 * mouth * mouth; // widens into the junction
          const offsets = [-(hw + skirtExtra), -hw, 0, hw, hw + skirtExtra];
          const uVals = [0.0, 0.08, 0.5, 0.92, 1.0];
          const baseV = i * rowStride;
          const hCenterRaw = this.getTerrainMeshHeight(p.x, p.z);
          const inRiverSpan = hCenterRaw < -1.1;

          for (let c = 0; c < rowStride; c++) {
            const wx = p.x + nx * offsets[c];
            const wz = p.z + nz * offsets[c];
            const isSkirt = (c === 0 || c === rowStride - 1);
            const hMesh = this.getTerrainMeshHeight(wx, wz);
            let wy;
            if (inRiverSpan) {
              // Tuck dirt ribbon cleanly underneath wooden bridge deck over river spans (zero z-fighting!)
              wy = BRIDGE_DECK_Y - 0.36;
            } else if (isSkirt) {
              // Skirt drops gently into the flanking grass/forest earth so road edge NEVER floats on slopes!
              wy = hMesh - 0.14;
            } else {
              // Taper first & last station cleanly into the ground so T-junctions & driveway ends never show hard rectangular steps!
              const endDrop = dr.isMain ? (c === 2 ? 0.12 : 0.095) : i === n - 1 ? -0.14 : i === n - 2 ? 0.03 : (c === 2 ? 0.12 : 0.095);
              wy = hMesh + endDrop;
            }
            const vi = baseV + c;
            pos[vi * 3] = wx;
            pos[vi * 3 + 1] = wy;
            pos[vi * 3 + 2] = wz;
            norm[vi * 3 + 1] = 1;
            uv[vi * 2] = uVals[c];
            uv[vi * 2 + 1] = arc / 14;
          }

          if (i < n - 1) {
            const nextV = (i + 1) * rowStride;
            for (let c = 0; c < rowStride - 1; c++) {
              const b = (i * (rowStride - 1) + c) * 6;
              const v0 = baseV + c;
              const v1 = baseV + c + 1;
              const n0 = nextV + c;
              const n1 = nextV + c + 1;
              idx[b] = v0;
              idx[b + 1] = v1;
              idx[b + 2] = n0;
              idx[b + 3] = v1;
              idx[b + 4] = n1;
              idx[b + 5] = n0;
            }
          }
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
        geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        geo.setIndex(new THREE.BufferAttribute(idx, 1));
        geo.computeVertexNormals();

        const mesh = new THREE.Mesh(geo, dirtMat);
        mesh.receiveShadow = true;
        mesh.renderOrder = dr.isMain ? 1 : 0; // the main road lies over the mouths of the side roads
        grp.add(mesh);

        // Bespoke Wooden Timber Bridges with railings, riverbed pilings & bank-matched approach ramps at every water crossing!
        let spanStart = -1;
        for (let i = 0; i <= n; i++) {
          const inWater = i < n && this.getTerrainMeshHeight(pts[i].x, pts[i].z) < -1.1;
          if (inWater && spanStart === -1) {
            spanStart = Math.max(0, i - 1);
          } else if (!inWater && spanStart !== -1) {
            const spanEnd = Math.min(n - 1, i);
            const pA = pts[spanStart];
            const pB = pts[spanEnd];
            const sdx = pB.x - pA.x;
            const sdz = pB.z - pA.z;
            const spanLen = Math.hypot(sdx, sdz);
            if (spanLen > 2.0) {
              const segYaw = Math.atan2(sdx, sdz);
              const deckW = dr.halfW * 2 + 0.7;
              const halfDW = deckW * 0.5;
              const bankAY = this.getTerrainMeshHeight(pA.x, pA.z);
              const bankBY = this.getTerrainMeshHeight(pB.x, pB.z);
              const localDeckY = Math.max(BRIDGE_DECK_Y, Math.min(bankAY, bankBY) + 0.14);
              const bGrp = new THREE.Group();
              bGrp.position.set((pA.x + pB.x) * 0.5, localDeckY, (pA.z + pB.z) * 0.5);
              bGrp.rotation.y = segYaw;

              // Main timber plank deck + underside dark stringer beams
              const deck = new THREE.Mesh(new THREE.BoxGeometry(deckW, 0.34, spanLen), timberDeckMat);
              deck.position.set(0, -0.17, 0);
              deck.castShadow = true;
              deck.receiveShadow = true;
              bGrp.add(deck);

              // Transverse wooden deck planks for handcrafted timber detail
              const plankCount = Math.max(6, Math.floor(spanLen / 1.05));
              for (let pk = 0; pk < plankCount; pk++) {
                const pz = -spanLen * 0.5 + (pk + 0.5) * (spanLen / plankCount);
                const plank = new THREE.Mesh(new THREE.BoxGeometry(deckW + 0.08, 0.08, 0.78), pk % 2 === 0 ? timberDeckMat : timberRailMat);
                plank.position.set(0, 0.03, pz);
                plank.receiveShadow = true;
                bGrp.add(plank);
              }

              // Heavy dark timber underside stringers + side curb timbers + double wooden railings
              [-halfDW + 0.25, halfDW - 0.25].forEach((sx) => {
                const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.44, spanLen + 0.4), timberDarkMat);
                stringer.position.set(sx, -0.52, 0);
                const curb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, spanLen), timberDarkMat);
                curb.position.set(sx, 0.14, 0);
                const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, spanLen + 0.2), timberRailMat);
                topRail.position.set(sx, 1.12, 0);
                const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, spanLen + 0.2), timberRailMat);
                midRail.position.set(sx, 0.66, 0);
                bGrp.add(stringer, curb, topRail, midRail);

                // Wooden railing posts every ~3.2m
                const postSteps = Math.max(3, Math.round(spanLen / 3.2));
                for (let pi = 0; pi <= postSteps; pi++) {
                  const pz = -spanLen * 0.5 + (pi / postSteps) * spanLen;
                  const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.24, 0.18), timberDarkMat);
                  post.position.set(sx, 0.62, pz);
                  post.castShadow = true;
                  bGrp.add(post);
                }
              });

              // Riverbed wooden support pilings + cross-caps every ~6.5m
              const pileSteps = Math.max(2, Math.round(spanLen / 6.5));
              for (let bi = 1; bi < pileSteps; bi++) {
                const pz = -spanLen * 0.5 + (bi / pileSteps) * spanLen;
                const cap = new THREE.Mesh(new THREE.BoxGeometry(deckW + 0.3, 0.34, 0.36), timberDarkMat);
                cap.position.set(0, -0.82, pz);
                bGrp.add(cap);
                [-halfDW + 0.55, 0, halfDW - 0.55].forEach((px) => {
                  const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 4.6, 8), timberDarkMat);
                  piling.position.set(px, -3.1, pz);
                  bGrp.add(piling);
                });
              }

              // Short shallow wooden/gravel approach ramps on BOTH ends connecting cleanly to the dirt banks!
              const rampLen = 4.8;
              [-1, 1].forEach((endSign) => {
                const endPt = endSign < 0 ? pA : pB;
                const bankY = this.getTerrainMeshHeight(endPt.x, endPt.z) + 0.10;
                const dy = Math.max(-1.4, Math.min(0.75, bankY - localDeckY));
                const slopeAng = Math.atan2(-dy, rampLen) * endSign;
                const ramp = new THREE.Mesh(new THREE.BoxGeometry(deckW - 0.1, 0.28, rampLen), timberDeckMat);
                ramp.position.set(0, -0.14 + dy * 0.5, endSign * (spanLen * 0.5 + rampLen * 0.48));
                ramp.rotation.x = slopeAng;
                ramp.receiveShadow = true;
                bGrp.add(ramp);
                // Short sloped end-curbs on the approach ramps
                [-halfDW + 0.25, halfDW - 0.25].forEach((sx) => {
                  const rCurb = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, rampLen), timberDarkMat);
                  rCurb.position.set(sx, 0.08 + dy * 0.5, endSign * (spanLen * 0.5 + rampLen * 0.48));
                  rCurb.rotation.x = slopeAng;
                  bGrp.add(rCurb);
                });
              });

              grp.add(bGrp);
            }
            spanStart = -1;
          }
        }
      }

      this.mapGroup.add(grp);
    }

    /**
     * Builds a cel-shaded 1:1 farm tractor (variants: 'green' cab row-crop,
     * 'red' utility with front loader, 'blue' cab tractor + hay wagon).
     * Bottom of tires sits cleanly at y = 0.
     */
    _createTractorModel(variant = 'green') {
      const grp = new THREE.Group();
      const grad = getCelGradientTex();
      const bodyHex = variant === 'red' ? 0xc62828 : variant === 'blue' ? 0x1d4ed8 : 0x2b7a2b;
      const accentHex = variant === 'red' ? 0xe5e7eb : variant === 'blue' ? 0xf8fafc : 0xfacc15;
      const mBody = new THREE.MeshToonMaterial({ color: bodyHex, gradientMap: grad });
      const mAccent = new THREE.MeshToonMaterial({ color: accentHex, gradientMap: grad });
      const mDark = new THREE.MeshToonMaterial({ color: 0x22262c, gradientMap: grad });
      const mTire = new THREE.MeshToonMaterial({ color: 0x17191d, gradientMap: grad });
      const mGlass = new THREE.MeshToonMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.42,
        gradientMap: grad
      });

      // Lower chassis frame
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.48, 3.25), mDark);
      chassis.position.set(0, 0.88, 0.05);
      chassis.castShadow = true;
      grp.add(chassis);

      // Engine hood (front +Z)
      const hood = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.84, 1.92), mBody);
      hood.position.set(0, 1.44, 0.72);
      hood.castShadow = true;
      grp.add(hood);

      // Signature side accent stripe along hood
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.10, 0.14, 1.84), mAccent);
      stripe.position.set(0, 1.56, 0.72);
      grp.add(stripe);

      // Front radiator grille + headlights
      const grille = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.68, 0.08), mDark);
      grille.position.set(0, 1.40, 1.69);
      grp.add(grille);
      const mLamp = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      for (const sx of [-0.34, 0.34]) {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.08), mLamp);
        hl.position.set(sx, 1.56, 1.71);
        grp.add(hl);
      }

      // Vertical exhaust stack
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.35, 8), mDark);
      stack.position.set(0.42, 2.25, 0.88);
      grp.add(stack);

      // Rear fenders over massive rear wheels
      for (const sx of [-0.94, 0.94]) {
        const fender = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 1.48), mBody);
        fender.position.set(sx, 1.88, -0.82);
        grp.add(fender);
      }

      if (variant === 'red') {
        // Open operator station + ROPS rollbar + front hydraulic loader bucket!
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 0.48), mDark);
        seat.position.set(0, 1.62, -0.86);
        grp.add(seat);
        const ropsL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.25, 0.09), mDark);
        ropsL.position.set(-0.62, 2.38, -1.25);
        grp.add(ropsL);
        const ropsR = ropsL.clone();
        ropsR.position.x = 0.62;
        grp.add(ropsR);
        const ropsTop = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.09, 0.09), mDark);
        ropsTop.position.set(0, 2.98, -1.25);
        grp.add(ropsTop);

        // Dual front loader arms + steel scoop bucket
        for (const sx of [-0.66, 0.66]) {
          const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 2.25), mBody);
          arm.position.set(sx, 1.22, 1.48);
          arm.rotation.x = 0.24;
          grp.add(arm);
        }
        const bucket = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.62, 0.72), mDark);
        bucket.position.set(0, 0.56, 2.66);
        bucket.castShadow = true;
        grp.add(bucket);
      } else {
        // Enclosed glass cab + roof canopy
        const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(1.34, 1.18, 1.32), mGlass);
        cabGlass.position.set(0, 2.22, -0.74);
        cabGlass.userData._noCelOutline = true;
        grp.add(cabGlass);
        // 4 corner cab pillars
        for (const sx of [-0.65, 0.65]) {
          for (const sz of [-1.36, -0.12]) {
            const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.20, 0.09), mDark);
            pillar.position.set(sx, 2.22, sz);
            grp.add(pillar);
          }
        }
        const roof = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.18, 1.56), variant === 'blue' ? mAccent : mBody);
        roof.position.set(0, 2.86, -0.74);
        roof.castShadow = true;
        grp.add(roof);
      }

      // Helper for chunky lugged tractor wheels (bottom touches y = 0)
      const addWheel = (x, r, width, z) => {
        const wGeo = new THREE.CylinderGeometry(r, r, width, 14);
        wGeo.rotateZ(Math.PI / 2);
        const tire = new THREE.Mesh(wGeo, mTire);
        tire.position.set(x, r, z);
        tire.castShadow = true;
        grp.add(tire);

        const rimGeo = new THREE.CylinderGeometry(r * 0.56, r * 0.56, width + 0.04, 12);
        rimGeo.rotateZ(Math.PI / 2);
        const rim = new THREE.Mesh(rimGeo, mAccent);
        rim.position.set(x, r, z);
        grp.add(rim);
      };
      // Massive rear lug tires (r = 0.88m) + smaller front steer tires (r = 0.56m)
      addWheel(-0.96, 0.88, 0.52, -0.82);
      addWheel(0.96, 0.88, 0.52, -0.82);
      addWheel(-0.84, 0.56, 0.34, 1.24);
      addWheel(0.84, 0.56, 0.34, 1.24);

      // Variant 'blue': hitched flatbed hay wagon behind the tractor!
      if (variant === 'blue') {
        const hitch = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 1.35), mDark);
        hitch.position.set(0, 0.68, -2.15);
        grp.add(hitch);

        const mWood = new THREE.MeshToonMaterial({ color: 0x8b5a2b, gradientMap: grad });
        const mHay = new THREE.MeshToonMaterial({ color: 0xd9a742, gradientMap: grad });
        const bed = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.22, 3.85), mWood);
        bed.position.set(0, 0.86, -4.55);
        bed.castShadow = true;
        grp.add(bed);
        // 4 wagon wheels
        addWheel(-0.96, 0.44, 0.28, -3.25);
        addWheel(0.96, 0.44, 0.28, -3.25);
        addWheel(-0.96, 0.44, 0.28, -5.85);
        addWheel(0.96, 0.44, 0.28, -5.85);
        // Stacked golden hay bales on the trailer
        const balePositions = [
          [-0.50, 1.30, -3.55], [0.50, 1.30, -3.55],
          [-0.50, 1.30, -4.55], [0.50, 1.30, -4.55],
          [-0.50, 1.30, -5.55], [0.50, 1.30, -5.55],
          [0.0, 1.92, -4.05], [0.0, 1.92, -5.05]
        ];
        for (const [bx, by, bz] of balePositions) {
          const bale = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.62, 0.92), mHay);
          bale.position.set(bx, by, bz);
          bale.castShadow = true;
          grp.add(bale);
        }
      }

      if (window.applyGlobalCelShading) {
        window.applyGlobalCelShading(grp, { outlineWidth: 0.015, addCreases: false, minOutlineRad: 0.75 });
      }
      return grp;
    }

    /**
     * Builds the large valley Cornfields & Soybean Fields (instanced 3D cel-shaded crop rows,
     * 2 draw calls total!) plus parked cel-shaded farm tractors at barns, farms & field edges.
     */
    _buildFarmlandAndTractors() {
      const fields = (MAP_STATE && MAP_STATE.farmFields) || [];
      const season = (MAP_STATE && MAP_STATE.season) || 'autumn';
      const isSummer = season === 'summer';
      const isWinter = season === 'winter';
      const grp = new THREE.Group();
      grp.name = 'ValleyFarmlandAndTractors';

      // 1. Procedural alpha-cutout cel-friendly Corn & Wheat stalk-row textures (cached once)
      if (!this._cornRowTexV2) {
        const mkCropTex = (isCorn) => {
          const cv = document.createElement('canvas');
          cv.width = 256;
          cv.height = 128;
          const ctx = cv.getContext('2d');
          ctx.clearRect(0, 0, 256, 128);

          if (isCorn) {
            // Dense cornstalks with curving arched leaves & golden tassels along an organic uneven skyline!
            for (let i = 0; i < 48; i++) {
              const x = (i / 48) * 256 + (Math.random() - 0.5) * 4;
              const topY = 18 + Math.random() * 26;
              // Stalk stem
              ctx.strokeStyle = i % 3 === 0 ? '#d4e8b4' : '#e6f2cf';
              ctx.lineWidth = 2.6 + Math.random() * 1.4;
              ctx.beginPath();
              ctx.moveTo(x, 128);
              ctx.quadraticCurveTo(x + (Math.random() - 0.5) * 6, (128 + topY) * 0.5, x + (Math.random() - 0.5) * 4, topY);
              ctx.stroke();

              // Arching broad corn leaves flaring left & right
              for (let lv = 0; lv < 4; lv++) {
                const ly = topY + 14 + lv * 22 + Math.random() * 8;
                const dir = (i + lv) % 2 === 0 ? 1 : -1;
                const span = 12 + Math.random() * 10;
                ctx.strokeStyle = lv % 2 === 0 ? '#e4f4c8' : '#c6df9e';
                ctx.lineWidth = 3.2;
                ctx.beginPath();
                ctx.moveTo(x, ly);
                ctx.quadraticCurveTo(x + dir * span * 0.6, ly - 10, x + dir * span, ly + 9);
                ctx.stroke();
              }

              // Golden corn tassel spikes at top
              ctx.strokeStyle = '#fef08a';
              ctx.lineWidth = 1.4;
              for (let t = -1; t <= 1; t++) {
                ctx.beginPath();
                ctx.moveTo(x, topY + 4);
                ctx.lineTo(x + t * 4.5, Math.max(2, topY - 12 - Math.random() * 6));
                ctx.stroke();
              }
            }
            // Dense shaded lower foliage base so rows read full from low altitude
            ctx.fillStyle = '#a8c67e';
            ctx.fillRect(0, 96, 256, 32);
          } else {
            // Dense golden/green wheat stalks with plump nodding grain heads & fine awns!
            for (let i = 0; i < 95; i++) {
              const x = (i / 95) * 256 + (Math.random() - 0.5) * 3;
              const lean = (Math.random() - 0.5) * 14;
              const topY = 20 + Math.random() * 28;
              ctx.strokeStyle = i % 2 === 0 ? '#ece6be' : '#dcd4a4';
              ctx.lineWidth = 1.8;
              ctx.beginPath();
              ctx.moveTo(x, 128);
              ctx.quadraticCurveTo(x + lean * 0.4, (128 + topY) * 0.5, x + lean, topY);
              ctx.stroke();

              // Plump wheat ear head at stalk tip
              ctx.fillStyle = i % 3 === 0 ? '#fef9c3' : '#f5e8a4';
              ctx.beginPath();
              ctx.ellipse(x + lean, topY + 6, 3.0, 9.5, lean * 0.02, 0, Math.PI * 2);
              ctx.fill();

              // Fine whisker awns
              ctx.strokeStyle = '#fefce8';
              ctx.lineWidth = 0.9;
              ctx.beginPath();
              ctx.moveTo(x + lean, topY - 1);
              ctx.lineTo(x + lean + (Math.random() - 0.5) * 4, Math.max(2, topY - 11));
              ctx.stroke();
            }
            ctx.fillStyle = '#c2bc8c';
            ctx.fillRect(0, 94, 256, 34);
          }

          const tex = new THREE.CanvasTexture(cv);
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.ClampToEdgeWrapping;
          tex.repeat.set(3, 1);
          tex.encoding = THREE.sRGBEncoding;
          return tex;
        };
        this._cornRowTexV2 = mkCropTex(true);
        this._soyRowTexV2 = mkCropTex(false);
      }

      // Helper: sculpted crossed-card 3D crop row geometry (3 angled longitudinal foliage sheets + 4 cross-fins -> ZERO rectangular boxes!)
      const buildSculptedCropRowGeo = (rowW, rowH, rowLen) => {
        const positions = [];
        const normals = [];
        const uvs = [];
        const indices = [];
        let vOff = 0;

        const addQuad = (p0, p1, p2, p3, uRepeat) => {
          const e1 = new THREE.Vector3().subVectors(p1, p0);
          const e2 = new THREE.Vector3().subVectors(p2, p0);
          const n = new THREE.Vector3().crossVectors(e1, e2).normalize();
          positions.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z, p3.x, p3.y, p3.z);
          for (let k = 0; k < 4; k++) normals.push(n.x, n.y, n.z);
          uvs.push(0, 0, uRepeat, 0, uRepeat, 1, 0, 1);
          indices.push(vOff, vOff + 1, vOff + 2, vOff, vOff + 2, vOff + 3);
          vOff += 4;
        };

        const halfL = rowLen * 0.5;
        const hw = rowW * 0.5;
        // 3 overlapping V-splayed longitudinal stalk sheets (gives rich volume from side & top-down!)
        const sheets = [
          { bx: -hw * 0.42, tx: -hw * 0.95, h: rowH * 0.94 },
          { bx: 0, tx: 0, h: rowH * 1.04 },
          { bx: hw * 0.42, tx: hw * 0.95, h: rowH * 0.94 }
        ];
        for (const s of sheets) {
          addQuad(
            new THREE.Vector3(s.bx, 0, -halfL),
            new THREE.Vector3(s.bx, 0, halfL),
            new THREE.Vector3(s.tx, s.h, halfL),
            new THREE.Vector3(s.tx, s.h, -halfL),
            3.0
          );
        }
        // 4 angled cross-fins along the row so looking straight down or down-row looks dense & natural!
        for (let c = 0; c < 4; c++) {
          const cz = -halfL + ((c + 0.5) / 4) * rowLen;
          const tiltZ = (c % 2 === 0 ? 1 : -1) * 0.8;
          addQuad(
            new THREE.Vector3(-hw * 0.95, 0, cz - tiltZ),
            new THREE.Vector3(hw * 0.95, 0, cz + tiltZ),
            new THREE.Vector3(hw * 0.95, rowH * 0.96, cz + tiltZ),
            new THREE.Vector3(-hw * 0.95, rowH * 0.96, cz - tiltZ),
            0.8
          );
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        geo.setIndex(indices);
        return geo;
      };

      // 2. Collect 3D crop row placements across all valley corn & wheat fields (16m segments for crisp spraying & terrain hug!)
      const cornRows = [];
      const soyRows = [];
      const segLen = 16.0;
      const cornRowStep = 5.6;
      const soyRowStep = 5.2;

      for (let fi = 0; fi < fields.length; fi++) {
        const f = fields[fi];
        const isCorn = f.crop === 'corn';
        const step = isCorn ? cornRowStep : soyRowStep;
        const margin = 4.2;
        const targetArr = isCorn ? cornRows : soyRows;

        if (f.rowAxis === 'z') {
          for (let rx = f.minX + margin; rx <= f.maxX - margin; rx += step) {
            const slack = Math.max(0, f.maxZ - f.minZ - margin * 2 - Math.floor((f.maxZ - f.minZ - margin * 2 + segLen * 0.15) / segLen) * segLen) * 0.5;
            for (let rz = f.minZ + margin + slack + segLen * 0.5; rz <= f.maxZ - margin - segLen * 0.35; rz += segLen) {
              const yC = getTerrainHeight(rx, rz);
              const yA = getTerrainHeight(rx, rz - segLen * 0.45);
              const yB = getTerrainHeight(rx, rz + segLen * 0.45);
              const y = Math.max(yC, yA, yB);
              if (y < 0.0) continue;
              targetArr.push({ x: rx, y, z: rz, rotY: 0, shade: f.shade, fieldIdx: fi });
            }
          }
        } else {
          for (let rz = f.minZ + margin; rz <= f.maxZ - margin; rz += step) {
            const slack = Math.max(0, f.maxX - f.minX - margin * 2 - Math.floor((f.maxX - f.minX - margin * 2 + segLen * 0.15) / segLen) * segLen) * 0.5;
            for (let rx = f.minX + margin + slack + segLen * 0.5; rx <= f.maxX - margin - segLen * 0.35; rx += segLen) {
              const yC = getTerrainHeight(rx, rz);
              const yA = getTerrainHeight(rx - segLen * 0.45, rz);
              const yB = getTerrainHeight(rx + segLen * 0.45, rz);
              const y = Math.max(yC, yA, yB);
              if (y < 0.0) continue;
              targetArr.push({ x: rx, y, z: rz, rotY: Math.PI * 0.5, shade: f.shade, fieldIdx: fi });
            }
          }
        }
      }

      const dummy = new THREE.Object3D();
      const grad = getCelGradientTex();
      let cornInst = null;
      let soyInst = null;
      const cornOrigCols = [];
      const soyOrigCols = [];

      // Build 1 single InstancedMesh for ALL Cornfield 3D sculpted stalk rows (tall & proud above terrain!)
      if (cornRows.length > 0) {
        const cH = isWinter ? 1.1 : 3.65;
        const cornGeo = buildSculptedCropRowGeo(3.4, cH, segLen - 0.3);
        const cornMat = new THREE.MeshToonMaterial({
          color: 0xffffff,
          map: this._cornRowTexV2,
          gradientMap: grad,
          alphaTest: 0.42,
          side: THREE.DoubleSide
        });
        cornInst = new THREE.InstancedMesh(cornGeo, cornMat, cornRows.length);
        cornInst.frustumCulled = false;
        cornInst.castShadow = false;
        cornInst.receiveShadow = false;
        cornInst.userData._noCelOutline = true;
        const cornPalette = isWinter
          ? [new THREE.Color(0xc5b496), new THREE.Color(0xb8a88c), new THREE.Color(0xd2c4aa)]
          : isSummer
            ? [new THREE.Color(0x46962c), new THREE.Color(0x54a836), new THREE.Color(0x3a8424)]
            : [new THREE.Color(0xd9b048), new THREE.Color(0xc49c3c), new THREE.Color(0xb4a442)];
        for (let i = 0; i < cornRows.length; i++) {
          const r = cornRows[i];
          dummy.position.set(r.x, r.y + 0.06, r.z);
          dummy.rotation.set(0, r.rotY, 0);
          dummy.scale.set(1, 0.92 + ((i * 19) % 10) * 0.02, 1);
          dummy.updateMatrix();
          cornInst.setMatrixAt(i, dummy.matrix);
          const col = cornPalette[(r.shade + (i % 2)) % cornPalette.length].clone();
          cornInst.setColorAt(i, col);
          cornOrigCols.push(col);
        }
        cornInst.instanceMatrix.needsUpdate = true;
        if (cornInst.instanceColor) cornInst.instanceColor.needsUpdate = true;
        grp.add(cornInst);
      }

      // Build 1 single InstancedMesh for ALL Wheat 3D sculpted grain rows (tall & proud above terrain!)
      if (soyRows.length > 0) {
        const sH = isWinter ? 0.78 : 2.45;
        const soyGeo = buildSculptedCropRowGeo(3.6, sH, segLen - 0.3);
        const soyMat = new THREE.MeshToonMaterial({
          color: 0xffffff,
          map: this._soyRowTexV2,
          gradientMap: grad,
          alphaTest: 0.42,
          side: THREE.DoubleSide
        });
        soyInst = new THREE.InstancedMesh(soyGeo, soyMat, soyRows.length);
        soyInst.frustumCulled = false;
        soyInst.castShadow = false;
        soyInst.receiveShadow = false;
        soyInst.userData._noCelOutline = true;
        const soyPalette = isWinter
          ? [new THREE.Color(0xa6b4c2), new THREE.Color(0x9aa8b8), new THREE.Color(0xb4c0cc)]
          : isSummer
            ? [new THREE.Color(0xd8b94c), new THREE.Color(0xc9a83e), new THREE.Color(0xe2c75e)]
            : [new THREE.Color(0xd6aa3a), new THREE.Color(0xc29832), new THREE.Color(0xe0ba4e)];
        for (let i = 0; i < soyRows.length; i++) {
          const r = soyRows[i];
          dummy.position.set(r.x, r.y + 0.06, r.z);
          dummy.rotation.set(0, r.rotY, 0);
          dummy.scale.set(1, 0.90 + ((i * 13) % 10) * 0.024, 1);
          dummy.updateMatrix();
          soyInst.setMatrixAt(i, dummy.matrix);
          const col = soyPalette[(r.shade + (i % 2)) % soyPalette.length].clone();
          soyInst.setColorAt(i, col);
          soyOrigCols.push(col);
        }
        soyInst.instanceMatrix.needsUpdate = true;
        if (soyInst.instanceColor) soyInst.instanceColor.needsUpdate = true;
        grp.add(soyInst);
      }

      this._farmCropData = { cornInst, cornRows, cornOrigCols, soyInst, soyRows, soyOrigCols };

      // 3. Park cel-shaded Tractors at the Home Barn, every Woodland Farm/Ranch & select Field Access Turnouts!
      const tractorVariants = ['green', 'red', 'blue'];
      const placeTractor = (tx, tz, rotY, variant) => {
        const ty = getTerrainHeight(tx, tz);
        if (ty < -0.2) return;
        const tr = this._createTractorModel(variant);
        tr.position.set(tx, ty, tz);
        tr.rotation.y = rotY;
        // Only cast dynamic shadows near the home farmstead (keeps shadow pass ultra-lean!)
        if (Math.hypot(tx, tz) > 140) {
          tr.traverse((o) => {
            if (o.isMesh) {
              o.castShadow = false;
              o.userData._noCelOutline = true;
            }
          });
        }
        grp.add(tr);
      };

      // Home Farmstead / Red Barn yard (visible right near spawn & fuel pad, clear of silo!)
      placeTractor(26.5, -55.5, 0.48, 'green');
      placeTractor(32.5, -69.5, -1.05, 'red');

      // Every Woodland Farm & Ranch gets 1 parked tractor right in its yard (keeps draw calls lean!)
      const clearings = (MAP_STATE && MAP_STATE.woodlandClearings) || [];
      let tIdx = 0;
      for (let ci = 0; ci < clearings.length; ci++) {
        const cl = clearings[ci];
        if (cl.type !== 'farm' && cl.type !== 'ranch') continue;
        const cosR = Math.cos(cl.rotY);
        const sinR = Math.sin(cl.rotY);
        const lx1 = 8;
        const lz1 = 12;
        placeTractor(
          cl.x + lx1 * cosR + lz1 * sinR,
          cl.z - lx1 * sinR + lz1 * cosR,
          cl.rotY + 0.55,
          tractorVariants[tIdx++ % tractorVariants.length]
        );
      }

      // Park 2 hero tractors along select field access-road turnouts beside the giant corn & soybean fields
      const fieldStep = Math.max(1, Math.floor(fields.length / 2));
      for (let fi = 0; fi < fields.length && fi < fieldStep * 2; fi += fieldStep) {
        const f = fields[fi];
        const tx = f.minX - 2.6;
        const tz = f.cz;
        const rotY = f.rowAxis === 'z' ? 0 : Math.PI * 0.5;
        placeTractor(tx, tz, rotY, tractorVariants[tIdx++ % tractorVariants.length]);
      }

      this.mapGroup.add(grp);
    }

    _buildWoodlandSettlements() {
      if (!this._wfWindmills) this._wfWindmills = [];
      if (!this.wildfireStructures) this.wildfireStructures = [];
      this.farmAnimals = [];
      this._buildDirtRoadNetwork();
      const clearings = (MAP_STATE && MAP_STATE.woodlandClearings) || [];
      if (clearings.length === 0) return;
      for (let i = 0; i < clearings.length; i++) {
        const c = clearings[i];
        const prevLen = this.wildfireStructures.length;
        if (c.type === 'cabin') {
          this._buildCelCabin(c.x, c.z, c.rotY, i);
        } else if (c.type === 'farm') {
          this._buildCelFarm(c.x, c.z, c.rotY, i);
        } else {
          this._buildCelRanch(c.x, c.z, c.rotY, i);
        }
        // Keep scenic woodland settlements separate from wildfire defense target list
        if (this.wildfireStructures.length > prevLen) {
          this.wildfireStructures.length = prevLen;
        }
      }
    }

    _buildHighwayAndTruck() {
      const roadGroup = new THREE.Group();

      // Gravel turnout apron tucked deeper into the grassy east shoulder for BOTH the 18-wheeler & mobile helipad refueling rig
      const turnoutGeo = new THREE.PlaneGeometry(17.0, 104);
      turnoutGeo.rotateX(-Math.PI / 2);
      const turnoutMat = new THREE.MeshToonMaterial({
        color: 0xffffff,
        gradientMap: getCelGradientTex(),
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      });
      const turnoutU = { uT: { value: 0 }, uGustDir: { value: new THREE.Vector2(1, 0) } };
      turnoutMat.customProgramCacheKey = () => 'hh-turnout';
      turnoutMat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, turnoutU);
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec2 vLoc; varying vec2 vWld; varying float vDst;')
          .replace('#include <project_vertex>', '#include <project_vertex>\nvLoc = position.xz; vWld = (modelMatrix * vec4(position, 1.0)).xz; vDst = -mvPosition.z;');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', `#include <common>\nvarying vec2 vLoc; varying vec2 vWld; varying float vDst;\n${window.HHLook.GLSL_WIND}\n${window.HHLook.GLSL_SOIL}`)
          .replace('#include <color_fragment>', `#include <color_fragment>
            float near = 1.0 - smoothstep(26.0, 80.0, vDst);
            vec3 gBase = vec3(0.262, 0.236, 0.205);
            vec3 gc = hhSoil(vWld + 200.0, gBase, near);
            // wheel tracks: two trucks' worth, wandering a little, pressed darker with a pale ridge beside them
            float wander = (hhN(vec2(vLoc.y * 0.06, 3.0)) - 0.5) * 1.1;
            float tr = 9.0;
            for (int i = 0; i < 4; i++) { float c = -4.6 + float(i) * 2.15 + (i > 1 ? 1.1 : 0.0); tr = min(tr, abs(vLoc.x - c - wander)); }
            tr += (hhN(vWld * 1.7) - 0.5) * 0.30;
            gc = mix(gc, gBase * 1.16, (1.0 - smoothstep(0.62, 0.68, tr)) * 0.75);
            gc = mix(gc, gBase * 0.74, 1.0 - smoothstep(0.42, 0.47, tr));
            vec2 st = hhStone(vWld + 77.0, 0.40, 0.55, 0.07, 0.15);
            gc = mix(gc, gBase * 0.58, st.x * 0.8 * near);
            gc = mix(gc, vec3(0.40, 0.385, 0.36), st.x * st.y * 0.9 * near);
            float rim = min(8.5 - abs(vLoc.x), (52.0 - abs(vLoc.y)) * 0.45);
            rim += (hhN(vWld * 0.33) - 0.5) * 2.6 + (hhN(vWld * 1.5) - 0.5) * 0.9 - 1.1;
            if (vLoc.x < -5.5) rim = max(rim, 1.0) * step(0.0, 52.0 - abs(vLoc.y) - 3.0 * hhN(vWld * 0.4));
            gc *= mix(0.74, 1.0, smoothstep(0.30, 0.36, rim));
            diffuseColor.rgb = gc;
            diffuseColor.a = smoothstep(0.0, 0.07, rim);`);
      };
      const turnout = new THREE.Mesh(turnoutGeo, turnoutMat);
      turnout.position.set(HIGHWAY_X + 14.2, 0.08, -4);
      turnout.receiveShadow = true;
      roadGroup.add(turnout);

      // High-vis orange safety cones marking the grassy shoulder turnout boundary (well clear of active highway lanes!)
      const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 });
      const coneStripeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
      [
        [HIGHWAY_X + 7.2, -38],
        [HIGHWAY_X + 7.2, -8],
        [HIGHWAY_X + 7.2, 28],
        [HIGHWAY_X - 6.4, -38],
        [HIGHWAY_X - 6.4, 28]
      ].forEach(([cx, cz]) => {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.72, 8), coneMat);
        cone.position.set(cx, 0.36, cz);
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.14, 8), coneStripeMat);
        band.position.set(cx, 0.46, cz);
        roadGroup.add(cone, band);
      });

      // Yellow diamond road warning signs approaching the tree-loading zone
      const signPostMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.6 });
      const signYellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
      [-54, 42].forEach((sz) => {
        const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6), signPostMat);
        sp.position.set(HIGHWAY_X + 7.8, 1.3, sz);
        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.05), signYellow);
        plate.position.set(HIGHWAY_X + 7.8, 2.45, sz);
        plate.rotation.z = Math.PI / 4;
        roadGroup.add(sp, plate);
      });

      // =========================================================================
      // Shared High-Polygon Semi-Truck Materials, Procedural Textures & Builders
      // =========================================================================
      const truckDark = new THREE.MeshStandardMaterial({ color: 0x1a202c, roughness: 0.8, metalness: 0.3 });
      const frameSteel = new THREE.MeshStandardMaterial({ color: 0x262f3d, roughness: 0.65, metalness: 0.55 });
      const tireRubber = new THREE.MeshStandardMaterial({ color: 0x111419, roughness: 0.94, metalness: 0.04 });
      const chromeMat = new THREE.MeshPhysicalMaterial({
        color: 0xe2e8f0,
        roughness: 0.14,
        metalness: 0.94,
        clearcoat: 0.5
      });
      const alloyMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.25, metalness: 0.85 });
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0x131d2d,
        roughness: 0.08,
        metalness: 0.2,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05
      });
      const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
      const amberLightMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
      const redLightMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      const greenLightMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
      const mudflapMat = new THREE.MeshStandardMaterial({ color: 0x0f1216, roughness: 0.92 });
      const hoseMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.72 });

      // Procedural Red/White DOT Reflective Conspicuity Tape Texture
      const dotCanvas = document.createElement('canvas');
      dotCanvas.width = 256;
      dotCanvas.height = 16;
      const dotCtx = dotCanvas.getContext('2d');
      for (let x = 0; x < 256; x += 32) {
        dotCtx.fillStyle = (x / 32) % 2 === 0 ? '#dc2626' : '#f8fafc';
        dotCtx.fillRect(x, 0, 32, 16);
      }
      const dotTex = new THREE.CanvasTexture(dotCanvas);
      dotTex.wrapS = THREE.RepeatWrapping;
      dotTex.repeat.set(8, 1);
      const dotStripeMat = new THREE.MeshStandardMaterial({
        map: dotTex,
        emissive: 0x450a0a,
        emissiveIntensity: 0.25,
        roughness: 0.35
      });

      // Procedural Perforated Exhaust Heat-Shield Texture
      const perfCanvas = document.createElement('canvas');
      perfCanvas.width = 64;
      perfCanvas.height = 128;
      const perfCtx = perfCanvas.getContext('2d');
      perfCtx.fillStyle = '#cbd5e1';
      perfCtx.fillRect(0, 0, 64, 128);
      perfCtx.fillStyle = '#1e293b';
      for (let py = 4; py < 128; py += 8) {
        for (let px = (py % 16 === 0 ? 4 : 8); px < 64; px += 8) {
          perfCtx.beginPath();
          perfCtx.arc(px, py, 2.2, 0, Math.PI * 2);
          perfCtx.fill();
        }
      }
      const perfTex = new THREE.CanvasTexture(perfCanvas);
      perfTex.wrapS = THREE.RepeatWrapping;
      perfTex.wrapT = THREE.RepeatWrapping;
      const heatShieldMat = new THREE.MeshStandardMaterial({
        map: perfTex,
        roughness: 0.28,
        metalness: 0.85
      });

      // Procedural Non-Skid Steel Helipad Deck Texture ('H' in Circle + Hazard Chevrons + Stencils)
      const padCanvas = document.createElement('canvas');
      padCanvas.width = 512;
      padCanvas.height = 512;
      const padCtx = padCanvas.getContext('2d');
      padCtx.fillStyle = '#2d3748';
      padCtx.fillRect(0, 0, 512, 512);
      // Subtle diamond-plate steel grip pattern
      padCtx.strokeStyle = 'rgba(255,255,255,0.05)';
      padCtx.lineWidth = 1.5;
      for (let y = 8; y < 512; y += 16) {
        for (let x = 8; x < 512; x += 16) {
          padCtx.beginPath();
          padCtx.moveTo(x - 4, y);
          padCtx.lineTo(x + 4, y);
          padCtx.moveTo(x, y - 4);
          padCtx.lineTo(x, y + 4);
          padCtx.stroke();
        }
      }
      // Yellow/black safety border + hazard corners
      padCtx.strokeStyle = '#facc15';
      padCtx.lineWidth = 14;
      padCtx.strokeRect(20, 20, 472, 472);
      // Center aiming circle + crisp 'H'
      padCtx.strokeStyle = 'rgba(250, 204, 21, 0.92)';
      padCtx.lineWidth = 16;
      padCtx.beginPath();
      padCtx.arc(256, 256, 155, 0, Math.PI * 2);
      padCtx.stroke();
      padCtx.fillStyle = '#f8fafc';
      padCtx.fillRect(174, 158, 34, 196);
      padCtx.fillRect(304, 158, 34, 196);
      padCtx.fillRect(174, 238, 164, 36);
      // Aviation deck markings
      padCtx.fillStyle = '#facc15';
      padCtx.font = 'bold 22px Consolas, monospace';
      padCtx.textAlign = 'center';
      padCtx.fillText('AVGAS 100LL · MAX 2500 LBS', 256, 464);
      padCtx.fillText('MOBILE HELIPAD', 256, 62);
      const padTex = new THREE.CanvasTexture(padCanvas);
      padTex.anisotropy = 8;

      // Procedural AVGAS 100LL Tank Livery Texture
      const tankCanvas = document.createElement('canvas');
      tankCanvas.width = 512;
      tankCanvas.height = 256;
      const tCtx = tankCanvas.getContext('2d');
      tCtx.fillStyle = '#f1f5f9';
      tCtx.fillRect(0, 0, 512, 256);
      tCtx.fillStyle = '#dc2626';
      tCtx.fillRect(0, 96, 512, 52);
      tCtx.fillStyle = '#f8fafc';
      tCtx.font = 'bold 34px "Segoe UI", sans-serif';
      tCtx.textAlign = 'center';
      tCtx.fillText('AVGAS 100LL  ·  FLAMMABLE', 256, 134);
      tCtx.fillStyle = '#1e293b';
      tCtx.font = 'bold 18px Consolas, monospace';
      tCtx.fillText('NO SMOKING WITHIN 50 FT', 256, 180);
      const avgasTex = new THREE.CanvasTexture(tankCanvas);

      // High-Polygon Heavy Semi Wheel (Single Steer OR Dual Drive/Trailer with Alcoa Dish Rim & Lug Nuts!)
      const buildSemiWheel = (isDual, sideSign) => {
        const g = new THREE.Group();
        const addSingleTire = (xPos, showOuterRim) => {
          const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.28, 20), tireRubber);
          tire.rotation.z = Math.PI / 2;
          tire.position.x = xPos;
          tire.castShadow = true;
          g.add(tire);

          // Rounded sidewall shoulder torus rings
          [-0.125, 0.125].forEach((sw) => {
            const wall = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.068, 8, 20), tireRubber);
            wall.rotation.y = Math.PI / 2;
            wall.position.x = xPos + sw;
            g.add(wall);
          });

          if (showOuterRim) {
            const faceDir = sideSign;
            const rimOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 18), alloyMat);
            rimOuter.rotation.z = Math.PI / 2;
            rimOuter.position.x = xPos + faceDir * 0.115;
            g.add(rimOuter);

            const rimDish = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.29, 0.09, 16), truckDark);
            rimDish.rotation.z = Math.PI / 2;
            rimDish.position.x = xPos + faceDir * 0.135;
            g.add(rimDish);

            const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.14, 14), chromeMat);
            hubCap.rotation.z = Math.PI / 2;
            hubCap.position.x = xPos + faceDir * 0.14;
            g.add(hubCap);

            // 8 Radial Chrome Lug Nuts
            for (let l = 0; l < 8; l++) {
              const ang = (l / 8) * Math.PI * 2;
              const lug = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.045, 6), chromeMat);
              lug.rotation.z = Math.PI / 2;
              lug.position.set(xPos + faceDir * 0.165, Math.cos(ang) * 0.185, Math.sin(ang) * 0.185);
              g.add(lug);
            }
          }
        };

        if (isDual) {
          addSingleTire(-sideSign * 0.165, false);
          addSingleTire(sideSign * 0.165, true);
        } else {
          addSingleTire(0, true);
        }
        return g;
      };

      // Curved Front Fender Extruded Profile Helper (matching the 3-view classic semi arch!)
      const makeCurvedFenderGeo = () => {
        const s = new THREE.Shape();
        s.moveTo(-0.82, 0.15);
        s.lineTo(-0.74, 0.82);
        s.quadraticCurveTo(-0.55, 1.38, 0.0, 1.42);
        s.quadraticCurveTo(0.62, 1.38, 0.8, 0.85);
        s.lineTo(0.84, 0.32);
        s.lineTo(0.68, 0.32);
        s.lineTo(0.64, 0.78);
        s.quadraticCurveTo(0.48, 1.24, 0.0, 1.26);
        s.quadraticCurveTo(-0.44, 1.24, -0.58, 0.78);
        s.lineTo(-0.66, 0.15);
        s.closePath();
        const geo = new THREE.ExtrudeGeometry(s, {
          depth: 0.46,
          bevelEnabled: true,
          bevelThickness: 0.03,
          bevelSize: 0.03,
          bevelSegments: 2
        });
        // Rotate so extruded width runs along X and arch curves along +Z forward
        geo.rotateY(-Math.PI / 2);
        geo.translate(0.23, 0, 0);
        return geo;
      };
      const sharedFenderGeo = makeCurvedFenderGeo();

      /**
       * Builds a faithful, high-polygon Peterbilt/Kenworth-style Conventional Semi Tractor
       * modeled from the 3-view reference image (+Z forward nose, y=0 ground):
       * - Sculpted long-nose hood, upright chrome slatted grille, chrome bumper w/ fog lamps
       * - Curved wheel-arch fenders w/ dual rectangular chrome headlights & mudflaps
       * - Twin cylindrical chrome side air cleaners w/ intake elbows
       * - Split 2-piece windshield w/ chrome divider, wipers, sun visor brow, 5 amber lights, air horns
       * - West Coast chrome side mirrors w/ spotters & CB whip antennas
       * - Twin vertical chrome exhaust stacks w/ perforated heat shields & mitered tips
       * - Aluminum saddle fuel tanks, battery step boxes, optional curved-roof Sleeper Cab + Fifth Wheel
       */
      const buildConventionalSemiTractor = (opts) => {
        const g = new THREE.Group();
        const bodyMat = new THREE.MeshPhysicalMaterial({
          color: opts.bodyColor,
          roughness: 0.28,
          metalness: 0.25,
          clearcoat: 0.75
        });
        const accentMat = new THREE.MeshPhysicalMaterial({
          color: opts.accentColor,
          roughness: 0.32,
          metalness: 0.22,
          clearcoat: 0.65
        });

        // 1. Heavy Twin Longitudinal C-Channel Steel Frame Rails
        const railLen = opts.frameLength || 8.4;
        const railCenterZ = opts.frameCenterZ !== undefined ? opts.frameCenterZ : 0.45;
        [-0.48, 0.48].forEach((rx) => {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, railLen), frameSteel);
          rail.position.set(rx, 0.88, railCenterZ);
          rail.castShadow = true;
          g.add(rail);
        });
        // Frame crossmembers
        for (let cz = railCenterZ - railLen * 0.42; cz <= railCenterZ + railLen * 0.42; cz += 1.45) {
          const cm = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.22, 0.16), frameSteel);
          cm.position.set(0, 0.88, cz);
          g.add(cm);
        }

        // 2. Front Steer Axle + 2 Alcoa Wheels (z = +3.45)
        const steerAxle = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 0.18), frameSteel);
        steerAxle.position.set(0, 0.56, 3.45);
        g.add(steerAxle);
        [-1, 1].forEach((s) => {
          const w = buildSemiWheel(false, s);
          w.position.set(s * 1.18, 0.56, 3.45);
          g.add(w);
        });

        // 3. Heavy Chrome Front Bumper + Fog Lights + Tow Hooks (z = +4.55)
        const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.46, 0.22), chromeMat);
        bumper.position.set(0, 0.76, 4.55);
        bumper.castShadow = true;
        // Wrap-around bumper end caps
        [-1.34, 1.34].forEach((bx) => {
          const cap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.46, 0.42), chromeMat);
          cap.position.set(bx, 0.76, 4.38);
          g.add(cap);
        });
        [-0.85, 0.85].forEach((fx) => {
          const fog = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.05), headlightMat);
          fog.position.set(fx, 0.74, 4.66);
          const hook = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.18), truckDark);
          hook.position.set(fx * 0.52, 0.66, 4.65);
          g.add(fog, hook);
        });
        g.add(bumper);

        // 4. Tall Upright Chrome Radiator Surround + Recessed Slatted Grille (z = +4.32)
        const grilleFrame = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.36, 0.24), chromeMat);
        grilleFrame.position.set(0, 1.66, 4.26);
        grilleFrame.castShadow = true;
        const grilleRecess = new THREE.Mesh(new THREE.BoxGeometry(1.28, 1.16, 0.08), truckDark);
        grilleRecess.position.set(0, 1.66, 4.35);
        g.add(grilleFrame, grilleRecess);
        // Horizontal & vertical chrome grille bars
        for (let gy = 1.18; gy <= 2.14; gy += 0.11) {
          const bar = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.025, 0.04), chromeMat);
          bar.position.set(0, gy, 4.39);
          g.add(bar);
        }
        [-0.36, 0, 0.36].forEach((gx) => {
          const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.032, 1.16, 0.045), chromeMat);
          vBar.position.set(gx, 1.66, 4.39);
          g.add(vBar);
        });
        // Classic hood ornament on radiator crest
        const ornament = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 6), chromeMat);
        ornament.rotation.x = Math.PI * 0.35;
        ornament.position.set(0, 2.38, 4.3);
        g.add(ornament);

        // 5. Sculpted Long-Nose Hood + Raised Power Crown + Side Vents (z = +2.05 .. +4.25)
        const hoodMain = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.18, 2.22), bodyMat);
        hoodMain.position.set(0, 1.66, 3.12);
        hoodMain.castShadow = true;
        const hoodCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 2.22, 12, 1, false, -Math.PI / 2, Math.PI), bodyMat);
        hoodCrown.rotation.x = Math.PI / 2;
        hoodCrown.scale.set(0.95, 1.0, 0.24);
        hoodCrown.position.set(0, 2.24, 3.12);
        const hoodStripe = new THREE.Mesh(new THREE.BoxGeometry(1.51, 0.16, 2.18), accentMat);
        hoodStripe.position.set(0, 1.72, 3.12);
        const hoodSpine = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 2.12), chromeMat);
        hoodSpine.position.set(0, 2.4, 3.12);
        g.add(hoodMain, hoodCrown, hoodStripe, hoodSpine);

        // 6. Curved Wheel-Arch Front Fenders + Dual Rectangular Chrome Headlights + Amber Signals
        [-1, 1].forEach((s) => {
          const fender = new THREE.Mesh(sharedFenderGeo, bodyMat);
          fender.position.set(s * 1.06, 0.0, 3.45);
          fender.castShadow = true;
          g.add(fender);

          // Inner fender splash apron
          const apron = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.72, 1.48), bodyMat);
          apron.position.set(s * 0.88, 1.06, 3.32);
          g.add(apron);

          // Front mudflap behind steer tire
          const fFlap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.04), mudflapMat);
          fFlap.position.set(s * 1.16, 0.36, 2.66);
          g.add(fFlap);

          // Dual rectangular chrome headlight pod mounted on front fender face
          const hlHousing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.22), chromeMat);
          hlHousing.position.set(s * 1.04, 1.24, 4.18);
          const hlLensA = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.04), headlightMat);
          hlLensA.position.set(s * 0.94, 1.24, 4.29);
          const hlLensB = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.04), headlightMat);
          hlLensB.position.set(s * 1.14, 1.24, 4.29);
          const turnPod = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.12), amberLightMat);
          turnPod.position.set(s * 1.22, 1.42, 4.02);
          g.add(hlHousing, hlLensA, hlLensB, turnPod);

          // Soft optical lens flare right on the dual chrome headlight pod (zero geometric cone!)
          const tFlare = makeOpticalFlare(0xffe8b5, 0.95, 0.76);
          tFlare.position.set(s * 1.04, 1.24, 4.38);
          g.add(tFlare);
          NIGHT_LIGHTS.vehicleFlares.push(tFlare);

          // Iconic Twin Cylindrical Chrome Air Cleaners between hood and cab doors!
          const airCan = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.78, 16), chromeMat);
          airCan.position.set(s * 1.06, 1.98, 2.22);
          airCan.castShadow = true;
          const airCap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.09, 16), chromeMat);
          airCap.position.set(s * 1.06, 2.4, 2.22);
          const airPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.38, 10), truckDark);
          airPipe.rotation.z = Math.PI / 2;
          airPipe.position.set(s * 0.85, 1.85, 2.22);
          g.add(airCan, airCap, airPipe);
        });

        // 7. Sculpted Day Cab + Split Windshield + Chrome Visor + 5 Amber Marker Lights + Air Horns
        const cabBase = new THREE.Mesh(new THREE.BoxGeometry(2.26, 1.92, 1.62), bodyMat);
        cabBase.position.set(0, 2.08, 1.25);
        cabBase.castShadow = true;
        const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.18, 1.56), bodyMat);
        cabRoof.position.set(0, 3.08, 1.25);
        const cabStripe = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.22, 1.64), accentMat);
        cabStripe.position.set(0, 1.72, 1.25);
        g.add(cabBase, cabRoof, cabStripe);

        // Split 2-Piece Angled Windshield + Chrome Center Divider + Twin Wipers
        [-0.5, 0.5].forEach((wx) => {
          const pane = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.72, 0.06), glassMat);
          pane.position.set(wx, 2.58, 2.06);
          pane.rotation.x = -0.14;
          const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.025, 0.03), truckDark);
          wiper.position.set(wx, 2.28, 2.1);
          wiper.rotation.z = 0.24;
          g.add(pane, wiper);
        });
        const wsDivider = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.76, 0.09), chromeMat);
        wsDivider.position.set(0, 2.58, 2.07);
        wsDivider.rotation.x = -0.14;
        // Chrome Sun Visor Brow above windshield
        const sunVisor = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.22, 0.36), chromeMat);
        sunVisor.position.set(0, 3.02, 2.15);
        sunVisor.rotation.x = 0.32;
        g.add(wsDivider, sunVisor);

        // 5 Amber Roof Clearance Lights + Dual Chrome Air Horns
        [-0.78, -0.34, 0, 0.34, 0.78].forEach((lx) => {
          const cl = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), amberLightMat);
          cl.scale.set(1.2, 0.7, 1.5);
          cl.position.set(lx, 3.2, 1.98);
          g.add(cl);
        });
        [-0.56, 0.56].forEach((hx) => {
          const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.085, 0.58, 10), chromeMat);
          horn.rotation.x = Math.PI / 2;
          horn.position.set(hx, 3.24, 1.55);
          g.add(horn);
        });

        // Side Door Windows, Chrome Grab Handles, West Coast Mirrors & CB Whip Antennas
        [-1, 1].forEach((s) => {
          const doorWin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.66, 0.94), glassMat);
          doorWin.position.set(s * 1.13, 2.56, 1.38);
          const doorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.2), chromeMat);
          doorHandle.position.set(s * 1.16, 1.98, 1.12);
          const grabBar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.72, 8), chromeMat);
          grabBar.position.set(s * 1.18, 2.15, 0.72);
          g.add(doorWin, doorHandle, grabBar);

          // West Coast Chrome Side Mirror Assembly + Convex Spotter + CB Antenna
          const mArmTop = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, 0.03), chromeMat);
          mArmTop.position.set(s * 1.32, 2.86, 1.84);
          const mArmBot = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, 0.03), chromeMat);
          mArmBot.position.set(s * 1.32, 2.26, 1.84);
          const mHead = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.52, 0.2), chromeMat);
          mHead.position.set(s * 1.48, 2.56, 1.84);
          const spotter = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 12), chromeMat);
          spotter.rotation.x = Math.PI / 2;
          spotter.position.set(s * 1.48, 2.18, 1.84);
          const cbWhip = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 1.35, 6), chromeMat);
          cbWhip.position.set(s * 1.46, 3.35, 1.82);
          cbWhip.rotation.x = -0.18;
          g.add(mArmTop, mArmBot, mHead, spotter, cbWhip);

          // Twin Tall Vertical Chrome Exhaust Stacks with Perforated Heat Shields!
          const stackPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 3.1, 14), chromeMat);
          stackPipe.position.set(s * 1.28, 2.48, 0.62);
          stackPipe.castShadow = true;
          const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 1.35, 14), heatShieldMat);
          shield.position.set(s * 1.28, 1.92, 0.62);
          const stackTip = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.086, 0.28, 12), chromeMat);
          stackTip.position.set(s * 1.33, 4.08, 0.56);
          stackTip.rotation.z = -s * 0.35;
          stackTip.rotation.x = -0.22;
          g.add(stackPipe, shield, stackTip);

          // Aluminum Entry Step Box + Polished Cylindrical Saddle Fuel Tanks!
          const stepBox = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.52, 1.15), alloyMat);
          stepBox.position.set(s * 1.02, 0.88, 1.42);
          stepBox.castShadow = true;
          const saddleTank = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.65, 16), chromeMat);
          saddleTank.rotation.x = Math.PI / 2;
          saddleTank.position.set(s * 0.98, 0.84, 0.0);
          saddleTank.castShadow = true;
          [-0.5, 0.5].forEach((tz) => {
            const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.375, 0.375, 0.07, 16), truckDark);
            strap.rotation.x = Math.PI / 2;
            strap.position.set(s * 0.98, 0.84, tz);
            g.add(strap);
          });
          g.add(stepBox, saddleTank);
        });

        // 8. Optional High-Roof Aerodynamic Sleeper Cab (matches 3-view reference drawing!)
        if (opts.hasSleeper) {
          const sleeperBody = new THREE.Mesh(new THREE.BoxGeometry(2.38, 2.15, 2.08), bodyMat);
          sleeperBody.position.set(0, 2.2, -0.58);
          sleeperBody.castShadow = true;
          const sleeperStripe = new THREE.Mesh(new THREE.BoxGeometry(2.41, 0.22, 2.1), accentMat);
          sleeperStripe.position.set(0, 1.72, -0.58);
          g.add(sleeperBody, sleeperStripe);

          // Swept Curved Aerodynamic Roof Deflector Fairing (ExtrudeGeometry matching reference!)
          const fairShape = new THREE.Shape();
          fairShape.moveTo(-1.04, 0);
          fairShape.lineTo(1.04, 0);
          fairShape.quadraticCurveTo(0.82, 0.88, -1.04, 1.02);
          fairShape.closePath();
          const fairGeo = new THREE.ExtrudeGeometry(fairShape, { depth: 2.28, bevelEnabled: false });
          fairGeo.rotateY(-Math.PI / 2);
          fairGeo.translate(1.14, 3.24, -0.58);
          const fairing = new THREE.Mesh(fairGeo, bodyMat);
          fairing.castShadow = true;
          g.add(fairing);

          // Sleeper side baggage doors + small upper side windows
          [-1, 1].forEach((s) => {
            const sDoor = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.92, 0.68), truckDark);
            sDoor.position.set(s * 1.19, 1.98, -0.45);
            const sDoorInner = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.86, 0.62), bodyMat);
            sDoorInner.position.set(s * 1.195, 1.98, -0.45);
            const sWin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.56), glassMat);
            sWin.position.set(s * 1.2, 2.86, -0.68);
            g.add(sDoor, sDoorInner, sWin);
          });
        }

        // 9. Optional Tandem Rear Drive Axles (8 Dual Tires!) + Fifth-Wheel Hitch Plate
        if (opts.rearAxleZs) {
          opts.rearAxleZs.forEach((az) => {
            const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.2, 10), frameSteel);
            axle.rotation.z = Math.PI / 2;
            axle.position.set(0, 0.56, az);
            g.add(axle);
            [-1, 1].forEach((s) => {
              const dualW = buildSemiWheel(true, s);
              dualW.position.set(s * 1.08, 0.56, az);
              g.add(dualW);
            });
          });

          // Rear rubber mudflaps behind rearmost tractor axle
          const rearMostZ = Math.min(...opts.rearAxleZs);
          [-1.08, 1.08].forEach((mx) => {
            const flap = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.68, 0.05), mudflapMat);
            flap.position.set(mx, 0.44, rearMostZ - 0.72);
            g.add(flap);
          });
        }

        if (opts.hasFifthWheel) {
          const fwZ = opts.fifthWheelZ !== undefined ? opts.fifthWheelZ : -3.15;
          const fwMount = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.24, 1.12), frameSteel);
          fwMount.position.set(0, 1.12, fwZ);
          const fwPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.58, 0.12, 18), truckDark);
          fwPlate.position.set(0, 1.28, fwZ);
          g.add(fwMount, fwPlate);
        }

        // Ultra-Soft Forward Headlight SpotLight washing the highway asphalt & turnout in warm tungsten light!
        const truckSpot = new THREE.SpotLight(0xffe6b5, 1.9, 58, Math.PI / 3.2, 0.94, 1.6);
        truckSpot.position.set(0, 1.32, 4.46);
        const spotTarget = new THREE.Object3D();
        spotTarget.position.set(0, -0.4, 24.0);
        g.add(spotTarget);
        truckSpot.target = spotTarget;
        g.add(truckSpot);
        NIGHT_LIGHTS.truckSpots.push(truckSpot);

        return g;
      };

      // =========================================================================
      // 1st Truck: 18-WHEELER OREGON LOGGING SEMI + LONG OPEN-TOP DUMP TRAILER
      // Parked on the highway turnout at TRUCK_POS (-8.8, 0, -22)
      // =========================================================================
      const truck = new THREE.Group();
      truck.position.copy(TRUCK_POS);

      const forestAmberMat = new THREE.MeshPhysicalMaterial({
        color: 0xd99b06,
        roughness: 0.34,
        metalness: 0.28,
        clearcoat: 0.65
      });
      const forestGreenMat = new THREE.MeshPhysicalMaterial({
        color: 0x165b33,
        roughness: 0.36,
        metalness: 0.24,
        clearcoat: 0.55
      });
      const dumpBodySteel = new THREE.MeshStandardMaterial({
        color: 0xc28608,
        roughness: 0.48,
        metalness: 0.38
      });

      // A. Conventional Sleeper Semi Tractor (10 wheels: 2 steer + 8 tandem dual drive)
      const tractor = buildConventionalSemiTractor({
        bodyColor: 0xd99b06,
        accentColor: 0x165b33,
        hasSleeper: true,
        hasFifthWheel: true,
        fifthWheelZ: -3.15,
        frameLength: 8.6,
        frameCenterZ: 0.3,
        rearAxleZs: [-2.45, -3.85]
      });
      tractor.position.set(0, 0, 4.8);
      truck.add(tractor);

      // B. Long 13.4m Open-Top Dump Trailer (8 rear dual wheels -> True 18-Wheeler!)
      // Spans local z = -11.6 .. +1.85 (centered at z = -4.9 -> matches TRUCK_DROP_POS!)
      const trailer = new THREE.Group();

      // Main longitudinal trailer steel frame rails + gooseneck apron over fifth wheel
      [-0.58, 0.58].forEach((tx) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 13.1), frameSteel);
        rail.position.set(tx, 1.18, -4.9);
        rail.castShadow = true;
        trailer.add(rail);
      });
      const kingpinApron = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.16, 2.2), frameSteel);
      kingpinApron.position.set(0, 1.36, 0.85);
      trailer.add(kingpinApron);

      // Twin Vertical Landing Gear Crank Legs w/ Sand Shoes & Cross-Brace (z = -0.85)
      [-0.86, 0.86].forEach((lx) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.92, 0.14), frameSteel);
        leg.position.set(lx, 0.72, -0.85);
        const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.38), frameSteel);
        shoe.position.set(lx, 0.24, -0.85);
        trailer.add(leg, shoe);
      });
      const lgCross = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.08, 0.08), frameSteel);
      lgCross.position.set(0, 0.65, -0.85);
      const lgCrank = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.32, 8), chromeMat);
      lgCrank.rotation.z = Math.PI / 2;
      lgCrank.position.set(1.06, 0.78, -0.85);
      trailer.add(lgCross, lgCrank);

      // Heavy Steel Open-Top Dump Bed Floor + Angled Inner Hopper Chamfers
      const bedLen = 13.3;
      const bedCenterZ = -4.9;
      const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.24, bedLen), truckDark);
      bedFloor.position.set(0, 1.46, bedCenterZ);
      bedFloor.receiveShadow = true;
      trailer.add(bedFloor);

      // High-Wall Corrugated/Ribbed Steel Side Walls (open top for helicopter tree drops!)
      [-1.48, 1.48].forEach((wx) => {
        const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.15, bedLen), dumpBodySteel);
        sideWall.position.set(wx, 2.55, bedCenterZ);
        sideWall.castShadow = true;
        sideWall.receiveShadow = true;
        // Heavy Box-Section Top Rub Rail
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, bedLen + 0.12), forestAmberMat);
        topRail.position.set(wx, 3.66, bedCenterZ);
        // Bottom Skirt Rail + Red/White DOT Reflective Conspicuity Tape!
        const botRail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, bedLen + 0.08), forestGreenMat);
        botRail.position.set(wx, 1.48, bedCenterZ);
        const dotTape = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.1, bedLen - 0.4), dotStripeMat);
        dotTape.position.set(wx + Math.sign(wx) * 0.115, 1.48, bedCenterZ);
        trailer.add(sideWall, topRail, botRail, dotTape);

        // 11 External Vertical Steel Structural Stiffening Ribs along each side!
        for (let rz = bedCenterZ - 6.0; rz <= bedCenterZ + 6.0; rz += 1.2) {
          const rib = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.08, 0.16), forestAmberMat);
          rib.position.set(wx + Math.sign(wx) * 0.1, 2.55, rz);
          rib.castShadow = true;
          trailer.add(rib);
        }

        // Amber LED side marker lights
        [-10.8, -4.9, 1.0].forEach((mz) => {
          const ml = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.16), amberLightMat);
          ml.position.set(wx + Math.sign(wx) * 0.13, 1.56, mz);
          trailer.add(ml);
        });
      });

      // Sloped Front Dump Bulkhead + Exposed Multi-Stage Chrome Hydraulic Hoist Cylinder!
      const frontWall = new THREE.Mesh(new THREE.BoxGeometry(3.04, 2.25, 0.2), dumpBodySteel);
      frontWall.position.set(0, 2.58, bedCenterZ + bedLen * 0.5 - 0.08);
      frontWall.castShadow = true;
      const hoistBox = new THREE.Mesh(new THREE.BoxGeometry(0.56, 2.05, 0.36), frameSteel);
      hoistBox.position.set(0, 2.48, bedCenterZ + bedLen * 0.5 + 0.14);
      const hoistCyl1 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 1.95, 14), chromeMat);
      hoistCyl1.position.set(0, 2.45, bedCenterZ + bedLen * 0.5 + 0.26);
      const hoistCyl2 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.7, 12), chromeMat);
      hoistCyl2.position.set(0, 3.6, bedCenterZ + bedLen * 0.5 + 0.26);
      trailer.add(frontWall, hoistBox, hoistCyl1, hoistCyl2);

      // Rear Dump Barn/Swing Tailgate Doors w/ Steel Framing & Vertical Chrome Locking Cam Bars!
      const rearZ = bedCenterZ - bedLen * 0.5 + 0.08;
      const rearGate = new THREE.Mesh(new THREE.BoxGeometry(3.04, 2.15, 0.18), dumpBodySteel);
      rearGate.position.set(0, 2.55, rearZ);
      rearGate.castShadow = true;
      const gateSeam = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.18, 0.22), truckDark);
      gateSeam.position.set(0, 2.55, rearZ - 0.02);
      trailer.add(rearGate, gateSeam);
      [-0.78, -0.28, 0.28, 0.78].forEach((bx) => {
        const camBar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 2.12, 8), chromeMat);
        camBar.position.set(bx, 2.55, rearZ - 0.12);
        trailer.add(camBar);
      });
      [1.82, 2.55, 3.3].forEach((hy) => {
        const hBar = new THREE.Mesh(new THREE.BoxGeometry(3.08, 0.12, 0.08), forestGreenMat);
        hBar.position.set(0, hy, rearZ - 0.09);
        trailer.add(hBar);
      });

      // Tandem Rear Trailer Axles (8 Dual Alcoa Wheels -> completes the 18-Wheeler!)
      [-8.75, -10.15].forEach((az) => {
        const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.3, 10), frameSteel);
        axle.rotation.z = Math.PI / 2;
        axle.position.set(0, 0.56, az);
        trailer.add(axle);
        [-1, 1].forEach((s) => {
          const dualW = buildSemiWheel(true, s);
          dualW.position.set(s * 1.12, 0.56, az);
          trailer.add(dualW);
        });
      });

      // Rear Black Mudflaps + Heavy ICC Underride Bumper + 6 Red LED Tail/Brake Lights
      [-1.12, 1.12].forEach((mx) => {
        const flap = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.68, 0.05), mudflapMat);
        flap.position.set(mx, 0.44, -11.05);
        trailer.add(flap);
      });
      const iccBumper = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.22, 0.18), frameSteel);
      iccBumper.position.set(0, 0.68, rearZ - 0.12);
      const iccDot = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.1, 0.04), dotStripeMat);
      iccDot.position.set(0, 0.68, rearZ - 0.22);
      [-1.12, 1.12].forEach((sx) => {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.72, 0.12), frameSteel);
        strut.position.set(sx, 1.04, rearZ - 0.1);
        trailer.add(strut);
      });
      [-1.15, -0.88, -0.62, 0.62, 0.88, 1.15].forEach((tx) => {
        const tailL = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 12), redLightMat);
        tailL.rotation.x = Math.PI / 2;
        tailL.position.set(tx, 1.24, rearZ - 0.12);
        trailer.add(tailL);
      });
      trailer.add(iccBumper, iccDot);

      truck.add(trailer);
      roadGroup.add(truck);

      // =========================================================================
      // 2nd Truck: HIGH-DETAIL MOBILE HELIPAD & AVGAS 100LL REFUELING SEMI RIG
      // Parked on the highway turnout at FUEL_TRUCK_POS (-8.2, 0, 16)
      // =========================================================================
      const fuelTruck = new THREE.Group();
      fuelTruck.position.copy(FUEL_TRUCK_POS);

      const ftWhite = new THREE.MeshPhysicalMaterial({
        color: 0xf1f5f9,
        roughness: 0.26,
        metalness: 0.2,
        clearcoat: 0.75
      });
      const ftRed = new THREE.MeshPhysicalMaterial({
        color: 0xdc2626,
        roughness: 0.3,
        metalness: 0.22,
        clearcoat: 0.65
      });
      const ftDeckMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.78,
        metalness: 0.45
      });
      const ftPadTopMat = new THREE.MeshStandardMaterial({
        map: padTex,
        roughness: 0.75,
        metalness: 0.28
      });
      const ftAvgasMat = new THREE.MeshPhysicalMaterial({
        map: avgasTex,
        roughness: 0.28,
        metalness: 0.2,
        clearcoat: 0.65
      });
      const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.32, metalness: 0.85 });

      // A. Conventional Aviation Support Day-Cab Semi Tractor (Glossy White & Crimson Livery!)
      const fuelTractor = buildConventionalSemiTractor({
        bodyColor: 0xf1f5f9,
        accentColor: 0xdc2626,
        hasSleeper: false,
        hasFifthWheel: false,
        frameLength: 14.5,
        frameCenterZ: -2.85,
        rearAxleZs: null
      });
      fuelTractor.position.set(0, 0, 4.7);
      fuelTruck.add(fuelTractor);

      // Amber LED Aviation Strobe Lightbar on Cab Roof
      const lightBarBase = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.11, 0.28), truckDark);
      lightBarBase.position.set(0, 3.24, 5.95);
      [-0.45, 0.45].forEach((lx) => {
        const dome = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.24), amberLightMat);
        dome.position.set(lx, 3.31, 5.95);
        fuelTruck.add(dome);
      });
      fuelTruck.add(lightBarBase);

      // Tandem Dual Rear Drive Axles Supporting the Wide Mobile Helipad Deck (8 Dual Alcoa Tires!)
      [-2.35, -3.85].forEach((az) => {
        const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.35, 10), frameSteel);
        axle.rotation.z = Math.PI / 2;
        axle.position.set(0, 0.56, az);
        fuelTruck.add(axle);
        [-1, 1].forEach((s) => {
          const dualW = buildSemiWheel(true, s);
          dualW.position.set(s * 1.18, 0.56, az);
          fuelTruck.add(dualW);
        });
      });
      [-1.18, 1.18].forEach((mx) => {
        const flap = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.66, 0.05), mudflapMat);
        flap.position.set(mx, 0.44, -4.75);
        fuelTruck.add(flap);
      });

      // B. Reinforced Steel Mobile Helipad Deck (top at EXACT y = 1.68, centered at local z = -1.8 -> world z = 14.2!)
      const deckW = 5.8;
      const deckL = 8.2;
      const padDeck = new THREE.Mesh(
        new THREE.BoxGeometry(deckW, 0.34, deckL),
        [ftDeckMat, ftDeckMat, ftPadTopMat, ftDeckMat, ftDeckMat, ftDeckMat]
      );
      padDeck.position.set(0, 1.51, -1.8);
      padDeck.castShadow = true;
      padDeck.receiveShadow = true;
      fuelTruck.add(padDeck);

      // Heavy Steel Outrigger I-Beam Cross-Braces & Angled Gussets Underneath the Wide Deck Overhang
      for (let oz = -5.2; oz <= 1.6; oz += 1.7) {
        const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(deckW - 0.16, 0.2, 0.18), frameSteel);
        crossBeam.position.set(0, 1.24, oz);
        fuelTruck.add(crossBeam);
        [-1, 1].forEach((s) => {
          const gusset = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.12, 0.12), frameSteel);
          gusset.position.set(s * 1.65, 1.05, oz);
          gusset.rotation.z = s * 0.24;
          fuelTruck.add(gusset);
        });
      }
      // Perimeter Red/White DOT Reflective Side Rail + 8 Glowing Green/Amber LED Helipad Perimeter Lights!
      [-deckW / 2 - 0.02, deckW / 2 + 0.02].forEach((px) => {
        const pDot = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.11, deckL - 0.2), dotStripeMat);
        pDot.position.set(px, 1.48, -1.8);
        fuelTruck.add(pDot);
      });
      const rearDeckDot = new THREE.Mesh(new THREE.BoxGeometry(deckW - 0.2, 0.11, 0.04), dotStripeMat);
      rearDeckDot.position.set(0, 1.48, -1.8 - deckL / 2 - 0.02);
      fuelTruck.add(rearDeckDot);

      [
        [-2.78, -5.75, greenLightMat], [0, -5.75, amberLightMat], [2.78, -5.75, greenLightMat],
        [-2.78, -1.8, greenLightMat], [2.78, -1.8, greenLightMat],
        [-2.78, 2.15, greenLightMat], [0, 2.15, amberLightMat], [2.78, 2.15, greenLightMat]
      ].forEach(([lx, lz, lMat]) => {
        const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.06, 10), truckDark);
        housing.position.set(lx, 1.71, lz);
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.05, 10), lMat);
        lens.position.set(lx, 1.75, lz);
        fuelTruck.add(housing, lens);
      });

      // Rear LED tail lights + side steel crew access ladder steps
      [-2.1, -1.75, 1.75, 2.1].forEach((tx) => {
        const rl = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 10), redLightMat);
        rl.rotation.x = Math.PI / 2;
        rl.position.set(tx, 1.46, -5.92);
        fuelTruck.add(rl);
      });
      for (let stepIdx = 0; stepIdx < 3; stepIdx++) {
        const stp = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.65), alloyMat);
        stp.position.set(2.98, 0.55 + stepIdx * 0.38, 1.65);
        fuelTruck.add(stp);
      }

      // C. High-Detail Twin AVGAS 100LL Refueling Tank Module (local z = +2.35 .. +4.7)
      const tankDeck = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.24, 2.4), ftDeckMat);
      tankDeck.position.set(0, 1.48, 3.45);
      tankDeck.castShadow = true;
      fuelTruck.add(tankDeck);

      [-0.88, 0.88].forEach((tx) => {
        const tankCenterX = tx * 0.82;
        const tankCenterZ = 3.5;
        // Main contoured barrel with AVGAS 100LL decal wrap
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 1.75, 20), ftAvgasMat);
        barrel.rotation.x = Math.PI / 2;
        barrel.position.set(tankCenterX, 2.3, tankCenterZ);
        barrel.castShadow = true;
        // Hemispherical domed end-caps (front & rear)
        [-0.875, 0.875].forEach((ez) => {
          const dome = new THREE.Mesh(
            new THREE.SphereGeometry(0.68, 18, 12),
            ftWhite
          );
          dome.scale.set(1, 1, 0.55);
          dome.position.set(tankCenterX, 2.3, tankCenterZ + ez);
          fuelTruck.add(dome);
        });
        // Structural steel tank saddle cradles + tension straps
        [-0.55, 0.55].forEach((cz) => {
          const cradle = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.34, 0.16), frameSteel);
          cradle.position.set(tankCenterX, 1.74, tankCenterZ + cz);
          const strap = new THREE.Mesh(new THREE.TorusGeometry(0.695, 0.025, 8, 20), ftRed);
          strap.position.set(tankCenterX, 2.3, tankCenterZ + cz);
          fuelTruck.add(cradle, strap);
        });
        // Top brass manway dome hatch & pressure relief vent
        const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.14, 14), chromeMat);
        hatch.position.set(tankCenterX, 3.01, tankCenterZ);
        const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 8), brassMat);
        vent.position.set(tankCenterX, 3.12, tankCenterZ - 0.38);
        fuelTruck.add(barrel, hatch, vent);
      });

      // Top anti-slip catwalk between tanks + manifold cross-pipe & red shutoff valve handwheel
      const catwalk = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.06, 1.85), alloyMat);
      catwalk.position.set(0, 3.02, 3.5);
      const manifoldPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.95, 10), chromeMat);
      manifoldPipe.rotation.z = Math.PI / 2;
      manifoldPipe.position.set(0.65, 2.02, 2.68);
      const valveWheel = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 8, 14), ftRed);
      valveWheel.position.set(1.45, 2.18, 2.52);
      fuelTruck.add(catwalk, manifoldPipe, valveWheel);

      // Detailed Red Aviation Fuel Pump & Metering Control Cabinet + Fire Extinguisher + Hose Reel!
      const pumpBox = new THREE.Mesh(new THREE.BoxGeometry(0.88, 1.24, 0.92), ftRed);
      pumpBox.position.set(2.05, 2.22, 3.12);
      pumpBox.castShadow = true;
      const meterFace = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.34, 0.05),
        new THREE.MeshBasicMaterial({ color: 0xf8fafc })
      );
      meterFace.position.set(2.05, 2.54, 2.65);
      const eStop = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.06, 10), amberLightMat);
      eStop.rotation.x = Math.PI / 2;
      eStop.position.set(1.78, 2.16, 2.64);
      // Mounted Red Fire Extinguisher beside pump cabinet
      const extBody = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.56, 12), ftRed);
      extBody.position.set(1.52, 1.98, 2.75);
      const extHead = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.14, 8), truckDark);
      extHead.position.set(1.52, 2.31, 2.75);
      // Motorized Black Aviation Hose Reel + Flanges
      const hoseReel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.44, 16), truckDark);
      hoseReel.rotation.x = Math.PI / 2;
      hoseReel.position.set(2.25, 2.15, 2.5);
      [-0.22, 0.22].forEach((fz) => {
        const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.03, 16), alloyMat);
        flange.rotation.x = Math.PI / 2;
        flange.position.set(2.25, 2.15, 2.5 + fz);
        fuelTruck.add(flange);
      });
      fuelTruck.add(pumpBox, meterFace, eStop, extBody, extHead, hoseReel);

      // D. High-Detail Aviation Fueling Technician NPC (Rigged CC0 Quaternius Worker w/ Marshalling Wands & Live Fuel Nozzle!)
      const fuelTechRig = createDetailedWorker({ isFuelTech: true, variant: 0 });
      const fuelGuy = fuelTechRig.root;
      fuelGuy.position.set(2.35, 1.68, 1.85);
      fuelGuy.rotation.y = -Math.PI * 0.65; // facing toward the helipad deck

      if (!fuelTechRig.isSkinned) {
        fuelTechRig.leftArm.rotation.x = -Math.PI * 0.34;
        fuelTechRig.leftArm.rotation.z = -0.22;
        fuelTechRig.rightArm.rotation.x = -Math.PI * 0.34;
        fuelTechRig.rightArm.rotation.z = 0.22;
      }

      const nozzleGroup = window.HHCrew.buildNozzle(); // held by placing it in his hand each frame

      // Dynamic curved black aviation fuel hose from the hose reel to the technician's nozzle!
      const hoseCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(2.25, 2.15, 2.5),
        new THREE.Vector3(2.55, 1.85, 2.35),
        new THREE.Vector3(2.5, 2.25, 1.9),
        new THREE.Vector3(2.02, 2.76, 1.55)
      ]);
      const hoseTube = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 18, 0.042, 8, false), hoseMat);
      hoseTube.userData._noCelOutline = true; // the hose is redrawn as he walks, an outline would be left behind
      hoseTube.frustumCulled = false;

      const fuelCrewAnchor = new THREE.Group();
      fuelCrewAnchor.position.copy(FUEL_TRUCK_POS);
      this.fuelCrewAnchor = fuelCrewAnchor;
      fuelCrewAnchor.add(fuelGuy);
      fuelCrewAnchor.add(hoseTube);
      fuelCrewAnchor.add(nozzleGroup);
      roadGroup.add(fuelCrewAnchor);

      this.fuelCrew = {
        truck: fuelCrewAnchor,
        guy: fuelGuy,
        rig: fuelTechRig,
        nozzleGroup,
        legs: [fuelTechRig.leftLeg, fuelTechRig.rightLeg],
        hoseMesh: hoseTube,
        hoseMat,
        civReelLocal: new THREE.Vector3(2.25, 2.15, 2.5),
        civHomePos: new THREE.Vector3(2.35, 1.68, 1.85),
        milReelLocal: new THREE.Vector3(2.45, 2.15, 4.15),
        milHomePos: new THREE.Vector3(2.95, 1.68, 3.25),
        reelLocal: new THREE.Vector3(2.25, 2.15, 2.5),
        homePos: new THREE.Vector3(2.35, 1.68, 1.85),
        homeRotY: -Math.PI * 0.65,
        state: 'idle',
        hoseAttached: false,
        walkPhase: 0,
        hoseRebuildAccum: 0,
        saluteTimer: 0
      };

      this.civilianFuelTruck = fuelTruck;
      this.isMilitaryFuelTruck = false;
      roadGroup.add(fuelTruck);

      // =========================================================================
      // US ARMY M35A2 "DEUCE-AND-A-HALF" 6x6 TACTICAL FUEL TRUCK + HEAVY LZ PAD
      // (Auto-deployed for large helicopters like Raven, Phoenix, Albatross & Paladin!)
      // =========================================================================
      const milTruck = new THREE.Group();
      milTruck.position.set(MIL_FUEL_TRUCK_X, 0, FUEL_TRUCK_POS.z);
      milTruck.visible = false;

      const milOlive = new THREE.MeshStandardMaterial({ color: 0x334027, roughness: 0.78, metalness: 0.14 });
      const milOliveDark = new THREE.MeshStandardMaterial({ color: 0x222c1b, roughness: 0.82, metalness: 0.18 });
      const milCanvas = new THREE.MeshStandardMaterial({ color: 0x454f36, roughness: 0.92, metalness: 0.04 });
      const milDark = new THREE.MeshStandardMaterial({ color: 0x1b201b, roughness: 0.78, metalness: 0.30 });
      const milDeckMat = new THREE.MeshStandardMaterial({ color: 0x252c26, roughness: 0.84, metalness: 0.22 });
      const milSteel = new THREE.MeshStandardMaterial({ color: 0x475049, roughness: 0.48, metalness: 0.62 });
      const milYellow = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.52, metalness: 0.12 });
      const milRed = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55, metalness: 0.15 });
      const milGlass = new THREE.MeshPhysicalMaterial({ color: 0x0d1822, roughness: 0.12, metalness: 0.22, clearcoat: 0.9 });
      const milTireMat = new THREE.MeshStandardMaterial({ color: 0x121416, roughness: 0.94, metalness: 0.04 });

      // Helper: draw crisp 5-point US Army Star on any 2D canvas context
      const drawArmyStar = (ctx, cx, cy, outerR, innerR, color = '#f1f5f9', withRing = false) => {
        ctx.save();
        ctx.fillStyle = color;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 === 0 ? outerR : innerR;
          const a = -Math.PI / 2 + (i * Math.PI) / 5;
          const sx = cx + Math.cos(a) * r;
          const sy = cy + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.closePath();
        ctx.fill();
        if (withRing) {
          ctx.strokeStyle = color;
          ctx.lineWidth = Math.max(3, outerR * 0.13);
          for (let seg = 0; seg < 5; seg++) {
            const a0 = -Math.PI / 2 + (seg * Math.PI * 2) / 5 + 0.16;
            const a1 = a0 + (Math.PI * 2) / 5 - 0.32;
            ctx.beginPath();
            ctx.arc(cx, cy, outerR * 1.18, a0, a1);
            ctx.stroke();
          }
        }
        ctx.restore();
      };

      // Procedural US Army Door Stencil Texture (White 5-Point Star + U.S. ARMY + Serial)
      const doorCanvas = document.createElement('canvas');
      doorCanvas.width = 256;
      doorCanvas.height = 256;
      const dCtx = doorCanvas.getContext('2d');
      dCtx.fillStyle = '#334027';
      dCtx.fillRect(0, 0, 256, 256);
      dCtx.strokeStyle = '#262f1f';
      dCtx.lineWidth = 8;
      dCtx.strokeRect(8, 8, 240, 240);
      drawArmyStar(dCtx, 128, 108, 48, 19, '#f1f5f9', true);
      dCtx.fillStyle = '#f1f5f9';
      dCtx.font = 'bold 24px Consolas, monospace';
      dCtx.textAlign = 'center';
      dCtx.fillText('U.S. ARMY', 128, 196);
      dCtx.font = 'bold 17px Consolas, monospace';
      dCtx.fillText('USA 2B-4481', 128, 224);
      const milDoorTex = new THREE.CanvasTexture(doorCanvas);
      const milDoorMat = new THREE.MeshStandardMaterial({ map: milDoorTex, roughness: 0.76, metalness: 0.14 });

      // Procedural M35A2 Hood Side Stencil Texture ('U.S. ARMY · 2B-4481 · M35A2')
      const hoodCanvas = document.createElement('canvas');
      hoodCanvas.width = 512;
      hoodCanvas.height = 192;
      const hCtx = hoodCanvas.getContext('2d');
      hCtx.fillStyle = '#334027';
      hCtx.fillRect(0, 0, 512, 192);
      // Recessed horizontal engine louver vents
      hCtx.fillStyle = '#1f2619';
      for (let i = 0; i < 10; i++) {
        hCtx.fillRect(28 + i * 18, 92, 9, 64);
      }
      hCtx.fillStyle = '#f1f5f9';
      hCtx.font = 'bold 42px Consolas, monospace';
      hCtx.textAlign = 'left';
      hCtx.fillText('U.S. ARMY', 228, 86);
      hCtx.font = 'bold 26px Consolas, monospace';
      hCtx.fillText('2B-4481  M35A2', 230, 126);
      hCtx.fillStyle = '#e2e8f0';
      hCtx.font = 'bold 16px Consolas, monospace';
      hCtx.fillText('TP 50 · DIESEL 6x6', 230, 158);
      const milHoodTex = new THREE.CanvasTexture(hoodCanvas);
      const milHoodSideMat = new THREE.MeshStandardMaterial({ map: milHoodTex, roughness: 0.76, metalness: 0.14 });

      // Procedural Front Bumper Stencil Texture ('4TH AVN · HQ-12')
      const bumpCanvas = document.createElement('canvas');
      bumpCanvas.width = 512;
      bumpCanvas.height = 96;
      const bCtx = bumpCanvas.getContext('2d');
      bCtx.fillStyle = '#252c22';
      bCtx.fillRect(0, 0, 512, 96);
      // Subtle yellow/black corner hazard stripes
      bCtx.fillStyle = '#eab308';
      for (let sx = 0; sx < 70; sx += 18) {
        bCtx.fillRect(sx, 0, 9, 96);
        bCtx.fillRect(512 - sx - 9, 0, 9, 96);
      }
      bCtx.fillStyle = '#f1f5f9';
      bCtx.font = 'bold 34px Consolas, monospace';
      bCtx.textAlign = 'center';
      bCtx.fillText('4TH AVN          HQ-12', 256, 60);
      const milBumperTex = new THREE.CanvasTexture(bumpCanvas);
      const milBumperFrontMat = new THREE.MeshStandardMaterial({ map: milBumperTex, roughness: 0.68, metalness: 0.32 });

      // Procedural JP-8 Tactical Fuel Tank Texture (Olive + Yellow Hazard Band + White Stencils + Star)
      const jpCanvas = document.createElement('canvas');
      jpCanvas.width = 512;
      jpCanvas.height = 256;
      const jCtx = jpCanvas.getContext('2d');
      jCtx.fillStyle = '#3b4730';
      jCtx.fillRect(0, 0, 512, 256);
      jCtx.fillStyle = '#eab308';
      jCtx.fillRect(0, 96, 512, 54);
      jCtx.fillStyle = '#111827';
      jCtx.font = 'bold 34px Consolas, monospace';
      jCtx.textAlign = 'center';
      jCtx.fillText('JP-8 AVIATION FUEL', 256, 134);
      jCtx.fillStyle = '#f1f5f9';
      jCtx.font = 'bold 20px Consolas, monospace';
      jCtx.fillText('FLAMMABLE · NO SMOKING · US ARMY POL', 256, 184);
      drawArmyStar(jCtx, 68, 52, 24, 10, '#f1f5f9', false);
      drawArmyStar(jCtx, 444, 52, 24, 10, '#f1f5f9', false);
      const jpTankTex = new THREE.CanvasTexture(jpCanvas);
      const jpTankMat = new THREE.MeshStandardMaterial({ map: jpTankTex, roughness: 0.72, metalness: 0.20 });

      // Procedural High-Res Tactical NATO / US Army Helipad Deck Texture (10.6m x 15.6m unfolded landing deck)
      const milPadCanvas = document.createElement('canvas');
      milPadCanvas.width = 1024;
      milPadCanvas.height = 1280;
      const mCtx = milPadCanvas.getContext('2d');
      mCtx.fillStyle = '#252d25';
      mCtx.fillRect(0, 0, 1024, 1280);
      // Anti-skid diamond steel plate grid
      mCtx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
      mCtx.lineWidth = 2;
      for (let y = 16; y < 1280; y += 32) {
        for (let x = 16; x < 1024; x += 32) {
          mCtx.beginPath();
          mCtx.moveTo(x - 7, y);
          mCtx.lineTo(x + 7, y);
          mCtx.moveTo(x, y - 7);
          mCtx.lineTo(x, y + 7);
          mCtx.stroke();
        }
      }
      // Center deck + port/starboard folding wing panel seams
      mCtx.strokeStyle = 'rgba(12, 18, 14, 0.85)';
      mCtx.lineWidth = 8;
      mCtx.strokeRect(232, 24, 560, 1232);
      // Yellow/black diagonal hazard corner chevrons
      mCtx.fillStyle = '#eab308';
      const drawCornerStripes = (ox, oy) => {
        mCtx.save();
        mCtx.beginPath();
        mCtx.rect(ox, oy, 124, 124);
        mCtx.clip();
        mCtx.fillStyle = '#181c18';
        mCtx.fillRect(ox, oy, 124, 124);
        mCtx.strokeStyle = '#eab308';
        mCtx.lineWidth = 18;
        for (let d = -120; d < 260; d += 38) {
          mCtx.beginPath();
          mCtx.moveTo(ox + d, oy);
          mCtx.lineTo(ox + d + 124, oy + 124);
          mCtx.stroke();
        }
        mCtx.restore();
      };
      drawCornerStripes(28, 28);
      drawCornerStripes(872, 28);
      drawCornerStripes(28, 1128);
      drawCornerStripes(872, 1128);
      // Outer NATO yellow tactical border
      mCtx.strokeStyle = '#eab308';
      mCtx.lineWidth = 22;
      mCtx.strokeRect(32, 32, 960, 1216);
      // Large tactical aiming circle + heavy 'H'
      mCtx.strokeStyle = '#facc15';
      mCtx.lineWidth = 34;
      mCtx.beginPath();
      mCtx.arc(512, 640, 340, 0, Math.PI * 2);
      mCtx.stroke();
      mCtx.fillStyle = '#facc15';
      mCtx.fillRect(364, 430, 64, 420);
      mCtx.fillRect(596, 430, 64, 420);
      mCtx.fillRect(364, 608, 296, 64);
      // Stenciled US Army 5-point Stars + Heavy LZ Markings
      drawArmyStar(mCtx, 232, 178, 52, 21, 'rgba(241, 245, 249, 0.90)', true);
      drawArmyStar(mCtx, 792, 178, 52, 21, 'rgba(241, 245, 249, 0.90)', true);
      drawArmyStar(mCtx, 232, 1102, 52, 21, 'rgba(241, 245, 249, 0.90)', true);
      drawArmyStar(mCtx, 792, 1102, 52, 21, 'rgba(241, 245, 249, 0.90)', true);
      mCtx.fillStyle = '#f1f5f9';
      mCtx.font = 'bold 44px Consolas, monospace';
      mCtx.textAlign = 'center';
      mCtx.fillText('U.S. ARMY · HEAVY LZ', 512, 134);
      mCtx.fillStyle = '#facc15';
      mCtx.font = 'bold 34px Consolas, monospace';
      mCtx.fillText('4TH AVN · M35A2 FARP', 512, 218);
      mCtx.fillText('JP-8 · MAX 24,000 LBS', 512, 1124);
      mCtx.fillStyle = '#f1f5f9';
      mCtx.font = 'bold 30px Consolas, monospace';
      mCtx.fillText('CAUTION · ROTOR BLAST', 512, 1188);
      const milPadTex = new THREE.CanvasTexture(milPadCanvas);
      milPadTex.anisotropy = 8;

      // Helper: Heavy NDT Military Lugged Wheel (Single Front Steer OR Dual Rear 6x6 Bogie!)
      const buildMilitaryWheel = (isDual, sideSign) => {
        const wg = new THREE.Group();
        const addMilTire = (xOff, showHub) => {
          const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.31, 20), milTireMat);
          tire.rotation.z = Math.PI / 2;
          tire.position.x = xOff;
          tire.castShadow = true;
          wg.add(tire);
          // Heavy sidewall shoulder rings
          [-0.13, 0.13].forEach((sw) => {
            const wall = new THREE.Mesh(new THREE.TorusGeometry(0.50, 0.072, 8, 18), milTireMat);
            wall.rotation.y = Math.PI / 2;
            wall.position.x = xOff + sw;
            wg.add(wall);
          });
          // Chunky military NDT chevron tread lugs (10 outer blocks for bold cel silhouette!)
          for (let k = 0; k < 10; k++) {
            const ang = (k / 10) * Math.PI * 2;
            const lug = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.06, 0.11), milTireMat);
            lug.position.set(xOff, Math.cos(ang) * 0.585, Math.sin(ang) * 0.585);
            lug.rotation.x = -ang;
            lug.userData._noCelOutline = true;
            wg.add(lug);
          }
          if (showHub) {
            const rimOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 16), milOlive);
            rimOuter.rotation.z = Math.PI / 2;
            rimOuter.position.x = xOff + sideSign * 0.125;
            const rimDish = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.09, 14), milOliveDark);
            rimDish.rotation.z = Math.PI / 2;
            rimDish.position.x = xOff + sideSign * 0.145;
            const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.15, 12), milDark);
            hub.rotation.z = Math.PI / 2;
            hub.position.x = xOff + sideSign * 0.155;
            wg.add(rimOuter, rimDish, hub);
            for (let b = 0; b < 6; b++) {
              const ba = (b / 6) * Math.PI * 2;
              const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.05, 6), milSteel);
              bolt.rotation.z = Math.PI / 2;
              bolt.position.set(xOff + sideSign * 0.18, Math.cos(ba) * 0.18, Math.sin(ba) * 0.18);
              bolt.userData._noCelOutline = true;
              wg.add(bolt);
            }
          }
        };
        if (isDual) {
          addMilTire(-sideSign * 0.185, false);
          addMilTire(sideSign * 0.185, true);
        } else {
          addMilTire(0, true);
        }
        return wg;
      };

      // 1. Authentic US Army M35A2 "Deuce-and-a-Half" Cab + Long Sculpted Hood (local z = +6.9 .. +11.45)
      const milCab = new THREE.Group();
      milCab.position.set(0, 0, 8.2);

      // 1A. Classic M35A2 Square-Shouldered Military Cab Shell (local z = -0.95 .. +0.75)
      const cabLower = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.96, 1.72), milOlive);
      cabLower.position.set(0, 1.72, -0.05);
      cabLower.castShadow = true;
      milCab.add(cabLower);

      // Stenciled Left & Right Cab Doors (White US Army Star + U.S. ARMY + USA 2B-4481!)
      [-1.145, 1.145].forEach((dx) => {
        const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.86, 1.06), milDoorMat);
        doorPanel.position.set(dx, 1.72, -0.02);
        doorPanel.userData._noCelOutline = true;
        milCab.add(doorPanel);
        // Door window frame + recessed dark glass + side window pillar
        const winBg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.54, 0.88), milGlass);
        winBg.position.set(dx * 0.985, 2.46, -0.06);
        milCab.add(winBg);
        // Steel door handle & grab rail
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.18), milDark);
        handle.position.set(dx + Math.sign(dx) * 0.03, 1.98, -0.34);
        handle.userData._noCelOutline = true;
        milCab.add(handle);
        // Perforated steel cab entry step + stirrup below door
        const step = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.07, 0.72), milDark);
        step.position.set(dx * 0.96, 0.92, -0.02);
        const stirrup = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.42), milDark);
        stirrup.position.set(dx * 1.02, 0.58, -0.02);
        milCab.add(step, stirrup);
      });

      // Cab Upper Greenhouse + Split 2-Piece Flat Military Windshield + Canvas Soft-Top Roof!
      const cabRear = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.72, 0.34), milOlive);
      cabRear.position.set(0, 2.52, -0.74);
      cabRear.castShadow = true;
      const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(2.30, 0.16, 1.78), milCanvas);
      cabRoof.position.set(0, 2.93, -0.04);
      cabRoof.castShadow = true;
      // Subtle canvas top bow ribs
      [-0.55, 0.0, 0.55].forEach((rz) => {
        const bow = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.04, 0.06), milOliveDark);
        bow.position.set(0, 3.01, rz - 0.04);
        bow.userData._noCelOutline = true;
        milCab.add(bow);
      });
      // Windshield frame, split glass & center steel divider + A-pillars
      const wsFrame = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.68, 0.12), milOlive);
      wsFrame.position.set(0, 2.50, 0.72);
      wsFrame.rotation.x = -0.14;
      [-0.52, 0.52].forEach((wx) => {
        const ws = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.50, 0.06), milGlass);
        ws.position.set(wx, 2.50, 0.77);
        ws.rotation.x = -0.14;
        milCab.add(ws);
        // Wiper blade
        const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.025, 0.025), milDark);
        wiper.position.set(wx + 0.08, 2.34, 0.82);
        wiper.rotation.z = 0.28;
        wiper.userData._noCelOutline = true;
        milCab.add(wiper);
      });
      // Roof gun-ring/observation hatch + amber tactical beacon
      const hatchRing = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.09, 14), milOliveDark);
      hatchRing.position.set(0.45, 3.04, -0.10);
      const milStrobe = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.16, 10), amberLightMat);
      milStrobe.position.set(-0.55, 3.09, 0.38);
      milCab.add(cabRear, cabRoof, wsFrame, hatchRing, milStrobe);

      // 1B. Iconic M35A2 Long Sculpted Engine Hood + Vertical-Slat Armored Radiator Grille (local z = +0.78 .. +2.82)
      const hoodCore = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.88, 2.02), milOlive);
      hoodCore.position.set(0, 1.78, 1.78);
      hoodCore.castShadow = true;
      // Slightly domed center hood top ridge
      const hoodTop = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.12, 2.00), milOlive);
      hoodTop.position.set(0, 2.25, 1.78);
      hoodTop.castShadow = true;
      milCab.add(hoodCore, hoodTop);

      // Stenciled Left & Right Hood Side Panels ('U.S. ARMY · 2B-4481 M35A2' + engine louvers!)
      [-0.725, 0.725].forEach((hx) => {
        const sidePanel = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.80, 1.94), milHoodSideMat);
        sidePanel.position.set(hx, 1.78, 1.78);
        sidePanel.userData._noCelOutline = true;
        milCab.add(sidePanel);
      });

      // Iconic M35 Vertical-Slat Armored Radiator Grille + Recessed Dark Core (local z = +2.80)
      const grilleSurround = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.90, 0.14), milOlive);
      grilleSurround.position.set(0, 1.76, 2.80);
      const radCore = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.74, 0.08), milDark);
      radCore.position.set(0, 1.76, 2.84);
      milCab.add(grilleSurround, radCore);
      for (let s = -4; s <= 4; s++) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.74, 0.08), milOlive);
        slat.position.set(s * 0.135, 1.76, 2.88);
        slat.userData._noCelOutline = true;
        milCab.add(slat);
      }

      // Flat-Top Military Front Wheel Fenders + Round Headlights w/ Brush Guards + Blackout Cat-Eye Lamps!
      [-1, 1].forEach((side) => {
        const fenderTop = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.10, 1.88), milOlive);
        fenderTop.position.set(side * 1.02, 1.62, 1.78);
        fenderTop.castShadow = true;
        const fenderFront = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.50, 0.10), milOlive);
        fenderFront.position.set(side * 1.02, 1.38, 2.70);
        const fenderRear = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.56, 0.12), milOliveDark);
        fenderRear.position.set(side * 1.00, 1.34, 0.86);
        milCab.add(fenderTop, fenderFront, fenderRear);

        // Recessed Round Military Headlight + Brush Guard Cage on Fender Front
        const hlBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.12, 12), milOliveDark);
        hlBezel.rotation.x = Math.PI / 2;
        hlBezel.position.set(side * 0.98, 1.48, 2.75);
        const hlLens = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 12), headlightMat);
        hlLens.rotation.x = Math.PI / 2;
        hlLens.position.set(side * 0.98, 1.48, 2.81);
        // Tubular steel headlight brush guard bars
        const guardTop = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.035, 0.16), milDark);
        guardTop.position.set(side * 0.98, 1.64, 2.80);
        guardTop.userData._noCelOutline = true;
        const guardOut = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.34, 0.16), milDark);
        guardOut.position.set(side * 1.15, 1.48, 2.80);
        guardOut.userData._noCelOutline = true;
        // Blackout marker light beside headlight
        const boLight = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.12, 8), milOliveDark);
        boLight.rotation.x = Math.PI / 2;
        boLight.position.set(side * 0.78, 1.56, 2.76);
        const boGlow = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.025, 0.02), amberLightMat);
        boGlow.position.set(side * 0.78, 1.56, 2.83);
        milCab.add(hlBezel, hlLens, guardTop, guardOut, boLight, boGlow);

        // Rectangular Military Side Mirror on Tubular Brackets
        const mirArm = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.035, 0.035), milDark);
        mirArm.position.set(side * 1.28, 2.48, 0.52);
        const mirGlass = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.18), milDark);
        mirGlass.position.set(side * 1.42, 2.42, 0.52);
        mirArm.userData._noCelOutline = true;
        mirGlass.userData._noCelOutline = true;
        milCab.add(mirArm, mirGlass);
      });

      // Heavy Stenciled C-Channel Steel Front Bumper + Center Drum Winch + Twin D-Ring Tow Shackles!
      const milBumper = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.38, 0.32), [
        milDark, milDark, milDark, milDark, milBumperFrontMat, milDark
      ]);
      milBumper.position.set(0, 1.04, 3.04);
      milBumper.castShadow = true;
      const winchDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.58, 12), milSteel);
      winchDrum.rotation.z = Math.PI / 2;
      winchDrum.position.set(0, 1.06, 3.22);
      const winchCable = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.44, 12), milDark);
      winchCable.rotation.z = Math.PI / 2;
      winchCable.position.set(0, 1.06, 3.22);
      milCab.add(milBumper, winchDrum, winchCable);
      [-0.68, 0.68].forEach((sx) => {
        const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.028, 6, 12), milSteel);
        shackle.position.set(sx, 1.02, 3.22);
        shackle.userData._noCelOutline = true;
        milCab.add(shackle);
      });

      // Signature M35A2 Passenger-Side Vertical Snorkel Air-Intake Stack w/ Mushroom Cap!
      const snorkelPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.078, 1.45, 10), milOliveDark);
      snorkelPipe.position.set(-1.18, 2.38, 0.92);
      const snorkelElbow = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.46, 10), milOliveDark);
      snorkelElbow.rotation.z = Math.PI / 2;
      snorkelElbow.position.set(-0.96, 1.72, 0.92);
      const snorkelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.14, 12), milDark);
      snorkelCap.position.set(-1.18, 3.14, 0.92);
      milCab.add(snorkelPipe, snorkelElbow, snorkelCap);

      // Driver-Side Vertical Military Exhaust Stack w/ Perforated Heat Shield + Whip Antenna!
      const exhPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.074, 2.15, 10), milDark);
      exhPipe.position.set(1.22, 2.18, -0.82);
      const exhShield = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 1.12, 10), heatShieldMat);
      exhShield.position.set(1.22, 2.04, -0.82);
      const exhTip = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.24, 10), milDark);
      exhTip.position.set(1.22, 3.30, -0.88);
      exhTip.rotation.x = -0.35;
      const milAnt = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.024, 2.4, 6), milDark);
      milAnt.position.set(-1.18, 3.65, -0.84);
      milCab.add(exhPipe, exhShield, exhTip, milAnt);

      // Spare Military Wheel + Twin Jerry Cans mounted neatly in rack behind cab (local z = -1.25)
      const spareTire = new THREE.Mesh(new THREE.CylinderGeometry(0.50, 0.50, 0.26, 16), milTireMat);
      spareTire.position.set(-0.52, 1.92, -1.12);
      spareTire.rotation.x = Math.PI / 2;
      const spareRim = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.28, 12), milOlive);
      spareRim.position.set(-0.52, 1.92, -1.12);
      spareRim.rotation.x = Math.PI / 2;
      const jerryCan1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.46, 0.34), milOliveDark);
      jerryCan1.position.set(0.74, 1.72, -1.12);
      const jerryCan2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.46, 0.34), milRed);
      jerryCan2.position.set(0.96, 1.72, -1.12);
      milCab.add(spareTire, spareRim, jerryCan1, jerryCan2);

      milTruck.add(milCab);

      // 2. Authentic M35A2 6x6 C-Channel Chassis Frame, Saddle Fuel Tanks & 10-Wheel Triple-Axle Stance!
      [-0.58, 0.58].forEach((fx) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.38, 20.6), milDark);
        rail.position.set(fx, 1.04, 0.6);
        milTruck.add(rail);
      });
      // Underbody diesel fuel tank + tool box on chassis sides
      const dieselTank = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.45, 14), milOliveDark);
      dieselTank.rotation.x = Math.PI / 2;
      dieselTank.position.set(-1.02, 0.88, 5.2);
      const toolBox = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.46, 1.15), milOliveDark);
      toolBox.position.set(1.02, 0.92, 5.2);
      milTruck.add(dieselTank, toolBox);

      // Front Steer Axle (single wide lugged military tires at z = +9.95)
      [-1.08, 1.08].forEach((ax) => {
        const fw = buildMilitaryWheel(false, Math.sign(ax));
        fw.position.set(ax, 0.58, 9.95);
        milTruck.add(fw);
      });
      // Rear Tandem Dual Bogie Axles (true 6x6 Deuce-and-a-Half: 8 rear lugged tires at z = +2.4 & +0.55!)
      [2.4, 0.55].forEach((az) => {
        const axleTube = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.5, 8), milDark);
        axleTube.rotation.z = Math.PI / 2;
        axleTube.position.set(0, 0.58, az);
        milTruck.add(axleTube);
        [-1.22, 1.22].forEach((ax) => {
          const rw = buildMilitaryWheel(true, Math.sign(ax));
          rw.position.set(ax, 0.58, az);
          milTruck.add(rw);
        });
      });

      // 3. Twin Tactical JP-8 Aviation Fuel Tanks (Stenciled!) + Manifold & Pump Module (local z = +4.4 .. +6.7)
      const jpDeck = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.26, 2.35), milDark);
      jpDeck.position.set(0, 1.48, 5.45);
      milTruck.add(jpDeck);

      [-0.88, 0.88].forEach((tx) => {
        const jpTank = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 1.98, 20), jpTankMat);
        jpTank.rotation.x = Math.PI / 2;
        jpTank.position.set(tx, 2.28, 5.5);
        jpTank.castShadow = true;
        milTruck.add(jpTank);
        // Rounded pressure dome endcaps
        [-0.99, 0.99].forEach((ez) => {
          const cap = new THREE.Mesh(new THREE.SphereGeometry(0.66, 16, 10), milOliveDark);
          cap.scale.set(1, 1, 0.34);
          cap.position.set(tx, 2.28, 5.5 + ez);
          milTruck.add(cap);
        });
        // Steel tie-down cradle straps
        [-0.62, 0.62].forEach((sz) => {
          const band = new THREE.Mesh(new THREE.TorusGeometry(0.675, 0.032, 8, 18), milDark);
          band.position.set(tx, 2.28, 5.5 + sz);
          milTruck.add(band);
        });
      });

      // Tactical JP-8 Pump Cabinet, Fire Extinguisher & Hose Reel on starboard side (z = +4.15)
      const milPump = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.24, 0.98), milOlive);
      milPump.position.set(2.1, 2.2, 4.95);
      const milGauge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.46), milDark);
      milGauge.position.set(2.54, 2.42, 4.95);
      const milExt = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.56, 10), milRed);
      milExt.position.set(1.88, 2.02, 4.32);
      const milReel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.44, 16), milDark);
      milReel.rotation.x = Math.PI / 2;
      milReel.position.set(2.45, 2.15, 4.15);
      milTruck.add(milPump, milGauge, milExt, milReel);

      // 4. LARGE UNFOLDING HYDRAULIC HELIPAD DECK (10.6m wide x 15.6m long, top flush at y = 1.68!)
      //    Sized for true 1:1 scale Paladin / Raven / Phoenix / Albatross!
      //    Spans local z = +4.4 down to z = -11.2 (center z = -3.4) so both main & tail wheels sit cleanly inside!
      const padCenterZ = -3.4;
      const padLen = 15.6;
      // Central structural steel deck (5.8m wide x 15.6m long)
      const mainPadDeck = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.24, padLen), milDeckMat);
      mainPadDeck.position.set(0, 1.54, padCenterZ);
      mainPadDeck.receiveShadow = true;
      mainPadDeck.castShadow = true;
      milTruck.add(mainPadDeck);

      // Left & Right Unfolded Hydraulic Wing Decks (+2.4m each -> 10.6m total width!)
      [-4.1, 4.1].forEach((wx) => {
        const wingDeck = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, padLen), milDeckMat);
        wingDeck.position.set(wx, 1.57, padCenterZ);
        wingDeck.receiveShadow = true;
        wingDeck.castShadow = true;
        milTruck.add(wingDeck);

        // Heavy hydraulic hinge knuckles along the fold seam (x = ±2.9)
        const seamX = Math.sign(wx) * 2.9;
        [-6.0, -2.0, 2.0, 6.0].forEach((hz) => {
          const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.52, 10), milSteel);
          hinge.rotation.x = Math.PI / 2;
          hinge.position.set(seamX, 1.56, padCenterZ + hz);
          milTruck.add(hinge);
        });

        // 4 Diagonal Hydraulic Outrigger Stabilizer Legs & Ground Footpads supporting each unfolded wing!
        [-6.2, -2.1, 2.1, 6.2].forEach((oz) => {
          const legTop = new THREE.Vector3(Math.sign(wx) * 4.85, 1.48, padCenterZ + oz);
          const legBot = new THREE.Vector3(Math.sign(wx) * 5.15, 0.06, padCenterZ + oz);
          const lLen = legTop.distanceTo(legBot);
          const lMid = legTop.clone().add(legBot).multiplyScalar(0.5);
          const lDir = legBot.clone().sub(legTop).normalize();
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, lLen, 10), milOlive);
          leg.position.copy(lMid);
          leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), lDir);
          leg.castShadow = true;
          milTruck.add(leg);

          // Yellow hazard band collar on each hydraulic outrigger
          const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.098, 0.22, 10), milYellow);
          collar.position.copy(lMid);
          collar.quaternion.copy(leg.quaternion);
          collar.userData._noCelOutline = true;
          milTruck.add(collar);

          // Hydraulic diagonal ram bracing back to truck chassis
          const ramTop = new THREE.Vector3(Math.sign(wx) * 4.45, 1.44, padCenterZ + oz);
          const ramBot = new THREE.Vector3(Math.sign(wx) * 1.45, 0.85, padCenterZ + oz);
          const rLen = ramTop.distanceTo(ramBot);
          const rMid = ramTop.clone().add(ramBot).multiplyScalar(0.5);
          const rDir = ramBot.clone().sub(ramTop).normalize();
          const ram = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, rLen, 8), milSteel);
          ram.position.copy(rMid);
          ram.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), rDir);
          milTruck.add(ram);

          // Heavy steel ground outrigger footpad plate
          const foot = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.12, 0.76), milDark);
          foot.position.set(legBot.x, 0.06, legBot.z);
          milTruck.add(foot);
        });

        // Perimeter fold-out safety rail
        const edgeRail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, padLen), milYellow);
        edgeRail.position.set(Math.sign(wx) * 5.26, 1.66, padCenterZ);
        milTruck.add(edgeRail);
      });

      // Top painted tactical "H" & US Army Star helipad surface overlay (flush at y = 1.68)
      const milPadTop = new THREE.Mesh(
        new THREE.PlaneGeometry(10.44, padLen - 0.16),
        new THREE.MeshStandardMaterial({ map: milPadTex, roughness: 0.82, metalness: 0.12 })
      );
      milPadTop.rotation.x = -Math.PI / 2;
      milPadTop.position.set(0, 1.685, padCenterZ);
      milPadTop.receiveShadow = true;
      milTruck.add(milPadTop);

      // Corner & mid-edge tactical green LED perimeter landing lights
      const milLedMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
      [-5.12, 5.12].forEach((lx) => {
        [-7.4, -2.5, 2.5, 7.4].forEach((lz) => {
          const led = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.1, 10), milLedMat);
          led.position.set(lx, 1.72, padCenterZ + lz);
          milTruck.add(led);
        });
      });

      this.militaryFuelTruck = milTruck;
      roadGroup.add(milTruck);

      // Handcrafted Oregon Timber Red Barn: fieldstone foundation, red board-and-batten siding, standing-seam metal
      // gambrel roof w/ hay-hood & pulley beam, iron sliding door rail, gooseneck barn lantern, barn quilt & louvered cupola + weathervane!
      ensureArchitecturalTextures();
      const barn = new THREE.Group();
      const barnY = getTerrainHeight(12, -55) - 0.6;
      barn.position.set(12, barnY, -55);
      const barnStoneMat = new THREE.MeshStandardMaterial({ map: window._hhRanchStoneTex, color: 0xe6dac5, roughness: 0.94 });
      const barnFoundation = new THREE.Mesh(new THREE.BoxGeometry(10.5, 3.6, 14.5), barnStoneMat);
      barnFoundation.position.y = -1.2;
      barnFoundation.receiveShadow = true;
      barn.add(barnFoundation);

      const barnRedMat = new THREE.MeshStandardMaterial({ map: window._hhBarnWoodTex, color: 0xb8382c, roughness: 0.86 });
      const barnTrimMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 });
      const barnDarkWood = new THREE.MeshStandardMaterial({ color: 0x4b2e1b, roughness: 0.88 });
      const barnMetalMat = new THREE.MeshStandardMaterial({ map: window._hhMetalRoofTex, color: 0x64748b, roughness: 0.50, metalness: 0.42 });
      const barnIronMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.7 });
      const barnWarmGlass = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.36, roughness: 0.35 });
      const barnQuiltMat = new THREE.MeshStandardMaterial({ map: window._hhBarnQuiltTex, roughness: 0.65 });

      const barnWalls = new THREE.Mesh(new THREE.BoxGeometry(10, 5.4, 14), barnRedMat);
      barnWalls.position.y = 2.7;
      barnWalls.castShadow = true;
      barnWalls.receiveShadow = true;

      // White corner pilasters & horizontal foundation water-table trim
      [-5.04, 5.04].forEach((cx) => {
        [-7.04, 7.04].forEach((cz) => {
          const trim = new THREE.Mesh(new THREE.BoxGeometry(0.28, 5.5, 0.28), barnTrimMat);
          trim.position.set(cx, 2.75, cz);
          barn.add(trim);
        });
      });
      const sillBand = new THREE.Mesh(new THREE.BoxGeometry(10.58, 0.22, 14.58), barnStoneMat);
      sillBand.position.set(0, 0.58, 0);
      barn.add(sillBand);

      // Sliding Track Barn Doors (heavy iron overhead track, rollers, double X-braced doors & warm gooseneck barn lantern!)
      const trackRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 7.8), barnIronMat);
      trackRail.position.set(-5.18, 3.85, 0);
      barn.add(trackRail);
      [-1.7, -0.35, 0.35, 1.7].forEach((rz) => {
        const roller = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.16), barnIronMat);
        roller.position.set(-5.18, 3.74, rz);
        barn.add(roller);
      });
      const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.20, 3.65, 4.35), barnTrimMat);
      doorFrame.position.set(-5.05, 1.92, 0);
      const doorInner = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.25, 3.85), barnRedMat);
      doorInner.position.set(-5.08, 1.92, 0);
      const doorSplit = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.45, 0.16), barnTrimMat);
      doorSplit.position.set(-5.09, 1.92, 0);
      [-0.95, 0.95].forEach((dz) => {
        const x1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 3.3), barnTrimMat);
        x1.position.set(-5.10, 1.92, dz);
        x1.rotation.x = 0.98;
        const x2 = x1.clone();
        x2.rotation.x = -0.98;
        barn.add(x1, x2);
      });
      // Gooseneck barn lamp glowing softly above the sliding door
      const lampArm = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.08, 0.08), barnIronMat);
      lampArm.position.set(-5.32, 4.18, 0);
      const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.22, 10), barnIronMat);
      lampShade.position.set(-5.60, 4.08, 0);
      const lampBulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
      lampBulb.position.set(-5.60, 3.94, 0);
      barn.add(lampArm, lampShade, lampBulb);

      // Mullioned loft hay-window + 360° framed mullioned barn windows with sills
      const addBarnWindow = (wx, wy, wz, rotYWin, wW = 1.32, wH = 1.32) => {
        const wg = new THREE.Group();
        wg.position.set(wx, wy, wz);
        wg.rotation.y = rotYWin;
        const f = new THREE.Mesh(new THREE.BoxGeometry(wW + 0.24, wH + 0.24, 0.16), barnTrimMat);
        const p = new THREE.Mesh(new THREE.BoxGeometry(wW, wH, 0.20), barnWarmGlass);
        const mv = new THREE.Mesh(new THREE.BoxGeometry(0.08, wH + 0.04, 0.24), barnTrimMat);
        const mh = new THREE.Mesh(new THREE.BoxGeometry(wW + 0.04, 0.08, 0.24), barnTrimMat);
        const sill = new THREE.Mesh(new THREE.BoxGeometry(wW + 0.34, 0.12, 0.24), barnTrimMat);
        sill.position.y = -(wH * 0.5 + 0.12);
        wg.add(f, p, mv, mh, sill);
        barn.add(wg);
      };
      addBarnWindow(-5.04, 4.65, 0, -Math.PI / 2, 1.35, 1.35);
      [-4.2, 4.2].forEach((wz) => addBarnWindow(-5.04, 3.1, wz, -Math.PI / 2));
      [-4.2, 0, 4.2].forEach((wz) => addBarnWindow(5.04, 3.1, wz, Math.PI / 2));
      [-7.04, 7.04].forEach((sz) => {
        [-2.4, 2.4].forEach((wx) => addBarnWindow(wx, 3.1, sz, sz > 0 ? 0 : Math.PI));
      });

      // True Classic Gambrel Standing-Seam Metal Roof + White Fascia + Hay-Hood & Pulley Beam + Barn Quilt Stars + Louvered Cupola & Weathervane!
      const gambrelG = new THREE.Group();
      const roofLen = 15.3;
      [-1, 1].forEach((s) => {
        const lowerSlope = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.24, roofLen), barnMetalMat);
        lowerSlope.position.set(s * 4.4, 6.45, 0);
        lowerSlope.rotation.z = -s * 0.98;
        lowerSlope.castShadow = true;
        lowerSlope.receiveShadow = true;
        const upperSlope = new THREE.Mesh(new THREE.BoxGeometry(3.95, 0.24, roofLen), barnMetalMat);
        upperSlope.position.set(s * 1.75, 8.25, 0);
        upperSlope.rotation.z = -s * 0.36;
        upperSlope.castShadow = true;
        upperSlope.receiveShadow = true;
        const eaveTrim = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.30, roofLen + 0.16), barnTrimMat);
        eaveTrim.position.set(s * 5.26, 5.3, 0);
        gambrelG.add(lowerSlope, upperSlope, eaveTrim);
      });
      const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.28, roofLen + 0.22), barnTrimMat);
      ridgeCap.position.set(0, 8.96, 0);
      // Gable end fill panels (north & south) + decorative Oregon Barn Quilt Stars + protruding hay-hood pulley beam!
      const gambrelShape = new THREE.Shape();
      gambrelShape.moveTo(-5.0, 5.4);
      gambrelShape.lineTo(-3.4, 7.6);
      gambrelShape.lineTo(0, 8.85);
      gambrelShape.lineTo(3.4, 7.6);
      gambrelShape.lineTo(5.0, 5.4);
      gambrelShape.closePath();
      const gableEndGeo = new THREE.ShapeGeometry(gambrelShape);
      const gableFront = new THREE.Mesh(gableEndGeo, barnRedMat);
      gableFront.position.set(0, 0, 7.01);
      const gableBack = new THREE.Mesh(gableEndGeo, barnRedMat);
      gableBack.rotation.y = Math.PI;
      gableBack.position.set(0, 0, -7.01);
      // Colorful 8-point Oregon Barn Quilt Stars mounted on both gables
      [-7.08, 7.08].forEach((qz) => {
        const quilt = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.1, 0.08), barnQuiltMat);
        quilt.position.set(0, 6.85, qz);
        gambrelG.add(quilt);
      });
      // Classic hay-hood ridge beam & pulley block projecting over south gable (+Z)
      const pulleyBeam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 1.85), barnDarkWood);
      pulleyBeam.position.set(0, 8.55, 7.85);
      const pulleyWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 10), barnIronMat);
      pulleyWheel.rotation.z = Math.PI / 2;
      pulleyWheel.position.set(0, 8.22, 8.45);
      gambrelG.add(pulleyBeam, pulleyWheel);

      // Handcrafted Louvered Cupola with dark vent slats, overhanging roof & 3D Iron Weathervane!
      const cupolaBase = new THREE.Mesh(new THREE.BoxGeometry(1.82, 1.55, 1.82), barnTrimMat);
      cupolaBase.position.set(0, 9.58, 0);
      cupolaBase.castShadow = true;
      for (const s of [-0.92, 0.92]) {
        const louverX = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.95, 1.15), barnIronMat);
        louverX.position.set(s, 9.62, 0);
        const louverZ = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.95, 0.06), barnIronMat);
        louverZ.position.set(0, 9.62, s);
        gambrelG.add(louverX, louverZ);
      }
      const cupolaEave = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.14, 2.15), barnTrimMat);
      cupolaEave.position.set(0, 10.35, 0);
      const cupolaRoof = new THREE.Mesh(new THREE.ConeGeometry(1.68, 1.10, 4), barnMetalMat);
      cupolaRoof.rotation.y = Math.PI / 4;
      cupolaRoof.position.set(0, 10.92, 0);
      cupolaRoof.castShadow = true;
      // Weathervane mast + arrow + N/S/E/W crossbar
      const wvMast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.15, 6), barnIronMat);
      wvMast.position.set(0, 11.75, 0);
      const wvBarA = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 0.06), barnIronMat);
      wvBarA.position.set(0, 11.82, 0);
      const wvBarB = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.95), barnIronMat);
      wvBarB.position.set(0, 11.82, 0);
      const wvArrow = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.12, 0.05), barnIronMat);
      wvArrow.position.set(0, 12.22, 0);
      wvArrow.rotation.y = 0.55;
      gambrelG.add(ridgeCap, gableFront, gableBack, cupolaBase, cupolaEave, cupolaRoof, wvMast, wvBarA, wvBarB, wvArrow);
      barn.add(barnWalls, doorFrame, doorInner, doorSplit, gambrelG);

      // Wooden rain barrel & stacked split firewood beside front barn corner
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.38, 1.05, 10), barnDarkWood);
      barrel.position.set(-5.65, 1.12, 5.4);
      barrel.castShadow = true;
      barn.add(barrel);

      // Golden hay bales & stacked harvested logs beside the barn (offset +0.6 to compensate for barnY foundation sink!)
      const hayMat = new THREE.MeshStandardMaterial({ color: 0xd4a037, roughness: 0.96 });
      [
        [-2.2, 1.3, 9.2],
        [0.4, 1.3, 9.5],
        [-0.9, 2.6, 9.35]
      ].forEach(([hx, hy, hz]) => {
        const bale = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 1.6, 12), hayMat);
        bale.rotation.z = Math.PI / 2;
        bale.position.set(hx, hy, hz);
        bale.castShadow = true;
        barn.add(bale);
      });

      // Parked farm vehicle near red barn (from 20_Vehicles_Pack cel-shaded models!)
      const farmVehTpl =
        (this.trafficPackTemplates || []).find((t) => t.name === 'Veh_Jeep' || t.name === 'Veh_SUV' || t.name === 'Veh_Truck') ||
        (this.trafficPackTemplates && this.trafficPackTemplates[0]);
      if (farmVehTpl) {
        const pickup = new THREE.Mesh(farmVehTpl.geometry, farmVehTpl.material);
        pickup.position.set(-7.5, 0.65, 6.5);
        pickup.rotation.y = 0.4;
        pickup.castShadow = true;
        pickup.receiveShadow = true;
        barn.add(pickup);
      }

      roadGroup.add(barn);
      // Exact 1:1 OBB for Home Red Barn walls/gambrel roof (10.4w x 14.8d, ridge 8.4m above ground) + cupola cylinder
      this.obstacles.push(
        { shape: 'box', name: 'Home Red Barn', x: 12, z: -55, halfW: 5.2, halfD: 7.4, rotY: 0, height: 8.4, radius: 9.05 },
        { shape: 'cyl', name: 'Home Barn Cupola', x: 12, z: -55, radius: 1.15, height: 10.7 }
      );

      this.deliveredStackGroup.position.set(TRUCK_DROP_POS.x, 1.85, TRUCK_DROP_POS.z);
      roadGroup.add(this.deliveredStackGroup);

      roadGroup.userData._hhStatic = true;
      this.scene.add(roadGroup);
    }

    _populateOrchardTrees() {
      // Realistic Oregon Christmas Tree Farm Layout (inspired by real aerial tree-farm photography!):
      // - Organic contour-following hillside planting blocks divided by winding muddy dirt harvest lanes
      // - Dense natural clustering with varied tree ages (young 3-4ft saplings, mid-growth, tall mature firs)
      // - Selective-harvest clearings with cut woody stumps & replants
      // - Felled & twine-baled Christmas tree bundles staged along the muddy dirt harvest tracks!
      ensureSharedTreeAssets();
      const orchardSpecs = [];
      const stumpPositions = [];
      const felledSpecs = [];
      const baleSpecs = [];
      const season = (MAP_STATE && MAP_STATE.season) || 'autumn';
      const isWinter = season === 'winter';
      const isSummer = season === 'summer';
      const nurseryMaxX = (MAP_STATE && MAP_STATE.nurseryMaxX) || 142;

      // Seeded pseudo-random helper from MAP_STATE so each shift's orchard is unique!
      const rand = makeRng((MAP_STATE ? MAP_STATE.seed : 4219) + 101);

      const fieldNoise = (x, z) =>
        Math.sin(x * 0.032 + (MAP_STATE ? MAP_STATE.wavePhA : 0.4)) *
          Math.cos(z * 0.035 - (MAP_STATE ? MAP_STATE.wavePhB : 0.8)) *
          0.55 +
        Math.sin((x * 0.72 + z * 0.68) * 0.058) * 0.3 +
        Math.cos((x * 0.55 - z * 0.83) * 0.084) * 0.15;

      // Broad 5x orchard scan grid clipped cleanly by isInsideOrchardMask(x, z)!
      const parcels = [
        // Front Baby-Tree Nursery Zone (x = 24..165): neat rows of young 2-3ft saplings!
        { xMin: 24, xMax: nurseryMaxX, zMin: -280, zMax: 280, angle: 0.04, stepU: 8.2, stepV: 8.2, blueBias: 0.22, nursery: true },
        // Mature Harvestable 5x Orchard Blocks (x = 165..676, z = -325..325)
        { xMin: nurseryMaxX, xMax: 340, zMin: -325, zMax: 325, angle: -0.12, stepU: 10.4, stepV: 10.6, blueBias: 0.32, nursery: false },
        { xMin: 335, xMax: 510, zMin: -325, zMax: 325, angle: 0.14, stepU: 10.8, stepV: 11.0, blueBias: 0.30, nursery: false },
        { xMin: 505, xMax: 676, zMin: -325, zMax: 325, angle: -0.09, stepU: 11.2, stepV: 11.2, blueBias: 0.40, nursery: false }
      ];

      const placedCells = new Map();
      const isTooClose = (x, z, minDist) => {
        const cx = Math.floor(x / 7);
        const cz = Math.floor(z / 7);
        for (let dx = -1; dx <= 1; dx++) {
          for (let dz = -1; dz <= 1; dz++) {
            const list = placedCells.get(`${cx + dx},${cz + dz}`);
            if (!list) continue;
            for (const p of list) {
              if ((p.x - x) * (p.x - x) + (p.z - z) * (p.z - z) < minDist * minDist) return true;
            }
          }
        }
        return false;
      };
      const registerCell = (x, z) => {
        const key = `${Math.floor(x / 7)},${Math.floor(z / 7)}`;
        if (!placedCells.has(key)) placedCells.set(key, []);
        placedCells.get(key).push({ x, z });
      };

      const spruceTints = isWinter
        ? [new THREE.Color(0x98d4b2), new THREE.Color(0x88c8a6), new THREE.Color(0xa6dcc0), new THREE.Color(0x7ebb9b)]
        : isSummer
          ? [new THREE.Color(0xffffff), new THREE.Color(0xd6ebc4), new THREE.Color(0xc2deae), new THREE.Color(0xe2f0d2)]
          : [
              new THREE.Color(0xffffff),
              new THREE.Color(0xdbe8cc),
              new THREE.Color(0xcbdcb6),
              new THREE.Color(0xbcd0a6),
              new THREE.Color(0xaec498),
              new THREE.Color(0xd2deb8)
            ];
      const blueTints = isWinter
        ? [new THREE.Color(0x9ed4dc), new THREE.Color(0x8bc8d2), new THREE.Color(0xaddde4)]
        : [
            new THREE.Color(0xffffff),
            new THREE.Color(0xd0e2e4),
            new THREE.Color(0xbed6d8),
            new THREE.Color(0xd8e4e0)
          ];

      for (const parcel of parcels) {
        const cxP = (parcel.xMin + parcel.xMax) * 0.5;
        const czP = (parcel.zMin + parcel.zMax) * 0.5;
        const cosA = Math.cos(parcel.angle);
        const sinA = Math.sin(parcel.angle);
        const spanU = Math.hypot(parcel.xMax - parcel.xMin, parcel.zMax - parcel.zMin) * 0.62;
        const spanV = spanU;

        for (let u = -spanU; u <= spanU; u += parcel.stepU) {
          for (let v = -spanV; v <= spanV; v += parcel.stepV) {
            const contourWave = parcel.nursery ? 0 : Math.sin(v * 0.045) * 2.2;
            const jitter = parcel.nursery ? 0.9 : 2.6;
            const lu = u + contourWave + (rand() - 0.5) * jitter;
            const lv = v + (rand() - 0.5) * jitter;
            const x = cxP + lu * cosA - lv * sinA;
            const z = czP + lu * sinA + lv * cosA;

            if (x < parcel.xMin || x > parcel.xMax || z < parcel.zMin || z > parcel.zMax) continue;
            if (!isInsideOrchardMask(x, z, 0)) continue;
            if (isInsideOrchardPond(x, z, 5.5)) continue;
            if (isInsideOrchardCluster(x, z, 4.5)) continue;
            if (isInsideGameplayExclusion(x, z, 2)) continue;
            if (Math.hypot(x - 12, z + 55) < 22) continue;
            if (Math.hypot(x - TRUCK_POS.x, z - TRUCK_POS.z) < 28) continue;
            if (Math.hypot(x - FUEL_TRUCK_POS.x, z - FUEL_TRUCK_POS.z) < 26) continue;

            const laneDist = getHarvestLaneDist(x, z);
            if (laneDist < 1.4) continue;

            const gapVal = fieldNoise(x, z);
            if (!parcel.nursery && (gapVal > 0.46 || rand() < 0.14)) {
              if (rand() < 0.30 && laneDist > 2.2) {
                stumpPositions.push({ x, y: getTerrainHeight(x, z), z, s: 0.75 + rand() * 0.55 });
              }
              continue;
            }

            if (isTooClose(x, z, parcel.nursery ? 5.6 : 6.5)) continue;
            registerCell(x, z);

            const y = getTerrainHeight(x, z);
            const speciesWave = Math.sin(x * 0.025 + z * 0.028) * 0.5 + 0.5;
            const isBlue = rand() < parcel.blueBias * (0.45 + speciesWave * 0.9);
            const typeDef = isBlue ? TREE_TYPES.blueSpruce : TREE_TYPES.spruce;

            let sizeMul;
            let harvestable;
            if (parcel.nursery) {
              // Front Nursery Buffer: neat young 2-3ft baby saplings (non-harvestable -> pushes flights deeper!)
              sizeMul = 0.25 + rand() * 0.15;
              harvestable = false;
            } else {
              const ageRoll = rand();
              if (ageRoll < 0.14) {
                sizeMul = 0.36 + rand() * 0.18;
                harvestable = false;
              } else if (ageRoll < 0.36) {
                sizeMul = 0.65 + rand() * 0.18;
                harvestable = sizeMul >= 0.76;
              } else {
                sizeMul = 0.85 + rand() * 0.34;
                harvestable = true;
              }
            }

            const finalScale = typeDef.scale * sizeMul;
            const tintPool = isBlue ? blueTints : spruceTints;
            const tint = tintPool[Math.floor(rand() * tintPool.length)];
            // Slight random non-uniform width/height ratio so every tree has an individual silhouette
            const widthVar = 0.88 + rand() * 0.26;

            orchardSpecs.push({
              x,
              y,
              z,
              rotY: rand() * Math.PI * 2,
              tiltX: (rand() - 0.5) * 0.06,
              tiltZ: (rand() - 0.5) * 0.06,
              type: typeDef,
              scale: finalScale,
              widthVar,
              tint,
              harvestable,
              nearLane: laneDist < 12.0
            });
          }
        }
      }

      // Stage felled cut Christmas trees & twine-baled bundles along the muddy dirt harvest lanes (just like the photo!)
      const stageAlongLane = (x, z, tangentYaw) => {
        if (isInsideGameplayExclusion(x, z, 4)) return;
        const y = getTerrainHeight(x, z);
        if (Math.abs(z - getRiverZ(x)) < getRiverHalfWidth(x) + 10) return;
        const side = rand() < 0.5 ? -1 : 1;
        const off = side * (1.4 + rand() * 1.6);
        const px = x - Math.sin(tangentYaw) * off;
        const pz = z + Math.cos(tangentYaw) * off;
        if (isInsideGameplayExclusion(px, pz, 4)) return;
        const py = getTerrainHeight(px, pz);
        if (rand() < 0.68) {
          felledSpecs.push({
            x: px,
            y: py + 0.42,
            z: pz,
            yaw: tangentYaw + (rand() - 0.5) * 1.1,
            scale: 0.42 + rand() * 0.16
          });
        } else {
          baleSpecs.push({
            x: px,
            y: py + 0.34,
            z: pz,
            yaw: tangentYaw + (rand() - 0.5) * 0.85,
            scale: 0.9 + rand() * 0.35
          });
        }
      };

      for (let lx = 38; lx <= 275; lx += 9.5) {
        if (rand() < 0.58) {
          const zm = -2 + Math.sin(lx * 0.022 + 0.6) * 10;
          const dzdx = Math.cos(lx * 0.022 + 0.6) * 0.22;
          stageAlongLane(lx, zm, Math.atan2(dzdx, 1));
        }
        if (rand() < 0.42) {
          const zn = -56 + Math.sin(lx * 0.017) * 11 + Math.cos(lx * 0.009) * 4;
          stageAlongLane(lx, zn, 0.1);
        }
        if (rand() < 0.42) {
          const zs = 52 + Math.cos(lx * 0.015) * 11 - Math.sin(lx * 0.01) * 5;
          stageAlongLane(lx, zs, -0.1);
        }
      }

      const spruceList = orchardSpecs.filter((s) => s.type.key === 'spruce');
      const blueList = orchardSpecs.filter((s) => s.type.key === 'blueSpruce');

      this.orchardTrunkInst = new THREE.InstancedMesh(
        SHARED_SPRUCE_TRUNK_GEO,
        SHARED_BARK_MAT,
        orchardSpecs.length
      );
      this.orchardSpruceInst = new THREE.InstancedMesh(
        SHARED_SPRUCE_CROWN_GEO,
        SHARED_SPRUCE_MAT,
        spruceList.length
      );
      this.orchardBlueInst = new THREE.InstancedMesh(
        SHARED_SPRUCE_CROWN_GEO,
        SHARED_BLUE_SPRUCE_MAT,
        blueList.length
      );
      this.orchardSnowInst = isWinter
        ? new THREE.InstancedMesh(SHARED_SPRUCE_SNOW_GEO, SHARED_SNOW_CAP_MAT, orchardSpecs.length)
        : null;

      const dummy = new THREE.Object3D();
      let sIdx = 0;
      let bIdx = 0;

      orchardSpecs.forEach((spec, tIdx) => {
        dummy.position.set(spec.x, spec.y, spec.z);
        dummy.rotation.set(spec.tiltX, spec.rotY, spec.tiltZ);
        dummy.scale.set(spec.scale * spec.widthVar, spec.scale, spec.scale * spec.widthVar);
        dummy.updateMatrix();

        this.orchardTrunkInst.setMatrixAt(tIdx, dummy.matrix);
        if (this.orchardSnowInst) {
          this.orchardSnowInst.setMatrixAt(tIdx, dummy.matrix);
        }

        let crownInst;
        let crownIdx;
        if (spec.type.key === 'spruce') {
          crownInst = this.orchardSpruceInst;
          crownIdx = sIdx++;
        } else {
          crownInst = this.orchardBlueInst;
          crownIdx = bIdx++;
        }
        crownInst.setMatrixAt(crownIdx, dummy.matrix);
        crownInst.setColorAt(crownIdx, spec.tint);

        // Register mature trees as harvestable targets & exact 1:1 conical rotor-strike colliders
        if (spec.harvestable) {
          this.trees.push({
            id: `t_${tIdx}`,
            type: spec.type,
            position: new THREE.Vector3(spec.x, spec.y, spec.z),
            harvested: false,
            scale: spec.scale,
            height: 7.10 * spec.scale,
            baseRadius: 2.15 * spec.scale * spec.widthVar,
            trunkRadius: 0.24 * spec.scale * spec.widthVar,
            nearLane: spec.nearLane,
            trunkIdx: tIdx,
            crownInst,
            crownIdx
          });
        }
      });

      // Keep shadows on orchard crowns (for rich ground shadows), skip redundant shadows/outlines on hidden trunks, snow caps & stumps!
      this.orchardTrunkInst.castShadow = false;
      this.orchardTrunkInst.receiveShadow = false;
      this.orchardTrunkInst.userData._noCelOutline = true;
      this.orchardSpruceInst.castShadow = true;
      this.orchardSpruceInst.receiveShadow = false;
      this.orchardBlueInst.castShadow = true;
      this.orchardBlueInst.receiveShadow = false;
      if (this.orchardSpruceInst.instanceColor) this.orchardSpruceInst.instanceColor.needsUpdate = true;
      if (this.orchardBlueInst.instanceColor) this.orchardBlueInst.instanceColor.needsUpdate = true;

      this.mapGroup.add(this.orchardTrunkInst, this.orchardSpruceInst, this.orchardBlueInst);
      if (this.orchardSnowInst) {
        this.orchardSnowInst.castShadow = false;
        this.orchardSnowInst.receiveShadow = false;
        this.orchardSnowInst.userData._noCelOutline = true;
        this.mapGroup.add(this.orchardSnowInst);
      }

      // Track ALL orchard instances (including non-harvestable nursery saplings!) for instant <1ms minigame clearing!
      if (!this._clearableInstances) this._clearableInstances = [];
      const trunkPts = orchardSpecs.map((s, idx) => ({ x: s.x, z: s.z, idx }));
      this._clearableInstances.push({ inst: this.orchardTrunkInst, items: trunkPts });
      if (this.orchardSnowInst) this._clearableInstances.push({ inst: this.orchardSnowInst, items: trunkPts });
      const sprucePts = [];
      const bluePts = [];
      let _si = 0;
      let _bi = 0;
      for (let k = 0; k < orchardSpecs.length; k++) {
        const s = orchardSpecs[k];
        if (s.type.key === 'spruce') sprucePts.push({ x: s.x, z: s.z, idx: _si++ });
        else bluePts.push({ x: s.x, z: s.z, idx: _bi++ });
      }
      if (sprucePts.length > 0) this._clearableInstances.push({ inst: this.orchardSpruceInst, items: sprucePts });
      if (bluePts.length > 0) this._clearableInstances.push({ inst: this.orchardBlueInst, items: bluePts });

      // Instanced weathered cut tree stumps in selective-harvest clearings
      if (stumpPositions.length > 0) {
        const stumpGeo = new THREE.CylinderGeometry(0.18, 0.28, 0.42, 6);
        stumpGeo.translate(0, 0.21, 0);
        const stumpInst = new THREE.InstancedMesh(stumpGeo, SHARED_BARK_MAT, stumpPositions.length);
        stumpInst.userData._noCelOutline = true;
        stumpPositions.forEach((sp, idx) => {
          dummy.position.set(sp.x, sp.y, sp.z);
          dummy.rotation.set(0, rand() * Math.PI * 2, 0);
          dummy.scale.setScalar(sp.s);
          dummy.updateMatrix();
          stumpInst.setMatrixAt(idx, dummy.matrix);
        });
        stumpInst.castShadow = false;
        stumpInst.receiveShadow = false;
        this.mapGroup.add(stumpInst);
        this._clearableInstances.push({ inst: stumpInst, items: stumpPositions.map((sp, idx) => ({ x: sp.x, z: sp.z, idx })) });
      }

      // Instanced felled freshly-cut Christmas trees lying along the muddy harvest tracks
      if (felledSpecs.length > 0) {
        const felledInst = new THREE.InstancedMesh(
          SHARED_SPRUCE_CROWN_GEO,
          SHARED_SPRUCE_MAT,
          felledSpecs.length
        );
        const felledCol = new THREE.Color(0xcbdcb6);
        felledSpecs.forEach((fs, idx) => {
          dummy.position.set(fs.x, fs.y, fs.z);
          dummy.rotation.set(Math.PI * 0.46, fs.yaw, 0.15);
          dummy.scale.set(fs.scale * 0.9, fs.scale * 0.85, fs.scale * 0.55);
          dummy.updateMatrix();
          felledInst.setMatrixAt(idx, dummy.matrix);
          felledInst.setColorAt(idx, felledCol);
        });
        felledInst.instanceMatrix.needsUpdate = true;
        if (felledInst.instanceColor) felledInst.instanceColor.needsUpdate = true;
        felledInst.castShadow = true;
        felledInst.receiveShadow = true;
        felledInst.userData._noCelOutline = true;
        this.mapGroup.add(felledInst);
        this._clearableInstances.push({ inst: felledInst, items: felledSpecs.map((fs, idx) => ({ x: fs.x, z: fs.z, idx })) });
      }

      // Instanced twine-netted baled Christmas tree bundles waiting along the dirt lanes!
      if (baleSpecs.length > 0) {
        const baleGeo = new THREE.CylinderGeometry(0.32, 0.38, 2.35, 10);
        baleGeo.rotateZ(Math.PI / 2);
        const baleMat = new THREE.MeshStandardMaterial({
          color: 0xcbd5c0, // white/sage tree-baling netting over dark evergreen needles
          roughness: 0.9
        });
        const baleInst = new THREE.InstancedMesh(baleGeo, baleMat, baleSpecs.length);
        baleSpecs.forEach((bs, idx) => {
          dummy.position.set(bs.x, bs.y, bs.z);
          dummy.rotation.set(0, bs.yaw, 0);
          dummy.scale.setScalar(bs.scale);
          dummy.updateMatrix();
          baleInst.setMatrixAt(idx, dummy.matrix);
        });
        baleInst.castShadow = true;
        baleInst.receiveShadow = true;
        this.mapGroup.add(baleInst);
        this._clearableInstances.push({ inst: baleInst, items: baleSpecs.map((bs, idx) => ({ x: bs.x, z: bs.z, idx })) });
      }
    }

    _buildMossyBoulders() {
      if (window.ENV && window.ENV.boulders === false) return;
      const season = (MAP_STATE && MAP_STATE.season) || 'autumn';
      const isWinter = season === 'winter';
      const isSummer = season === 'summer';
      const bRand = makeRng(((MAP_STATE && MAP_STATE.seed) || 4219) + 6131);

      // Sculpted welded low-poly boulder geometry (clean continuous normals for crisp cel shading & outlines)
      const bGeo = new THREE.IcosahedronGeometry(1.0, 1);
      const pos = bGeo.attributes.position;
      const hash3 = (a, b, c) => {
        const q = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453;
        return q - Math.floor(q);
      };
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        const vz = pos.getZ(i);
        const n = hash3(Math.round(vx * 50), Math.round(vy * 50), Math.round(vz * 50));
        const r = 0.78 + 0.36 * n;
        const squashY = vy < 0 ? 0.56 : 0.76;
        pos.setXYZ(i, vx * r, vy * r * squashY, vz * r);
      }
      bGeo.computeVertexNormals();

      const detTex = getPainterlyDetailTex();
      const bMat = new THREE.MeshToonMaterial({
        color: 0xffffff,
        gradientMap: getCelGradientTex()
      });
      bMat.onBeforeCompile = (shader) => {
        shader.uniforms.uDet = { value: detTex };
        shader.uniforms.uIsWinter = { value: isWinter ? 1.0 : 0.0 };
        shader.uniforms.uIsSummer = { value: isSummer ? 1.0 : 0.0 };
        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            `#include <common>
            varying vec3 vBldWorldPos;
            varying vec3 vBldWorldNorm;`
          )
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            vec4 bLocal = vec4(transformed, 1.0);
            vec3 bNorm = objectNormal;
            #ifdef USE_INSTANCING
              bLocal = instanceMatrix * bLocal;
              bNorm = mat3(instanceMatrix) * bNorm;
            #endif
            vec4 bWorld = modelMatrix * bLocal;
            vBldWorldPos = bWorld.xyz;
            vBldWorldNorm = normalize(mat3(modelMatrix) * bNorm);`
          );
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
            uniform sampler2D uDet;
            uniform float uIsWinter;
            uniform float uIsSummer;
            varying vec3 vBldWorldPos;
            varying vec3 vBldWorldNorm;`
          )
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
            {
              vec3 wn = normalize(vBldWorldNorm);
              vec2 ruv = (vBldWorldPos.xy + vec2(vBldWorldPos.z * 0.73, -vBldWorldPos.z * 0.41)) / 3.4;
              float crack = floor(texture2D(uDet, ruv).b * 4.0 + 0.5) * 0.25;
              // Base stone modulated by quantized Voronoi rock fractures (cel-open-world gfx.js boulder look!)
              diffuseColor.rgb *= (0.72 + 0.50 * crack);
              // Lush cel-shaded moss cap on upward-facing boulder tops (snow-dusted in Winter!)
              float mossMask = smoothstep(0.56, 0.78, wn.y + (crack - 0.5) * 0.24);
              vec3 mossCol = uIsWinter > 0.5
                ? vec3(0.76, 0.85, 0.94)
                : (uIsSummer > 0.5 ? vec3(0.11, 0.21, 0.05) : vec3(0.14, 0.19, 0.06));
              diffuseColor.rgb = mix(diffuseColor.rgb, mossCol, mossMask * 0.78);
            }`
          );
      };
      bMat.customProgramCacheKey = () => 'cel_mossy_boulder_v1';

      const specs = [];
      const isClearForBoulder = (x, z, checkTrees = true) => {
        if (Math.abs(x - getRoadX(z)) < 16) return false;
        if (Math.hypot(x - TRUCK_POS.x, z - TRUCK_POS.z) < 34) return false;
        if (Math.hypot(x - FUEL_TRUCK_POS.x, z - FUEL_TRUCK_POS.z) < 34) return false;
        if (x > -56 && x < 42 && z > -95 && z < 56) return false;
        if (isOnDirtRoad(x, z, 4.5)) return false;
        if (isInsideGameplayExclusion(x, z, 6)) return false;
        if (isInsideFarmlandZone(x, z, 4.0)) return false;
        if (isInsideOrchardMask(x, z, 0) && getHarvestLaneDist(x, z) < 4.2) return false;
        const clearings = (MAP_STATE && MAP_STATE.woodlandClearings) || [];
        for (let i = 0; i < clearings.length; i++) {
          const cl = clearings[i];
          if (Math.hypot(x - cl.x, z - cl.z) < cl.radius + 8) return false;
        }
        if (checkTrees && this.trees && this.trees.length > 0) {
          for (let i = 0; i < this.trees.length; i++) {
            const tp = this.trees[i].position;
            const dx = x - tp.x;
            const dz = z - tp.z;
            if (dx * dx + dz * dz < 25.0) return false; // stay >= 5m clear of harvestable trees!
          }
        }
        return true;
      };

      // 1. Orchard hillside low mossy outcrops (2-3 boulder clusters tucked into grassy swells, strictly off lanes & trees!)
      for (let attempt = 0; attempt < 260 && specs.length < 75; attempt++) {
        const x = 45 + bRand() * 580;
        const z = -290 + bRand() * 580;
        if (!isInsideOrchardMask(x, z, -4)) continue;
        if (isInsideOrchardPond(x, z, 2.5)) continue;
        if (!isClearForBoulder(x, z, true)) continue;
        const y = getTerrainHeight(x, z);
        if (y < 0.2) continue;
        const baseS = 0.72 + bRand() * 0.78;
        specs.push({ x, y, z, s: baseS, ry: bRand() * 6.28, sx: 1.0 + bRand() * 0.45, sy: 0.65 + bRand() * 0.35, sz: 0.9 + bRand() * 0.4, tone: bRand() });
        // Occasional companion smaller stone right beside it for organic cluster silhouette
        if (bRand() < 0.65 && specs.length < 75) {
          const ang = bRand() * 6.28;
          const dist = baseS * 1.15 + 0.4;
          const cx = x + Math.cos(ang) * dist;
          const cz = z + Math.sin(ang) * dist;
          if (isClearForBoulder(cx, cz, true)) {
            const cy = getTerrainHeight(cx, cz);
            const cs = baseS * (0.48 + bRand() * 0.34);
            specs.push({ x: cx, y: cy, z: cz, s: cs, ry: bRand() * 6.28, sx: 1.0 + bRand() * 0.35, sy: 0.6 + bRand() * 0.3, sz: 0.9 + bRand() * 0.35, tone: bRand() });
          }
        }
      }

      // 2. Orchard pond rim accent mossy rocks
      const ponds = (MAP_STATE && MAP_STATE.ponds) || [];
      for (const pond of ponds) {
        const cRot = Math.cos(pond.rot);
        const sRot = Math.sin(pond.rot);
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * Math.PI * 2 + bRand() * 0.5;
          const wob = 1.0 + Math.sin(ang * 2 + pond.wobPh) * 0.14 + Math.cos(ang * 3 - pond.wobPh) * 0.08;
          const lx = Math.cos(ang) * pond.rx * wob * (1.06 + bRand() * 0.18);
          const lz = Math.sin(ang) * pond.rz * wob * (1.06 + bRand() * 0.18);
          const wx = pond.x + lx * cRot - lz * sRot;
          const wz = pond.z + lx * sRot + lz * cRot;
          const wy = getTerrainHeight(wx, wz);
          const sc = 0.85 + bRand() * 0.95;
          specs.push({ x: wx, y: wy, z: wz, s: sc, ry: bRand() * 6.28, sx: 1.15, sy: 0.65, sz: 1.0, tone: bRand() });
        }
      }

      // 3. Forest perimeter, valley ridges & foothill dramatic mossy boulders
      for (let attempt = 0; attempt < 520 && specs.length < 270; attempt++) {
        const ang = bRand() * Math.PI * 2;
        const rad = 240 + bRand() * 980;
        const x = 260 + Math.cos(ang) * rad;
        const z = Math.sin(ang) * rad;
        if (isInsideOrchardMask(x, z, 2)) continue;
        if (Math.abs(z - getRiverZ(x)) < getRiverHalfWidth(x) + 2.5) continue;
        if (!isClearForBoulder(x, z, false)) continue;
        const y = getTerrainHeight(x, z);
        if (y < -0.5) continue;
        // Prefer slightly sloped or foothill terrain for natural rocky outcrops
        const hX = getTerrainHeight(x + 4, z);
        const hZ = getTerrainHeight(x, z + 4);
        const slope = Math.hypot(hX - y, hZ - y) / 4.0;
        if (slope < 0.06 && bRand() < 0.55) continue;
        const sc = 1.35 + bRand() * 2.25;
        specs.push({ x, y, z, s: sc, ry: bRand() * 6.28, sx: 1.05 + bRand() * 0.45, sy: 0.68 + bRand() * 0.42, sz: 0.95 + bRand() * 0.4, tone: bRand() });
      }

      if (specs.length === 0) return;
      const inst = new THREE.InstancedMesh(bGeo, bMat, specs.length);
      const dummy = new THREE.Object3D();
      const tmpC = new THREE.Color();
      const colWarm = new THREE.Color(isWinter ? 0x9aa8b6 : 0x7c7468);
      const colCool = new THREE.Color(isWinter ? 0x7c8ea0 : 0x5c6066);

      for (let i = 0; i < specs.length; i++) {
        const sp = specs[i];
        dummy.position.set(sp.x, sp.y + sp.s * sp.sy * 0.24, sp.z);
        dummy.rotation.set((bRand() - 0.5) * 0.22, sp.ry, (bRand() - 0.5) * 0.22);
        dummy.scale.set(sp.s * sp.sx, sp.s * sp.sy, sp.s * sp.sz);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
        tmpC.copy(colWarm).lerp(colCool, sp.tone);
        inst.setColorAt(i, tmpC);
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.castShadow = true;
      inst.receiveShadow = true;
      inst.userData._isDistantFoliage = true;
      this.mapGroup.add(inst);
      if (this._clearableInstances) {
        this._clearableInstances.push({ inst, items: specs.map((sp, idx) => ({ x: sp.x, z: sp.z, idx })) });
      }
    }

    _loadForestPack() {
      if (this.forestPackMeshes && this.forestPackMeshes.length > 0) {
        return Promise.resolve(this.forestPackMeshes);
      }
      if (typeof THREE.GLTFLoader === 'undefined') {
        return Promise.resolve([]);
      }
      const loader = new THREE.GLTFLoader();

      const loadGlb = (url, label) =>
        new Promise((resolve) => {
          if (!url) return resolve(null);
          if (typeof url === 'string' && url.startsWith('data:')) {
            try {
              const comma = url.indexOf(',');
              const bin = atob(comma >= 0 ? url.slice(comma + 1) : url);
              const bytes = new Uint8Array(bin.length);
              for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
              loader.parse(
                bytes.buffer,
                '',
                (gltf) => resolve(gltf),
                (err) => {
                  console.warn(`[ForestPack:${label}] Parse error:`, err);
                  resolve(null);
                }
              );
            } catch (err) {
              console.warn(`[ForestPack:${label}] Base64 decode error:`, err);
              resolve(null);
            }
            return;
          }
          loader.load(
            url,
            (gltf) => resolve(gltf),
            undefined,
            (err) => {
              console.warn(`[ForestPack:${label}] Load error:`, err);
              resolve(null);
            }
          );
        });

      const makeSharedAtlasToonMat = (gltf, fallbackColor = 0xffffff) => {
        let atlasTex = null;
        gltf.scene.traverse((obj) => {
          if (atlasTex || !obj.isMesh || !obj.material) return;
          const m = Array.isArray(obj.material) ? obj.material[0] : obj.material;
          if (m && m.map) atlasTex = m.map;
        });
        const mat = new THREE.MeshToonMaterial({
          color: atlasTex ? 0xffffff : fallbackColor,
          map: atlasTex || null,
          gradientMap: getCelGradientTex(),
          side: THREE.DoubleSide
        });
        mat.userData = { _sharedCelMat: true };
        return mat;
      };

      const cloneBakedGeo = (obj) => {
        const geo = obj.geometry.clone();
        geo.applyMatrix4(obj.matrixWorld);
        geo.computeBoundingBox();
        geo.computeBoundingSphere();
        geo.userData = geo.userData || {};
        geo.userData._sharedForestGeo = true;
        return geo;
      };

      const processBasePack = (gltf) => {
        if (!gltf) return [];
        const pairMap = new Map();
        const standalone = [];
        const forestBarkMat = new THREE.MeshToonMaterial({
          color: 0x4a311e,
          gradientMap: getCelGradientTex(),
          side: THREE.DoubleSide
        });
        forestBarkMat.userData = { _sharedCelMat: true };
        const forestCanopyMat = new THREE.MeshToonMaterial({
          color: 0xffffff,
          gradientMap: getCelGradientTex(),
          side: THREE.DoubleSide
        });
        forestCanopyMat.userData = { _sharedCelMat: true };

        gltf.scene.updateMatrixWorld(true);
        const tmpSize = new THREE.Vector3();
        gltf.scene.traverse((obj) => {
          if (!obj.isMesh || !obj.geometry) return;
          const geo = cloneBakedGeo(obj);
          geo.boundingBox.getSize(tmpSize);

          const nm = obj.name || (obj.parent && obj.parent.name) || '';
          const trunkMatch = nm.match(/^(BlendTree_\d+)_Trunk$/);
          const canopyMatch = nm.match(/^(BlendTree_\d+)_Canopy$/);
          if (trunkMatch || canopyMatch) {
            const baseKey = trunkMatch ? trunkMatch[1] : canopyMatch[1];
            let entry = pairMap.get(baseKey);
            if (!entry) {
              entry = {
                name: baseKey,
                pack: 'base',
                species: 'broadleaf',
                seasonTag: 'any',
                isAutumnBaked: false,
                scaleMul: 1.0,
                colliderRadFactor: 0.22,
                colliderHeightFactor: 0.98,
                trunkRadFactor: 0.055,
                trunkGeo: null,
                canopyGeo: null,
                trunkMat: forestBarkMat,
                canopyMat: forestCanopyMat,
                hasTex: false,
                isSnow: false,
                isDead: false
              };
              pairMap.set(baseKey, entry);
            }
            if (trunkMatch) {
              entry.trunkGeo = geo;
            } else {
              entry.canopyGeo = geo;
              const aspect = Math.max(tmpSize.x, tmpSize.z) / Math.max(0.01, tmpSize.y);
              entry.species = aspect < 0.62 ? 'conifer' : aspect < 0.78 ? 'birch' : 'broadleaf';
            }
            return;
          }

          const srcMat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
          const hasTex = Boolean(srcMat && srcMat.map);
          const toonMat = new THREE.MeshToonMaterial({
            color: 0xffffff,
            map: hasTex ? srcMat.map : null,
            gradientMap: getCelGradientTex(),
            side: THREE.DoubleSide
          });
          toonMat.userData = { _sharedCelMat: true };
          const isSnow = nm.toLowerCase().includes('snow');
          const aspect = Math.max(tmpSize.x, tmpSize.z) / Math.max(0.01, tmpSize.y);
          standalone.push({
            name: nm || `ZipTree_${standalone.length}`,
            pack: 'base',
            species: isSnow ? 'conifer' : aspect < 0.60 ? 'conifer' : 'broadleaf',
            seasonTag: isSnow ? 'winter' : 'any',
            isAutumnBaked: false,
            scaleMul: 1.0,
            colliderRadFactor: 0.22,
            colliderHeightFactor: 0.98,
            trunkRadFactor: 0.055,
            geometry: geo,
            material: toonMat,
            hasTex,
            isSnow,
            isDead: false
          });
        });

        const meshes = [];
        for (const entry of pairMap.values()) {
          entry.isDead = Boolean(entry.trunkGeo && !entry.canopyGeo);
          if (entry.isDead) entry.species = 'dead';
          meshes.push(entry);
        }
        meshes.push(...standalone);
        return meshes;
      };

      const processAmiPolygonPack = (gltf, undergrowthOut) => {
        if (!gltf) return [];
        const trees = [];
        const sharedMat = makeSharedAtlasToonMat(gltf);
        gltf.scene.updateMatrixWorld(true);
        gltf.scene.traverse((obj) => {
          if (!obj.isMesh || !obj.geometry) return;
          const nm = (obj.name || (obj.parent && obj.parent.name) || '').trim();
          if (!nm) return;
          const geo = cloneBakedGeo(obj);

          // Undergrowth / ground detail props (1:1 real-world meters)
          if (nm.startsWith('am_bush_')) {
            const isAut = nm === 'am_bush_3' || nm === 'am_bush_4';
            undergrowthOut.bushes.push({
              name: nm,
              pack: 'amipolygon',
              geometry: geo,
              material: sharedMat,
              seasonTag: isAut ? 'autumn' : 'green',
              isAutumnBaked: isAut
            });
            return;
          }
          if (nm.startsWith('am_stump_')) {
            undergrowthOut.stumps.push({ name: nm, pack: 'amipolygon', geometry: geo, material: sharedMat });
            return;
          }
          if (nm.startsWith('am_log_')) {
            undergrowthOut.logs.push({ name: nm, pack: 'amipolygon', geometry: geo, material: sharedMat });
            return;
          }

          // Unit-height (H=1.000) AmiPolyGon Trees
          let species = 'broadleaf';
          let seasonTag = 'green';
          let isAutumnBaked = false;
          let isDead = false;
          let isSapling = false;
          let scaleMul = 1.0;
          let colliderRadFactor = 0.28;

          if (nm === 'am_broadleaf_1' || nm === 'am_broadleaf_2') {
            species = 'broadleaf';
            seasonTag = 'green';
            colliderRadFactor = nm === 'am_broadleaf_1' ? 0.31 : 0.27;
          } else if (nm === 'am_broadleaf_3') {
            species = 'broadleaf';
            seasonTag = 'green';
            isSapling = true;
            scaleMul = 0.48;
            colliderRadFactor = 0.22;
          } else if (nm === 'am_broadleaf_4' || nm === 'am_broadleaf_5') {
            species = 'broadleaf';
            seasonTag = 'autumn';
            isAutumnBaked = true;
            colliderRadFactor = nm === 'am_broadleaf_4' ? 0.31 : 0.27;
          } else if (nm === 'am_broadleaf_6') {
            species = 'broadleaf';
            seasonTag = 'autumn';
            isAutumnBaked = true;
            isSapling = true;
            scaleMul = 0.48;
            colliderRadFactor = 0.22;
          } else if (nm === 'am_pine_1' || nm === 'am_pine_2') {
            species = 'conifer';
            seasonTag = 'any';
            colliderRadFactor = nm === 'am_pine_1' ? 0.23 : 0.20;
          } else if (nm === 'am_pine_3') {
            species = 'conifer';
            seasonTag = 'any';
            isSapling = true;
            scaleMul = 0.48;
            colliderRadFactor = 0.18;
          } else if (nm.startsWith('am_dead_')) {
            species = 'dead';
            seasonTag = 'any';
            isDead = true;
            scaleMul = nm === 'am_dead_3' ? 0.55 : 0.92;
            colliderRadFactor = 0.16;
          }

          trees.push({
            name: nm,
            pack: 'amipolygon',
            species,
            seasonTag,
            isAutumnBaked,
            isSapling,
            isDead,
            isSnow: false,
            scaleMul,
            colliderRadFactor,
            colliderHeightFactor: 0.98,
            trunkRadFactor: 0.055,
            geometry: geo,
            material: sharedMat,
            hasTex: true
          });
        });
        return trees;
      };

      const processTemperatePack = (gltf) => {
        if (!gltf) return [];
        const trees = [];
        const sharedMat = makeSharedAtlasToonMat(gltf);
        const wideBroadleaf = new Set(['tc_tree_001', 'tc_tree_002', 'tc_tree_015', 'tc_tree_016']);
        const medBroadleaf = new Set(['tc_tree_003', 'tc_tree_007', 'tc_tree_008', 'tc_tree_009', 'tc_tree_010']);
        const slenderBirch = new Set(['tc_tree_005', 'tc_tree_006', 'tc_tree_011', 'tc_tree_012', 'tc_tree_013', 'tc_tree_014']);
        const coniferPine = new Set(['tc_tree_017', 'tc_tree_018']);
        const coniferCol = new Set(['tc_tree_004', 'tc_tree_019', 'tc_tree_020']);

        gltf.scene.updateMatrixWorld(true);
        gltf.scene.traverse((obj) => {
          if (!obj.isMesh || !obj.geometry) return;
          const rawNm = (obj.name || (obj.parent && obj.parent.name) || '').trim();
          const nm = rawNm.replace(/_Mesh$/i, '');
          if (!nm) return;
          const geo = cloneBakedGeo(obj);

          let species = 'broadleaf';
          let subType = 'med';
          let isDead = false;
          let scaleMul = 1.0;
          let colliderRadFactor = 0.26;

          if (nm === 'tc_tree_021' || nm === 'tc_tree_014' || nm.toLowerCase().includes('dead')) {
            species = 'dead';
            subType = 'snag';
            isDead = true;
            scaleMul = 0.92;
            colliderRadFactor = 0.16;
          } else if (coniferPine.has(nm)) {
            species = 'conifer';
            subType = 'pine';
            scaleMul = 1.02;
            colliderRadFactor = 0.22;
          } else if (coniferCol.has(nm)) {
            species = 'conifer';
            subType = 'columnar';
            scaleMul = 1.04;
            colliderRadFactor = 0.18;
          } else if (slenderBirch.has(nm)) {
            species = 'birch';
            subType = 'slender';
            scaleMul = 1.02;
            colliderRadFactor = 0.22;
          } else if (wideBroadleaf.has(nm)) {
            species = 'broadleaf';
            subType = 'wide';
            scaleMul = nm === 'tc_tree_015' || nm === 'tc_tree_016' ? 1.08 : 1.0;
            colliderRadFactor = nm === 'tc_tree_015' ? 0.36 : 0.31;
          } else if (medBroadleaf.has(nm)) {
            species = 'broadleaf';
            subType = 'med';
            colliderRadFactor = 0.27;
          }

          trees.push({
            name: nm,
            pack: 'temperate',
            species,
            subType,
            seasonTag: 'any',
            isAutumnBaked: false,
            isSapling: false,
            isDead,
            isSnow: false,
            scaleMul,
            colliderRadFactor,
            colliderHeightFactor: 0.98,
            trunkRadFactor: 0.055,
            geometry: geo,
            material: sharedMat,
            hasTex: true
          });
        });
        return trees;
      };

      const processUndergrowthPack = (gltf, undergrowthOut) => {
        if (!gltf) return;
        const sharedMat = makeSharedAtlasToonMat(gltf);
        gltf.scene.updateMatrixWorld(true);
        gltf.scene.traverse((obj) => {
          if (!obj.isMesh || !obj.geometry) return;
          const nm = (obj.name || (obj.parent && obj.parent.name) || '').trim();
          if (!nm) return;
          const geo = cloneBakedGeo(obj);
          const item = { name: nm, pack: 'undergrowth', geometry: geo, material: sharedMat, seasonTag: 'any', isAutumnBaked: false };
          if (nm.startsWith('ug_bush_')) undergrowthOut.bushes.push(item);
          else if (nm.startsWith('ug_flower_')) undergrowthOut.flowers.push(item);
          else if (nm.startsWith('ug_grass_')) undergrowthOut.grass.push(item);
          else if (nm.startsWith('ug_mushroom_')) undergrowthOut.mushrooms.push(item);
          else if (nm.startsWith('ug_stone_')) undergrowthOut.stones.push(item);
        });
      };

      const baseUrl = window.__FOREST_PACK_GLB_URL || 'assets/forest_pack.glb';
      const amiUrl = window.__FOREST_AMIPOLYGON_GLB_URL || 'assets/forest_pack_amipolygon.glb';
      const tempUrl = window.__FOREST_TEMPERATE_GLB_URL || 'assets/forest_pack_temperate.glb';
      const ugUrl = window.__FOREST_UNDERGROWTH_GLB_URL || 'assets/forest_pack_undergrowth.glb';

      return Promise.all([
        loadGlb(baseUrl, 'base'),
        loadGlb(amiUrl, 'amipolygon'),
        loadGlb(tempUrl, 'temperate'),
        loadGlb(ugUrl, 'undergrowth')
      ]).then(([baseGltf, amiGltf, tempGltf, ugGltf]) => {
        const undergrowth = { bushes: [], flowers: [], grass: [], mushrooms: [], stones: [], stumps: [], logs: [] };
        const baseTrees = processBasePack(baseGltf);
        const amiTrees = processAmiPolygonPack(amiGltf, undergrowth);
        const tempTrees = processTemperatePack(tempGltf);
        processUndergrowthPack(ugGltf, undergrowth);

        // Keep forestPackMeshes strictly LIVE LEAFY TREES ONLY (strip all bare dark-brown dead/snag/pipe-branch trees!)
        const allTrees = [...baseTrees, ...amiTrees, ...tempTrees].filter((t) => {
          const low = (t.name || '').toLowerCase();
          return (
            !t.isDead &&
            t.species !== 'dead' &&
            t.subType !== 'snag' &&
            !low.includes('dead') &&
            !low.includes('snag') &&
            !low.includes('tc_tree_021') &&
            !low.includes('tc_tree_014') &&
            !low.includes('low_poly_forest_tree01') &&
            !low.includes('low_poly_forest_tree04') &&
            !low.includes('low_poly_forest_treethin02') &&
            !low.includes('low_poly_forest_treetall02')
          );
        });
        if (window.HHLook) window.HHLook.restyleTrees(allTrees, getCelGradientTex());
        this.forestPackMeshes = allTrees;
        this.forestUndergrowth = undergrowth;
        const propCount =
          undergrowth.bushes.length +
          undergrowth.flowers.length +
          undergrowth.grass.length +
          undergrowth.mushrooms.length +
          undergrowth.stones.length +
          undergrowth.stumps.length +
          undergrowth.logs.length;
        console.log(
          `[ForestPack] Loaded ${allTrees.length} cel-shaded tree variants (base:${baseTrees.length}, ami:${amiTrees.length}, temperate:${tempTrees.length}) + ${propCount} undergrowth props`
        );
        return allTrees;
      });
    }

    _buildDenseAutumnForest() {
      // Organic Pacific Northwest seasonal forest: species-clustered perimeter wall, valley groves,
      // outer mountain-edge clearings, 1-3 random orchard tree clusters, & lean undergrowth accents!
      ensureSharedTreeAssets();

      const isInsideOrchardOrRoadOrRiver = (x, z) => {
        if (isInsideGameplayExclusion(x, z, 6)) return true;
        // Keep curved highway & utility corridor clear
        if (Math.abs(x - getRoadX(z)) < 18) return true;
        // Clear tall forest trees widely around BOTH trucks & highway staging area (unobstructed approaches!)
        if (Math.hypot(x - TRUCK_POS.x, z - TRUCK_POS.z) < 46) return true;
        if (Math.hypot(x - FUEL_TRUCK_POS.x, z - FUEL_TRUCK_POS.z) < 46) return true;
        if (x > -56 && x < 24 && z > -55 && z < 52) return true;
        // Keep red barn, farmhouse, silo & sawmill shed completely clear of clipping trees!
        if (Math.hypot(x - 12, z + 55) < 26) return true;
        if (Math.hypot(x - 16, z + 80) < 26) return true;
        if (Math.hypot(x - 30, z + 48) < 18) return true;
        // Keep scenic woodland cabins, farms & ranches (including full huge fenced pastures!) clear of clipping trees!
        const clearings = (MAP_STATE && MAP_STATE.woodlandClearings) || [];
        for (let ci = 0; ci < clearings.length; ci++) {
          const cl = clearings[ci];
          if (Math.hypot(x - cl.x, z - cl.z) < cl.radius) return true;
          if (cl.type === 'farm' || cl.type === 'ranch') {
            const dx = x - cl.x;
            const dz = z - cl.z;
            const cr = Math.cos(cl.rotY);
            const sr = Math.sin(cl.rotY);
            const lx = dx * cr - dz * sr;
            const lz = dx * sr + dz * cr;
            if (cl.type === 'farm' && lx > -38 && lx < 74 && lz > -64 && lz < 30) return true;
            if (cl.type === 'ranch' && lx > -44 && lx < 88 && lz > -80 && lz < 32) return true;
          }
        }
        // Keep main backcountry dirt road loop & all settlement driveways clear of clipping trees!
        if (isOnDirtRoad(x, z, 4.2)) return true;
        // Keep large valley cornfields, soybean fields & their dirt access roads clear of scattered forest trees!
        if (isInsideFarmlandZone(x, z, 4.0)) return true;
        // Keep river water channel clear
        if (Math.abs(z - getRiverZ(x)) < getRiverHalfWidth(x) + 5.5) return true;
        // Wild forest tightly hugs EVERY irregular bay, cove, peninsula & split divider of the 5x orchard!
        if (isInsideOrchardMask(x, z, 6.0)) return true;
        return false;
      };

      // Spatial hash grid to prevent trees from embedding inside each other
      const occupiedCells = new Set();
      const claimSpot = (x, z, cellSize = 7.4) => {
        const key = `${Math.floor(x / cellSize)},${Math.floor(z / cellSize)}`;
        if (occupiedCells.has(key)) return false;
        occupiedCells.add(key);
        return true;
      };

      const season = (MAP_STATE && MAP_STATE.season) || 'autumn';
      const isSummer = season === 'summer';
      const isWinter = season === 'winter';
      const seedBase = MAP_STATE ? MAP_STATE.seed : 4219;
      const phA = MAP_STATE ? MAP_STATE.wavePhA : 0.4;
      const phB = MAP_STATE ? MAP_STATE.wavePhB : 1.1;
      const fRand = makeRng(seedBase + 777);

      // Seeded 2D Organic Tree-Family Biome Field:
      // Spawns trees MOSTLY in large cohesive family stands (~240m conifer, broadleaf, or birch groves)
      // with only slight (~12%) intermingling near grove transitions!
      const sampleGroveBiome = (x, z, y, isRiparian = false) => {
        // Domain-warped low-frequency family stand coordinates (~220-280m family zones)
        const wx = x + Math.sin(z * 0.0062 + phA) * 72;
        const wz = z + Math.cos(x * 0.0062 - phB) * 72;
        const standVal =
          Math.sin(wx * 0.0078 + phA) * Math.cos(wz * 0.0074 + phB) * 0.65 +
          Math.sin((wx * 0.72 - wz * 0.68) * 0.0115 + phB) * 0.35;
        const birchVal = Math.cos(wx * 0.0105 - wz * 0.0095 + phA * 1.7);
        const clearingVal =
          Math.sin(x * 0.0048 + phB) * Math.cos(z * 0.0052 - phA) * 0.65 +
          Math.cos((x + z) * 0.0036 + phA) * 0.35;
        const paletteIdx = Math.abs(Math.floor((Math.sin(wx * 0.010 + wz * 0.009) * 0.5 + 0.5) * 8));

        let biome;
        let nearBorder = false;
        if (isRiparian) {
          biome = birchVal > -0.1 ? 'birch' : 'broadleaf';
        } else if (y > 22 || (isWinter && standVal > -0.25)) {
          biome = 'conifer';
        } else if (standVal > 0.06) {
          biome = 'conifer';
          nearBorder = standVal < 0.18;
        } else if (birchVal > 0.38) {
          biome = 'birch';
          nearBorder = birchVal < 0.50;
        } else {
          biome = 'broadleaf';
          nearBorder = standVal > -0.06;
        }
        return { biome, paletteIdx, clearingVal, nearBorder };
      };

      const allForestPositions = [];
      const edgeUndergrowthAnchors = [];
      const snagPositions = [];
      const boulderPositions = [];

      const pushForestTree = (x, y, z, scale, isRiparian = false, forcedBiome = null, isOrchardCluster = false) => {
        const g = sampleGroveBiome(x, z, y, isRiparian);
        let biome = forcedBiome || g.biome;
        // Slight natural intermingling (~14% near borders, ~6% inside stands) while keeping families strongly grouped!
        if (!forcedBiome && !isOrchardCluster) {
          const mixChance = g.nearBorder ? 0.14 : 0.06;
          if (fRand() < mixChance) {
            if (biome === 'conifer') biome = fRand() < 0.65 ? 'broadleaf' : 'birch';
            else if (biome === 'broadleaf') biome = fRand() < 0.6 ? 'conifer' : 'birch';
            else biome = fRand() < 0.6 ? 'broadleaf' : 'conifer';
          }
        }
        const kind = biome === 'conifer' ? 'con' : biome === 'birch' ? 'birch' : 'dec';
        allForestPositions.push({
          x,
          y,
          z,
          scale,
          kind,
          biome,
          paletteIdx: g.paletteIdx,
          isRiparian,
          isOrchardCluster
        });
      };

      // Ring 0: Dense unbroken perimeter treeline wall right outside the 5x orchard boundary (5..95m outside farm edge)
      let wallAttempts = 0;
      while (allForestPositions.length < 2400 && wallAttempts < 38000) {
        wallAttempts++;
        const x = -120 + fRand() * 940;
        const z = -460 + fRand() * 920;
        if (isInsideOrchardOrRoadOrRiver(x, z)) continue;
        if (!isInsideOrchardMask(x, z, 95)) continue;

        const y = getTerrainHeight(x, z);
        if (y < -1.5) continue;
        if (!claimSpot(x, z, 5.2)) continue;

        const scale = 2.05 + fRand() * 1.25;
        pushForestTree(x, y, z, scale, false);

        // Save inner-edge tree anchors (within ~30m of orchard edge) for lean undergrowth detailing!
        if (edgeUndergrowthAnchors.length < 400 && isInsideOrchardMask(x, z, 32)) {
          edgeUndergrowthAnchors.push({ x, y, z });
        }
      }

      // Band 1: Dense mid-valley woodland filling all non-farmland / non-orchard areas out to ~980m from center
      let attempts = 0;
      while (allForestPositions.length < 5600 && attempts < 62000) {
        attempts++;
        const x = -720 + fRand() * 1960;
        const z = -980 + fRand() * 1960;
        if (Math.hypot(x - 260, z) > 980) continue;
        if (isInsideOrchardOrRoadOrRiver(x, z)) continue;

        const y = getTerrainHeight(x, z);
        if (y < -1.5) continue;
        if (!claimSpot(x, z, 6.4)) continue;

        const scale = 2.25 + fRand() * 1.55;
        pushForestTree(x, y, z, scale, false);
      }

      // Band 2: Dense outer valley forest transitioning smoothly into thickening foothills (820m..1720m)
      let outerAttempts = 0;
      const outerCells = new Set();
      while (allForestPositions.length < 7800 && outerAttempts < 48000) {
        outerAttempts++;
        const ang = fRand() * Math.PI * 2;
        const rad = 820 + Math.sqrt(fRand()) * 900;
        const x = 260 + Math.cos(ang) * rad;
        const z = Math.sin(ang) * rad;
        if (isInsideOrchardOrRoadOrRiver(x, z)) continue;
        const y = getTerrainHeight(x, z);
        if (y < -1.5) continue;

        const g = sampleGroveBiome(x, z, y, false);
        const foothillT = THREE.MathUtils.smoothstep(rad, 950, 1620);
        const clearingCut = THREE.MathUtils.lerp(-0.48, -0.88, foothillT);
        if (g.clearingVal < clearingCut) continue;

        const cellSize = THREE.MathUtils.lerp(14.5, 11.0, foothillT);
        const ck = `${Math.floor(x / cellSize)},${Math.floor(z / cellSize)}`;
        if (outerCells.has(ck)) continue;
        outerCells.add(ck);

        const scale = THREE.MathUtils.lerp(3.6, 5.1, foothillT) + fRand() * 2.2;
        const forcedB = foothillT > 0.55 && fRand() < foothillT * 0.78 ? 'conifer' : null;
        pushForestTree(x, y, z, scale, false, forcedB);
      }

      // Band 3: Dense Foothill & Climbing Mountain-Slope Evergreen Forest (1520m..2950m)
      // Optimized instance count + slightly wider mountain canopy scale keeps the mountains lush at ~40% the triangles!
      let slopeAttempts = 0;
      const slopeCells = new Set();
      while (allForestPositions.length < 10400 && slopeAttempts < 52000) {
        slopeAttempts++;
        const ang = fRand() * Math.PI * 2;
        const u = fRand();
        const rad = 1520 + Math.pow(u, 0.85) * 1430;
        const x = 260 + Math.cos(ang) * rad;
        const z = Math.sin(ang) * rad;
        const y = getTerrainHeight(x, z);
        if (y < 2.0) continue;

        const treelineNoise = Math.sin(ang * 13 + rad * 0.008) * 28 + Math.cos(ang * 23) * 16;
        const localTreeline = 235 + treelineNoise;
        if (y > localTreeline) continue;
        if (y > localTreeline - 55) {
          const thinChance = (y - (localTreeline - 55)) / 55;
          if (fRand() < thinChance * 0.85) continue;
        }

        const slopeT = THREE.MathUtils.clamp((rad - 1520) / 1430, 0, 1);
        const sCell = THREE.MathUtils.lerp(17.5, 25.0, slopeT);
        const sk = `${Math.floor(x / sCell)},${Math.floor(z / sCell)}`;
        if (slopeCells.has(sk)) continue;
        slopeCells.add(sk);

        const scale = 5.0 + slopeT * 3.8 + fRand() * 2.6;
        const forcedSlopeBiome = y > 55 || fRand() < 0.88 ? 'conifer' : 'mixed';
        pushForestTree(x, y, z, scale, false, forcedSlopeBiome);
      }

      // Glowing golden Riparian Cottonwoods & Slender Birches tracing BOTH riverbanks!
      for (let i = 0; i < 260; i++) {
        const x = -640 + (i / 260) * 1640 + (fRand() - 0.5) * 6;
        const side = i % 2 === 0 ? -1 : 1;
        const z = getRiverZ(x) + side * (getRiverHalfWidth(x) + 6.5 + fRand() * 10);
        if (Math.abs(x - getRoadX(z)) < 17) continue;
        const y = getTerrainHeight(x, z);
        if (y < -1.5) continue;
        if (!claimSpot(x, z, 6.4)) continue;
        pushForestTree(x, y, z, 1.35 + fRand() * 0.95, true);
        if (edgeUndergrowthAnchors.length < 560 && x > -80 && x < 720) {
          edgeUndergrowthAnchors.push({ x, y, z });
        }
      }

      // =========================================================================
      // RANDOM ORCHARD TREE CLUSTERS (STRICTLY 1 to 3 MINI-GROVES PER MAP)
      // Cleanly excluded from harvestable orchard trees, lanes, ponds & buildings!
      // =========================================================================
      const orchardClusterUndergrowth = [];
      const clusters = !this.wildfireMode && MAP_STATE && Array.isArray(MAP_STATE.orchardClusters)
        ? MAP_STATE.orchardClusters.slice(0, 3)
        : [];
      for (let cIdx = 0; cIdx < clusters.length; cIdx++) {
        const cl = clusters[cIdx];
        const cRand = makeRng(cl.seed || seedBase + 4000 + cIdx * 313);
        const placedInCluster = [];
        const targetTrees = Math.max(3, Math.min(6, cl.treeCount || 4));

        // 1. Hero center tree + 2..5 companion trees forming an organic grove
        for (let t = 0; t < targetTrees; t++) {
          for (let tries = 0; tries < 28; tries++) {
            const rad = t === 0 ? cRand() * 2.6 : 4.6 + cRand() * (cl.radius * 0.66);
            const ang = cRand() * Math.PI * 2;
            const tx = cl.x + Math.cos(ang) * rad;
            const tz = cl.z + Math.sin(ang) * rad;
            if (placedInCluster.some((pt) => Math.hypot(pt.x - tx, pt.z - tz) < 5.0)) continue;
            const ty = getTerrainHeight(tx, tz);
            if (ty < 0.0) continue;
            const scale = t === 0 ? 2.15 + cRand() * 0.45 : 1.45 + cRand() * 0.72;
            placedInCluster.push({ x: tx, y: ty, z: tz });
            pushForestTree(tx, ty, tz, scale, false, cl.theme, true);
            break;
          }
        }

        // 2. Tuck 4..6 undergrowth accents (bushes, wildflowers, mushrooms, stump/log/stone) around cluster bases
        const accentCount = 4 + Math.floor(cRand() * 3);
        for (let a = 0; a < accentCount; a++) {
          const anchor = placedInCluster[a % Math.max(1, placedInCluster.length)] || cl;
          const ang = cRand() * Math.PI * 2;
          const dist = 2.0 + cRand() * 4.2;
          const ax = anchor.x + Math.cos(ang) * dist;
          const az = anchor.z + Math.sin(ang) * dist;
          const ay = getTerrainHeight(ax, az);
          if (ay < 0.0) continue;
          orchardClusterUndergrowth.push({
            x: ax,
            y: ay,
            z: az,
            slot: a,
            rotY: cRand() * Math.PI * 2,
            scale: 0.9 + cRand() * 0.45
          });
        }
      }

      // Populate the surrounding forest + orchard clusters using ALL loaded GLB tree packs!
      const dummy = new THREE.Object3D();
      const pack = this.forestPackMeshes || [];
      if (pack.length > 0 && allForestPositions.length > 0) {
        const snowVariants = pack.filter((m) => m.isSnow);
        const deadVariants = pack.filter((m) => m.isDead || m.species === 'dead');

        // Season-appropriate species pools (Autumn uses pre-painted autumn AmiPolyGon broadleafs!)
        const coniferPool = pack.filter((m) => !m.isSnow && !m.isDead && m.species === 'conifer');
        const birchPool = pack.filter((m) => !m.isSnow && !m.isDead && m.species === 'birch');
        const broadleafPool = pack.filter((m) => {
          if (m.isSnow || m.isDead || m.species !== 'broadleaf') return false;
          if (m.pack === 'amipolygon') {
            if (isSummer) return m.seasonTag === 'green';
            if (season === 'autumn') return m.seasonTag === 'autumn';
            return true;
          }
          return true;
        });
        const fallbackPool = pack.filter((m) => !m.isSnow && !m.isDead);
        const safeConifer = coniferPool.length > 0 ? coniferPool : fallbackPool;
        const safeBroadleaf = broadleafPool.length > 0 ? broadleafPool : fallbackPool;
        const safeBirch = birchPool.length > 0 ? birchPool : safeBroadleaf;
        const safeDead = deadVariants.length > 0 ? deadVariants : safeConifer;

        // Seasonal foliage color palettes
        const blendFoliagePalette = isWinter
          ? [
              new THREE.Color(0xc5d8ea),
              new THREE.Color(0xdbe8f5),
              new THREE.Color(0x52796f),
              new THREE.Color(0x3a5a40),
              new THREE.Color(0xb0c9de)
            ]
          : isSummer
            ? [
                new THREE.Color(0x2d6a27),
                new THREE.Color(0x3a7d2c),
                new THREE.Color(0x4d8c32),
                new THREE.Color(0x245622),
                new THREE.Color(0x5a9638),
                new THREE.Color(0x326e2a)
              ]
            : [
                new THREE.Color(0xb23e14), // rich burnt sienna
                new THREE.Color(0xc47414), // deep golden ochre
                new THREE.Color(0x982218), // rich russet maple
                new THREE.Color(0xcf941c), // warm aspen gold
                new THREE.Color(0x365a1a), // deep autumn olive
                new THREE.Color(0x1e4a24), // cascade dark evergreen
                new THREE.Color(0xc25418), // warm autumn amber
                new THREE.Color(0x7a4814)  // deep chestnut bronze
              ];

        const temperateAutumnBroadleafTints = [
          new THREE.Color(0xe4c678),
          new THREE.Color(0xdca052),
          new THREE.Color(0xc87a48),
          new THREE.Color(0xc2b25c),
          new THREE.Color(0xd8ad5a),
          new THREE.Color(0xb88642)
        ];
        const temperateAutumnBirchTints = [
          new THREE.Color(0xe8cc76),
          new THREE.Color(0xdfb858),
          new THREE.Color(0xd4b45c),
          new THREE.Color(0xebd282)
        ];
        const summerGreenTints = [
          new THREE.Color(0xffffff),
          new THREE.Color(0xecfdf5),
          new THREE.Color(0xdcfce7),
          new THREE.Color(0xe5f5d6)
        ];
        const coniferTints = isWinter
          ? [new THREE.Color(0xe4f0fb), new THREE.Color(0xd4e6f5), new THREE.Color(0xdce8f2)]
          : [new THREE.Color(0x588e5a), new THREE.Color(0x4a7f50), new THREE.Color(0x649660)];
        const autumnBakedTint = new THREE.Color(0xc8a472);
        const winterFrostTints = [
          new THREE.Color(0xdbeafe),
          new THREE.Color(0xeef6ff),
          new THREE.Color(0xcbd5e1),
          new THREE.Color(0xd6e4f0)
        ];
        const deadTint = new THREE.Color(isWinter ? 0xd8e2ec : 0xf4eee6);
        const whiteCol = new THREE.Color(0xffffff);

        const buckets = pack.map(() => []);
        const packIdxMap = new Map(pack.map((m, idx) => [m, idx]));

        for (let i = 0; i < allForestPositions.length; i++) {
          const p = allForestPositions[i];
          let chosen;
          if (isWinter && snowVariants.length > 0 && p.kind === 'con' && i % 3 === 0) {
            chosen = snowVariants[i % snowVariants.length];
          } else if (p.kind === 'con') {
            // Strongly cohesive family stand: ~75% primary variant + 1 sibling variant per grove!
            const baseOff = p.paletteIdx % safeConifer.length;
            const sibOff = (i % 4 === 0) ? 1 : 0;
            chosen = safeConifer[(baseOff + sibOff) % safeConifer.length];
          } else if (p.kind === 'birch') {
            const baseOff = p.paletteIdx % safeBirch.length;
            const sibOff = (i % 4 === 0) ? 1 : 0;
            chosen = safeBirch[(baseOff + sibOff) % safeBirch.length];
          } else {
            const baseOff = p.paletteIdx % safeBroadleaf.length;
            const sibOff = (i % 4 === 0) ? 1 : 0;
            chosen = safeBroadleaf[(baseOff + sibOff) % safeBroadleaf.length];
          }
          const bIdx = packIdxMap.get(chosen);
          if (bIdx !== undefined) buckets[bIdx].push(p);
        }

        // Build O(1) 18m spatial hash grid using each tree's EXACT rendered hScale, wScale, visual Y & canopy shape!
        this.forestGrid = new Map();
        const registerForestCollider = (x, y, z, radius, height, trunkR, shape = 'broadleaf') => {
          const key = `${Math.floor(x / 18)},${Math.floor(z / 18)}`;
          let cell = this.forestGrid.get(key);
          if (!cell) {
            cell = [];
            this.forestGrid.set(key, cell);
          }
          cell.push({ x, y: y - 0.15, z, radius, height, trunkR, shape });
        };

        for (let v = 0; v < pack.length; v++) {
          const list = buckets[v];
          if (!list || list.length === 0) continue;
          const proto = pack[v];
          const protoScaleMul = proto.scaleMul || 1.0;
          const radFac = proto.colliderRadFactor || 0.22;
          const hFac = proto.colliderHeightFactor || 0.98;
          const trFac = proto.trunkRadFactor || 0.055;
          const treeShape = proto.species === 'conifer' ? 'conifer' : 'broadleaf';

          if (proto.trunkGeo || proto.canopyGeo) {
            // Exact split BlendTree: 100% pure dark bark brown trunks/branches + seasonal cel-shaded canopies!
            const trunkInst = proto.trunkGeo
              ? new THREE.InstancedMesh(proto.trunkGeo, proto.trunkMat, list.length)
              : null;
            const canopyInst = proto.canopyGeo
              ? new THREE.InstancedMesh(proto.canopyGeo, proto.canopyMat, list.length)
              : null;
            for (let j = 0; j < list.length; j++) {
              const p = list[j];
              const baseH = p.kind === 'con' ? 6.8 : 5.6;
              const hScale = (p.scale || 1) * baseH * protoScaleMul * (0.86 + ((j * 37) % 100) / 360);
              const wScale = hScale * (0.92 + ((j * 19) % 100) / 480);
              dummy.position.set(p.x, p.y - 0.15, p.z);
              dummy.rotation.set(
                ((j % 7) - 3) * 0.012,
                (j * 2.39996) % (Math.PI * 2),
                (((j * 3) % 7) - 3) * 0.012
              );
              dummy.scale.set(wScale, hScale, wScale);
              dummy.updateMatrix();
              if (trunkInst) trunkInst.setMatrixAt(j, dummy.matrix);
              if (canopyInst) {
                canopyInst.setMatrixAt(j, dummy.matrix);
                const cIdx = (p.paletteIdx + (j % 2)) % blendFoliagePalette.length;
                canopyInst.setColorAt(j, blendFoliagePalette[cIdx]);
              }
              registerForestCollider(p.x, p.y, p.z, wScale * radFac, hScale * hFac, wScale * trFac, p.kind === 'con' ? 'conifer' : treeShape);
            }
            if (trunkInst) {
              trunkInst.instanceMatrix.needsUpdate = true;
              trunkInst.castShadow = false;
              trunkInst.receiveShadow = false;
              trunkInst.userData._noCelOutline = true;
              this.mapGroup.add(trunkInst);
              if (this._clearableInstances) this._clearableInstances.push({ inst: trunkInst, items: list.map((p, idx) => ({ x: p.x, z: p.z, idx })) });
            }
            if (canopyInst) {
              canopyInst.instanceMatrix.needsUpdate = true;
              if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
              canopyInst.castShadow = true;
              canopyInst.receiveShadow = false;
              canopyInst.userData._isDistantFoliage = true;
              this.mapGroup.add(canopyInst);
              if (this._clearableInstances) this._clearableInstances.push({ inst: canopyInst, items: list.map((p, idx) => ({ x: p.x, z: p.z, idx })) });
            }
          } else {
            // Single-mesh atlas-textured trees (AmiPolyGon, Temperate, & ZipTree / ZipSnowTree)
            const inst = new THREE.InstancedMesh(proto.geometry, proto.material, list.length);
            for (let j = 0; j < list.length; j++) {
              const p = list[j];
              const baseH = proto.species === 'conifer' ? 6.8 : proto.species === 'dead' ? 5.8 : 5.6;
              const hScale = (p.scale || 1) * baseH * protoScaleMul * (0.86 + ((j * 37) % 100) / 360);
              const wScale = hScale * (0.92 + ((j * 19) % 100) / 480);
              dummy.position.set(p.x, p.y - 0.15, p.z);
              dummy.rotation.set(
                ((j % 7) - 3) * 0.012,
                (j * 2.39996) % (Math.PI * 2),
                (((j * 3) % 7) - 3) * 0.012
              );
              dummy.scale.set(wScale, hScale, wScale);
              dummy.updateMatrix();
              inst.setMatrixAt(j, dummy.matrix);
              registerForestCollider(p.x, p.y, p.z, wScale * radFac, hScale * hFac, wScale * trFac, treeShape);

              // Season-accurate per-instance tinting!
              let tint = whiteCol;
              if (proto.isSnow) {
                tint = whiteCol;
              } else if (proto.isDead) {
                tint = deadTint;
              } else if (isWinter) {
                tint = proto.species === 'conifer'
                  ? coniferTints[(p.paletteIdx + j) % coniferTints.length]
                  : winterFrostTints[(p.paletteIdx + j) % winterFrostTints.length];
              } else if (isSummer) {
                tint = proto.species === 'conifer'
                  ? coniferTints[(p.paletteIdx + j) % coniferTints.length]
                  : proto.pack === 'amipolygon'
                    ? whiteCol
                    : summerGreenTints[(p.paletteIdx + j) % summerGreenTints.length];
              } else {
                // Autumn
                if (proto.isAutumnBaked) {
                  tint = autumnBakedTint; // enrich baked autumn broadleafs into warm Firewatch amber/russet!
                } else if (proto.species === 'conifer') {
                  tint = coniferTints[(p.paletteIdx + j) % coniferTints.length];
                } else if (proto.species === 'birch') {
                  tint = temperateAutumnBirchTints[(p.paletteIdx + (j % 2)) % temperateAutumnBirchTints.length];
                } else {
                  tint = temperateAutumnBroadleafTints[(p.paletteIdx + (j % 2)) % temperateAutumnBroadleafTints.length];
                }
              }
              if (window.HHLook) tint = window.HHLook.treeTint(p, proto, j, season) || tint;
              inst.setColorAt(j, tint);
            }
            inst.instanceMatrix.needsUpdate = true;
            if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
            inst.castShadow = true;
            inst.receiveShadow = false;
            inst.userData._isDistantFoliage = true;
            this.mapGroup.add(inst);
            if (window.HHLook) window.HHLook.addForest(this.mapGroup, inst, proto);
            if (this._clearableInstances) this._clearableInstances.push({ inst, items: list.map((p, idx) => ({ x: p.x, z: p.z, idx })) });
          }
        }
      } else {
        // Fallback boulders ONLY when GLB packs are unavailable (no bare dead snags!)
        for (let i = 0; i < 65; i++) {
          const x = -560 + fRand() * 1640;
          const z = -820 + fRand() * 1640;
          if (Math.hypot(x - 260, z) > 880 || isInsideOrchardOrRoadOrRiver(x, z)) continue;
          const y = getTerrainHeight(x, z);
          if (y < -1.0) continue;
          boulderPositions.push({ x, y, z, scale: 1.4 + fRand() * 2.8 });
        }
        if (boulderPositions.length > 0) {
          const bGeo = new THREE.DodecahedronGeometry(1.0, 1);
          bGeo.scale(1.25, 0.72, 1.0);
          const bInst = new THREE.InstancedMesh(bGeo, new THREE.MeshStandardMaterial({ color: isWinter ? 0x9aa8b6 : 0x5c605a, roughness: 0.94, flatShading: true }), boulderPositions.length);
          boulderPositions.forEach((bp, idx) => {
            dummy.position.set(bp.x, bp.y + 0.35 * bp.scale, bp.z);
            dummy.rotation.set(fRand() * 0.4, fRand() * Math.PI * 2, fRand() * 0.4);
            dummy.scale.set(bp.scale, bp.scale * (0.65 + fRand() * 0.4), bp.scale);
            dummy.updateMatrix();
            bInst.setMatrixAt(idx, dummy.matrix);
          });
          this.mapGroup.add(bInst);
        }
      }

      // =========================================================================
      // LEAN CEL-SHADED UNDERGROWTH (Bushes, Wildflowers, Mushrooms, Stumps, Logs, Stones)
      // Tucked organically around the 1-3 orchard clusters & inner perimeter forest edges!
      // =========================================================================
      const ug = this.forestUndergrowth || {};
      const ugRand = makeRng(seedBase + 2903);

      const activeBushes = (ug.bushes || []).filter((b) => {
        if (b.pack === 'amipolygon') {
          if (isSummer) return b.seasonTag === 'green';
          if (season === 'autumn') return b.seasonTag === 'autumn';
          return b.seasonTag === 'green';
        }
        return true;
      });
      const activeFlowers = isWinter ? [] : (ug.flowers || []);
      const activeGrass = isWinter ? [] : (ug.grass || []);
      const activeMushrooms = ug.mushrooms || [];
      const activeStumps = ug.stumps || [];
      const activeLogs = ug.logs || [];
      const activeStones = ug.stones || [];

      // Collect per-prototype instance transform+tint lists
      const propBuckets = new Map();
      const addPropInstance = (proto, x, y, z, rotY, sx, sy, sz, tintHex = 0xffffff, outlineMode = 'none') => {
        if (!proto || !proto.geometry || !proto.material) return;
        let rec = propBuckets.get(proto);
        if (!rec) {
          rec = { proto, outlineMode, items: [] };
          propBuckets.set(proto, rec);
        }
        rec.items.push({ x, y, z, rotY, sx, sy, sz, tintHex });
      };

      const bushTintFor = (proto) => {
        if (isWinter) return 0xd8e8f8;
        if (proto.isAutumnBaked) return 0xffffff;
        if (season === 'autumn') {
          const pal = [0xffdfa8, 0xf2b574, 0xdce8b8, 0xe8cc78];
          return pal[Math.floor(ugRand() * pal.length)];
        }
        return ugRand() < 0.5 ? 0xffffff : 0xdcfce7;
      };

      // 1. Orchard Cluster Undergrowth Accents
      for (let i = 0; i < orchardClusterUndergrowth.length; i++) {
        const u = orchardClusterUndergrowth[i];
        const s = u.scale;
        if (u.slot === 0 && activeBushes.length > 0) {
          const b = activeBushes[i % activeBushes.length];
          addPropInstance(b, u.x, u.y - 0.05, u.z, u.rotY, s * 1.15, s * 1.05, s * 1.15, bushTintFor(b), 'distant');
        } else if (u.slot === 1 && activeFlowers.length > 0) {
          const fl = activeFlowers[i % activeFlowers.length];
          addPropInstance(fl, u.x, u.y - 0.02, u.z, u.rotY, s * 1.35, s * 1.35, s * 1.35, 0xffffff, 'none');
        } else if (u.slot === 2 && activeMushrooms.length > 0) {
          const ms = activeMushrooms[i % activeMushrooms.length];
          addPropInstance(ms, u.x, u.y - 0.02, u.z, u.rotY, s * 1.4, s * 1.4, s * 1.4, 0xffffff, 'none');
        } else if (u.slot === 3 && activeBushes.length > 0) {
          const b = activeBushes[(i + 2) % activeBushes.length];
          addPropInstance(b, u.x, u.y - 0.05, u.z, u.rotY, s * 0.95, s * 0.95, s * 0.95, bushTintFor(b), 'distant');
        } else if (u.slot === 4 && (activeLogs.length > 0 || activeStumps.length > 0)) {
          if (i % 2 === 0 && activeLogs.length > 0) {
            const lg = activeLogs[i % activeLogs.length];
            addPropInstance(lg, u.x, u.y - 0.04, u.z, u.rotY, s * 1.1, s * 1.1, s * 1.1, isWinter ? 0xd8e2ec : 0xffffff, 'none');
          } else if (activeStumps.length > 0) {
            const st = activeStumps[i % activeStumps.length];
            addPropInstance(st, u.x, u.y - 0.04, u.z, u.rotY, s * 1.15, s * 1.15, s * 1.15, isWinter ? 0xd8e2ec : 0xffffff, 'none');
          }
        } else if (activeStones.length > 0) {
          const sr = activeStones[i % activeStones.length];
          addPropInstance(sr, u.x, u.y - 0.06, u.z, u.rotY, s * 1.4, s * 1.2, s * 1.4, isWinter ? 0xd4e2f0 : 0xffffff, 'none');
        }
      }

      // 2. Inner Perimeter Forest Edge & Riverbank Undergrowth (Lean budget for silky-smooth FPS!)
      if (edgeUndergrowthAnchors.length > 0) {
        const pickAnchorOffset = (idx, minD, maxD) => {
          const anc = edgeUndergrowthAnchors[idx % edgeUndergrowthAnchors.length];
          const ang = ugRand() * Math.PI * 2;
          const dist = minD + ugRand() * (maxD - minD);
          const px = anc.x + Math.cos(ang) * dist;
          const pz = anc.z + Math.sin(ang) * dist;
          if (Math.abs(px - getRoadX(pz)) < 14) return null;
          if (Math.abs(pz - getRiverZ(px)) < getRiverHalfWidth(px) + 3.5) return null;
          if (isOnDirtRoad(px, pz, 3.2)) return null;
          if (isInsideGameplayExclusion(px, pz, 4)) return null;
          const py = getTerrainHeight(px, pz);
          if (py < -1.0) return null;
          return { x: px, y: py, z: pz };
        };

        // Bushes along perimeter edges (~220 summer/autumn, ~100 winter)
        const bushTarget = activeBushes.length > 0 ? (isWinter ? 100 : 220) : 0;
        for (let i = 0; i < bushTarget; i++) {
          const pt = pickAnchorOffset(i * 3, 2.2, 6.5);
          if (!pt) continue;
          const b = activeBushes[i % activeBushes.length];
          const s = 0.95 + ugRand() * 0.75;
          addPropInstance(b, pt.x, pt.y - 0.06, pt.z, ugRand() * Math.PI * 2, s, s * (0.85 + ugRand() * 0.3), s, bushTintFor(b), 'distant');
        }

        // Wildflowers (~150 in summer/autumn)
        const flowerTarget = activeFlowers.length > 0 ? 150 : 0;
        for (let i = 0; i < flowerTarget; i++) {
          const pt = pickAnchorOffset(i * 5 + 1, 1.8, 7.2);
          if (!pt) continue;
          const fl = activeFlowers[i % activeFlowers.length];
          const s = 1.15 + ugRand() * 0.75;
          addPropInstance(fl, pt.x, pt.y - 0.02, pt.z, ugRand() * Math.PI * 2, s, s, s, 0xffffff, 'none');
        }

        // Mushrooms tucked near tree bases (~95 summer/autumn, ~35 winter)
        const mushTarget = activeMushrooms.length > 0 ? (isWinter ? 35 : 95) : 0;
        for (let i = 0; i < mushTarget; i++) {
          const pt = pickAnchorOffset(i * 7 + 2, 1.2, 3.6);
          if (!pt) continue;
          const ms = activeMushrooms[i % activeMushrooms.length];
          const s = 1.15 + ugRand() * 0.65;
          addPropInstance(ms, pt.x, pt.y - 0.02, pt.z, ugRand() * Math.PI * 2, s, s, s, 0xffffff, 'none');
        }

        // Grass tufts (~90 in summer/autumn)
        const grassTarget = activeGrass.length > 0 ? 90 : 0;
        for (let i = 0; i < grassTarget; i++) {
          const pt = pickAnchorOffset(i * 4 + 3, 1.8, 6.8);
          if (!pt) continue;
          const gr = activeGrass[i % activeGrass.length];
          const s = 1.1 + ugRand() * 0.75;
          addPropInstance(gr, pt.x, pt.y - 0.03, pt.z, ugRand() * Math.PI * 2, s, s, s, season === 'autumn' ? 0xe8d08c : 0xffffff, 'none');
        }

        // Stumps (~65) & Fallen Logs (~55) along forest edges
        const stumpTarget = activeStumps.length > 0 ? 65 : 0;
        for (let i = 0; i < stumpTarget; i++) {
          const pt = pickAnchorOffset(i * 9 + 4, 2.4, 7.8);
          if (!pt) continue;
          const st = activeStumps[i % activeStumps.length];
          const s = 1.0 + ugRand() * 0.65;
          addPropInstance(st, pt.x, pt.y - 0.04, pt.z, ugRand() * Math.PI * 2, s, s, s, isWinter ? 0xd8e2ec : 0xffffff, 'none');
        }

        const logTarget = activeLogs.length > 0 ? 55 : 0;
        for (let i = 0; i < logTarget; i++) {
          const pt = pickAnchorOffset(i * 11 + 5, 2.8, 8.2);
          if (!pt) continue;
          const lg = activeLogs[i % activeLogs.length];
          const s = 1.0 + ugRand() * 0.55;
          addPropInstance(lg, pt.x, pt.y - 0.05, pt.z, ugRand() * Math.PI * 2, s, s, s, isWinter ? 0xd8e2ec : 0xffffff, 'none');
        }

        // Mossy forest stones (~75)
        const stoneTarget = activeStones.length > 0 ? 75 : 0;
        for (let i = 0; i < stoneTarget; i++) {
          const pt = pickAnchorOffset(i * 6 + 7, 2.0, 8.0);
          if (!pt) continue;
          const sr = activeStones[i % activeStones.length];
          const s = 1.1 + ugRand() * 1.15;
          addPropInstance(sr, pt.x, pt.y - 0.06, pt.z, ugRand() * Math.PI * 2, s, s * (0.8 + ugRand() * 0.35), s, isWinter ? 0xd4e2f0 : 0xffffff, 'none');
        }
      }

      // Emit batched InstancedMeshes for all undergrowth props
      const tmpTint = new THREE.Color();
      for (const rec of propBuckets.values()) {
        if (!rec.items || rec.items.length === 0) continue;
        const inst = new THREE.InstancedMesh(rec.proto.geometry, rec.proto.material, rec.items.length);
        for (let i = 0; i < rec.items.length; i++) {
          const it = rec.items[i];
          dummy.position.set(it.x, it.y, it.z);
          dummy.rotation.set(0, it.rotY, 0);
          dummy.scale.set(it.sx, it.sy, it.sz);
          dummy.updateMatrix();
          inst.setMatrixAt(i, dummy.matrix);
          tmpTint.setHex(it.tintHex);
          inst.setColorAt(i, tmpTint);
        }
        inst.instanceMatrix.needsUpdate = true;
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
        inst.castShadow = false;
        inst.receiveShadow = false;
        if (rec.outlineMode === 'distant') {
          inst.userData._isDistantFoliage = true;
        } else {
          inst.userData._noCelOutline = true;
        }
        this.mapGroup.add(inst);
      }
    }

    _buildWinterSnow() {
      this.snowParticles = null;
      if (!MAP_STATE || MAP_STATE.season !== 'winter') return;
      const count = 900;
      const pos = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        pos[i * 3] = (Math.random() - 0.5) * 160;
        pos[i * 3 + 1] = Math.random() * 64;
        pos[i * 3 + 2] = (Math.random() - 0.5) * 160;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.PointsMaterial({
        color: 0xf8fafc,
        size: 0.55,
        transparent: true,
        opacity: 0.82,
        depthWrite: false
      });
      const pts = new THREE.Points(geo, mat);
      pts.frustumCulled = false;
      pts.userData._noCelOutline = true;
      this.mapGroup.add(pts);
      this.snowParticles = pts;
    }

    // Where drawn ground rises through a pond, bring its depth to zero there so the foam follows the visible waterline.
    // The earth bank is laid over that ground too, so no strip of lawn shows inside the pond.
    _fitPondToGround(mesh, bank) {
      mesh.updateWorldMatrix(true, false);
      const p = mesh.geometry.attributes.position, d = mesh.geometry.attributes.aDepth, v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld);
        d.setX(i, THREE.MathUtils.clamp(Math.min(d.getX(i), (v.y - this.getTerrainMeshHeight(v.x, v.z)) * 0.55), 0, 1));
      }
      d.needsUpdate = true;
      bank.updateWorldMatrix(true, false);
      const bp = bank.geometry.attributes.position, br = bank.geometry.attributes.aRad;
      for (let i = 0; i < bp.count; i++) {
        if (br.getX(i) < 0.7) continue;
        v.fromBufferAttribute(bp, i).applyMatrix4(bank.matrixWorld);
        const lift = this.getTerrainMeshHeight(v.x, v.z) + 0.07 - v.y;
        if (lift > 0) bp.setY(i, bp.getY(i) + lift);
      }
      // low side: bring the outer bank down to the grass, so it never hangs in the air
      const hang = bank.geometry.attributes.aHang, S = 72, crest = 1 + 4 * S;
      const ground = (k) => { v.fromBufferAttribute(bp, k).applyMatrix4(bank.matrixWorld); return this.getTerrainMeshHeight(v.x, v.z) - v.y; };
      for (let i = 0; i < S; i++) {
        const gap = THREE.MathUtils.clamp((-ground(crest + i) - 0.1) / 0.2, 0, 1);
        if (gap <= 0) continue;
        for (let r = 0; r < 3; r++) hang.setX(crest + r * S + i, gap);
        bp.setY(crest + S + i, bp.getY(crest + S + i) + ground(crest + S + i) + 0.03);
        bp.setY(crest + 2 * S + i, bp.getY(crest + 2 * S + i) + ground(crest + 2 * S + i) - 0.35);
      }
      hang.needsUpdate = true;
      bp.needsUpdate = true;
      bank.geometry.computeVertexNormals();
    }

    // Builds a smooth 36-segment sculpted earthen & grassy pond bank + shallow 1.1m basin (100% intact 360° bank, zero terrain triangle clipping!)
    _createSculptedPondBank(rx, rz, wobPh, waterYLocal, isWinter, isSummer) {
      const segs = 72;
      const rings = [
        { rf: 0.62, dy: -0.98, col: isWinter ? 0x627c94 : 0x1c3127 }, // shallow pond floor
        { rf: 0.74, dy: -0.70, col: isWinter ? 0x8099b0 : 0x3c4430 },
        { rf: 0.83, dy: -0.46, col: isWinter ? 0x96aabd : 0x5a573c },
        { rf: 0.91, dy: -0.22, col: isWinter ? 0xa9bacb : 0x7a684a }, // submerged sandy pebble shelf
        { rf: 1.07, dy:  0.40, col: isWinter ? 0xc8d8e8 : 0x7a5c3a }, // intact 360° grassy/earthen bank crest
        { rf: 1.25, dy:  0.14, col: isWinter ? 0xbad0e4 : 0x7a5c3a }, // outer bank slope matching pasture/meadow!
        { rf: 1.46, dy: -0.58, col: isWinter ? 0xaac0d4 : 0x7a5c3a }  // deeply tucked outer skirt (zero floating edges!)
      ];
      const pos = [0, waterYLocal - 1.10, 0];
      const rad = [0];
      const col = [];
      const cCenter = new THREE.Color(isWinter ? 0x506a82 : 0x162920).convertSRGBToLinear();
      col.push(cCenter.r, cCenter.g, cCenter.b);
      const idx = [];
      const tmpC = new THREE.Color();

      for (let r = 0; r < rings.length; r++) {
        const rg = rings[r];
        tmpC.setHex(rg.col).convertSRGBToLinear();
        for (let i = 0; i < segs; i++) {
          const ang = (i / segs) * Math.PI * 2;
          const wob = wobPh !== null
            ? 1.0 + Math.sin(ang * 2 + wobPh) * 0.14 + Math.cos(ang * 3 - wobPh) * 0.08
            : 1.0 + Math.sin(ang * 2 + 0.7) * 0.06 + Math.cos(ang * 3 - 0.4) * 0.04;
          const lx = Math.cos(ang) * rx * wob * rg.rf;
          const lz = Math.sin(ang) * rz * wob * rg.rf;
          // Subtle organic bank height variation on crest only
          const crestBump = rg.rf === 1.07 ? (Math.sin(ang * 5 + 1.2) * 0.08) : 0;
          pos.push(lx, waterYLocal + rg.dy + crestBump, lz);
          rad.push(rg.rf);
          col.push(tmpC.r, tmpC.g, tmpC.b);
        }
      }

      // Center fan (CCW upward)
      for (let i = 0; i < segs; i++) {
        const next = (i + 1) % segs;
        idx.push(0, 1 + next, 1 + i);
      }
      // Concentric rings
      for (let r = 0; r < rings.length - 1; r++) {
        const b0 = 1 + r * segs;
        const b1 = 1 + (r + 1) * segs;
        for (let i = 0; i < segs; i++) {
          const next = (i + 1) % segs;
          idx.push(b0 + i, b0 + next, b1 + i, b0 + next, b1 + next, b1 + i);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const mat = new THREE.MeshToonMaterial({
        color: 0xffffff,
        vertexColors: true,
        gradientMap: getCelGradientTex()
      });
      geo.setAttribute('aRad', new THREE.Float32BufferAttribute(rad, 1));
      geo.setAttribute('aHang', new THREE.Float32BufferAttribute(new Float32Array(rad.length), 1)); // 1 where the ground drops away from the bank
      if (!isWinter) {
        // same earth as every other bare patch, ending in a ragged turf line instead of a clean ring
        const LOOK = window.HHLook;
        mat.customProgramCacheKey = () => 'hh-pond-bank';
        mat.onBeforeCompile = (sh) => {
          sh.uniforms.uT = LOOK.U.uT; sh.uniforms.uGustDir = LOOK.U.uGustDir;
          sh.vertexShader = sh.vertexShader
            .replace('#include <common>', '#include <common>\nattribute float aRad; attribute float aHang; varying float vHang; varying float vRad; varying vec2 vWld; varying float vDst;')
            .replace('#include <project_vertex>', '#include <project_vertex>\nvRad = aRad; vHang = aHang; vWld = (modelMatrix * vec4(position, 1.0)).xz; vDst = -mvPosition.z;');
          sh.fragmentShader = sh.fragmentShader
            .replace('#include <common>', `#include <common>\nvarying float vRad; varying float vHang; varying vec2 vWld; varying float vDst;\n${LOOK.GLSL_WIND}\n${LOOK.GLSL_SOIL}`)
            .replace('#include <color_fragment>', `
              float cut = 1.21 + (hhN(vWld * 0.38) - 0.5) * 0.26 + (hhN(vWld * 1.6) - 0.5) * 0.09 - vRad;
              if (vHang > 0.02) cut = max(cut, 1.27 + (hhN(vWld * 0.8) - 0.5) * 0.03 - vRad); // on the low side the bank runs all the way down
              if (cut < 0.0) discard;
              vec3 dry = hhSoil(vWld, vec3(0.196, 0.124, 0.066), 1.0 - smoothstep(26.0, 90.0, vDst)) * mix(0.70, 1.0, smoothstep(0.030, 0.036, cut));
              vec3 deep = pow(vColor.rgb, vec3(1.0));
              diffuseColor.rgb = mix(deep, dry, smoothstep(0.70, 0.80, vRad));`);
        };
      }
      const mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = true;
      mesh.userData._noCelOutline = true;
      return mesh;
    }

    _buildOrchardPonds() {
      if (!MAP_STATE || !MAP_STATE.ponds || MAP_STATE.ponds.length === 0) return;
      const isWinter = MAP_STATE.season === 'winter';
      const isSummer = MAP_STATE.season === 'summer';
      const pRand = makeRng((MAP_STATE.seed || 4219) + 919);

      const waterMat = createStylizedWaterMaterial({
        flowX: 0.18,
        flowZ: 0.12,
        flowSpeed: 0.45,
        shallowColor: 0x45b09c,
        midColor: 0x1a7580,
        deepColor: 0x0d4154,
        isWinter
      });
      if (!this.waterMaterials) this.waterMaterials = [];
      this.waterMaterials.push(waterMat);

      const rockMat = new THREE.MeshToonMaterial({
        color: isWinter ? 0x9fb0bf : 0x6b6760,
        gradientMap: getCelGradientTex()
      });
      const reedMat = new THREE.MeshToonMaterial({
        color: isWinter ? 0xa39a82 : 0x567336,
        gradientMap: getCelGradientTex()
      });

      const rockGeo = new THREE.DodecahedronGeometry(0.65, 0);
      const reedGeo = new THREE.ConeGeometry(0.14, 1.55, 5);
      reedGeo.translate(0, 0.75, 0);

      for (const pond of MAP_STATE.ponds) {
        // 1. Sculpted 36-segment shallow basin + intact 360° grassy/sandy earthen bank matching pond shape 1:1!
        const bankMesh = this._createSculptedPondBank(pond.rx, pond.rz, pond.wobPh, 0, isWinter, isSummer);
        bankMesh.position.set(pond.x, pond.waterY, pond.z);
        bankMesh.rotation.y = -pond.rot;
        this.mapGroup.add(bankMesh);

        // 2. Concentric radial-ring stylized cel water mesh tucked snugly INSIDE the intact bank crest!
        const segs = 96;
        const rings = 14;
        const cRot = Math.cos(pond.rot);
        const sRot = Math.sin(pond.rot);
        const pos = [];
        const nrm = [];
        const dep = [];
        const idx = [];

        pos.push(0, 0, 0);
        nrm.push(0, 1, 0);
        dep.push(0.96);

        for (let r = 1; r <= rings; r++) {
          // Outer ring sits at 1.01 — strictly INSIDE the 1.07 raised bank crest so zero water ever leaks or clips!
          const rf = (r / rings) * 1.01;
          for (let i = 0; i < segs; i++) {
            const ang = (i / segs) * Math.PI * 2;
            const wob = 1.0 + Math.sin(ang * 2 + pond.wobPh) * 0.14 + Math.cos(ang * 3 - pond.wobPh) * 0.08;
            const lx = Math.cos(ang) * pond.rx * wob * rf;
            const lz = Math.sin(ang) * pond.rz * wob * rf;
            const wx = pond.x + lx * cRot - lz * sRot;
            const wz = pond.z + lx * sRot + lz * cRot;
            const dRad = THREE.MathUtils.clamp(1.0 - r / rings, 0.0, 1.0);
            // the drawn ground can cut in above the water: let depth reach zero there, so foam follows what you see
            const over = (pond.waterY - this.getTerrainMeshHeight(wx, wz)) * 0.55;
            const dVal = r === rings ? 0.0 : THREE.MathUtils.clamp(Math.min(Math.pow(dRad, 0.78), over), 0.0, 1.0);
            pos.push(wx - pond.x, 0, wz - pond.z);
            nrm.push(0, 1, 0);
            dep.push(dVal);
          }
        }

        for (let i = 0; i < segs; i++) {
          const next = (i + 1) % segs;
          idx.push(0, 1 + next, 1 + i);
        }
        for (let r = 1; r < rings; r++) {
          const b0 = 1 + (r - 1) * segs;
          const b1 = 1 + r * segs;
          for (let i = 0; i < segs; i++) {
            const next = (i + 1) % segs;
            idx.push(b0 + i, b0 + next, b1 + i);
            idx.push(b0 + next, b1 + next, b1 + i);
          }
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
        geo.setAttribute('aDepth', new THREE.Float32BufferAttribute(dep, 1));
        geo.setIndex(idx);

        const mesh = new THREE.Mesh(geo, waterMat);
        mesh.position.set(pond.x, pond.waterY, pond.z);
        mesh.receiveShadow = true;
        mesh.userData._noCelOutline = true;
        this.mapGroup.add(mesh);

        // 3. Natural shoreline rocks & reeds firmly planted on the sculpted bank crest (waterY + 0.36m)!
        for (let i = 0; i < 24; i++) {
          const ang = (i / 24) * Math.PI * 2 + (pRand() - 0.5) * 0.18;
          const wob = 1.0 + Math.sin(ang * 2 + pond.wobPh) * 0.14 + Math.cos(ang * 3 - pond.wobPh) * 0.08;
          const lx = Math.cos(ang) * pond.rx * wob * (1.03 + pRand() * 0.08);
          const lz = Math.sin(ang) * pond.rz * wob * (1.03 + pRand() * 0.08);
          const wx = pond.x + lx * cRot - lz * sRot;
          const wz = pond.z + lx * sRot + lz * cRot;
          const wy = pond.waterY + 0.34;

          if (i % 2 === 0) {
            const rk = new THREE.Mesh(rockGeo, rockMat);
            rk.position.set(wx, wy + 0.05, wz);
            rk.scale.set(0.75 + pRand() * 1.15, 0.40 + pRand() * 0.45, 0.75 + pRand() * 1.1);
            rk.rotation.set(pRand(), pRand() * 6, pRand());
            this.mapGroup.add(rk);
          } else {
            for (let r = 0; r < 3; r++) {
              const rd = new THREE.Mesh(reedGeo, reedMat);
              rd.position.set(wx + (pRand() - 0.5) * 1.1, wy - 0.12, wz + (pRand() - 0.5) * 1.1);
              rd.scale.setScalar(0.72 + pRand() * 0.55);
              rd.rotation.z = (pRand() - 0.5) * 0.22;
              this.mapGroup.add(rd);
            }
          }
        }
      }
    }

    regenerateMap(opts = {}) {
      // Ensure any active Storm Mode or Crop Dusting VFX/overlays are fully cleared on map regeneration
      if (this.stormMode || this.supplyDropGroup) {
        this.clearSupplyDrop();
      }
      if (this.cropDustGroup || (this.cropDustFields && this.cropDustFields.length > 0)) {
        this.clearCropDusting();
      }
      const sharedGeos = new Set([
        SHARED_SPRUCE_TRUNK_GEO,
        SHARED_SPRUCE_CROWN_GEO,
        SHARED_SPRUCE_SNOW_GEO
      ]);
      const sharedMats = new Set([SHARED_BARK_MAT, SHARED_SPRUCE_MAT, SHARED_BLUE_SPRUCE_MAT, SHARED_SNOW_CAP_MAT]);

      // Cleanly dispose all previous procedural map meshes without touching shared tree or forest pack assets
      this._disposeMapExtras();
      this.mapGroup.traverse((obj) => {
        if (obj.geometry && !sharedGeos.has(obj.geometry) && !obj.geometry.userData?._sharedForestGeo) {
          try {
            obj.geometry.dispose();
          } catch (_) {}
        }
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if (m && !sharedMats.has(m) && !m.userData?._sharedCelMat) {
              try {
                m.dispose();
              } catch (_) {}
            }
          });
        }
      });
      while (this.mapGroup.children.length > 0) {
        this.mapGroup.remove(this.mapGroup.children[0]);
      }

      this.trees = [];
      this.fallingTrees = [];
      this.forestGrid = new Map();
      this._clearableInstances = [];
      this._areaClearedHidden = [];
      this._areaClearedForest = [];
      this.stumps = [];
      this.harvestHistory = [];
      this._replayHarvestCount = -1;
      if (this.clearDeliveredVisuals) this.clearDeliveredVisuals();
      this.snowParticles = null;
      this.orchardSnowInst = null;
      this._wfWindmills = [];
      if (!this.wildfireStructures) this.wildfireStructures = [];

      rollNewMapConfig(opts);
      MAP_STATE.wildfireLake = null;
      this.mapState = MAP_STATE;
      // Keep only the persistent river water material and sync its Winter ice state
      this.waterMaterials = this.riverWaterMat ? [this.riverWaterMat] : [];
      this.mapObstacles = [];
      if (this.riverWaterMat && this.riverWaterMat.uniforms) {
        this.riverWaterMat.uniforms.uIsWinter.value = MAP_STATE.season === 'winter' ? 1.0 : 0.0;
      }

      this._buildTerrain();
      this._buildHighwayRoadSurface();
      this._buildOrchardPonds();
      this._buildGroundClutterAndSigns();
      this._buildWoodlandSettlements();
      this._buildFarmlandAndTractors();
      this._populateOrchardTrees();
      this._buildMossyBoulders();
      this._buildDenseAutumnForest();
      this._buildWinterSnow();
      this._snapCrewsToTerrain();

      if (window.applyGlobalCelShading) {
        window.applyGlobalCelShading(this.mapGroup, {
          outlineWidth: 0.0085,
          addCreases: false,
          minOutlineRad: 0.28,
          includeInstancedOutlines: true,
          isBg: true
        });
      }

      this._batchScenery(false);
      this.setTargetTree(null);
      return this.mapState;
    }

    /**
     * Instantly (<1ms) clears or restores ALL instanced saplings, trees, felled logs, bales, forest trees & grass tufts
     * inside an axis-aligned box { minX, maxX, minZ, maxZ } without triggering a slow full-world regenerateMap()!
     */
    setAreaCleared(box) {
      if (Array.isArray(this._areaClearedHidden) && this._areaClearedHidden.length > 0) {
        const dirty = new Set();
        for (let i = 0; i < this._areaClearedHidden.length; i++) {
          const rec = this._areaClearedHidden[i];
          if (rec && rec.inst && rec.origMatrix) {
            rec.inst.setMatrixAt(rec.idx, rec.origMatrix);
            dirty.add(rec.inst);
          }
        }
        for (const inst of dirty) {
          if (inst.instanceMatrix) inst.instanceMatrix.needsUpdate = true;
        }
        this._areaClearedHidden = [];
      }
      if (Array.isArray(this._areaClearedForest) && this._areaClearedForest.length > 0) {
        for (let i = 0; i < this._areaClearedForest.length; i++) {
          this._areaClearedForest[i]._disabled = false;
        }
        this._areaClearedForest = [];
      }
      if (!box) return;

      const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
      const dirty = new Set();
      if (Array.isArray(this._clearableInstances)) {
        for (let b = 0; b < this._clearableInstances.length; b++) {
          const entry = this._clearableInstances[b];
          if (!entry || !entry.inst || !Array.isArray(entry.items)) continue;
          for (let i = 0; i < entry.items.length; i++) {
            const it = entry.items[i];
            if (it.x >= box.minX && it.x <= box.maxX && it.z >= box.minZ && it.z <= box.maxZ) {
              const orig = new THREE.Matrix4();
              entry.inst.getMatrixAt(it.idx, orig);
              this._areaClearedHidden.push({ inst: entry.inst, idx: it.idx, origMatrix: orig });
              entry.inst.setMatrixAt(it.idx, zeroMat);
              dirty.add(entry.inst);
            }
          }
        }
      }
      for (const inst of dirty) {
        if (inst.instanceMatrix) inst.instanceMatrix.needsUpdate = true;
      }
      if (this.forestGrid && this.forestGrid.size > 0) {
        for (const cell of this.forestGrid.values()) {
          for (let i = 0; i < cell.length; i++) {
            const ft = cell[i];
            if (ft && ft.x >= box.minX && ft.x <= box.maxX && ft.z >= box.minZ && ft.z <= box.maxZ) {
              ft._disabled = true;
              this._areaClearedForest.push(ft);
            }
          }
        }
      }
    }

    _setHarvestPropsVisible(visible) {
      this.harvestPropsVisible = visible;
      if (this.targetRing) this.targetRing.visible = visible;
      if (this.targetDiamond) this.targetDiamond.visible = visible;
      if (this.truckTargetGroup) this.truckTargetGroup.visible = visible;
      if (this.deliveredStackGroup) this.deliveredStackGroup.visible = visible;
      if (this.trees && this.trees.length > 0) {
        for (let i = 0; i < this.trees.length; i++) {
          const tr = this.trees[i];
          if (tr && tr.felled && tr.group) tr.group.visible = visible;
        }
      }
      if (this.pickerTeams) {
        this.pickerTeams.forEach((t) => {
          if (t.utvGroup) t.utvGroup.visible = visible;
          if (t.worker && t.worker.root) t.worker.root.visible = visible;
        });
      }
      if (this.truckCrew && this.truckCrew.members) {
        this.truckCrew.members.forEach((m) => { if (m.root) m.root.visible = visible; });
      }
    }

    _snapCrewsToTerrain() {
      if (this.pickerTeams) {
        this.pickerTeams.forEach((t) => {
          if (typeof t._alignUtvToTerrain === 'function') t._alignUtvToTerrain();
          if (t.worker && t.worker.root && !t.pickerInUtv) {
            t.worker.position.y = getTerrainHeight(t.worker.position.x, t.worker.position.z);
            t.worker.root.position.copy(t.worker.position);
          }
        });
      }
      if (this.truckCrew && this.truckCrew.members) {
        this.truckCrew.members.forEach((m) => {
          m.position.y = getTerrainHeight(m.position.x, m.position.z);
          if (m.root) m.root.position.copy(m.position);
        });
      }
    }

    exitWildfireMode() {
      if (!this.wildfireMode) return;
      this.wildfireMode = false;
      this.wildfireLake = null;
      this.wildfireStructures = [];
      this.fireTrees = [];
      this.fireTreeGrid = new Map();
      this.wildfireState = null;
      this._wfFlameOuterInst = null;
      this._wfFlameInnerInst = null;
      this._wfSmokeInst = null;
      this._wfSmokeParticles = [];
      this._wfTreeTrunkInst = null;
      this._wfTreeCrownInst = null;
      this._wfWindmills = [];
      this._setHarvestPropsVisible(true);
      this.regenerateMap();
    }

    enterWildfireMode(opts = {}) {
      const sharedGeos = new Set([
        SHARED_SPRUCE_TRUNK_GEO,
        SHARED_SPRUCE_CROWN_GEO,
        SHARED_SPRUCE_SNOW_GEO
      ]);
      const sharedMats = new Set([SHARED_BARK_MAT, SHARED_SPRUCE_MAT, SHARED_BLUE_SPRUCE_MAT, SHARED_SNOW_CAP_MAT]);

      this._disposeMapExtras();
      this.mapGroup.traverse((obj) => {
        if (obj.geometry && !sharedGeos.has(obj.geometry) && !obj.geometry.userData?._sharedForestGeo) {
          try { obj.geometry.dispose(); } catch (_) {}
        }
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if (m && !sharedMats.has(m) && !m.userData?._sharedCelMat) {
              try { m.dispose(); } catch (_) {}
            }
          });
        }
      });
      while (this.mapGroup.children.length > 0) {
        this.mapGroup.remove(this.mapGroup.children[0]);
      }

      this.wildfireMode = true;
      this.trees = [];
      this.fallingTrees = [];
      this.forestGrid = new Map();
      this._clearableInstances = [];
      this._areaClearedHidden = [];
      this._areaClearedForest = [];
      this.stumps = [];
      this.harvestHistory = [];
      this._replayHarvestCount = -1;
      if (this.clearDeliveredVisuals) this.clearDeliveredVisuals();
      this.snowParticles = null;
      this.orchardSnowInst = null;
      this._wfWindmills = [];
      if (!this.wildfireStructures) this.wildfireStructures = [];
      this.wildfireStructures = [];
      this.fireTrees = [];
      this.fireTreeGrid = new Map();
      this._wfSmokeParticles = [];
      this._wfWindmills = [];

      this._setHarvestPropsVisible(false);

      // Force dry late-summer forest season with no orchard ponds or orchard clusters
      rollNewMapConfig({ season: 'summer', shape: 'round', forceNoPonds: true, forceNoOrchardClusters: true, ...opts });
      MAP_STATE.ponds = [];
      MAP_STATE.orchardClusters = [];
      MAP_STATE.wildfireLake = null;
      this.mapState = MAP_STATE;

      // Deterministic PRNG when opts.seed is supplied (keeps all MP peers 100% synced!)
      let wfSeed = opts.seed !== undefined && opts.seed !== null ? (Number(opts.seed) >>> 0) || 1337 : null;
      const wfRand = () => {
        if (wfSeed === null) return Math.random();
        wfSeed = (wfSeed * 1664525 + 1013904223) >>> 0;
        return wfSeed / 4294967296;
      };
      const mpMode = opts.mpMode || null;
      const playerCount = Math.max(1, Math.min(4, Number(opts.playerCount) || 1));
      this._wfMpMode = mpMode;
      this._wfPlayerCount = playerCount;

      // 1. Pick wind direction (blowing east/NE/SE across the timber valley)
      const windDeg = 55 + wfRand() * 70;
      const windRad = (windDeg * Math.PI) / 180;
      const dirX = Math.sin(windRad);
      const dirZ = -Math.cos(windRad);
      const speedKt = Math.round(8 + wfRand() * 5);
      this.wildfireWind = { dirX, dirZ, angleRad: windRad, deg: Math.round(windDeg), speedKt };

      // 2. Define ground-level water-table basin BEFORE building terrain so terrain physically dips below the water plane!
      const lakeSide = wfRand() < 0.5 ? -1 : 1;
      const lakeX = 145 + wfRand() * 55;
      const lakeZ = lakeSide * (85 + wfRand() * 55);
      const lakeRx = 42 + wfRand() * 10;
      const lakeRz = 30 + wfRand() * 8;
      // Set water plane strictly BELOW the landing pad / highway ground level (y = 0) so ONLY this local basin dips into water!
      const waterY = -1.4;
      MAP_STATE.wildfireLake = { x: lakeX, z: lakeZ, rx: lakeRx, rz: lakeRz, waterY };

      // 3. Build sculpted terrain (with carved lake basin!) + curved highway + woodland settlements + dense forest + flat water plane
      this._buildTerrain();
      this._buildHighwayRoadSurface();
      this._buildGroundClutterAndSigns();
      this._buildWoodlandSettlements();
      this._buildFarmlandAndTractors();
      this._buildDenseAutumnForest();
      this._buildWildfireLake(lakeX, lakeZ, lakeRx, lakeRz, waterY);

      // 4. Place Fire Ignition Zone & scale fire radius by mode + player count
      let fireX = 185 + wfRand() * 45;
      let fireZ = -lakeSide * (20 + wfRand() * 45);
      let fireRadius = 44; // Single-player default
      if (mpMode === 'team_wildfire') {
        // 2x SP area + 30% larger (= 2.6x SP area at base), scaling up with helicopter count (1..4 helis)
        fireRadius = 44 * Math.sqrt(2.6 * (1 + (playerCount - 1) * 0.45));
        fireX = 235 + wfRand() * 45;
        fireZ = -lakeSide * (10 + wfRand() * 30);
      } else if (mpMode === 'firestorm') {
        // Massive Firestorm covering a very large swath of the orchard right from the start!
        fireRadius = 158;
        fireX = 285;
        fireZ = 0;
      }

      // 5. Lore: The Christmas Tree Farm itself is on fire — defend the trees! (No separate buildings)
      this.wildfireStructures = [];

      // 6. Populate continuous interactive tree-farm wildfire forest
      const forestSeed = wfSeed !== null ? ((wfSeed ^ 0x9e3779b9) >>> 0) : null;
      this._populateWildfireForest(fireX, fireZ, fireRadius, forestSeed);

      // 7. Build pooled cel-shaded flames & wind-drifting smoke/steam particles
      this._initWildfireFx();

      this.wildfireState = {
        status: 'active',
        mpMode,
        playerCount,
        headContained: false,
        headContainedAnnounced: false,
        lostStructure: null,
        totalTrees: this.fireTrees.length,
        burningCount: 0,
        spreadFrontCount: 0,
        extinguishedCount: 0,
        wetCount: 0,
        healthyCount: 0,
        bucketsDropped: 0,
        elapsedSec: 0,
        ignitionCenter: { x: fireX, z: fireZ },
        spreadFrontCentroid: { x: fireX + dirX * 14, z: fireZ + dirZ * 14 }
      };
      this._recountWildfireStats();

      if (window.applyGlobalCelShading) {
        window.applyGlobalCelShading(this.mapGroup, {
          outlineWidth: 0.0085,
          addCreases: false,
          minOutlineRad: 0.28,
          includeInstancedOutlines: true,
          isBg: true
        });
      }
      this._batchScenery(false);
      this.setTargetTree(null);
      return this.wildfireState;
    }

    isOverWildfireWater(x, z) {
      if (!this.wildfireMode || !this.wildfireLake) return false;
      const lk = this.wildfireLake;
      const nx = (x - lk.x) / (lk.rx * 0.94);
      const nz = (z - lk.z) / (lk.rz * 0.94);
      return nx * nx + nz * nz <= 1.0;
    }

    _buildWildfireLake(cx, cz, rx, rz, waterY) {
      const grp = new THREE.Group();

      // Subdivided cel-shaded water mesh with per-vertex terrain depth for animated ripples & shoreline foam!
      const planeGeo = new THREE.PlaneGeometry(rx * 2.55, rz * 2.55, 28, 28);
      planeGeo.rotateX(-Math.PI / 2);
      const posAttr = planeGeo.attributes.position;
      const depthArr = new Float32Array(posAttr.count);
      for (let i = 0; i < posAttr.count; i++) {
        const wx = cx + posAttr.getX(i);
        const wz = cz + posAttr.getZ(i);
        depthArr[i] = THREE.MathUtils.clamp((waterY - getTerrainHeight(wx, wz)) / 3.8, 0.0, 1.0);
      }
      planeGeo.setAttribute('aDepth', new THREE.BufferAttribute(depthArr, 1));
      const waterMat = createStylizedWaterMaterial({
        flowX: 0.22,
        flowZ: 0.14,
        flowSpeed: 0.5,
        shallowColor: 0x42ab97,
        midColor: 0x186f7c,
        deepColor: 0x0b3c50,
        isWinter: false
      });
      if (!this.waterMaterials) this.waterMaterials = [];
      this.waterMaterials.push(waterMat);
      const water = new THREE.Mesh(planeGeo, waterMat);
      water.position.set(cx, waterY, cz);
      water.receiveShadow = true;
      water.userData._noCelOutline = true;
      grp.add(water);

      const dockAngle = Math.PI;
      const dockX = cx + Math.cos(dockAngle) * (rx * 0.92);
      const dockZ = cz + Math.sin(dockAngle) * (rz * 0.92);
      const dockWoodMat = new THREE.MeshToonMaterial({ color: 0x8b5a2b });
      const deck = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.28, 3.2), dockWoodMat);
      deck.position.set(dockX + 2.5, waterY + 0.52, dockZ);
      deck.castShadow = true;
      deck.receiveShadow = true;
      grp.add(deck);
      for (const px of [-1.2, 2.5, 6.2]) {
        for (const pz of [-1.3, 1.3]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.2, 6), dockWoodMat);
          post.position.set(dockX + px, waterY - 0.45, dockZ + pz);
          grp.add(post);
        }
      }

      // Windsock pole showing live wind direction at the lake shore
      const poleX = dockX - 2.2;
      const poleZ = dockZ - 2.6;
      const poleGroundY = getTerrainHeight(poleX, poleZ);
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.1, 6.2, 6),
        new THREE.MeshToonMaterial({ color: 0xe2e8f0 })
      );
      pole.position.set(poleX, poleGroundY + 3.0, poleZ);
      grp.add(pole);
      const sock = new THREE.Mesh(
        new THREE.ConeGeometry(0.45, 2.6, 8, 1, true),
        new THREE.MeshToonMaterial({ color: 0xf97316, side: THREE.DoubleSide })
      );
      sock.rotation.x = Math.PI / 2;
      const sockPivot = new THREE.Group();
      sockPivot.position.set(poleX, poleGroundY + 5.85, poleZ);
      sock.position.set(0, 0, 1.3);
      sockPivot.add(sock);
      sockPivot.rotation.y = Math.atan2(this.wildfireWind.dirX, this.wildfireWind.dirZ);
      grp.add(sockPivot);

      const rockMat = new THREE.MeshToonMaterial({ color: 0x64748b });
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + 0.2;
        const bx = cx + Math.cos(a) * (rx * (0.98 + (i % 3) * 0.05));
        const bz = cz + Math.sin(a) * (rz * (0.98 + (i % 2) * 0.06));
        const by = getTerrainHeight(bx, bz);
        const s = 0.8 + (i % 4) * 0.45;
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rockMat);
        rock.position.set(bx, by + s * 0.15, bz);
        rock.scale.set(1.2, 0.72, 1.0);
        rock.castShadow = true;
        grp.add(rock);
      }

      this.mapGroup.add(grp);
      this.wildfireLake = { x: cx, z: cz, rx, rz, waterY, group: grp };
    }

    _buildCelCabin(x, z, rotY, idx) {
      ensureArchitecturalTextures();
      const grp = new THREE.Group();
      const y = getTerrainHeight(x, z);
      grp.position.set(x, y, z);
      grp.rotation.y = rotY;

      const gradTex = getCelGradientTex();
      const isWinter = MAP_STATE && MAP_STATE.season === 'winter';
      const matLog = new THREE.MeshToonMaterial({ color: 0x8b5a2b, gradientMap: gradTex });
      const matLogDark = new THREE.MeshToonMaterial({ color: 0x5c361a, gradientMap: gradTex });
      const matRoof = new THREE.MeshToonMaterial({
        map: window._hhMetalRoofTex,
        color: isWinter ? 0xdbeafe : 0x4d6b53, // Classic Pacific NW mossy standing-seam metal roof!
        gradientMap: gradTex
      });
      const matRoofTrim = new THREE.MeshToonMaterial({ color: 0x2f3b34, gradientMap: gradTex });
      const matStone = new THREE.MeshToonMaterial({
        map: window._hhRanchStoneTex,
        color: 0xe6dbc8,
        gradientMap: gradTex
      });
      const matCapStone = new THREE.MeshToonMaterial({ color: 0x64748b, gradientMap: gradTex });
      const matWin = new THREE.MeshToonMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.45,
        gradientMap: gradTex
      });
      const matTrim = new THREE.MeshToonMaterial({ color: 0xf1f5f9, gradientMap: gradTex });
      const matShutter = new THREE.MeshToonMaterial({ color: 0x264632, gradientMap: gradTex });
      const matIron = new THREE.MeshToonMaterial({ color: 0x1e293b, gradientMap: gradTex });

      const addCabinWindow = (parent, wx, wy, wz, wW, wH, rotYWin = 0, withFlowerBox = false) => {
        const wg = new THREE.Group();
        wg.position.set(wx, wy, wz);
        wg.rotation.y = rotYWin;
        const frame = new THREE.Mesh(new THREE.BoxGeometry(wW + 0.24, wH + 0.24, 0.16), matLogDark);
        const pane = new THREE.Mesh(new THREE.BoxGeometry(wW, wH, 0.20), matWin);
        const mv = new THREE.Mesh(new THREE.BoxGeometry(0.07, wH + 0.04, 0.24), matTrim);
        const mh = new THREE.Mesh(new THREE.BoxGeometry(wW + 0.04, 0.07, 0.24), matTrim);
        const sill = new THREE.Mesh(new THREE.BoxGeometry(wW + 0.36, 0.12, 0.26), matLogDark);
        sill.position.y = -(wH * 0.5 + 0.12);
        wg.add(frame, pane, mv, mh, sill);
        // Dark forest-green louvered shutters flanking each window
        [-1, 1].forEach((s) => {
          const sh = new THREE.Mesh(new THREE.BoxGeometry(0.36, wH + 0.12, 0.08), matShutter);
          sh.position.set(s * (wW * 0.5 + 0.30), 0, 0.06);
          wg.add(sh);
        });
        if (withFlowerBox) {
          const box = new THREE.Mesh(new THREE.BoxGeometry(wW + 0.15, 0.24, 0.28), matLogDark);
          box.position.set(0, -(wH * 0.5 + 0.28), 0.16);
          const blooms = new THREE.Mesh(
            new THREE.BoxGeometry(wW + 0.04, 0.16, 0.22),
            new THREE.MeshToonMaterial({ color: idx % 2 === 0 ? 0xd97706 : 0xdc2626, gradientMap: gradTex })
          );
          blooms.position.set(0, -(wH * 0.5 + 0.13), 0.16);
          wg.add(box, blooms);
        }
        parent.add(wg);
      };

      // Deep-skirted Fieldstone Masonry Foundation (zero floating or ground-disc clipping on gentle slopes!) + stone steps
      const found = new THREE.Mesh(new THREE.BoxGeometry(11.0, 2.4, 11.4), matStone);
      found.position.set(0, -0.30, 0.9);
      found.castShadow = true;
      found.receiveShadow = true;
      grp.add(found);
      const cStep1 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.28, 1.15), matStone);
      cStep1.position.set(0, 0.64, 6.85);
      const cStep2 = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.28, 1.05), matStone);
      cStep2.position.set(0, 0.32, 7.45);
      grp.add(cStep1, cStep2);

      // Hand-Hewn Saddle-Notched Log Cabin Walls
      const wallCore = new THREE.Mesh(new THREE.BoxGeometry(10.0, 4.4, 7.6), matLog);
      wallCore.position.set(0, 3.0, -0.5);
      wallCore.castShadow = true;
      wallCore.receiveShadow = true;
      grp.add(wallCore);

      for (let tier = 0; tier < 6; tier++) {
        const ty = 1.18 + tier * 0.72;
        const frontLog = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 11.4, 8), tier % 2 ? matLog : matLogDark);
        frontLog.rotation.z = Math.PI / 2;
        frontLog.position.set(0, ty, 3.35);
        frontLog.castShadow = true;
        grp.add(frontLog);

        const backLog = frontLog.clone();
        backLog.position.set(0, ty, -4.35);
        grp.add(backLog);

        const sideLogL = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 9.0, 8), tier % 2 ? matLogDark : matLog);
        sideLogL.rotation.x = Math.PI / 2;
        sideLogL.position.set(-5.05, ty, -0.5);
        sideLogL.castShadow = true;
        grp.add(sideLogL);

        const sideLogR = sideLogL.clone();
        sideLogR.position.set(5.05, ty, -0.5);
        grp.add(sideLogR);
      }

      // True 2-Slope Standing-Seam Metal Gable Roof + Log Gable Ends + Exposed Ridge Beam, Timber Truss & Cozy Front Dormer!
      const cPeakY = 8.65;
      const cEaveY = 5.05;
      [-1, 1].forEach((s) => {
        const slope = new THREE.Mesh(new THREE.BoxGeometry(7.25, 0.22, 12.6), matRoof);
        slope.position.set(s * 3.15, (cPeakY + cEaveY) * 0.5, 0.9);
        slope.rotation.z = -s * 0.52;
        slope.castShadow = true;
        slope.receiveShadow = true;
        grp.add(slope);
      });
      const ridgeBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 13.0, 8), matLogDark);
      ridgeBeam.rotation.x = Math.PI / 2;
      ridgeBeam.position.set(0, cPeakY - 0.15, 0.9);
      const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 12.7), matRoofTrim);
      ridgeCap.position.set(0, cPeakY + 0.12, 0.9);
      grp.add(ridgeBeam, ridgeCap);

      // Exact log gable end triangles + decorative front timber king-post truss!
      const cabGabShape = new THREE.Shape();
      cabGabShape.moveTo(-5.2, 0);
      cabGabShape.lineTo(0, 3.45);
      cabGabShape.lineTo(5.2, 0);
      cabGabShape.closePath();
      const cabGabGeo = new THREE.ShapeGeometry(cabGabShape);
      const cabGabF = new THREE.Mesh(cabGabGeo, matLog);
      cabGabF.position.set(0, 5.15, 3.36);
      const cabGabB = new THREE.Mesh(cabGabGeo, matLog);
      cabGabB.rotation.y = Math.PI;
      cabGabB.position.set(0, 5.15, -4.36);
      grp.add(cabGabF, cabGabB);
      // Exposed front porch gable timber king-post truss
      const trussTie = new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.22, 0.22), matLogDark);
      trussTie.position.set(0, 5.15, 6.25);
      const trussKing = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.35, 0.22), matLogDark);
      trussKing.position.set(0, 6.85, 6.25);
      grp.add(trussTie, trussKing);
      [-1, 1].forEach((s) => {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.2, 0.16), matLogDark);
        strut.position.set(s * 1.45, 6.15, 6.25);
        strut.rotation.z = s * 0.72;
        grp.add(strut);
      });

      // Cozy Side Roof Dormer Window (west roof slope)
      const dormG = new THREE.Group();
      dormG.position.set(-2.35, 6.15, -0.5);
      const dBox = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.65, 2.2), matLog);
      dBox.position.set(0, 0.82, 0);
      dBox.castShadow = true;
      dormG.add(dBox);
      [-1, 1].forEach((s) => {
        const dRoof = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.15, 1.5), matRoof);
        dRoof.position.set(-0.08, 1.92, s * 0.62);
        dRoof.rotation.x = s * 0.48;
        dRoof.castShadow = true;
        dormG.add(dRoof);
      });
      addCabinWindow(dormG, -1.22, 0.92, 0, 1.05, 0.95, -Math.PI / 2, false);
      grp.add(dormG);

      // Covered Timber Front Porch with log posts, diagonal knee braces, split-log railings & warm hanging lantern!
      const porch = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.34, 3.2), matLogDark);
      porch.position.set(0, 0.95, 4.95);
      porch.castShadow = true;
      porch.receiveShadow = true;
      grp.add(porch);
      for (const px of [-4.8, -1.75, 1.75, 4.8]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 4.2, 8), matLogDark);
        post.position.set(px, 3.05, 6.25);
        post.castShadow = true;
        grp.add(post);
        // Diagonal timber knee braces under porch tie beam
        [-1, 1].forEach((bs) => {
          if ((px < -4.5 && bs < 0) || (px > 4.5 && bs > 0)) return;
          const kb = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.78, 0.13), matLogDark);
          kb.position.set(px + bs * 0.32, 4.78, 6.25);
          kb.rotation.z = -bs * 0.78;
          grp.add(kb);
        });
      }
      // Double-rail rustic porch balustrades + spindles
      [-3.28, 3.28].forEach((rx) => {
        [1.52, 2.08].forEach((ry) => {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.13, 0.14), matLogDark);
          rail.position.set(rx, ry, 6.25);
          grp.add(rail);
        });
        for (let bx = -1.1; bx <= 1.1; bx += 0.55) {
          const bal = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.95, 0.08), matLog);
          bal.position.set(rx + bx, 1.56, 6.25);
          grp.add(bal);
        }
      });
      // Hanging warm porch lantern centered over front steps
      const lChain = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 6), matIron);
      lChain.position.set(0, 4.78, 5.45);
      const lGlow = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.26), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
      lGlow.position.set(0, 4.30, 5.45);
      const lCap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.18, 4), matIron);
      lCap.rotation.y = Math.PI / 4;
      lCap.position.set(0, 4.52, 5.45);
      grp.add(lChain, lGlow, lCap);

      // Heavy Timber Plank Front Door with iron hinges + 360° Mullioned Windows w/ Shutters & Flower Boxes!
      const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.95, 2.95, 0.18), matLogDark);
      doorFrame.position.set(0, 2.52, 3.48);
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.62, 2.75, 0.22), matLog);
      door.position.set(0, 2.48, 3.50);
      const doorWin = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.85, 0.25), matWin);
      doorWin.position.set(0, 3.05, 3.51);
      grp.add(doorFrame, door, doorWin);
      // Front windows with flower boxes, rear & side windows for full 360° aerial charm!
      [-3.1, 3.1].forEach((wx) => addCabinWindow(grp, wx, 3.22, 3.48, 1.45, 1.32, 0, true));
      [-2.8, 2.8].forEach((wx) => addCabinWindow(grp, wx, 3.22, -4.48, 1.45, 1.32, Math.PI, false));
      addCabinWindow(grp, -5.18, 3.22, -0.5, 1.45, 1.32, -Math.PI / 2, false);
      addCabinWindow(grp, 5.18, 3.22, 0.8, 1.35, 1.25, Math.PI / 2, false);

      // Tapered Fieldstone Fireplace Chimney with stepped stone crown & flue cap!
      const chimBase = new THREE.Mesh(new THREE.BoxGeometry(2.05, 4.2, 2.15), matStone);
      chimBase.position.set(4.5, 2.1, -1.8);
      chimBase.castShadow = true;
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.55, 5.2, 1.55), matStone);
      chimney.position.set(4.5, 6.6, -1.8);
      chimney.castShadow = true;
      const chimCap = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.26, 1.88), matCapStone);
      chimCap.position.set(4.5, 9.25, -1.8);
      const chimFlue = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.45, 8), matCapStone);
      chimFlue.position.set(4.5, 9.55, -1.8);
      grp.add(chimBase, chimney, chimCap, chimFlue);

      // Covered Firewood Rack + Rustic Cedar Picnic Table + Stone Firepit Ring in the clearing!
      const woodRackRoof = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 1.6), matRoof);
      woodRackRoof.position.set(-6.5, 1.75, 0.8);
      woodRackRoof.rotation.z = 0.18;
      grp.add(woodRackRoof);
      [-7.35, -5.65].forEach((rx) => {
        const rp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.7, 0.14), matLogDark);
        rp.position.set(rx, 0.85, 0.2);
        const rp2 = rp.clone();
        rp2.position.z = 1.4;
        grp.add(rp, rp2);
      });
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 4; c++) {
          const log = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.45, 6), matLog);
          log.rotation.x = Math.PI / 2;
          log.position.set(-7.05 + c * 0.37, 0.35 + r * 0.32, 0.8);
          grp.add(log);
        }
      }
      // Stone Firepit ring with glowing warm embers in front-left yard
      for (let s = 0; s < 8; s++) {
        const sa = (s / 8) * Math.PI * 2;
        const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), matCapStone);
        st.position.set(-6.5 + Math.cos(sa) * 0.95, 0.16, 6.2 + Math.sin(sa) * 0.95);
        st.scale.set(1.2, 0.7, 1.0);
        grp.add(st);
      }
      const embers = new THREE.Mesh(
        new THREE.CylinderGeometry(0.7, 0.75, 0.14, 8),
        new THREE.MeshBasicMaterial({ color: 0xf97316 })
      );
      embers.position.set(-6.5, 0.08, 6.2);
      grp.add(embers);

      // Optional parked cel-shaded vehicle in the small cabin driveway
      const cabinCarTpl =
        (this.trafficPackTemplates || []).find((t) => t.name === 'Veh_Jeep' || t.name === 'Veh_SUV' || t.name === 'Veh_Sedan') ||
        (this.trafficPackTemplates && this.trafficPackTemplates[0]);
      if (cabinCarTpl) {
        const car = new THREE.Mesh(cabinCarTpl.geometry, cabinCarTpl.material);
        car.position.set(5.4, 0.05, 8.8);
        car.rotation.y = -0.35;
        car.castShadow = true;
        grp.add(car);
      }

      this.mapGroup.add(grp);
      if (!this.mapObstacles) this.mapObstacles = [];
      const cCos = Math.cos(rotY);
      const cSin = Math.sin(rotY);
      const cabWorld = (lx, lz) => ({ x: x + lx * cCos + lz * cSin, z: z - lx * cSin + lz * cCos });
      const cabMain = cabWorld(0, 0.9);
      const cabChim = cabWorld(4.5, -1.8);
      this.mapObstacles.push(
        { shape: 'box', name: `Cabin ${idx}`, x: cabMain.x, z: cabMain.z, halfW: 6.1, halfD: 5.9, rotY, height: 8.75, radius: 8.5 },
        { shape: 'cyl', name: `Cabin ${idx} Chimney`, x: cabChim.x, z: cabChim.z, radius: 1.0, height: 9.25 }
      );
      this.wildfireStructures.push({
        id: `cabin_${idx}`,
        type: 'cabin',
        name: 'Timber Cabin',
        x,
        z,
        y,
        radius: 11.5,
        group: grp,
        threatened: false,
        burning: false
      });
    }

    _buildCelFarm(x, z, rotY, idx) {
      ensureArchitecturalTextures();
      const grp = new THREE.Group();
      const y = getTerrainHeight(x, z);
      grp.position.set(x, y, z);
      grp.rotation.y = rotY;

      const gradTex = getCelGradientTex();
      const isWinter = MAP_STATE && MAP_STATE.season === 'winter';
      const isSummer = MAP_STATE && MAP_STATE.season === 'summer';

      const matBarnRed = new THREE.MeshToonMaterial({ map: window._hhBarnWoodTex, color: 0xdc4437, gradientMap: gradTex });
      const matHouseWall = new THREE.MeshToonMaterial({ map: window._hhClapboardTex, color: 0xf7f1e3, gradientMap: gradTex });
      const matWhite = new THREE.MeshToonMaterial({ color: 0xf8fafc, gradientMap: gradTex });
      const matRoof = new THREE.MeshToonMaterial({
        map: window._hhMetalRoofTex,
        color: isWinter ? 0xdbeafe : 0x64748b,
        gradientMap: gradTex
      });
      const matHouseRoof = new THREE.MeshToonMaterial({
        map: window._hhMetalRoofTex,
        color: isWinter ? 0xdbeafe : 0x3b5944,
        gradientMap: gradTex
      });
      const matSilo = new THREE.MeshToonMaterial({ map: window._hhSiloMetalTex, color: 0xdce4ec, gradientMap: gradTex });
      const matSiloCap = new THREE.MeshToonMaterial({ color: 0x94a3b8, gradientMap: gradTex });
      const matIron = new THREE.MeshToonMaterial({ color: 0x1e293b, gradientMap: gradTex });
      const matShutter = new THREE.MeshToonMaterial({ color: 0x8f1d18, gradientMap: gradTex });
      const matDarkWood = new THREE.MeshToonMaterial({ color: 0x5c361c, gradientMap: gradTex });
      const matQuilt = new THREE.MeshToonMaterial({ map: window._hhBarnQuiltTex, gradientMap: gradTex });
      const matStoneWall = new THREE.MeshToonMaterial({ map: window._hhRanchStoneTex, color: 0xe6dac5, gradientMap: gradTex });
      const matHay = new THREE.MeshToonMaterial({ color: 0xeab308, gradientMap: gradTex });
      const matFence = new THREE.MeshToonMaterial({ color: 0x8b5a2b, gradientMap: gradTex });
      const matStone = new THREE.MeshToonMaterial({ color: 0x64748b, gradientMap: gradTex });
      const matBark = new THREE.MeshToonMaterial({ color: 0x5c3a21, gradientMap: gradTex });
      const matLeaf = new THREE.MeshToonMaterial({
        color: isWinter ? 0xdbeafe : isSummer ? 0x2f7d32 : 0xd97706,
        gradientMap: gradTex
      });
      const matWater = new THREE.MeshToonMaterial({
        color: isWinter ? 0x7dd3fc : 0x0284c7,
        gradientMap: gradTex
      });
      const matWin = new THREE.MeshToonMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.42,
        gradientMap: gradTex
      });

      const addFarmWindow = (parent, wx, wy, wz, wW, wH, rotYWin = 0, withShutters = false) => {
        const wg = new THREE.Group();
        wg.position.set(wx, wy, wz);
        wg.rotation.y = rotYWin;
        const f = new THREE.Mesh(new THREE.BoxGeometry(wW + 0.24, wH + 0.24, 0.16), matWhite);
        const p = new THREE.Mesh(new THREE.BoxGeometry(wW, wH, 0.20), matWin);
        const mv = new THREE.Mesh(new THREE.BoxGeometry(0.07, wH + 0.04, 0.24), matWhite);
        const mh = new THREE.Mesh(new THREE.BoxGeometry(wW + 0.04, 0.07, 0.24), matWhite);
        const sill = new THREE.Mesh(new THREE.BoxGeometry(wW + 0.34, 0.12, 0.26), matWhite);
        sill.position.y = -(wH * 0.5 + 0.12);
        wg.add(f, p, mv, mh, sill);
        if (withShutters) {
          [-1, 1].forEach((s) => {
            const sh = new THREE.Mesh(new THREE.BoxGeometry(0.36, wH + 0.14, 0.08), matShutter);
            sh.position.set(s * (wW * 0.5 + 0.28), 0, 0.06);
            wg.add(sh);
          });
        }
        parent.add(wg);
      };

      // Helper: place a cel-shaded shade tree inside the pasture
      const addPastureTree = (tx, tz, sc = 1.0) => {
        const tg = new THREE.Group();
        tg.position.set(tx, 0, tz);
        const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * sc, 0.45 * sc, 3.4 * sc, 7), matBark);
        tr.position.y = 1.7 * sc;
        tr.castShadow = true;
        const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.3 * sc, 0), matLeaf);
        c1.position.set(0, 4.4 * sc, 0);
        c1.scale.set(1.15, 0.9, 1.15);
        c1.castShadow = true;
        const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.65 * sc, 0), matLeaf);
        c2.position.set(1.1 * sc, 3.8 * sc, 0.7 * sc);
        c2.castShadow = true;
        tg.add(tr, c1, c2);
        grp.add(tg);
      };

      // Helper: build a split-rail perimeter fence segment
      const addFenceRun = (x0, z0, x1, z1) => {
        const dx = x1 - x0;
        const dz = z1 - z0;
        const len = Math.hypot(dx, dz);
        if (len < 0.5) return;
        const yaw = Math.atan2(dx, dz);
        const posts = Math.max(2, Math.round(len / 4.2) + 1);
        for (let i = 0; i < posts; i++) {
          const t = i / (posts - 1);
          const p = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.65, 0.22), matFence);
          p.position.set(x0 + dx * t, 0.82, z0 + dz * t);
          p.castShadow = true;
          grp.add(p);
        }
        [0.72, 1.32].forEach((ry) => {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, len), matFence);
          rail.position.set((x0 + x1) * 0.5, ry, (z0 + z1) * 0.5);
          rail.rotation.y = yaw;
          grp.add(rail);
        });
      };

      // 1. GRAND Red Board-and-Batten Gambrel Barn (x=-5, z=-6) w/ fieldstone skirt, standing-seam metal roof, hay-hood, quilt star & louvered cupola + weathervane!
      const barnX = -5.0;
      const barnZ = -6.0;
      const barnFound = new THREE.Mesh(new THREE.BoxGeometry(13.8, 2.2, 18.1), matStoneWall);
      barnFound.position.set(barnX, -0.35, barnZ);
      barnFound.receiveShadow = true;
      grp.add(barnFound);

      const barnBody = new THREE.Mesh(new THREE.BoxGeometry(13.2, 6.2, 17.5), matBarnRed);
      barnBody.position.set(barnX, 3.1, barnZ);
      barnBody.castShadow = true;
      barnBody.receiveShadow = true;
      grp.add(barnBody);

      // White architectural corner pilasters
      [-6.62, 6.62].forEach((cx) => {
        [-8.77, 8.77].forEach((cz) => {
          const ct = new THREE.Mesh(new THREE.BoxGeometry(0.28, 6.3, 0.28), matWhite);
          ct.position.set(barnX + cx, 3.15, barnZ + cz);
          grp.add(ct);
        });
      });

      // True 2-pitch Standing-Seam Metal Gambrel Roof + Gable End Fill + White Eaves & Ridge Cap
      const bRoofLen = 19.0;
      [-1, 1].forEach((s) => {
        const loSlope = new THREE.Mesh(new THREE.BoxGeometry(4.45, 0.26, bRoofLen), matRoof);
        loSlope.position.set(barnX + s * 5.85, 7.85, barnZ);
        loSlope.rotation.z = -s * 1.00;
        loSlope.castShadow = true;
        loSlope.receiveShadow = true;
        const hiSlope = new THREE.Mesh(new THREE.BoxGeometry(5.35, 0.26, bRoofLen), matRoof);
        hiSlope.position.set(barnX + s * 2.40, 10.65, barnZ);
        hiSlope.rotation.z = -s * 0.36;
        hiSlope.castShadow = true;
        hiSlope.receiveShadow = true;
        const eave = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.30, bRoofLen + 0.14), matWhite);
        eave.position.set(barnX + s * 6.95, 6.08, barnZ);
        grp.add(loSlope, hiSlope, eave);
      });
      const bRidge = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, bRoofLen + 0.2), matWhite);
      bRidge.position.set(barnX, 11.58, barnZ);
      grp.add(bRidge);

      const gShape = new THREE.Shape();
      gShape.moveTo(-6.6, 0);
      gShape.lineTo(-4.6, 3.6);
      gShape.lineTo(0, 5.35);
      gShape.lineTo(4.6, 3.6);
      gShape.lineTo(6.6, 0);
      gShape.closePath();
      const gEndGeo = new THREE.ShapeGeometry(gShape);
      const gEndF = new THREE.Mesh(gEndGeo, matBarnRed);
      gEndF.position.set(barnX, 6.18, barnZ + 8.76);
      const gEndB = new THREE.Mesh(gEndGeo, matBarnRed);
      gEndB.rotation.y = Math.PI;
      gEndB.position.set(barnX, 6.18, barnZ - 8.76);
      grp.add(gEndF, gEndB);

      // Colorful Oregon Barn Quilt Star + projecting Hay-Hood Beam & Pulley on front gable!
      const bQuilt = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.5, 0.09), matQuilt);
      bQuilt.position.set(barnX, 8.6, barnZ + 8.84);
      const bHayBeam = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 2.0), matDarkWood);
      bHayBeam.position.set(barnX, 11.1, barnZ + 9.7);
      const bPulley = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 10), matIron);
      bPulley.rotation.z = Math.PI / 2;
      bPulley.position.set(barnX, 10.75, barnZ + 10.35);
      grp.add(bQuilt, bHayBeam, bPulley);

      // Louvered Cupola + Overhanging Eave + 3D Weathervane!
      const cupola = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.95, 2.35), matWhite);
      cupola.position.set(barnX, 12.15, barnZ);
      cupola.castShadow = true;
      grp.add(cupola);
      for (const s of [-1.19, 1.19]) {
        const lX = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.15, 1.4), matIron);
        lX.position.set(barnX + s, 12.18, barnZ);
        const lZ = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.15, 0.06), matIron);
        lZ.position.set(barnX, 12.18, barnZ + s);
        grp.add(lX, lZ);
      }
      const cupEave = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.16, 2.75), matWhite);
      cupEave.position.set(barnX, 13.15, barnZ);
      const cupRoof = new THREE.Mesh(new THREE.ConeGeometry(2.1, 1.45, 4), matRoof);
      cupRoof.rotation.y = Math.PI / 4;
      cupRoof.position.set(barnX, 13.88, barnZ);
      const bWvMast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.35, 6), matIron);
      bWvMast.position.set(barnX, 14.85, barnZ);
      const bWvArrow = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.14, 0.06), matIron);
      bWvArrow.position.set(barnX, 15.35, barnZ);
      bWvArrow.rotation.y = 0.7;
      grp.add(cupEave, cupRoof, bWvMast, bWvArrow);

      // Overhead Iron Sliding Door Track + White X-Braced Double Barn Doors + Warm Gooseneck Barn Lamp!
      const bTrack = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.16, 0.16), matIron);
      bTrack.position.set(barnX, 4.72, barnZ + 8.90);
      const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(5.1, 4.45, 0.22), matWhite);
      doorFrame.position.set(barnX, 2.32, barnZ + 8.78);
      const doorInner = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.9, 0.28), matBarnRed);
      doorInner.position.set(barnX, 2.32, barnZ + 8.80);
      const doorCenter = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.1, 0.32), matWhite);
      doorCenter.position.set(barnX, 2.32, barnZ + 8.82);
      const diagA = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.6, 0.34), matWhite);
      diagA.position.set(barnX, 2.32, barnZ + 8.82);
      diagA.rotation.z = 0.72;
      const diagB = diagA.clone();
      diagB.rotation.z = -0.72;
      const bLampArm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.72), matIron);
      bLampArm.position.set(barnX, 5.25, barnZ + 9.08);
      const bLampBulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
      bLampBulb.position.set(barnX, 5.06, barnZ + 9.40);
      grp.add(bTrack, doorFrame, doorInner, doorCenter, diagA, diagB, bLampArm, bLampBulb);

      // 360° Mullioned Barn Windows along sides & rear
      [-5.2, 0, 5.2].forEach((wz) => {
        addFarmWindow(grp, barnX - 6.62, 3.4, barnZ + wz, 1.45, 1.35, -Math.PI / 2, false);
        addFarmWindow(grp, barnX + 6.62, 3.4, barnZ + wz, 1.45, 1.35, Math.PI / 2, false);
      });
      [-3.4, 3.4].forEach((wx) => addFarmWindow(grp, barnX + wx, 3.4, barnZ - 8.78, 1.45, 1.35, Math.PI, false));

      // 2. Twin Corrugated Galvanized Grain Silos w/ fieldstone plinths, tension hoops, red farm stripe, caged ladders & vent finials!
      [
        { sx: barnX + 9.4, sz: barnZ - 4.5, h: 13.8, r: 2.85 },
        { sx: barnX + 9.4, sz: barnZ + 2.2, h: 10.8, r: 2.45 }
      ].forEach((s) => {
        const sBase = new THREE.Mesh(new THREE.CylinderGeometry(s.r + 0.22, s.r + 0.34, 1.6, 16), matStoneWall);
        sBase.position.set(s.sx, 0.55, s.sz);
        const silo = new THREE.Mesh(new THREE.CylinderGeometry(s.r, s.r, s.h, 16), matSilo);
        silo.position.set(s.sx, s.h * 0.5, s.sz);
        silo.castShadow = true;
        silo.receiveShadow = true;
        // Signature red & white farm band near top of silo
        const sBand = new THREE.Mesh(new THREE.CylinderGeometry(s.r + 0.04, s.r + 0.04, 1.15, 16), matBarnRed);
        sBand.position.set(s.sx, s.h - 1.45, s.sz);
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(s.r + 0.05, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
          matSiloCap
        );
        dome.position.set(s.sx, s.h, s.sz);
        dome.castShadow = true;
        const finial = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.85, 8), matIron);
        finial.position.set(s.sx, s.h + s.r + 0.25, s.sz);
        // Unloading chute + vertical blower fill-pipe + steel safety hoops
        const chute = new THREE.Mesh(new THREE.BoxGeometry(0.95, s.h - 1.2, 0.85), matSiloCap);
        chute.position.set(s.sx - s.r - 0.35, s.h * 0.5, s.sz);
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, s.h + 0.6, 8), matIron);
        pipe.position.set(s.sx, s.h * 0.5 + 0.3, s.sz + s.r + 0.18);
        grp.add(sBase, silo, sBand, dome, finial, chute, pipe);
        for (let hy = 2.6; hy < s.h - 0.5; hy += 2.6) {
          const hoop = new THREE.Mesh(new THREE.TorusGeometry(s.r + 0.05, 0.055, 6, 18), matIron);
          hoop.rotation.x = Math.PI / 2;
          hoop.position.set(s.sx, hy, s.sz);
          grp.add(hoop);
        }
      });

      // 3. Handcrafted Two-Story Clapboard Farmhouse (x=-15.5, z=9.5) w/ fieldstone skirt, standing-seam roof, 2 roof dormers, shuttered mullioned windows & porch railings!
      const fhX = -15.5;
      const fhZ = 9.5;
      const fhG = new THREE.Group();
      fhG.position.set(fhX, 0, fhZ);

      const fhFound = new THREE.Mesh(new THREE.BoxGeometry(11.0, 2.2, 12.2), matStoneWall);
      fhFound.position.set(0, -0.45, 1.45);
      fhFound.receiveShadow = true;
      const fhStep1 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.26, 1.0), matStoneWall);
      fhStep1.position.set(0, 0.42, 7.6);
      const fhStep2 = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.26, 0.9), matStoneWall);
      fhStep2.position.set(0, 0.16, 8.1);
      fhG.add(fhFound, fhStep1, fhStep2);

      const fhBody = new THREE.Mesh(new THREE.BoxGeometry(10.4, 6.2, 8.6), matHouseWall);
      fhBody.position.set(0, 3.4, 0);
      fhBody.castShadow = true;
      fhBody.receiveShadow = true;
      fhG.add(fhBody);
      // White corner pilasters & mid-story horizontal trim band
      [-5.22, 5.22].forEach((cx) => {
        [-4.32, 4.32].forEach((cz) => {
          const ct = new THREE.Mesh(new THREE.BoxGeometry(0.24, 6.3, 0.24), matWhite);
          ct.position.set(cx, 3.4, cz);
          fhG.add(ct);
        });
      });
      const fhBelt = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.18, 8.8), matWhite);
      fhBelt.position.set(0, 3.45, 0);
      fhG.add(fhBelt);

      // True 2-Slope Standing-Seam Forest-Green Metal Roof + Gable Fill + Ridge Cap + 2 Front Roof Dormers!
      [-1, 1].forEach((s) => {
        const slope = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.22, 5.95), matHouseRoof);
        slope.position.set(0, 8.05, s * 2.38);
        slope.rotation.x = s * 0.62;
        slope.castShadow = true;
        slope.receiveShadow = true;
        fhG.add(slope);
      });
      const fhRidge = new THREE.Mesh(new THREE.BoxGeometry(11.7, 0.24, 0.34), matWhite);
      fhRidge.position.set(0, 9.75, 0);
      fhG.add(fhRidge);
      const fhGabShape = new THREE.Shape();
      fhGabShape.moveTo(-4.3, 0);
      fhGabShape.lineTo(0, 3.25);
      fhGabShape.lineTo(4.3, 0);
      fhGabShape.closePath();
      const fhGabGeo = new THREE.ShapeGeometry(fhGabShape);
      [-5.21, 5.21].forEach((gx) => {
        const gb = new THREE.Mesh(fhGabGeo, matHouseWall);
        gb.rotation.y = gx > 0 ? Math.PI / 2 : -Math.PI / 2;
        gb.position.set(gx, 6.45, 0);
        fhG.add(gb);
      });
      // Twin Front Roof Dormers with standing-seam mini roofs & mullioned windows!
      [-2.6, 2.6].forEach((dx) => {
        const dg = new THREE.Group();
        dg.position.set(dx, 6.85, 2.35);
        const dBox = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.6, 2.3), matHouseWall);
        dBox.position.set(0, 0.8, 0);
        dBox.castShadow = true;
        dg.add(dBox);
        [-1, 1].forEach((s) => {
          const dr = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.14, 2.75), matHouseRoof);
          dr.position.set(s * 0.60, 1.88, 0.10);
          dr.rotation.z = -s * 0.60;
          dr.castShadow = true;
          dg.add(dr);
        });
        addFarmWindow(dg, 0, 0.88, 1.18, 0.92, 0.98, 0, false);
        fhG.add(dg);
      });

      // Covered Front Porch with standing-seam roof, turned white posts, knee braces, balustrade railings & warm porch lantern!
      const fhPorch = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.34, 3.0), matDarkWood);
      fhPorch.position.set(0, 0.65, 5.7);
      const fhPorchRoof = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.18, 3.45), matHouseRoof);
      fhPorchRoof.position.set(0, 3.62, 5.75);
      fhPorchRoof.rotation.x = 0.20;
      fhPorchRoof.castShadow = true;
      const fhPorchBeam = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.22, 0.22), matWhite);
      fhPorchBeam.position.set(0, 3.22, 7.0);
      fhG.add(fhPorch, fhPorchRoof, fhPorchBeam);
      [-4.9, -1.65, 1.65, 4.9].forEach((px) => {
        const pp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.65, 0.22), matWhite);
        pp.position.set(px, 1.98, 7.0);
        pp.castShadow = true;
        fhG.add(pp);
      });
      [-3.28, 3.28].forEach((rx) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 0.12), matWhite);
        rail.position.set(rx, 1.62, 7.0);
        fhG.add(rail);
      });
      // Paneled Front Door + Porch Lantern + 360° Shuttered Mullioned Windows!
      const fhDoorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.72, 2.55, 0.16), matWhite);
      fhDoorFrame.position.set(0, 1.98, 4.32);
      const fhDoor = new THREE.Mesh(new THREE.BoxGeometry(1.42, 2.38, 0.20), matShutter);
      fhDoor.position.set(0, 1.94, 4.34);
      const fhPorchLantern = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
      fhPorchLantern.position.set(0, 3.12, 5.45);
      fhG.add(fhDoorFrame, fhDoor, fhPorchLantern);

      [2.15, 4.95].forEach((wy) => {
        [-3.25, 0, 3.25].forEach((wx) => {
          if (wy < 3 && wx === 0) return;
          addFarmWindow(fhG, wx, wy, 4.32, 1.25, 1.25, 0, true);
          addFarmWindow(fhG, wx, wy, -4.32, 1.25, 1.25, Math.PI, true);
        });
        [-5.22, 5.22].forEach((sx) => {
          [-1.8, 1.8].forEach((sz) => addFarmWindow(fhG, sx, wy, sz, 1.2, 1.2, sx > 0 ? Math.PI / 2 : -Math.PI / 2, true));
        });
      });

      // Fieldstone Chimney + Stepped Stone Cap + Flue!
      const fhChim = new THREE.Mesh(new THREE.BoxGeometry(1.45, 10.2, 1.45), matStoneWall);
      fhChim.position.set(3.8, 5.1, -1.5);
      fhChim.castShadow = true;
      const fhChimCap = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.26, 1.78), matStone);
      fhChimCap.position.set(3.8, 10.28, -1.5);
      fhG.add(fhChim, fhChimCap);
      grp.add(fhG);

      // 4. HUGE Fenced Pasture Area surrounding the clustered buildings & extending wide into the meadow!
      // Buildings stay clustered near (-20..+10, -14..+16); fence wraps (-32..+68) x (-58..+24) = 100m x 82m!
      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);
      const localToWorldY = (lx, lz) => {
        const wx = x + lx * cosR + lz * sinR;
        const wz = z - lx * sinR + lz * cosR;
        return getTerrainHeight(wx, wz) - y;
      };
      const farmPostMats = [];
      const farmRailMats = [];
      const _fDummy = new THREE.Object3D();
      const addGroundedFenceRun = (x0, z0, x1, z1) => {
        const dx = x1 - x0;
        const dz = z1 - z0;
        const len = Math.hypot(dx, dz);
        if (len < 0.5) return;
        const yaw = Math.atan2(dx, dz);
        const segs = Math.max(2, Math.round(len / 5.5));
        for (let i = 0; i <= segs; i++) {
          const t = i / segs;
          const px = x0 + dx * t;
          const pz = z0 + dz * t;
          const py = localToWorldY(px, pz);
          _fDummy.position.set(px, py + 0.85, pz);
          _fDummy.rotation.set(0, yaw, 0);
          _fDummy.scale.set(1, 1, 1);
          _fDummy.updateMatrix();
          farmPostMats.push(_fDummy.matrix.clone());
          if (i < segs) {
            const t2 = (i + 1) / segs;
            const nx = x0 + dx * t2;
            const nz = z0 + dz * t2;
            const ny = localToWorldY(nx, nz);
            const segLen = Math.hypot(nx - px, nz - pz);
            const midY = (py + ny) * 0.5;
            for (const ry of [0.72, 1.35]) {
              _fDummy.position.set((px + nx) * 0.5, midY + ry, (pz + nz) * 0.5);
              _fDummy.rotation.set(0, yaw, 0);
              _fDummy.scale.set(1, 1, segLen + 0.1);
              _fDummy.updateMatrix();
              farmRailMats.push(_fDummy.matrix.clone());
            }
          }
        }
      };

      addGroundedFenceRun(-32, -58, 68, -58); // Back/north pasture fence
      addGroundedFenceRun(68, -58, 68, 24);   // Far east pasture fence
      addGroundedFenceRun(-32, -58, -32, 24); // West fence
      addGroundedFenceRun(-32, 24, -6, 24);   // Front-west fence
      addGroundedFenceRun(6, 24, 68, 24);     // Front-east fence (12m driveway gate centered at x=0, z=24!)

      // Batch all farm fence posts & rails into 2 InstancedMeshes (2 draw calls instead of 400+!)
      if (farmPostMats.length > 0) {
        const postInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.24, 1.75, 0.24), matFence, farmPostMats.length);
        postInst.userData._noCelOutline = true;
        for (let i = 0; i < farmPostMats.length; i++) postInst.setMatrixAt(i, farmPostMats[i]);
        postInst.instanceMatrix.needsUpdate = true;
        grp.add(postInst);
      }
      if (farmRailMats.length > 0) {
        const railInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.16, 1.0), matFence, farmRailMats.length);
        railInst.userData._noCelOutline = true;
        for (let i = 0; i < farmRailMats.length; i++) railInst.setMatrixAt(i, farmRailMats[i]);
        railInst.instanceMatrix.needsUpdate = true;
        grp.add(railInst);
      }

      // 5. Sculpted Natural Pasture Watering Pond (36-seg organic shallow basin + intact 360° grassy earthen bank + cel water + rocks & reeds!)
      const pondX = 34.0;
      const pondZ = -18.0;
      const pRx = 12.4;
      const pRz = 8.8;
      const pWaterYLocal = -0.15;
      const farmBankMesh = this._createSculptedPondBank(pRx, pRz, null, pWaterYLocal, isWinter, isSummer);
      farmBankMesh.position.set(pondX, 0, pondZ);
      grp.add(farmBankMesh);

      const segsP = 72;
      const ringsP = 12;
      const posP = [0, 0, 0];
      const nrmP = [0, 1, 0];
      const depP = [0.95];
      const idxP = [];
      for (let r = 1; r <= ringsP; r++) {
        const rf = (r / ringsP) * 1.01;
        for (let i = 0; i < segsP; i++) {
          const a = (i / segsP) * Math.PI * 2;
          const wob = 1.0 + Math.sin(a * 2 + 0.7) * 0.06 + Math.cos(a * 3 - 0.4) * 0.04;
          posP.push(Math.cos(a) * pRx * wob * rf, 0, Math.sin(a) * pRz * wob * rf);
          nrmP.push(0, 1, 0);
          depP.push(r === ringsP ? 0.0 : THREE.MathUtils.clamp(Math.pow(1.0 - r / ringsP, 0.78), 0.0, 1.0));
        }
      }
      for (let i = 0; i < segsP; i++) idxP.push(0, 1 + ((i + 1) % segsP), 1 + i);
      for (let r = 1; r < ringsP; r++) {
        const b0 = 1 + (r - 1) * segsP;
        const b1 = 1 + r * segsP;
        for (let i = 0; i < segsP; i++) {
          const next = (i + 1) % segsP;
          idxP.push(b0 + i, b0 + next, b1 + i, b0 + next, b1 + next, b1 + i);
        }
      }
      const farmPondGeo = new THREE.BufferGeometry();
      farmPondGeo.setAttribute('position', new THREE.Float32BufferAttribute(posP, 3));
      farmPondGeo.setAttribute('normal', new THREE.Float32BufferAttribute(nrmP, 3));
      farmPondGeo.setAttribute('aDepth', new THREE.Float32BufferAttribute(depP, 1));
      farmPondGeo.setIndex(idxP);
      const farmPondMat = createStylizedWaterMaterial({
        flowX: 0.12,
        flowZ: 0.08,
        flowSpeed: 0.35,
        isWinter: Boolean(MAP_STATE && MAP_STATE.season === 'winter')
      });
      if (!this.waterMaterials) this.waterMaterials = [];
      this.waterMaterials.push(farmPondMat);
      const pondMesh = new THREE.Mesh(farmPondGeo, farmPondMat);
      pondMesh.position.set(pondX, pWaterYLocal, pondZ);
      pondMesh.receiveShadow = true;
      pondMesh.userData._noCelOutline = true;
      grp.add(pondMesh);
      this._fitPondToGround(pondMesh, farmBankMesh);
      const matPondReed = new THREE.MeshToonMaterial({ color: isWinter ? 0xa39a82 : 0x567336, gradientMap: gradTex });
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const wob = 1.0 + Math.sin(a * 2 + 0.7) * 0.06 + Math.cos(a * 3 - 0.4) * 0.04;
        const rx = pondX + Math.cos(a) * pRx * wob * 1.06;
        const rz = pondZ + Math.sin(a) * pRz * wob * 1.06;
        const rwy = pWaterYLocal + 0.34;
        if (i % 2 === 0) {
          const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68 + (i % 3) * 0.20, 0), matStone);
          rk.position.set(rx, rwy + 0.08, rz);
          rk.scale.set(1.25, 0.55, 1.0);
          grp.add(rk);
        } else {
          for (let rr = 0; rr < 2; rr++) {
            const rd = new THREE.Mesh(new THREE.ConeGeometry(0.13, 1.32, 5), matPondReed);
            rd.position.set(rx + (rr - 0.5) * 0.65, rwy + 0.52, rz + (rr - 0.5) * 0.5);
            rd.rotation.z = (rr - 0.5) * 0.2;
            grp.add(rd);
          }
        }
      }
      const trough = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.82, 1.15), matSiloCap);
      trough.position.set(16.0, localToWorldY(16.0, 6.0) + 0.4, 6.0);
      grp.add(trough);

      // 6. Scattered shade trees inside the large fenced pasture + hay bales + parked pack vehicle!
      [
        [52, -44, 1.25], [16, -42, 1.05], [-18, -38, 1.15],
        [56, 4, 1.1], [24, 12, 0.95]
      ].forEach(([tx, tz, sc]) => {
        const tg = new THREE.Group();
        tg.position.set(tx, localToWorldY(tx, tz), tz);
        const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * sc, 0.45 * sc, 3.4 * sc, 7), matBark);
        tr.position.y = 1.7 * sc;
        tr.castShadow = true;
        const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.3 * sc, 0), matLeaf);
        c1.position.set(0, 4.4 * sc, 0);
        c1.scale.set(1.15, 0.9, 1.15);
        c1.castShadow = true;
        const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.65 * sc, 0), matLeaf);
        c2.position.set(1.1 * sc, 3.8 * sc, 0.7 * sc);
        c2.castShadow = true;
        tg.add(tr, c1, c2);
        grp.add(tg);
      });

      for (const [hx, hz, ry] of [[6.2, 4.2, 0.2], [8.5, 5.2, -0.4], [7.2, 6.4, 0.8], [4.2, -13.5, 0.5]]) {
        const bale = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 1.5, 10), matHay);
        bale.rotation.z = Math.PI / 2;
        bale.rotation.y = ry;
        bale.position.set(hx, 0.95, hz);
        bale.castShadow = true;
        grp.add(bale);
      }

      const farmCarTpl =
        (this.trafficPackTemplates || []).find((t) => t.name === 'Veh_Truck' || t.name === 'Veh_SUV' || t.name === 'Veh_Jeep') ||
        (this.trafficPackTemplates && this.trafficPackTemplates[0]);
      if (farmCarTpl) {
        const car = new THREE.Mesh(farmCarTpl.geometry, farmCarTpl.material);
        car.position.set(-2.5, 0.05, 14.5);
        car.rotation.y = 0.25;
        car.castShadow = true;
        grp.add(car);
      }

      // 7. Spawn animated walking farm animals inside the big fenced pasture!
      this._spawnPastureAnimals(
        x,
        z,
        rotY,
        { minX: 12, maxX: 62, minZ: -52, maxZ: 18 },
        { x: pondX, z: pondZ, r: 12 },
        ['Animal_Cow', 'Animal_Cow', 'Animal_Cow', 'Animal_Cow', 'Animal_Sheep', 'Animal_Sheep', 'Animal_Sheep', 'Animal_Pig', 'Animal_Pig', 'Animal_Chicken', 'Animal_Chicken', 'Animal_Duck', 'Animal_Duck']
      );

      this.mapGroup.add(grp);
      if (!this.mapObstacles) this.mapObstacles = [];
      const fCos = Math.cos(rotY);
      const fSin = Math.sin(rotY);
      const addFarmBox = (name, lx, lz, halfW, halfD, height) => {
        this.mapObstacles.push({
          shape: 'box',
          name,
          x: x + lx * fCos + lz * fSin,
          z: z - lx * fSin + lz * fCos,
          halfW,
          halfD,
          rotY,
          height,
          radius: Math.hypot(halfW, halfD)
        });
      };
      const addFarmCyl = (name, lx, lz, radius, height) => {
        this.mapObstacles.push({
          shape: 'cyl',
          name,
          x: x + lx * fCos + lz * fSin,
          z: z - lx * fSin + lz * fCos,
          radius,
          height
        });
      };
      // Exact 1:1 visual coordinates matching barnX=-5, barnZ=-6, twin silos at (+4.4,-10.5) & (+4.4,-3.8), house at (-15.5, 9.5)
      addFarmBox(`Farm ${idx} Barn`, -5.0, -6.0, 7.1, 9.2, 11.6);
      addFarmCyl(`Farm ${idx} Barn Cupola`, -5.0, -6.0, 1.4, 14.45);
      addFarmCyl(`Farm ${idx} Silo 1`, 4.4, -10.5, 2.9, 16.7);
      addFarmCyl(`Farm ${idx} Silo 2`, 4.4, -3.8, 2.5, 13.3);
      addFarmBox(`Farm ${idx} House`, -15.5, 9.5, 5.7, 4.8, 9.6);
      addFarmBox(`Farm ${idx} House Porch`, -15.5, 15.1, 5.4, 1.6, 3.6);
      addFarmCyl(`Farm ${idx} House Chimney`, -11.7, 8.0, 0.85, 10.25);
      this.wildfireStructures.push({
        id: `farm_${idx}`,
        type: 'farm',
        name: 'Cascade Farmstead',
        x,
        z,
        y,
        radius: 26.0,
        group: grp,
        threatened: false,
        burning: false
      });
    }

    _buildCelRanch(x, z, rotY, idx) {
      const grp = new THREE.Group();
      const y = getTerrainHeight(x, z);
      grp.position.set(x, y, z);
      grp.rotation.y = rotY;

      const gradTex = getCelGradientTex();
      const isWinter = MAP_STATE && MAP_STATE.season === 'winter';
      const isSummer = MAP_STATE && MAP_STATE.season === 'summer';

      // Cached cel-friendly procedural Fieldstone Masonry & Standing-Seam Metal Roof textures
      if (!window._hhRanchStoneTex) {
        const sc = document.createElement('canvas');
        sc.width = 256;
        sc.height = 256;
        const sctx = sc.getContext('2d');
        sctx.fillStyle = '#5c4d3c'; // warm dark mortar
        sctx.fillRect(0, 0, 256, 256);
        const stoneCols = ['#c8b392', '#b59d7a', '#d7c6a5', '#9e8869', '#bfa684', '#cbb796', '#8f7a5e'];
        let sr = 1337;
        const srng = () => { sr = (sr * 16807) % 2147483647; return (sr - 1) / 2147483646; };
        let ry = 2;
        while (ry < 254) {
          const rowH = 16 + Math.floor(srng() * 14);
          let rx = 2 - Math.floor(srng() * 12);
          while (rx < 256) {
            const bw = 20 + Math.floor(srng() * 26);
            const bh = Math.max(10, rowH - 3 + Math.floor((srng() - 0.5) * 4));
            sctx.fillStyle = stoneCols[Math.floor(srng() * stoneCols.length)];
            sctx.fillRect(rx, ry, bw - 3, bh);
            // Subtle warm highlight along top edge of each stone block
            sctx.fillStyle = 'rgba(255,248,230,0.16)';
            sctx.fillRect(rx, ry, bw - 3, 2);
            rx += bw;
          }
          ry += rowH;
        }
        const stex = new THREE.CanvasTexture(sc);
        stex.wrapS = THREE.RepeatWrapping;
        stex.wrapT = THREE.RepeatWrapping;
        stex.repeat.set(3, 1.5);
        stex.encoding = THREE.sRGBEncoding;
        window._hhRanchStoneTex = stex;
      }
      if (!window._hhMetalRoofTex) {
        const mc = document.createElement('canvas');
        mc.width = 256;
        mc.height = 256;
        const mctx = mc.getContext('2d');
        mctx.fillStyle = '#9aa6b2';
        mctx.fillRect(0, 0, 256, 256);
        for (let sx = 0; sx < 256; sx += 16) {
          mctx.fillStyle = '#64748b';
          mctx.fillRect(sx, 0, 2, 256);
          mctx.fillStyle = '#cbd5e1';
          mctx.fillRect(sx + 2, 0, 2, 256);
        }
        const mtex = new THREE.CanvasTexture(mc);
        mtex.wrapS = THREE.RepeatWrapping;
        mtex.wrapT = THREE.RepeatWrapping;
        mtex.repeat.set(3, 2);
        mtex.encoding = THREE.sRGBEncoding;
        window._hhMetalRoofTex = mtex;
      }

      const matStoneWall = new THREE.MeshToonMaterial({ map: window._hhRanchStoneTex, color: 0xeee4d3, gradientMap: gradTex });
      const matSeamRoof = new THREE.MeshToonMaterial({ map: window._hhMetalRoofTex, color: isWinter ? 0xdbeafe : 0xcbd5e1, gradientMap: gradTex });
      const matDarkWood = new THREE.MeshToonMaterial({ color: 0x5c361c, gradientMap: gradTex });
      const matDoorWood = new THREE.MeshToonMaterial({ color: 0x452210, gradientMap: gradTex });
      const matWall = new THREE.MeshToonMaterial({ color: 0xd6c7a9, gradientMap: gradTex });
      const matBunk = new THREE.MeshToonMaterial({ color: 0x9a6b3e, gradientMap: gradTex });
      const matStable = new THREE.MeshToonMaterial({ color: 0x7c4324, gradientMap: gradTex });
      const matWood = new THREE.MeshToonMaterial({ color: 0x78350f, gradientMap: gradTex });
      const matRoof = new THREE.MeshToonMaterial({ color: 0x5c2614, gradientMap: gradTex });
      const matMetalRoof = new THREE.MeshToonMaterial({ color: 0x475569, gradientMap: gradTex });
      const matWhite = new THREE.MeshToonMaterial({ color: 0xf8fafc, gradientMap: gradTex });
      const matStone = new THREE.MeshToonMaterial({ color: 0x64748b, gradientMap: gradTex });
      const matSteel = new THREE.MeshToonMaterial({ color: 0x94a3b8, gradientMap: gradTex });
      const matHay = new THREE.MeshToonMaterial({ color: 0xeab308, gradientMap: gradTex });
      const matBark = new THREE.MeshToonMaterial({ color: 0x5c3a21, gradientMap: gradTex });
      const matLeaf = new THREE.MeshToonMaterial({
        color: isWinter ? 0xdbeafe : isSummer ? 0x2e7d32 : 0xc2410c,
        gradientMap: gradTex
      });
      const matWater = new THREE.MeshToonMaterial({
        color: isWinter ? 0x7dd3fc : 0x0284c7,
        gradientMap: gradTex
      });
      const matWin = new THREE.MeshToonMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.35,
        gradientMap: gradTex
      });

      const _rCos = Math.cos(rotY);
      const _rSin = Math.sin(rotY);
      const _rLocalY = (lx, lz) => {
        const wx = x + lx * _rCos + lz * _rSin;
        const wz = z - lx * _rSin + lz * _rCos;
        return getTerrainHeight(wx, wz) - y;
      };

      const addRanchFence = (x0, z0, x1, z1) => {
        const dx = x1 - x0;
        const dz = z1 - z0;
        const len = Math.hypot(dx, dz);
        if (len < 0.5) return;
        const yaw = Math.atan2(dx, dz);
        const posts = Math.max(2, Math.round(len / 4.5) + 1);
        for (let i = 0; i < posts; i++) {
          const t = i / (posts - 1);
          const p = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.7, 0.24), matWood);
          p.position.set(x0 + dx * t, 0.85, z0 + dz * t);
          p.castShadow = true;
          grp.add(p);
        }
        [0.65, 1.12, 1.52].forEach((ry) => {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, len), matWhite);
          rail.position.set((x0 + x1) * 0.5, ry, (z0 + z1) * 0.5);
          rail.rotation.y = yaw;
          grp.add(rail);
        });
      };

      const addRanchTree = (tx, tz, sc = 1.0) => {
        const tg = new THREE.Group();
        tg.position.set(tx, 0, tz);
        const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.35 * sc, 0.48 * sc, 3.6 * sc, 7), matBark);
        tr.position.y = 1.8 * sc;
        tr.castShadow = true;
        const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.5 * sc, 0), matLeaf);
        c1.position.set(0, 4.7 * sc, 0);
        c1.scale.set(1.18, 0.9, 1.18);
        c1.castShadow = true;
        tg.add(tr, c1);
        grp.add(tg);
      };

      // 1. GRAND Western Fieldstone Ranch House (standing-seam metal gable roof, 3 dormers, twin stone chimneys & wrap-around covered porch!)
      const mhX = -14.5;
      const mhZ = -11.5;
      const mhG = new THREE.Group();
      mhG.position.set(mhX, _rLocalY(mhX, mhZ), mhZ);

      // Helper for framed mullioned windows
      const addMullionedWindow = (parent, wx, wy, wz, wW, wH, rotYWin = 0) => {
        const wg = new THREE.Group();
        wg.position.set(wx, wy, wz);
        wg.rotation.y = rotYWin;
        const frame = new THREE.Mesh(new THREE.BoxGeometry(wW + 0.24, wH + 0.24, 0.16), matDarkWood);
        const pane = new THREE.Mesh(new THREE.BoxGeometry(wW, wH, 0.20), matWin);
        const mullV = new THREE.Mesh(new THREE.BoxGeometry(0.08, wH + 0.04, 0.24), matDarkWood);
        const mullH = new THREE.Mesh(new THREE.BoxGeometry(wW + 0.04, 0.08, 0.24), matDarkWood);
        const sill = new THREE.Mesh(new THREE.BoxGeometry(wW + 0.36, 0.14, 0.26), matStone);
        sill.position.y = -(wH * 0.5 + 0.12);
        wg.add(frame, pane, mullV, mullH, sill);
        parent.add(wg);
      };

      // Raised wrap-around stone porch foundation + deep stone skirt (never floats on slopes!) + front entry steps
      const porchDeck = new THREE.Mesh(new THREE.BoxGeometry(20.6, 2.4, 13.8), matStoneWall);
      porchDeck.position.set(0, -0.55, 0.4);
      porchDeck.receiveShadow = true;
      mhG.add(porchDeck);
      const step1 = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.28, 1.3), matStoneWall);
      step1.position.set(0, 0.38, 7.65);
      const step2 = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.28, 1.0), matStoneWall);
      step2.position.set(0, 0.14, 8.2);
      mhG.add(step1, step2);

      // Main 1.5-story Fieldstone body (15.2m wide x 4.5m walls x 8.4m deep)
      const mainBody = new THREE.Mesh(new THREE.BoxGeometry(15.2, 4.5, 8.4), matStoneWall);
      mainBody.position.set(0, 2.85, 0);
      mainBody.castShadow = true;
      mainBody.receiveShadow = true;
      mhG.add(mainBody);

      // Steep standing-seam metal gable roof (true 2-slope roof + stone gable end triangles + ridge cap!)
      const rPeakY = 8.95;
      const rEaveY = 4.85;
      [-1, 1].forEach((s) => {
        const slope = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.24, 6.2), matSeamRoof);
        slope.position.set(0, (rPeakY + rEaveY) * 0.5, s * 2.38);
        slope.rotation.x = s * 0.68;
        slope.castShadow = true;
        slope.receiveShadow = true;
        mhG.add(slope);
      });
      const mainRidge = new THREE.Mesh(new THREE.BoxGeometry(16.7, 0.26, 0.36), matMetalRoof);
      mainRidge.position.set(0, rPeakY + 0.08, 0);
      mhG.add(mainRidge);

      // Exact stone gable end triangles matching roof pitch
      const mhGableShape = new THREE.Shape();
      mhGableShape.moveTo(-4.2, 0);
      mhGableShape.lineTo(0, 3.85);
      mhGableShape.lineTo(4.2, 0);
      mhGableShape.closePath();
      const mhGableGeo = new THREE.ShapeGeometry(mhGableShape);
      [-7.61, 7.61].forEach((gx) => {
        const gb = new THREE.Mesh(mhGableGeo, matStoneWall);
        gb.rotation.y = gx > 0 ? Math.PI / 2 : -Math.PI / 2;
        gb.position.set(gx, 5.1, 0);
        mhG.add(gb);
      });

      // Right-side (east) single-story stone wing with its own lower standing-seam gable roof
      const sideWing = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.8, 6.8), matStoneWall);
      sideWing.position.set(9.4, 2.5, -0.4);
      sideWing.castShadow = true;
      mhG.add(sideWing);
      [-1, 1].forEach((s) => {
        const wSlope = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.2, 4.3), matSeamRoof);
        wSlope.position.set(9.4, 5.15, -0.4 + s * 1.75);
        wSlope.rotation.x = s * 0.48;
        wSlope.castShadow = true;
        mhG.add(wSlope);
      });

      // 3 Front Roof Dormers (wider center dormer with timber gable truss + 2 flanking dormers!)
      [
        { dx: -4.2, dw: 1.9, dh: 1.8, peak: 0.95, center: false },
        { dx: 0.0, dw: 2.6, dh: 2.1, peak: 1.25, center: true },
        { dx: 4.2, dw: 1.9, dh: 1.8, peak: 0.95, center: false }
      ].forEach((dm) => {
        const dg = new THREE.Group();
        dg.position.set(dm.dx, 5.85, 2.35);
        const dBox = new THREE.Mesh(new THREE.BoxGeometry(dm.dw, dm.dh, 2.5), matStoneWall);
        dBox.position.set(0, dm.dh * 0.5, 0);
        dBox.castShadow = true;
        dg.add(dBox);
        // Dormer mini gable roof
        [-1, 1].forEach((s) => {
          const dr = new THREE.Mesh(new THREE.BoxGeometry(dm.dw * 0.72, 0.16, 3.0), matSeamRoof);
          dr.position.set(s * (dm.dw * 0.34), dm.dh + dm.peak * 0.45, 0.12);
          dr.rotation.z = -s * 0.65;
          dr.castShadow = true;
          dg.add(dr);
        });
        // Timber gable fascia + decorative center truss
        if (dm.center) {
          const tBeam = new THREE.Mesh(new THREE.BoxGeometry(dm.dw + 0.2, 0.16, 0.16), matDarkWood);
          tBeam.position.set(0, dm.dh + 0.06, 1.38);
          const tKing = new THREE.Mesh(new THREE.BoxGeometry(0.16, dm.peak * 0.85, 0.16), matDarkWood);
          tKing.position.set(0, dm.dh + dm.peak * 0.48, 1.38);
          dg.add(tBeam, tKing);
        }
        addMullionedWindow(dg, 0, dm.dh * 0.54, 1.27, dm.dw * 0.52, dm.dh * 0.62, 0);
        mhG.add(dg);
      });

      // Twin Fieldstone Chimneys flanking the ridge with stepped stone caps!
      [-4.6, 4.6].forEach((cx) => {
        const chim = new THREE.Mesh(new THREE.BoxGeometry(1.55, 4.8, 1.55), matStoneWall);
        chim.position.set(cx, 7.9, -1.05);
        chim.castShadow = true;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.28, 1.85), matStone);
        cap.position.set(cx, 10.4, -1.05);
        mhG.add(chim, cap);
      });

      // Wrap-around Covered Porch Roof (front + left + right low-slope standing-seam eaves!)
      const frontPorchRoof = new THREE.Mesh(new THREE.BoxGeometry(21.4, 0.18, 3.8), matSeamRoof);
      frontPorchRoof.position.set(0, 4.32, 5.75);
      frontPorchRoof.rotation.x = 0.22;
      frontPorchRoof.castShadow = true;
      mhG.add(frontPorchRoof);
      [-1, 1].forEach((s) => {
        const sidePorchRoof = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.18, 13.6), matSeamRoof);
        sidePorchRoof.position.set(s * 9.0, 4.32, 0.6);
        sidePorchRoof.rotation.z = -s * 0.22;
        sidePorchRoof.castShadow = true;
        mhG.add(sidePorchRoof);
      });

      // Rustic Timber Porch Beams, Posts & Diagonal Knee Braces (matches reference photo!)
      const frontBeam = new THREE.Mesh(new THREE.BoxGeometry(20.6, 0.26, 0.26), matDarkWood);
      frontBeam.position.set(0, 3.72, 7.2);
      mhG.add(frontBeam);
      [-10.1, -6.2, -2.3, 2.3, 6.2, 10.1].forEach((px) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.25, 0.24), matDarkWood);
        post.position.set(px, 2.18, 7.2);
        post.castShadow = true;
        mhG.add(post);
        // Diagonal timber knee braces under porch header
        [-1, 1].forEach((bs) => {
          if ((px < -9.5 && bs < 0) || (px > 9.5 && bs > 0)) return;
          const brace = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.85, 0.14), matDarkWood);
          brace.position.set(px + bs * 0.34, 3.38, 7.2);
          brace.rotation.z = -bs * 0.78;
          mhG.add(brace);
        });
      });
      // Side wrap-around porch posts
      [-10.1, 10.1].forEach((px) => {
        const sBeam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 13.2), matDarkWood);
        sBeam.position.set(px, 3.72, 0.6);
        mhG.add(sBeam);
        [-5.6, -1.4, 2.9].forEach((pz) => {
          const sp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.25, 0.24), matDarkWood);
          sp.position.set(px, 2.18, pz);
          mhG.add(sp);
        });
      });

      // Heavy Timber Front Door + 360° Mullioned Windows (front, back, and sides!)
      const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.15, 2.75, 0.18), matDarkWood);
      doorFrame.position.set(0, 2.02, 4.22);
      const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.55, 0.22), matDoorWood);
      doorPanel.position.set(0, 1.98, 4.24);
      const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.15, 0.25), matWin);
      doorGlass.position.set(0, 2.35, 4.25);
      mhG.add(doorFrame, doorPanel, doorGlass);

      // Front windows flanking door
      addMullionedWindow(mhG, -4.3, 2.45, 4.22, 1.85, 1.75, 0);
      addMullionedWindow(mhG, 4.3, 2.45, 4.22, 1.85, 1.75, 0);
      // Rear windows (360° helicopter view)
      [-4.6, 0, 4.6].forEach((wx) => addMullionedWindow(mhG, wx, 2.45, -4.22, 1.65, 1.5, Math.PI));
      // Side windows
      addMullionedWindow(mhG, -7.62, 2.45, 1.2, 1.4, 1.5, -Math.PI / 2);
      addMullionedWindow(mhG, -7.62, 2.45, -1.6, 1.4, 1.5, -Math.PI / 2);
      addMullionedWindow(mhG, 11.62, 2.35, -0.4, 1.4, 1.45, Math.PI / 2);

      grp.add(mhG);

      // 2. Ranch Hand House / Bunkhouse (x=-19.5, z=11.5 — matching standing-seam metal gable roof & covered timber porch!)
      const bhX = -19.5;
      const bhZ = 11.5;
      const bhG = new THREE.Group();
      bhG.position.set(bhX, _rLocalY(bhX, bhZ), bhZ);
      const bhFound = new THREE.Mesh(new THREE.BoxGeometry(10.6, 2.0, 9.6), matStoneWall);
      bhFound.position.set(0, -0.7, 1.0);
      const bhBody = new THREE.Mesh(new THREE.BoxGeometry(10.0, 3.8, 6.8), matBunk);
      bhBody.position.set(0, 2.2, 0);
      bhBody.castShadow = true;
      bhBody.receiveShadow = true;
      bhG.add(bhFound, bhBody);
      [-1, 1].forEach((s) => {
        const bhSlope = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.2, 4.6), matSeamRoof);
        bhSlope.position.set(0, 5.1, s * 1.8);
        bhSlope.rotation.x = s * 0.56;
        bhSlope.castShadow = true;
        bhG.add(bhSlope);
      });
      const bhGabShape = new THREE.Shape();
      bhGabShape.moveTo(-3.4, 0);
      bhGabShape.lineTo(0, 2.1);
      bhGabShape.lineTo(3.4, 0);
      bhGabShape.closePath();
      const bhGabGeo = new THREE.ShapeGeometry(bhGabShape);
      [-5.01, 5.01].forEach((gx) => {
        const gEnd = new THREE.Mesh(bhGabGeo, matBunk);
        gEnd.rotation.y = gx > 0 ? Math.PI / 2 : -Math.PI / 2;
        gEnd.position.set(gx, 4.1, 0);
        bhG.add(gEnd);
      });
      // Covered Bunkhouse Porch Roof + 4 Timber Posts
      const bhPorchRoof = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.16, 2.6), matSeamRoof);
      bhPorchRoof.position.set(0, 3.55, 4.55);
      bhPorchRoof.rotation.x = 0.2;
      bhG.add(bhPorchRoof);
      [-4.6, -1.55, 1.55, 4.6].forEach((px) => {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.1, 0.2), matDarkWood);
        p.position.set(px, 1.85, 5.45);
        bhG.add(p);
      });
      const bhDoor = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.35, 0.18), matDoorWood);
      bhDoor.position.set(0, 1.5, 3.42);
      bhG.add(bhDoor);
      [-3.1, 3.1].forEach((wx) => addMullionedWindow(bhG, wx, 2.3, 3.42, 1.35, 1.25, 0));
      [-2.8, 2.8].forEach((wx) => addMullionedWindow(bhG, wx, 2.3, -3.42, 1.35, 1.25, Math.PI));
      addMullionedWindow(bhG, -5.02, 2.3, 0, 1.35, 1.25, -Math.PI / 2);
      addMullionedWindow(bhG, 5.02, 2.3, 0, 1.35, 1.25, Math.PI / 2);
      grp.add(bhG);

      // 3. Long Timber Horse Stable (x=11, z=-13) with 4 stall doors & covered tack overhang!
      const stX = 11.5;
      const stZ = -13.0;
      const stBody = new THREE.Mesh(new THREE.BoxGeometry(18.5, 4.6, 8.4), matStable);
      stBody.position.set(stX, 2.3, stZ);
      stBody.castShadow = true;
      stBody.receiveShadow = true;
      grp.add(stBody);
      const stRoofShape = new THREE.Shape();
      stRoofShape.moveTo(-4.8, 0);
      stRoofShape.lineTo(0, 3.1);
      stRoofShape.lineTo(4.8, 0);
      stRoofShape.closePath();
      const stRoofGeo = new THREE.ExtrudeGeometry(stRoofShape, { depth: 19.6, bevelEnabled: false });
      stRoofGeo.rotateY(Math.PI / 2);
      stRoofGeo.translate(-9.8, 0, 0);
      const stRoof = new THREE.Mesh(stRoofGeo, matRoof);
      stRoof.position.set(stX, 4.55, stZ);
      stRoof.castShadow = true;
      grp.add(stRoof);
      // Covered front overhang + 4 white-trimmed horse stall doors
      const overhang = new THREE.Mesh(new THREE.BoxGeometry(19.0, 0.22, 3.2), matRoof);
      overhang.position.set(stX, 3.55, stZ + 5.6);
      overhang.rotation.x = 0.16;
      grp.add(overhang);
      [-7.2, -2.4, 2.4, 7.2].forEach((sx) => {
        const stallDoor = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.9, 0.22), matWhite);
        stallDoor.position.set(stX + sx, 1.5, stZ + 4.24);
        const stallIn = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.5, 0.26), matWood);
        stallIn.position.set(stX + sx, 1.5, stZ + 4.26);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.3, 0.24), matWood);
        post.position.set(stX + sx + 1.4, 1.65, stZ + 6.9);
        grp.add(stallDoor, stallIn, post);
      });

      // 4. Outbuildings: Open-Bay Equipment Shed & Tack/Tool Shed (grounded + exact roof-matched post heights!)
      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);
      const localToWorldY = (lx, lz) => {
        const wx = x + lx * cosR + lz * sinR;
        const wz = z - lx * sinR + lz * cosR;
        return getTerrainHeight(wx, wz) - y;
      };
      // Equipment Shed (x=-4, z=-21.5)
      const eqShed = new THREE.Group();
      eqShed.position.set(-4.0, localToWorldY(-4.0, -21.5), -21.5);
      const eqSlab = new THREE.Mesh(new THREE.BoxGeometry(11.6, 1.6, 7.0), matStone);
      eqSlab.position.y = -0.65;
      const eqRoof = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.24, 6.8), matMetalRoof);
      eqRoof.position.set(0, 4.3, 0);
      eqRoof.rotation.x = -0.12;
      eqRoof.castShadow = true;
      eqShed.add(eqSlab, eqRoof);
      [-5.2, 0, 5.2].forEach((px) => {
        [-2.8, 2.8].forEach((pz) => {
          const postH = 4.3 + Math.tan(0.12) * pz - 0.1;
          const p = new THREE.Mesh(new THREE.BoxGeometry(0.28, postH, 0.28), matWood);
          p.position.set(px, postH * 0.5, pz);
          eqShed.add(p);
        });
      });
      // Hay stack under equipment shed
      [[-2.5, 0.9, 0], [1.8, 0.9, 0], [-0.4, 2.1, 0]].forEach(([hx, hy, hz]) => {
        const b = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.3, 2.2), matHay);
        b.position.set(hx, hy, hz);
        eqShed.add(b);
      });
      grp.add(eqShed);

      // Small Tack / Tool Shed (x=22.5, z=-4.5) with stone skirt + clean peaked gable roof (zero air gap!)
      const toolG = new THREE.Group();
      toolG.position.set(22.5, localToWorldY(22.5, -4.5), -4.5);
      const toolFound = new THREE.Mesh(new THREE.BoxGeometry(5.5, 1.8, 4.7), matStone);
      toolFound.position.set(0, -0.75, 0);
      const toolShed = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.2, 4.4), matBunk);
      toolShed.position.set(0, 1.6, 0);
      toolShed.castShadow = true;
      [-1, 1].forEach((s) => {
        const tSlope = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 5.1), matMetalRoof);
        tSlope.position.set(s * 1.4, 3.65, 0);
        tSlope.rotation.z = -s * 0.36;
        toolG.add(tSlope);
      });
      toolG.add(toolFound, toolShed);
      grp.add(toolG);

      // 5. MASSIVE Fenced Ranch Pasture Range (clustered buildings near front; huge fenced pasture (-38..+82) x (-74..+26) = 120m x 100m!)
      const ranchPostMats = [];
      const ranchRailMats = [];
      const _rDummy = new THREE.Object3D();
      const addGroundedRanchFence = (x0, z0, x1, z1) => {
        const dx = x1 - x0;
        const dz = z1 - z0;
        const len = Math.hypot(dx, dz);
        if (len < 0.5) return;
        const yaw = Math.atan2(dx, dz);
        const segs = Math.max(2, Math.round(len / 5.5));
        for (let i = 0; i <= segs; i++) {
          const t = i / segs;
          const px = x0 + dx * t;
          const pz = z0 + dz * t;
          const py = localToWorldY(px, pz);
          _rDummy.position.set(px, py + 0.86, pz);
          _rDummy.rotation.set(0, yaw, 0);
          _rDummy.scale.set(1, 1, 1);
          _rDummy.updateMatrix();
          ranchPostMats.push(_rDummy.matrix.clone());
          if (i < segs) {
            const t2 = (i + 1) / segs;
            const nx = x0 + dx * t2;
            const nz = z0 + dz * t2;
            const ny = localToWorldY(nx, nz);
            const segLen = Math.hypot(nx - px, nz - pz);
            const midY = (py + ny) * 0.5;
            for (const ry of [0.65, 1.12, 1.54]) {
              _rDummy.position.set((px + nx) * 0.5, midY + ry, (pz + nz) * 0.5);
              _rDummy.rotation.set(0, yaw, 0);
              _rDummy.scale.set(1, 1, segLen + 0.1);
              _rDummy.updateMatrix();
              ranchRailMats.push(_rDummy.matrix.clone());
            }
          }
        }
      };

      addGroundedRanchFence(-38, -74, 82, -74); // Far north ranch range fence
      addGroundedRanchFence(82, -74, 82, 26);   // Far east ranch range fence
      addGroundedRanchFence(-38, -74, -38, 26); // West ranch fence
      addGroundedRanchFence(-38, 26, -7, 26);   // Front-west ranch fence
      addGroundedRanchFence(7, 26, 82, 26);     // Front-east ranch fence (14m entrance gate centered at x=0, z=26!)

      // Batch all ranch fence posts & rails into 2 InstancedMeshes (2 draw calls instead of 600+!)
      if (ranchPostMats.length > 0) {
        const postInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.25, 1.78, 0.25), matWood, ranchPostMats.length);
        postInst.userData._noCelOutline = true;
        for (let i = 0; i < ranchPostMats.length; i++) postInst.setMatrixAt(i, ranchPostMats[i]);
        postInst.instanceMatrix.needsUpdate = true;
        grp.add(postInst);
      }
      if (ranchRailMats.length > 0) {
        const railInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.14, 1.0), matWhite, ranchRailMats.length);
        railInst.userData._noCelOutline = true;
        for (let i = 0; i < ranchRailMats.length; i++) railInst.setMatrixAt(i, ranchRailMats[i]);
        railInst.instanceMatrix.needsUpdate = true;
        grp.add(railInst);
      }

      // Iconic Timber Ranch Entrance Gate Arch facing incoming driveway (+Z)!
      const gateY = localToWorldY(0, 26);
      [-6.8, 6.8].forEach((gx) => {
        const gp = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 6.4, 8), matWood);
        gp.position.set(gx, gateY + 3.2, 26);
        gp.castShadow = true;
        grp.add(gp);
      });
      const gateBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 14.8, 8), matWood);
      gateBeam.rotation.z = Math.PI / 2;
      gateBeam.position.set(0, gateY + 6.2, 26);
      gateBeam.castShadow = true;
      grp.add(gateBeam);

      // 6. Sculpted Natural Ranch Watering Pond (36-seg organic shallow basin + intact 360° grassy earthen bank + cel water + rocks & reeds!)
      const rPondX = 46.0;
      const rPondZ = -26.0;
      const rpRx = 15.6;
      const rpRz = 10.8;
      const rpWaterYLocal = -0.15;
      const ranchBankMesh = this._createSculptedPondBank(rpRx, rpRz, null, rpWaterYLocal, isWinter, isSummer);
      ranchBankMesh.position.set(rPondX, 0, rPondZ);
      grp.add(ranchBankMesh);

      const segsRP = 72;
      const ringsRP = 12;
      const rpPosArr = [0, 0, 0];
      const rpNrmArr = [0, 1, 0];
      const rpDepArr = [0.95];
      const rpIdxArr = [];
      for (let r = 1; r <= ringsRP; r++) {
        const rf = (r / ringsRP) * 1.01;
        for (let i = 0; i < segsRP; i++) {
          const a = (i / segsRP) * Math.PI * 2;
          const wob = 1.0 + Math.sin(a * 2 + 0.7) * 0.06 + Math.cos(a * 3 - 0.4) * 0.04;
          rpPosArr.push(Math.cos(a) * rpRx * wob * rf, 0, Math.sin(a) * rpRz * wob * rf);
          rpNrmArr.push(0, 1, 0);
          rpDepArr.push(r === ringsRP ? 0.0 : THREE.MathUtils.clamp(Math.pow(1.0 - r / ringsRP, 0.78), 0.0, 1.0));
        }
      }
      for (let i = 0; i < segsRP; i++) rpIdxArr.push(0, 1 + ((i + 1) % segsRP), 1 + i);
      for (let r = 1; r < ringsRP; r++) {
        const b0 = 1 + (r - 1) * segsRP;
        const b1 = 1 + r * segsRP;
        for (let i = 0; i < segsRP; i++) {
          const next = (i + 1) % segsRP;
          rpIdxArr.push(b0 + i, b0 + next, b1 + i, b0 + next, b1 + next, b1 + i);
        }
      }
      const ranchPondGeo = new THREE.BufferGeometry();
      ranchPondGeo.setAttribute('position', new THREE.Float32BufferAttribute(rpPosArr, 3));
      ranchPondGeo.setAttribute('normal', new THREE.Float32BufferAttribute(rpNrmArr, 3));
      ranchPondGeo.setAttribute('aDepth', new THREE.Float32BufferAttribute(rpDepArr, 1));
      ranchPondGeo.setIndex(rpIdxArr);
      const ranchPondMat = createStylizedWaterMaterial({
        flowX: 0.12,
        flowZ: 0.08,
        flowSpeed: 0.35,
        isWinter: Boolean(MAP_STATE && MAP_STATE.season === 'winter')
      });
      if (!this.waterMaterials) this.waterMaterials = [];
      this.waterMaterials.push(ranchPondMat);
      const rPond = new THREE.Mesh(ranchPondGeo, ranchPondMat);
      rPond.position.set(rPondX, rpWaterYLocal, rPondZ);
      rPond.receiveShadow = true;
      rPond.userData._noCelOutline = true;
      grp.add(rPond);
      this._fitPondToGround(rPond, ranchBankMesh);
      const matRPReed = new THREE.MeshToonMaterial({ color: isWinter ? 0xa39a82 : 0x567336, gradientMap: gradTex });
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2;
        const wob = 1.0 + Math.sin(a * 2 + 0.7) * 0.06 + Math.cos(a * 3 - 0.4) * 0.04;
        const rx = rPondX + Math.cos(a) * rpRx * wob * 1.06;
        const rz = rPondZ + Math.sin(a) * rpRz * wob * 1.06;
        const rwy = rpWaterYLocal + 0.34;
        if (i % 2 === 0) {
          const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75 + (i % 3) * 0.22, 0), matStone);
          rk.position.set(rx, rwy + 0.10, rz);
          rk.scale.set(1.25, 0.55, 1.0);
          grp.add(rk);
        } else {
          for (let rr = 0; rr < 2; rr++) {
            const rd = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.42, 5), matRPReed);
            rd.position.set(rx + (rr - 0.5) * 0.75, rwy + 0.56, rz + (rr - 0.5) * 0.6);
            rd.rotation.z = (rr - 0.5) * 0.22;
            grp.add(rd);
          }
        }
      }
      const trough = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.82, 1.15), matSteel);
      trough.position.set(24.0, localToWorldY(24.0, 6.0) + 0.4, 6.0);
      grp.add(trough);

      [
        [66, -56, 1.3], [22, -58, 1.15], [-22, -52, 1.2],
        [68, 8, 1.2], [32, 14, 1.05], [58, -12, 1.0]
      ].forEach(([tx, tz, sc]) => {
        const tg = new THREE.Group();
        tg.position.set(tx, localToWorldY(tx, tz), tz);
        const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.35 * sc, 0.48 * sc, 3.6 * sc, 7), matBark);
        tr.position.y = 1.8 * sc;
        tr.castShadow = true;
        const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.5 * sc, 0), matLeaf);
        c1.position.set(0, 4.7 * sc, 0);
        c1.scale.set(1.18, 0.9, 1.18);
        c1.castShadow = true;
        tg.add(tr, c1);
        grp.add(tg);
      });

      // Spawn animated walking farm animals roaming the massive ranch pasture!
      this._spawnPastureAnimals(
        x,
        z,
        rotY,
        { minX: 20, maxX: 75, minZ: -66, maxZ: 20 },
        { x: rPondX, z: rPondZ, r: 15 },
        ['Animal_Cow', 'Animal_Cow', 'Animal_Cow', 'Animal_Cow', 'Animal_Cow', 'Animal_Cow', 'Animal_Sheep', 'Animal_Sheep', 'Animal_Sheep', 'Animal_Sheep', 'Animal_Pig', 'Animal_Pig', 'Animal_Chicken', 'Animal_Chicken', 'Animal_Duck', 'Animal_Duck']
      );

      // Classic Spinning Steel Ranch Windmill
      const wmX = 22.5;
      const wmZ = -19.5;
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.6, 12.2, 4), matSteel);
      tower.position.set(wmX, 6.1, wmZ);
      tower.castShadow = true;
      grp.add(tower);
      const wheel = new THREE.Group();
      wheel.position.set(wmX, 12.1, wmZ + 0.72);
      for (let b = 0; b < 8; b++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.4, 0.08), matWhite);
        const a = (b / 8) * Math.PI * 2;
        blade.position.set(Math.cos(a) * 1.3, Math.sin(a) * 1.3, 0);
        blade.rotation.z = a - Math.PI / 2;
        wheel.add(blade);
      }
      grp.add(wheel);
      this._wfWindmills.push(wheel);

      // Parked cel-shaded ranch vehicles from traffic_pack.glb!
      const ranchVehs = (this.trafficPackTemplates || []).filter((t) =>
        ['Veh_Jeep', 'Veh_SUV', 'Veh_Truck', 'Veh_Van'].includes(t.name)
      );
      if (ranchVehs.length > 0) {
        const v1 = new THREE.Mesh(ranchVehs[0].geometry, ranchVehs[0].material);
        v1.position.set(-8.5, 0.05, 10.5);
        v1.rotation.y = 0.35;
        v1.castShadow = true;
        grp.add(v1);
        if (ranchVehs.length > 1) {
          const v2 = new THREE.Mesh(ranchVehs[1].geometry, ranchVehs[1].material);
          v2.position.set(-4.0, 0.05, -2.5);
          v2.rotation.y = -0.25;
          v2.castShadow = true;
          grp.add(v2);
        }
      }

      this.mapGroup.add(grp);
      if (!this.mapObstacles) this.mapObstacles = [];
      const rCosO = Math.cos(rotY);
      const rSinO = Math.sin(rotY);
      const addRanchBox = (name, lx, lz, halfW, halfD, height) => {
        this.mapObstacles.push({
          shape: 'box',
          name,
          x: x + lx * rCosO + lz * rSinO,
          z: z - lx * rSinO + lz * rCosO,
          halfW,
          halfD,
          rotY,
          height,
          radius: Math.hypot(halfW, halfD)
        });
      };
      const addRanchCyl = (name, lx, lz, radius, height) => {
        this.mapObstacles.push({
          shape: 'cyl',
          name,
          x: x + lx * rCosO + lz * rSinO,
          z: z - lx * rSinO + lz * rCosO,
          radius,
          height
        });
      };
      addRanchBox(`Ranch ${idx} Main House`, -14.5, -11.5, 8.3, 4.8, 9.6);
      addRanchBox(`Ranch ${idx} Main Porch`, -14.5, -10.9, 10.5, 6.8, 4.65);
      addRanchBox(`Ranch ${idx} East Wing`, -5.1, -11.9, 2.5, 3.6, 6.3);
      addRanchBox(`Ranch ${idx} Bunkhouse`, -19.5, 11.5, 5.6, 3.9, 6.4);
      addRanchBox(`Ranch ${idx} Bunk Porch`, -19.5, 16.05, 5.3, 1.4, 3.9);
      addRanchBox(`Ranch ${idx} Horse Stable`, 11.5, -13.0, 9.8, 4.8, 7.7);
      addRanchBox(`Ranch ${idx} Stable Overhang`, 11.5, -7.4, 9.5, 1.65, 3.9);
      addRanchBox(`Ranch ${idx} Equipment Shed`, -4.0, -21.5, 5.75, 3.4, 4.85);
      addRanchBox(`Ranch ${idx} Tool Shed`, 22.5, -4.5, 2.8, 2.55, 4.35);
      addRanchCyl(`Ranch ${idx} Windmill`, 22.5, -19.5, 1.85, 14.6);
      addRanchCyl(`Ranch ${idx} Gate Post L`, -6.8, 26.0, 0.55, 6.45);
      addRanchCyl(`Ranch ${idx} Gate Post R`, 6.8, 26.0, 0.55, 6.45);
      this.wildfireStructures.push({
        id: `ranch_${idx}`,
        type: 'ranch',
        name: 'Mountain Ranch',
        x,
        z,
        y,
        radius: 32.0,
        group: grp,
        threatened: false,
        burning: false
      });
    }

    _populateWildfireForest(fireX, fireZ, fireRadius = 44, customSeed = null) {
      const dummy = new THREE.Object3D();
      const placed = [];
      const lk = this.wildfireLake;

      const isBlocked = (x, z) => {
        if (x < 52) return true;
        if (lk) {
          const nx = (x - lk.x) / (lk.rx + 12);
          const nz = (z - lk.z) / (lk.rz + 12);
          if (nx * nx + nz * nz <= 1.0) return true;
        }
        for (const st of this.wildfireStructures) {
          if (Math.hypot(x - st.x, z - st.z) < st.radius + 10) return true;
        }
        return false;
      };

      let seed = customSeed !== null ? ((customSeed >>> 0) || 17) : (Math.floor(Math.random() * 99999) + 17);
      const rand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };

      for (let gx = 62; gx <= 520; gx += 15.5) {
        for (let gz = -255; gz <= 255; gz += 15.5) {
          const x = gx + (rand() - 0.5) * 9.5;
          const z = gz + (rand() - 0.5) * 9.5;
          if (isBlocked(x, z)) continue;
          const y = getTerrainHeight(x, z);
          const scale = 1.05 + rand() * 0.58;
          const idx = placed.length;
          const distFire = Math.hypot(x - fireX, z - fireZ);
          const isInitialFire = distFire < fireRadius;
          const tree = {
            idx,
            x,
            y,
            z,
            scale,
            rotY: rand() * Math.PI * 2,
            state: isInitialFire ? 'burning' : 'healthy',
            heat: isInitialFire ? 1.0 : 0.0,
            fireIntensity: isInitialFire ? 0.78 + rand() * 0.22 : 0.0,
            wetTimer: 0,
            steamTimer: 0,
            isSpreadFront: false,
            baseShade: 0.85 + rand() * 0.3
          };
          placed.push(tree);

          const fKey = `${Math.floor(x / 18)},${Math.floor(z / 18)}`;
          let fCell = this.fireTreeGrid.get(fKey);
          if (!fCell) {
            fCell = [];
            this.fireTreeGrid.set(fKey, fCell);
          }
          fCell.push(tree);

        }
      }

      // The spots above run the fire (spread, water, win and lose). What stands on them is a loose bunch of Christmas
      // trees in the normal orchard's sizes, with its own dice so the spots themselves never move.
      const bunchTrees = [];
      let bSeed = (seed ^ 0x5bd1e995) >>> 0;
      const bRand = () => {
        bSeed = (bSeed + 0x6d2b79f5) >>> 0;
        let q = Math.imul(bSeed ^ (bSeed >>> 15), 1 | bSeed);
        q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q;
        return ((q ^ (q >>> 14)) >>> 0) / 4294967296;
      };
      const taken = new Map();
      const tooClose = (x, z, gap) => {
        const cx = Math.floor(x / 4), cz = Math.floor(z / 4);
        for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) {
          for (const o of taken.get(`${i},${j}`) || []) if (Math.hypot(o.x - x, o.z - z) < gap) return true;
        }
        return false;
      };
      const wave = (x, z) => Math.sin(x * 0.047 + Math.sin(z * 0.031) * 2.1) + Math.sin(z * 0.058 + Math.sin(x * 0.026 + 1.7) * 2.4);
      for (const t of placed) {
        t.bunch = [];
        // slow bends pull whole bunches sideways, so no rows survive
        const cx = t.x + Math.sin(t.z * 0.061 + t.x * 0.023) * 3.2, cz = t.z + Math.sin(t.x * 0.067 - t.z * 0.019 + 2.0) * 3.2;
        const thick = wave(t.x, t.z); // -2 to 2: open ground to dense stand
        const want = thick > 0.7 ? 4 + Math.floor(bRand() * 3) : thick > -0.5 ? 2 + Math.floor(bRand() * 3) : 1 + Math.floor(bRand() * 2);
        const spread = 3.2 + bRand() * 3.0;
        for (let tries = 0; t.bunch.length < want && tries < 30; tries++) {
          const a = bRand() * Math.PI * 2, d = Math.sqrt(bRand()) * spread * (1 + tries * 0.03);
          const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
          const roll = bRand(), s = roll < 0.16 ? 0.38 + bRand() * 0.16 : roll < 0.5 ? 0.58 + bRand() * 0.18 : 0.76 + bRand() * 0.26;
          const wide = 0.90 + bRand() * 0.24, rotY = bRand() * Math.PI * 2, late = bRand();
          if (isBlocked(x, z) || getHarvestLaneDist(x, z) < 1.8 || tooClose(x, z, 2.7)) continue; // off the dirt tracks
          t.bunch.push({ idx: 0, x, y: getTerrainHeight(x, z), z, s, wide, rotY, late });
          const k = `${Math.floor(x / 4)},${Math.floor(z / 4)}`;
          if (!taken.has(k)) taken.set(k, []);
          taken.get(k).push({ x, z });
        }
        if (!t.bunch.length) t.bunch.push({ idx: 0, x: t.x, y: t.y, z: t.z, s: 0.8, wide: 1, rotY: t.rotY, late: 0 });
        for (const m of t.bunch) {
          m.idx = bunchTrees.length;
          bunchTrees.push(m);
          const ck = `${Math.floor(m.x / 18)},${Math.floor(m.z / 18)}`;
          if (!this.forestGrid.has(ck)) this.forestGrid.set(ck, []);
          this.forestGrid.get(ck).push({ x: m.x, y: m.y, z: m.z, radius: m.s * m.wide * 2.15, height: m.s * 7.10, trunkR: m.s * 0.24, shape: 'conifer' });
        }
      }

      this.fireTrees = placed;
      const count = bunchTrees.length;
      if (count === 0) return;

      const trunkInst = new THREE.InstancedMesh(SHARED_SPRUCE_TRUNK_GEO, SHARED_BARK_MAT, count);
      const crownMat = new THREE.MeshToonMaterial({ color: 0xffffff, vertexColors: true, gradientMap: getCelGradientTex() });
      if (window.HHFire) window.HHFire.crown(crownMat);
      if (window.HHLook) window.HHLook.swayOrchard(crownMat);
      const crownInst = new THREE.InstancedMesh(SHARED_SPRUCE_CROWN_GEO, crownMat, count);
      const col = new THREE.Color();

      for (let i = 0; i < count; i++) {
        const m = bunchTrees[i];
        dummy.position.set(m.x, m.y, m.z);
        dummy.rotation.set(0, m.rotY, 0);
        dummy.scale.set(m.s * m.wide, m.s, m.s * m.wide);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);
        crownInst.setMatrixAt(i, dummy.matrix);
      }
      trunkInst.instanceMatrix.needsUpdate = true;
      crownInst.instanceMatrix.needsUpdate = true;
      trunkInst.castShadow = true;
      crownInst.castShadow = true;
      crownInst.receiveShadow = true;

      this._wfTreeTrunkInst = trunkInst;
      this._wfTreeCrownInst = crownInst;
      for (const t of placed) { this._computeFireTreeColor(t, col); this._paintFireTree(t, col); }
      this.mapGroup.add(trunkInst, crownInst);
    }

    // Each fire spot is drawn as a loose bunch of normal-sized Christmas trees; they share its state.
    _paintFireTree(t, col) {
      if (!this._wfTreeCrownInst) return;
      for (const m of t.bunch) {
        if (window.HHFire && window.HHFire.on) window.HHFire.code(t, col, m);
        this._wfTreeCrownInst.setColorAt(m.idx, col);
      }
    }

    _computeFireTreeColor(t, outCol) {
      if (window.HHFire && window.HHFire.on) return window.HHFire.code(t, outCol);
      if (t.state === 'burning') {
        outCol.setRGB(
          0.85 + 0.15 * t.fireIntensity,
          0.26 + 0.18 * (1 - t.fireIntensity),
          0.06
        );
      } else if (t.state === 'extinguished') {
        outCol.setHex(0x27272a);
      } else if (t.state === 'wet') {
        outCol.setHex(0x0f766e);
      } else {
        outCol.setRGB(0.14 * t.baseShade, 0.36 * t.baseShade, 0.18 * t.baseShade);
      }
    }

    _initWildfireFx() {
      if (window.HHFire && window.HHFire.on) return window.HHFire.init(this); // flames, smoke, embers and scorched ground: looks only
      const MAX_FLAMES = 900;
      const outerGeo = new THREE.ConeGeometry(2.35, 8.2, 6);
      outerGeo.translate(0, 4.1, 0);
      const outerMat = new THREE.MeshBasicMaterial({
        color: 0xff5a1f,
        transparent: true,
        opacity: 0.88
      });
      const innerGeo = new THREE.ConeGeometry(1.35, 5.4, 5);
      innerGeo.translate(0, 2.7, 0);
      const innerMat = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.94
      });
      this._wfFlameOuterInst = new THREE.InstancedMesh(outerGeo, outerMat, MAX_FLAMES);
      this._wfFlameInnerInst = new THREE.InstancedMesh(innerGeo, innerMat, MAX_FLAMES);
      this._wfFlameOuterInst.count = 0;
      this._wfFlameInnerInst.count = 0;
      this._wfFlameOuterInst.frustumCulled = false;
      this._wfFlameInnerInst.frustumCulled = false;

      const MAX_SMOKE = 180;
      const smokeGeo = new THREE.DodecahedronGeometry(1.0, 0);
      const smokeMat = new THREE.MeshToonMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.62
      });
      this._wfSmokeInst = new THREE.InstancedMesh(smokeGeo, smokeMat, MAX_SMOKE);
      this._wfSmokeInst.count = 0;
      this._wfSmokeInst.frustumCulled = false;
      this._wfSmokeParticles = [];
      for (let i = 0; i < MAX_SMOKE; i++) {
        this._wfSmokeParticles.push({
          active: false,
          x: 0,
          y: -100,
          z: 0,
          vy: 0,
          life: 0,
          maxLife: 1,
          size: 1,
          isSteam: false
        });
      }

      this.mapGroup.add(this._wfFlameOuterInst, this._wfFlameInnerInst, this._wfSmokeInst);
    }

    _spawnWildfireSmoke(x, y, z, isSteam = false) {
      if (window.HHFire && window.HHFire.on) { if (isSteam) window.HHFire.steam(x, y, z); return; }
      if (!this._wfSmokeParticles || this._wfSmokeParticles.length === 0) return;
      for (let i = 0; i < this._wfSmokeParticles.length; i++) {
        const p = this._wfSmokeParticles[i];
        if (!p.active) {
          p.active = true;
          p.x = x + (Math.random() - 0.5) * 3.0;
          p.y = y + (isSteam ? 3.5 : 7.0) + Math.random() * 2.5;
          p.z = z + (Math.random() - 0.5) * 3.0;
          p.vy = isSteam ? 4.2 + Math.random() * 2.5 : 6.2 + Math.random() * 3.8;
          p.life = 0;
          p.maxLife = isSteam ? 2.2 + Math.random() * 1.1 : 4.2 + Math.random() * 2.2;
          p.size = isSteam ? 1.8 + Math.random() * 1.4 : 2.6 + Math.random() * 2.2;
          p.isSteam = isSteam;
          return;
        }
      }
    }

    douseWildfireArea(x, z, radius = 16, power = 1.0) {
      if (!this.wildfireMode || !this.fireTreeGrid) return { extinguished: 0, wetted: 0, cooled: 0 };
      const gcx = Math.floor(x / 18);
      const gcz = Math.floor(z / 18);
      const rSpan = Math.ceil((radius + 8) / 18);
      let extinguished = 0;
      let wetted = 0;
      let cooled = 0;
      const col = new THREE.Color();
      let colorDirty = false;

      for (let gx = gcx - rSpan; gx <= gcx + rSpan; gx++) {
        for (let gz = gcz - rSpan; gz <= gcz + rSpan; gz++) {
          const cell = this.fireTreeGrid.get(`${gx},${gz}`);
          if (!cell) continue;
          for (let i = 0; i < cell.length; i++) {
            const t = cell[i];
            const d = Math.hypot(t.x - x, t.z - z);
            if (d > radius) continue;
            const falloff = THREE.MathUtils.clamp(1 - (d / radius) * 0.55, 0.35, 1.0);
            if (t.state === 'burning') {
              t.fireIntensity -= power * falloff * 1.35;
              cooled++;
              this._spawnWildfireSmoke(t.x, t.y, t.z, true);
              if (t.fireIntensity <= 0) {
                t.fireIntensity = 0;
                t.state = 'extinguished';
                t.wetTimer = 45;
                t.steamTimer = 5.5;
                extinguished++;
              }
              this._computeFireTreeColor(t, col);
              this._paintFireTree(t, col);
              colorDirty = true;
            } else if (t.state === 'healthy' || t.state === 'wet') {
              if (t.state === 'healthy') wetted++;
              t.state = 'wet';
              t.wetTimer = 85;
              t.heat = Math.max(0, t.heat - 0.8);
              this._computeFireTreeColor(t, col);
              this._paintFireTree(t, col);
              colorDirty = true;
            }
          }
        }
      }
      if (colorDirty && this._wfTreeCrownInst && this._wfTreeCrownInst.instanceColor) {
        this._wfTreeCrownInst.instanceColor.needsUpdate = true;
      }
      this._recountWildfireStats();
      if (window.HHFire && window.HHFire.on) window.HHFire.splash(this, x, z, radius, { extinguished });
      return { extinguished, wetted, cooled };
    }

    _recountWildfireStats() {
      if (!this.wildfireState) return;
      let burning = 0;
      let spreadFront = 0;
      let extinguished = 0;
      let wet = 0;
      let healthy = 0;
      let sfX = 0;
      let sfZ = 0;
      const w = this.wildfireWind;

      for (let i = 0; i < this.fireTrees.length; i++) {
        const t = this.fireTrees[i];
        t.isSpreadFront = false;
        if (t.state === 'burning') {
          burning++;
          const gcx = Math.floor(t.x / 18);
          const gcz = Math.floor(t.z / 18);
          let hasDownwindFuel = false;
          for (let gx = gcx - 1; gx <= gcx + 1 && !hasDownwindFuel; gx++) {
            for (let gz = gcz - 1; gz <= gcz + 1 && !hasDownwindFuel; gz++) {
              const cell = this.fireTreeGrid.get(`${gx},${gz}`);
              if (!cell) continue;
              for (let j = 0; j < cell.length; j++) {
                const nb = cell[j];
                if (nb.state !== 'healthy') continue;
                const dx = nb.x - t.x;
                const dz = nb.z - t.z;
                const d = Math.hypot(dx, dz);
                if (d > 0.1 && d < 26) {
                  const dot = (dx * w.dirX + dz * w.dirZ) / d;
                  if (dot > 0.15) {
                    hasDownwindFuel = true;
                    break;
                  }
                }
              }
            }
          }
          if (hasDownwindFuel) {
            t.isSpreadFront = true;
            spreadFront++;
            sfX += t.x;
            sfZ += t.z;
          }
        } else if (t.state === 'extinguished') {
          extinguished++;
        } else if (t.state === 'wet') {
          wet++;
        } else {
          healthy++;
        }
      }

      const st = this.wildfireState;
      st.burningCount = burning;
      st.spreadFrontCount = spreadFront;
      st.extinguishedCount = extinguished;
      st.wetCount = wet;
      st.healthyCount = healthy;
      st.savedPct = Math.max(0, Math.round(((healthy + wet) / Math.max(1, this.fireTrees.length)) * 100));
      if (spreadFront > 0) {
        st.spreadFrontCentroid.x = sfX / spreadFront;
        st.spreadFrontCentroid.z = sfZ / spreadFront;
        st.headContained = false;
      } else if (burning > 0) {
        st.headContained = true;
      }
      if (burning === 0 && st.status === 'active') {
        st.status = 'won';
      } else if (st.status === 'active') {
        if (st.mpMode === 'team_wildfire') {
          // Team Wildfire: ONLY fails if fire reaches 100% of the orchard (0 unburned trees left)
          if (healthy === 0 && wet === 0 && burning > 0) {
            st.status = 'lost';
          }
        } else if (st.mpMode === 'firestorm') {
          // Firestorm VS: no fail condition — ends only when 100% of fires are extinguished!
        } else if (st.savedPct < 50) {
          st.status = 'lost';
        }
      }
    }

    getWildfireSyncSnapshot() {
      if (!this.wildfireMode || !this.fireTrees || !this.wildfireState) return null;
      let chars = '';
      for (let i = 0; i < this.fireTrees.length; i++) {
        const s = this.fireTrees[i].state;
        chars += s === 'burning' ? 'b' : s === 'extinguished' ? 'e' : s === 'wet' ? 'w' : 'h';
      }
      return {
        states: chars,
        status: this.wildfireState.status
      };
    }

    applyWildfireSyncSnapshot(statesStr, status) {
      if (!this.wildfireMode || !this.fireTrees || !statesStr) return;
      const col = new THREE.Color();
      let dirty = false;
      const n = Math.min(this.fireTrees.length, statesStr.length);
      for (let i = 0; i < n; i++) {
        const ch = statesStr.charAt(i);
        const next = ch === 'b' ? 'burning' : ch === 'e' ? 'extinguished' : ch === 'w' ? 'wet' : 'healthy';
        const t = this.fireTrees[i];
        if (t.state !== next) {
          t.state = next;
          if (next === 'burning') {
            t.fireIntensity = Math.max(0.65, t.fireIntensity || 0.8);
            t.heat = 1.0;
          } else if (next === 'extinguished') {
            t.fireIntensity = 0;
            t.steamTimer = 4.0;
          } else if (next === 'wet') {
            t.wetTimer = 60;
          }
          this._computeFireTreeColor(t, col);
          this._paintFireTree(t, col);
          dirty = true;
        }
      }
      if (dirty && this._wfTreeCrownInst && this._wfTreeCrownInst.instanceColor) {
        this._wfTreeCrownInst.instanceColor.needsUpdate = true;
      }
      this._recountWildfireStats();
      if (this.wildfireState && status) {
        this.wildfireState.status = status;
      }
    }

    updateWildfire(dt, timeSec, opts = {}) {
      if (!this.wildfireMode || !this.wildfireState) return;
      const st = this.wildfireState;
      const visualOnly = Boolean(opts && opts.visualOnly);
      if (st.status === 'active') st.elapsedSec += dt;

      if (this._wfWindmills) {
        for (const wm of this._wfWindmills) {
          wm.rotation.z -= dt * (1.2 + this.wildfireWind.speedKt * 0.12);
        }
      }

      const w = this.wildfireWind;
      const spreadScale = st.mpMode === 'firestorm' ? 0.35 : st.mpMode === 'team_wildfire' ? 1.10 : 1.0;
      const windFactor = (0.75 + (w.speedKt / 12) * 0.55) * spreadScale;
      const col = new THREE.Color();
      let colorDirty = false;

      if (st.status === 'active' && !visualOnly) {
        for (let i = 0; i < this.fireTrees.length; i++) {
          const t = this.fireTrees[i];
          if (t.state === 'wet') {
            t.wetTimer -= dt;
            if (t.wetTimer <= 0) {
              t.state = 'healthy';
              t.wetTimer = 0;
              this._computeFireTreeColor(t, col);
              this._paintFireTree(t, col);
              colorDirty = true;
            }
          } else if (t.state === 'extinguished' && t.steamTimer > 0) {
            t.steamTimer -= dt;
            if (Math.random() < dt * 1.4) this._spawnWildfireSmoke(t.x, t.y, t.z, true);
          } else if (t.state === 'burning') {
            t.fireIntensity = Math.min(1.0, t.fireIntensity + dt * 0.08);
            if (Math.random() < dt * 0.75) {
              this._spawnWildfireSmoke(t.x, t.y, t.z, false);
            }
            const gcx = Math.floor(t.x / 18);
            const gcz = Math.floor(t.z / 18);
            for (let gx = gcx - 1; gx <= gcx + 1; gx++) {
              for (let gz = gcz - 1; gz <= gcz + 1; gz++) {
                const cell = this.fireTreeGrid.get(`${gx},${gz}`);
                if (!cell) continue;
                for (let j = 0; j < cell.length; j++) {
                  const nb = cell[j];
                  if (nb.state !== 'healthy' && nb.state !== 'wet') continue;
                  const dx = nb.x - t.x;
                  const dz = nb.z - t.z;
                  const d = Math.hypot(dx, dz);
                  if (d < 0.1 || d > 24.5) continue;
                  const dot = (dx * w.dirX + dz * w.dirZ) / d;
                  const dirMult = dot > 0.2 ? 0.8 + dot * 2.1 : dot > -0.2 ? 0.55 : 0.18;
                  const distMult = 1 - d / 25.5;
                  const wetShield = nb.state === 'wet' ? 0.06 : 1.0;
                  nb.heat += dt * 0.042 * windFactor * dirMult * distMult * t.fireIntensity * wetShield;
                  if (nb.heat >= 1.0) {
                    nb.state = 'burning';
                    nb.fireIntensity = 0.65;
                    nb.wetTimer = 0;
                    this._computeFireTreeColor(nb, col);
                    this._paintFireTree(nb, col);
                    colorDirty = true;
                  }
                }
              }
            }

            for (const struct of this.wildfireStructures) {
              const sd = Math.hypot(t.x - struct.x, t.z - struct.z);
              if (sd < 72) struct.threatened = true;
              if (sd < struct.radius + 11.5 && st.status === 'active') {
                struct.burning = true;
                st.status = 'lost';
                st.lostStructure = struct.name;
              }
            }
          }
        }
      }

      if (colorDirty && this._wfTreeCrownInst && this._wfTreeCrownInst.instanceColor) {
        this._wfTreeCrownInst.instanceColor.needsUpdate = true;
      }

      this._wfRecountAccum = (this._wfRecountAccum || 0) + dt;
      if (this._wfRecountAccum >= 0.35 || colorDirty) {
        this._wfRecountAccum = 0;
        this._recountWildfireStats();
      }

      if (window.HHFire && window.HHFire.on) return window.HHFire.update(this, dt, timeSec);

      const dummy = new THREE.Object3D();
      if (this._wfFlameOuterInst && this._wfFlameInnerInst) {
        let fIdx = 0;
        const maxF = 900;
        for (let i = 0; i < this.fireTrees.length && fIdx < maxF; i++) {
          const t = this.fireTrees[i];
          if (t.state !== 'burning') continue;
          const flick = 0.82 + Math.sin(timeSec * 11.5 + i * 2.1) * 0.22;
          const m = t.bunch[0];
          const s = m.s * (0.7 + 0.55 * t.fireIntensity) * flick;
          dummy.position.set(m.x, m.y + m.s * 2.4, m.z);
          dummy.rotation.set(w.dirZ * 0.28, timeSec * 1.4 + i, -w.dirX * 0.28);
          dummy.scale.set(s, s * (1.05 + Math.cos(timeSec * 9.3 + i) * 0.16), s);
          dummy.updateMatrix();
          this._wfFlameOuterInst.setMatrixAt(fIdx, dummy.matrix);
          dummy.scale.set(s * 0.68, s * 0.78, s * 0.68);
          dummy.updateMatrix();
          this._wfFlameInnerInst.setMatrixAt(fIdx, dummy.matrix);
          fIdx++;
        }
        for (const struct of this.wildfireStructures) {
          if (!struct.burning || fIdx >= maxF - 2) continue;
          for (let k = 0; k < 3 && fIdx < maxF; k++) {
            const ox = (k - 1) * 4.0;
            const flick = 1.25 + Math.sin(timeSec * 13 + k * 2.3) * 0.28;
            dummy.position.set(struct.x + ox, struct.y + 4.5, struct.z);
            dummy.rotation.set(w.dirZ * 0.3, timeSec * 1.6 + k, -w.dirX * 0.3);
            dummy.scale.set(2.2 * flick, 2.8 * flick, 2.2 * flick);
            dummy.updateMatrix();
            this._wfFlameOuterInst.setMatrixAt(fIdx, dummy.matrix);
            dummy.scale.set(1.5 * flick, 2.0 * flick, 1.5 * flick);
            dummy.updateMatrix();
            this._wfFlameInnerInst.setMatrixAt(fIdx, dummy.matrix);
            fIdx++;
          }
        }
        this._wfFlameOuterInst.count = fIdx;
        this._wfFlameInnerInst.count = fIdx;
        this._wfFlameOuterInst.instanceMatrix.needsUpdate = true;
        this._wfFlameInnerInst.instanceMatrix.needsUpdate = true;
      }

      if (this._wfSmokeInst && this._wfSmokeParticles) {
        let sIdx = 0;
        const windDriftSpeed = w.speedKt * 0.95;
        const sCol = new THREE.Color();
        for (let i = 0; i < this._wfSmokeParticles.length; i++) {
          const p = this._wfSmokeParticles[i];
          if (!p.active) continue;
          p.life += dt;
          if (p.life >= p.maxLife) {
            p.active = false;
            continue;
          }
          const frac = p.life / p.maxLife;
          p.x += w.dirX * windDriftSpeed * dt;
          p.z += w.dirZ * windDriftSpeed * dt;
          p.y += p.vy * (1 - frac * 0.45) * dt;
          const sc = p.size * (0.65 + frac * 1.85) * (1 - Math.max(0, (frac - 0.72) / 0.28));
          dummy.position.set(p.x, p.y, p.z);
          dummy.rotation.set(p.life * 0.4, p.life * 0.6, 0);
          dummy.scale.setScalar(Math.max(0.05, sc));
          dummy.updateMatrix();
          this._wfSmokeInst.setMatrixAt(sIdx, dummy.matrix);
          if (p.isSteam) {
            sCol.setHex(0xe0f2fe);
          } else {
            const g = 0.22 + frac * 0.24;
            sCol.setRGB(g + 0.04 * (1 - frac), g, g);
          }
          this._wfSmokeInst.setColorAt(sIdx, sCol);
          sIdx++;
        }
        this._wfSmokeInst.count = sIdx;
        this._wfSmokeInst.instanceMatrix.needsUpdate = true;
        if (this._wfSmokeInst.instanceColor) this._wfSmokeInst.instanceColor.needsUpdate = true;
      }
    }

    fellTree(tree, instant = false) {
      if (!tree || tree.harvested || tree.felled) return;
      tree.felled = true;

      // Save original matrix so Instant Replay can restore standing trees before their pickup moment!
      if (!tree._origMatrix) {
        const origMat = new THREE.Matrix4();
        this.orchardTrunkInst.getMatrixAt(tree.trunkIdx, origMat);
        tree._origMatrix = origMat;
      }

      // Hide standing instanced tree
      const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
      this.orchardTrunkInst.setMatrixAt(tree.trunkIdx, zeroMat);
      this.orchardTrunkInst.instanceMatrix.needsUpdate = true;
      tree.crownInst.setMatrixAt(tree.crownIdx, zeroMat);
      tree.crownInst.instanceMatrix.needsUpdate = true;
      if (this.orchardSnowInst) {
        this.orchardSnowInst.setMatrixAt(tree.trunkIdx, zeroMat);
        this.orchardSnowInst.instanceMatrix.needsUpdate = true;
      }

      // Leave fresh cut stump
      ensureSharedTreeAssets();
      if (!tree._stump) {
        const stump = new THREE.Mesh(
          new THREE.CylinderGeometry(0.2 * tree.type.scale, 0.28 * tree.type.scale, 0.55, 7),
          SHARED_BARK_MAT
        );
        stump.position.copy(tree.position);
        stump.position.y += 0.27;
        stump.castShadow = true;
        this.mapGroup.add(stump);
        this.stumps.push(stump);
        tree._stump = stump;
      }

      // Create cel-shaded fallen tree pivot anchored at the stump base so it tips sideways cleanly onto the ground!
      const fallPivot = new THREE.Group();
      const fallYaw = ((tree.trunkIdx * 1.618) % 1) * Math.PI * 2;
      fallPivot.position.set(tree.position.x, tree.position.y + 0.45, tree.position.z);
      fallPivot.rotation.y = fallYaw;

      const fallenMesh = createDetailedSpruceMesh(tree.type);
      const treeScale = Math.max(0.55, (tree.height || 8.0) / 10.5);
      fallenMesh.scale.setScalar(treeScale);
      fallPivot.add(fallenMesh);
      this.mapGroup.add(fallPivot);

      tree._fallenMesh = fallPivot;
      tree._fallYaw = fallYaw;

      if (instant) {
        fallPivot.rotation.z = Math.PI * 0.48;
        fallPivot.position.y = tree.position.y + 0.72;
      } else {
        if (!this.fallingTrees) this.fallingTrees = [];
        this.fallingTrees.push({
          tree,
          pivot: fallPivot,
          progress: 0,
          duration: 0.92,
          hitGround: false
        });
      }
    }

    setSingleActiveTree(targetTree) {
      if (!this.trees || !this.orchardTrunkInst) return;
      const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
      const touchedCrowns = new Set();
      for (let i = 0; i < this.trees.length; i++) {
        const tr = this.trees[i];
        if (!tr._origMatrix) {
          const om = new THREE.Matrix4();
          this.orchardTrunkInst.getMatrixAt(tr.trunkIdx, om);
          tr._origMatrix = om;
        }
        if (tr._fallenMesh) {
          this.mapGroup.remove(tr._fallenMesh);
          tr._fallenMesh = null;
        }
        const isTarget = Boolean(targetTree && tr.id === targetTree.id);
        const mat = isTarget ? tr._origMatrix : zeroMat;
        tr.harvested = !isTarget;
        tr.felled = false;
        this.orchardTrunkInst.setMatrixAt(tr.trunkIdx, mat);
        if (tr.crownInst) {
          tr.crownInst.setMatrixAt(tr.crownIdx, mat);
          touchedCrowns.add(tr.crownInst);
        }
        if (this.orchardSnowInst) {
          this.orchardSnowInst.setMatrixAt(tr.trunkIdx, mat);
        }
      }
      this.orchardTrunkInst.instanceMatrix.needsUpdate = true;
      for (const ci of touchedCrowns) ci.instanceMatrix.needsUpdate = true;
      if (this.orchardSnowInst) this.orchardSnowInst.instanceMatrix.needsUpdate = true;
      this.setTargetTree(targetTree || null);
    }

    harvestTree(tree) {
      if (tree.harvested) return null;
      tree.harvested = true;

      if (!tree._origMatrix) {
        const origMat = new THREE.Matrix4();
        this.orchardTrunkInst.getMatrixAt(tree.trunkIdx, origMat);
        tree._origMatrix = origMat;
      }

      // Remove fallen tree mesh from the ground when hooked & lifted
      if (tree._fallenMesh) {
        this.mapGroup.remove(tree._fallenMesh);
        tree._fallenMesh = null;
      }

      // Hide standing tree instance if it wasn't already felled
      if (!tree.felled) {
        const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
        this.orchardTrunkInst.setMatrixAt(tree.trunkIdx, zeroMat);
        this.orchardTrunkInst.instanceMatrix.needsUpdate = true;
        tree.crownInst.setMatrixAt(tree.crownIdx, zeroMat);
        tree.crownInst.instanceMatrix.needsUpdate = true;
        if (this.orchardSnowInst) {
          this.orchardSnowInst.setMatrixAt(tree.trunkIdx, zeroMat);
          this.orchardSnowInst.instanceMatrix.needsUpdate = true;
        }
      }

      ensureSharedTreeAssets();
      if (!tree._stump) {
        const stump = new THREE.Mesh(
          new THREE.CylinderGeometry(0.2 * tree.type.scale, 0.28 * tree.type.scale, 0.55, 7),
          SHARED_BARK_MAT
        );
        stump.position.copy(tree.position);
        stump.position.y += 0.27;
        stump.castShadow = true;
        this.mapGroup.add(stump);
        this.stumps.push(stump);
        tree._stump = stump;
      }
      this.harvestHistory.push(tree);

      this.spawnBurst(
        new THREE.Vector3(tree.position.x, tree.position.y + 3.0, tree.position.z),
        0x4ade80,
        20
      );

      const slungMesh = createDetailedSpruceMesh(tree.type);
      slungMesh.scale.setScalar(0.56);
      return slungMesh;
    }

    createSlungTreeMesh(typeKey = 'spruce') {
      const typeDef = TREE_TYPES[typeKey] || TREE_TYPES.spruce;
      const m = createDetailedSpruceMesh(typeDef);
      m.scale.setScalar(0.56);
      return m;
    }

    clearDeliveredVisuals() {
      if (this._trailerEmptyTimer) {
        clearTimeout(this._trailerEmptyTimer);
        this._trailerEmptyTimer = null;
      }
      if (this.deliveredStackGroup) {
        while (this.deliveredStackGroup.children.length > 0) {
          this.deliveredStackGroup.remove(this.deliveredStackGroup.children[0]);
        }
      }
      this.deliveredCount = 0;
    }

    addDeliveredVisual(typeDef) {
      const MAX_TRAILER_TREES = 30; // 2 cols x 5 rows x 3 layers (fits strictly inside 2.8m x 12.9m steel bed)
      if (this.deliveredCount >= MAX_TRAILER_TREES) {
        this.clearDeliveredVisuals();
      }
      const mini = createDetailedSpruceMesh(typeDef || TREE_TYPES.spruce);
      const s = 0.32; // length ~2.27m along Z, max bough radius ~0.69m
      mini.scale.setScalar(s);
      const col = this.deliveredCount % 2;
      const row = Math.floor(this.deliveredCount / 2) % 5;
      const layer = Math.floor(this.deliveredCount / 10);
      const x = (col - 0.5) * 1.18; // +-0.59m (+0.69m radius = +-1.28m, strictly inside +-1.40m steel walls)
      const y = 0.42 + layer * 0.58; // rests cleanly on bed floor & stacks up to top rail
      const rowCenterZ = (row - 2) * 2.45; // -4.90..+4.90m
      const z = rowCenterZ - 1.136; // centered so ends stay within +-6.04m (strictly inside +-6.48m tailgate/bulkhead)
      mini.position.set(x, y, z);
      mini.rotation.set(Math.PI / 2, 0, 0); // lay lengthwise along the trailer bed (+Z)
      this.deliveredStackGroup.add(mini);
      this.deliveredCount++;

      // Auto-empty the trailer once it reaches a full load (30 trees)
      if (this.deliveredCount >= MAX_TRAILER_TREES) {
        if (this._trailerEmptyTimer) clearTimeout(this._trailerEmptyTimer);
        this._trailerEmptyTimer = setTimeout(() => {
          this._trailerEmptyTimer = null;
          this.clearDeliveredVisuals();
          if (this.spawnBurst) {
            this.spawnBurst(new THREE.Vector3(TRUCK_DROP_POS.x, 3.2, TRUCK_DROP_POS.z), 0x4ade80, 22);
          }
        }, 1500);
      }
    }

    setReplayHarvestCount(count) {
      if (this._replayHarvestCount === count) return;
      this._replayHarvestCount = count;
      const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
      let dirtyTrunk = false;
      const dirtyCrowns = new Set();
      for (let i = 0; i < this.harvestHistory.length; i++) {
        const tr = this.harvestHistory[i];
        const isCut = i < count;
        const mat = isCut ? zeroMat : tr._origMatrix;
        if (mat && this.orchardTrunkInst && tr.crownInst) {
          this.orchardTrunkInst.setMatrixAt(tr.trunkIdx, mat);
          tr.crownInst.setMatrixAt(tr.crownIdx, mat);
          if (this.orchardSnowInst) this.orchardSnowInst.setMatrixAt(tr.trunkIdx, mat);
          dirtyTrunk = true;
          dirtyCrowns.add(tr.crownInst);
        }
        if (tr._stump) tr._stump.visible = isCut;
      }
      if (dirtyTrunk && this.orchardTrunkInst) this.orchardTrunkInst.instanceMatrix.needsUpdate = true;
      if (dirtyTrunk && this.orchardSnowInst) this.orchardSnowInst.instanceMatrix.needsUpdate = true;
      dirtyCrowns.forEach((c) => {
        c.instanceMatrix.needsUpdate = true;
      });
    }

    _buildTargetMarkers() {
      const group = new THREE.Group();
      // High-contrast dark backing ring so the neon-green pickup circle pops unmistakably even on bright white snow!
      const backingRing = new THREE.Mesh(
        new THREE.RingGeometry(3.05, 4.55, 36),
        new THREE.MeshBasicMaterial({
          color: 0x052e16,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.84,
          depthWrite: false
        })
      );
      backingRing.rotation.x = -Math.PI / 2;
      backingRing.position.y = 0.28;
      group.add(backingRing);

      // Bold bright HUD-green primary pickup circle around the fallen tree
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(3.28, 4.32, 36),
        new THREE.MeshBasicMaterial({
          color: 0x22ff66,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.96,
          depthWrite: false
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.34;
      group.add(ring);

      // Subtle inner neon-green ground glow disc
      const innerGlow = new THREE.Mesh(
        new THREE.RingGeometry(1.1, 3.28, 32),
        new THREE.MeshBasicMaterial({
          color: 0x22ff66,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.16,
          depthWrite: false
        })
      );
      innerGlow.rotation.x = -Math.PI / 2;
      innerGlow.position.y = 0.31;
      group.add(innerGlow);

      // Keep a hidden dummy diamond ref for compatibility (visual diamond + "TGT" is now rendered as a crisp 2D HUD marker!)
      const diamond = new THREE.Object3D();
      diamond.visible = false;
      group.add(diamond);

      group.visible = false;
      this.targetRing = group;
      this.targetDiamond = diamond;
      this.scene.add(group);

      // Concentric accuracy target rings around the 18-wheeler open-top dump trailer!
      const truckMarker = new THREE.Group();
      truckMarker.position.copy(TRUCK_DROP_POS);

      // 1. Bullseye ring right around the truck bed (best score!)
      const bullseyeRing = new THREE.Mesh(
        new THREE.RingGeometry(DROP_RINGS.bullseye - 0.45, DROP_RINGS.bullseye, 32),
        new THREE.MeshBasicMaterial({
          color: 0x4ade80,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85
        })
      );
      bullseyeRing.rotation.x = -Math.PI / 2;
      bullseyeRing.position.y = 0.22;
      truckMarker.add(bullseyeRing);

      // 2. Inner ring just beside the truck (good score)
      const innerRing = new THREE.Mesh(
        new THREE.RingGeometry(DROP_RINGS.inner - 0.45, DROP_RINGS.inner, 40),
        new THREE.MeshBasicMaterial({
          color: 0xfacc15,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.72
        })
      );
      innerRing.rotation.x = -Math.PI / 2;
      innerRing.position.y = 0.2;
      truckMarker.add(innerRing);

      // 3. Outer ring further away (low score; outside this circle = 0 pts!)
      const outerRing = new THREE.Mesh(
        new THREE.RingGeometry(DROP_RINGS.outer - 0.5, DROP_RINGS.outer, 48),
        new THREE.MeshBasicMaterial({
          color: 0xf97316,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.6
        })
      );
      outerRing.rotation.x = -Math.PI / 2;
      outerRing.position.y = 0.18;
      truckMarker.add(outerRing);

      // Vertical golden beacon beam when carrying a tree back to the truck
      const truckBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(1.0, 2.4, 36, 12, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      truckBeam.position.y = 18;
      truckBeam.visible = false;
      truckMarker.add(truckBeam);

      this.truckRings = [bullseyeRing, innerRing, outerRing];
      this.truckBeam = truckBeam;
      this.truckTargetGroup = truckMarker;
      this.scene.add(truckMarker);
    }

    setTargetTree(tree) {
      if (!this.targetRing) return;
      if (!tree) {
        this.targetRing.visible = false;
        return;
      }
      this.targetRing.visible = true;
      this.targetRing.position.set(tree.position.x, tree.position.y, tree.position.z);
      const t = performance.now() * 0.005;
      const pulse = 1 + Math.sin(t) * 0.09;
      this.targetRing.children[0].scale.setScalar(pulse);
      this.targetRing.children[1].scale.setScalar(pulse);
    }

    setTruckTargetVisible(visible) {
      if (this.truckBeam) {
        this.truckBeam.visible = visible;
      }
      if (this.truckRings) {
        const mult = visible ? 1.0 : 0.35;
        this.truckRings[0].material.opacity = 0.85 * mult;
        this.truckRings[1].material.opacity = 0.72 * mult;
        this.truckRings[2].material.opacity = 0.6 * mult;
      }
    }

    _buildRanchAndBuildings() {
      ensureArchitecturalTextures();
      const bGroup = new THREE.Group();
      this.chimneyPositions = [];

      // Procedural weathered cedar plank siding texture
      const woodCanv = document.createElement('canvas');
      woodCanv.width = 256;
      woodCanv.height = 256;
      const wCtx = woodCanv.getContext('2d');
      wCtx.fillStyle = '#8b5e3c';
      wCtx.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 16) {
        wCtx.fillStyle = y % 32 === 0 ? 'rgba(42,24,12,0.24)' : 'rgba(185,138,96,0.16)';
        wCtx.fillRect(0, y, 256, 15);
        wCtx.fillStyle = 'rgba(28,16,8,0.48)';
        wCtx.fillRect(0, y + 15, 256, 1.5);
      }
      const cedarTex = new THREE.CanvasTexture(woodCanv);
      cedarTex.wrapS = THREE.RepeatWrapping;
      cedarTex.wrapT = THREE.RepeatWrapping;
      cedarTex.repeat.set(3, 2);
      cedarTex.encoding = THREE.sRGBEncoding;

      const cedarMat = new THREE.MeshStandardMaterial({ map: cedarTex, roughness: 0.88 });
      const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x4b2e1b, roughness: 0.90 });
      const metalGreenRoof = new THREE.MeshStandardMaterial({ map: window._hhMetalRoofTex, color: 0x3b5c47, roughness: 0.52, metalness: 0.35 });
      const galvRoofMat = new THREE.MeshStandardMaterial({ map: window._hhMetalRoofTex, color: 0xb0bcc8, roughness: 0.45, metalness: 0.55 });
      const siloMetalMat = new THREE.MeshStandardMaterial({ map: window._hhSiloMetalTex, color: 0xd4dde6, roughness: 0.44, metalness: 0.62 });
      const galvMetal = new THREE.MeshStandardMaterial({ color: 0x9aa4ae, roughness: 0.42, metalness: 0.72 });
      const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.50, metalness: 0.65 });
      const fieldStoneMat = new THREE.MeshStandardMaterial({ map: window._hhRanchStoneTex, color: 0xe6dbc8, roughness: 0.94 });
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0x64625e, roughness: 0.95 });
      const whiteTrim = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 });
      const shutterGreen = new THREE.MeshStandardMaterial({ color: 0x264632, roughness: 0.78 });
      const barnStripeMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.72 });
      const warmWindow = new THREE.MeshBasicMaterial({ color: 0xffd888 });
      const lumberMat = new THREE.MeshStandardMaterial({ color: 0xd4a46a, roughness: 0.84 });

      // 1. Handcrafted Corrugated Galvanized Grain Silo (x=22.5, z=-64) w/ fieldstone plinth, tension hoops, red band, caged safety ladder, blower pipe & finial!
      const siloG = new THREE.Group();
      const siloY = getTerrainHeight(22.5, -64);
      siloG.position.set(22.5, siloY, -64);
      const siloBase = new THREE.Mesh(new THREE.CylinderGeometry(3.32, 3.55, 1.65, 16), fieldStoneMat);
      siloBase.position.y = 0.65;
      siloBase.receiveShadow = true;
      const siloBody = new THREE.Mesh(new THREE.CylinderGeometry(3.15, 3.15, 11.5, 18), siloMetalMat);
      siloBody.position.y = 7.0;
      siloBody.castShadow = true;
      siloBody.receiveShadow = true;
      const siloStripe = new THREE.Mesh(new THREE.CylinderGeometry(3.19, 3.19, 1.05, 18), barnStripeMat);
      siloStripe.position.y = 11.45;
      const siloDome = new THREE.Mesh(new THREE.SphereGeometry(3.18, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), galvMetal);
      siloDome.position.y = 12.75;
      siloDome.castShadow = true;
      const siloFinial = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.85, 8), ironMat);
      siloFinial.position.y = 16.25;
      [2.8, 5.2, 7.6, 10.0, 12.3].forEach((ry) => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(3.21, 0.06, 6, 20), ironMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = ry;
        siloG.add(ring);
      });
      const chute = new THREE.Mesh(new THREE.BoxGeometry(0.95, 11.2, 0.88), galvMetal);
      chute.position.set(-3.3, 6.8, 0);
      // Caged safety ladder beside unloading chute + vertical steel blower fill-pipe
      [-0.22, 0.22].forEach((lz) => {
        const lRail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 11.6, 6), ironMat);
        lRail.position.set(-3.88, 6.8, lz);
        siloG.add(lRail);
      });
      for (let cy = 3.2; cy <= 11.8; cy += 1.65) {
        const cage = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.03, 6, 12, Math.PI), ironMat);
        cage.rotation.x = Math.PI / 2;
        cage.rotation.z = Math.PI / 2;
        cage.position.set(-3.95, cy, 0);
        siloG.add(cage);
      }
      const fillPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 13.4, 8), ironMat);
      fillPipe.position.set(0, 7.2, 3.35);
      siloG.add(siloBase, siloBody, siloStripe, siloDome, siloFinial, chute, fillPipe);
      bGroup.add(siloG);

      // 2. Handcrafted Two-Story Pacific NW Timber Farmhouse (x=12, z=-82) w/ fieldstone skirt, standing-seam metal roof, 2 roof dormers, shuttered mullioned windows & porch railings!
      const buildHouse = (hx, hz, yaw, scale = 1.0, isCabin = false) => {
        const hg = new THREE.Group();
        const hy = getTerrainHeight(hx, hz) - 0.35;
        hg.position.set(hx, hy, hz);
        hg.rotation.y = yaw;
        hg.scale.setScalar(scale);

        const addHomeWindow = (parent, wx, wy, wz, wW, wH, rotYWin = 0, withShutters = true) => {
          const wg = new THREE.Group();
          wg.position.set(wx, wy, wz);
          wg.rotation.y = rotYWin;
          const frame = new THREE.Mesh(new THREE.BoxGeometry(wW + 0.22, wH + 0.22, 0.14), whiteTrim);
          const pane = new THREE.Mesh(new THREE.BoxGeometry(wW, wH, 0.18), warmWindow);
          const mv = new THREE.Mesh(new THREE.BoxGeometry(0.07, wH + 0.04, 0.22), whiteTrim);
          const mh = new THREE.Mesh(new THREE.BoxGeometry(wW + 0.04, 0.07, 0.22), whiteTrim);
          const sill = new THREE.Mesh(new THREE.BoxGeometry(wW + 0.34, 0.12, 0.24), whiteTrim);
          sill.position.y = -(wH * 0.5 + 0.12);
          wg.add(frame, pane, mv, mh, sill);
          if (withShutters) {
            [-1, 1].forEach((s) => {
              const sh = new THREE.Mesh(new THREE.BoxGeometry(0.36, wH + 0.12, 0.08), shutterGreen);
              sh.position.set(s * (wW * 0.5 + 0.28), 0, 0.05);
              wg.add(sh);
            });
          }
          parent.add(wg);
        };

        const found = new THREE.Mesh(new THREE.BoxGeometry(11.6, 2.8, 12.2), fieldStoneMat);
        found.position.set(0, 0.2, 1.35);
        found.receiveShadow = true;
        const step1 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.28, 1.05), fieldStoneMat);
        step1.position.set(0, 1.15, 7.25);
        const step2 = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.28, 0.95), fieldStoneMat);
        step2.position.set(0, 0.85, 7.80);
        const body = new THREE.Mesh(new THREE.BoxGeometry(11.0, isCabin ? 4.4 : 6.2, 8.6), cedarMat);
        body.position.y = isCabin ? 3.8 : 4.7;
        body.castShadow = true;
        body.receiveShadow = true;
        hg.add(found, step1, step2, body);

        // White architectural corner pilasters & mid-story trim belt
        const bH = isCabin ? 4.4 : 6.2;
        const bY = isCabin ? 3.8 : 4.7;
        [-5.52, 5.52].forEach((cx) => {
          [-4.32, 4.32].forEach((cz) => {
            const ct = new THREE.Mesh(new THREE.BoxGeometry(0.24, bH, 0.24), whiteTrim);
            ct.position.set(cx, bY, cz);
            hg.add(ct);
          });
        });
        if (!isCabin) {
          const midBelt = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.18, 8.8), whiteTrim);
          midBelt.position.set(0, 4.75, 0);
          hg.add(midBelt);
        }

        // Standing-seam forest-green metal gable roof + white ridge cap + exact triangular gables + 2 front roof dormers!
        const roofY = isCabin ? 6.9 : 8.85;
        [-1, 1].forEach((s) => {
          const rSlope = new THREE.Mesh(new THREE.BoxGeometry(12.3, 0.24, 5.95), metalGreenRoof);
          rSlope.position.set(0, roofY, s * 2.42);
          rSlope.rotation.x = s * 0.56;
          rSlope.castShadow = true;
          rSlope.receiveShadow = true;
          hg.add(rSlope);
        });
        const hRidge = new THREE.Mesh(new THREE.BoxGeometry(12.4, 0.24, 0.34), whiteTrim);
        hRidge.position.set(0, roofY + 1.48, 0);
        hg.add(hRidge);

        const hGabShape = new THREE.Shape();
        hGabShape.moveTo(-4.3, 0);
        hGabShape.lineTo(0, 2.75);
        hGabShape.lineTo(4.3, 0);
        hGabShape.closePath();
        const hGabGeo = new THREE.ShapeGeometry(hGabShape);
        [-5.51, 5.51].forEach((gx) => {
          const gb = new THREE.Mesh(hGabGeo, cedarMat);
          gb.rotation.y = gx > 0 ? Math.PI / 2 : -Math.PI / 2;
          gb.position.set(gx, isCabin ? 6.0 : 7.8, 0);
          hg.add(gb);
        });

        // Twin Front Roof Dormers (adds signature handcrafted storybook silhouette!)
        if (!isCabin) {
          [-2.75, 2.75].forEach((dx) => {
            const dg = new THREE.Group();
            dg.position.set(dx, 7.95, 2.35);
            const dBox = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.55, 2.2), cedarMat);
            dBox.position.set(0, 0.78, 0);
            dBox.castShadow = true;
            dg.add(dBox);
            [-1, 1].forEach((s) => {
              const dr = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.14, 2.65), metalGreenRoof);
              dr.position.set(s * 0.62, 1.82, 0.12);
              dr.rotation.z = -s * 0.58;
              dr.castShadow = true;
              dg.add(dr);
            });
            addHomeWindow(dg, 0, 0.85, 1.13, 0.92, 0.95, 0, false);
            hg.add(dg);
          });
        }

        // Covered Front Porch with standing-seam roof, white turned posts, balustrade railings, knee braces & hanging lantern!
        const porch = new THREE.Mesh(new THREE.BoxGeometry(11.3, 0.34, 2.95), darkWoodMat);
        porch.position.set(0, 1.5, 5.55);
        const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(11.7, 0.18, 3.35), metalGreenRoof);
        porchRoof.position.set(0, 4.42, 5.65);
        porchRoof.rotation.x = 0.20;
        porchRoof.castShadow = true;
        const porchBeam = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.22, 0.22), whiteTrim);
        porchBeam.position.set(0, 4.02, 6.78);
        hg.add(porch, porchRoof, porchBeam);
        [-4.9, -1.65, 1.65, 4.9].forEach((px) => {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.65, 0.22), whiteTrim);
          post.position.set(px, 2.85, 6.78);
          post.castShadow = true;
          hg.add(post);
        });
        [-3.28, 3.28].forEach((rx) => {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 0.12), whiteTrim);
          rail.position.set(rx, 2.48, 6.78);
          hg.add(rail);
          for (let bx = -1.2; bx <= 1.2; bx += 0.48) {
            const sp = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.82, 0.07), whiteTrim);
            sp.position.set(rx + bx, 2.02, 6.78);
            hg.add(sp);
          }
        });
        const pLantern = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), warmWindow);
        pLantern.position.set(0, 3.92, 5.45);
        hg.add(pLantern);

        const winRows = isCabin ? [3.4] : [3.4, 6.15];
        winRows.forEach((wy) => {
          [-3.4, 0, 3.4].forEach((wx) => {
            if (wy < 4 && wx === 0) return;
            addHomeWindow(hg, wx, wy, 4.32, 1.28, 1.24, 0, true);
            addHomeWindow(hg, wx, wy, -4.32, 1.28, 1.24, Math.PI, true);
          });
          [-5.52, 5.52].forEach((sx) => {
            [-1.85, 1.85].forEach((sz) => {
              addHomeWindow(hg, sx, wy, sz, 1.22, 1.20, sx > 0 ? Math.PI / 2 : -Math.PI / 2, true);
            });
          });
        });

        const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.68, 2.55, 0.16), whiteTrim);
        doorFrame.position.set(0, 2.92, 4.32);
        const door = new THREE.Mesh(new THREE.BoxGeometry(1.38, 2.38, 0.20), shutterGreen);
        door.position.set(0, 2.88, 4.34);
        const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.85, 0.23), warmWindow);
        doorGlass.position.set(0, 3.45, 4.35);
        hg.add(doorFrame, door, doorGlass);

        // Tapered Fieldstone Chimney w/ Stepped Stone Cap & Flue Pot!
        const chimH = isCabin ? 8.8 : 10.8;
        const chim = new THREE.Mesh(new THREE.BoxGeometry(1.42, chimH, 1.42), fieldStoneMat);
        chim.position.set(4.1, chimH * 0.5 + 0.5, -1.6);
        chim.castShadow = true;
        const chimCap = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.24, 1.72), stoneMat);
        chimCap.position.set(4.1, chimH + 0.55, -1.6);
        const chimPot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.42, 8), barnStripeMat);
        chimPot.position.set(4.1, chimH + 0.85, -1.6);
        hg.add(chim, chimCap, chimPot);

        bGroup.add(hg);
        const flueLocal = new THREE.Vector3(4.1 * scale, (chimH + 0.9) * scale, -1.6 * scale);
        flueLocal.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
        this.chimneyPositions.push(new THREE.Vector3(hx + flueLocal.x, hy + flueLocal.y, hz + flueLocal.z));
      };

      buildHouse(12, -82, -Math.PI * 0.5, 1.0, false);

      // 3. Handcrafted Open-Bay Timber Sawmill & Equipment Shed (x=30, z=-48) w/ fieldstone pier footings, standing-seam
      // roof, exposed rafters, diagonal timber knee braces, back workshop wall, circular saw bench, banded lumber & shop lamps!
      const shedG = new THREE.Group();
      const shedY = getTerrainHeight(30, -48);
      shedG.position.set(30, shedY, -48);
      shedG.rotation.y = -0.25;
      const shedSlab = new THREE.Mesh(new THREE.BoxGeometry(11.8, 1.6, 7.5), fieldStoneMat);
      shedSlab.position.y = -0.48;
      shedSlab.receiveShadow = true;
      const shedRoof = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.24, 8.4), galvRoofMat);
      shedRoof.position.set(0, 4.55, 0);
      shedRoof.rotation.x = -0.14;
      shedRoof.castShadow = true;
      shedRoof.receiveShadow = true;
      // Timber back workshop wall (keeps open-bay view on front & sides while adding rich architecture!)
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(10.6, 3.85, 0.24), cedarMat);
      backWall.position.set(0, 2.2, -3.22);
      backWall.castShadow = true;
      backWall.receiveShadow = true;
      shedG.add(shedSlab, shedRoof, backWall);

      // Heavy timber posts seated on fieldstone pier footings + diagonal knee braces + exposed rafters!
      [-5.2, 0, 5.2].forEach((px) => {
        [-3.2, 3.2].forEach((pz) => {
          const postH = 4.55 + Math.tan(0.14) * pz - 0.12;
          const pier = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.65, 0.56), fieldStoneMat);
          pier.position.set(px, 0.48, pz);
          const p = new THREE.Mesh(new THREE.BoxGeometry(0.28, postH, 0.28), darkWoodMat);
          p.position.set(px, postH * 0.5, pz);
          p.castShadow = true;
          shedG.add(pier, p);
          if (pz > 0) {
            [-1, 1].forEach((bs) => {
              if ((px < -4 && bs < 0) || (px > 4 && bs > 0)) return;
              const kb = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.05, 0.16), darkWoodMat);
              kb.position.set(px + bs * 0.42, postH - 0.45, pz);
              kb.rotation.z = -bs * 0.78;
              shedG.add(kb);
            });
          }
        });
        // Exposed sloped rafter beam tying front & back posts under the corrugated roof
        const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 7.6), darkWoodMat);
        rafter.position.set(px, 4.35, 0);
        rafter.rotation.x = -0.14;
        shedG.add(rafter);
      });
      // Front header beam + 2 warm hanging industrial shop pendant lamps!
      const frontHeader = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.28, 0.26), darkWoodMat);
      frontHeader.position.set(0, 4.78, 3.2);
      shedG.add(frontHeader);
      [-2.6, 2.6].forEach((lx) => {
        const shade = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.22, 10), ironMat);
        shade.position.set(lx, 4.08, 0.6);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), warmWindow);
        bulb.position.set(lx, 3.94, 0.6);
        shedG.add(shade, bulb);
      });

      // Vintage Circular Sawmill Bench (steel track frame + circular saw blade housing + log carriage!)
      const sawTable = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.22, 1.45), ironMat);
      sawTable.position.set(-2.5, 1.15, -1.2);
      sawTable.castShadow = true;
      const sawBlade = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.04, 16), galvMetal);
      sawBlade.rotation.x = Math.PI / 2;
      sawBlade.position.set(-2.5, 1.38, -1.2);
      const sawHood = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.55, 0.35), barnStripeMat);
      sawHood.position.set(-2.5, 1.62, -1.2);
      shedG.add(sawTable, sawBlade, sawHood);
      [-4.1, -0.9].forEach((lx) => {
        [-1.75, -0.65].forEach((lz) => {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.85, 0.14), ironMat);
          leg.position.set(lx, 0.72, lz);
          shedG.add(leg);
        });
      });

      // Banded kiln-dried lumber stacks with dark spacer stickers & strapping!
      [[-2.8, 0.82, 1.25], [2.4, 0.82, -0.45], [2.4, 1.78, -0.45]].forEach(([lx, ly, lz]) => {
        const stack = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.76, 1.78), lumberMat);
        stack.position.set(lx, ly, lz);
        stack.castShadow = true;
        shedG.add(stack);
        [-1.1, 1.1].forEach((bx) => {
          const strap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.80, 1.82), ironMat);
          strap.position.set(lx + bx, ly, lz);
          shedG.add(strap);
        });
      });
      bGroup.add(shedG);
      // Exact 1:1 Home Silo (22.5, -64 — fixed 10.3m offset!), Farmhouse OBB+Porch+Chimney, & Rotated Sawmill Shed OBB
      this.obstacles.push(
        { shape: 'cyl', name: 'Home Grain Silo', x: 22.5, z: -64, radius: 3.3, height: 15.95 },
        { shape: 'box', name: 'Home Farmhouse', x: 12, z: -82, halfW: 5.7, halfD: 4.5, rotY: -Math.PI * 0.5, height: 9.9, radius: 7.26 },
        { shape: 'box', name: 'Home Farmhouse Porch', x: 6.4, z: -82, halfW: 5.7, halfD: 1.55, rotY: -Math.PI * 0.5, height: 4.5, radius: 5.9 },
        { shape: 'cyl', name: 'Home Farmhouse Chimney', x: 13.6, z: -77.9, radius: 0.85, height: 11.0 },
        { shape: 'box', name: 'Home Sawmill Shed', x: 30, z: -48, halfW: 6.2, halfD: 4.1, rotY: -0.25, height: 5.25, radius: 7.43 }
      );

      bGroup.userData._hhStatic = true;
      this.scene.add(bGroup);
    }

    getAllBuildingObstacles() {
      return (this.obstacles || []).concat(this.mapObstacles || []);
    }

    _loadCrewModels() {
      if (CREW_GLB_CACHE.male && CREW_GLB_CACHE.female) {
        return Promise.resolve(CREW_GLB_CACHE);
      }
      if (typeof THREE.GLTFLoader === 'undefined') {
        return Promise.resolve(CREW_GLB_CACHE);
      }
      const loader = new THREE.GLTFLoader();
      const loadWorker = (url, key) =>
        new Promise((resolve) => {
          loader.load(
            url,
            (gltf) => {
              CREW_GLB_CACHE[key] = {
                scene: gltf.scene,
                animations: gltf.animations || []
              };
              console.log(`[CrewGLB] Loaded rigged ${key} worker (${(gltf.animations || []).length} clips)`);
              resolve(CREW_GLB_CACHE[key]);
            },
            undefined,
            (err) => {
              console.warn(`[CrewGLB] Load error (${key}):`, err);
              resolve(null);
            }
          );
        });
      return Promise.all([
        loadWorker('assets/crew/worker_male.glb?v=2', 'male'),
        loadWorker('assets/crew/worker_female.glb?v=2', 'female')
      ]).then(() => CREW_GLB_CACHE);
    }

    _loadCrewUtv() {
      if (window.HHCrew) return Promise.resolve([]); // js/crew.js builds the vehicles, nothing to download
      if (this.crewUtvVariants && this.crewUtvVariants.length > 0) {
        return Promise.resolve(this.crewUtvVariants);
      }
      if (typeof THREE.GLTFLoader === 'undefined') {
        return Promise.resolve([]);
      }
      const loader = new THREE.GLTFLoader();
      const loadOne = (url, label) =>
        new Promise((resolve) => {
          if (typeof url === 'string' && url.startsWith('data:')) {
            try {
              const comma = url.indexOf(',');
              const bin = atob(comma >= 0 ? url.slice(comma + 1) : url);
              const bytes = new Uint8Array(bin.length);
              for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
              loader.parse(
                bytes.buffer,
                '',
                (gltf) => {
                  console.log(`[CrewUTV] Loaded cel-shaded ${label}`);
                  resolve(gltf.scene);
                },
                (err) => {
                  console.warn(`[CrewUTV] Parse error (${label}):`, err);
                  resolve(null);
                }
              );
            } catch (err) {
              console.warn(`[CrewUTV] Base64 error (${label}):`, err);
              resolve(null);
            }
            return;
          }
          loader.load(
            url,
            (gltf) => {
              console.log(`[CrewUTV] Loaded cel-shaded ${label}`);
              resolve(gltf.scene);
            },
            undefined,
            (err) => {
              console.warn(`[CrewUTV] Load error (${label}):`, err);
              resolve(null);
            }
          );
        });

      const rzrUrl = window.__UTV_RZR_GLB_URL || 'assets/utv_rzr.glb';
      const rangerUrl = window.__UTV_RANGER_GLB_URL || 'assets/utv_ranger.glb';
      return Promise.all([
        loadOne(rzrUrl, 'Polaris RZR XP Turbo S'),
        loadOne(rangerUrl, 'Polaris Ranger Diesel Crew')
      ]).then((res) => {
        this.crewUtvVariants = res.filter(Boolean);
        this.crewUtvScene = this.crewUtvVariants[0] || null;
        return this.crewUtvVariants;
      });
    }

    createSupplyCrateMesh() {
      const gradTex = getCelGradientTex();
      const g = new THREE.Group();
      const woodMat = new THREE.MeshToonMaterial({ color: 0xb47b47, gradientMap: gradTex });
      const trimMat = new THREE.MeshToonMaterial({ color: 0x784822, gradientMap: gradTex });
      const strapMat = new THREE.MeshToonMaterial({ color: 0xf97316, gradientMap: gradTex });
      const whiteMat = new THREE.MeshToonMaterial({ color: 0xf8fafc, gradientMap: gradTex });
      const redMat = new THREE.MeshToonMaterial({ color: 0xdc2626, gradientMap: gradTex });

      const box = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.45, 1.75), woodMat);
      box.castShadow = true;
      box.receiveShadow = true;
      g.add(box);

      // Corner frame slats & bright orange cargo lifting straps
      const topCap = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.14, 1.86), trimMat);
      topCap.position.y = 0.7;
      const botCap = topCap.clone();
      botCap.position.y = -0.7;
      const strapA = new THREE.Mesh(new THREE.BoxGeometry(1.88, 1.54, 0.18), strapMat);
      const strapB = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.54, 1.88), strapMat);
      g.add(topCap, botCap, strapA, strapB);

      // White badge + red emergency supply cross on top & sides
      const badge = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.04, 0.72), whiteMat);
      badge.position.y = 0.78;
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.16), redMat);
      c1.position.y = 0.79;
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.46), redMat);
      c2.position.y = 0.79;
      g.add(badge, c1, c2);
      return g;
    }

    clearCropDusting() {
      // Restore original natural farm colors on any 3D crop rows tinted during Crop Dusting!
      if (this._farmCropData && this.cropDustFields && this.cropDustFields.length > 0) {
        const { cornInst, cornOrigCols, soyInst, soyOrigCols } = this._farmCropData;
        let dirtyCorn = false;
        let dirtySoy = false;
        for (const field of this.cropDustFields) {
          for (const seg of (field.rowSegs || [])) {
            if (seg.isCorn && cornInst && cornOrigCols[seg.instIdx]) {
              cornInst.setColorAt(seg.instIdx, cornOrigCols[seg.instIdx]);
              dirtyCorn = true;
            } else if (!seg.isCorn && soyInst && soyOrigCols[seg.instIdx]) {
              soyInst.setColorAt(seg.instIdx, soyOrigCols[seg.instIdx]);
              dirtySoy = true;
            }
          }
        }
        if (dirtyCorn && cornInst && cornInst.instanceColor) cornInst.instanceColor.needsUpdate = true;
        if (dirtySoy && soyInst && soyInst.instanceColor) soyInst.instanceColor.needsUpdate = true;
      }
      if (this.cropDustGroup) {
        this.cropDustGroup.traverse((obj) => {
          if (obj.geometry) { try { obj.geometry.dispose(); } catch (_) {} }
          if (obj.material) {
            if (Array.isArray(obj.material)) obj.material.forEach((m) => { try { m.dispose(); } catch (_) {} });
            else { try { obj.material.dispose(); } catch (_) {} }
          }
        });
        if (this.cropDustGroup.parent) this.cropDustGroup.parent.remove(this.cropDustGroup);
        this.cropDustGroup = null;
      }
      this.cropDustFields = [];
      this.cropDustTotalCells = 0;
      this.cropDustSprayedCells = 0;
    }

    startCropDusting(opts = {}) {
      this.clearCropDusting();
      const targetFieldCount = opts.fieldCount || 6;
      const allFields = (MAP_STATE && Array.isArray(MAP_STATE.farmFields)) ? MAP_STATE.farmFields : [];
      const refX = FUEL_TRUCK_POS.x;
      const refZ = FUEL_TRUCK_POS.z;

      // Build (gx, gz) grid lookup to find 2 separate 3-in-a-row groups in different areas of the valley!
      const valid = allFields
        .map((f, fi) => ({ f, fi }))
        .filter(({ f }) => !f.cut && (f.maxX - f.minX) >= 45 && (f.maxZ - f.minZ) >= 45);
      const gridMap = new Map();
      for (const item of valid) {
        gridMap.set(`${item.f.gx},${item.f.gz}`, item);
      }

      const runsOf3 = [];
      for (const item of valid) {
        const { gx, gz } = item.f;
        // Horizontal 3-in-a-row (gx, gx+1, gx+2)
        const h1 = gridMap.get(`${gx + 1},${gz}`);
        const h2 = gridMap.get(`${gx + 2},${gz}`);
        if (h1 && h2) {
          const cx = (item.f.cx + h1.f.cx + h2.f.cx) / 3;
          const cz = (item.f.cz + h1.f.cz + h2.f.cz) / 3;
          runsOf3.push({ items: [item, h1, h2], cx, cz, dist: Math.hypot(cx - refX, cz - refZ) });
        }
        // Vertical 3-in-a-row (gz, gz+1, gz+2)
        const v1 = gridMap.get(`${gx},${gz + 1}`);
        const v2 = gridMap.get(`${gx},${gz + 2}`);
        if (v1 && v2) {
          const cx = (item.f.cx + v1.f.cx + v2.f.cx) / 3;
          const cz = (item.f.cz + v1.f.cz + v2.f.cz) / 3;
          runsOf3.push({ items: [item, v1, v2], cx, cz, dist: Math.hypot(cx - refX, cz - refZ) });
        }
      }
      runsOf3.sort((a, b) => a.dist - b.dist);

      let chosen = [];
      const usedFi = new Set();
      const pickedRunCenters = [];
      const runsNeeded = Math.ceil(targetFieldCount / 3);
      for (let g = 0; g < runsNeeded && runsOf3.length > 0; g++) {
        // Prefer non-overlapping 3-in-a-row runs spaced nicely across the valley!
        let nextRun = runsOf3.find((r) =>
          r.items.every((x) => !usedFi.has(x.fi)) &&
          (pickedRunCenters.length === 0 || pickedRunCenters.every((c) => Math.hypot(r.cx - c.cx, r.cz - c.cz) >= 200))
        );
        if (!nextRun) {
          nextRun = runsOf3.find((r) => r.items.every((x) => !usedFi.has(x.fi)));
        }
        if (!nextRun) break;
        for (const it of nextRun.items) {
          usedFi.add(it.fi);
          chosen.push(it);
        }
        pickedRunCenters.push({ cx: nextRun.cx, cz: nextRun.cz });
      }
      // Fallback if map had fewer than targetFieldCount fields in 3-in-a-row runs
      if (chosen.length < targetFieldCount) {
        const rem = valid
          .filter((x) => !usedFi.has(x.fi))
          .sort((a, b) => Math.hypot(a.f.cx - refX, a.f.cz - refZ) - Math.hypot(b.f.cx - refX, b.f.cz - refZ));
        for (const item of rem) {
          if (chosen.length >= targetFieldCount) break;
          usedFi.add(item.fi);
          chosen.push(item);
        }
      }
      chosen = chosen.slice(0, targetFieldCount);

      const localSlot = opts.localSlot !== undefined ? opts.localSlot : -1;
      // Rivals' field colors. No yellow (your own fields) and no green (finished fields).
      const slotBorderHexes = [0xef4444, 0x3b82f6, 0xa855f7, 0xf8fafc];

      // Dust Devil VS: every pilot gets the same number of fields of their own.
      // Groups of 3 are dealt nearest first, then back the other way, so nobody gets all the close ones.
      const slots = Array.isArray(opts.slots) ? opts.slots : [];
      let perSlotCount = 0;
      if (slots.length > 0) {
        perSlotCount = Math.min(opts.perSlotCount || 6, Math.floor(chosen.length / slots.length));
        const chunk = perSlotCount % 3 === 0 ? 3 : 1;
        const hands = slots.map(() => []);
        for (let g = 0; g * chunk < perSlotCount * slots.length; g++) {
          const turn = g % slots.length;
          const who = Math.floor(g / slots.length) % 2 ? slots.length - 1 - turn : turn;
          hands[who].push(...chosen.slice(g * chunk, (g + 1) * chunk));
        }
        chosen = hands.flat();
      }

      const grp = new THREE.Group();
      grp.name = 'crop_dusting_group';
      const dryYellowCol = new THREE.Color(0xfacc15); // Parched yellow crops needing spray!
      const lushGreenCol = new THREE.Color(0x22c55e); // Freshly sprayed lush green crops!

      const poleGeo = new THREE.CylinderGeometry(0.18, 0.24, 9.5, 6);
      const bulbGeo = new THREE.SphereGeometry(0.85, 10, 8);
      const poleMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });

      const cropData = this._farmCropData || {};
      const cornInst = cropData.cornInst || null;
      const cornRows = cropData.cornRows || [];
      const soyInst = cropData.soyInst || null;
      const soyRows = cropData.soyRows || [];

      this.cropDustFields = [];
      let totalCells = 0;
      let dirtyCorn = false;
      let dirtySoy = false;

      chosen.forEach(({ f, fi }, idx) => {
        const inset = 3.5;
        const x0 = f.minX + inset;
        const x1 = f.maxX - inset;
        const z0 = f.minZ + inset;
        const z1 = f.maxZ - inset;

        // Collect all ACTUAL 3D corn/wheat row segments belonging to this field and tint them dry yellow!
        const rowSegs = [];
        const isCorn = f.crop === 'corn';
        const arr = isCorn ? cornRows : soyRows;
        const inst = isCorn ? cornInst : soyInst;
        for (let i = 0; i < arr.length; i++) {
          const r = arr[i];
          if (r.fieldIdx === fi || (r.x >= f.minX && r.x <= f.maxX && r.z >= f.minZ && r.z <= f.maxZ)) {
            rowSegs.push({ x: r.x, y: r.y, z: r.z, instIdx: i, isCorn, sprayed: false });
            if (inst) {
              inst.setColorAt(i, dryYellowCol);
              if (isCorn) dirtyCorn = true;
              else dirtySoy = true;
            }
          }
        }

        const ownerSlot = perSlotCount > 0 ? slots[Math.floor(idx / perSlotCount)] : -1;
        const isMyField = ownerSlot < 0 || ownerSlot === localSlot;
        const borderHex = isMyField ? 0xfacc15 : (slotBorderHexes[ownerSlot % 4] || 0x94a3b8);

        // Crisp perimeter border & 4 corner beacons (your fields glow bright yellow; rivals' fields show subtle slot colors in Dust Devil!)
        const borderMat = new THREE.MeshBasicMaterial({ color: borderHex });
        const beaconMat = new THREE.MeshBasicMaterial({ color: borderHex });
        const corners = [
          [x0, z0], [x1, z0], [x1, z1], [x0, z1]
        ];
        for (let k = 0; k < 4; k++) {
          const [ax, az] = corners[k];
          const [bx, bz] = corners[(k + 1) % 4];
          const mx = (ax + bx) * 0.5;
          const mz = (az + bz) * 0.5;
          const my = getTerrainHeight(mx, mz) + 0.55;
          const segLen = Math.hypot(bx - ax, bz - az);
          const bar = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.32, 0.68), borderMat);
          bar.position.set(mx, my, mz);
          bar.rotation.y = -Math.atan2(bz - az, bx - ax);
          grp.add(bar);

          const py = getTerrainHeight(ax, az);
          const pole = new THREE.Mesh(poleGeo.clone(), poleMat.clone());
          pole.position.set(ax, py + 4.75, az);
          const bulb = new THREE.Mesh(bulbGeo.clone(), beaconMat);
          bulb.position.set(ax, py + 9.8, az);
          grp.add(pole, bulb);
        }

        const cropLabel = isCorn ? 'CORN' : 'WHEAT';
        this.cropDustFields.push({
          idx,
          fieldIdx: fi,
          ownerSlot,
          mine: isMyField,
          borderHex,
          name: `Field ${(perSlotCount > 0 ? idx % perSlotCount : idx) + 1} (${cropLabel})`,
          crop: cropLabel,
          cx: f.cx,
          cz: f.cz,
          minX: x0,
          maxX: x1,
          minZ: z0,
          maxZ: z1,
          rowSegs,
          inst,
          isCorn,
          borderMat,
          beaconMat,
          sprayedCount: 0,
          completed: false,
          sprayedCol: lushGreenCol
        });
        totalCells += rowSegs.length;
      });

      if (dirtyCorn && cornInst && cornInst.instanceColor) cornInst.instanceColor.needsUpdate = true;
      if (dirtySoy && soyInst && soyInst.instanceColor) soyInst.instanceColor.needsUpdate = true;

      this.cropDustTotalCells = totalCells;
      this.cropDustSprayedCells = 0;
      this.cropDustGroup = grp;
      this.scene.add(grp);

      return {
        fieldCount: this.cropDustFields.length,
        perSlotCount,
        totalCells
      };
    }

    /**
     * Sprays the actual 3D corn & wheat rows underneath the twin spray booms, turning them from yellow -> lush vibrant green!
     * Returns { newlySprayed, newlyCompletedFields, totalPct, completedFields, totalFields }
     */
    sprayCropSwath(heliPos, rightVec, boomHalfSpan = 6.5, opts = {}) {
      if (!this.cropDustFields || this.cropDustFields.length === 0) {
        return { newlySprayed: 0, newlyCompletedFields: [], totalPct: 0, completedFields: 0, totalFields: 0 };
      }
      const filterSlot = opts && typeof opts.ownerSlot === 'number' && opts.ownerSlot >= 0 ? opts.ownerSlot : -1;
      const samplePts = [];
      for (let s = -1; s <= 1; s += 0.5) {
        samplePts.push({
          x: heliPos.x + rightVec.x * (s * boomHalfSpan),
          z: heliPos.z + rightVec.z * (s * boomHalfSpan)
        });
      }
      const hitRadius = 11.0;
      let newlySprayed = 0;
      const newlyCompletedFields = [];

      for (const field of this.cropDustFields) {
        if (field.completed) continue;
        if (filterSlot >= 0 && field.ownerSlot !== filterSlot) continue;
        if (
          heliPos.x < field.minX - 20 ||
          heliPos.x > field.maxX + 20 ||
          heliPos.z < field.minZ - 20 ||
          heliPos.z > field.maxZ + 20
        ) {
          continue;
        }
        let dirty = false;
        const segs = field.rowSegs || [];
        for (let i = 0; i < segs.length; i++) {
          const seg = segs[i];
          if (seg.sprayed) continue;
          let hit = false;
          for (let p = 0; p < samplePts.length; p++) {
            const dx = seg.x - samplePts[p].x;
            const dz = seg.z - samplePts[p].z;
            if (dx * dx + dz * dz <= hitRadius * hitRadius) {
              hit = true;
              break;
            }
          }
          if (hit) {
            seg.sprayed = true;
            field.sprayedCount++;
            this.cropDustSprayedCells++;
            newlySprayed++;
            if (field.inst) field.inst.setColorAt(seg.instIdx, field.sprayedCol);
            dirty = true;
          }
        }
        // Auto-finish field once ≥ 90% of its 3D crop rows are lush green!
        if (segs.length > 0 && field.sprayedCount / segs.length >= 0.90) {
          for (let i = 0; i < segs.length; i++) {
            const seg = segs[i];
            if (!seg.sprayed) {
              seg.sprayed = true;
              field.sprayedCount++;
              this.cropDustSprayedCells++;
              if (field.inst) field.inst.setColorAt(seg.instIdx, field.sprayedCol);
              dirty = true;
            }
          }
          field.completed = true;
          if (field.borderMat) field.borderMat.color.setHex(0x22c55e);
          if (field.beaconMat) field.beaconMat.color.setHex(0x22c55e);
          newlyCompletedFields.push(field);
        }
        if (dirty && field.inst && field.inst.instanceColor) {
          field.inst.instanceColor.needsUpdate = true;
        }
      }

      const relevantFields = filterSlot >= 0
        ? this.cropDustFields.filter((f) => f.ownerSlot === filterSlot)
        : this.cropDustFields;
      const completedFields = relevantFields.filter((f) => f.completed).length;
      let relTotal = 0;
      let relSprayed = 0;
      for (const rf of relevantFields) {
        relTotal += (rf.rowSegs ? rf.rowSegs.length : 0);
        relSprayed += (rf.sprayedCount || 0);
      }
      const totalPct = relTotal > 0 ? Math.round((relSprayed / relTotal) * 100) : 0;
      return {
        newlySprayed,
        newlyCompletedFields,
        totalPct,
        completedFields,
        totalFields: relevantFields.length
      };
    }

    completeCropFieldByIdx(fieldIdx) {
      if (!this.cropDustFields || !this.cropDustFields[fieldIdx]) return null;
      const field = this.cropDustFields[fieldIdx];
      if (field.completed) return field;
      let dirty = false;
      const segs = field.rowSegs || [];
      for (let i = 0; i < segs.length; i++) {
        const seg = segs[i];
        if (!seg.sprayed) {
          seg.sprayed = true;
          field.sprayedCount++;
          this.cropDustSprayedCells++;
          if (field.inst) field.inst.setColorAt(seg.instIdx, field.sprayedCol);
          dirty = true;
        }
      }
      field.completed = true;
      if (field.borderMat) field.borderMat.color.setHex(0x22c55e);
      if (field.beaconMat) field.beaconMat.color.setHex(0x22c55e);
      if (dirty && field.inst && field.inst.instanceColor) {
        field.inst.instanceColor.needsUpdate = true;
      }
      return field;
    }

    updateCropDusting(dt, timeSec) {
      if (!this.cropDustFields || this.cropDustFields.length === 0) return;
      const pulse = 0.72 + Math.sin(timeSec * 4.0) * 0.28;
      for (const field of this.cropDustFields) {
        if (!field.completed && field.mine && field.beaconMat) {
          field.beaconMat.color.setRGB(0.98 * pulse + 0.02, 0.80 * pulse, 0.08);
        }
      }
    }

    clearSupplyDrop() {
      if (this.supplyDropGroup) {
        this.scene.remove(this.supplyDropGroup);
        this.supplyDropGroup.traverse((o) => { if (o.geometry && !(o.geometry.userData && o.geometry.userData._sharedForestGeo)) o.geometry.dispose(); });
        this.supplyDropGroup = null;
      }
      this.supplyCrates = [];
      this.supplyCabins = [];
      this.stormMode = false;
      this.stormWindVec = null;
      this.stormGustIntensity = 0;
      this._stormFlurries = null;
      this._stormFlurryData = null;
      this._stormGustRibbons = null;
      this._stormHazeSprites = null;
      if (this.snowParticles) {
        this.snowParticles.visible = true;
      }
      if (this.scene.fog) {
        this.scene.fog.color.setHex(0xd9a477);
        this.scene.fog.density = 0.00028;
      }
    }

    _buildStormWeatherVfx(grp) {
      // 1. Hide normal gentle vertical snowfall during Storm Mode!
      if (this.snowParticles) {
        this.snowParticles.visible = false;
      }

      // 2. Sideways Blizzard Snow Flurries (1,500 wind-driven horizontal snow streaks!)
      const FLURRY_COUNT = 1500;
      const positions = new Float32Array(FLURRY_COUNT * 2 * 3);
      const colors = new Float32Array(FLURRY_COUNT * 2 * 3);
      const data = new Array(FLURRY_COUNT);
      for (let i = 0; i < FLURRY_COUNT; i++) {
        const px = (Math.random() - 0.5) * 124;
        const py = Math.random() * 52 - 8;
        const pz = (Math.random() - 0.5) * 124;
        const spdMul = 0.72 + Math.random() * 0.65;
        const lenMul = 0.65 + Math.random() * 0.85;
        const phase = Math.random() * Math.PI * 2;
        data[i] = { x: px, y: py, z: pz, spdMul, lenMul, phase };
        const i6 = i * 6;
        positions[i6] = px;
        positions[i6 + 1] = py;
        positions[i6 + 2] = pz;
        positions[i6 + 3] = px + 1.2;
        positions[i6 + 4] = py - 0.12;
        positions[i6 + 5] = pz;
        // Bright icy-white leading head fading to cool slate tail
        const bright = 0.62 + Math.random() * 0.38;
        colors[i6] = 0.86 * bright;
        colors[i6 + 1] = 0.93 * bright;
        colors[i6 + 2] = 1.0 * bright;
        colors[i6 + 3] = 0.38 * bright;
        colors[i6 + 4] = 0.48 * bright;
        colors[i6 + 5] = 0.64 * bright;
      }
      const flurryGeo = new THREE.BufferGeometry();
      flurryGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      flurryGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      const flurryMat = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.78,
        depthWrite: false
      });
      const flurryLines = new THREE.LineSegments(flurryGeo, flurryMat);
      flurryLines.frustumCulled = false;
      flurryLines.userData._noCelOutline = true;
      grp.add(flurryLines);
      this._stormFlurries = flurryLines;
      this._stormFlurryData = data;

      // 3. Drifting Night-Blizzard Haze Clouds (soft radial fog sheets blowing across view)
      const hazeCanvas = document.createElement('canvas');
      hazeCanvas.width = 128;
      hazeCanvas.height = 128;
      const hCtx = hazeCanvas.getContext('2d');
      const hGrad = hCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
      hGrad.addColorStop(0, 'rgba(176, 204, 232, 0.55)');
      hGrad.addColorStop(0.45, 'rgba(128, 160, 198, 0.28)');
      hGrad.addColorStop(1, 'rgba(70, 98, 134, 0.0)');
      hCtx.fillStyle = hGrad;
      hCtx.fillRect(0, 0, 128, 128);
      const hazeTex = new THREE.CanvasTexture(hazeCanvas);

      const hazeGroup = new THREE.Group();
      const hazeList = [];
      const HAZE_COUNT = 18;
      for (let i = 0; i < HAZE_COUNT; i++) {
        const spMat = new THREE.SpriteMaterial({
          map: hazeTex,
          color: 0x9ab8d9,
          transparent: true,
          opacity: 0.14,
          depthWrite: false,
          fog: false
        });
        const sp = new THREE.Sprite(spMat);
        const scaleW = 34 + Math.random() * 28;
        const scaleH = 14 + Math.random() * 12;
        sp.scale.set(scaleW, scaleH, 1);
        const ox = (Math.random() - 0.5) * 140;
        const oy = Math.random() * 34 - 4;
        const oz = (Math.random() - 0.5) * 140;
        sp.position.set(ox, oy, oz);
        sp.userData._noCelOutline = true;
        hazeGroup.add(sp);
        hazeList.push({
          sprite: sp,
          x: ox,
          y: oy,
          z: oz,
          baseOp: 0.08 + Math.random() * 0.09,
          spdMul: 0.55 + Math.random() * 0.55
        });
      }
      grp.add(hazeGroup);
      this._stormHazeSprites = { group: hazeGroup, list: hazeList };

      // 4. Visible Wind-Gust Ribbons right around the helicopter (appear & whip past heli during gusts!)
      const ribCanvas = document.createElement('canvas');
      ribCanvas.width = 256;
      ribCanvas.height = 32;
      const rCtx = ribCanvas.getContext('2d');
      const rGrad = rCtx.createLinearGradient(0, 0, 256, 0);
      rGrad.addColorStop(0.0, 'rgba(220, 240, 255, 0.0)');
      rGrad.addColorStop(0.22, 'rgba(215, 238, 255, 0.72)');
      rGrad.addColorStop(0.55, 'rgba(240, 249, 255, 0.92)');
      rGrad.addColorStop(0.85, 'rgba(186, 224, 255, 0.55)');
      rGrad.addColorStop(1.0, 'rgba(186, 224, 255, 0.0)');
      rCtx.fillStyle = rGrad;
      rCtx.fillRect(0, 8, 256, 16);
      // Add a crisp bright core streak
      const cGrad = rCtx.createLinearGradient(0, 0, 256, 0);
      cGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
      cGrad.addColorStop(0.4, 'rgba(255, 255, 255, 0.95)');
      cGrad.addColorStop(0.75, 'rgba(224, 242, 254, 0.65)');
      cGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
      rCtx.fillStyle = cGrad;
      rCtx.fillRect(0, 13, 256, 6);
      const ribTex = new THREE.CanvasTexture(ribCanvas);

      const gustGroup = new THREE.Group();
      const ribbons = [];
      const RIBBON_COUNT = 28;
      // Curved ribbon geometry stretched along +X (we'll rotate each ribbon to align with wind vector!)
      const baseRibGeo = new THREE.PlaneGeometry(1.0, 1.0, 10, 1);
      const rp = baseRibGeo.attributes.position;
      for (let v = 0; v < rp.count; v++) {
        const vx = rp.getX(v);
        // Gentle S-curve wave along ribbon length so wind looks organic and swirling
        rp.setZ(v, Math.sin(vx * Math.PI * 2.0) * 0.22);
      }
      baseRibGeo.computeVertexNormals();

      for (let i = 0; i < RIBBON_COUNT; i++) {
        const mat = new THREE.MeshBasicMaterial({
          map: ribTex,
          color: i % 3 === 0 ? 0xe0f2fe : 0xcbdff5,
          transparent: true,
          opacity: 0.0,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          fog: false
        });
        const mesh = new THREE.Mesh(baseRibGeo, mat);
        mesh.userData._noCelOutline = true;
        mesh.frustumCulled = false;
        const len = 6.5 + Math.random() * 9.0;
        const thick = 0.16 + Math.random() * 0.24;
        mesh.scale.set(len, thick, 1.0);
        // Distribute in a tight envelope right around the helicopter so you SEE the gust hit it!
        const ox = (Math.random() - 0.5) * 34;
        const oy = -2.2 + Math.random() * 11.5;
        const oz = (Math.random() - 0.5) * 34;
        mesh.position.set(ox, oy, oz);
        gustGroup.add(mesh);
        ribbons.push({
          mesh,
          mat,
          x: ox,
          y: oy,
          z: oz,
          baseLen: len,
          baseThick: thick,
          spdMul: 0.85 + Math.random() * 0.65,
          phase: Math.random() * Math.PI * 2,
          rollOff: (Math.random() - 0.5) * 0.9
        });
      }
      grp.add(gustGroup);
      this._stormGustRibbons = { group: gustGroup, list: ribbons };
    }

    _updateStormVfx(dt, timeSec, heliPos) {
      if (!this.stormMode || !heliPos) return;
      const wv = this.stormWindVec || { x: 8, z: 0 };
      const gInt = THREE.MathUtils.clamp(this.stormGustIntensity || 0, 0, 1);
      const wSpd = Math.hypot(wv.x, wv.z) || 1;
      const dirX = wv.x / wSpd;
      const dirZ = wv.z / wSpd;

      // 1. Update fast sideways blizzard snow flurries (NO normal vertical falling snow!)
      if (this._stormFlurries && this._stormFlurryData) {
        const posAttr = this._stormFlurries.geometry.attributes.position;
        const arr = posAttr.array;
        const data = this._stormFlurryData;
        // Sideways flurry speed surges strongly during gusts
        const baseMoveSpd = Math.max(20, wSpd * 2.55) + gInt * 24;
        const streakBaseLen = 1.25 + gInt * 2.65;
        const downSlope = 0.09 + (1 - gInt) * 0.06;

        for (let i = 0; i < data.length; i++) {
          const d = data[i];
          const spd = baseMoveSpd * d.spdMul;
          const swirl = Math.sin(timeSec * 3.4 + d.phase) * (1.8 + gInt * 4.5);
          // Perpendicular horizontal swirl + slight downward blizzard angle
          d.x += (dirX * spd - dirZ * swirl) * dt;
          d.z += (dirZ * spd + dirX * swirl) * dt;
          d.y -= (spd * downSlope + Math.cos(timeSec * 2.6 + d.phase) * (1.2 + gInt * 2.8)) * dt;

          // Wrap seamlessly in 124m x 52m x 124m box around helicopter
          if (d.x > 62) d.x -= 124;
          else if (d.x < -62) d.x += 124;
          if (d.z > 62) d.z -= 124;
          else if (d.z < -62) d.z += 124;
          if (d.y < -8) d.y += 52;
          else if (d.y > 44) d.y -= 52;

          const sLen = streakBaseLen * d.lenMul;
          const i6 = i * 6;
          arr[i6] = d.x;
          arr[i6 + 1] = d.y;
          arr[i6 + 2] = d.z;
          // Tail trails directly upwind so each flurry streaks cleanly sideways!
          arr[i6 + 3] = d.x - dirX * sLen;
          arr[i6 + 4] = d.y + sLen * downSlope;
          arr[i6 + 5] = d.z - dirZ * sLen;
        }
        posAttr.needsUpdate = true;
        this._stormFlurries.material.opacity = 0.66 + gInt * 0.30;
        this._stormFlurries.position.set(heliPos.x, Math.max(4, heliPos.y - 6), heliPos.z);
      }

      // 2. Update rolling blizzard haze clouds drifting sideways across the night sky
      if (this._stormHazeSprites) {
        this._stormHazeSprites.group.position.set(heliPos.x, Math.max(6, heliPos.y), heliPos.z);
        const list = this._stormHazeSprites.list;
        const hazeSpd = Math.max(12, wSpd * 1.4) + gInt * 14;
        for (let i = 0; i < list.length; i++) {
          const h = list[i];
          h.x += dirX * hazeSpd * h.spdMul * dt;
          h.z += dirZ * hazeSpd * h.spdMul * dt;
          if (h.x > 70) h.x -= 140;
          else if (h.x < -70) h.x += 140;
          if (h.z > 70) h.z -= 140;
          else if (h.z < -70) h.z += 140;
          h.sprite.position.set(h.x, h.y, h.z);
          h.sprite.material.opacity = h.baseOp * (1.0 + gInt * 1.35);
        }
      }

      // 3. Update visible 3D wind-gust ribbons whipping right past the helicopter!
      if (this._stormGustRibbons) {
        const gGrp = this._stormGustRibbons.group;
        gGrp.position.set(heliPos.x, heliPos.y + 0.8, heliPos.z);
        const visible = gInt > 0.04;
        gGrp.visible = visible;
        if (visible) {
          // Ribbon local +X aligns with horizontal wind vector (dirX, dirZ)
          const windYaw = Math.atan2(-dirZ, dirX);
          const list = this._stormGustRibbons.list;
          const ribSpd = 28 + gInt * 36;
          for (let i = 0; i < list.length; i++) {
            const r = list[i];
            r.x += dirX * ribSpd * r.spdMul * dt;
            r.z += dirZ * ribSpd * r.spdMul * dt;
            r.y += Math.sin(timeSec * 5.2 + r.phase) * 2.2 * dt;
            if (r.x > 18) r.x -= 36;
            else if (r.x < -18) r.x += 36;
            if (r.z > 18) r.z -= 36;
            else if (r.z < -18) r.z += 36;
            if (r.y > 9.3) r.y -= 11.5;
            else if (r.y < -2.2) r.y += 11.5;

            r.mesh.position.set(r.x, r.y, r.z);
            r.mesh.rotation.set(
              r.rollOff + Math.sin(timeSec * 4.0 + r.phase) * 0.25,
              windYaw,
              -0.06
            );
            r.mesh.scale.set(
              r.baseLen * (0.75 + gInt * 0.65),
              r.baseThick * (0.85 + gInt * 0.40),
              1.0
            );
            // Smooth fade-in/out based on gust intensity and radial distance from heli
            const distFade = THREE.MathUtils.clamp(1.0 - Math.hypot(r.x, r.z) / 21.0, 0.15, 1.0);
            r.mat.opacity = Math.min(0.42, gInt * 0.40 * distFade);
          }
        }
      }
    }

    startSupplyDrop(opts = {}) {
      this.clearSupplyDrop();
      const grp = new THREE.Group();
      this.supplyDropGroup = grp;
      this.scene.add(grp);

      this.stormMode = true;
      this.stormGustIntensity = 0;
      this._buildStormWeatherVfx(grp);
      if (this.scene.fog) {
        this.scene.fog.color.setHex(0x121e30);
        this.scene.fog.density = 0.0054;
      }

      const targetCount = Math.max(4, Math.min(12, Number(opts.maxCabins) || 4));
      // 1. Pick ONLY real snowed-in outer Farms, Ranches, and Woodland Cabins (never random orchard spots!)
      const clearings = (MAP_STATE && MAP_STATE.woodlandClearings) || [];
      const farmsAndRanches = clearings.filter((c) => c.type === 'farm' || c.type === 'ranch');
      const outerCabins = clearings.filter((c) => c.type === 'cabin');
      const realSettlements = farmsAndRanches.concat(outerCabins);
      const selected = realSettlements.slice(0, Math.min(targetCount, realSettlements.length));

      // If Co-op needs more drops than unique settlements (e.g. 10-12 crates for 3-4 players),
      // stage additional drop pads at the opposite yard of the large outer Farms & Ranches!
      let extraPass = 0;
      const anchorFarms = farmsAndRanches.length > 0 ? farmsAndRanches : realSettlements;
      while (selected.length < targetCount && anchorFarms.length > 0 && extraPass < anchorFarms.length * 2) {
        const base = anchorFarms[extraPass % anchorFarms.length];
        const sideSign = extraPass < anchorFarms.length ? -1 : 1;
        const rot = (base.rotY || 0) + (sideSign < 0 ? Math.PI : Math.PI * 0.5);
        selected.push({
          type: base.type,
          x: base.x + Math.cos(rot) * 26,
          z: base.z - Math.sin(rot) * 26,
          rotY: rot
        });
        extraPass++;
      }

      this.supplyCabins = [];
      selected.forEach((fm, idx) => {
        // Place drop pad cleanly inside the farm/ranch yard near the barn & front gate!
        const dx = fm.x + Math.sin(fm.rotY || 0) * 14.0;
        const dz = fm.z + Math.cos(fm.rotY || 0) * 14.0;
        const dy = getTerrainHeight(dx, dz);

        const padG = new THREE.Group();
        padG.position.set(dx, dy, dz);
        const darkRing = new THREE.Mesh(
          new THREE.RingGeometry(8.0, 10.8, 32),
          new THREE.MeshBasicMaterial({ color: 0x052e16, side: THREE.DoubleSide, transparent: true, opacity: 0.82, depthWrite: false })
        );
        darkRing.rotation.x = -Math.PI / 2;
        darkRing.position.y = 0.28;
        const brightRing = new THREE.Mesh(
          new THREE.RingGeometry(8.4, 10.4, 32),
          new THREE.MeshBasicMaterial({ color: 0x22ff66, side: THREE.DoubleSide, transparent: true, opacity: 0.94, depthWrite: false })
        );
        brightRing.rotation.x = -Math.PI / 2;
        brightRing.position.y = 0.34;
        const beam = new THREE.Mesh(
          new THREE.CylinderGeometry(5.5, 9.5, 56, 14, 1, true),
          new THREE.MeshBasicMaterial({ color: 0x22ff66, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })
        );
        beam.position.y = 28;
        padG.add(darkRing, brightRing, beam);
        grp.add(padG);

        const baseLbl = fm.type === 'ranch' ? 'Ranch' : 'Farm';
        this.supplyCabins.push({
          idx,
          name: `${baseLbl} #${idx + 1}`,
          x: dx,
          z: dz,
          y: dy,
          delivered: false,
          markerGroup: padG
        });
      });

      // 2. Stage matching supply crates right NEXT TO THE TRUCK (up to 6 staged at once for Co-op!)
      this.supplyCrates = [];
      const initStaged = Math.min(6, this.supplyCabins.length);
      for (let i = 0; i < initStaged; i++) {
        this.spawnStagingSupplyCrate(i);
      }

      return { totalCabins: this.supplyCabins.length };
    }

    spawnStagingSupplyCrate(slotIdx = 0) {
      if (!this.supplyDropGroup) return null;
      const sx = TRUCK_POS.x + 11.5 + (slotIdx % 2) * 4.5;
      const sz = TRUCK_POS.z - 5.0 + Math.floor(slotIdx / 2) * 4.8;
      const sy = getTerrainHeight(sx, sz);

      const crateG = this.createSupplyCrateMesh();
      crateG.position.set(sx, sy + 0.75, sz);
      this.supplyDropGroup.add(crateG);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.8, 2.5, 24),
        new THREE.MeshBasicMaterial({ color: 0x22ff66, side: THREE.DoubleSide, transparent: true, opacity: 0.88, depthWrite: false })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(sx, sy + 0.25, sz);
      this.supplyDropGroup.add(ring);

      const entry = {
        slotIdx,
        x: sx,
        z: sz,
        y: sy,
        mesh: crateG,
        ring,
        pickedUp: false
      };
      this.supplyCrates.push(entry);
      return entry;
    }

    placeDeliveredSupplyCrate(cabin, wx, wz) {
      if (!this.supplyDropGroup || !cabin) return;
      cabin.delivered = true;
      if (cabin.markerGroup) cabin.markerGroup.visible = false;
      const crate = this.createSupplyCrateMesh();
      const wy = getTerrainHeight(wx, wz);
      crate.position.set(wx, wy + 0.75, wz);
      crate.rotation.y = Math.random() * Math.PI * 2;
      this.supplyDropGroup.add(crate);
      this.spawnBurst(new THREE.Vector3(wx, wy + 1.6, wz), 0x22ff66, 22);
    }

    createSlungCowMesh() {
      const tpl = this.farmAnimalTemplates && this.farmAnimalTemplates['Animal_Cow'];
      if (tpl) {
        const m = new THREE.Mesh(tpl.geometry, tpl.material);
        m.castShadow = true;
        // Center vertically so the rope sling wraps cleanly around the cow's belly
        m.position.y = -1.0;
        const g = new THREE.Group();
        g.add(m);
        return g;
      }
      const g = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 1.1, 2.2),
        new THREE.MeshToonMaterial({ color: 0xf8fafc, gradientMap: getCelGradientTex() })
      );
      g.add(body);
      return g;
    }

    clearCowRoundup() {
      if (this.cowRoundupGroup) {
        this.scene.remove(this.cowRoundupGroup);
        this.cowRoundupGroup.traverse((o) => { if (o.geometry && !(o.geometry.userData && o.geometry.userData._sharedForestGeo)) o.geometry.dispose(); });
        this.cowRoundupGroup = null;
      }
      this.runawayCows = [];
      this.cowFarmerTarget = null;
      this.cowPastureBeacon = null;
      this.cattlePen = null;
    }

    startCowRoundup(opts = {}) {
      this.clearCowRoundup();
      const grp = new THREE.Group();
      this.cowRoundupGroup = grp;
      this.scene.add(grp);

      // 1. Pick one of the map's Farms or Ranches as "the Farmer"
      const clearings = (MAP_STATE && MAP_STATE.woodlandClearings) || [];
      const candidates = clearings.filter((c) => c.type === 'farm' || c.type === 'ranch');
      let chosen = opts.farmer || (candidates.length > 0 ? candidates[Math.floor(Math.random() * candidates.length)] : null);
      if (!chosen) {
        chosen = { type: 'farm', x: 320, z: 620, rotY: Math.PI, radius: 74 };
      }

      const isRanch = chosen.type === 'ranch';
      const box = isRanch
        ? { minX: -38, maxX: 82, minZ: -74, maxZ: 26 }
        : { minX: -32, maxX: 68, minZ: -58, maxZ: 24 };
      const midLx = (box.minX + box.maxX) * 0.5;
      const midLz = (box.minZ + box.maxZ) * 0.5;
      const cosR = Math.cos(chosen.rotY);
      const sinR = Math.sin(chosen.rotY);
      const centerX = chosen.x + midLx * cosR + midLz * sinR;
      const centerZ = chosen.z - midLx * sinR + midLz * cosR;
      const centerY = getTerrainHeight(centerX, centerZ);

      this.cowFarmerTarget = {
        clearing: chosen,
        type: chosen.type,
        originX: chosen.x,
        originZ: chosen.z,
        rotY: chosen.rotY,
        cosR,
        sinR,
        box,
        centerX,
        centerZ,
        centerY
      };

      // 2. Visible golden-green vertical pasture drop-zone beacon over the Farmer's fenced area!
      const beaconG = new THREE.Group();
      beaconG.position.set(centerX, centerY, centerZ);
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(8.5, 16.0, 58, 16, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0x22ff66,
          transparent: true,
          opacity: 0.13,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      beam.position.y = 29;
      beaconG.add(beam);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(15.5, 18.5, 36),
        new THREE.MeshBasicMaterial({
          color: 0x22ff66,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.78,
          depthWrite: false
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.65;
      beaconG.add(ring);
      grp.add(beaconG);
      this.cowPastureBeacon = beaconG;

      if (opts.noCows) return { cowCount: 0, farmer: this.cowFarmerTarget };

      // 3. Spawn 5 to 7 runaway cows roaming loose in the orchard!
      const cowCount = 5 + Math.floor(Math.random() * 3);
      this.runawayCows = [];
      this.spawnEscapedCows(cowCount);

      return { cowCount: this.runawayCows.length, farmer: this.cowFarmerTarget };
    }

    // Cows loose in the orchard
    spawnEscapedCows(cowCount) {
      for (let i = 0; i < cowCount; i++) {
        let cx = 180, cz = 0;
        for (let tries = 0; tries < 60; tries++) {
          const tx = 85 + Math.random() * 480;
          const tz = -260 + Math.random() * 520;
          if (!isInsideOrchardMask(tx, tz, -16)) continue;
          if (isInsideOrchardPond(tx, tz, 6)) continue;
          if (isInsideOrchardCluster(tx, tz, 4)) continue;
          if (this.runawayCows.some((oc) => Math.hypot(oc.x - tx, oc.z - tz) < 28)) continue;
          cx = tx;
          cz = tz;
          break;
        }
        this._addRunawayCowAt(cx, cz);
      }
      return cowCount;
    }

    /** Cattle move: cows wait in one ranch's pasture and go to another's. Both are the map's own farms and ranches. */
    startCattleMove(opts = {}) {
      const clearings = ((MAP_STATE && MAP_STATE.woodlandClearings) || []).filter((c) => c.type === 'farm' || c.type === 'ranch');
      const pairs = [];
      for (const from of clearings) {
        for (const to of clearings) {
          if (from !== to) pairs.push({ from, to, d: Math.hypot(from.x - to.x, from.z - to.z) });
        }
      }
      if (pairs.length === 0) return this.startCowRoundup(); // no second ranch on this map
      pairs.sort((a, b) => a.d - b.d);
      const pick = pairs[Math.floor(Math.random() * Math.ceil(pairs.length / 2))]; // the nearer half, so a trip isn't endless
      this.startCowRoundup({ farmer: pick.to, noCows: true });

      const from = pick.from;
      const isRanch = from.type === 'ranch';
      this.cattlePen = {
        x: from.x,
        z: from.z,
        cosR: Math.cos(from.rotY),
        sinR: Math.sin(from.rotY),
        box: isRanch ? { minX: 24, maxX: 78, minZ: -70, maxZ: 22 } : { minX: 14, maxX: 64, minZ: -54, maxZ: 20 },
        pond: isRanch ? { x: 46, z: -26, r: 19 } : { x: 34, z: -18, r: 16 },
        obstacles: (this.getAllBuildingObstacles ? this.getAllBuildingObstacles() : []).filter((o) => Math.hypot(o.x - from.x, o.z - from.z) < 140)
      };
      const pen = this.cattlePen;
      this.runawayCows = [];
      for (let i = 0; i < (opts.cowCount || 5); i++) {
        let spot = null;
        for (let tries = 0; tries < 200 && !spot; tries++) {
          const lx = pen.box.minX + Math.random() * (pen.box.maxX - pen.box.minX);
          const lz = pen.box.minZ + Math.random() * (pen.box.maxZ - pen.box.minZ);
          const x = pen.x + lx * pen.cosR + lz * pen.sinR;
          const z = pen.z - lx * pen.sinR + lz * pen.cosR;
          const gap = tries < 120 ? 13 : 4;
          if (this._cattlePenOk(x, z) && !this.runawayCows.some((o) => Math.hypot(o.x - x, o.z - z) < gap)) spot = { x, z };
        }
        if (!spot) continue;
        const cow = this._addRunawayCowAt(spot.x, spot.z);
        cow.penned = true;
        // The ranch has cows of its own, so the ones to move wear the green pickup ring
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(1.9, 2.6, 24),
          new THREE.MeshBasicMaterial({ color: 0x22ff66, side: THREE.DoubleSide, transparent: true, opacity: 0.88, depthWrite: false })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.3;
        cow.mesh.add(ring);
      }
      // Name both by where they lie on the map (-Z is north)
      const mid = { x: 260, z: 0 };
      const name = (c) => {
        const dx = c.x - mid.x;
        const dz = c.z - mid.z;
        const ns = Math.abs(dz) > Math.abs(dx) * 0.4 ? (dz < 0 ? 'North' : 'South') : '';
        const ew = Math.abs(dx) > Math.abs(dz) * 0.4 ? (dx < 0 ? 'West' : 'East') : '';
        return ns && ew ? `${ns}${ew.toLowerCase()} Ranch` : `${ns || ew} Ranch`;
      };
      const fromName = name(from);
      const toName = name(pick.to) === fromName ? `Far ${name(pick.to)}` : name(pick.to);
      return { cowCount: this.runawayCows.length, farmer: this.cowFarmerTarget, fromName, toName, distance: pick.d };
    }

    _cattlePenOk(x, z) {
      const p = this.cattlePen;
      if (!p) return false;
      const dx = x - p.x;
      const dz = z - p.z;
      const lx = dx * p.cosR - dz * p.sinR;
      const lz = dx * p.sinR + dz * p.cosR;
      if (lx < p.box.minX || lx > p.box.maxX || lz < p.box.minZ || lz > p.box.maxZ) return false;
      if (Math.hypot(lx - p.pond.x, lz - p.pond.z) < p.pond.r) return false;
      return !p.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < (o.radius || 3) + 5);
    }

    _addRunawayCowAt(cx, cz) {
      if (!this.cowRoundupGroup) return null;
      const tpl = this.farmAnimalTemplates && this.farmAnimalTemplates['Animal_Cow'];
      const mesh = tpl
        ? new THREE.Mesh(tpl.geometry, tpl.material)
        : new THREE.Mesh(
            new THREE.BoxGeometry(1.2, 1.2, 2.3),
            new THREE.MeshToonMaterial({ color: 0xf8fafc, gradientMap: getCelGradientTex() })
          );
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const cy = getTerrainHeight(cx, cz);
      mesh.position.set(cx, cy, cz);
      const initYaw = Math.random() * Math.PI * 2;
      mesh.rotation.y = initYaw;
      this.cowRoundupGroup.add(mesh);

      const cow = {
        mesh,
        x: cx,
        z: cz,
        tx: cx + (Math.random() - 0.5) * 35,
        tz: cz + (Math.random() - 0.5) * 35,
        yaw: initYaw,
        speed: 1.5 + Math.random() * 0.5,
        state: 'walking',
        stateTimer: 3 + Math.random() * 5,
        phase: Math.random() * Math.PI * 2,
        collected: false
      };
      this.runawayCows.push(cow);
      return cow;
    }

    isPointInFarmerPasture(wx, wz) {
      const ft = this.cowFarmerTarget;
      if (!ft) return false;
      const dx = wx - ft.originX;
      const dz = wz - ft.originZ;
      // Inverse rotate world offset into pasture local space
      const lx = dx * ft.cosR - dz * ft.sinR;
      const lz = dx * ft.sinR + dz * ft.cosR;
      return lx >= ft.box.minX - 4 && lx <= ft.box.maxX + 4 && lz >= ft.box.minZ - 4 && lz <= ft.box.maxZ + 4;
    }

    returnCowToFarmerPasture(wx, wz) {
      const ft = this.cowFarmerTarget;
      if (!ft) return;
      const tpl = this.farmAnimalTemplates && this.farmAnimalTemplates['Animal_Cow'];
      if (!tpl) return;
      const dx = wx - ft.originX;
      const dz = wz - ft.originZ;
      const lx = THREE.MathUtils.clamp(dx * ft.cosR - dz * ft.sinR, ft.box.minX + 4, ft.box.maxX - 4);
      const lz = THREE.MathUtils.clamp(dx * ft.sinR + dz * ft.cosR, ft.box.minZ + 4, ft.box.maxZ - 4);
      const rx = ft.originX + lx * ft.cosR + lz * ft.sinR;
      const rz = ft.originZ - lx * ft.sinR + lz * ft.cosR;
      const ry = getTerrainHeight(rx, rz);

      const mesh = new THREE.Mesh(tpl.geometry, tpl.material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.position.set(rx, ry, rz);
      const yaw = Math.random() * Math.PI * 2;
      mesh.rotation.y = yaw;
      this.mapGroup.add(mesh);

      if (!this.farmAnimals) this.farmAnimals = [];
      this.farmAnimals.push({
        mesh,
        species: 'Animal_Cow',
        isDuck: false,
        originX: ft.originX,
        originZ: ft.originZ,
        cosR: ft.cosR,
        sinR: ft.sinR,
        box: ft.box,
        pondLocal: null,
        lx,
        lz,
        tx: lx + (Math.random() - 0.5) * 20,
        tz: lz + (Math.random() - 0.5) * 20,
        yaw,
        speed: 1.45,
        state: 'walking',
        stateTimer: 4.0,
        phase: Math.random() * Math.PI * 2
      });
      this.spawnBurst(new THREE.Vector3(rx, ry + 1.8, rz), 0x22ff66, 18);
    }

    _loadFarmAnimals() {
      if (this.farmAnimalTemplates && Object.keys(this.farmAnimalTemplates).length > 0) {
        return Promise.resolve(this.farmAnimalTemplates);
      }
      if (typeof THREE.GLTFLoader === 'undefined') {
        return Promise.resolve({});
      }
      const url = window.__FARM_ANIMALS_GLB_URL || 'assets/farm_animals.glb';
      const loader = new THREE.GLTFLoader();

      const processGltf = (gltf) => {
        const map = {};
        const gradTex = getCelGradientTex();
        gltf.scene.updateMatrixWorld(true);
        gltf.scene.traverse((obj) => {
          if (!obj.isMesh || !obj.geometry) return;
          const geo = obj.geometry.clone();
          geo.applyMatrix4(obj.matrixWorld);
          geo.computeBoundingBox();
          const bb = geo.boundingBox;
          const ctr = new THREE.Vector3();
          bb.getCenter(ctr);
          geo.translate(-ctr.x, -bb.min.y, -ctr.z);
          geo.computeBoundingBox();
          geo.computeBoundingSphere();

          const hasVCol = Boolean(geo.attributes.color);
          const mat = new THREE.MeshToonMaterial({
            color: 0xffffff,
            vertexColors: hasVCol,
            gradientMap: gradTex
          });
          mat.userData = { _sharedCelMat: true };
          const nm = obj.name || (obj.parent && obj.parent.name) || '';
          if (nm) {
            map[nm] = { geometry: geo, material: mat };
          }
        });
        this.farmAnimalTemplates = map;
        console.log(`[FarmAnimals] Loaded ${Object.keys(map).length} cel-shaded farm animal models:`, Object.keys(map).join(', '));
        return map;
      };

      return new Promise((resolve) => {
        if (typeof url === 'string' && url.startsWith('data:')) {
          try {
            const comma = url.indexOf(',');
            const bin = atob(comma >= 0 ? url.slice(comma + 1) : url);
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            loader.parse(
              bytes.buffer,
              '',
              (gltf) => resolve(processGltf(gltf)),
              (err) => {
                console.warn('[FarmAnimals] Parse error:', err);
                resolve({});
              }
            );
          } catch (err) {
            console.warn('[FarmAnimals] Base64 error:', err);
            resolve({});
          }
          return;
        }
        loader.load(
          url,
          (gltf) => resolve(processGltf(gltf)),
          undefined,
          (err) => {
            console.warn('[FarmAnimals] Load error:', err);
            resolve({});
          }
        );
      });
    }

    _spawnPastureAnimals(originX, originZ, rotY, box, pondLocal, speciesList) {
      const templates = this.farmAnimalTemplates || {};
      if (Object.keys(templates).length === 0) return;
      if (!this.farmAnimals) this.farmAnimals = [];

      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);
      const toWorld = (lx, lz) => ({
        x: originX + lx * cosR + lz * sinR,
        z: originZ - lx * sinR + lz * cosR
      });

      const pickSpot = (isDuck) => {
        for (let tries = 0; tries < 20; tries++) {
          let lx, lz;
          if (isDuck && pondLocal) {
            const a = Math.random() * Math.PI * 2;
            const d = pondLocal.r + 1.5 + Math.random() * 6.5;
            lx = THREE.MathUtils.clamp(pondLocal.x + Math.cos(a) * d, box.minX, box.maxX);
            lz = THREE.MathUtils.clamp(pondLocal.z + Math.sin(a) * d, box.minZ, box.maxZ);
          } else {
            lx = box.minX + Math.random() * (box.maxX - box.minX);
            lz = box.minZ + Math.random() * (box.maxZ - box.minZ);
          }
          if (pondLocal && Math.hypot(lx - pondLocal.x, lz - pondLocal.z) < pondLocal.r + 1.2) continue;
          return { lx, lz };
        }
        return { lx: (box.minX + box.maxX) * 0.5, lz: (box.minZ + box.maxZ) * 0.5 };
      };

      const speedMap = {
        Animal_Cow: 1.35,
        Animal_Sheep: 1.65,
        Animal_Pig: 1.85,
        Animal_Chicken: 2.1,
        Animal_Duck: 1.5
      };

      for (let i = 0; i < speciesList.length; i++) {
        const sp = speciesList[i];
        const tpl = templates[sp];
        if (!tpl) continue;
        const isDuck = sp === 'Animal_Duck';
        const spot = pickSpot(isDuck);
        const wp = toWorld(spot.lx, spot.lz);
        const wy = getTerrainHeight(wp.x, wp.z);

        const mesh = new THREE.Mesh(tpl.geometry, tpl.material);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.position.set(wp.x, wy, wp.z);
        const initYaw = Math.random() * Math.PI * 2;
        mesh.rotation.y = initYaw;
        this.mapGroup.add(mesh);

        const nextSpot = pickSpot(isDuck);
        this.farmAnimals.push({
          mesh,
          species: sp,
          isDuck,
          originX,
          originZ,
          cosR,
          sinR,
          box,
          pondLocal,
          lx: spot.lx,
          lz: spot.lz,
          tx: nextSpot.lx,
          tz: nextSpot.lz,
          yaw: initYaw,
          speed: (speedMap[sp] || 1.5) * (0.85 + Math.random() * 0.3),
          state: Math.random() < 0.65 ? 'walking' : 'grazing',
          stateTimer: 2.0 + Math.random() * 5.0,
          phase: Math.random() * Math.PI * 2
        });
      }
    }

    _loadTrafficPack() {
      if (this.trafficPackTemplates && this.trafficPackTemplates.length > 0) {
        return Promise.resolve(this.trafficPackTemplates);
      }
      if (typeof THREE.GLTFLoader === 'undefined') {
        return Promise.resolve([]);
      }
      const url = window.__TRAFFIC_PACK_GLB_URL || 'assets/traffic_pack.glb';
      const loader = new THREE.GLTFLoader();

      const processGltf = (gltf) => {
        const templates = [];
        const heavyNames = new Set(['Veh_Truck', 'Veh_GarbageTruck', 'Veh_Tanker']);
        gltf.scene.updateMatrixWorld(true);
        gltf.scene.traverse((obj) => {
          if (!obj.isMesh || !obj.geometry) return;
          const geo = obj.geometry.clone();
          geo.applyMatrix4(obj.matrixWorld);
          geo.computeBoundingBox();
          const bb = geo.boundingBox;
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          bb.getSize(size);
          bb.getCenter(center);
          // Re-center X/Z and keep tires strictly grounded at y = 0
          geo.translate(-center.x, -bb.min.y, -center.z);
          geo.computeBoundingBox();
          geo.computeBoundingSphere();

          const srcMat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
          const hasTex = Boolean(srcMat && srcMat.map);
          const toonMat = new THREE.MeshToonMaterial({
            color: hasTex ? 0xffffff : (srcMat && srcMat.color ? srcMat.color.clone() : new THREE.Color(0x94a3b8)),
            map: hasTex ? srcMat.map : null,
            gradientMap: getCelGradientTex()
          });
          toonMat.userData = { _sharedCelMat: true };

          const nm = obj.name || (obj.parent && obj.parent.name) || `Veh_${templates.length}`;
          templates.push({
            name: nm,
            geometry: geo,
            material: toonMat,
            width: size.x,
            height: size.y,
            length: size.z,
            isHeavy: heavyNames.has(nm) || size.z > 6.2
          });
        });

        this.trafficPackTemplates = templates;
        console.log(`[TrafficPack] Loaded ${templates.length} cel-shaded highway vehicle models`);
        return templates;
      };

      return new Promise((resolve) => {
        if (typeof url === 'string' && url.startsWith('data:')) {
          try {
            const comma = url.indexOf(',');
            const bin = atob(comma >= 0 ? url.slice(comma + 1) : url);
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            loader.parse(
              bytes.buffer,
              '',
              (gltf) => resolve(processGltf(gltf)),
              (err) => {
                console.warn('[TrafficPack] Parse error:', err);
                resolve([]);
              }
            );
          } catch (err) {
            console.warn('[TrafficPack] Base64 decode error:', err);
            resolve([]);
          }
          return;
        }
        loader.load(
          url,
          (gltf) => resolve(processGltf(gltf)),
          undefined,
          (err) => {
            console.warn('[TrafficPack] Load error:', err);
            resolve([]);
          }
        );
      });
    }

    _buildHighwayTraffic() {
      // 22 live moving cel-shaded highway vehicles cruising northbound & southbound along the full curved highway!
      this.trafficVehicles = [];
      const trafficGroup = new THREE.Group();
      const templates = this.trafficPackTemplates || [];
      const headMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc });
      const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

      const buildFallbackCar = () => {
        const g = new THREE.Group();
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(1.9, 1.35, 4.6),
          new THREE.MeshToonMaterial({ color: 0x3b82f6, gradientMap: getCelGradientTex() })
        );
        body.position.y = 0.72;
        body.castShadow = true;
        g.add(body);
        return { group: g, halfLen: 2.3, halfW: 0.95, isHeavy: false };
      };

      const buildPackVehicle = (tpl) => {
        const g = new THREE.Group();
        const mesh = new THREE.Mesh(tpl.geometry, tpl.material);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        g.add(mesh);

        const halfL = tpl.length * 0.5;
        const halfW = tpl.width * 0.5;
        const lightX = Math.max(0.45, halfW * 0.68);
        const lightY = Math.min(0.95, tpl.height * 0.42);
        [-lightX, lightX].forEach((lx) => {
          const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.08), headMat);
          hl.position.set(lx, lightY, halfL + 0.02);
          const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.08), tailMat);
          tl.position.set(lx, lightY, -halfL - 0.02);
          g.add(hl, tl);
        });
        return { group: g, halfLen: halfL, halfW, isHeavy: tpl.isHeavy };
      };

      const vehicleCount = 22;
      for (let i = 0; i < vehicleCount; i++) {
        const dir = i % 2 === 0 ? 1 : -1;
        const startZ = -1720 + (i / vehicleCount) * 3440 + (Math.random() - 0.5) * 45;
        const built =
          templates.length > 0
            ? buildPackVehicle(templates[i % templates.length])
            : buildFallbackCar();
        const speed = (built.isHeavy ? 17.5 : 22.5) + (i % 4) * 2.1;
        const tan = getRoadTangent(startZ);
        const laneOff = dir > 0 ? -2.85 : 2.85;
        const vx = getRoadX(startZ) + tan.nx * laneOff;
        const vz = startZ + tan.nz * laneOff;
        built.group.position.set(vx, 0.10, vz);
        built.group.rotation.y = Math.atan2(dir * tan.dx, dir * tan.dz);
        trafficGroup.add(built.group);
        this.trafficVehicles.push({
          mesh: built.group,
          x: vx,
          laneX: vx,
          laneOff,
          dir,
          speed,
          z: startZ,
          halfLen: built.halfLen,
          halfW: built.halfW
        });
      }
      this.scene.add(trafficGroup);
    }

    _buildRiverDockAndBridgeTruss() {
      const rGroup = new THREE.Group();
      const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4e35, roughness: 0.92 });
      const darkWood = new THREE.MeshStandardMaterial({ color: 0x422e1d, roughness: 0.94 });
      const foamMat = new THREE.MeshBasicMaterial({ color: 0xeaf4ff, transparent: true, opacity: 0.55, depthWrite: false });

      // Weathered Cedar Fishing Dock + Gently Bobbing Wooden Rowboat on the south riverbank (x=52)
      const dockX = 52;
      const dockRiverZ = getRiverZ(dockX);
      const dockBankZ = dockRiverZ + getRiverHalfWidth(dockX) - 1.5;
      const dockG = new THREE.Group();
      dockG.position.set(dockX, -1.35, dockBankZ);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 9.5), woodMat);
      deck.position.set(0, 0.55, -2.5);
      deck.castShadow = true;
      deck.receiveShadow = true;
      dockG.add(deck);
      [-1.35, 1.35].forEach((px) => {
        [-6.6, -3.5, -0.4, 2.0].forEach((pz) => {
          const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.6, 8), darkWood);
          pile.position.set(px, -0.4, pz);
          dockG.add(pile);
        });
      });
      rGroup.add(dockG);

      // Moored wooden rowboat gently bobbing beside the dock
      const boatG = new THREE.Group();
      boatG.position.set(dockX + 2.8, -1.78, dockBankZ - 5.2);
      boatG.rotation.y = 0.25;
      const hull = new THREE.Mesh(
        new THREE.BoxGeometry(1.55, 0.55, 3.6),
        new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.65 })
      );
      const inner = new THREE.Mesh(
        new THREE.BoxGeometry(1.32, 0.22, 3.2),
        new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.8 })
      );
      inner.position.y = 0.2;
      const bench = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.08, 0.36), woodMat);
      bench.position.set(0, 0.26, 0);
      boatG.add(hull, inner, bench);
      rGroup.add(boatG);
      this.riverRowboat = boatG;
      this.scene.add(rGroup);
    }

    _buildGroundClutterAndSigns() {
      const cGroup = new THREE.Group();
      const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.45, metalness: 0.68 });
      const postMat = new THREE.MeshStandardMaterial({ color: 0x5c4430, roughness: 0.92 });
      const barkMat = new THREE.MeshStandardMaterial({ color: 0x4b3524, roughness: 0.94 });
      const cutEndMat = new THREE.MeshStandardMaterial({ color: 0xd6b07c, roughness: 0.85 });

      // 1. W-Beam Steel Highway Guardrails approaching the River Bridge (seated solidly on embankments!)
      let bridgeZ = getRiverZ(HIGHWAY_X);
      for (let it = 0; it < 4; it++) bridgeZ = getRiverZ(getRoadX(bridgeZ));
      [-1, 1].forEach((side) => {
        const railZ = bridgeZ + side * 50;
        const rTan = getRoadTangent(railZ);
        const rX = getRoadX(railZ);
        [-6.2, 6.2].forEach((gx) => {
          const gGrp = new THREE.Group();
          const gxW = rX + rTan.nx * gx;
          const gzW = railZ + rTan.nz * gx;
          gGrp.position.set(gxW, Math.max(0, getTerrainHeight(gxW, gzW)), gzW);
          gGrp.rotation.y = rTan.yaw;
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 22), steelMat);
          rail.position.set(0, 0.72, 0);
          gGrp.add(rail);
          for (let rz = -10; rz <= 10; rz += 3.33) {
            const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.05, 0.14), postMat);
            p.position.set(0, 0.52, rz);
            gGrp.add(p);
          }
          cGroup.add(gGrp);
        });
      });

      // 2. Canvas-Textured Oregon Highway Signs ("CASCADE TREE FARM", "BRIDGE AHEAD", "45 MPH")
      const makeSign = (text1, text2, bg, fg, sx, sz, yaw) => {
        const sc = document.createElement('canvas');
        sc.width = 256;
        sc.height = 128;
        const sctx = sc.getContext('2d');
        sctx.fillStyle = bg;
        sctx.fillRect(0, 0, 256, 128);
        sctx.strokeStyle = fg;
        sctx.lineWidth = 8;
        sctx.strokeRect(6, 6, 244, 116);
        sctx.fillStyle = fg;
        sctx.font = 'bold 26px Arial, sans-serif';
        sctx.textAlign = 'center';
        sctx.fillText(text1, 128, 56);
        sctx.font = 'bold 22px Arial, sans-serif';
        sctx.fillText(text2, 128, 94);
        const sTex = new THREE.CanvasTexture(sc);
        sTex.encoding = THREE.sRGBEncoding;

        const sg = new THREE.Group();
        sg.position.set(sx, getTerrainHeight(sx, sz), sz);
        sg.rotation.y = yaw;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.6, 6), steelMat);
        pole.position.y = 1.8;
        const board = new THREE.Mesh(
          new THREE.BoxGeometry(2.6, 1.3, 0.08),
          [steelMat, steelMat, steelMat, steelMat, new THREE.MeshBasicMaterial({ map: sTex }), steelMat]
        );
        board.position.y = 3.2;
        sg.add(pole, board);
        cGroup.add(sg);
      };
      const bSignZ = bridgeZ + 52;
      const bSignTan = getRoadTangent(bSignZ);
      makeSign('CASCADE TREE FARM', 'HELI-HARVEST ZONE', '#14532d', '#f8fafc', getRoadX(56) + 7.6, 56, Math.PI);
      makeSign('RIVER BRIDGE', 'SLOW 45 MPH', '#eab308', '#111827', getRoadX(bSignZ) + bSignTan.nx * 7.6, bSignZ + bSignTan.nz * 7.6, Math.PI + bSignTan.yaw);
      makeSign('OR-35 NORTH', 'MT. HOOD CORRIDOR', '#14532d', '#f8fafc', getRoadX(-54) - 7.6, -54, 0);

      // 3. Stacked Cut Timber Log Decks near the ranch & staging area
      const logGeo = new THREE.CylinderGeometry(0.32, 0.34, 6.4, 8);
      logGeo.rotateZ(Math.PI / 2);
      const logMats = [barkMat, cutEndMat, cutEndMat];
      [[24, -36, 0.15], [36, -62, -0.3]].forEach(([lx, lz, yaw]) => {
        const lg = new THREE.Group();
        lg.position.set(lx, getTerrainHeight(lx, lz), lz);
        lg.rotation.y = yaw;
        for (let row = 0; row < 3; row++) {
          const cnt = 4 - row;
          for (let j = 0; j < cnt; j++) {
            const log = new THREE.Mesh(logGeo, logMats);
            log.position.set(0, 0.32 + row * 0.56, (j - (cnt - 1) * 0.5) * 0.68);
            log.castShadow = true;
            lg.add(log);
          }
        }
        cGroup.add(lg);
      });

      // 4. Legacy spiky cone grass tufts removed — replaced by real 3D Toroidal GPU Blade Grass (_buildBladeGrass)!
      this.mapGroup.add(cGroup);
    }

    _buildAtmosphericLife() {
      const aGroup = new THREE.Group();

      // 1. Soaring Cascade Valley Hawks & Autumn Geese (flapping wings gliding over river & ridge!)
      this.soaringBirds = [];
      const birdMat = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.8, side: THREE.DoubleSide });
      const wingGeo = new THREE.BoxGeometry(0.95, 0.04, 0.28);
      wingGeo.translate(0.47, 0, 0);
      for (let i = 0; i < 12; i++) {
        const bg = new THREE.Group();
        const body = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.65, 5), birdMat);
        body.rotation.x = Math.PI / 2;
        const wL = new THREE.Mesh(wingGeo, birdMat);
        const wR = new THREE.Mesh(wingGeo, birdMat);
        wR.scale.x = -1;
        bg.add(body, wL, wR);
        aGroup.add(bg);
        const flock = i < 7 ? 0 : 1; // 7 V-geese over river + 5 circling ridge hawks
        this.soaringBirds.push({
          root: bg,
          wL,
          wR,
          flock,
          idx: i,
          cx: flock === 0 ? 90 : 195,
          cz: flock === 0 ? -135 : 40,
          rx: flock === 0 ? 155 : 95,
          rz: flock === 0 ? 55 : 85,
          alt: flock === 0 ? 58 + (i % 3) * 3 : 74 + (i % 4) * 5,
          speed: flock === 0 ? 0.14 : 0.18 + (i % 3) * 0.03,
          phase: flock === 0 ? i * 0.065 : i * 1.3
        });
      }

      // 2. Soft Rising Wood-Smoke Puffs from Farmhouse & Cabin Chimneys!
      this.chimneySmoke = [];
      const smokeGeo = new THREE.DodecahedronGeometry(0.65, 1);
      if (this.chimneyPositions && this.chimneyPositions.length > 0) {
        for (const cPos of this.chimneyPositions) {
          for (let p = 0; p < 5; p++) {
            const sm = new THREE.Mesh(
              smokeGeo,
              new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.28, depthWrite: false })
            );
            aGroup.add(sm);
            this.chimneySmoke.push({
              mesh: sm,
              origin: cPos,
              phase: p / 5
            });
          }
        }
      }

      // 3. Sky Dome GLSL shader now renders crisp 2-tone Ghibli painted clouds across the entire horizon!
      // (Replaces legacy low-poly 3D pillow blobs with clean animated painted sky art.)
      this.skyClouds = [];

      this.scene.add(aGroup);
    }

    _buildGoldenMotes() {
      const count = 420;
      const positions = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        positions[i * 3] = (Math.random() - 0.5) * 260;
        positions[i * 3 + 1] = 2 + Math.random() * 48;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 260;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.PointsMaterial({
        color: 0xfde68a,
        size: 0.34,
        transparent: true,
        opacity: 0.45
      });
      this.motesParticles = new THREE.Points(geo, mat);
      this.scene.add(this.motesParticles);
    }

    _getFuelCostTex(amount) {
      this._fuelCostTexCache = this._fuelCostTexCache || {};
      const key = String(amount);
      if (this._fuelCostTexCache[key]) return this._fuelCostTexCache[key];
      const cv = document.createElement('canvas');
      cv.width = 160;
      cv.height = 80;
      const ctx = cv.getContext('2d');
      ctx.font = '900 44px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 8;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
      const txt = `-$${amount}`;
      ctx.strokeText(txt, 80, 42);
      ctx.fillStyle = '#f87171';
      ctx.fillText(txt, 80, 42);
      const tex = new THREE.CanvasTexture(cv);
      tex.needsUpdate = true;
      this._fuelCostTexCache[key] = tex;
      return tex;
    }

    spawnFuelCostFloat(origin, amount = 25) {
      for (let i = 0; i < this.fuelCostPool.length; i++) {
        const fp = this.fuelCostPool[i];
        if (fp.active) continue;
        fp.active = true;
        fp.maxLife = 1.35;
        fp.life = fp.maxLife;
        fp.phase = Math.random() * Math.PI * 2;
        if (fp.sprite && fp.sprite.material) {
          fp.sprite.material.map = this._getFuelCostTex(amount);
          fp.sprite.material.needsUpdate = true;
        }
        fp.sprite.position.set(
          origin.x + (Math.random() - 0.5) * 0.36,
          origin.y + 0.28 + Math.random() * 0.14,
          origin.z + (Math.random() - 0.5) * 0.36
        );
        fp.vel.set((Math.random() - 0.5) * 0.28, 1.15 + Math.random() * 0.25, (Math.random() - 0.5) * 0.28);
        fp.sprite.material.opacity = 1;
        fp.sprite.scale.set(0.95, 0.52, 1);
        fp.sprite.visible = true;
        return;
      }
    }

    spawnBurst(origin, colorHex, count) {
      let spawned = 0;
      for (let i = 0; i < this.burstPool.length && spawned < count; i++) {
        const bp = this.burstPool[i];
        if (bp.active) continue;
        bp.active = true;
        bp.life = 0.65 + Math.random() * 0.4;
        bp.vel.set(
          (Math.random() - 0.5) * 12,
          3 + Math.random() * 8,
          (Math.random() - 0.5) * 12
        );
        bp.mesh.material.color.setHex(colorHex);
        bp.mesh.position.copy(origin);
        bp.mesh.scale.setScalar(1);
        bp.mesh.visible = true;
        spawned++;
      }
    }

    spawnExplosion(origin) {
      // Reuse pre-allocated explosion flash light (ZERO shader recompiles!)
      if (this.explosionFlashLight) {
        this.explosionFlashLight.position.set(origin.x, origin.y + 2.2, origin.z);
        this.explosionFlashLight.intensity = 9.0;
        this.explosionFlashLife = 0.75;
        this.explosionFlashMax = 0.75;
      }

      if (this.vfx && typeof this.vfx.spawnCelExplosion === 'function') {
        this.vfx.spawnCelExplosion(origin, 1.0);
        return;
      }

      // Activate pooled expanding fireball & rising black-grey smoke plume spheres
      for (let i = 0; i < this.explosionPool.length; i++) {
        const ep = this.explosionPool[i];
        ep.active = true;
        if (!ep.isSmoke) {
          ep.mesh.position.set(
            origin.x + (Math.random() - 0.5) * 1.8,
            origin.y + Math.random() * 1.4,
            origin.z + (Math.random() - 0.5) * 1.8
          );
          ep.vel.set(
            (Math.random() - 0.5) * 10,
            2.5 + Math.random() * 7.5,
            (Math.random() - 0.5) * 10
          );
          ep.maxLife = 0.75 + Math.random() * 0.55;
          ep.grow = 4.2 + Math.random() * 2.8;
          ep.mesh.scale.setScalar(0.85 + Math.random() * 0.6);
        } else {
          ep.mesh.position.set(
            origin.x + (Math.random() - 0.5) * 2.5,
            origin.y + 0.6 + Math.random() * 2.0,
            origin.z + (Math.random() - 0.5) * 2.5
          );
          ep.vel.set(
            (Math.random() - 0.5) * 4.5,
            3.2 + Math.random() * 4.2,
            (Math.random() - 0.5) * 4.5
          );
          ep.maxLife = 2.6 + Math.random() * 2.2;
          ep.grow = 3.8 + Math.random() * 3.2;
          ep.mesh.scale.setScalar(1.0 + Math.random() * 0.7);
        }
        ep.life = ep.maxLife;
        ep.mesh.visible = true;
      }

      // Flying burning debris & hot sparks from burst pool
      this.spawnBurst(origin, 0xf97316, 26);
      this.spawnBurst(origin, 0x1e293b, 14);
    }

    spawnUtvDust(origin, speed, sinY, cosY) {
      if (window.HHWash && window.HHWash.on) return window.HHWash.tyre(origin, speed, sinY, cosY);
      for (let i = 0; i < this.dustPool.length; i++) {
        const dp = this.dustPool[i];
        if (dp.active) continue;
        dp.active = true;
        dp.maxLife = 1.55 + Math.random() * 0.55;
        dp.life = dp.maxLife;
        dp.baseOpacity = Math.min(0.5, 0.2 + speed * 0.045);
        dp.mesh.position.set(
          origin.x + (Math.random() - 0.5) * 0.45,
          origin.y + Math.random() * 0.2,
          origin.z + (Math.random() - 0.5) * 0.45
        );
        dp.vel.set(
          -sinY * (0.8 + Math.random() * 1.1) + (Math.random() - 0.5) * 0.9,
          0.55 + Math.random() * 0.65,
          -cosY * (0.8 + Math.random() * 1.1) + (Math.random() - 0.5) * 0.9
        );
        dp.mesh.scale.setScalar(1);
        dp.mesh.material.opacity = dp.baseOpacity;
        dp.mesh.visible = true;
        return;
      }
    }

    spawnRotorWash(heliPos, groundY) {
      if (window.HHWash && window.HHWash.on) return window.HHWash.local(heliPos, groundY);
      if (heliPos.y - groundY > 13) return;
      for (let i = 0; i < this.washPool.length; i++) {
        const wp = this.washPool[i];
        if (wp.active) continue;
        wp.active = true;
        wp.life = 0.46;
        const ang = Math.random() * Math.PI * 2;
        wp.mesh.position.set(
          heliPos.x + Math.cos(ang) * 1.4,
          groundY + 0.35,
          heliPos.z + Math.sin(ang) * 1.4
        );
        const speed = 7 + Math.random() * 5;
        wp.vel.set(Math.cos(ang) * speed, 1.3 + Math.random() * 1.8, Math.sin(ang) * speed);
        wp.mesh.material.opacity = 0.46;
        wp.mesh.visible = true;
        return;
      }
    }

    update(dt, timeSec, heliPos, dayProgress = 0.0) {
      // Animate river current downstream
      if (this.riverWaterTex) {
        this.riverWaterTex.offset.x -= dt * 0.22;
      }

      // Animate gentle winter snowfall (in Storm Mode, replaced by sideways blizzard flurries + gust ribbons!)
      if (this.stormMode && heliPos) {
        this._updateStormVfx(dt, timeSec, heliPos);
      } else if (this.snowParticles && heliPos) {
        const sp = this.snowParticles.geometry.attributes.position;
        const fallSpd = 5.2;
        for (let i = 0; i < sp.count; i++) {
          let sx = sp.getX(i) + Math.sin(timeSec * 0.7 + i) * 1.4 * dt;
          let sy = sp.getY(i) - fallSpd * dt;
          let sz = sp.getZ(i) + Math.cos(timeSec * 0.5 + i * 0.7) * 1.1 * dt;
          if (sy < -4) sy = 60;
          if (sx > 80) sx -= 160;
          if (sx < -80) sx += 160;
          if (sz > 80) sz -= 160;
          if (sz < -80) sz += 160;
          sp.setXYZ(i, sx, sy, sz);
        }
        sp.needsUpdate = true;
        this.snowParticles.position.set(heliPos.x, Math.max(0, heliPos.y - 12), heliPos.z);
      }

      // Animate newly felled trees toppling sideways onto the ground!
      if (this.fallingTrees && this.fallingTrees.length > 0) {
        for (let i = this.fallingTrees.length - 1; i >= 0; i--) {
          const ft = this.fallingTrees[i];
          if (!ft.pivot || !ft.pivot.parent) {
            this.fallingTrees.splice(i, 1);
            continue;
          }
          ft.progress = Math.min(1, ft.progress + dt / ft.duration);
          // Realistic gravity acceleration + tiny ground thud bounce
          const ease = ft.progress < 0.85
            ? Math.pow(ft.progress / 0.85, 2.2)
            : 1.0 - Math.sin(((ft.progress - 0.85) / 0.15) * Math.PI) * 0.035;
          ft.pivot.rotation.z = ease * Math.PI * 0.48;
          ft.pivot.position.y = ft.tree.position.y + 0.45 + ease * 0.27;
          if (ft.progress >= 0.85 && !ft.hitGround) {
            ft.hitGround = true;
            const isWinter = MAP_STATE && MAP_STATE.season === 'winter';
            this.spawnBurst(
              new THREE.Vector3(
                ft.tree.position.x + Math.cos(ft.tree._fallYaw || 0) * 3.0,
                ft.tree.position.y + 0.8,
                ft.tree.position.z - Math.sin(ft.tree._fallYaw || 0) * 3.0
              ),
              isWinter ? 0xf8fafc : 0x4ade80,
              14
            );
          }
          if (ft.progress >= 1) {
            this.fallingTrees.splice(i, 1);
          }
        }
      }

      // Animate live moving highway traffic following the full curved highway edge-to-edge
      if (this.trafficVehicles && this.trafficVehicles.length > 0) {
        for (let i = 0; i < this.trafficVehicles.length; i++) {
          const tv = this.trafficVehicles[i];
          tv.z += tv.dir * tv.speed * dt;
          if (tv.z > 1840) tv.z = -1840;
          if (tv.z < -1840) tv.z = 1840;
          const tan = getRoadTangent(tv.z);
          const vx = getRoadX(tv.z) + tan.nx * tv.laneOff;
          const vz = tv.z + tan.nz * tv.laneOff;
          tv.x = vx;
          tv.laneX = vx;
          tv.mesh.position.set(vx, 0.10, vz);
          tv.mesh.rotation.y = Math.atan2(tv.dir * tan.dx, tv.dir * tan.dz);
        }
      }

      // Animate runaway orchard cows during Cow Roundup minigame!
      if (this.runawayCows && this.runawayCows.length > 0) {
        for (let i = 0; i < this.runawayCows.length; i++) {
          const c = this.runawayCows[i];
          if (c.collected || !c.mesh || !c.mesh.parent) continue;
          c.stateTimer -= dt;
          if (c.state === 'walking') {
            const dx = c.tx - c.x;
            const dz = c.tz - c.z;
            const dist = Math.hypot(dx, dz);
            if (dist < 1.2 || c.stateTimer <= 0) {
              c.state = 'grazing';
              c.stateTimer = 1.8 + Math.random() * 3.2;
            } else {
              const step = Math.min(dist, c.speed * dt);
              const nx = c.x + (dx / dist) * step;
              const nz = c.z + (dz / dist) * step;
              if (c.penned ? this._cattlePenOk(nx, nz) : (isInsideOrchardMask(nx, nz, -8) && !isInsideOrchardPond(nx, nz, 4) && !isInsideOrchardCluster(nx, nz, 2) && !(MAP_STATE && MAP_STATE.musicalPadsArena && Math.hypot(nx - MAP_STATE.musicalPadsArena.x, nz - MAP_STATE.musicalPadsArena.z) < MAP_STATE.musicalPadsArena.radius + 10))) {
                c.x = nx;
                c.z = nz;
              } else {
                c.stateTimer = 0;
              }
              const targetYaw = Math.atan2(dx, dz);
              let diff = targetYaw - c.yaw;
              diff = Math.atan2(Math.sin(diff), Math.cos(diff)); // one step, can never spin
              c.yaw += diff * Math.min(1, dt * 4.5);
              c.phase += dt * 7.5;
              const hop = Math.abs(Math.sin(c.phase)) * 0.14;
              c.mesh.position.set(c.x, getTerrainHeight(c.x, c.z) + hop, c.z);
              c.mesh.rotation.order = 'YXZ';
              c.mesh.rotation.y = c.yaw;
              c.mesh.rotation.z = Math.sin(c.phase) * 0.085;
              c.mesh.rotation.x = Math.cos(c.phase * 2) * 0.045;
            }
          } else {
            c.phase += dt * 3.0;
            c.mesh.position.y = getTerrainHeight(c.x, c.z);
            c.mesh.rotation.z *= Math.exp(-6 * dt);
            c.mesh.rotation.x = 0.16 + Math.sin(c.phase) * 0.06;
            if (c.stateTimer <= 0) {
              for (let tries = 0; tries < 10; tries++) {
                const ntx = c.x + (Math.random() - 0.5) * 50;
                const ntz = c.z + (Math.random() - 0.5) * 50;
                if (c.penned ? this._cattlePenOk(ntx, ntz) : (isInsideOrchardMask(ntx, ntz, -12) && !isInsideOrchardPond(ntx, ntz, 5) && !isInsideOrchardCluster(ntx, ntz, 3) && !(MAP_STATE && MAP_STATE.musicalPadsArena && Math.hypot(ntx - MAP_STATE.musicalPadsArena.x, ntz - MAP_STATE.musicalPadsArena.z) < MAP_STATE.musicalPadsArena.radius + 10))) {
                  c.tx = ntx;
                  c.tz = ntz;
                  break;
                }
              }
              c.state = 'walking';
              c.stateTimer = 5.0 + Math.random() * 7.0;
            }
          }
        }
      }

      // Animate roaming & grazing cel-shaded farm animals (distance-culled > 280m for zero wasted CPU!)
      if (this.farmAnimals && this.farmAnimals.length > 0) {
        const hx = heliPos ? heliPos.x : 0;
        const hz = heliPos ? heliPos.z : 0;
        const maxDist2 = 280 * 280;
        for (let i = 0; i < this.farmAnimals.length; i++) {
          const a = this.farmAnimals[i];
          if (!a.mesh || !a.mesh.parent) continue;
          const dHx = a.mesh.position.x - hx;
          const dHz = a.mesh.position.z - hz;
          if (dHx * dHx + dHz * dHz > maxDist2) continue;
          a.stateTimer -= dt;
          if (a.state === 'walking') {
            const dx = a.tx - a.lx;
            const dz = a.tz - a.lz;
            const dist = Math.hypot(dx, dz);
            if (dist < 1.0 || a.stateTimer <= 0) {
              a.state = 'grazing';
              a.stateTimer = 2.2 + Math.random() * 4.5;
            } else {
              const step = Math.min(dist, a.speed * dt);
              a.lx += (dx / dist) * step;
              a.lz += (dz / dist) * step;
              const wx = a.originX + a.lx * a.cosR + a.lz * a.sinR;
              const wz = a.originZ - a.lx * a.sinR + a.lz * a.cosR;
              const vx = (dx * a.cosR + dz * a.sinR);
              const vz = (-dx * a.sinR + dz * a.cosR);
              const targetYaw = Math.atan2(vx, vz);
              let diff = targetYaw - a.yaw;
              diff = Math.atan2(Math.sin(diff), Math.cos(diff)); // one step, can never spin
              a.yaw += diff * Math.min(1, dt * 4.5);

              // Lively low-poly walking hop + side-to-side waddle!
              const strideRate = a.species === 'Animal_Chicken' || a.isDuck ? 11.5 : 7.2;
              a.phase += dt * strideRate;
              const hop = Math.abs(Math.sin(a.phase)) * (a.species === 'Animal_Cow' ? 0.14 : 0.18);
              const wy = getTerrainHeight(wx, wz);
              a.mesh.position.set(wx, wy + hop, wz);
              a.mesh.rotation.order = 'YXZ';
              a.mesh.rotation.y = a.yaw;
              a.mesh.rotation.z = Math.sin(a.phase) * 0.085;
              a.mesh.rotation.x = Math.cos(a.phase * 2) * 0.045;
            }
          } else {
            // Grazing pause with gentle head-dip munching
            a.phase += dt * 3.2;
            const wx = a.originX + a.lx * a.cosR + a.lz * a.sinR;
            const wz = a.originZ - a.lx * a.sinR + a.lz * a.cosR;
            a.mesh.position.y = getTerrainHeight(wx, wz);
            a.mesh.rotation.z *= Math.exp(-6 * dt);
            a.mesh.rotation.x = 0.16 + Math.sin(a.phase) * 0.06;
            if (a.stateTimer <= 0) {
              // Pick a new waypoint inside the fenced pasture (avoiding walking into the pond)
              for (let tries = 0; tries < 12; tries++) {
                let nlx, nlz;
                if (a.isDuck && a.pondLocal) {
                  const ang = Math.random() * Math.PI * 2;
                  const rad = a.pondLocal.r + 1.5 + Math.random() * 7.5;
                  nlx = THREE.MathUtils.clamp(a.pondLocal.x + Math.cos(ang) * rad, a.box.minX, a.box.maxX);
                  nlz = THREE.MathUtils.clamp(a.pondLocal.z + Math.sin(ang) * rad, a.box.minZ, a.box.maxZ);
                } else {
                  nlx = a.box.minX + Math.random() * (a.box.maxX - a.box.minX);
                  nlz = a.box.minZ + Math.random() * (a.box.maxZ - a.box.minZ);
                }
                if (a.pondLocal && Math.hypot(nlx - a.pondLocal.x, nlz - a.pondLocal.z) < a.pondLocal.r + 1.2) continue;
                a.tx = nlx;
                a.tz = nlz;
                break;
              }
              a.state = 'walking';
              a.stateTimer = 6.0 + Math.random() * 9.0;
            }
          }
        }
      }

      if (window.HHLife) { window.HHLife.animals(this, dt, heliPos); window.HHLife.traffic(this, dt, timeSec); }

      // Gently spin ranch windmills in normal mode too
      if (!this.wildfireMode && this._wfWindmills && this._wfWindmills.length > 0) {
        for (let i = 0; i < this._wfWindmills.length; i++) {
          this._wfWindmills[i].rotation.z += dt * 1.4;
        }
      }

      // Gently drift mountain foothill valley-mist ribbons
      if (this.valleyMistSprites && this.valleyMistSprites.length > 0) {
        for (let i = 0; i < this.valleyMistSprites.length; i++) {
          const ms = this.valleyMistSprites[i];
          const a = ms.baseAng + timeSec * ms.speed;
          ms.sp.position.x = 260 + Math.cos(a) * ms.rad;
          ms.sp.position.z = Math.sin(a) * ms.rad;
        }
      }

      // Gently bob the moored river rowboat
      if (this.riverRowboat) {
        this.riverRowboat.position.y = -1.78 + Math.sin(timeSec * 2.1) * 0.05;
        this.riverRowboat.rotation.z = Math.sin(timeSec * 1.7) * 0.04;
      }

      // Animate soaring valley hawks & autumn geese
      if (this.soaringBirds && this.soaringBirds.length > 0) {
        for (let i = 0; i < this.soaringBirds.length; i++) {
          const b = this.soaringBirds[i];
          const ang = timeSec * b.speed + b.phase;
          const bx = b.cx + Math.cos(ang) * b.rx;
          const bz = b.cz + Math.sin(ang) * b.rz;
          const vx = -Math.sin(ang) * b.rx * b.speed;
          const vz = Math.cos(ang) * b.rz * b.speed;
          b.root.position.set(bx, b.alt + Math.sin(timeSec * 0.9 + b.idx) * 1.8, bz);
          b.root.rotation.y = Math.atan2(vx, vz);
          const flap = Math.sin(timeSec * (b.flock === 0 ? 7.5 : 4.2) + b.idx * 0.9) * (b.flock === 0 ? 0.42 : 0.16);
          b.wL.rotation.z = flap;
          b.wR.rotation.z = -flap;
        }
      }

      // Animate gentle rising wood-smoke puffs from farmhouse & cabin chimneys
      if (this.chimneySmoke && this.chimneySmoke.length > 0) {
        for (let i = 0; i < this.chimneySmoke.length; i++) {
          const cs = this.chimneySmoke[i];
          const t = (timeSec * 0.22 + cs.phase) % 1.0;
          cs.mesh.position.set(
            cs.origin.x + t * 4.5 + Math.sin(timeSec * 1.2 + i) * 0.5,
            cs.origin.y + t * 9.5,
            cs.origin.z - t * 2.5
          );
          cs.mesh.scale.setScalar(0.55 + t * 2.1);
          cs.mesh.material.opacity = (1 - t) * 0.28;
        }
      }

      // Gently drift high-altitude sunlit cumulus clouds
      if (this.skyClouds && this.skyClouds.length > 0) {
        for (let i = 0; i < this.skyClouds.length; i++) {
          const cl = this.skyClouds[i];
          cl.mesh.position.x += cl.speed * dt;
          if (cl.mesh.position.x > 740) cl.mesh.position.x = -640;
        }
      }

      // Advance dynamic Day/Night Sky, Sun Arc, Shadows, Truck Headlights & Worker Headlamps!
      this.updateTimeOfDay(dayProgress, heliPos, timeSec);
      if (window.HHWash) window.HHWash.update(this, dt);

      // Drive live rotor-wash white grass waves & close-range altitude-faded 3D grass carpet (0 cost when flying high!)
      if (this._terrainUniforms && heliPos) {
        const gY = getTerrainHeight(heliPos.x, heliPos.z);
        const agl = Math.max(0, heliPos.y - gY);
        const washStr = THREE.MathUtils.clamp(1.0 - (agl - 1.5) / 16.5, 0, 1);
        const grassAlpha = THREE.MathUtils.clamp((19.0 - agl) / 11.5, 0, 1);
        this._terrainUniforms.uWashHeli.value.set(heliPos.x, heliPos.z, washStr);
        this._terrainUniforms.uWashTime.value = timeSec;
        if (this._terrainUniforms.uGrassAlpha) {
          this._terrainUniforms.uGrassAlpha.value = grassAlpha;
        }
        if (this._celGrassCarpet) {
          const showGrass = grassAlpha > 0.008;
          this._celGrassCarpet.mesh.visible = showGrass;
          if (showGrass) {
            this._update3DCelGrassCarpet(heliPos.x, heliPos.z);
          }
        }
      }

      if (this.motesParticles) {
        const pos = this.motesParticles.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          let x = pos.getX(i) + Math.sin(timeSec * 0.6 + i) * dt * 1.2;
          let y = pos.getY(i) - dt * 0.45;
          let z = pos.getZ(i) + dt * 0.8;

          if (y < 1) y = 46;
          if (x - heliPos.x > 130) x -= 260;
          if (x - heliPos.x < -130) x += 260;
          if (z - heliPos.z > 130) z -= 260;
          if (z - heliPos.z < -130) z += 260;

          pos.setXYZ(i, x, y, z);
        }
        pos.needsUpdate = true;
      }

      // Update zero-GC pooled particles
      for (let i = 0; i < this.burstPool.length; i++) {
        const bp = this.burstPool[i];
        if (!bp.active) continue;
        bp.life -= dt;
        if (bp.life <= 0) {
          bp.active = false;
          bp.mesh.visible = false;
          continue;
        }
        bp.vel.y -= 18 * dt;
        bp.mesh.position.addScaledVector(bp.vel, dt);
        bp.mesh.rotation.x += dt * 6;
        bp.mesh.scale.setScalar(Math.max(0.01, bp.life));
      }

      for (let i = 0; i < this.washPool.length; i++) {
        const wp = this.washPool[i];
        if (!wp.active) continue;
        wp.life -= dt;
        if (wp.life <= 0) {
          wp.active = false;
          wp.mesh.visible = false;
          continue;
        }
        wp.mesh.position.addScaledVector(wp.vel, dt);
        wp.mesh.material.opacity = Math.max(0, wp.life * 1.05);
      }

      const dustDrag = Math.exp(-1.1 * dt);
      for (let i = 0; i < this.dustPool.length; i++) {
        const dp = this.dustPool[i];
        if (!dp.active) continue;
        dp.life -= dt;
        if (dp.life <= 0) {
          dp.active = false;
          dp.mesh.visible = false;
          continue;
        }
        const frac = dp.life / dp.maxLife;
        dp.vel.multiplyScalar(dustDrag);
        dp.mesh.position.addScaledVector(dp.vel, dt);
        dp.mesh.scale.setScalar(1.0 + (1.0 - frac) * 3.8);
        dp.mesh.material.opacity = dp.baseOpacity * frac * frac;
      }

      const smokeDrag = Math.exp(-0.55 * dt);
      const fireDrag = Math.exp(-1.6 * dt);
      for (let i = 0; i < this.explosionPool.length; i++) {
        const ep = this.explosionPool[i];
        if (!ep.active) continue;
        ep.life -= dt;
        if (ep.life <= 0) {
          ep.active = false;
          ep.mesh.visible = false;
          continue;
        }
        const frac = ep.life / ep.maxLife;
        ep.vel.multiplyScalar(ep.isSmoke ? smokeDrag : fireDrag);
        ep.mesh.position.addScaledVector(ep.vel, dt);
        ep.mesh.scale.setScalar(1.0 + (1.0 - frac) * ep.grow);
        ep.mesh.material.opacity = (ep.isSmoke ? 0.68 : 0.92) * frac;
      }

      for (let i = 0; i < this.fuelCostPool.length; i++) {
        const fp = this.fuelCostPool[i];
        if (!fp.active) continue;
        fp.life -= dt;
        if (fp.life <= 0) {
          fp.active = false;
          fp.sprite.visible = false;
          continue;
        }
        const frac = fp.life / fp.maxLife;
        const elapsed = fp.maxLife - fp.life;
        fp.sprite.position.x += (fp.vel.x + Math.sin(elapsed * 5.2 + fp.phase) * 0.22) * dt;
        fp.sprite.position.y += fp.vel.y * dt;
        fp.sprite.position.z += fp.vel.z * dt;
        const popScale = elapsed < 0.14 ? 0.65 + (elapsed / 0.14) * 0.45 : 1.1 - (1 - frac) * 0.18;
        fp.sprite.scale.set(0.95 * popScale, 0.57 * popScale, 1);
        fp.sprite.material.opacity = frac < 0.35 ? frac / 0.35 : 1.0;
      }

      if (this.explosionFlashLife > 0 && this.explosionFlashLight) {
        this.explosionFlashLife = Math.max(0, this.explosionFlashLife - dt);
        this.explosionFlashLight.intensity = (this.explosionFlashLife / this.explosionFlashMax) * 9.0;
      }
    }

    setMilitaryFuelTruck(useMilitary) {
      const mil = Boolean(useMilitary);
      const targetX = mil ? MIL_FUEL_TRUCK_X : CIV_FUEL_TRUCK_X;
      FUEL_TRUCK_POS.x = targetX;
      FUEL_PAD_CENTER.x = targetX;
      HELI_START_POS.x = targetX;
      if (this.fuelCrewAnchor) this.fuelCrewAnchor.position.copy(FUEL_TRUCK_POS);
      if (this.isMilitaryFuelTruck === mil) return;
      this.isMilitaryFuelTruck = mil;
      if (this.civilianFuelTruck) this.civilianFuelTruck.visible = !mil;
      if (this.militaryFuelTruck) this.militaryFuelTruck.visible = mil;
      if (this.fuelCrew) {
        const fc = this.fuelCrew;
        fc.reelLocal.copy(mil ? fc.milReelLocal : fc.civReelLocal);
        fc.homePos.copy(mil ? fc.milHomePos : fc.civHomePos);
        if (fc.state === 'idle') {
          fc.guy.position.copy(fc.homePos);
        }
        fc.prevState = null; // force immediate hose geometry update
        fc.plan = null;
        fc.plug = 0;
      }
    }

    // Nozzle and arm for this frame, in the truck's own frame. grip: where the hand is, dir: where the nozzle points.
    _placeNozzle(grip, dir, arm, lean = 0) {
      const fc = this.fuelCrew, HH = window.HHCrew, n = fc.nozzleGroup;
      fc.hold = { x: grip.x, y: grip.y, z: grip.z, dx: dir.x, dy: dir.y, dz: dir.z, arm, lean };
      n.visible = true;
      n.position.copy(grip);
      n.up.set(0, 1, 0);
      n.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(dir, new THREE.Vector3(0, 0, 0), n.up));
      if (fc.rig && fc.rig.isSkinned && arm > 0) {
        const y = fc.guy.rotation.y, wrist = grip.clone().addScaledVector(dir, -0.085).add(FUEL_TRUCK_POS);
        wrist.y += 0.02;
        HH.gripArm(fc.rig, arm, wrist, new THREE.Vector3(-Math.cos(y) * 0.45 - Math.sin(y) * 0.35, -0.9, Math.sin(y) * 0.45 - Math.cos(y) * 0.35), lean);
      }
      n.updateMatrixWorld(true);
      return n.localToWorld(HH.TAIL.clone()).sub(FUEL_TRUCK_POS);
    }

    _drawHose(end, trail = this._hoseTrail()) { // off the reel, along the deck the way he walked, then up to the nozzle
      const fc = this.fuelCrew, deckY = fc.homePos.y + 0.075, R = fc.reelLocal, H = fc.homePos, pts = [new THREE.Vector3(R.x + 0.08, R.y - 0.33, R.z), new THREE.Vector3(mix2(R.x, H.x, 0.7), deckY + 0.16, mix2(R.z, H.z, 0.7) - 0.1)];
      const far = Math.hypot(end.x - H.x, end.z - H.z);
      if (far > 0.9) for (const p of trail) if (Math.hypot(p.x - end.x, p.z - end.z) > 0.7 && Math.hypot(p.x - pts[pts.length - 1].x, p.z - pts[pts.length - 1].z) > 0.5) pts.push(new THREE.Vector3(p.x, deckY, p.z));
      const g = fc.guy.position, l = pts[pts.length - 1], dx = l.x - end.x, dz = l.z - end.z, L = Math.hypot(dx, dz) || 1, back = Math.min(0.5, L * 0.5);
      pts.push(new THREE.Vector3(end.x + (dx / L) * back, Math.min(end.y - 0.35, deckY + 0.12), end.z + (dz / L) * back), end.clone());
      const line = new THREE.CatmullRomCurve3(pts, false, 'centripetal').getPoints(30);
      for (const p of line) p.y = Math.max(p.y, deckY); // never sinks into the deck
      const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line, false, 'centripetal'), 44, 0.036, 7, false);
      fc.hoseMesh.geometry.dispose();
      fc.hoseMesh.geometry = geo;
    }

    _hoseTrail() { // only the corners he has already walked past
      const fc = this.fuelCrew;
      if (fc.plan) return (fc.trail || []).slice(0, Math.max(0, (fc.trail || []).length - fc.plan.todo.length));
      return fc.back ? fc.back.slice(0, -1).reverse() : [];
    }

    getFuelHold() {
      const fc = this.fuelCrew;
      return fc && fc.hold ? Object.assign({ trail: this._hoseTrail().map((p) => [p.x, p.z]), wands: Boolean(fc.wands) }, fc.hold) : null;
    }

    applyFuelHold(a, b, t) { // replay camera
      const fc = this.fuelCrew;
      if (!fc || !a) return;
      const n = b || a, m = (k) => a[k] + (n[k] - a[k]) * t;
      if (fc.rig.setWandsVisible) fc.rig.setWandsVisible(a.wands);
      fc.hoseMesh.visible = !a.wands;
      const trail = a.trail.map((p) => new THREE.Vector3(p[0], fc.homePos.y, p[1]));
      this._drawHose(this._placeNozzle(new THREE.Vector3(m('x'), m('y'), m('z')), new THREE.Vector3(m('dx'), m('dy'), m('dz')).normalize(), a.arm, m('lean')), trail);
      fc.prevState = null;
    }

    updateFuelCrew(dt, timeSec, heliPos, heliQuat, needsRefuel, heliModel) {
      const fc = this.fuelCrew;
      if (!fc) return { state: 'idle', hoseAttached: false };
      const guy = fc.guy, HH = window.HHCrew, WALK = 3.0, PLUG = 0.6;
      const turnTo = (yaw, rate) => { guy.rotation.y = lerpAngleShort(guy.rotation.y, yaw, 1 - Math.exp(-rate * dt)); };
      const walk = (list) => { // follow the waypoints, eating them as he passes
        let left = WALK * dt;
        while (list.length && left > 0) {
          const p = list[0], dx = p.x - guy.position.x, dz = p.z - guy.position.z, d = Math.hypot(dx, dz);
          if (d <= left + 0.001) { guy.position.x = p.x; guy.position.z = p.z; left -= d; list.shift(); continue; }
          guy.position.x += (dx / d) * left;
          guy.position.z += (dz / d) * left;
          turnTo(Math.atan2(dx, dz), 10);
          left = 0;
        }
        return list.length === 0;
      };
      let moving = false;
      fc.plug = fc.plug || 0; // 0 = nozzle in hand, 1 = nozzle in the helicopter

      if (needsRefuel) {
        const h = heliPos.clone().sub(FUEL_TRUCK_POS);
        const shifted = !fc.plan || fc.plan.model !== heliModel || fc.plan.at.distanceTo(h) > 0.25 || Math.abs(fc.plan.q.dot(heliQuat)) < 0.9992;
        if (shifted) {
          const mil = this.isMilitaryFuelTruck;
          fc.plan = HH.planFuel(heliModel, h, heliQuat, guy.position, mil ? { x: 4.65, z0: -10.6, z1: 3.85 } : { x: 2.55, z0: -5.6, z1: 2.05 });
          fc.plan.model = heliModel; fc.plan.at = h.clone(); fc.plan.q = heliQuat.clone();
          fc.plan.todo = fc.plan.way.map((p) => p.clone());
          fc.trail = fc.plan.way.map((p) => p.clone());
        }
        if (fc.plan.todo.length && fc.plug <= 0) {
          fc.state = 'walking_to_heli';
          moving = !walk(fc.plan.todo);
        } else {
          turnTo(fc.plan.yaw, 14);
          fc.plug = Math.min(1, fc.plug + dt / PLUG);
          fc.state = fc.plug >= 1 ? 'refueling' : 'walking_to_heli'; // the gauge light already reads this as "on his way"
        }
        fc.hoseAttached = fc.plug >= 1;
      } else {
        fc.hoseAttached = false;
        if (fc.plan && fc.plug > 0) {
          const gone = heliPos.clone().sub(FUEL_TRUCK_POS).distanceTo(fc.plan.at) > 0.15; // pilot left early: let go fast
          fc.plug = Math.max(0, fc.plug - dt / (gone ? 0.2 : PLUG));
          fc.state = 'unplugging';
        } else {
          if (fc.plan) { // back the way he came, to the reel
            const here = guy.position, done = fc.trail ? fc.trail.slice(0, Math.max(0, fc.trail.length - 1 - fc.plan.todo.length)) : [];
            fc.back = done.reverse().map((p) => p.clone()).concat([fc.homePos.clone()]);
            if (fc.back.length === 1 || here.distanceTo(fc.homePos) < 0.3) fc.back = [fc.homePos.clone()];
            fc.plan = null;
          }
          if (fc.back && fc.back.length) {
            fc.state = 'returning';
            moving = !walk(fc.back);
          } else {
            fc.state = 'idle';
            fc.back = null;
            fc.trail = null;
            guy.position.copy(fc.homePos);
          }
        }
      }

      // Waves the glowing wands while a helicopter comes in; the nozzle hangs on the reel until it has landed
      const heliDistPad = Math.hypot(heliPos.x - FUEL_PAD_CENTER.x, heliPos.z - FUEL_PAD_CENTER.z);
      const idle = !needsRefuel && fc.state === 'idle';
      const underWashPad = idle && heliDistPad < 8.0 && heliPos.y > FUEL_PAD_CENTER.y + 1.4 && heliPos.y < FUEL_PAD_CENTER.y + 9.5;
      const showWands = idle && heliDistPad < 42 && heliPos.y > FUEL_PAD_CENTER.y + 1.6 && !underWashPad;
      if (idle) turnTo(heliDistPad < 48 ? Math.atan2(heliPos.x - (FUEL_TRUCK_POS.x + guy.position.x), heliPos.z - (FUEL_TRUCK_POS.z + guy.position.z)) : fc.homeRotY, 6.5);
      fc.wands = showWands;
      fc.hoseMesh.visible = !showWands; // wound up on the reel
      if (fc.rig.setWandsVisible) fc.rig.setWandsVisible(showWands);
      if (moving) fc.rig.playAnim('Walk', { fade: 0.16, timeScale: 1.45 });
      else if (underWashPad) fc.rig.playAnim('Duck', { fade: 0.2, timeScale: 1.0 });
      else if (showWands) fc.rig.playAnim('Wave', { fade: 0.2, timeScale: 1.15 });
      else fc.rig.playAnim('Idle', { fade: 0.25, timeScale: fc.plug > 0 ? 0.35 : 1.0 }); // stands still while it pumps
      fc.rig.updateAnim(dt);

      // Where the nozzle is right now
      const y = guy.rotation.y, fwd = new THREE.Vector3(Math.sin(y), 0, Math.cos(y)), right = new THREE.Vector3(-Math.cos(y), 0, Math.sin(y));
      fc.carry = (fc.carry === undefined ? 0 : fc.carry) + ((moving || fc.plug > 0 ? 1 : 0) - (fc.carry || 0)) * (1 - Math.exp(-8 * dt));
      const bob = moving ? Math.sin(timeSec * 11) * 0.018 : 0;
      const inHand = guy.position.clone().addScaledVector(right, 0.27).addScaledVector(fwd, mix2(0.16, 0.36, fc.carry)); inHand.y += mix2(0.93, 1.10, fc.carry) + bob;
      const handDir = fwd.clone(); handDir.y = mix2(-0.9, -0.1, fc.carry); handDir.normalize();
      let grip = inHand, dir = handDir, arm = 1, nozzleWorld = null;
      if (showWands) {
        grip = fc.reelLocal.clone().add(new THREE.Vector3(0.05, -0.12, -0.40));
        dir = new THREE.Vector3(0.15, -0.95, -0.2).normalize();
        arm = 0;
      } else if (fc.plug > 0 && fc.plan) {
        const P = fc.plan.port.clone(), N = fc.plan.normal, k = fc.plug, line = k * k * (3 - 2 * k), into = Math.max(0, (k - 0.55) / 0.45);
        const seat = P.clone().addScaledVector(N, mix2(0.42, 0.22, into * into * (3 - 2 * into)));
        seat.y -= 0.05;
        grip = inHand.clone().lerp(seat, Math.min(1, line * 1.6));
        dir = handDir.clone().lerp(N.clone().multiplyScalar(-1), Math.min(1, line * 1.8)).normalize();
        if (fc.hoseAttached) nozzleWorld = P.add(FUEL_TRUCK_POS);
      }
      guy.updateMatrixWorld(true);
      const end = this._placeNozzle(grip, dir, arm, fc.plan && fc.plug > 0 ? fc.plan.lean * fc.plug : 0);
      fc.hoseRebuildAccum += dt;
      const changed = fc.prevState !== fc.state || fc.prevWands !== showWands;
      const live = moving || (fc.plug > 0 && fc.plug < 1) || (fc.settle || 0) > 0;
      fc.settle = moving || changed ? 0.6 : Math.max(0, (fc.settle || 0) - dt);
      if (changed || (live && fc.hoseRebuildAccum >= 0.03)) {
        fc.hoseRebuildAccum = 0;
        this._drawHose(end);
      }
      fc.prevState = fc.state;
      fc.prevWands = showWands;
      return { state: fc.state, hoseAttached: fc.hoseAttached, nozzleWorld };
    }
  }

      window.WorldModule = {
    World,
    getCelGradientTex,
    getTerrainHeight,
    getRiverZ,
    getRoadX,
    isOnDirtRoad,
    isInsideOrchardMask,
    isInsideOrchardPond,
    isInsideOrchardCluster,
    getMapState: () => MAP_STATE,
    createDetailedSpruceMesh,
    TREE_TYPES,
    WORLD_RADIUS,
    HIGHWAY_X,
    TRUCK_POS,
    TRUCK_DROP_POS,
    FUEL_TRUCK_POS,
    FUEL_PAD_CENTER,
    HELI_START_POS,
    DROP_RINGS
  };
})();
