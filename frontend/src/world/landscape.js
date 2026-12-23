import * as THREE from 'three'
import { V, NOISE, clamp, smooth, rng, softTexture } from './util'

/* ---------------------------------------------------------------- noise */
const P = new Uint8Array(512)
{ const r = rng(90), a = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } for (let i = 0; i < 512; i++) P[i] = a[i & 255] }
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10)
const G = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7071, 0.7071], [-0.7071, 0.7071], [0.7071, -0.7071], [-0.7071, -0.7071]]
function perlin(x, y) {
  const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, u = fade(fx), v = fade(fy)
  const d = (ix, iy) => { const g = G[P[P[(X + ix) & 255] + ((Y + iy) & 255)] & 7]; return g[0] * (fx - ix) + g[1] * (fy - iy) }
  const a = d(0, 0), b = d(1, 0), c = d(0, 1), e = d(1, 1)
  return (a + u * (b - a) + v * (c + u * (e - c) - (a + u * (b - a)))) * 1.5
}
function ridged(x, y) {
  let s = 0, a = 0.55, w = 1
  for (let i = 0; i < 6; i++) { let n = 1 - Math.abs(perlin(x, y)); n = n * n * w; w = clamp(n * 1.7); s += n * a; const t = x; x = x * 1.72 + y * 1.1 + 11.3; y = y * 1.72 - t * 1.1 + 4.7; a *= 0.47 }
  return s
}

/* ground height at any point; the valley in front of the station stays open */
export function groundHeight(x, z) {
  const dz = z - 40, r = Math.hypot(x * 1.25, dz * (z > 40 ? 0.62 : 1))
  const mount = smooth(150, 520, r)
  const back = 1 + 0.55 * smooth(-60, -420, z)
  const station = Math.max(smooth(34, 80, Math.abs(x)), smooth(20, 60, z), smooth(-122, -170, z))
  let h = -1.7 + perlin(x * 0.012, z * 0.012) * 3.2 * station + perlin(x * 0.05 + 9, z * 0.022) * 0.7 * station + perlin(x * 0.2, z * 0.07) * 0.14
  const path = Math.exp(-(x * x) / 130) * smooth(4, 20, z) * (1 - smooth(170, 230, z))
  h = h * (1 - path) + path * (-1.75 + perlin(x * 0.3, z * 0.1) * 0.05)
  // drifts banked against the walls
  const wall = Math.exp(-Math.pow((Math.abs(x) - 25.5) / 3.4, 2)) * smooth(2, -8, z) * smooth(-118, -40, z)
  h += wall * (1.1 + perlin(z * 0.13, 3) * 0.8)
  if (mount > 0) h += mount * back * (ridged(x * 0.0036 + 3.1, z * 0.0036 + 1.7) * 175 - 48 + ridged(x * 0.017, z * 0.017) * 14)
  return h
}

export function createTerrain(pools) {
  const A = 420, R = 250, rMax = 1150, pos = new Float32Array(A * R * 3), idx = []
  for (let j = 0; j < R; j++) {
    const t = j / (R - 1), rad = Math.pow(t, 2.15) * rMax + t * 2
    for (let i = 0; i < A; i++) {
      const a = (i / A) * Math.PI * 2, x = Math.sin(a) * rad, z = 60 + Math.cos(a) * rad, k = (j * A + i) * 3
      pos[k] = x; pos[k + 1] = groundHeight(x, z); pos[k + 2] = z
    }
  }
  for (let j = 0; j < R - 1; j++) for (let i = 0; i < A; i++) {
    const a = j * A + i, b = j * A + ((i + 1) % A), c = a + A, d = b + A
    idx.push(a, c, b, b, c, d)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals()

  const mat = new THREE.MeshStandardMaterial({ color: '#dcecf8', roughness: 0.86, metalness: 0 })
  const uniforms = { uTime: { value: 0 }, uPools: { value: pools.map((p) => new THREE.Vector4(...p)) }, uGust: { value: 1 }, uPoolPower: { value: 1 } }
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position; vWN = normal;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec3 vWN; uniform float uTime; uniform float uGust; uniform float uPoolPower; uniform vec4 uPools[${pools.length}];\n${NOISE}`)
      .replace('#include <color_fragment>', `
        float dist = length(vW - cameraPosition);
        float slope = 1.0 - normalize(vWN).y;
        float n1 = fbm(vW.xz * 0.035), n2 = fbm(vec2(vW.x + vW.z, vW.y * 2.2) * 0.09);
        float rock = smoothstep(0.30, 0.54, slope + (n1 - 0.5) * 0.34 + (n2 - 0.5) * 0.26) * smoothstep(6.0, 26.0, vW.y);
        vec3 snowC = mix(vec3(0.44, 0.62, 0.82), vec3(0.86, 0.94, 1.0), 0.15 + 0.85 * n1);
        diffuseColor.rgb = mix(snowC, vec3(0.045, 0.075, 0.115) * (0.6 + n2), rock);
      `)
      .replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        { // wind-carved surface (sastrugi) close to the camera, rock relief far away
          float near = exp(-dist * 0.012);
          vec2 q = vec2(vW.x * 0.55, vW.z * 1.7) + n1 * 2.0;
          float e = 0.12;
          float b0 = fbm(q), bx = fbm(q + vec2(e, 0.0)), bz = fbm(q + vec2(0.0, e));
          vec3 bump = vec3(b0 - bx, 0.0, b0 - bz) * 1.9 * near;
          float m0 = fbm(vW.xz * 0.12), mx = fbm(vW.xz * 0.12 + vec2(0.14, 0.0)), mz = fbm(vW.xz * 0.12 + vec2(0.0, 0.14));
          bump += vec3(m0 - mx, 0.0, m0 - mz) * 2.2 * smoothstep(5.0, 40.0, vW.y);
          normal = normalize(normal + mat3(viewMatrix) * bump);
        }`)
      .replace('#include <emissivemap_fragment>', `
        #include <emissivemap_fragment>
        vec3 pool = vec3(0.0);
        for (int i = 0; i < ${pools.length}; i++) { vec2 d = (vW.xz - uPools[i].xy) / uPools[i].z; float a = 1.0 / (1.0 + dot(d, d) * 6.0); pool += a * a * uPools[i].w * vec3(0.16, 0.66, 0.95); }
        totalEmissiveRadiance += pool * uPoolPower * diffuseColor.rgb;
        // spindrift: streams of loose snow running over the surface
        vec2 w = vec2(vW.x * 0.045 - uTime * 0.85 * uGust, vW.z * 0.2 + uTime * 0.1);
        float drift = smoothstep(0.52, 0.86, fbm(w + fbm(vW.xz * 0.03) * 1.6)) * exp(-dist * 0.006) * (1.0 - rock) * smoothstep(9.0, 2.0, vW.y);
        totalEmissiveRadiance += drift * vec3(0.10, 0.17, 0.24) * (1.0 + 2.0 * length(pool));
        // ice crystals catching the light
        vec2 cell = floor(vW.xz * 26.0); float sp = h21(cell);
        float tw = step(0.9965, sp) * (0.5 + 0.5 * sin(uTime * 2.0 + sp * 900.0 + dot(normalize(vViewPosition), vec3(40.0, 60.0, 20.0)))) * exp(-dist * 0.05);
        totalEmissiveRadiance += tw * vec3(0.7, 0.95, 1.2) * (0.5 + 3.0 * length(pool));
      `)
  }
  const mesh = new THREE.Mesh(geo, mat)
  mesh.layers.set(1); mesh.receiveShadow = true; mesh.frustumCulled = false
  return { mesh, uniforms }
}

/* ------------------------------------------------------------------ sky */
export function createSky(moonDir) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTime: { value: 0 }, uMoon: { value: moonDir }, uAurora: { value: 1 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `${NOISE}
      varying vec3 vD; uniform float uTime; uniform vec3 uMoon; uniform float uAurora;
      vec3 srgb(vec3 c){ return pow(c, vec3(2.2)); }
      void main(){
        vec3 d = normalize(vD); float y = d.y;
        vec3 col = mix(srgb(vec3(0.075,0.205,0.330)), srgb(vec3(0.043,0.125,0.220)), smoothstep(0.02, 0.32, y));
        col = mix(col, srgb(vec3(0.027,0.082,0.155)), smoothstep(0.25, 0.85, y));
        col += srgb(vec3(0.22,0.47,0.62)) * exp(-max(y, 0.0) * 9.0) * 0.42;
        // stars
        vec2 sp = vec2(atan(d.x, d.z) * 95.0, asin(clamp(y,-1.0,1.0)) * 95.0); vec2 c = floor(sp), f = fract(sp) - 0.5;
        float r = h21(c); vec2 o = (vec2(h21(c + 7.0), h21(c + 13.0)) - 0.5) * 0.6;
        float star = step(0.93, r) * smoothstep(0.11, 0.0, length((f - o) * vec2(max(cos(asin(y)), 0.3), 1.0)));
        col += star * (0.35 + 0.9 * pow(h21(c + 3.0), 4.0)) * (0.75 + 0.25 * sin(uTime * 1.7 + r * 80.0)) * vec3(0.75,0.9,1.0) * smoothstep(0.04, 0.3, y);
        // aurora curtains in glacier blue
        float az = atan(d.x, -d.z), au = 0.0;
        for (int i = 0; i < 3; i++) { float k = float(i);
          float base = 0.20 + 0.085 * k + 0.07 * sin(az * (1.7 + k * 0.6) + k * 2.1 + uTime * 0.035) + 0.05 * (fbm(vec2(az * 2.4 + k * 5.0, uTime * 0.03)) - 0.5);
          float h = y - base; float ray = 0.35 + 0.65 * vnoise(vec2(az * 46.0 + k * 9.0 + sin(uTime * 0.1 + az * 4.0), uTime * 0.12));
          float env = smoothstep(1.15, 0.1, abs(az - 0.25 - k * 0.3)) * (0.35 + 0.65 * fbm(vec2(az * 3.0 - uTime * 0.03, k)));
          au += smoothstep(-0.006, 0.02, h) * exp(-max(h, 0.0) * (8.0 - k * 1.3)) * ray * env * (0.8 - k * 0.18); }
        col += au * mix(vec3(0.05,0.40,0.60), vec3(0.08,0.20,0.56), smoothstep(0.16, 0.5, y)) * 0.62 * uAurora;
        // moon behind thin cloud
        float m = max(dot(d, uMoon), 0.0);
        col += vec3(0.75,0.9,1.0) * (smoothstep(0.99976, 0.99984, m) * 1.5) + vec3(0.30,0.58,0.80) * (pow(m, 700.0) * 0.35 + pow(m, 40.0) * 0.07);
        float cl = fbm(vec2(az * 2.2 + uTime * 0.004, y * 9.0)) ; col = mix(col, srgb(vec3(0.12,0.27,0.40)), smoothstep(0.45, 0.8, cl) * 0.5 * smoothstep(0.5, 0.05, y));
        gl_FragColor = vec4(col, 1.0);
      }`
  })
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat)
  mesh.frustumCulled = false; mesh.renderOrder = -10; mesh.layers.set(1)
  return { mesh, uniforms: mat.uniforms }
}

/* ------------------------------------------------------------- snowfall */
// Three depth layers of GPU particles. Every flake lives in a volume that
// wraps around the camera, so it regenerates forever, and is discarded when
// it would fall inside the building.
export function createSnow() {
  const group = new THREE.Group(), shared = { uTime: { value: 0 }, uScale: { value: 800 }, uGust: { value: 1 }, uFall: { value: 0 }, uWindOffset: { value: new THREE.Vector3() }, uAmount: { value: 1 } }
  const layers = [
    { n: 20000, box: V(130, 60, 130), size: [0.07, 0.2], speed: [1.3, 2.4], alpha: 0.72, near: 6 },
    { n: 13000, box: V(48, 28, 48), size: [0.03, 0.1], speed: [0.9, 1.9], alpha: 0.85, near: 1.2 },
    { n: 1500, box: V(14, 9, 14), size: [0.014, 0.042], speed: [0.7, 1.4], alpha: 0.55, near: 0.3 }
  ]
  const r = rng(12)
  layers.forEach((L) => {
    const p = new Float32Array(L.n * 3), d = new Float32Array(L.n * 4)
    for (let i = 0; i < L.n; i++) {
      p[i * 3] = r() * L.box.x; p[i * 3 + 1] = r() * L.box.y; p[i * 3 + 2] = r() * L.box.z
      d[i * 4] = L.size[0] + Math.pow(r(), 2.2) * (L.size[1] - L.size[0]); d[i * 4 + 1] = L.speed[0] + r() * (L.speed[1] - L.speed[0]); d[i * 4 + 2] = r() * 6.283; d[i * 4 + 3] = 0.6 + r() * 0.9
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aD', new THREE.BufferAttribute(d, 4))
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.NormalBlending,
      uniforms: { ...shared, uBox: { value: L.box }, uAlpha: { value: L.alpha }, uNear: { value: L.near } },
      vertexShader: `attribute vec4 aD; uniform float uTime, uScale, uNear; uniform vec3 uBox, uWindOffset; uniform float uGust; varying float vA; varying float vL;
        void main(){
          vec3 p = position;
          p.y -= uTime * aD.y;
          p.xz += uWindOffset.xz * aD.w;
          p.x += sin(uTime * 0.7 * aD.w + aD.z) * 0.7; p.z += cos(uTime * 0.55 * aD.w + aD.z * 1.7) * 0.6; p.y += sin(uTime * 0.9 + aD.z * 3.0) * 0.18;
          vec3 rel = mod(p - cameraPosition, uBox) - uBox * 0.5; vec3 w = cameraPosition + rel;
          bool hall = abs(w.x) < 22.4 && w.z < 5.2 && w.z > -45.0 && w.y < 13.6 && (w.z < 0.2 || (abs(w.x) < 5.0 && w.y < 6.4));
          bool vault = abs(w.x) < 8.6 && w.z <= -44.0 && w.z > -80.0 && w.y < 7.6;
          bool dome = length(w - vec3(0.0, -1.0, -96.0)) < 20.4;
          vec4 mv = viewMatrix * vec4(w, 1.0); float dist = -mv.z;
          vec3 e = abs(rel) / (uBox * 0.5);
          vA = smoothstep(uNear * 0.4, uNear, dist) * (1.0 - smoothstep(0.78, 1.0, max(e.x, max(e.y, e.z))));
          float px = aD.x * uScale / max(dist, 0.1);
          vA *= clamp(px / 1.6, 0.25, 1.0); gl_PointSize = clamp(px, 1.4, 46.0);
          vL = exp(-length(w - vec3(0.0, 4.0, 4.0)) * 0.045);
          gl_Position = projectionMatrix * mv;
          if (hall || vault || dome || w.y < -1.6) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; }
        }`,
      fragmentShader: `uniform float uAlpha, uAmount; varying float vA; varying float vL;
        void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.12, d) * vA * uAlpha * uAmount; if (a < 0.01) discard; gl_FragColor = vec4(mix(vec3(0.62,0.78,0.92), vec3(0.72,1.05,1.2), clamp(vL * 1.6, 0.0, 1.0)), a); }`
    })
    const pts = new THREE.Points(g, m)
    pts.frustumCulled = false; pts.layers.set(1); pts.renderOrder = 20
    group.add(pts)
  })
  return {
    group, uniforms: shared,
    update(dt, t, gust) {
      shared.uTime.value = t
      shared.uWindOffset.value.x += dt * (2.3 + 1.6 * Math.sin(t * 0.23) + 0.9 * Math.sin(t * 0.71)) * gust
      shared.uWindOffset.value.z += dt * (0.7 + 0.8 * Math.sin(t * 0.17 + 1)) * gust
    }
  }
}

/* ------------------------------------------------------- drifting fog */
export function createFogBanks() {
  const group = new THREE.Group(), r = rng(5), uniforms = { uTime: { value: 0 }, uPower: { value: 1 } }
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms,
    vertexShader: 'attribute vec3 aO; attribute vec4 aS; varying vec2 vU; varying float vF; varying float vK; varying float vL; uniform float uTime; void main(){ vU = uv; vec3 c = aO; c.x = mod(c.x + uTime * aS.z + 170.0, 340.0) - 170.0; vK = aS.w; vF = smoothstep(170.0, 120.0, abs(c.x)); vec4 mv = viewMatrix * vec4(c, 1.0); vF *= smoothstep(12.0, 46.0, -mv.z); vL = exp(-length(c.xz - vec2(0.0, 4.0)) * 0.03); mv.xy += position.xy * aS.xy; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `${NOISE} varying vec2 vU; varying float vF; varying float vK; varying float vL; uniform float uTime, uPower;
      void main(){ vec2 p = vU * 2.0 - 1.0; float m = smoothstep(1.0, 0.0, length(p * vec2(1.0, 1.0))); float n = fbm(vU * vec2(4.0, 2.2) + vec2(vK * 9.0 - uTime * 0.05, uTime * 0.02));
        gl_FragColor = vec4(mix(vec3(0.075,0.16,0.25), vec3(0.10,0.34,0.46), vL), m * m * smoothstep(0.2, 0.8, n) * vF * 0.42 * uPower); }`
  })
  const n = 34, q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry()
  g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv)
  const o = new Float32Array(n * 3), s = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) { const z = -150 + r() * 330; o.set([(r() - 0.5) * 340, 0.5 + r() * 5, z], i * 3); s.set([70 + r() * 60, 11 + r() * 12, 1.2 + r() * 2.4, r()], i * 4) }
  g.setAttribute('aO', new THREE.InstancedBufferAttribute(o, 3)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.layers.set(1); mesh.renderOrder = 15
  group.add(mesh)
  return { group, uniforms }
}

/* halos around lamps, seen through airborne snow */
export function createHalos(list) {
  const pos = new Float32Array(list.length * 3), dat = new Float32Array(list.length * 4), c = new THREE.Color()
  list.forEach(([x, y, z, size, color, power, blink = 0], i) => { c.set(color); pos.set([x, y, z], i * 3); dat.set([c.r * power, c.g * power, c.b * power, blink ? -size : size], i * 4) })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aC', new THREE.BufferAttribute(dat, 4))
  const uniforms = { uTime: { value: 0 }, uScale: { value: 800 }, uMap: { value: softTexture() }, uPower: { value: 1 } }
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: 'attribute vec4 aC; uniform float uTime, uScale, uPower; varying vec3 vC; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); float b = aC.w < 0.0 ? 0.15 + 0.85 * pow(0.5 + 0.5 * sin(uTime * 2.4), 6.0) : 1.0; float s = abs(aC.w); vC = aC.rgb * b * uPower * smoothstep(1.0, 7.0, -mv.z); gl_PointSize = min(s * uScale / max(-mv.z, 0.1), 420.0); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform sampler2D uMap; varying vec3 vC; void main(){ float a = texture2D(uMap, gl_PointCoord).a; gl_FragColor = vec4(vC * a, a); }'
  })
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.layers.set(1); pts.renderOrder = 18
  return { mesh: pts, uniforms }
}
