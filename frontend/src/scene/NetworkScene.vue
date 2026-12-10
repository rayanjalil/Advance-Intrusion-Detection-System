<script setup>
// Scroll-driven 3D story (Three.js). One continuous world:
// globe -> dive through the earth -> underground HQ building -> server room ->
// brute-force attack -> detection -> block -> threat patterns -> command center.
// Landing.vue drives story.f (chapter index 0..9) with GSAP ScrollTrigger.
import { onMounted, onBeforeUnmount, ref } from 'vue'
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { story } from './story'

const props = defineProps({ ambient: Boolean })
const host = ref(null)
const overlay = ref(null)
const flash = ref(null)
const failed = ref(false)

const V = (x, y, z) => new THREE.Vector3(x, y, z)
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
const win = (f, a, b, c, d) => sstep(a, b, f) * (1 - sstep(c, d, f))
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

// world anchors: the globe floats far in front of the underground facility
const G = V(0, 0, 320)
const FMAX = 9

// camera keyframes [f, position, look-at]; two tracks joined by the warp at f = 1
const g3 = (x, y, z) => [G.x + x, G.y + y, G.z + z]
const KA = [
  [0, g3(0, 2.5, 17), g3(-3.6, 0.2, 0)],
  [0.5, g3(3, 1.5, 11), g3(0, 0, 0)],
  [0.85, g3(0.6, 0.3, 5.6), g3(0, 0, -4)],
  [1, g3(0, 0, -1), g3(0, 0, -20)]
].map(([f, p, l]) => ({ f, p: V(...p), l: V(...l) }))
const KB = [
  [1, [0, 95, 175], [0, 22, 0]],
  [1.5, [48, 46, 92], [0, 18, 0]],
  [2, [14, 8, 46], [0, 5, 0]],
  [2.5, [0, 3.6, 17.5], [0, 3, 0]],
  [3, [0, 5.2, 11.5], [0, 2, -4]],
  [3.5, [-7, 5, 9], [3, 2, -4]],
  [3.85, [3, 5, 11], [-5, 2.4, 0]],
  [4.2, [5, 4.8, 10], [-3, 2.4, -1]],
  [4.6, [11, 4.6, 7], [5, 2.4, -4]],
  [5, [15, 4.4, 1], [9, 2.4, -5]],
  [5.6, [14, 4.8, -1], [9, 2.6, -5]],
  [6, [3, 5.1, 10], [-7, 2.6, 0]],
  [6.6, [1.5, 5, 9], [-4, 2.4, -1]],
  [7, [0, 4.6, 5], [0, 2.6, -6]],
  [7.6, [-1.5, 4.4, 3.4], [0, 2.8, -7]],
  [8, [0, 3.6, 1], [0, 3.2, -13]],
  [9, [0, 3.3, -7.5], [0, 3.2, -13]]
].map(([f, p, l]) => ({ f, p: V(...p), l: V(...l) }))

function cr(p0, p1, p2, p3, t, out) {
  const t2 = t * t, t3 = t2 * t
  for (const k of ['x', 'y', 'z']) {
    out[k] = 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)
  }
  return out
}
function sampleTrack(K, f, prop, out) {
  f = clamp(f, K[0].f, K[K.length - 1].f)
  let i = 0
  while (i < K.length - 2 && f > K[i + 1].f) i++
  const a = K[i], b = K[i + 1]
  const t = clamp((f - a.f) / (b.f - a.f))
  const p0 = K[Math.max(i - 1, 0)][prop], p3 = K[Math.min(i + 2, K.length - 1)][prop]
  return cr(p0, a[prop], b[prop], p3, t, out)
}

const holoVS = `varying vec3 vN; varying vec3 vV; varying vec2 vUv;
void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`
const holoFS = `uniform vec3 uColor; uniform float uAmt; uniform float uTime; uniform float uGrid; varying vec3 vN; varying vec3 vV; varying vec2 vUv;
void main(){
  float f=pow(1.-abs(dot(vN,vV)),2.2);
  vec2 g=abs(fract(vUv*uGrid)-.5); float line=smoothstep(.46,.5,max(g.x,g.y));
  float scan=pow(max(0.,sin(vUv.y*40.-uTime*3.)),12.)*.4;
  float a=(f*1.2+line*.45+scan*.25+.05)*uAmt;
  gl_FragColor=vec4(uColor*a,a*.8);
}`
const radarFS = `uniform vec3 uColor; uniform float uAmt; uniform float uTime; varying vec2 vUv;
void main(){
  vec2 p=vUv-.5; float r=length(p);
  float ring=smoothstep(.006,0.,abs(r-.46))+smoothstep(.004,0.,abs(r-.33))*.6+smoothstep(.004,0.,abs(r-.2))*.4;
  float ang=atan(p.y,p.x); float a=mod(ang-uTime*2.2,6.2832); float trail=exp(-a*1.6)*step(r,.46);
  float ticks=step(.93,fract(ang*36./6.2832))*step(.44,r)*step(r,.5);
  float cross=(smoothstep(.003,0.,abs(p.x))+smoothstep(.003,0.,abs(p.y)))*step(r,.46)*.3;
  float al=(ring+trail*.8+ticks+cross)*uAmt;
  gl_FragColor=vec4(uColor*al*1.5,al);
}`
const portalFS = `uniform vec3 uColor; uniform float uAmt; uniform float uTime; varying vec2 vUv;
void main(){
  vec2 p=vUv-.5; float r=length(p)*2.; if(r>1.) discard;
  float ang=atan(p.y,p.x);
  float swirl=sin(ang*6.+r*18.-uTime*5.)*.5+.5;
  float core=pow(1.-r,2.5);
  float al=(core*1.4+swirl*(1.-r)*.6)*uAmt;
  gl_FragColor=vec4(uColor*al,al);
}`
function shaderMat(fs, color, grid = 10) {
  return new THREE.ShaderMaterial({
    vertexShader: holoVS, fragmentShader: fs, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color(color) }, uAmt: { value: 0 }, uTime: { value: 0 }, uGrid: { value: grid } }
  })
}

let raf = 0, disposeAll = () => {}

onMounted(() => {
  const el = host.value
  let renderer
  try {
    renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })
  } catch { failed.value = true; return }
  const mobile = window.innerWidth < 760
  const lite = location.search.includes('lite')
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const W = () => el.clientWidth || window.innerWidth, H = () => el.clientHeight || window.innerHeight
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
  renderer.setSize(W(), H())
  el.appendChild(renderer.domElement)

  const scene = new THREE.Scene()
  const NAVY = new THREE.Color(0x02050d), REDBG = new THREE.Color(0x1d030a)
  scene.background = NAVY.clone()
  scene.fog = new THREE.FogExp2(0x02050d, 0.0085)
  const camera = new THREE.PerspectiveCamera(55, W() / H(), 0.1, 900)

  const rt = new THREE.WebGLRenderTarget(W(), H(), { type: THREE.HalfFloatType, samples: 0 })
  const composer = new EffectComposer(renderer, rt)
  composer.addPass(new RenderPass(scene, camera))
  const bloom = new UnrealBloomPass(new THREE.Vector2(W(), H()), 0.7, 0.55, 0.32)
  composer.addPass(bloom)
  composer.addPass(new OutputPass())

  // ---------- shared helpers ----------
  const ADD = THREE.AdditiveBlending
  const cvs = document.createElement('canvas'); cvs.width = cvs.height = 64
  { const g = cvs.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64) }
  const dotTex = new THREE.CanvasTexture(cvs)
  const pts = (arr, size, color, extra = {}) => {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(arr, 3))
    return new THREE.Points(geo, new THREE.PointsMaterial({ size, color, map: dotTex, transparent: true, depthWrite: false, blending: ADD, ...extra }))
  }
  const rand = rng(7)
  const M = {
    body: new THREE.MeshStandardMaterial({ color: 0x0b1530, metalness: 0.85, roughness: 0.35 }),
    trim: new THREE.MeshStandardMaterial({ color: 0x16294f, metalness: 0.9, roughness: 0.3 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x050b1c, metalness: 0.6, roughness: 0.6 }),
    ledC: new THREE.MeshBasicMaterial({ color: 0x19e3ff }), ledG: new THREE.MeshBasicMaterial({ color: 0x2dffb0 })
  }
  const edgeMat = new THREE.LineBasicMaterial({ color: 0x2a8cff, transparent: true, opacity: 0.5 })
  const box = (w, h, d, mat, x, y, z, par) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); par.add(m); return m }
  const outline = (m, mat = edgeMat) => { m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), mat)); return m }
  const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }

  // ---------- lights ----------
  const hemi = new THREE.HemisphereLight(0x3a78ff, 0x02040a, 1.4)
  const key = new THREE.DirectionalLight(0x6fd8ff, 2.0); key.position.set(30, 60, 40)
  const roomLight = new THREE.PointLight(0x19e3ff, 260, 40, 2); roomLight.position.set(0, 5.4, 0)
  const redLight = new THREE.PointLight(0xff1f45, 0, 40, 2); redLight.position.set(-6, 5, 2)
  const globeLight = new THREE.PointLight(0x19e3ff, 500, 60, 2); globeLight.position.copy(G).add(V(0, 7, 10))
  scene.add(hemi, key, roomLight, redLight, globeLight)

  // ---------- dust (spans globe and facility) ----------
  const dustN = mobile ? 2200 : 5200, dustA = new Float32Array(dustN * 3)
  for (let i = 0; i < dustN; i++) { dustA[i * 3] = (rand() - 0.5) * 300; dustA[i * 3 + 1] = -10 + rand() * 150; dustA[i * 3 + 2] = -160 + rand() * 540 }
  const dust = pts(dustA, 0.22, 0x7fb4ff, { opacity: 0.5 }); scene.add(dust)

  // =====================================================================
  // GLOBE
  // =====================================================================
  const globe = new THREE.Group(); globe.position.copy(G); scene.add(globe)
  const R = 5, GN = mobile ? 1500 : 2800, gp = new Float32Array(GN * 3)
  for (let i = 0; i < GN; i++) { const y = 1 - (i / (GN - 1)) * 2, r = Math.sqrt(1 - y * y), th = i * 2.399963; gp[i * 3] = Math.cos(th) * r * R; gp[i * 3 + 1] = y * R; gp[i * 3 + 2] = Math.sin(th) * r * R }
  globe.add(pts(gp, 0.075, 0x3aa0ff, { opacity: 0.9 }))
  globe.add(new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(R * 0.985, 3)), new THREE.LineBasicMaterial({ color: 0x1a4fff, transparent: true, opacity: 0.14, blending: ADD })))
  const globeCore = new THREE.Mesh(new THREE.SphereGeometry(R * 0.97, 48, 32), new THREE.MeshBasicMaterial({ color: 0x01040c, transparent: true, opacity: 1 })); globe.add(globeCore)
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(R * 1.22, 48, 32), new THREE.ShaderMaterial({
    vertexShader: 'varying vec3 vN; void main(){ vN=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform float uAmt; varying vec3 vN; void main(){ float i=pow(max(0.,.72-dot(vN,vec3(0.,0.,1.))),3.); gl_FragColor=vec4(.1,.55,1.,1.)*i*0.8*uAmt; }',
    uniforms: { uAmt: { value: 1 } }, side: THREE.BackSide, blending: ADD, transparent: true, depthWrite: false
  }))
  atmo.position.copy(G); scene.add(atmo)
  // tiny HQ marker on the globe: the place we dive into
  const marker = new THREE.Group(); marker.position.set(0, 0, R); globe.add(marker)
  const mRing = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.34, 40), new THREE.MeshBasicMaterial({ color: 0x19e3ff, transparent: true, side: THREE.DoubleSide, blending: ADD })); marker.add(mRing)
  marker.add(new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), new THREE.MeshBasicMaterial({ color: 0x9ff4ff })))
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 3, 6, 1, true), new THREE.MeshBasicMaterial({ color: 0x19e3ff, transparent: true, opacity: 0.6, blending: ADD })); beam.rotation.x = Math.PI / 2; beam.position.z = 1.5; marker.add(beam)
  const nodeV = []; const nodeA = new Float32Array(30 * 3)
  for (let i = 0; i < 30; i++) { const y = rand() * 2 - 1, th = rand() * 6.283, r = Math.sqrt(1 - y * y); const v = V(Math.cos(th) * r, y, Math.sin(th) * r).multiplyScalar(R); nodeV.push(v); nodeA.set([v.x, v.y, v.z], i * 3) }
  globe.add(pts(nodeA, 0.42, 0x19e3ff))
  const packets = []
  for (let i = 0; i < 20; i++) {
    const a = nodeV[i], b = nodeV[(i * 7 + 3) % 30]; const mid = a.clone().add(b).normalize().multiplyScalar(R * (1.25 + a.distanceTo(b) * 0.05))
    const c = new THREE.QuadraticBezierCurve3(a, mid, b)
    globe.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(c.getPoints(32)), new THREE.LineBasicMaterial({ color: 0x2a8cff, transparent: true, opacity: 0.55, blending: ADD })))
    for (let k = 0; k < 2; k++) packets.push({ c, off: rand(), sp: 0.06 + rand() * 0.08, dir: 1, globe: true })
  }
  // warp tunnel used while diving through the earth
  const warpN = mobile ? 260 : 520, warpA = new Float32Array(warpN * 6), warpS = []
  for (let i = 0; i < warpN; i++) { const a = rand() * 6.283, r = 1.2 + rand() * 6; warpS.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, z: rand() * 60, len: 1 + rand() * 4 }) }
  const warpGeo = new THREE.BufferGeometry(); warpGeo.setAttribute('position', new THREE.BufferAttribute(warpA, 3))
  const warp = new THREE.LineSegments(warpGeo, new THREE.LineBasicMaterial({ color: 0x9ff4ff, transparent: true, opacity: 0, blending: ADD })); warp.frustumCulled = false; scene.add(warp)

  // =====================================================================
  // UNDERGROUND FACILITY (inside the earth)
  // =====================================================================
  const facility = new THREE.Group(); scene.add(facility)
  // inner shell of the earth around the facility
  const shell = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(190, 4)), new THREE.LineBasicMaterial({ color: 0x1a4fff, transparent: true, opacity: 0.1, blending: ADD })); shell.position.y = 30; facility.add(shell)
  const shellPts = new Float32Array(1400 * 3)
  for (let i = 0; i < 1400; i++) { const y = rand() * 2 - 1, th = rand() * 6.283, r = Math.sqrt(1 - y * y); shellPts.set([Math.cos(th) * r * 186, 30 + y * 186, Math.sin(th) * r * 186], i * 3) }
  facility.add(pts(shellPts, 1.1, 0x3aa0ff, { opacity: 0.55 }))
  const platform = new THREE.Mesh(new THREE.CylinderGeometry(78, 82, 2, 6), M.dark); platform.position.y = -1.05; facility.add(platform)
  outline(platform, new THREE.LineBasicMaterial({ color: 0x19e3ff, transparent: true, opacity: 0.35 }))
  const grid = new THREE.GridHelper(160, 80, 0x0e3b8a, 0x0a2255); grid.position.y = -0.02; grid.material.transparent = true; grid.material.opacity = 0.35; facility.add(grid)

  // surrounding blocks give depth to the underground city
  const cityEdge = new THREE.LineBasicMaterial({ color: 0x1d5fd0, transparent: true, opacity: 0.45 })
  const winTexSmall = canvasTex(64, 128, (g, w, h) => { g.fillStyle = '#030916'; g.fillRect(0, 0, w, h); const r2 = rng(11); for (let y = 4; y < h; y += 8) for (let x = 4; x < w; x += 10) { if (r2() > 0.55) { g.fillStyle = r2() > 0.85 ? '#2dffb0' : '#1a8fff'; g.globalAlpha = 0.35 + r2() * 0.5; g.fillRect(x, y, 6, 3) } } })
  winTexSmall.wrapS = winTexSmall.wrapT = THREE.RepeatWrapping
  for (let i = 0; i < 26; i++) {
    const a = rand() * 6.283, r = 40 + rand() * 30, h = 8 + rand() * 34, w = 6 + rand() * 8, d = 6 + rand() * 8
    if (Math.abs(Math.sin(a)) > 0.7 && Math.sin(a) > 0) continue
    const t = winTexSmall.clone(); t.needsUpdate = true; t.repeat.set(w / 8, h / 12)
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ map: t, color: 0x7aa6ff }))
    m.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r * 0.8 - 10); outline(m, cityEdge); facility.add(m)
  }

  // ---------- HQ tower ----------
  const BW = 40, BD = 30, FH = 3.4, FLOORS = 11, ROOMH = 6
  const tower = new THREE.Group(); facility.add(tower)
  const towerEdge = new THREE.LineBasicMaterial({ color: 0x19e3ff, transparent: true, opacity: 0.55 })
  const winTex = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#020814'; g.fillRect(0, 0, w, h); const r2 = rng(5); for (let x = 2; x < w; x += 8) { g.fillStyle = '#0b2a5e'; g.fillRect(x, 6, 6, h - 14); if (r2() > 0.45) { g.fillStyle = r2() > 0.8 ? '#bdf6ff' : '#19b8ff'; g.globalAlpha = 0.5 + r2() * 0.5; g.fillRect(x, 10 + r2() * 20, 6, 10 + r2() * 20); g.globalAlpha = 1 } } g.fillStyle = '#19e3ff'; g.fillRect(0, h - 3, w, 2) })
  winTex.wrapS = THREE.RepeatWrapping
  const floorMats = []
  for (let i = 0; i < FLOORS; i++) {
    const t = winTex.clone(); t.needsUpdate = true; t.offset.x = rand(); t.repeat.set(1.4, 1)
    const mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 1 })
    floorMats.push(mat)
    const fl = new THREE.Mesh(new THREE.BoxGeometry(BW, FH * 0.96, BD), mat)
    fl.position.y = ROOMH + FH * i + FH / 2; outline(fl, towerEdge); tower.add(fl)
  }
  const roofY = ROOMH + FH * FLOORS
  const crown = new THREE.Mesh(new THREE.BoxGeometry(BW * 0.6, 3, BD * 0.6), M.body); crown.position.y = roofY + 1.5; outline(crown, towerEdge); tower.add(crown)
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.3, 14, 6), M.trim); mast.position.y = roofY + 10; tower.add(mast)
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.7, 16, 12), new THREE.MeshBasicMaterial({ color: 0x19e3ff })); beacon.position.y = roofY + 17.4; tower.add(beacon)
  const haloA = new THREE.Mesh(new THREE.TorusGeometry(BW * 0.5, 0.12, 6, 96), new THREE.MeshBasicMaterial({ color: 0x19e3ff, transparent: true, opacity: 0.8, blending: ADD })); haloA.rotation.x = Math.PI / 2; haloA.position.y = roofY + 4; tower.add(haloA)
  // ground floor: glass curtain wall (server room visible through it)
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0a2a55, metalness: 0.2, roughness: 0.1, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide })
  const groundShell = new THREE.Mesh(new THREE.BoxGeometry(BW, ROOMH, BD), glassMat); groundShell.position.y = ROOMH / 2; outline(groundShell, towerEdge); tower.add(groundShell)
  const doorFrame = new THREE.Mesh(new THREE.PlaneGeometry(5, 4.4), new THREE.MeshBasicMaterial({ color: 0x19e3ff, transparent: true, opacity: 0.12, blending: ADD, side: THREE.DoubleSide })); doorFrame.position.set(0, 2.2, BD / 2 + 0.05); tower.add(doorFrame)
  outline(doorFrame, new THREE.LineBasicMaterial({ color: 0x9ff4ff }))
  // data streams rising along the corners
  const streams = []
  ;[[-BW / 2, BD / 2], [BW / 2, BD / 2], [-BW / 2, -BD / 2], [BW / 2, -BD / 2]].forEach(([x, z]) => { for (let k = 0; k < 9; k++) streams.push({ x, z, off: rand(), sp: 0.08 + rand() * 0.1 }) })
  const streamPts = pts(new Float32Array(streams.length * 3), 0.9, 0x9ff4ff, { opacity: 1 }); streamPts.frustumCulled = false; facility.add(streamPts)

  // =====================================================================
  // SERVER ROOM (ground floor, x[-17,17] z[-13,13] y[0,6])
  // =====================================================================
  const room = new THREE.Group(); facility.add(room)
  const RX = 17, RZ = 13
  const floorTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#040a18'; g.fillRect(0, 0, w, h); g.strokeStyle = '#0f2b5c'; g.lineWidth = 2; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 32); g.lineTo(w, i * 32); g.stroke() } g.fillStyle = '#0b1f45'; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i + j) % 3 === 0) { for (let k = 0; k < 4; k++) g.fillRect(i * 32 + 6 + k * 6, j * 32 + 6, 3, 20) } })
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(RX / 2, RZ / 2)
  const roomFloor = new THREE.Mesh(new THREE.PlaneGeometry(RX * 2, RZ * 2), new THREE.MeshStandardMaterial({ map: floorTex, metalness: 0.7, roughness: 0.35 })); roomFloor.rotation.x = -Math.PI / 2; roomFloor.position.y = 0.01; room.add(roomFloor)
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x050d22, metalness: 0.6, roughness: 0.5, side: THREE.DoubleSide })
  const wallPanelTex = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#050d22'; g.fillRect(0, 0, w, h); g.strokeStyle = '#0d2350'; g.lineWidth = 2; for (let x = 0; x < w; x += 32) { g.strokeRect(x + 2, 2, 28, h - 4) } g.fillStyle = '#19e3ff'; g.globalAlpha = 0.5; g.fillRect(0, h - 4, w, 1.5) })
  wallPanelTex.wrapS = THREE.RepeatWrapping
  const mkWall = (w, x, z, ry) => { const t = wallPanelTex.clone(); t.needsUpdate = true; t.repeat.set(w / 8, 1); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, ROOMH), new THREE.MeshStandardMaterial({ map: t, metalness: 0.5, roughness: 0.5, side: THREE.DoubleSide })); m.position.set(x, ROOMH / 2, z); m.rotation.y = ry; room.add(m); return m }
  mkWall(RZ * 2, -RX, 0, Math.PI / 2); mkWall(RZ * 2, RX, 0, -Math.PI / 2); mkWall(RX * 2, 0, -RZ, 0)
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(RX * 2, RZ * 2), wallMat); ceiling.rotation.x = Math.PI / 2; ceiling.position.y = ROOMH; room.add(ceiling)
  // ceiling light strips (turn red in the alarm)
  const stripMat = new THREE.MeshBasicMaterial({ color: 0x9ff4ff })
  ;[-11, -5.5, 0, 5.5, 11].forEach((x) => box(0.25, 0.06, RZ * 1.8, stripMat, x, ROOMH - 0.05, 0, room))
  // overhead cable trays
  const trayMat = new THREE.MeshStandardMaterial({ color: 0x10224a, metalness: 0.9, roughness: 0.3 })
  ;[-11, 11].forEach((x) => outline(box(1.2, 0.12, RZ * 1.8, trayMat, x, ROOMH - 0.8, 0, room)))
  outline(box(RX * 1.5, 0.12, 1.2, trayMat, 0, ROOMH - 0.8, -9.5, room))

  // ---------- racks ----------
  const rackFrontTex = canvasTex(64, 192, (g, w, h) => { g.fillStyle = '#060f24'; g.fillRect(0, 0, w, h); for (let y = 6; y < h - 6; y += 12) { g.fillStyle = '#0d1f45'; g.fillRect(4, y, w - 8, 9); g.fillStyle = '#081530'; for (let x = 8; x < w - 20; x += 5) g.fillRect(x, y + 2, 3, 5) } })
  const rackMats = [M.body, M.body, M.trim, M.trim, new THREE.MeshStandardMaterial({ map: rackFrontTex, metalness: 0.6, roughness: 0.4 }), new THREE.MeshStandardMaterial({ map: rackFrontTex, metalness: 0.6, roughness: 0.4 })]
  const rackGeo = new THREE.BoxGeometry(1.3, 4.2, 1.6)
  const rackEdges = new THREE.EdgesGeometry(rackGeo)
  const rows = [-13, -8.5, 8.5, 13], RZS = [-10.5, -8.4, -6.3, -4.2, -2.1, 0]
  const racks = []
  const ledList = []
  const hoverables = []
  rows.forEach((x, ri) => {
    RZS.forEach((z, zi) => {
      const g = new THREE.Group(); g.position.set(x, 0, z)
      const body = new THREE.Mesh(rackGeo, rackMats); body.rotation.y = Math.PI / 2; body.position.y = 2.1; g.add(body)
      body.add(new THREE.LineSegments(rackEdges, edgeMat))
      const face = x < 0 ? 1 : -1
      for (let k = 0; k < 9; k++) {
        for (const side of [face, -face]) ledList.push({ p: V(x + side * 0.82, 0.5 + k * 0.4, z - 0.5 + (k % 3) * 0.08), ph: rand() * 10, sp: 1 + rand() * 4, rack: racks.length, g: rand() > 0.6 })
      }
      g.userData.name = `RACK ${'ABCD'[ri]}-${String(zi + 1).padStart(2, '0')} · ${['compute', 'storage', 'database', 'web', 'auth', 'backup'][(ri + zi) % 6]}`
      room.add(g); racks.push(g); hoverables.push(g)
    })
  })
  const target = racks[2 * RZS.length + 2]
  target.userData.name = 'SRV-DB-01 · database server (target)'
  const ledGeo = new THREE.BoxGeometry(0.05, 0.05, 0.12)
  const leds = new THREE.InstancedMesh(ledGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), ledList.length)
  const dm = new THREE.Object3D(), lc = new THREE.Color()
  ledList.forEach((l, i) => { dm.position.copy(l.p); dm.updateMatrix(); leds.setMatrixAt(i, dm.matrix); leds.setColorAt(i, lc.setHex(0x19e3ff)) })
  room.add(leds)
  const TI = racks.indexOf(target)
  const TP = target.position.clone(), TTOP = TP.clone().add(V(0, 4.5, 0))

  // ---------- core router + switches ----------
  function makeRouter() {
    const g = new THREE.Group(); outline(box(2.6, 0.4, 1.4, M.body, 0, 0.2, 0, g))
    for (let i = -1; i <= 1; i++) { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.3, 6), M.trim); a.position.set(i * 0.8, 0.95, -0.3); a.rotation.z = -i * 0.18; g.add(a); box(0.06, 0.06, 0.06, M.ledC, i * 0.8 - i * 0.2, 1.62, -0.3, g) }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.03, 8, 64), new THREE.MeshBasicMaterial({ color: 0x19e3ff })); ring.rotation.x = Math.PI / 2; ring.position.y = 1.2; g.add(ring); g.userData.ring = ring
    for (let i = 0; i < 6; i++) box(0.08, 0.05, 0.05, i % 2 ? M.ledG : M.ledC, -1 + i * 0.4, 0.2, 0.71, g)
    return g
  }
  const ROUTERP = V(0, 0, 4)
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2, 0.9, 6), M.trim); plinth.position.copy(ROUTERP).setY(0.45); outline(plinth); room.add(plinth)
  const router = makeRouter(); router.position.copy(ROUTERP).setY(0.9); router.scale.setScalar(1.1); router.userData.name = 'CORE-RTR-01 · gateway router'; room.add(router); hoverables.push(router)
  const RTOP = ROUTERP.clone().setY(2.6)
  const switches = rows.map((x) => { const s = box(1.3, 0.25, 1.6, M.body, x, 4.35, 1.6, room); outline(s); box(0.9, 0.05, 0.05, M.ledG, x, 4.35, 2.42, room); return s })

  // ---------- NOC desks with monitors ----------
  const screenTex = canvasTex(128, 80, (g) => { g.fillStyle = '#031a2b'; g.fillRect(0, 0, 128, 80); const r2 = rng(3); for (let i = 0; i < 11; i++) { g.fillStyle = r2() > 0.7 ? '#2dffb0' : '#19e3ff'; g.globalAlpha = 0.5 + r2() * 0.5; g.fillRect(8 + r2() * 14, 8 + i * 6.4, 20 + r2() * 80, 2.5) } })
  const screenRedTex = canvasTex(128, 80, (g) => { g.fillStyle = '#2b0309'; g.fillRect(0, 0, 128, 80); g.fillStyle = '#ff2a4d'; g.font = 'bold 13px monospace'; g.fillText('ALERT', 40, 30); g.fillText('AUTH FAIL', 26, 52); g.globalAlpha = 0.6; g.fillRect(8, 62, 112, 3) })
  const screenMat = new THREE.MeshBasicMaterial({ map: screenTex })
  const desks = []
  ;[-7, 7].forEach((x, di) => {
    const g = new THREE.Group(); g.position.set(x, 0, 9)
    outline(box(6, 0.12, 1.6, M.trim, 0, 1.0, 0, g)); box(0.15, 1, 1.4, M.trim, -2.8, 0.5, 0, g); box(0.15, 1, 1.4, M.trim, 2.8, 0.5, 0, g)
    for (let k = -1; k <= 1; k++) { const mon = box(1.6, 0.95, 0.06, M.body, k * 1.75, 1.75, -0.45, g); mon.rotation.y = -k * 0.25; const s = box(1.48, 0.83, 0.01, screenMat, 0, 0, 0.035, mon); s.rotation.y = 0; outline(mon) }
    const chair = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.1, 12), M.trim); chair.position.set(0, 0.6, 1.2); g.add(chair)
    g.rotation.y = Math.PI
    g.userData.name = di ? 'NOC-02 · security analysts' : 'NOC-01 · network operations'
    room.add(g); desks.push(g); hoverables.push(g)
  })

  // ---------- big wall screen (command center) ----------
  const wallScreenTex = canvasTex(1024, 320, (g, w, h) => {
    g.fillStyle = '#020c1c'; g.fillRect(0, 0, w, h)
    g.strokeStyle = 'rgba(25,227,255,.15)'; for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke() } for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke() }
    g.fillStyle = '#19e3ff'; g.font = 'bold 34px monospace'; g.fillText('ADVANCE / IDS  ·  SECURITY COMMAND CENTER', 40, 60)
    const r2 = rng(9); g.strokeStyle = '#19e3ff'; g.lineWidth = 3; g.beginPath(); for (let x = 0; x <= 420; x += 12) { const y = 220 - Math.sin(x * 0.03) * 30 - r2() * 40; x ? g.lineTo(40 + x, y) : g.moveTo(40, y) } g.stroke()
    for (let i = 0; i < 6; i++) { g.fillStyle = ['#ff2a4d', '#b04dff', '#ffa33a', '#19e3ff', '#2dffb0', '#2f6bff'][i]; g.fillRect(540 + i * 70, 280 - (40 + r2() * 150), 44, 40 + r2() * 150) }
    g.fillStyle = '#2dffb0'; g.font = '22px monospace'; g.fillText('STATUS: PROTECTED', 40, 290)
  })
  const wallScreenRedTex = canvasTex(1024, 320, (g, w, h) => { g.fillStyle = '#1e0207'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff2a4d'; g.font = 'bold 64px monospace'; g.fillText('INTRUSION DETECTED', 180, 150); g.font = '28px monospace'; g.fillText('BRUTE FORCE · 192.168.1.105 → SRV-DB-01', 170, 220); g.globalAlpha = 0.5; for (let y = 0; y < h; y += 6) g.fillRect(0, y, w, 1) })
  const wallScreenMat = new THREE.MeshBasicMaterial({ map: wallScreenTex, color: 0xbbbbbb })
  const wallScreen = new THREE.Mesh(new THREE.PlaneGeometry(14, 4.4), wallScreenMat); wallScreen.position.set(0, 3.2, -RZ + 0.08); room.add(wallScreen)
  outline(wallScreen, new THREE.LineBasicMaterial({ color: 0x19e3ff }))
  wallScreen.userData.name = 'SOC wall display'; hoverables.push(wallScreen)

  // ---------- WAN uplink portal (where the attack enters) ----------
  const PORTAL = V(-RX + 0.15, 3, 6)
  const portalRing = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.08, 12, 64), new THREE.MeshBasicMaterial({ color: 0x19e3ff })); portalRing.position.copy(PORTAL); portalRing.rotation.y = Math.PI / 2; room.add(portalRing)
  const portalMat = new THREE.ShaderMaterial({ vertexShader: holoVS, fragmentShader: portalFS, transparent: true, depthWrite: false, blending: ADD, side: THREE.DoubleSide, uniforms: { uColor: { value: new THREE.Color(0x19e3ff) }, uAmt: { value: 0.35 }, uTime: { value: 0 } } })
  const portalDisc = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), portalMat); portalDisc.position.copy(PORTAL); portalDisc.rotation.y = Math.PI / 2; room.add(portalDisc)
  portalRing.userData.name = 'WAN uplink · internet edge'; hoverables.push(portalRing)

  // ---------- legit traffic links ----------
  function link(a, b, color = 0x2f7bff, lift = 1.2, n = 2, op = 0.5, par = room) {
    const mid = a.clone().add(b).multiplyScalar(0.5); mid.y += lift
    const c = new THREE.QuadraticBezierCurve3(a, mid, b)
    par.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(c.getPoints(28)), new THREE.LineBasicMaterial({ color, transparent: true, opacity: op, blending: ADD })))
    for (let i = 0; i < n; i++) packets.push({ c, off: rand(), sp: 0.12 + rand() * 0.15, dir: rand() > 0.5 ? 1 : -1 })
    return c
  }
  link(PORTAL.clone().add(V(0.4, 0, 0)), RTOP, 0x19e3ff, 1.2, 5, 0.6)
  switches.forEach((s) => link(RTOP, s.position.clone().add(V(0, 0.2, 0)), 0x2f7bff, 0.8, 3))
  rows.forEach((x, i) => { link(switches[i].position.clone().add(V(0, 0.2, 0)), V(x, 4.4, -10.5), 0x1d5fd0, 0.3, 2, 0.4) })
  desks.forEach((d) => link(RTOP, d.position.clone().add(V(0, 2.4, 0)), 0x2f7bff, 0.9, 2))
  link(RTOP, wallScreen.position.clone().add(V(0, 2.3, 0)), 0x1d5fd0, 0.4, 2, 0.4)
  const legitPos = new Float32Array(packets.length * 3)
  const packetPts = pts(legitPos, 0.45, 0x8fefff, { opacity: 1 }); packetPts.frustumCulled = false; scene.add(packetPts)

  // ---------- attacker + attack ----------
  const attacker = new THREE.Group(); attacker.position.copy(PORTAL).add(V(0.2, 0, 0)); room.add(attacker)
  const aCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7, 1), new THREE.MeshBasicMaterial({ color: 0xff2a4d, wireframe: true })); attacker.add(aCore)
  attacker.add(new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff2a4d })))
  const aCurve = new THREE.CatmullRomCurve3([PORTAL.clone().add(V(0.3, 0, 0)), V(-9, 4.6, 6), RTOP.clone().add(V(0, 0.4, 0)), V(5, 5, -1.5), TTOP])
  const aLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(aCurve.getPoints(80)), new THREE.LineBasicMaterial({ color: 0xff2a4d, transparent: true, opacity: 0, blending: ADD })); room.add(aLine)
  const AN = 60, atkPos = new Float32Array(AN * 3), atk = Array.from({ length: AN }, (_, i) => ({ off: i / AN, j: V(rand() - 0.5, rand() - 0.5, rand() - 0.5) }))
  const atkPts = pts(atkPos, 0.55, 0xff5470, { opacity: 1 }); atkPts.frustumCulled = false; room.add(atkPts)
  const swarmN = 80, swarmA = new Float32Array(swarmN * 3), swarm = Array.from({ length: swarmN }, () => ({ a: rand() * 6.283, r: 0.4 + rand() * 1.3, sp: 1 + rand() * 2 }))
  const swarmPts = pts(swarmA, 0.3, 0xff2a4d, { opacity: 0 }); swarmPts.frustumCulled = false; room.add(swarmPts)
  // alarm beacons
  const beacons = [[-15.5, -11.5], [15.5, -11.5], [-15.5, 11.5], [15.5, 11.5]].map(([x, z]) => {
    const g = new THREE.Group(); g.position.set(x, ROOMH - 0.3, z); room.add(g)
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.35, 12), new THREE.MeshBasicMaterial({ color: 0x401018 })))
    const cone = new THREE.Mesh(new THREE.ConeGeometry(2.2, 6, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xff2a4d, transparent: true, opacity: 0, blending: ADD, depthWrite: false, side: THREE.DoubleSide }))
    cone.rotation.z = Math.PI / 2; cone.position.x = 3; const pivot = new THREE.Group(); pivot.add(cone); g.add(pivot); g.userData = { pivot, cone }; return g
  })

  // ---------- detection: radar + rings ----------
  const radarMat = shaderMat(radarFS, 0xff6a3d); const radar = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 5.5), radarMat); radar.position.copy(TP).add(V(0, 2.4, 0)); room.add(radar)
  const rings = [0, 1, 2].map((i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(1.9 + i * 0.3, 0.022, 8, 80), new THREE.MeshBasicMaterial({ color: 0xff7a45, transparent: true, opacity: 0, blending: ADD })); m.position.copy(TP).add(V(0, 2.2, 0)); room.add(m); return m })
  const scanBeam = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.06), new THREE.MeshBasicMaterial({ color: 0xffa33a, transparent: true, opacity: 0, blending: ADD, side: THREE.DoubleSide })); scanBeam.rotation.y = Math.PI / 2; scanBeam.position.copy(TP).add(V(-0.9, 0, 0)); room.add(scanBeam)

  // ---------- defence: firewall at the portal, shield on target, shockwave ----------
  const fwMat = shaderMat(holoFS, 0x2dffb0, 16); const firewall = new THREE.Mesh(new THREE.PlaneGeometry(6, 5.4), fwMat); firewall.position.copy(PORTAL).add(V(2.2, 0, 0)); firewall.rotation.y = Math.PI / 2; room.add(firewall)
  const shieldMat = shaderMat(holoFS, 0x19e3ff, 18); const shield = new THREE.Mesh(new THREE.SphereGeometry(3, 48, 32), shieldMat); shield.position.copy(TP).add(V(0, 2.1, 0)); room.add(shield)
  const shocks = [0, 1].map((i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 8, 128), new THREE.MeshBasicMaterial({ color: 0x9ff4ff, transparent: true, opacity: 0, blending: ADD })); m.position.copy(firewall.position); m.rotation.y = Math.PI / 2; if (i) m.rotation.x = Math.PI / 2; room.add(m); return m })
  const stopT = 2.3 / aCurve.getLength()

  // ---------- threat intelligence projector (centre aisle) ----------
  const intel = new THREE.Group(); intel.position.set(0, 0, -6); room.add(intel)
  const projBase = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, 0.25, 6), M.trim); projBase.position.y = 0.12; outline(projBase); intel.add(projBase)
  const projCone = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 2.4, 4.6, 6, 1, true), new THREE.MeshBasicMaterial({ color: 0x19e3ff, transparent: true, opacity: 0, blending: ADD, depthWrite: false, side: THREE.DoubleSide })); projCone.position.y = 2.5; intel.add(projCone)
  const cats = [['Brute force', 0.9, 0xff2a4d], ['Malicious IP', 0.78, 0xb04dff], ['Port scan', 0.6, 0xffa33a], ['Suspicious traffic', 0.44, 0x19e3ff]]
  const bars = cats.map(([name, h, col], i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1, 0.8), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.8, metalness: 0.4, roughness: 0.3, transparent: true, opacity: 0.9 }))
    m.position.x = (i - 1.5) * 1.2; m.userData = { h, name }; intel.add(m); m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4 }))); return m
  })
  const histP = []; for (let i = 0; i < 28; i++) histP.push(V(-2.7 + i * 0.2, 4.6 + Math.sin(i * 0.5) * 0.25 + i * 0.015 + (rand() - 0.5) * 0.3, 0))
  const hist = new THREE.Line(new THREE.BufferGeometry().setFromPoints(histP), new THREE.LineBasicMaterial({ color: 0x19e3ff, transparent: true, opacity: 0, blending: ADD })); intel.add(hist)
  const histPts = pts(new Float32Array(histP.flatMap((v) => [v.x, v.y, v.z])), 0.18, 0x9ff4ff, { opacity: 0 }); intel.add(histPts)
  const repN = 90, repA = new Float32Array(repN * 3), repC = new Float32Array(repN * 3)
  for (let i = 0; i < repN; i++) { const a = rand() * 6.283, r = 2.6 + rand() * 1.4; repA.set([Math.cos(a) * r, 0.5 + rand() * 4.5, Math.sin(a) * r], i * 3); const bad = rand() > 0.55; repC.set(bad ? [1, 0.2, 0.3] : [0.1, 0.9, 1], i * 3) }
  const repGeo = new THREE.BufferGeometry(); repGeo.setAttribute('position', new THREE.BufferAttribute(repA, 3)); repGeo.setAttribute('color', new THREE.BufferAttribute(repC, 3))
  const rep = new THREE.Points(repGeo, new THREE.PointsMaterial({ size: 0.28, vertexColors: true, map: dotTex, transparent: true, depthWrite: false, blending: ADD, opacity: 0 })); intel.add(rep)

  // command center: sonar pulses on the floor
  const pulses = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.01, 6, 160), new THREE.MeshBasicMaterial({ color: 0x19e3ff, transparent: true, opacity: 0, blending: ADD })); m.rotation.x = Math.PI / 2; m.position.set(0, 0.06, 0); room.add(m); return m })

  // ---------- DOM labels ----------
  const labels = []
  const addLabel = (text, pos, range, cls = '') => {
    const d = document.createElement('div'); d.className = 'tag ' + cls; d.innerHTML = `<i></i><span>${text}</span>`; overlay.value.appendChild(d)
    labels.push({ d, pos, range })
  }
  addLabel('HQ-01 · underground facility', V(0, roofY + 19, 0), [1.05, 1.25, 1.85, 2.1])
  addLabel('Level B1 · server room', V(0, 6.6, BD / 2), [1.6, 1.9, 2.4, 2.6])
  addLabel('WAN uplink · internet edge', PORTAL.clone().add(V(0.3, 2.1, 0)), [2.9, 3.15, 3.6, 3.72])
  addLabel('Core router · gateway', RTOP.clone().add(V(0, 0.8, 0)), [2.85, 3.1, 3.6, 3.72])
  addLabel('Server racks', V(-10.7, 5, -4), [2.95, 3.2, 3.6, 3.72])
  addLabel('NOC workstations', V(7, 3, 9), [2.95, 3.25, 3.6, 3.72])
  addLabel('Network traffic', V(4.5, 4.4, 2), [3.0, 3.3, 3.6, 3.72])
  addLabel('External source · 192.168.1.105', PORTAL.clone().add(V(0.3, 2.2, 0)), [3.76, 3.9, 6.0, 6.3], 'red')
  addLabel('Target · SRV-DB-01', TTOP.clone().add(V(0, 0.9, 0)), [3.85, 4.05, 6.6, 6.9], 'red')
  addLabel('Firewall', firewall.position.clone().add(V(0, 3.1, 0)), [6.45, 6.75, 7.0, 7.2], 'ok')
  addLabel('Shield active', TTOP.clone().add(V(0, 0.9, 0)), [6.7, 6.9, 7.0, 7.2], 'ok')
  bars.forEach((b, i) => addLabel(cats[i][0], intel.position.clone().add(V(b.position.x, 0.6 + b.userData.h * 3.6, 0)), [7.25, 7.55, 7.95, 8.2]))
  const tip = document.createElement('div'); tip.className = 'tag hover'; tip.innerHTML = '<i></i><span></span>'; overlay.value.appendChild(tip)

  // ---------- input ----------
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 }
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(9, 9)
  const onMove = (e) => { mouse.x = (e.clientX / window.innerWidth) * 2 - 1; mouse.y = (e.clientY / window.innerHeight) * 2 - 1; ndc.set(mouse.x, -mouse.y) }
  window.addEventListener('pointermove', onMove, { passive: true })
  const onResize = () => { renderer.setSize(W(), H()); composer.setSize(W(), H()); camera.aspect = W() / H(); camera.updateProjectionMatrix() }
  const ro = new ResizeObserver(onResize); ro.observe(el)

  // ---------- loop ----------
  const clock = new THREE.Clock(); let cur = props.ambient ? 0 : story.f
  const P = V(0, 0, 0), L = V(0, 0, 0), tmp = V(0, 0, 0), v3 = V(0, 0, 0), fwd = V(0, 0, 0)
  const RED = new THREE.Color(0xff2a4d), CYAN = new THREE.Color(0x19e3ff), STRIP = new THREE.Color(0x9ff4ff)
  let hovered = null, running = true, redScreens = false
  const onVis = () => { running = !document.hidden }
  document.addEventListener('visibilitychange', onVis)

  function frame() {
    raf = requestAnimationFrame(frame)
    if (!running) return
    const dt = Math.min(clock.getDelta(), 0.25), time = clock.elapsedTime
    const tgt = props.ambient ? 0 : story.f
    cur += (tgt - cur) * (reduce ? 1 : 1 - Math.exp(-dt * 4.5))
    const f = clamp(cur, 0, FMAX)

    // story state
    const warpAmt = win(f, 0.62, 0.9, 1.0, 1.0001) + win(f, 0.9999, 1, 1.02, 1.25)
    const flashAmt = win(f, 0.9, 0.98, 1.0, 1.1)
    const inside = sstep(2.35, 2.75, f)
    const a = sstep(3.72, 3.8, f), blocked = sstep(6.35, 6.55, f), threat = a * (1 - blocked)
    const alarmFlash = win(f, 3.7, 3.75, 3.79, 3.98)
    const det = win(f, 4.85, 5.1, 5.95, 6.15), shieldAmt = sstep(6.45, 6.85, f)
    const shockT = clamp((f - 6.4) / 0.5), shock = shockT > 0 && shockT < 1 ? Math.sin(shockT * Math.PI) : 0
    const intelAmt = sstep(7.1, 7.7, f) * (1 - sstep(8.0, 8.35, f)), cmd = sstep(8.1, 9, f)

    // camera
    if (props.ambient) { P.set(G.x, G.y + 2, G.z + 19); L.set(G.x - 3.5, G.y, G.z) }
    else if (f < 1) { sampleTrack(KA, f, 'p', P); sampleTrack(KA, f, 'l', L) }
    else { sampleTrack(KB, f, 'p', P); sampleTrack(KB, f, 'l', L) }
    const heroW = props.ambient ? 1 : 1 - sstep(0, 0.45, f)
    if (heroW > 0 && !reduce) { const ang = Math.sin(time * 0.22) * 0.75 * heroW; const cx = Math.cos(ang), sx = Math.sin(ang); const x = (P.x - G.x) * cx + (P.z - G.z) * sx, z = -(P.x - G.x) * sx + (P.z - G.z) * cx; P.x = G.x + x; P.z = G.z + z }
    mouse.sx += (mouse.x - mouse.sx) * 0.05; mouse.sy += (mouse.y - mouse.sy) * 0.05
    const par = f > 2.5 ? 0.35 : 0.9
    P.x += mouse.sx * par; P.y -= mouse.sy * par * 0.55
    if (story.dive > 0) P.lerp(L, story.dive * 0.85)
    const shake = (shock + alarmFlash * 1.4 + threat * 0.08) * (reduce ? 0 : 1)
    if (shake > 0) { P.x += (Math.random() - 0.5) * 0.18 * shake; P.y += (Math.random() - 0.5) * 0.18 * shake }
    camera.position.copy(P); camera.lookAt(L)
    camera.fov = 55 + warpAmt * 40 + story.dive * 25; camera.updateProjectionMatrix()

    // environment colour: blue -> red -> blue
    scene.background.copy(NAVY).lerp(REDBG, threat * 0.85); scene.fog.color.copy(scene.background)
    scene.fog.density = f < 1 ? 0.0105 : 0.0085 - inside * 0.003
    hemi.color.setHex(0x3a78ff).lerp(RED, threat * 0.8)
    redLight.intensity = threat * (420 + Math.sin(time * 14) * 120)
    roomLight.color.copy(CYAN).lerp(RED, threat * 0.7); roomLight.intensity = 60 + inside * 40 + cmd * 60
    stripMat.color.copy(STRIP).lerp(RED, threat * (0.75 + Math.sin(time * 9) * 0.25)).multiplyScalar(1 - inside * 0.55)
    bloom.threshold = 0.32 + inside * 0.33
    bloom.strength = 0.7 - inside * 0.3 + threat * 0.15 + shock * 0.5 + warpAmt * 1.2 + story.dive * 2.2 + alarmFlash * 0.6
    if (flash.value) { const red = alarmFlash; flash.value.style.opacity = Math.max(flashAmt, red * 0.4); flash.value.style.background = red > flashAmt ? 'radial-gradient(circle, rgba(255,80,110,.75), rgba(120,0,20,.85))' : 'radial-gradient(circle, #ffffff, #9ff4ff 45%, #19e3ff)' }

    // visibility of the two worlds
    const inGlobe = props.ambient || f < 1.0
    globe.visible = atmo.visible = globeLight.visible = inGlobe
    facility.visible = !props.ambient && f > 0.98
    globe.rotation.y += dt * 0.07; if (!props.ambient) globe.rotation.y *= 1 - sstep(0.3, 0.8, f) * 0.06
    globe.updateMatrixWorld()
    globeCore.material.opacity = 1 - sstep(0.8, 0.95, f)
    mRing.scale.setScalar(1 + ((time * 0.8) % 1) * 1.5); mRing.material.opacity = 1 - ((time * 0.8) % 1)
    dust.rotation.y = time * 0.002

    // warp streaks along camera forward
    warp.material.opacity = warpAmt * 0.9
    if (warpAmt > 0.001) {
      camera.getWorldDirection(fwd); const arr = warp.geometry.attributes.position.array
      const up = V(0, 1, 0), right = V().crossVectors(fwd, up).normalize(), upv = V().crossVectors(right, fwd).normalize()
      warpS.forEach((s, i) => {
        const z = ((s.z - time * 60) % 60 + 60) % 60 + 1
        const base = P.clone().addScaledVector(right, s.x).addScaledVector(upv, s.y).addScaledVector(fwd, z)
        const end = base.clone().addScaledVector(fwd, s.len * (1 + warpAmt * 3))
        arr.set([base.x, base.y, base.z, end.x, end.y, end.z], i * 6)
      })
      warp.geometry.attributes.position.needsUpdate = true
    }

    // tower: fade the shell as we enter
    const facadeFade = 1 - inside
    floorMats.forEach((m) => { m.opacity = 0.25 + facadeFade * 0.75 })
    glassMat.opacity = 0.18 * facadeFade; towerEdge.opacity = 0.55 * (0.3 + facadeFade * 0.7)
    tower.children.forEach((c) => { if (c !== groundShell && c.position.y > ROOMH) c.visible = inside < 0.98 })
    doorFrame.material.opacity = 0.12 * facadeFade
    haloA.rotation.z = time * 0.3; beacon.material.color.copy(CYAN).lerp(RED, threat)
    const sa = streamPts.geometry.attributes.position.array
    streams.forEach((s, i) => { const t = (time * s.sp + s.off) % 1; sa.set([s.x, t * roofY, s.z], i * 3) })
    streamPts.geometry.attributes.position.needsUpdate = true
    streamPts.visible = inside < 0.95

    // legit packets
    const arr = packetPts.geometry.attributes.position.array
    packets.forEach((p, i) => {
      let t = (time * p.sp + p.off) % 1; if (p.dir < 0) t = 1 - t
      p.c.getPoint(t, tmp); if (p.globe) tmp.applyMatrix4(globe.matrixWorld)
      const hide = p.globe ? !inGlobe : !facility.visible
      arr[i * 3] = hide ? 1e5 : tmp.x; arr[i * 3 + 1] = tmp.y; arr[i * 3 + 2] = tmp.z
    })
    packetPts.geometry.attributes.position.needsUpdate = true
    packetPts.material.color.setHex(0x8fefff).lerp(new THREE.Color(0xff9fb0), threat * 0.4)
    router.userData.ring.rotation.z = time * 0.8; router.userData.ring.scale.setScalar(1 + Math.sin(time * 2) * 0.04)
    router.userData.ring.material.color.copy(CYAN).lerp(RED, threat)

    // rack LEDs
    ledList.forEach((l, i) => {
      const on = Math.sin(time * l.sp + l.ph) > -0.2
      const isT = l.rack === TI
      if (isT && threat > 0.1) lc.copy(RED).multiplyScalar(on ? 1.2 : 0.2)
      else if (threat > 0.1 && Math.sin(time * 6 + l.ph) > 0.6) lc.copy(RED).multiplyScalar(0.9)
      else lc.setHex(l.g ? 0x2dffb0 : 0x19e3ff).multiplyScalar(on ? 1 : 0.15)
      leds.setColorAt(i, lc)
    })
    leds.instanceColor.needsUpdate = true

    // screens
    const wantRed = threat > 0.5
    if (wantRed !== redScreens) { redScreens = wantRed; screenMat.map = wantRed ? screenRedTex : screenTex; wallScreenMat.map = wantRed ? wallScreenRedTex : wallScreenTex; screenMat.needsUpdate = wallScreenMat.needsUpdate = true }
    wallScreenMat.color.setScalar(0.7 + cmd * 0.6 + (wantRed ? Math.sin(time * 10) * 0.15 : 0))

    // portal + attacker
    portalMat.uniforms.uTime.value = time; portalMat.uniforms.uColor.value.copy(CYAN).lerp(RED, a * (1 - blocked * 0.8)); portalMat.uniforms.uAmt.value = 0.35 + a * 0.8 * (1 - blocked * 0.6)
    portalRing.material.color.copy(CYAN).lerp(RED, a * (1 - blocked)); portalRing.rotation.x = time * 0.4
    attacker.visible = a > 0.01; attacker.scale.setScalar((0.6 + a * 0.4) * (1 + Math.sin(time * 6) * 0.12)); aCore.rotation.y = time; aCore.rotation.x = time * 0.7
    aLine.material.opacity = a * (blocked > 0.5 ? 0.2 : 0.9)
    const ap = atkPts.geometry.attributes.position.array
    atk.forEach((p, i) => {
      let t = (time * 0.32 + p.off) % 1, jit = 0
      if (blocked > 0.5 && t > stopT) { t = stopT; jit = 1.1 }
      aCurve.getPoint(t, tmp); tmp.addScaledVector(p.j, jit + 0.15)
      const hide = a < 0.02 ? 1e5 : 0
      ap[i * 3] = tmp.x + hide; ap[i * 3 + 1] = tmp.y; ap[i * 3 + 2] = tmp.z
    })
    atkPts.geometry.attributes.position.needsUpdate = true; atkPts.material.opacity = 1 - blocked * 0.4
    const sw = swarmPts.geometry.attributes.position.array
    swarm.forEach((s, i) => { const an = s.a + time * s.sp; sw.set([PORTAL.x + 0.4, PORTAL.y + Math.sin(an) * s.r, PORTAL.z + Math.cos(an) * s.r], i * 3) })
    swarmPts.geometry.attributes.position.needsUpdate = true; swarmPts.material.opacity = threat * 0.9
    beacons.forEach((b, i) => { b.userData.pivot.rotation.y = time * 4 + i; b.userData.cone.material.opacity = threat * 0.22 })

    // detection
    radarMat.uniforms.uAmt.value = det * 0.55; radarMat.uniforms.uTime.value = time; radar.quaternion.copy(camera.quaternion)
    radarMat.uniforms.uColor.value.setHex(0xff6a3d).lerp(CYAN, blocked)
    rings.forEach((r, i) => { r.material.opacity = det * 0.5; r.rotation.set(time * (0.5 + i * 0.3) + i, time * (0.4 - i * 0.2), i) })
    scanBeam.material.opacity = det * 0.9; scanBeam.position.y = 0.3 + ((time * 0.6) % 1) * 3.9

    // defence
    fwMat.uniforms.uAmt.value = shieldAmt * 0.35; fwMat.uniforms.uTime.value = time
    shieldMat.uniforms.uAmt.value = shieldAmt * 0.45; shieldMat.uniforms.uTime.value = time; shield.scale.setScalar(0.6 + shieldAmt * 0.4 + Math.sin(time * 3) * 0.01 * shieldAmt)
    shocks.forEach((m, i) => { m.scale.setScalar(0.5 + shockT * 9); m.material.opacity = shock * 0.55 * (i ? 0.7 : 1) })

    // intel
    projCone.material.opacity = intelAmt * 0.07
    bars.forEach((b, i) => { const h = Math.max(0.001, b.userData.h * 3.6 * clamp(intelAmt * 1.4 - i * 0.12)); b.scale.y = h; b.position.y = 0.25 + h / 2; b.visible = h > 0.02 })
    hist.material.opacity = intelAmt * 0.9; histPts.material.opacity = intelAmt; rep.material.opacity = intelAmt * 0.9; rep.rotation.y = time * 0.1

    // command center
    pulses.forEach((m, i) => { const t = ((time * 0.25 + i * 0.5) % 1); m.scale.setScalar(1 + t * 16); m.material.opacity = cmd * (1 - t) * 0.6 })

    // hover (inside the server room)
    if (!props.ambient && f > 2.8 && f < 8.2) {
      ray.setFromCamera(ndc, camera); const hit = ray.intersectObjects(hoverables, true)[0]; let g = null
      if (hit) { g = hit.object; while (g && !g.userData.name) g = g.parent }
      if (g !== hovered) { if (hovered && hovered !== wallScreen) hovered.scale.multiplyScalar(1 / 1.05); if (g && g !== wallScreen) g.scale.multiplyScalar(1.05); hovered = g; document.body.classList.toggle('scene-hover', !!g) }
    } else if (hovered) { if (hovered !== wallScreen) hovered.scale.multiplyScalar(1 / 1.05); hovered = null; document.body.classList.remove('scene-hover') }
    if (hovered) { hovered.getWorldPosition(v3); v3.y += hovered === wallScreen ? 2.6 : hovered === router ? 2.2 : 4.8; v3.project(camera); tip.style.opacity = v3.z < 1 ? 1 : 0; tip.style.transform = `translate(${(v3.x * 0.5 + 0.5) * W()}px,${(-v3.y * 0.5 + 0.5) * H()}px)`; tip.lastChild.textContent = hovered.userData.name } else tip.style.opacity = 0

    // labels
    labels.forEach(({ d, pos, range }) => {
      const o = props.ambient ? 0 : win(f, ...range); v3.copy(pos).project(camera)
      d.style.opacity = v3.z < 1 ? o : 0; d.style.visibility = o > 0.01 ? 'visible' : 'hidden'
      d.style.transform = `translate(${(v3.x * 0.5 + 0.5) * W()}px,${(-v3.y * 0.5 + 0.5) * H()}px)`
    })

    if (lite) renderer.render(scene, camera); else composer.render()
  }
  frame()

  disposeAll = () => {
    cancelAnimationFrame(raf); ro.disconnect()
    window.removeEventListener('pointermove', onMove); document.removeEventListener('visibilitychange', onVis)
    document.body.classList.remove('scene-hover')
    scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach((m) => { if (m.map) m.map.dispose(); m.dispose() }) })
    ;[screenTex, screenRedTex, wallScreenTex, wallScreenRedTex, dotTex].forEach((t) => t.dispose())
    composer.dispose(); rt.dispose(); renderer.dispose(); renderer.domElement.remove()
  }
})
onBeforeUnmount(() => disposeAll())
</script>

<template>
  <div class="scene" :class="{ ambient }" aria-hidden="true">
    <div ref="host" class="scene-canvas"></div>
    <div ref="overlay" class="scene-labels"></div>
    <div ref="flash" class="scene-flash"></div>
    <div class="scene-vignette"></div>
  </div>
</template>
