import * as THREE from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import { Builder, V, NOISE, rng } from './util'
import { DESKS, SEATS } from './analysts'

/* polished floor: real-time planar reflection, softened and faded */
export function createFloor() {
  const s = new THREE.Shape()
  s.moveTo(22, 0); s.lineTo(3.9, 0); s.lineTo(3.9, -5.8); s.lineTo(-3.9, -5.8); s.lineTo(-3.9, 0); s.lineTo(-22, 0); s.lineTo(-22, 45); s.lineTo(-8, 45); s.lineTo(-8, 78.3)
  for (let i = 0; i <= 48; i++) { const a = -Math.PI / 2 - 0.44 - (i / 48) * (Math.PI * 2 - 0.88); s.lineTo(Math.cos(a) * 19.6, 96 + Math.sin(a) * 19.6) }
  s.lineTo(8, 78.3); s.lineTo(8, 45); s.lineTo(22, 45); s.closePath()
  const shader = {
    name: 'PolarFloor',
    uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uTint: { value: new THREE.Color('#29D9F2') }, uAlert: { value: 0 }, uTime: { value: 0 } },
    vertexShader: 'uniform mat4 textureMatrix; varying vec4 vUvP; varying vec3 vW; void main(){ vUvP = textureMatrix * vec4(position,1.0); vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${NOISE} uniform sampler2D tDiffuse; uniform vec3 uTint; uniform float uAlert, uTime; varying vec4 vUvP; varying vec3 vW;
      void main(){
        vec2 uv = vUvP.xy / vUvP.w; vec3 view = cameraPosition - vW; float d = length(view); float fr = pow(1.0 - clamp(view.y / d, 0.0, 1.0), 3.0);
        vec3 r = vec3(0.0); float sum = 0.0; float sp = 0.0016 + 0.0035 * fbm(vW.xz * 3.0);
        for (int i = -2; i <= 2; i++) for (int j = -1; j <= 1; j++) { vec2 o = vec2(float(j) * 0.8, float(i) * 1.9) * sp; float w = 1.0 / (1.0 + float(i*i + j*j)); r += min(texture2D(tDiffuse, uv + o).rgb, vec3(3.0)) * w; sum += w; }
        r /= sum;
        vec2 g = abs(fract(vW.xz / 2.2) - 0.5) * 2.2; float aa = fwidth(vW.x) + fwidth(vW.z); float line = 1.0 - smoothstep(0.012, 0.02 + aa, 1.1 - max(g.x, g.y));
        vec3 base = mix(vec3(0.010,0.030,0.056), vec3(0.018,0.050,0.085), vnoise(floor(vW.xz / 2.2) * 3.1));
        base += uTint * 0.018 * (1.0 + uAlert * 1.2);
        vec3 c = base * (1.0 - line * 0.6) + r * mix(0.20, 0.72, fr) * (1.0 - line * 0.5);
        c = mix(vec3(0.02,0.06,0.10), c, exp(-d * 0.012));
        gl_FragColor = vec4(c, 1.0);
      }`
  }
  const mirror = new Reflector(new THREE.ShapeGeometry(s, 8), { textureWidth: 768, textureHeight: 432, clipBias: 0.002, shader, multisample: 0 })
  mirror.rotation.x = -Math.PI / 2; mirror.position.y = 0.015; mirror.layers.set(1)
  return mirror
}

function rackFace(w, h, shared) {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
    uniforms: { uTime: shared.uTime, uAlert: shared.uAlert, uSafe: shared.uSafe, uSize: { value: new THREE.Vector2(w, h) } },
    vertexShader: 'varying vec2 vP; uniform vec2 uSize; varying float vD; void main(){ vP = uv * uSize; vec4 mv = modelViewMatrix * vec4(position,1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `${NOISE} varying vec2 vP; varying float vD; uniform float uTime, uAlert, uSafe;
      void main(){
        vec2 rack = vec2(vP.x / 0.92, vP.y / 0.115); vec2 c = vec2(floor(rack.x), floor(rack.y)); vec2 f = fract(rack);
        float body = step(0.03, f.x) * step(f.x, 0.97) * step(0.08, f.y);
        vec3 col = mix(vec3(0.004,0.010,0.018), vec3(0.020,0.045,0.075) * (0.7 + 0.5 * h21(c)), body);
        float slots = step(0.5, fract(f.x * 26.0)) * step(0.3, f.y) * step(f.y, 0.75) * step(0.28, f.x) * step(f.x, 0.8); col *= 1.0 - 0.45 * slots * body;
        float k = floor(f.x * 22.0); vec2 lf = vec2(fract(f.x * 22.0), f.y); float seed = h21(vec2(k, c.y) + c.x * 17.0);
        float on = step(0.35, h21(vec2(seed * 91.0, floor(uTime * (1.5 + seed * 7.0)))));
        float led = step(k, 5.0) * step(0.42, seed) * smoothstep(0.42, 0.18, length((lf - vec2(0.5, 0.52)) * vec2(1.0, 0.8))) * on * step(0.05, f.x);
        float hot = step(1.0 - 0.75 * uAlert * (1.0 - uSafe), h21(vec2(k + 4.0, c.y * 3.0) + c.x));
        vec3 lc = mix(mix(vec3(0.16,0.85,0.95), vec3(0.62,0.86,0.96), step(0.6, seed)), vec3(1.0,0.12,0.20), hot);
        col += lc * led * 2.6 * body + lc * 0.018 * exp(-abs(fract(f.x) - 0.12) * 9.0);
        float bar = step(0.86, f.x) * step(f.x, 0.89) * body; col += lc * bar * 0.55;
        gl_FragColor = vec4(mix(col, vec3(0.012,0.045,0.075), 1.0 - exp(-vD * 0.022)), 1.0);
      }`
  }))
}

export function createInterior(mats, screens, shared) {
  const root = new THREE.Group(), B = new Builder(), r = rng(21)
  const monitorB = screens.desks.map(() => new Builder())

  /* lobby ---------------------------------------------------------- */
  for (const z of [-3.2, -6.4]) { // security arches the camera walks through
    const o = [[-4.4, 0], [-4.4, 3.5], [-3.4, 4.35], [3.4, 4.35], [4.4, 3.5], [4.4, 0], [4.05, 0], [4.05, 3.38], [3.27, 4.05], [-3.27, 4.05], [-4.05, 3.38], [-4.05, 0]]
    B.extrude('dark', o, 0.45, 0, 0, z - 0.2)
    const inner = [[-4.03, 0.05], [-4.03, 3.36], [-3.26, 4.03], [3.26, 4.03], [4.03, 3.36], [4.03, 0.05]]
    for (let i = 0; i < 5; i++) B.beam('alarm', V(...inner[i], z), V(...inner[i + 1], z), 0.05)
  }
  for (const s of [-1, 1]) {
    B.box('glass', 13.2, 4.3, 0.06, s * 11.4, 2.2, -9.6); for (let x = 4.8; x <= 18; x += 3.3) B.box('steel', 0.1, 4.4, 0.16, s * x, 2.2, -9.6)
    B.box('steel', 17.2, 0.14, 0.18, s * 13.4, 0.07, -9.6)
    // galleries wrap the front and sides
    for (const y of [4.55, 8.85]) { B.box('deep', 14.8, 0.28, 8.6, s * 14.6, y, -4.9).box('ice', 13.8, 0.03, 0.2, s * 14.4, y - 0.16, -3).box('ice', 13.8, 0.03, 0.2, s * 14.4, y - 0.16, -6.6); B.box('alarm', 0.06, 0.08, 8.6, s * 7.18, y, -4.9) }
    B.box('glass', 0.04, 1.05, 8.4, s * 7.3, 5.25, -4.9).box('steel', 0.07, 0.05, 8.4, s * 7.3, 5.8, -4.9)
    B.box('deep', 4.6, 0.28, 34, s * 19.8, 4.55, -26.2).box('alarm', 0.06, 0.08, 34, s * 17.48, 4.55, -26.2)
    B.box('glass', 0.04, 1.05, 34, s * 17.6, 5.25, -26.2).box('steel', 0.07, 0.05, 34, s * 17.6, 5.8, -26.2)
    B.box('ice', 0.22, 0.03, 33, s * 19.6, 4.39, -26.2)
    for (let z = -10; z > -43; z -= 8) {
      B.box('dark', 0.5, 13, 0.8, s * 16.9, 6.5, z).box('alarm', 0.05, 3.4, 0.1, s * 16.62, 2.2, z).box('alarm', 0.05, 2.6, 0.1, s * 16.62, 8, z)
      B.beam('dark', V(s * 16.9, 9.6, z), V(s * 12.4, 12.7, z), 0.4, 0.5)
      B.cyl('redlamp', 0.12, 0.12, 0.05, s * 16.6, 10.4, z, 12) // beacon seats, animated lenses are added below
    }
    // low consoles and cabinets under the galleries
    for (let z = -12; z > -40; z -= 3.6) { B.box('rack', 1.1, 2.1, 3.1, s * 20.9, 1.05, z); for (let i = 0; i < 5; i++) B.box(i % 2 ? 'edge' : 'soft', 0.03, 0.03, 0.6 + r() * 1.6, s * 20.33, 0.5 + i * 0.34, z + (r() - 0.5)) }
  }
  // reception
  B.at(-11, 0, -4.8, 0.25, () => { B.box('white', 4.6, 1.05, 0.9, 0, 0.52, 0).box('alarm', 4.4, 0.05, 0.05, 0, 0.1, 0.47).box('dark', 4.8, 0.07, 1.05, 0, 1.08, 0) })
  for (let i = 0; i < 3; i++) B.at(10.5 + i * 2.3, 0, -3.1 - i * 0.4, -0.2, () => { B.box('fabric', 1.9, 0.42, 0.85, 0, 0.26, 0).box('fabric', 1.9, 0.5, 0.2, 0, 0.6, 0.36) })

  /* operations room ceiling ----------------------------------------- */
  B.box('deep', 44, 0.3, 44.4, 0, 13.15, -22.4)
  for (let z = -4; z > -44; z -= 4) B.box('dark', 43.6, 0.62, 0.34, 0, 12.7, z)
  for (const x of [-14.5, -8.7, -2.9, 2.9, 8.7, 14.5]) { B.box('dark', 0.3, 0.44, 43, x, 12.6, -22.5); B.box('ice', 0.13, 0.05, 31, x, 12.33, -25.5) }
  for (const x of [-11.6, 11.6]) for (const z of [-7, -15, -23, -31]) B.box('lamp', 2.4, 0.04, 0.5, x, 12.85, z)
  // back wall panelling around the displays and the inner door
  for (const s of [-1, 1]) { B.box('dark', 19.4, 3.4, 0.3, s * 12.4, 1.7, -44.8); for (let i = 0; i < 6; i++) B.box('steel', 0.1, 3.4, 0.2, s * (3.4 + i * 3.4), 1.7, -44.6); B.box('alarm', 18, 0.05, 0.06, s * 12, 3.3, -44.6); B.box('alarm', 0.08, 3.3, 0.1, s * 2.74, 1.65, -44.55) }
  B.box('alarm', 5.5, 0.08, 0.1, 0, 3.36, -44.55)

  /* workstations ------------------------------------------------------ */
  DESKS.forEach(([x, z, ry], i) => {
    const place = (bb, fn) => bb.at(x, 0, z, ry, fn)
    place(B, () => {
      B.box('desk', 2.9, 0.05, 0.92, 0, 0.745, 0.75).box('alarm', 2.86, 0.02, 0.02, 0, 0.715, 1.215)
      for (const s of [-1, 1]) B.box('dark', 0.07, 0.72, 0.8, s * 1.38, 0.36, 0.76)
      B.box('dark', 2.7, 0.5, 0.04, 0, 0.45, 1.15).box('rack', 0.24, 0.5, 0.52, 1.1, 0.27, 0.8).box('edge', 0.02, 0.34, 0.02, 0.98, 0.3, 0.55)
      B.box('rubber', 0.46, 0.02, 0.16, 0, 0.78, 0.5).box('soft', 0.42, 0.006, 0.12, 0, 0.792, 0.5).box('rubber', 0.07, 0.03, 0.11, -0.34, 0.785, 0.5)
      B.cyl('white', 0.04, 0.034, 0.1, 0.62, 0.82, 0.62, 12)
      const occupied = SEATS[i]
      B.at(0, 0, occupied ? 0 : -0.35, occupied ? 0 : 0.7, () => { // chair
        B.box('fabric', 0.52, 0.09, 0.5, 0, 0.415, 0.02).box('fabric', 0.48, 0.62, 0.07, 0, 0.84, -0.27, 0, -0.1).box('fabric', 0.3, 0.16, 0.06, 0, 1.23, -0.33, 0, -0.1)
        B.box('steel', 0.08, 0.5, 0.05, 0, 0.66, -0.33, 0, -0.1).cyl('steel', 0.035, 0.035, 0.34, 0, 0.23, 0, 10)
        for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; B.box('steel', 0.3, 0.035, 0.05, Math.cos(a) * 0.15, 0.075, Math.sin(a) * 0.15, -a).cyl('rubber', 0.035, 0.035, 0.04, Math.cos(a) * 0.3, 0.035, Math.sin(a) * 0.3, 8, 0, Math.PI / 2) }
        for (const s of [-1, 1]) B.box('rubber', 0.06, 0.035, 0.28, s * 0.31, 0.63, -0.02).box('steel', 0.035, 0.22, 0.05, s * 0.31, 0.52, -0.08)
      })
    })
    const mons = i % 3 === 1 ? [[-0.42, 0, 1.32, 0.80, 0.42], [0.42, 0, 1.32, 0.80, 0.42]] : [[0, 0, 1.3, 0.92, 0.5], [-0.86, 0.42, 1.27, 0.66, 0.42], [0.86, -0.42, 1.27, 0.66, 0.42]]
    mons.forEach(([mx, a, my, w, h], k) => {
      const mz = 1.02 - Math.abs(mx) * 0.2, tex = (i + k) % 4
      place(B, () => { B.box('rubber', w + 0.04, h + 0.04, 0.035, mx, my - 0.14, mz + 0.03, a); B.box('steel', 0.05, 0.36, 0.04, mx, 0.94, mz + 0.06, a).box('steel', 0.26, 0.02, 0.18, mx, 0.78, mz + 0.04, a) })
      place(monitorB[tex], () => monitorB[tex].geo('m', new THREE.PlaneGeometry(w, h), mx, my - 0.14, mz + 0.005, a + Math.PI))
    })
  })

  /* holo table ----------------------------------------------------- */
  B.cyl('dark', 2.0, 1.5, 0.8, 0, 0.42, -28, 8).cyl('steel', 2.25, 2.1, 0.12, 0, 0.86, -28, 48)
  B.geo('alarm', new THREE.TorusGeometry(2.18, 0.03, 6, 64), 0, 0.93, -28, 0, Math.PI / 2).geo('alarm', new THREE.TorusGeometry(1.2, 0.02, 6, 48), 0, 0.935, -28, 0, Math.PI / 2)
  B.geo('alarm', new THREE.TorusGeometry(2.7, 0.02, 4, 64), 0, 0.03, -28, 0, Math.PI / 2)

  /* server vault ------------------------------------------------------ */
  for (const s of [-1, 1]) {
    for (const [z, len] of [[-57.2, 21]]) B.box('rack', 1.4, 3.3, len, s * 6.35, 1.65, z).box('dark', 1.5, 0.12, len, s * 6.35, 3.36, z).box('alarm', 0.06, 0.05, len, s * 5.62, 3.36, z).box('edge', 0.05, 0.04, len, s * 5.5, 0.04, z)
    B.box('dark', 0.1, 7, 33, s * 7.98, 3.5, -61.5)
    B.box('ice', 0.12, 0.05, 31, s * 3.1, 6.7, -61.5).box('dark', 5.9, 0.3, 33, s * 5.0, 6.95, -61.5)
  }
  for (let z = -47; z > -79; z -= 5) { for (const s of [-1, 1]) { B.box('dark', 0.45, 7, 0.5, s * 7.7, 3.5, z).beam('dark', V(s * 7.6, 5.4, z), V(s * 5.6, 6.9, z), 0.35); B.box('alarm', 0.05, 1.6, 0.08, s * 7.44, 4.6, z) } B.box('dark', 15.6, 0.34, 0.34, 0, 6.75, z) }
  const core = V(0, 0, -69)
  B.cyl('dark', 1.9, 2.2, 0.3, core.x, 0.15, core.z, 8).geo('edge', new THREE.TorusGeometry(2.05, 0.03, 6, 48), 0, 0.32, core.z, 0, Math.PI / 2)
  B.box('rack', 1.7, 3.5, 1.7, 0, 2.05, core.z).box('steel', 1.86, 0.1, 1.86, 0, 0.35, core.z).box('steel', 1.86, 0.1, 1.86, 0, 3.84, core.z)
  for (const a of [-1, 1]) for (const b of [-1, 1]) B.box('ice', 0.06, 3.4, 0.06, a * 0.88, 2.1, core.z + b * 0.88)
  B.cyl('steel', 0.28, 0.28, 3, 0, 5.3, core.z, 12)

  /* observatory ------------------------------------------------------- */
  B.geo('edge', new THREE.TorusGeometry(19.2, 0.05, 6, 96), 0, 0.06, -96, 0, Math.PI / 2).geo('edge', new THREE.TorusGeometry(8.4, 0.025, 4, 96), 0, 0.04, -96, 0, Math.PI / 2)
  B.cyl('dark', 2.6, 3.4, 0.7, 0, 0.35, -96, 48).geo('edge', new THREE.TorusGeometry(2.6, 0.04, 6, 64), 0, 0.72, -96, 0, Math.PI / 2)
  B.box('rubber', 6.8, 4.0, 0.16, 0, 3.4, -113.1).box('steel', 0.3, 1.6, 0.3, -2, 0.8, -113.2).box('steel', 0.3, 1.6, 0.3, 2, 0.8, -113.2).box('edge', 6.9, 0.04, 0.06, 0, 1.36, -113.0)
  B.box('desk', 6.2, 0.07, 1.1, 0, 0.98, -111.6).box('dark', 5.6, 0.95, 0.7, 0, 0.48, -111.7).box('edge', 6.1, 0.03, 0.03, 0, 0.93, -111.04)
  for (let i = 0; i < 4; i++) B.box('soft', 0.9, 0.01, 0.4, -2.1 + i * 1.4, 1.02, -111.5)

  root.add(B.build(mats, { receive: false }))

  const mm = {}; monitorB.forEach((b, k) => { mm.m = new THREE.MeshBasicMaterial({ map: screens.desks[k].t, color: new THREE.Color(1.35, 1.35, 1.35) }); root.add(b.build(mm)) })

  /* curved wall of displays -------------------------------------------- */
  const wall = (tex, a0, a1, h, y, R, power = 1.25) => {
    const g = new THREE.CylinderGeometry(R, R, h, 40, 1, true, Math.PI + a0, a1 - a0), u = g.attributes.uv
    for (let i = 0; i < u.count; i++) u.setX(i, 1 - u.getX(i))
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, color: new THREE.Color(power, power, power) })); m.position.set(0, y, -17.6); root.add(m)
    const f = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.12, R + 0.12, h + 0.24, 40, 1, true, Math.PI + a0 - 0.006, a1 - a0 + 0.012), mats.rubber.clone()); f.material.side = THREE.BackSide; f.position.copy(m.position); root.add(f)
    return m
  }
  const displays = [wall(screens.main.t, -0.258, 0.258, 6.7, 7.4, 26), wall(screens.left.t, 0.285, 0.575, 5.5, 7.2, 26), wall(screens.right.t, -0.575, -0.285, 5.5, 7.2, 26)]

  /* rack faces and server core faces ----------------------------------- */
  for (const s of [-1, 1]) { const f = rackFace(20.8, 3.2, shared); f.rotation.y = (-s * Math.PI) / 2; f.position.set(s * 5.64, 1.65, -57.2); root.add(f) }
  for (let i = 0; i < 4; i++) { const f = rackFace(1.6, 3.4, shared), a = (i * Math.PI) / 2; f.rotation.y = a; f.position.set(Math.sin(a) * 0.862, 2.08, core.z + Math.cos(a) * 0.862); root.add(f) }

  const portal = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 3.6), new THREE.MeshBasicMaterial({ map: screens.portal.t, color: new THREE.Color(1.25, 1.25, 1.25) }))
  portal.position.set(0, 3.4, -113.0); root.add(portal)

  /* rotating warning beacons -------------------------------------------- */
  const beaconPos = []; for (const s of [-1, 1]) for (let z = -10; z > -43; z -= 8) beaconPos.push([s * 16.45, 10.4, z])
  const beacon = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 16, 10), new THREE.MeshBasicMaterial({ color: '#30101a' }), beaconPos.length)
  beaconPos.forEach((p, i) => beacon.setMatrixAt(i, new THREE.Matrix4().makeTranslation(...p))); beacon.frustumCulled = false; root.add(beacon)
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTime: shared.uTime, uPower: { value: 0 } },
    vertexShader: 'varying float vK; uniform float uTime; void main(){ vK = uv.y; float a = uTime * 2.6 + instanceMatrix[3].z; mat3 r = mat3(cos(a),0.,-sin(a), 0.,1.,0., sin(a),0.,cos(a)); gl_Position = projectionMatrix * modelViewMatrix * vec4(r * position + instanceMatrix[3].xyz, 1.0); }',
    fragmentShader: 'varying float vK; uniform float uPower; void main(){ gl_FragColor = vec4(vec3(1.0,0.10,0.17) * uPower * pow(max(vK, 0.0), 2.2) * 0.42, 1.0); }'
  })
  const cone = new THREE.ConeGeometry(1.5, 9, 20, 1, true); cone.translate(0, -4.5, 0); cone.rotateX(-Math.PI / 2)
  const beams = new THREE.InstancedMesh(cone, beamMat, beaconPos.length); beaconPos.forEach((p, i) => beams.setMatrixAt(i, new THREE.Matrix4().makeTranslation(...p))); beams.frustumCulled = false; beams.layers.set(1); beams.renderOrder = 8; root.add(beams)

  return { group: root, beaconMat: beacon.material, beamMat, core, displays }
}
