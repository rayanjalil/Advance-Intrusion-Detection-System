import * as THREE from 'three'
import { V, NOISE, clamp, lerp, rng, smooth, windowed } from './util'
import { SOURCES, ATTACKER, TARGET } from './demo'
import { panelTexture, drawText, drawReputation, drawCategories } from './screens'
import land from './land.json'

const CYAN = new THREE.Color('#29D9F2'), ICE = new THREE.Color('#9EDCF5'), RED = new THREE.Color('#FF354D'), SNOW = new THREE.Color('#EAF6FF')
const add = (extra) => ({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...extra })

const HOLO_VERT = 'varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }'
function hologram(color, { base = 0.12, rim = 1.6, side = THREE.FrontSide } = {}) {
  return new THREE.ShaderMaterial(add({
    side, uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(color) }, uPower: { value: 1 } }, vertexShader: HOLO_VERT,
    fragmentShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP; uniform float uTime, uPower; uniform vec3 uColor;
      void main(){ float f = pow(max(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0), 2.0); float s = 0.72 + 0.28 * sin(vP.y * 46.0 - uTime * 5.0); float sweep = exp(-pow(fract(vP.y * 0.22 - uTime * 0.28) - 0.5, 2.0) * 260.0);
        gl_FragColor = vec4(uColor * (${base.toFixed(3)} + f * ${rim.toFixed(3)} + sweep * 0.7) * s * uPower, 1.0); }`
  }))
}
function label(text, { color = '#EAF6FF', size = 0.42, bg = 'rgba(7,24,43,.78)', line = 'rgba(158,220,245,.6)', weight = 500 } = {}) {
  const W = 720, H = 128
  const tex = panelTexture(W, H, (g) => { g.font = `${weight} 62px "Geologica Variable", sans-serif`; let fs = 62; while (fs > 30 && g.measureText(text).width > W - 70) { fs -= 2; g.font = `${weight} ${fs}px "Geologica Variable", sans-serif` } const w = Math.min(g.measureText(text).width + 64, W - 6); g.fillStyle = bg; g.fillRect((W - w) / 2, 14, w, 100); g.strokeStyle = line; g.lineWidth = 3; g.strokeRect((W - w) / 2, 14, w, 100); drawText(g, text, W / 2, 64 + fs * 0.35, fs, color, weight, 'center') })
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, fog: false }))
  s.scale.set(size * (W / H), size, 1); s.renderOrder = 40
  return s
}

/* ====================================================== danger symbol */
export function createDanger() {
  const root = new THREE.Group(); root.position.set(0, 5.35, -28)
  const tri = (s, rad) => { const p = [[0, s], [s * 0.94, -s * 0.66], [-s * 0.94, -s * 0.66]], sh = new THREE.Shape(); p.forEach((a, i) => { const b = p[(i + 1) % 3], c = p[(i + 2) % 3], to = (q, w) => { const d = Math.hypot(w[0] - q[0], w[1] - q[1]); return [q[0] + ((w[0] - q[0]) / d) * rad, q[1] + ((w[1] - q[1]) / d) * rad] }; const s1 = to(b, a), s2 = to(b, c); if (!i) { const s0 = to(a, b); sh.moveTo(...s0) } sh.lineTo(...s1); sh.quadraticCurveTo(b[0], b[1], ...s2) }); return sh }
  const outer = tri(1.72, 0.34), hole = tri(1.2, 0.2); outer.holes.push(new THREE.Path(hole.getPoints(10)))
  const ex = { depth: 0.34, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.07, bevelSegments: 3, curveSegments: 10 }
  const ringG = new THREE.ExtrudeGeometry(outer, ex); ringG.translate(0, 0, -0.17)
  const mark = new THREE.Shape(); mark.moveTo(-0.15, 0.56); mark.quadraticCurveTo(0, 0.68, 0.15, 0.56); mark.lineTo(0.085, -0.2); mark.quadraticCurveTo(0, -0.27, -0.085, -0.2); mark.closePath()
  const barG = new THREE.ExtrudeGeometry(mark, { ...ex, depth: 0.26 }); barG.translate(0, 0, -0.13)
  const dotG = new THREE.CylinderGeometry(0.14, 0.14, 0.36, 28); dotG.rotateX(Math.PI / 2); dotG.translate(0, -0.45, 0)
  const solid = new THREE.MeshStandardMaterial({ color: '#5c0713', emissive: '#FF354D', emissiveIntensity: 1.25, metalness: 0.4, roughness: 0.25, transparent: true })
  const white = new THREE.MeshStandardMaterial({ color: '#ffd9de', emissive: '#ff5a6e', emissiveIntensity: 2.3, roughness: 0.3, transparent: true })
  const holo = hologram('#FF354D', { base: 0.04, rim: 1.3 })
  const spin = new THREE.Group(); root.add(spin)
  spin.add(new THREE.Mesh(ringG, solid), new THREE.Mesh(barG, white), new THREE.Mesh(dotG, white))
  const shellM = new THREE.Mesh(ringG, holo); shellM.scale.set(1.06, 1.06, 1.7); spin.add(shellM)
  const edge = new THREE.LineBasicMaterial(add({ color: new THREE.Color('#ff8b99').multiplyScalar(2.2) }))
  spin.add(new THREE.LineSegments(new THREE.EdgesGeometry(ringG, 35), edge), new THREE.LineSegments(new THREE.EdgesGeometry(barG, 35), edge))
  const waves = []
  for (let i = 0; i < 4; i++) { const g = new THREE.BufferGeometry().setFromPoints(tri(1.95, 0.4).getPoints(10)); const l = new THREE.LineLoop(g, new THREE.LineBasicMaterial(add({ color: '#ff354d' }))); waves.push(l); spin.add(l) }
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), new THREE.ShaderMaterial(add({ uniforms: { uP: { value: 0 } }, vertexShader: 'varying vec2 vU; void main(){ vU = uv - 0.5; vec4 mv = modelViewMatrix * vec4(0.,0.,0.,1.); mv.xy += position.xy; mv.z -= 0.8; gl_Position = projectionMatrix * mv; }', fragmentShader: 'varying vec2 vU; uniform float uP; void main(){ float d = length(vU) * 2.0; gl_FragColor = vec4(vec3(1.0,0.12,0.2) * pow(max(1.0 - d, 0.0), 2.6) * uP, 1.0); }' })))
  halo.frustumCulled = false; root.add(halo)
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 1.7, 3.1, 48, 1, true), new THREE.ShaderMaterial(add({ side: THREE.DoubleSide, uniforms: { uP: { value: 0 }, uTime: { value: 0 } }, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }', fragmentShader: 'varying vec2 vU; uniform float uP, uTime; void main(){ gl_FragColor = vec4(vec3(1.0,0.16,0.24) * uP * pow(max(1.0 - vU.y, 0.0), 1.8) * (0.7 + 0.3 * sin(vU.x * 120.0 + uTime)) * 0.32, 1.0); }' })))
  cone.position.y = -2.85; root.add(cone)
  return {
    group: root,
    update(t, f) {
      const k = smooth(4.02, 4.32, f) * (1 - smooth(4.98, 5.16, f)); root.visible = k > 0.001; if (!root.visible) return
      const pulse = 0.5 + 0.5 * Math.sin(t * 4.2), flick = f < 4.25 ? 0.6 + 0.4 * Math.sin(t * 47) * Math.sin(t * 31) : 1
      root.scale.setScalar(lerp(0.55, 1, k)); spin.rotation.y = Math.sin(t * 0.55) * 0.55; spin.position.y = Math.sin(t * 0.9) * 0.08
      solid.opacity = white.opacity = k; solid.emissiveIntensity = (0.55 + pulse * 0.55) * flick; white.emissiveIntensity = (1.0 + pulse * 0.8) * flick
      holo.uniforms.uTime.value = t; holo.uniforms.uPower.value = k * (0.35 + pulse * 0.35) * flick; edge.opacity = k * flick
      waves.forEach((w, i) => { const q = (t * 0.42 + i / 4) % 1; w.scale.setScalar(1 + q * 1.15); w.material.opacity = k * (1 - q) * (1 - q) * 0.9 })
      halo.material.uniforms.uP.value = k * (0.07 + pulse * 0.09) * flick; cone.material.uniforms.uP.value = k * flick; cone.material.uniforms.uTime.value = t * 3
    }
  }
}

/* ================================================== packets on curves */
function packetSwarm(curves, perCurve, geometry, colorOf, size) {
  const n = curves.length * perCurve
  const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({ toneMapped: true }), n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = V(0, 0, 0), tan = V(0, 0, 0), z = V(0, 0, 1), s = V(1, 1, 1)
  for (let i = 0; i < n; i++) mesh.setColorAt(i, colorOf(Math.floor(i / perCurve)))
  mesh.frustumCulled = false
  return { mesh, update(t, speedOf, limitOf, power) {
    for (let i = 0; i < n; i++) { const c = Math.floor(i / perCurve), k = (t * speedOf(c) + (i % perCurve) / perCurve + c * 0.137) % 1, lim = limitOf(c); curves[c].getPoint(Math.min(k, 1), p); curves[c].getTangent(k, tan); q.setFromUnitVectors(z, tan); s.setScalar(k > lim ? 0 : size * power * Math.min(1, k * 12, (lim - k) * 16 + 0.15)); mesh.setMatrixAt(i, m.compose(p, q, s)) }
    mesh.instanceMatrix.needsUpdate = true
  } }
}

/* ============================================ intrusion detection engine */
export function createDetection() {
  const root = new THREE.Group(); root.position.set(0.5, 0, -28.4); root.rotation.y = 0.42; root.scale.setScalar(0.94)
  const X0 = -5.6, X1 = 5.6, src = SOURCES.map((s, i) => V(X0 - (i % 2) * 0.5, 2.15 + i * 0.82, Math.sin(i * 1.7) * 0.7)), hostile = 3
  const srv = [V(X1, 2.4, 0.5), V(X1 + 0.5, 3.7, -0.5), V(X1, 5.0, 0.4), V(X1 + 0.4, 6.2, -0.3)], target = 1, gateX = 0
  const curves = [], meta = []
  src.forEach((a, i) => { const outs = i === hostile ? [target] : [(i + 2) % 4, (i * 3) % 4]; outs.forEach((o) => { const b = srv[o]; curves.push(new THREE.CatmullRomCurve3([a, V(-3, lerp(a.y, 4.1, 0.55), a.z), V(gateX, 4.1 + (a.y - 4.1) * 0.28, 0), V(3, lerp(b.y, 4.1, 0.55), b.z), b])); meta.push({ i, udp: SOURCES[i].proto === 'UDP', bad: i === hostile }) }) })
  const lineM = meta.map((m) => { const mat = new THREE.MeshBasicMaterial(add({ color: m.bad ? RED : m.udp ? ICE : CYAN, opacity: 0.2 })); return mat })
  curves.forEach((c, i) => root.add(new THREE.Mesh(new THREE.TubeGeometry(c, 70, meta[i].bad ? 0.022 : 0.011, 6), lineM[i])))
  const tcp = curves.filter((_, i) => !meta[i].udp && !meta[i].bad), udp = curves.filter((_, i) => meta[i].udp), bad = curves.filter((_, i) => meta[i].bad)
  const hdr = (c, k) => c.clone().multiplyScalar(k)
  const swT = packetSwarm(tcp, 9, new THREE.BoxGeometry(1, 1, 1.7), () => hdr(CYAN, 2), 0.075), swU = packetSwarm(udp, 9, new THREE.SphereGeometry(0.62, 10, 8), () => hdr(SNOW, 1.6), 0.085), swB = packetSwarm(bad, 25, new THREE.OctahedronGeometry(0.8), () => hdr(RED, 2.6), 0.12)
  root.add(swT.mesh, swU.mesh, swB.mesh)

  const boxM = new THREE.MeshStandardMaterial({ color: '#17405f', emissive: '#29D9F2', emissiveIntensity: 0.32, metalness: 0.5, roughness: 0.3, transparent: true, opacity: 0.94 })
  const nodeM = new THREE.MeshStandardMaterial({ color: '#1c5678', emissive: '#29D9F2', emissiveIntensity: 0.9, roughness: 0.3 }), foeM = new THREE.MeshStandardMaterial({ color: '#5c0713', emissive: '#FF354D', emissiveIntensity: 1.8, roughness: 0.3 })
  const labels = []
  const tag = (o, x, y, z) => { o.position.set(x, y, z); labels.push(o); root.add(o); return o }
  // source nodes: height of the bar beside each one is its connection frequency
  const bars = []
  src.forEach((p, i) => {
    const b = i === hostile, m = new THREE.Mesh(new THREE.IcosahedronGeometry(b ? 0.27 : 0.17, 1), b ? foeM : nodeM); m.position.copy(p); root.add(m)
    tag(label(SOURCES[i].ip, b ? { color: '#ffe3e6', line: 'rgba(255,53,77,.95)', bg: 'rgba(60,8,20,.85)', size: 0.42, weight: 600 } : { size: 0.33 }), p.x - 1.35, p.y, p.z)
    for (let k = 0; k < 12; k++) { const g = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.05), new THREE.MeshBasicMaterial(add({ color: b ? RED : CYAN }))); g.position.set(p.x + 0.42 + k * 0.075, p.y + 0.3, p.z); g.userData = { i, k, b }; bars.push(g); root.add(g) }
  })
  // destination servers
  const servers = srv.map((p, i) => { const g = new THREE.Group(); g.position.copy(p); const own = boxM.clone(); for (let k = 0; k < 3; k++) { const u = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.2, 0.8), own); u.position.y = (k - 1) * 0.25; g.add(u); const l = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.02), new THREE.MeshBasicMaterial({ color: hdr(CYAN, 2) })); l.position.set(-0.1, (k - 1) * 0.25, 0.41); g.add(l) } root.add(g); g.userData.m = own; tag(label(i === target ? TARGET : ['10.0.0.12', '', '10.0.0.26', '10.0.0.41'][i], { size: i === target ? 0.42 : 0.33 }), p.x + 1.6, p.y, p.z); return g })
  const reticle = new THREE.Group(); reticle.position.copy(srv[target]); root.add(reticle)
  for (let k = 0; k < 2; k++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.95 + k * 0.2, 0.02, 6, 48, Math.PI * (k ? 1.3 : 1.7)), new THREE.MeshBasicMaterial(add({ color: hdr(RED, 1.8) }))); reticle.add(r) }
  // inspection gate
  const gate = new THREE.Group(); gate.position.set(gateX, 4.1, 0); gate.rotation.y = Math.PI / 2; root.add(gate)
  const rings = [1.5, 1.72, 2.02].map((r, i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, i === 1 ? 0.075 : 0.022, 8, 72, i === 1 ? Math.PI * 2 : Math.PI * (1.45 - i * 0.25)), new THREE.MeshBasicMaterial(add({ color: hdr(CYAN, i === 1 ? 0.7 : 1.3) }))); gate.add(m); return m })
  const teeth = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.2, 0.12), new THREE.MeshBasicMaterial(add({ color: hdr(ICE, 1.2) })), 48); for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; teeth.setMatrixAt(i, new THREE.Matrix4().makeRotationZ(a).multiply(new THREE.Matrix4().makeTranslation(0, 1.88, 0))) } gate.add(teeth)
  const lensM = new THREE.ShaderMaterial(add({ side: THREE.DoubleSide, uniforms: { uTime: { value: 0 }, uP: { value: 1 }, uC: { value: CYAN.clone() } }, vertexShader: 'varying vec2 vU; void main(){ vU = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }', fragmentShader: 'varying vec2 vU; uniform float uTime, uP; uniform vec3 uC; void main(){ float r = length(vU); float a = atan(vU.y, vU.x); float sw = pow(fract((a / 6.2831) - uTime * 0.35), 5.0); float ring = smoothstep(0.03, 0.0, abs(fract(r * 5.0 - uTime * 0.4) - 0.5) - 0.03); gl_FragColor = vec4(uC * (0.05 + 0.5 * sw + 0.16 * ring) * smoothstep(1.0, 0.96, r) * uP, 1.0); }' }))
  gate.add(new THREE.Mesh(new THREE.CircleGeometry(1.5, 48), lensM))
  // travelling scan sheet
  const scanM = new THREE.ShaderMaterial(add({ side: THREE.DoubleSide, uniforms: { uP: { value: 1 }, uC: { value: CYAN.clone() } }, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }', fragmentShader: 'varying vec2 vU; uniform float uP; uniform vec3 uC; void main(){ vec2 g = abs(fract(vU * vec2(16.0, 26.0)) - 0.5); float l = smoothstep(0.44, 0.5, max(g.x, g.y)); vec2 e = min(vU, 1.0 - vU); float b = smoothstep(0.025, 0.0, min(e.x, e.y)); gl_FragColor = vec4(uC * (0.05 + l * 0.32 + b * 1.4) * uP, 1.0); }' }))
  const scan = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 5.6), scanM); scan.rotation.y = Math.PI / 2; scan.position.y = 4.1; root.add(scan)
  // port scan: a wall of ports being probed one after another on the target
  const COLS = 10, ROWS = 6, ports = new THREE.InstancedMesh(new THREE.BoxGeometry(0.17, 0.17, 0.05), new THREE.MeshBasicMaterial(add({ color: '#ffffff' })), COLS * ROWS)
  for (let i = 0; i < COLS * ROWS; i++) { ports.setMatrixAt(i, new THREE.Matrix4().makeTranslation(0.9 + (i % COLS) * 0.21, 1.25 + Math.floor(i / COLS) * 0.21, 2.6)); ports.setColorAt(i, CYAN) } ports.frustumCulled = false; root.add(ports)
  const portTag = tag(label('Port scan on ' + TARGET, { size: 0.3 }), 1.85, 2.72, 2.6)
  // traced route from attacker to victim
  const traceM = new THREE.ShaderMaterial(add({ uniforms: { uK: { value: 0 }, uTime: { value: 0 }, uP: { value: 1 } }, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }', fragmentShader: 'varying vec2 vU; uniform float uK, uTime, uP; void main(){ float on = step(vU.x, uK); float head = exp(-pow((vU.x - uK) * 22.0, 2.0)); gl_FragColor = vec4(vec3(1.0,0.16,0.24) * (on * (0.55 + 0.45 * sin(vU.x * 90.0 - uTime * 14.0)) + head * 5.0) * uP, 1.0); }' }))
  root.add(new THREE.Mesh(new THREE.TubeGeometry(bad[0], 120, 0.055, 8), traceM))
  const sevRing = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.07, 8, 90), new THREE.ShaderMaterial(add({ uniforms: { uK: { value: 0 } }, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }', fragmentShader: 'varying vec2 vU; uniform float uK; void main(){ float seg = step(0.12, fract(vU.x * 36.0)); vec3 c = mix(vec3(0.16,0.85,0.95), vec3(1.0,0.15,0.25), smoothstep(0.25, 0.8, vU.x)); gl_FragColor = vec4(c * seg * (0.12 + 2.2 * step(vU.x, uK)), 1.0); }' })))
  sevRing.position.copy(srv[target]); sevRing.rotation.z = Math.PI / 2; root.add(sevRing)
  const col = new THREE.Color()
  return {
    group: root,
    update(t, f, cam) {
      const k = smooth(4.98, 5.18, f) * (1 - smooth(5.96, 6.1, f)); root.visible = k > 0.002; if (!root.visible) return
      const q = clamp((f - 5.1) / 0.8), analyse = smooth(0.2, 0.34, q), found = smooth(0.46, 0.6, q), scored = smooth(0.7, 0.95, q)
      root.scale.set(0.94, 0.94 * lerp(0.02, 1, smooth(0, 0.8, k)), 0.94)
      swT.update(t, () => 0.13, () => 1, k); swU.update(t, () => 0.1, () => 1, k); swB.update(t, () => 0.24, () => 1, k * (0.55 + 0.45 * found))
      meta.forEach((m, i) => { lineM[i].opacity = k * (m.bad ? 0.3 + 0.6 * found : 0.22 - 0.12 * found) })
      nodeM.emissiveIntensity = 0.9 - 0.45 * found; foeM.emissiveIntensity = 1.1 + found * (1.4 + 0.9 * Math.sin(t * 6)); foeM.color.copy(RED).multiplyScalar(0.35)
      bars.forEach((b) => { const { i, k: n, b: h } = b.userData, v = (h ? 0.55 + 0.45 * Math.abs(Math.sin(n * 2.1 + t * 5)) : (SOURCES[i].rate / 25) * (0.6 + 0.6 * Math.abs(Math.sin(n * 1.7 + t * 1.2)))) * analyse; b.scale.y = Math.max(v * (h ? 2.1 : 1.6), 0.03); b.position.y = src[i].y + 0.24 + b.scale.y * 0.15; b.material.opacity = k * 0.95 })
      servers.forEach((s, i) => { const hit = i === target ? found : 0; s.userData.m.emissive.copy(CYAN).lerp(RED, hit); s.userData.m.emissiveIntensity = 0.32 + hit * (0.35 + 0.25 * Math.sin(t * 8)) })
      reticle.lookAt(cam.position); reticle.children[0].rotation.z = t * 0.9; reticle.children[1].rotation.z = -t * 0.6; reticle.scale.setScalar(lerp(2.2, 1, found)); reticle.children.forEach((c) => { c.material.opacity = found * k })
      rings.forEach((r, i) => { r.rotation.z = t * (i === 0 ? 0.6 : i === 2 ? -0.35 : 0) ; r.material.opacity = k }); teeth.rotation.z = t * 0.12; teeth.material.opacity = k * 0.28
      lensM.uniforms.uTime.value = t; lensM.uniforms.uP.value = k * (0.5 + analyse); lensM.uniforms.uC.value.copy(CYAN).lerp(RED, found * 0.6)
      scan.position.x = Math.sin(t * 0.75) * 5.2; scanM.uniforms.uP.value = k * analyse * 0.75 * (1 - scored * 0.6); scanM.uniforms.uC.value.copy(CYAN).lerp(RED, found * smooth(1.5, 4.5, Math.abs(scan.position.x)))
      const head = (t * 16) % (COLS * ROWS + 20); for (let i = 0; i < COLS * ROWS; i++) { const d = head - i; col.copy(d > 0 && d < 1.4 ? SNOW : d > 0 && i % 13 === 4 ? RED : CYAN).multiplyScalar((d > 0 && d < 1.4 ? 2.4 : d > 0 ? (i % 13 === 4 ? 2 : 0.5) : 0.13) * k * analyse); ports.setColorAt(i, col) } ports.instanceColor.needsUpdate = true
      labels.forEach((l) => { l.material.opacity = k * (l === portTag ? analyse : 1) })
      traceM.uniforms.uK.value = found * 1.02; traceM.uniforms.uTime.value = t; traceM.uniforms.uP.value = k * smooth(0.01, 0.1, found)
      sevRing.quaternion.copy(reticle.quaternion); sevRing.rotateZ(Math.PI / 2); sevRing.scale.setScalar(1.18); sevRing.material.uniforms.uK.value = scored * 0.9; sevRing.visible = scored > 0.01
    }
  }
}

/* ======================================================== active defence */
const HEX = /* glsl */`
vec4 hexc(vec2 p){ const vec2 s = vec2(1.0, 1.7320508); vec4 hC = floor(vec4(p, p - vec2(0.5, 1.0)) / s.xyxy) + 0.5; vec4 h = vec4(p - hC.xy * s, p - (hC.zw + 0.5) * s); return dot(h.xy,h.xy) < dot(h.zw,h.zw) ? vec4(h.xy, hC.xy) : vec4(h.zw, hC.zw + 0.5); }
float hexd(vec2 p){ p = abs(p); return max(dot(p, vec2(0.5, 0.8660254)), p.x); }
`
export function createDefence() {
  const root = new THREE.Group(), FW = -61, hit = V(-0.35, 2.7, FW), core = V(0, 2.0, -69)
  const wallM = new THREE.ShaderMaterial(add({
    side: THREE.DoubleSide, uniforms: { uTime: { value: 0 }, uForm: { value: 0 }, uImpact: { value: 0 }, uHit: { value: new THREE.Vector2(hit.x, hit.y) }, uPhase: { value: 0 } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${NOISE}${HEX} varying vec3 vW; uniform float uTime, uForm, uImpact, uPhase; uniform vec2 uHit;
      void main(){ vec2 p = vW.xy; vec4 h = hexc(p * 1.55); float e = hexd(h.xy); float id = h21(h.zw + 3.7); float r = length(h.zw * vec2(1.0,1.732) / 1.55 - uHit);
        float born = smoothstep(0.0, 0.12, uForm * 1.35 - r * 0.115 - id * 0.18); float flash = exp(-abs(uForm * 1.35 - r * 0.115 - id * 0.18 - 0.06) * 14.0) * step(uForm, 0.999);
        float line = smoothstep(0.462, 0.492, e); float inner = smoothstep(0.5, 0.0, e);
        float flow = pow(vnoise(vec2(p.x * 1.1, p.y * 0.7 - uTime * 1.6)), 2.0) + 0.6 * exp(-abs(fract(p.y * 0.16 - uTime * 0.16) - 0.5) * 22.0);
        float d = length(p - uHit); float rip = 0.0; for (int i = 0; i < 3; i++) { float q = fract(uPhase + float(i) / 3.0); rip += exp(-abs(d - q * 6.5) * 5.0) * (1.0 - q); }
        vec3 cold = vec3(0.10, 0.62, 0.98), ice = vec3(0.62, 0.95, 1.05);
        vec3 c = cold * (0.05 + 0.26 * flow * (0.3 + 0.7 * id)) + vec3(0.18,0.72,1.0) * line * (0.30 + 0.75 * flow) + ice * flash * 1.7;
        c += (vec3(0.3,0.8,1.0) * 1.1 * rip + vec3(1.0,0.12,0.2) * exp(-d * 1.9) * 2.2) * uImpact * (0.25 + line);
        gl_FragColor = vec4(c * born, 1.0); }`
  }))
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(11, 6.8), wallM); wall.position.set(0, 3.4, FW); root.add(wall)
  const frameM = new THREE.MeshBasicMaterial({ color: '#29D9F2' }); for (const [w, h, x, y] of [[0.14, 6.6, -5.45, 3.3], [0.14, 6.6, 5.45, 3.3], [11, 0.12, 0, 6.62], [11, 0.1, 0, 0.07]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.3), frameM); b.position.set(x, y, FW); root.add(b) }
  // shield around the protected server
  const shM = new THREE.ShaderMaterial(add({
    side: THREE.DoubleSide, uniforms: { uTime: { value: 0 }, uK: { value: 0 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vP = normalize(position); vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `${NOISE}${HEX} varying vec3 vN; varying vec3 vV; varying vec3 vP; uniform float uTime, uK;
      void main(){ float f = pow(max(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0), 2.4); vec2 q = vec2(atan(vP.x, vP.z) * 5.0, asin(clamp(vP.y,-1.0,1.0)) * 5.6); vec4 h = hexc(q); float line = smoothstep(0.42, 0.49, hexd(h.xy)); float id = h21(h.zw);
        float grow = smoothstep(0.0, 0.16, uK * 1.3 - (vP.y * 0.5 + 0.5) - id * 0.1); float tw = 0.5 + 0.5 * sin(uTime * 1.6 + id * 20.0);
        vec3 c = vec3(0.16,0.72,1.0) * (f * 0.62 + line * (0.07 + 0.16 * tw) + 0.012) + vec3(0.6,0.95,1.1) * exp(-abs(uK * 1.3 - (vP.y * 0.5 + 0.5)) * 18.0) * step(uK, 0.995);
        gl_FragColor = vec4(c * grow, 1.0); }`
  }))
  const shield = new THREE.Mesh(new THREE.SphereGeometry(3.15, 64, 40), shM); shield.position.copy(core); shield.scale.y = 1.05; root.add(shield)
  const orbit = [0, 1, 2].map((i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(3.35 + i * 0.12, 0.018, 6, 90, Math.PI * 1.4), new THREE.MeshBasicMaterial(add({ color: ICE.clone().multiplyScalar(1.8) }))); m.position.copy(core); root.add(m); return m })
  // hostile connections
  const start = V(-0.8, 2.9, -45.5), curves = [0, 1, 2, 3, 4].map((i) => new THREE.CatmullRomCurve3([start.clone().add(V(0, (i - 2) * 0.12, 0)), V(-2.0 + Math.sin(i * 1.9) * 0.9, 2.9 + Math.cos(i * 1.9) * 0.9, -50.5), V(-0.2 + Math.cos(i * 2.4) * 1.0, 2.7 + Math.sin(i * 2.4) * 0.9, -56), hit.clone()]))
  const beamM = new THREE.ShaderMaterial(add({ uniforms: { uK: { value: 0 }, uTime: { value: 0 }, uP: { value: 0 } }, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }', fragmentShader: 'varying vec2 vU; uniform float uK, uTime, uP; void main(){ float on = step(vU.x, uK); gl_FragColor = vec4(vec3(1.0,0.13,0.21) * on * (0.35 + 0.9 * pow(0.5 + 0.5 * sin(vU.x * 46.0 - uTime * 15.0), 4.0) + 2.6 * exp(-pow((vU.x - uK) * 26.0, 2.0))) * uP, 1.0); }' }))
  curves.forEach((c, i) => root.add(new THREE.Mesh(new THREE.TubeGeometry(c, 90, i ? 0.022 : 0.06, 8), beamM)))
  const swarm = packetSwarm(curves, 14, new THREE.OctahedronGeometry(1), () => RED.clone().multiplyScalar(1.7), 0.075); root.add(swarm.mesh)
  // sparks thrown back from the impact point
  const N = 520, r = rng(3), sp = new Float32Array(N * 3), sd = new Float32Array(N); for (let i = 0; i < N; i++) { const a = r() * 6.283, e = r() * 1.4; sp.set([Math.cos(a) * Math.sin(e), Math.sin(a) * Math.sin(e), Math.cos(e)].map((v) => v * (1.4 + r() * 4)), i * 3); sd[i] = r() }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('aS', new THREE.BufferAttribute(sd, 1))
  const spM = new THREE.ShaderMaterial(add({ uniforms: { uTime: { value: 0 }, uP: { value: 0 }, uScale: { value: 800 } }, vertexShader: 'attribute float aS; uniform float uTime, uP, uScale; varying float vA; void main(){ float q = fract(uTime * (0.6 + aS * 0.5) + aS * 7.0); vec3 p = position * q; p.y -= q * q * 2.2; vA = (1.0 - q) * uP; vec4 mv = modelViewMatrix * vec4(p,1.0); gl_PointSize = uScale * 0.035 / -mv.z * (1.0 - q * 0.6); gl_Position = projectionMatrix * mv; }', fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(mix(vec3(1.0,0.2,0.28), vec3(1.0,0.8,0.8), vA) * vA * smoothstep(0.5, 0.1, d) * 2.4, 1.0); }' }))
  const sparks = new THREE.Points(sg, spM); sparks.position.copy(hit); sparks.frustumCulled = false; root.add(sparks)
  const foe = label(ATTACKER, { color: '#ffe3e6', line: 'rgba(255,53,77,.95)', bg: 'rgba(60,8,20,.88)', size: 0.4, weight: 600 }), done = label('Blocked', { color: '#EAF6FF', line: 'rgba(41,217,242,.95)', bg: 'rgba(6,46,72,.9)', size: 0.46, weight: 600 }), safe = label('Protected server ' + TARGET, { size: 0.36 })
  foe.position.set(-1.5, 4.35, -58.6); done.position.set(-0.35, 3.75, FW + 0.6); safe.position.set(0, 5.45, -68); root.add(foe, done, safe)
  return {
    group: root, sparks: spM,
    update(t, f) {
      root.visible = f > 6.12 && f < 7.22; if (!root.visible) return
      const form = smooth(6.24, 6.46, f), sh = smooth(6.34, 6.56, f), reach = smooth(6.3, 6.54, f), block = smooth(6.62, 6.74, f), leave = 1 - smooth(6.92, 7.02, f)
      const impact = smooth(6.52, 6.56, f) * (1 - block * 0.85)
      wallM.uniforms.uTime.value = t; wallM.uniforms.uForm.value = form * leave; wallM.uniforms.uImpact.value = impact * (0.8 + 0.2 * Math.sin(t * 22)); wallM.uniforms.uPhase.value = (t * 0.7) % 1
      frameM.color.copy(CYAN).multiplyScalar(0.15 + form * leave * 1.1)
      shM.uniforms.uTime.value = t; shM.uniforms.uK.value = sh * (1 - smooth(6.86, 6.95, f)); orbit.forEach((o, i) => { o.rotation.set(Math.PI / 2 + 0.35 * Math.sin(i * 2 + t * 0.3), 0.3 * i, t * (0.5 - i * 0.35)); o.material.opacity = sh * (1 - smooth(6.86, 6.95, f)) * 0.9 })
      beamM.uniforms.uK.value = reach * (1 - block); beamM.uniforms.uTime.value = t; beamM.uniforms.uP.value = 1 - block
      swarm.update(t, (c) => 0.42 + c * 0.03, () => reach * (1 - block), 1 - block)
      spM.uniforms.uTime.value = t; spM.uniforms.uP.value = impact
      foe.material.opacity = smooth(6.4, 6.5, f) * (1 - block); done.material.opacity = block * leave; done.scale.set(0.46 * 5.625 * lerp(1.5, 1, block), 0.46 * lerp(1.5, 1, block), 1); safe.material.opacity = sh * leave * 0.95
    }
  }
}

/* ===================================================== threat intelligence */
export function createIntelligence() {
  const root = new THREE.Group(); root.position.set(0, 0, -96); const R = 3.5, globe = new THREE.Group(); globe.position.y = 6; root.add(globe)
  const n = land.length / 2, lp = new Float32Array(n * 3), P = (lat, lon, rad) => { const a = (lat * Math.PI) / 180, o = (lon * Math.PI) / 180; return V(Math.cos(a) * Math.sin(o), Math.sin(a), Math.cos(a) * Math.cos(o)).multiplyScalar(rad) }
  for (let i = 0; i < n; i++) P(land[i * 2] / 10, land[i * 2 + 1] / 10, R).toArray(lp, i * 3)
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3))
  const landM = new THREE.ShaderMaterial(add({ uniforms: { uScale: { value: 800 }, uP: { value: 1 }, uTime: { value: 0 } }, vertexShader: 'uniform float uScale, uTime; varying float vB; void main(){ vec3 n = normalize(normalMatrix * normalize(position)); vec4 mv = modelViewMatrix * vec4(position,1.0); vB = 0.25 + 0.75 * smoothstep(-0.25, 0.5, dot(n, normalize(-mv.xyz))); vB *= 0.8 + 0.6 * exp(-pow(fract(position.y * 0.12 - uTime * 0.12) - 0.5, 2.0) * 160.0); gl_PointSize = uScale * 0.075 / -mv.z; gl_Position = projectionMatrix * mv; }', fragmentShader: 'uniform float uP; varying float vB; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(0.42,0.86,1.0) * vB * smoothstep(0.5, 0.3, d) * uP * 1.15, 1.0); }' }))
  globe.add(new THREE.Points(lg, landM))
  const ball = new THREE.Mesh(new THREE.SphereGeometry(R * 0.985, 64, 40), new THREE.MeshBasicMaterial({ color: '#04182a', transparent: true, opacity: 0.86 })); ball.renderOrder = 1; globe.add(ball)
  const air = hologram('#4C9FCB', { base: 0, rim: 1.15 }); globe.add(new THREE.Mesh(new THREE.SphereGeometry(R * 1.05, 48, 32), air))
  for (const la of [-60, -30, 0, 30, 60]) { const c = Math.cos((la * Math.PI) / 180) * R * 1.004, l = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 80 }, (_, i) => V(Math.cos((i / 80) * 6.2832) * c, Math.sin((la * Math.PI) / 180) * R * 1.004, Math.sin((i / 80) * 6.2832) * c))), new THREE.LineBasicMaterial(add({ color: '#1c5f86' }))); globe.add(l) }
  const base = [-77.8, 166.7], from = [[52, 5], [37, -122], [1, 103], [-23, -46], [31, 74], [55, 37], [35, 139], [6, 3], [-33, 151], [48, -100]], arcs = []
  from.forEach(([la, lo], i) => { const a = P(la, lo, R), b = P(...base, R), mid = a.clone().add(b).multiplyScalar(0.5), up = mid.lengthSq() < 0.5 ? V(1, 0, 0) : mid.clone().normalize(); const c = new THREE.QuadraticBezierCurve3(a, up.multiplyScalar(R * (1.4 + a.distanceTo(b) / (R * 3))), b); arcs.push(c); const hot = i % 3 === 0; globe.add(new THREE.Mesh(new THREE.TubeGeometry(c, 50, hot ? 0.018 : 0.011, 5), new THREE.MeshBasicMaterial(add({ color: hot ? RED : CYAN, opacity: hot ? 0.75 : 0.45 })))); const ping = new THREE.Mesh(new THREE.SphereGeometry(hot ? 0.085 : 0.055, 12, 8), new THREE.MeshBasicMaterial({ color: (hot ? RED : CYAN).clone().multiplyScalar(2.2) })); ping.position.copy(a); globe.add(ping) })
  const swarm = packetSwarm(arcs, 4, new THREE.SphereGeometry(1, 8, 6), (c) => (c % 3 === 0 ? RED : SNOW).clone().multiplyScalar(2.4), 0.05); globe.add(swarm.mesh)
  const hub = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshBasicMaterial({ color: SNOW.clone().multiplyScalar(2.4) })); hub.position.copy(P(...base, R * 1.03)); globe.add(hub)
  // historical activity: 120 days as a ring of columns on the floor
  const D = 120, hist = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 1, 0.16), new THREE.MeshBasicMaterial(add({ color: '#ffffff' })), D), r = rng(61), hv = Array.from({ length: D }, (_, i) => clamp(0.18 + 0.2 * Math.sin(i * 0.21) + 0.55 * Math.pow(r(), 3) + (i > 86 && i < 95 ? 0.5 : 0), 0.06, 1)); hist.frustumCulled = false; root.add(hist)
  const m = new THREE.Matrix4(), c3 = new THREE.Color(); hv.forEach((v, i) => hist.setColorAt(i, c3.copy(v > 0.68 ? RED : v > 0.42 ? ICE : CYAN).multiplyScalar(v > 0.68 ? 1.5 : 0.75)))
  // severity columns
  const sev = [['Low', 0.34, '#4C9FCB'], ['Medium', 0.52, '#29D9F2'], ['High', 0.78, '#ff7d5c'], ['Critical', 0.94, '#FF354D']].map(([name, v, color], i) => {
    const g = new THREE.Group(), a = -0.98 - i * 0.15; g.position.set(Math.sin(a) * 11.2, 0, Math.cos(a) * 11.2); root.add(g)
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 4.2, 28, 1, true), hologram(color, { base: 0.03, rim: 0.7, side: THREE.DoubleSide })); outer.position.y = 2.3; g.add(outer)
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 1, 24), new THREE.MeshBasicMaterial(add({ color: new THREE.Color(color).multiplyScalar(0.85) }))); g.add(inner)
    const l = label(`${name} ${Math.round(v * 100)}`, { size: 0.42 }); l.position.y = 4.85; g.add(l); return { v, inner, l, outer }
  })
  // floating panels
  const panel = (draw, a, y, rad, w, h, pw, ph) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: panelTexture(pw, ph, draw), transparent: true, side: THREE.DoubleSide, depthWrite: false, color: new THREE.Color(1.3, 1.3, 1.3) })); p.position.set(Math.sin(a) * rad, y, Math.cos(a) * rad); p.renderOrder = 30; root.add(p); return p }
  const panels = [panel(drawReputation, -1.98, 5.0, 10.4, 5.6, 4.8, 784, 672), panel(drawCategories, -2.62, 5.0, 10.6, 5.6, 4.26, 784, 596)]
  // suspicious pattern: a rotating lattice of linked events above the globe
  const pts = Array.from({ length: 60 }, () => { const a = r() * 6.283, q = 5.2 + r() * 1.7; return V(Math.cos(a) * q, 6 + (r() - 0.5) * 4.4, Math.sin(a) * q) }), seg = [], sc = []
  pts.forEach((p, i) => pts.forEach((q, j) => { if (j > i && p.distanceTo(q) < 1.75) { seg.push(...p.toArray(), ...q.toArray()); const h = (i * 7 + j) % 6 === 0; const c = h ? [1, 0.15, 0.25] : [0.12, 0.5, 0.66]; sc.push(...c, ...c) } }))
  const lat = new THREE.Group(), lgeo = new THREE.BufferGeometry(); lgeo.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3)); lgeo.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3)); const latM = new THREE.LineBasicMaterial(add({ vertexColors: true })); lat.add(new THREE.LineSegments(lgeo, latM))
  const pg = new THREE.BufferGeometry().setFromPoints(pts), ptM = new THREE.PointsMaterial(add({ size: 0.13, color: ICE.clone().multiplyScalar(1.5) })); lat.add(new THREE.Points(pg, ptM)); root.add(lat)
  return {
    group: root, landM,
    update(t, f, cam) {
      root.visible = f > 6.6; if (!root.visible) return
      const k = smooth(7.0, 7.35, f); globe.rotation.y = t * 0.09 + f * 0.7; globe.scale.setScalar(lerp(0.3, 1, k)); landM.uniforms.uP.value = lerp(0.2, 1, k); landM.uniforms.uTime.value = t; air.uniforms.uTime.value = t; swarm.update(t, (c) => 0.16 + (c % 4) * 0.03, () => 1, k); hub.scale.setScalar(1 + 0.4 * Math.sin(t * 5))
      hv.forEach((v, i) => { const a = (i / D) * Math.PI * 2, g = smooth(0, 1, clamp(k * 2.2 - i / D)), h = Math.max(v * 2.5 * g, 0.02); m.makeRotationY(a); m.setPosition(Math.sin(a) * 6.5, 0.05 + h / 2, Math.cos(a) * 6.5); m.elements[4] *= h; m.elements[5] *= h; m.elements[6] *= h; hist.setMatrixAt(i, m) }); hist.instanceMatrix.needsUpdate = true
      sev.forEach((s, i) => { const h = 4 * s.v * smooth(7.15 + i * 0.05, 7.42 + i * 0.05, f); s.inner.scale.y = Math.max(h, 0.01); s.inner.position.y = 0.25 + h / 2; s.outer.material.uniforms.uTime.value = t; s.l.material.opacity = k })
      panels.forEach((p, i) => { p.lookAt(cam.position.x, p.getWorldPosition(new THREE.Vector3()).y, cam.position.z); p.material.opacity = smooth(7.12 + i * 0.1, 7.35 + i * 0.1, f) * (1 - smooth(8.02, 8.18, f)) }); lat.rotation.y = -t * 0.05; latM.opacity = 0.55 * k; ptM.opacity = k
    }
  }
}
export { windowed }
