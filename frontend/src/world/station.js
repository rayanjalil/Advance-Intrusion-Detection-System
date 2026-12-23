import * as THREE from 'three'
import { Builder, V, rng } from './util'
import { groundHeight } from './landscape'

// Lamps that light the snow: [x, z, radius, strength]
export const POOLS = [
  [0, 9, 34, 0.75], [-15, 4, 26, 0.55], [15, 4, 26, 0.55], [-41, -8, 26, 0.5], [41, -8, 26, 0.5], [0, -96, 44, 0.45],
  [38, 46, 18, 0.65], [-25, 33, 17, 0.75], [-7, 34, 9, 0.7], [7, 50, 9, 0.7], [-7, 66, 9, 0.7], [7, 82, 9, 0.7], [-7, 98, 9, 0.7], [7, 114, 9, 0.7], [-7, 130, 9, 0.7], [7, 146, 9, 0.7], [-29, -24, 16, 0.4], [29, -24, 16, 0.4]
]

function signTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 128
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.font = '600 78px "Geologica Variable", sans-serif'; g.letterSpacing = '14px'; g.fillText('ADVANCE / IDS', 512, 68)
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8
  return t
}

export function createStation(mats) {
  const root = new THREE.Group(), B = new Builder(), halos = [], r = rng(8)
  const side = Math.PI / 2 // extrusions made in (−z, y) and pushed along +x

  /* main hall ------------------------------------------------------- */
  B.box('deep', 47, 0.7, 47, 0, -0.4, -22.5)
  B.box('edge', 46.6, 0.07, 0.07, 0, -0.62, 1.05).box('edge', 0.07, 0.07, 46, -23.55, -0.62, -22.5).box('edge', 0.07, 0.07, 46, 23.55, -0.62, -22.5)
  for (let x = -20; x <= 20; x += 8) for (let z = -2; z > -46; z -= 10) B.cyl('steel', 0.32, 0.42, 4, x, -2.6, z, 10)
  const roof = [[-8.5, 14.35], [-8.5, 14.8], [5, 16.5], [30, 17.1], [48, 15.2], [48, 13.35], [0, 13.35]]
  B.extrude('dark', roof, 50, -25, 0, 0, side)
  B.extrude('snow', [[-8.1, 14.85], [5, 16.55], [30, 17.15], [47.5, 15.25], [47.5, 15.7], [30, 17.75], [12, 17.4], [4, 17.0], [-7.6, 15.25]], 49.2, -24.6, 0, 0, side)
  B.box('cyan', 49.6, 0.1, 0.12, 0, 14.42, 8.52)
  B.box('ice', 42, 0.05, 0.4, 0, 14.02, 5.2, 0, -0.12)
  B.box('cyan', 0.1, 0.1, 50, -25.05, 14.0, -21).box('cyan', 0.1, 0.1, 50, 25.05, 14.0, -21)
  // façade
  for (const [w, x] of [[17, -13.5], [17, 13.5]]) B.box('facade', w, 13.2, 0.06, x, 6.7, 0)
  B.box('facade', 10, 6.4, 0.06, 0, 10.1, 0)
  for (let x = -22; x <= 22.01; x += 2.75) if (Math.abs(x) > 4.6) B.box('steel', 0.14, 13.4, 0.34, x, 6.7, 0.05); else B.box('steel', 0.14, 6.6, 0.34, x, 10.1, 0.05)
  for (const y of [0.1, 4.6, 8.9, 13.2]) { B.box('steel', 17.2, 0.26, 0.42, -13.5, y, 0.05).box('steel', 17.2, 0.26, 0.42, 13.5, y, 0.05); if (y > 6) B.box('steel', 10, 0.26, 0.42, 0, y, 0.05) }
  for (const x of [-22, -11, 11, 22]) { B.box('dark', 0.9, 14.6, 1.5, x, 6.3, 0.9); B.box('cyan', 0.09, 12.6, 0.06, x, 6.9, 1.68); B.beam('steel', V(x, 7, 1.6), V(x, 14.2, 7.4), 0.4) }
  // side walls: glass between raking structural ribs
  for (const s of [-1, 1]) {
    B.box('glass', 0.06, 13.2, 44, s * 22.2, 6.7, -22)
    for (let z = 0; z >= -44.1; z -= 4.4) {
      B.box('steel', 0.3, 13.4, 0.16, s * 22.25, 6.7, z)
      if (z < -1) { B.beam('dark', V(s * 30.5, -2.4, z), V(s * 23.7, 7.6, z), 0.62, 0.5); B.beam('dark', V(s * 23.7, 7.4, z), V(s * 25.2, 13.6, z), 0.5, 0.5); B.beam('steel', V(s * 27, 2.8, z), V(s * 22.4, 3.2, z), 0.2); B.box('cyan', 0.08, 0.5, 0.2, s * 24.4, 6.2, z + 0.28) }
    }
    for (const y of [4.6, 8.9]) B.box('steel', 0.36, 0.2, 44, s * 22.25, y, -22)
  }
  for (const s of [-1, 1]) B.box('hull', 19.8, 13.4, 0.5, s * 12.6, 6.7, -45.2)
  B.box('hull', 5.6, 10, 0.5, 0, 8.4, -45.2)

  /* entrance ------------------------------------------------------- */
  const gate = [[-6.2, 0], [-6.2, 5.2], [-4.8, 6.5], [4.8, 6.5], [6.2, 5.2], [6.2, 0], [3.9, 0], [3.9, 4.0], [3.2, 4.65], [-3.2, 4.65], [-3.9, 4.0], [-3.9, 0]]
  B.extrude('white', gate, 5.6, 0, 0, 0.1, 0, 0.06)
  B.extrude('dark', gate.map(([a, b]) => [a * 1.07, b * 1.05]), 0.7, 0, 0, 2.4)
  B.box('snow', 9.4, 0.4, 5.2, 0, 6.72, 2.9)
  for (const s of [-1, 1]) {
    B.beam('cyan', V(s * 4.0, 0.05, 5.86), V(s * 4.0, 4.05, 5.86), 0.09).beam('cyan', V(s * 4.0, 4.05, 5.86), V(s * 3.25, 4.75, 5.86), 0.09)
    for (const z of [1.2, 3.2]) B.box('ice', 0.06, 3.4, 0.08, s * 3.86, 1.9, z)
  }
  B.box('cyan', 6.5, 0.09, 0.09, 0, 4.75, 5.86)
  B.box('lamp', 5.4, 0.05, 0.35, 0, 4.6, 3.8).box('lamp', 5.4, 0.05, 0.35, 0, 4.6, 1.4)
  // arrival deck, steps, rails
  B.box('deep', 17, 0.4, 14, 0, -0.22, 7.6)
  B.box('edge', 0.08, 0.08, 14, -8.5, 0.0, 7.6).box('edge', 0.08, 0.08, 14, 8.5, 0.0, 7.6)
  for (let i = 0; i < 6; i++) { B.box('dark', 11, 0.14, 0.62, 0, -0.28 - i * 0.26, 14.8 + i * 0.58); B.box('soft', 10.6, 0.03, 0.03, 0, -0.24 - i * 0.26, 15.12 + i * 0.58) }
  for (const s of [-1, 1]) {
    for (let z = 1.2; z <= 14.4; z += 2.2) B.box('steel', 0.07, 1.05, 0.07, s * 8.4, 0.5, z)
    B.box('steel', 0.09, 0.07, 13.6, s * 8.4, 1.05, 7.7).box('steel', 0.05, 0.05, 13.6, s * 8.4, 0.55, 7.7)
    B.cyl('steel', 0.3, 0.4, 3, s * 7, -1.8, 4, 10).cyl('steel', 0.3, 0.4, 3, s * 7, -1.8, 12, 10)
    B.beam('steel', V(s * 5.4, 0.95, 14.6), V(s * 5.4, -0.6, 18), 0.07)
  }
  halos.push([0, 2.6, 6.6, 13, '#29D9F2', 0.13], [-3.9, 2.4, 6.2, 5, '#29D9F2', 0.14], [3.9, 2.4, 6.2, 5, '#29D9F2', 0.14])

  /* approach beacons ----------------------------------------------- */
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) {
    const z = 24 + i * 16, x = s * 7, y = groundHeight(x, z)
    B.box('dark', 0.24, 1.5, 0.24, x, y + 0.7, z).box('cyan', 0.28, 0.3, 0.28, x, y + 1.35, z).box('snow', 0.36, 0.1, 0.36, x, y + 1.56, z)
    halos.push([x, y + 1.35, z, 3.4, '#29D9F2', 0.42])
  }

  /* elevated modules left and right -------------------------------- */
  const shell = [[-3.1, 0], [3.1, 0], [5, 2.0], [5, 4.9], [3.3, 6.8], [-3.3, 6.8], [-5, 4.9], [-5, 2.0]]
  const pod = (x, z, ry, len) => B.at(x, 0.4, z, ry, () => {
    B.extrude('hull', shell, len, -len / 2, 0, 0, side)
    for (const e of [-1, 0, 1]) B.extrude('dark', shell.map(([a, b]) => [a * 1.045, 3.4 + (b - 3.4) * 1.05]), 0.7, (e * (len - 0.7)) / 2 - 0.35, 0, 0, side)
    B.extrude('snow', [[-3.3, 6.85], [3.3, 6.85], [2.6, 7.35], [0.4, 7.55], [-2.7, 7.3]], len - 0.6, -len / 2 + 0.3, 0, 0, side)
    for (const s of [-1, 1]) {
      const g = new THREE.PlaneGeometry(len / 2 - 1.3, 2.05); const u = g.attributes.uv
      for (const c of [-1, 1]) { const gg = g.clone(); const uu = gg.attributes.uv; for (let i = 0; i < u.count; i++) uu.setX(i, u.getX(i) * 0.7 + (c + 1) * 0.31 + s * 0.13); B.geo('window', gg, (c * len) / 4, 3.45, s * 5.06, s > 0 ? 0 : Math.PI) ; B.box('steel', len / 2 - 1.1, 0.12, 0.2, (c * len) / 4, 4.55, s * 5.05).box('steel', len / 2 - 1.1, 0.12, 0.2, (c * len) / 4, 2.35, s * 5.05) }
    }
    B.box('edge', len - 1, 0.06, 0.06, 0, -0.05, 3.1)
    for (const a of [-1, 1]) for (const b of [-1, 1]) { B.beam('steel', V((a * len) / 3, 0.6, b * 2.4), V((a * len) / 3 + a * 0.9, -2.6, b * 3.9), 0.34); B.box('dark', 1.6, 0.25, 0.9, (a * len) / 3 + a * 0.9, -2.35, b * 3.9) }
  })
  pod(-36, -13, 0.1, 16); pod(-54, -9.4, 0.3, 16); pod(36, -13, -0.1, 16); pod(54, -9.4, -0.3, 16)
  for (const s of [-1, 1]) {
    B.cyl('dark', 2.1, 2.1, 6, s * 25.6, 3.8, -14, 8, 0, 0, Math.PI / 2).cyl('dark', 2.1, 2.1, 4.5, s * 45.1, 3.8, -11.8, 8, 0, 0, Math.PI / 2)
    halos.push([s * 40, 4, -7, 26, '#4C9FCB', 0.16], [s * 56, 4, -3, 22, '#4C9FCB', 0.13], [s * 15, 6, 3, 34, '#29D9F2', 0.13])
  }
  // observation tower with radome
  B.at(67, -2, -20, 0.2, () => {
    B.cyl('hull', 2.6, 3.5, 17, 0, 8, 0, 8).cyl('dark', 4.8, 3.2, 1.6, 0, 16.8, 0, 8).cyl('soft', 4.7, 4.7, 1.5, 0, 18.3, 0, 8).cyl('dark', 5.1, 5.1, 0.5, 0, 19.3, 0, 8)
    B.geo('white', new THREE.IcosahedronGeometry(4.3, 3), 0, 22.6, 0); B.box('cyan', 0.1, 13, 0.1, 0, 8, 3.15)
  })
  halos.push([67, 16.5, -20, 20, '#9EDCF5', 0.2])
  // lattice mast
  const mx = -72, mz = -34, mh = 44, leg = (t, a, b) => V(mx + a * (3 - 2.7 * t), -2 + mh * t, mz + b * (3 - 2.7 * t))
  for (let i = 0; i < 11; i++) { const a = i / 11, b = (i + 1) / 11; for (const [p, q, u, v] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) { B.beam('steel', leg(a, p, q), leg(b, p, q), 0.2); B.beam('steel', leg(a, p, q), leg(b, u, v), 0.09); B.beam('steel', leg(b, p, q), leg(b, u, v), 0.09) } }
  B.cyl('steel', 0.06, 0.1, 6, mx, 45, mz, 6).box('redlamp', 0.5, 0.5, 0.5, mx, 48.2, mz).box('redlamp', 0.4, 0.4, 0.4, mx, 27, mz + 1.5)
  halos.push([mx, 48.2, mz, 13, '#FF354D', 0.9, 1], [mx, 27, mz + 1.5, 8, '#FF354D', 0.7, 1])
  // dishes
  const dish = (x, y, z, s, ry, tilt) => B.at(x, y, z, ry, () => { B.geo('white', new THREE.SphereGeometry(s, 24, 8, 0, Math.PI * 2, 0, 0.95), 0, s * 0.62, -s * 0.25, 0, tilt + Math.PI, 0); B.cyl('steel', 0.12 * s, 0.2 * s, s * 1.2, 0, 0, 0, 8); B.beam('steel', V(0, s * 0.4, 0), V(0, s * 1.25, s * 0.75), 0.07) })
  dish(-14, 17.7, -30, 2.4, 0.5, 0.9); dish(-7, 17.9, -34, 1.6, 0.2, 0.7); dish(16, 17.4, -34, 2.0, -0.6, 0.9); dish(-50, -0.6, 20, 3.4, 0.9, 0.8)
  for (let i = 0; i < 9; i++) B.box(i % 2 ? 'white' : 'dark', 2 + r() * 3, 1.3 + r(), 2 + r() * 2.4, -16 + i * 4, 17.6, -18 - r() * 12)

  /* tunnel to the server core and the observatory dome -------------- */
  for (const s of [-1, 1]) { B.box('hull', 0.5, 7.2, 33, s * 8.3, 3.4, -61); B.extrude('dark', [[45, 7.0], [78, 7.0], [78, 7.6], [45, 7.6]], 6.6, s > 0 ? 1.9 : -8.5, 0, 0, side) ; B.box('snow', 6.2, 0.5, 31, s * 5.2, 7.8, -61.5) }
  for (let z = -48; z > -78; z -= 5) { for (const s of [-1, 1]) B.beam('steel', V(s * 11.5, -2.4, z), V(s * 8.4, 6.8, z), 0.4); B.box('steel', 17.4, 0.35, 0.35, 0, 7.5, z) }
  B.box('glass', 3.8, 0.06, 33, 0, 7.4, -61)
  const R = 20, C = V(0, -1, -96), ico = new THREE.IcosahedronGeometry(R, 3), eg = new THREE.EdgesGeometry(ico, 0.1), e = eg.attributes.position
  for (let i = 0; i < e.count; i += 2) { const a = V(e.getX(i), e.getY(i), e.getZ(i)), b = V(e.getX(i + 1), e.getY(i + 1), e.getZ(i + 1)); if (Math.min(a.y, b.y) < 0.4) continue; if (Math.max(a.z, b.z) > 17 && Math.max(a.y, b.y) < 8 && Math.abs(a.x) < 9) continue; B.beam('steel', a.add(C), b.add(C), 0.17) }
  eg.dispose()
  const keep = [], ip = ico.attributes.position
  for (let i = 0; i < ip.count; i += 3) { const y = Math.min(ip.getY(i), ip.getY(i + 1), ip.getY(i + 2)), z = Math.max(ip.getZ(i), ip.getZ(i + 1), ip.getZ(i + 2)); if (y > 0.2 && !(z > 17 && y < 7 && Math.abs(ip.getX(i)) < 9)) for (let k = 0; k < 3; k++) keep.push(ip.getX(i + k), ip.getY(i + k), ip.getZ(i + k)) }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3)); dg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((keep.length / 3) * 2), 2)); dg.computeVertexNormals()
  B.geo('glass', dg, C.x, C.y, C.z); ico.dispose()
  B.geo('hull', new THREE.CylinderGeometry(R + 0.3, R + 0.8, 3.2, 64, 1, true, 0.42, Math.PI * 2 - 0.84), 0, -0.6, -96).geo('cyan', new THREE.CylinderGeometry(R + 0.36, R + 0.36, 0.1, 64, 1, true, 0.42, Math.PI * 2 - 0.84), 0, 0.72, -96)
  halos.push([0, 9, -96, 70, '#4C9FCB', 0.3])

  /* grounds: landing pad, snowcat, containers, tanks ----------------- */
  B.at(38, groundHeight(38, 46) + 0.5, 46, 0, () => {
    B.cyl('dark', 9, 9.6, 0.8, 0, 0, 0, 8); B.geo('edge', new THREE.TorusGeometry(7.4, 0.07, 4, 64), 0, 0.42, 0, 0, Math.PI / 2)
    B.box('soft', 0.4, 0.03, 4.4, -1.3, 0.42, 0).box('soft', 0.4, 0.03, 4.4, 1.3, 0.42, 0).box('soft', 2.4, 0.03, 0.4, 0, 0.42, 0)
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.39; B.box('cyan', 0.25, 0.35, 0.25, Math.cos(a) * 8.6, 0.6, Math.sin(a) * 8.6) }
  })
  halos.push([38, 0.4, 46, 22, '#29D9F2', 0.22])
  B.at(-25, groundHeight(-25, 34), 34, 0.75, () => { // tracked snowcat
    B.box('hull', 2.5, 1.5, 3.0, 0, 1.9, -0.9).box('dark', 2.3, 1.1, 1.6, 0, 1.75, 1.35).box('window', 2.1, 0.7, 0.06, 0, 2.25, 0.63).box('snow', 2.4, 0.18, 2.9, 0, 2.73, -0.9).box('redlamp', 0.2, 0.14, 0.2, 0.8, 2.86, 0.2)
    for (const s of [-1, 1]) { B.box('rubber', 0.75, 0.85, 4.9, s * 1.35, 0.5, 0); for (let i = 0; i < 5; i++) B.cyl('steel', 0.3, 0.3, 0.8, s * 1.36, 0.45, -1.8 + i * 0.9, 12, 0, 0, Math.PI / 2); B.box('lamp', 0.34, 0.24, 0.08, s * 0.8, 1.55, 2.17) }
    B.box('steel', 3.6, 0.9, 0.12, 0, 0.55, 2.9, 0, 0.2)
  })
  halos.push([-23.2, 1.2, 36.2, 9, '#e6f8ff', 0.5])
  for (const [x, z, ry, m] of [[-40, 16, 0.5, 'dark'], [-46, 11, 0.45, 'hull'], [52, 20, -0.4, 'dark'], [56, 27, -0.5, 'hull'], [26, 64, 0.8, 'dark']]) B.at(x, groundHeight(x, z), z, ry, () => { B.box(m, 6, 2.6, 2.4, 0, 1.2, 0).box('snow', 5.9, 0.35, 2.3, 0, 2.65, 0); for (let i = -2; i <= 2; i++) B.box('steel', 0.08, 2.5, 0.06, i * 1.2, 1.2, 1.22) })
  for (let i = 0; i < 3; i++) B.cyl('white', 1.5, 1.5, 7, 66 + i * 1.2, 0.4, 8 - i * 4, 20, 0.3, 0, Math.PI / 2).cyl('snow', 1.0, 1.4, 6.6, 66 + i * 1.2, 1.35, 8 - i * 4, 10, 0.3, 0, Math.PI / 2)

  root.add(B.build(mats, { layer: 1, cast: true, receive: false }))

  /* lettering above the doors */
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 0.9), new THREE.MeshBasicMaterial({ map: signTexture(), color: new THREE.Color(2.2, 2.7, 3), transparent: true, depthWrite: false }))
  sign.position.set(0, 5.6, 5.95); sign.layers.set(1); sign.renderOrder = 6; root.add(sign)

  /* sliding glass doors: the outer pair and the inner server-core pair */
  const makeDoors = (z, w, h) => {
    const pair = [-1, 1].map((s) => {
      const d = new Builder()
      d.box('glass', w, h, 0.07, 0, h / 2, 0); for (const x of [-w / 2 + 0.06, w / 2 - 0.06]) d.box('steel', 0.12, h, 0.14, x, h / 2, 0)
      d.box('steel', w, 0.14, 0.14, 0, 0.07, 0).box('steel', w, 0.14, 0.14, 0, h - 0.07, 0).box('cyan', 0.03, h * 0.5, 0.16, -s * (w / 2 - 0.2), h / 2, 0)
      const g = d.build(mats, { layer: 1 }); g.position.set((s * w) / 2, 0, z); g.userData = { s, w }; root.add(g)
      return g
    })
    return (open) => pair.forEach((g) => { g.position.x = g.userData.s * (g.userData.w / 2 + open * (g.userData.w - 0.12)) })
  }
  const outer = makeDoors(4.4, 3.85, 4.5), inner = makeDoors(-44.7, 2.6, 3.3)
  return { group: root, halos, setOuterDoor: outer, setInnerDoor: inner }
}
