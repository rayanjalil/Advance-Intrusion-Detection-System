import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { PAL, V, clamp, lerp, smooth, installPolarFog, disposeTree } from './util'
import { createSky, createTerrain, createSnow, createFogBanks, createHalos } from './landscape'
import { createMaterials } from './materials'
import { createStation, POOLS } from './station'
import { createInterior, createFloor } from './interior'
import { createScreens } from './screens'
import { loadAnalysts } from './analysts'
import { createDanger, createDetection, createDefence, createIntelligence } from './incident'
import { journey, placeCamera, END } from './journey'

// Light rig: a fixed set of point lights glides between presets, so the
// shaders never have to be recompiled while scrolling. [x, y, z, intensity, reach]
const RIG = {
  out: [[0, 8.5, 13, 70, 26], [-14, 9, 4, 90, 34], [14, 9, 4, 90, 34], [-42, 3, -2, 80, 34], [42, 3, -2, 80, 34]],
  hall: [[0, 9.5, -16, 95, 40], [-6.2, 3.7, -23.4, 40, 17], [6.6, 3.7, -23.4, 40, 17], [0, 7, -36, 120, 34], [0, 3.2, -4, 12, 16]],
  vault: [[0, 5.6, -50, 46, 20], [0, 5.6, -60, 46, 20], [2.5, 4, -66, 34, 16], [0, 5.6, -74, 30, 18], [0, 3, -45, 18, 14]],
  dome: [[0, 6, -96, 80, 34], [9, 7, -90, 46, 30], [-9, 7, -100, 46, 30], [0, 4.6, -109, 40, 18], [0, 5, -78, 26, 18]]
}

export class World {
  constructor(host, { calm = false } = {}) {
    this.host = host; this.calm = calm; this.mode = 'story'; this.running = false; this.time = 0; this.mouse = { x: 0, y: 0, tx: 0, ty: 0 }; this.quality = 1; this.samples = []
    const renderer = (this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false }))
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false
    renderer.info.autoReset = false
    host.appendChild(renderer.domElement)
    installPolarFog()
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(45, 1, 0.08, 2600); this.camera.layers.enable(1)
    this.scene.fog = new THREE.FogExp2('#1c4560', 0.0021)
    this.shared = { uTime: { value: 0 }, uAlert: { value: 0 }, uSafe: { value: 0 } }
    this.state = { alert: 0, attempts: 0, blocked: false }
  }

  async build(onProgress = () => {}) {
    const { scene, renderer, shared } = this
    const step = async (p, fn) => { const r = fn(); onProgress(p); await new Promise((ok) => setTimeout(ok, 0)); return r }
    const moon = V(-0.5, 0.36, -0.79).normalize()
    this.sky = await step(0.08, () => createSky(moon)); scene.add(this.sky.mesh)

    const envScene = new THREE.Scene()
    envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.MeshBasicMaterial({ color: '#12334c', side: THREE.BackSide })))
    ;[[0, 7, 0, 9, 0.4, 3, '#9EDCF5', 5], [-8, 2, -3, 0.3, 5, 4, '#29D9F2', 4], [8, 1, 2, 0.3, 4, 6, '#4C9FCB', 4], [0, -5, 0, 14, 0.2, 14, '#1d4a68', 1], [0, 3, -8, 8, 2, 0.3, '#EAF6FF', 2.2]].forEach(([x, y, z, w, h, d, c, k]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); m.position.set(x, y, z); envScene.add(m) })
    const pm = new THREE.PMREMGenerator(renderer); this.env = pm.fromScene(envScene, 0.03); scene.environment = this.env.texture; scene.environmentIntensity = 0.55; pm.dispose(); disposeTree(envScene)

    this.terrain = await step(0.3, () => createTerrain(POOLS)); scene.add(this.terrain.mesh)
    this.mats = createMaterials()
    this.station = await step(0.45, () => createStation(this.mats)); scene.add(this.station.group)
    this.screens = createScreens(); this.screens.drawAll(0, this.state)
    this.interior = await step(0.58, () => createInterior(this.mats, this.screens, shared)); scene.add(this.interior.group)
    this.floor = createFloor(); scene.add(this.floor)
    this.snow = createSnow(); this.fogBanks = createFogBanks(); this.halos = createHalos(this.station.halos); scene.add(this.snow.group, this.fogBanks.group, this.halos.mesh)
    this.danger = createDanger(); this.detection = createDetection(); this.defence = createDefence(); this.intel = createIntelligence()
    await step(0.7, () => scene.add(this.danger.group, this.detection.group, this.defence.group, this.intel.group))
    ;[this.danger, this.detection, this.defence, this.intel].forEach((o) => o.group.traverse((m) => { if (m.isSprite) m.layers.set(1) }))

    this.hemi = new THREE.HemisphereLight('#7fb6dc', '#4a7a9c', 0.9); scene.add(this.hemi)
    const sun = (this.moon = new THREE.DirectionalLight('#b4d6f5', 1.5)); sun.position.copy(moon).multiplyScalar(160).add(V(0, 0, -20)); sun.target.position.set(0, 0, -20); sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -95, right: 95, top: 90, bottom: -90, near: 10, far: 340 }); sun.shadow.camera.layers.enable(1); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.6
    scene.add(sun, sun.target)
    this.rig = RIG.out.map(() => { const l = new THREE.PointLight('#7fdcf7', 0, 30, 1.7); scene.add(l); return l })
    this.alarm = new THREE.PointLight(PAL.red, 0, 30, 1.6); this.alarm.position.set(0, 5.4, -26); scene.add(this.alarm)

    this.people = await loadAnalysts(shared).catch((e) => { console.error('Analyst models failed to load', e); return new THREE.Group() }); scene.add(this.people)
    onProgress(0.88)

    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })
    this.composer = new EffectComposer(renderer, target)
    this.composer.addPass(new RenderPass(scene, this.camera))
    // a single undefined pixel would be smeared over the whole frame by the bloom
    this.composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }', fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vU; void main(){ vec3 c = texture2D(tDiffuse, vU).rgb; bool ok = c.r >= 0.0 && c.g >= 0.0 && c.b >= 0.0 && c.r < 1000.0 && c.g < 1000.0 && c.b < 1000.0; gl_FragColor = vec4(ok ? min(c, vec3(24.0)) : vec3(0.0), 1.0); }' }))
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.62, 0.92); this.composer.addPass(this.bloom)
    this.composer.addPass(new OutputPass())
    this.grade = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uRed: { value: 0 }, uFrost: { value: 1 }, uFade: { value: 0 } },
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uRed, uFrost, uFade; varying vec2 vU;
        float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        void main(){ vec2 c = vU - 0.5; float r = dot(c, c); vec2 o = c * r * 0.006;
          vec3 col = vec3(texture2D(tDiffuse, vU + o).r, texture2D(tDiffuse, vU).g, texture2D(tDiffuse, vU - o).b);
          col *= 1.0 - r * 0.55; col = mix(col, col * vec3(1.18, 0.80, 0.84) + vec3(0.10, 0.0, 0.012) * smoothstep(0.08, 0.5, r), uRed);
          col += (h(vU * 900.0 + fract(uTime) * 7.0) - 0.5) * 0.022; col = mix(col, vec3(0.027,0.094,0.169), uFade);
          gl_FragColor = vec4(col, 1.0); }`
    })
    this.composer.addPass(this.grade)

    this.onMove = (e) => { this.mouse.tx = (e.clientX / innerWidth) * 2 - 1; this.mouse.ty = (e.clientY / innerHeight) * 2 - 1 }
    window.addEventListener('pointermove', this.onMove, { passive: true })
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(this.host)
    this.resize(); this.renderer.shadowMap.needsUpdate = true
    // compile everything up front, so nothing stalls half-way through the scroll
    const groups = [this.danger.group, this.detection.group, this.defence.group, this.intel.group]
    groups.forEach((g) => { g.visible = true }); await renderer.compileAsync(scene, this.camera).catch(() => {}); onProgress(1)
  }

  resize() {
    const w = this.host.clientWidth || innerWidth, h = this.host.clientHeight || innerHeight, dpr = Math.min(window.devicePixelRatio || 1, 1.75) * this.quality
    this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false); this.composer.setPixelRatio(dpr); this.composer.setSize(w, h)
    this.bloom.resolution.set(w / 2, h / 2)
    this.camera.aspect = w / h; this.size = { w, h, dpr }
    this.floor.getRenderTarget().setSize(Math.round(clamp(w * 0.5, 320, 960)), Math.round(clamp(h * 0.5, 240, 600)))
  }

  update(dt) {
    const t = (this.time += dt), m = this.mouse, k = 1 - Math.exp(-dt * 3); m.x += (m.tx - m.x) * k; m.y += (m.ty - m.y) * k
    const f = this.mode === 'ambient' ? 0.62 + 0.06 * Math.sin(t * 0.07) : clamp(journey.f, 0, END), cam = this.camera
    placeCamera(cam, f, t, m, this.calm); cam.updateProjectionMatrix(); cam.updateMatrixWorld()
    const s = this.shared; s.uTime.value = t
    const inside = smooth(2.35, 2.8, f), alert = smooth(4.05, 4.45, f) * (1 - smooth(6.64, 6.8, f)), safe = smooth(6.64, 6.8, f)
    const pulse = 0.5 + 0.5 * Math.sin(t * 4.2); s.uAlert.value = alert; s.uSafe.value = safe
    this.state.alert = smooth(4.0, 4.5, f); this.state.attempts = Math.round(25 * clamp((f - 4.25) / 0.45)); this.state.blocked = f > 6.7

    // outdoors
    const gust = (this.calm ? 0.5 : 1) * (1 + 0.9 * smooth(1.0, 1.7, f) * (1 - smooth(2.1, 2.5, f)) + Math.min(Math.abs(journey.velocity), 1.2) * 0.9)
    this.snow.update(dt, t, gust); this.terrain.uniforms.uTime.value = t; this.terrain.uniforms.uGust.value = 1; this.sky.uniforms.uTime.value = t; this.fogBanks.uniforms.uTime.value = t; this.halos.uniforms.uTime.value = t
    const px = this.size.h * this.size.dpr * cam.projectionMatrix.elements[5] * 0.5
    this.snow.uniforms.uScale.value = this.halos.uniforms.uScale.value = this.intel.landM.uniforms.uScale.value = this.defence.sparks.uniforms.uScale.value = px
    this.fogBanks.uniforms.uPower.value = lerp(1, 0.35, inside); this.halos.uniforms.uPower.value = 1 - inside
    this.scene.fog.density = lerp(lerp(0.0021, 0.0034, smooth(0.9, 1.7, f)), 0.0026, inside)
    this.halos.mesh.visible = inside < 0.99; this.fogBanks.group.visible = f < 6.2 || f > 6.95

    // doors, floor, visibility per zone
    this.station.setOuterDoor(smooth(2.2, 2.42, f)); this.station.setInnerDoor(smooth(6.02, 6.18, f))
    this.floor.visible = f > 1.75; this.floor.material.uniforms.uTime.value = t; this.floor.material.uniforms.uAlert.value = alert * (0.6 + 0.4 * pulse); this.floor.material.uniforms.uTint.value.set(PAL.cyan).lerp(new THREE.Color(PAL.red), alert)
    this.people.visible = f > 0.9

    // lighting
    const w = { out: 1 - smooth(2.2, 2.6, f), hall: smooth(2.2, 2.6, f) * (1 - smooth(6.12, 6.3, f)), vault: smooth(6.12, 6.3, f) * (1 - smooth(7.02, 7.16, f)), dome: smooth(7.02, 7.16, f) }
    const zone = Object.keys(w).reduce((a, b) => (w[b] > w[a] ? b : a))
    this.rig.forEach((l, i) => {
      const p = RIG[zone][i]; l.position.set(p[0], p[1], p[2]); l.distance = p[4]
      l.intensity = p[3] * smooth(0.5, 1, w[zone]) * (1 - alert * 0.62); l.color.set(zone === 'hall' ? ['#a5e2f8', '#e4eef2', '#e4eef2', '#4fcdf0', '#a5e2f8'][i] : '#a5e2f8').lerp(new THREE.Color('#ff6a7b'), alert * 0.55)
    })
    if (zone === 'out') this.rig.forEach((l) => { l.color.set('#38cbee') })
    this.alarm.position.set(0, zone === 'vault' ? 3.2 : 5.4, zone === 'vault' ? -59.5 : -25.5); this.alarm.intensity = alert * (90 + 130 * pulse) * (zone === 'vault' ? 0.16 : 1)
    this.hemi.intensity = lerp(0.5, lerp(0.62, 0.3, alert), inside); this.moon.intensity = lerp(1.0, 0.5, inside); this.scene.environmentIntensity = lerp(0.42, 0.42, inside) * (1 - alert * 0.4)
    const c = this.mats.alarm.color; c.set(PAL.cyan).lerp(new THREE.Color(PAL.red), alert).multiplyScalar(lerp(1.8, 1.3 + pulse * 2.1, alert))
    this.mats.ice.color.set('#bfeaff').lerp(new THREE.Color('#ff93a0'), alert * 0.55).multiplyScalar(lerp(2.1, 0.75, alert))
    this.mats.facade.emissiveIntensity = lerp(0.42, 0.05, smooth(1.6, 2.5, f))
    this.mats.lamp.color.set('#e6f8ff').multiplyScalar(lerp(3.2, 0.7, alert))
    this.interior.beaconMat.color.set(PAL.red).multiplyScalar(0.12 + alert * (1 + pulse * 3)); this.interior.beamMat.uniforms.uPower.value = alert

    const dim = lerp(1.25, 0.38, smooth(5.0, 5.2, f) * (1 - smooth(5.95, 6.1, f))); this.interior.displays.forEach((d) => d.material.color.setScalar(dim))

    // incident layers
    this.danger.update(t, f); this.detection.update(t, f, cam); this.defence.update(t, f); this.intel.update(t, f, cam)
    if (f > 1.6 && f < 6.4) this.screens.update(t, this.state, 'hall'); else if (f > 6.9) this.screens.update(t, this.state, 'dome')
    this.grade.uniforms.uTime.value = t; this.grade.uniforms.uRed.value = alert * (0.4 + 0.35 * pulse) * (1 - 0.85 * smooth(6.1, 6.35, f)); this.grade.uniforms.uFade.value = this.mode === 'ambient' ? 0.12 : smooth(8.36, 8.5, f) * 0.86
    this.bloom.strength = lerp(0.42, 0.34, inside)
  }

  frame(dt) { this.update(dt); this.renderer.info.reset(); this.composer.render(dt) }

  // Drops internal resolution in small steps when a machine cannot keep up.
  adapt(ms) {
    if (document.hidden || ms > 400) return
    this.samples.push(ms); if (this.samples.length < 70) return
    const avg = this.samples.reduce((a, b) => a + b) / this.samples.length; this.samples.length = 0
    if (avg > 25 && this.quality > 0.5) { this.quality = Math.max(0.5, this.quality - 0.14); this.resize() }
  }
  start() {
    if (this.running) return
    this.running = true; let last = performance.now()
    const loop = (now) => { if (!this.running) return; this.raf = requestAnimationFrame(loop); const ms = Math.max(now - last, 0); last = now; this.frame(Math.min(ms / 1000, 0.05)); this.adapt(ms) }
    this.raf = requestAnimationFrame(loop)
  }
  stop() { this.running = false; cancelAnimationFrame(this.raf) }
  dispose() {
    this.stop(); window.removeEventListener('pointermove', this.onMove); this.ro && this.ro.disconnect()
    disposeTree(this.scene); if (this.mats) Object.values(this.mats).forEach((m) => { m.map && m.map.dispose(); m.dispose() })
    if (this.screens) [this.screens.main, this.screens.left, this.screens.right, this.screens.portal, ...this.screens.desks].forEach((s) => s.t.dispose())
    this.env && this.env.dispose(); this.bloom && this.bloom.dispose(); this.composer && this.composer.dispose(); this.renderer.dispose(); this.renderer.domElement.remove()
  }
}
