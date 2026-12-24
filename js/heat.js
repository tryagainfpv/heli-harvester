/* Heli-Harvest heat: hot exhaust that bends the picture behind it. There is no plume object to see.
 * Once the frame is drawn, the small patch of screen behind each exhaust is copied and drawn back wavy and slightly soft.
 * Looks only. Turn it off with window.ENV = { hhHeat: false } before the scripts load. */
(function () {
  const H = (window.HHHeat = { on: !(window.ENV && window.ENV.hhHeat === false) });
  const SEG = 7, NODES = (SEG + 1) * 2, V = () => new THREE.Vector3();
  const VERT = `uniform vec4 uRect; void main(){ gl_Position = vec4(mix(uRect.xy, uRect.zw, position.xy), 0.0, 1.0); }`;
  const FRAG = `
    uniform sampler2D uPic; uniform vec4 uP[${NODES}]; uniform vec4 uQ[${NODES}]; uniform vec4 uClip; uniform vec2 uFrom; uniform float uSize, uT, uOn, uSoot, uWave; uniform int uTaps;
    float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y) * 2.0 - 1.0; }
    vec3 pic(vec2 px){ px = clamp(px, uClip.xy + 0.5, uClip.zw - 0.5); return texture2D(uPic, (px - uFrom) / uSize).rgb; }
    void main(){
      if (uOn < 0.5) discard;
      vec2 px = gl_FragCoord.xy; float heat = 0.0, best = 0.0, along = 0.0, side = 0.0, dep = 1.0, seed = 0.0; vec2 dir = vec2(0.0, 1.0); float met = 1.0;
      for (int i = 0; i < ${NODES - 1}; i++) {
        if (i == ${SEG}) continue; vec4 a = uP[i], b = uP[i + 1]; if (a.w < 0.0 || b.w < 0.0) continue;
        vec2 ab = b.xy - a.xy; float L2 = max(dot(ab, ab), 0.01), t = clamp(dot(px - a.xy, ab) / L2, 0.0, 1.0); vec2 off = px - a.xy - ab * t; float r = mix(a.z, b.z, t), d = length(off) / r;
        if (d >= 1.0) continue; float q = 1.0 - d * d, h = q * q * mix(a.w, b.w, t);
        heat = heat + h - heat * h * 0.85;
        if (h > best) { best = h; along = mix(uQ[i].x, uQ[i + 1].x, t); dir = ab / sqrt(L2); side = dot(off, vec2(-dir.y, dir.x)) / r; dep = mix(uQ[i].y, uQ[i + 1].y, t); met = mix(uQ[i].z, uQ[i + 1].z, t); seed = i > ${SEG} ? 37.0 : 0.0; }
      }
      if (heat < 0.004) discard;
      // ripples travel down the plume and break up as they go
      float w = 0.55 + 0.45 * noise(vec2(along * 1.3 - uT * 3.1 + seed, side * 1.4));
      vec2 p = vec2(along * 3.6 - uT * 10.0 + seed, side * 2.3), k = p * 2.2 + vec2(-uT * 6.0, 7.7);
      float across = noise(p) + 0.55 * noise(k), down = noise(p + 19.7) + 0.5 * noise(k + 31.3);
      float amp = smoothstep(0.0, 0.42, heat) * w * uWave * met; vec2 bend = (vec2(-dir.y, dir.x) * across + dir * down * 0.45) * amp;
      vec2 at = px + bend; vec3 c = pic(at); float n = 1.0, blur = 0.085 * amp + 0.35 * smoothstep(0.1, 0.8, heat);
      if (uTaps > 0) { for (int j = 0; j < 6; j++) { if (j >= uTaps) break; float g = float(j) * 2.399 + across * 2.0; c += pic(at + vec2(cos(g), sin(g)) * blur * (0.6 + 0.17 * float(j))); n += 1.0; } c /= n; }
      c *= 1.0 + clamp(across * 0.045, -0.045, 0.05) * smoothstep(0.05, 0.7, heat); // light bunches up and thins out, so it reads against plain sky too
      float haze = heat * uSoot * (0.65 + 0.5 * noise(vec2(along * 1.1 - uT * 2.6 + seed, side * 0.9)));
      c = mix(c, vec3(0.30, 0.31, 0.33), clamp(haze, 0.0, 0.5));
      gl_FragDepthEXT = dep; gl_FragColor = vec4(c, 1.0);
    }`;
  H.bend = 0.21; // how hard the picture bends, as a share of the plume's width
  // Drawing order: scenery first, then the heat, then the aircraft. So the scenery ripples and the helicopter itself always stays crisp.
  const ORDER = 500;
  H.lift = function (obj) {
    let top = obj; while (top.parent && !top.parent.isScene) top = top.parent;
    top.traverse((o) => { if (o.material && !o.isSprite && o.renderOrder < ORDER && !(Array.isArray(o.material) ? o.material : [o.material]).some((m) => m.transparent)) o.renderOrder += ORDER + 100; });
  };
  const quad = new THREE.PlaneGeometry(1, 1); quad.translate(0.5, 0.5, 0);
  const pics = new Map(); // one reusable picture per size, shared by every aircraft
  function picture(px) { const s = px <= 128 ? 128 : px <= 256 ? 256 : px <= 512 ? 512 : px <= 1024 ? 1024 : 2048; let t = pics.get(s); if (!t) { t = new THREE.FramebufferTexture(s, s, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; pics.set(s, t); } return [t, s]; }
  const size = new THREE.Vector2(), at = new THREE.Vector2(), v = V(), w = V();
  function draw(renderer, scene, cam) { // runs just before this patch is drawn, once per camera
    const S = this.userData.heat, u = this.material.uniforms; u.uOn.value = 0; if (renderer.getRenderTarget()) return;
    renderer.getDrawingBufferSize(size); const f = cam.projectionMatrix.elements[5] * size.y * 0.5; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, big = 0;
    for (let i = 0; i < NODES; i++) {
      const n = S.nodes[i], P = u.uP.value[i], Q = u.uQ.value[i]; if (!n.on) { P.w = -1; continue; }
      v.copy(n.p).applyMatrix4(cam.matrixWorldInverse); const z = -v.z; if (z < cam.near * 1.5) { P.w = -1; continue; } w.copy(v).applyMatrix4(cam.projectionMatrix); const X = (w.x * 0.5 + 0.5) * size.x, Y = (w.y * 0.5 + 0.5) * size.y, r = (n.r * f) / z;
      P.set(X, Y, Math.max(r, 0.5), n.h * (1 - THREE.MathUtils.smoothstep(z, 90, 170))); Q.set(n.a, w.z * 0.5 + 0.5, clamp((n.r * f) / z * H.bend, 0, 26 * (size.y / 1080)), 0); if (P.w <= 0) { P.w = -1; continue; }
      x0 = Math.min(x0, X - r); y0 = Math.min(y0, Y - r); x1 = Math.max(x1, X + r); y1 = Math.max(y1, Y + r); big = Math.max(big, r);
    }
    x0 = Math.floor(Math.max(0, x0)); y0 = Math.floor(Math.max(0, y0)); x1 = Math.ceil(Math.min(size.x, x1)); y1 = Math.ceil(Math.min(size.y, y1)); if (x1 - x0 < 3 || y1 - y0 < 3 || big < 2) return;
    const m = 18, X0 = Math.max(0, x0 - m), Y0 = Math.max(0, y0 - m), X1 = Math.min(size.x, x1 + m), Y1 = Math.min(size.y, y1 + m), [t, s] = picture(Math.max(X1 - X0, Y1 - Y0)); const px = Math.max(0, Math.min(X0, size.x - s)), py = Math.max(0, Math.min(Y0, size.y - s));
    renderer.copyFramebufferToTexture(at.set(px, py), t); u.uPic.value = t; u.uSize.value = s; u.uFrom.value.set(px, py); u.uClip.value.set(X0, Y0, X1, Y1); u.uRect.value.set((x0 / size.x) * 2 - 1, (y0 / size.y) * 2 - 1, (x1 / size.x) * 2 - 1, (y1 / size.y) * 2 - 1); u.uOn.value = 1; this.material.uniformsNeedUpdate = true;
  }
  const clamp = (a, b, c) => Math.max(b, Math.min(c, a));
  H.make = function () {
    const u = { uPic: { value: null }, uP: { value: Array.from({ length: NODES }, () => new THREE.Vector4(0, 0, 1, -1)) }, uQ: { value: Array.from({ length: NODES }, () => new THREE.Vector4()) }, uClip: { value: new THREE.Vector4() }, uRect: { value: new THREE.Vector4() }, uFrom: { value: new THREE.Vector2() }, uSize: { value: 1 }, uT: { value: 0 }, uOn: { value: 0 }, uSoot: { value: 0 }, uWave: { value: 1 }, uTaps: { value: 5 } };
    const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, transparent: false, depthWrite: false, depthTest: true, blending: THREE.NoBlending, extensions: { fragDepth: true }, toneMapped: false });
    const mesh = new THREE.Mesh(quad, mat); mesh.frustumCulled = false; mesh.renderOrder = ORDER; mesh.castShadow = mesh.receiveShadow = false; mesh.userData._noCelOutline = true; mesh.onBeforeRender = draw; mesh.userData.heat = { nodes: Array.from({ length: NODES }, () => ({ p: V(), r: 1, h: 0, a: 0, on: false })), vel: V() }; return mesh;
  };
  const pos = V(), dir = V(), slip = V();
  // ports: where the exhausts are. Air stands still while the helicopter moves on, so the plume streams back and gets pushed down by the rotor.
  H.place = function (mesh, ports, obj, vel, power, dt, time) {
    const mat4 = obj.matrixWorld; if ((mesh.userData.look = (mesh.userData.look || 0) - 1) <= 0) { mesh.userData.look = 45; H.lift(obj); } // models and liveries can arrive late, so look again now and then
    const S = mesh.userData.heat, u = mesh.material.uniforms, q = window.HHLook && window.HHLook.quality ? window.HHLook.quality() : 'high'; S.vel.lerp(vel || slip.set(0, 0, 0), 1 - Math.exp(-5 * dt)); slip.copy(S.vel).multiplyScalar(-1); const sp = slip.length(); if (sp > 9) slip.multiplyScalar((9 + (sp - 9) * 0.12) / sp);
    const thin = 1 / (1 + sp * 0.018); let soot = 0;
    for (let k = 0; k < 2; k++) {
      const c = ports[k]; for (let i = 0; i <= SEG; i++) S.nodes[k * (SEG + 1) + i].on = !!c; if (!c) continue; soot = Math.max(soot, c.isPiston ? 0.10 : 0.03);
      pos.set(c.pos[0], c.pos[1], c.pos[2]).applyMatrix4(mat4); dir.set(c.dir[0], c.dir[1], c.dir[2]).transformDirection(mat4); const life = c.isPiston ? 0.42 : 0.62, jet = (c.isPiston ? 5 : 11) * (0.7 + 0.35 * power); let run = 0;
      for (let i = 0; i <= SEG; i++) {
        const n = S.nodes[k * (SEG + 1) + i], f = i / SEG, a = f * f * 0.45 + f * 0.55, age = a * life, throwd = (jet * (1 - Math.exp(-3.4 * age))) / 3.4; v.copy(n.p);
        n.p.copy(pos).addScaledVector(dir, throwd).addScaledVector(slip, age * 0.8); n.p.y += -0.7 * age + 1.0 * age * age; n.r = c.radius * (1.3 + 3.6 * a); if (i) run += n.p.distanceTo(S.nodes[k * (SEG + 1) + i - 1].p); n.a = run; n.h = Math.min(1, 0.35 + 5 * f) * Math.pow(1 - f, 0.85) * (0.6 + 0.4 * Math.min(1.2, power)) * thin;
      }
    }
    u.uT.value = time % 600; u.uSoot.value = soot; u.uTaps.value = q === 'low' ? 0 : q === 'medium' ? 3 : 6; mesh.visible = true;
  };
})();
