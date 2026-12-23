import * as THREE from 'three'
import { clamp, rng, smooth } from './util'
import { ATTACKER, TARGET, REPUTATION, CATEGORIES } from './demo'

const F = '"Geologica Variable", sans-serif'
const ICE = '#9EDCF5', CYAN = '#29D9F2', SNOW = '#EAF6FF', GLAC = '#4C9FCB', RED = '#FF354D', BG = '#061526'

function surface(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true
  return { c, g: c.getContext('2d'), t, w, h }
}
const txt = (g, s, x, y, size, color = SNOW, weight = 400, align = 'left') => { g.font = `${weight} ${size}px ${F}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic'; g.fillText(s, x, y) }
function frame(s, title, alert) {
  const { g, w, h } = s
  const b = g.createLinearGradient(0, 0, 0, h); b.addColorStop(0, alert ? '#2a0a18' : '#0a2440'); b.addColorStop(1, alert ? '#14060f' : BG)
  g.fillStyle = b; g.fillRect(0, 0, w, h)
  g.strokeStyle = alert ? 'rgba(255,53,77,.13)' : 'rgba(76,159,203,.13)'; g.lineWidth = 1
  g.beginPath(); for (let x = 0; x <= w; x += 64) { g.moveTo(x, 0); g.lineTo(x, h) } for (let y = 0; y <= h; y += 64) { g.moveTo(0, y); g.lineTo(w, y) } g.stroke()
  txt(g, title, 44, 62, 32, alert ? '#ffb9c3' : ICE, 500)
  txt(g, 'Simulation', w - 44, 62, 24, alert ? 'rgba(255,185,195,.7)' : 'rgba(158,220,245,.6)', 400, 'right')
  g.fillStyle = alert ? RED : CYAN; g.fillRect(44, 80, w - 88, 2)
}
function triangle(g, x, y, s, pulse) {
  g.save(); g.translate(x, y); g.lineJoin = 'round'
  for (let i = 3; i >= 0; i--) { g.strokeStyle = `rgba(255,53,77,${i ? 0.1 + 0.1 * pulse : 1})`; g.lineWidth = i ? s * 0.09 + i * s * 0.09 : s * 0.09; g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.98, s * 0.72); g.lineTo(-s * 0.98, s * 0.72); g.closePath(); g.stroke() }
  g.fillStyle = `rgba(255,53,77,${0.1 + pulse * 0.2})`; g.fill()
  g.fillStyle = '#ffdfe3'; g.beginPath(); g.moveTo(-s * 0.085, -s * 0.36); g.lineTo(s * 0.085, -s * 0.36); g.lineTo(s * 0.05, s * 0.26); g.lineTo(-s * 0.05, s * 0.26); g.fill()
  g.beginPath(); g.arc(0, s * 0.45, s * 0.085, 0, 7); g.fill(); g.restore()
}

export function createScreens() {
  const main = surface(2048, 1024), left = surface(1024, 748), right = surface(1024, 748), portal = surface(1280, 720)
  const desks = [0, 1, 2, 3].map(() => surface(512, 288))
  const r = rng(44)
  const nodes = Array.from({ length: 30 }, (_, i) => ({ x: 90 + ((i % 8) + r() * 0.8) * 160, y: 170 + Math.floor(i / 8) * 175 + r() * 110 }))
  const links = []; nodes.forEach((n, i) => { nodes.map((m, j) => [Math.hypot(m.x - n.x, m.y - n.y), j]).sort((a, b) => a[0] - b[0]).slice(1, 4).forEach(([, j]) => { if (i < j || r() > 0.5) links.push([i, j, r()]) }) })
  const core = 13, foe = 23
  const rows = Array.from({ length: 24 }, () => ({ ip: `${[10, 172, 192][Math.floor(r() * 3)]}.${Math.floor(r() * 250)}.${Math.floor(r() * 250)}.${Math.floor(r() * 250)}`.replace(/^172\.\d+/, '172.16').replace(/^192\.\d+/, '192.168'), port: [443, 53, 22, 80, 123, 8000][Math.floor(r() * 6)], p: r() > 0.35 ? 'TCP' : 'UDP' }))

  function traffic(g, x, y, w, h, t, alert, color) {
    g.beginPath(); g.moveTo(x, y + h)
    const pts = []
    for (let i = 0; i <= 90; i++) { const k = i / 90, q = k * 14 + t * 0.8; let v = 0.32 + 0.16 * Math.sin(q * 1.3) + 0.1 * Math.sin(q * 3.7) + 0.06 * Math.sin(q * 9.1); if (alert) v += alert * 0.45 * smooth(0.45, 0.9, k) * (0.7 + 0.3 * Math.sin(q * 16)); pts.push([x + k * w, y + h - clamp(v) * h]) }
    pts.forEach((p) => g.lineTo(p[0], p[1])); g.lineTo(x + w, y + h); g.closePath()
    const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, color + '88'); gr.addColorStop(1, color + '05'); g.fillStyle = gr; g.fill()
    g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.strokeStyle = color; g.lineWidth = 4; g.stroke()
  }

  function drawMain(s, t, st) {
    const { g } = s, a = st.alert > 0.35
    if (st.blocked) {
      frame(s, 'Network status', false)
      g.strokeStyle = CYAN; g.lineWidth = 16; g.lineJoin = 'round'; g.beginPath(); g.moveTo(560, 250); g.quadraticCurveTo(460, 320, 330, 330); g.quadraticCurveTo(330, 640, 560, 780); g.quadraticCurveTo(790, 640, 790, 330); g.quadraticCurveTo(660, 320, 560, 250); g.stroke(); g.fillStyle = 'rgba(41,217,242,.16)'; g.fill()
      g.beginPath(); g.moveTo(450, 510); g.lineTo(535, 600); g.lineTo(690, 420); g.strokeStyle = SNOW; g.lineWidth = 26; g.stroke()
      txt(g, 'Network protected', 930, 440, 104, SNOW, 600); txt(g, `${ATTACKER} blocked`, 930, 540, 58, ICE); txt(g, 'Connection dropped at the firewall', 930, 620, 44, GLAC)
      return
    }
    frame(s, a ? 'Security alert' : 'Network map', a)
    for (const [i, j, k] of links) {
      const A = nodes[i], B = nodes[j], bad = st.alert > 0.1 && (i === foe || j === foe || k < st.alert * 0.35)
      g.strokeStyle = bad ? `rgba(255,53,77,${0.5 + 0.4 * Math.sin(t * 6 + k * 9)})` : 'rgba(41,217,242,.34)'; g.lineWidth = bad ? 4 : 2; g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); g.stroke()
      const q = (t * (bad ? 0.9 : 0.35) + k * 5) % 1; g.fillStyle = bad ? '#ffb0ba' : SNOW; g.beginPath(); g.arc(A.x + (B.x - A.x) * q, A.y + (B.y - A.y) * q, bad ? 7 : 5, 0, 7); g.fill()
    }
    nodes.forEach((n, i) => { const f = i === foe && st.alert > 0.1, c = i === core; g.fillStyle = f ? RED : c ? SNOW : CYAN; g.beginPath(); g.arc(n.x, n.y, f ? 22 + 6 * Math.sin(t * 7) : c ? 18 : 10, 0, 7); g.fill(); if (f || c) { g.strokeStyle = f ? RED : ICE; g.lineWidth = 3; g.beginPath(); g.arc(n.x, n.y, 36 + ((t * 40) % 34), 0, 7); g.globalAlpha = 1 - ((t * 40) % 34) / 34; g.stroke(); g.globalAlpha = 1 } })
    if (st.alert > 0.1) txt(g, ATTACKER, nodes[foe].x + 42, nodes[foe].y + 12, 38, '#ffd5da', 600)
    if (a) {
      const k = smooth(0.35, 0.75, st.alert), p = 0.5 + 0.5 * Math.sin(t * 5)
      g.globalAlpha = k; g.fillStyle = 'rgba(24,6,14,.9)'; g.fillRect(1000, 110, 1004, 870); g.strokeStyle = RED; g.lineWidth = 4; g.strokeRect(1000, 110, 1004, 870)
      triangle(g, 1502, 330, 165, p)
      ;[['Source IP', ATTACKER], ['Attack type', 'BRUTE FORCE'], ['Failed attempts', String(st.attempts)], ['Threat level', 'HIGH']].forEach(([l, v], i) => { const y = 590 + i * 106; txt(g, l, 1060, y, 40, '#e79aa6'); txt(g, v, 1944, y, 62, i === 3 ? '#ff7486' : SNOW, 600, 'right'); g.fillStyle = 'rgba(255,53,77,.35)'; g.fillRect(1060, y + 28, 884, 2) })
      g.globalAlpha = 1
    } else {
      txt(g, 'Traffic in and out', 1450, 170, 32, ICE); traffic(g, 1450, 200, 550, 230, t, st.alert, CYAN)
      txt(g, 'Protocols', 1450, 520, 32, ICE); [['TCP', 0.72], ['UDP', 0.24], ['ICMP', 0.04]].forEach(([n, v], i) => { const y = 570 + i * 74; txt(g, n, 1450, y + 26, 32, SNOW); g.fillStyle = 'rgba(76,159,203,.25)'; g.fillRect(1560, y, 360, 30); g.fillStyle = i ? GLAC : CYAN; g.fillRect(1560, y, 360 * clamp(v + 0.03 * Math.sin(t + i)), 30) })
      txt(g, 'Active connections', 1450, 860, 32, ICE); txt(g, String(128 + Math.round(6 * Math.sin(t * 0.7))), 1450, 950, 84, SNOW, 600)
    }
  }
  function drawLeft(s, t, st) {
    const { g } = s, a = st.alert > 0.35 && !st.blocked; frame(s, 'Traffic analysis', a)
    traffic(g, 44, 120, 936, 240, t, st.blocked ? 0 : st.alert, a ? RED : CYAN)
    txt(g, 'Connection frequency by source', 44, 430, 28, a ? '#ffb9c3' : ICE)
    for (let i = 0; i < 26; i++) { const hot = i === 17 && st.alert > 0.1 && !st.blocked, v = hot ? 0.25 + 0.75 * st.alert : 0.12 + 0.25 * Math.abs(Math.sin(i * 1.9 + t * 0.4)); g.fillStyle = hot ? RED : i % 3 ? GLAC : CYAN; g.fillRect(44 + i * 36, 700 - v * 230, 26, v * 230) }
  }
  function drawRight(s, t, st) {
    const { g } = s, a = st.alert > 0.35 && !st.blocked; frame(s, 'Live connections', a)
    ;[['Source', 44], ['Protocol', 430], ['Port', 620], ['State', 780]].forEach(([n, x]) => txt(g, n, x, 126, 25, a ? '#e79aa6' : GLAC))
    const off = Math.floor(t * 1.4)
    for (let i = 0; i < 12; i++) {
      const y = 172 + i * 48, hostile = st.alert > 0.08 && (i * 7 + off) % 5 < 1 + st.alert * 2.2, q = rows[(i + off) % 24]
      if (hostile) { g.fillStyle = st.blocked ? 'rgba(41,217,242,.16)' : 'rgba(255,53,77,.26)'; g.fillRect(34, y - 33, 956, 46) }
      const c = hostile && !st.blocked ? '#ffd0d6' : SNOW
      txt(g, hostile ? ATTACKER : q.ip, 44, y, 31, c, hostile ? 600 : 400); txt(g, hostile ? 'TCP' : q.p, 430, y, 31, c); txt(g, String(hostile ? 22 : q.port), 620, y, 31, c); txt(g, hostile ? (st.blocked ? 'Blocked' : 'Login failed') : 'Open', 780, y, 31, hostile ? (st.blocked ? CYAN : '#ff7486') : ICE, hostile ? 600 : 400)
    }
  }
  function drawDesk(s, t, st, k) {
    const { g, w, h } = s, a = st.alert > 0.35 && !st.blocked
    g.fillStyle = a ? '#1f0a16' : '#0a2440'; g.fillRect(0, 0, w, h); g.fillStyle = a ? '#4a1020' : '#123a5c'; g.fillRect(0, 0, w, 26)
    if (k === 0) { traffic(g, 14, 40, 484, 130, t + 4, st.blocked ? 0 : st.alert, a ? RED : CYAN); for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(158,220,245,.5)'; g.fillRect(14, 190 + i * 18, 90 + 60 * Math.sin(i * 3 + 1), 8); g.fillStyle = GLAC; g.fillRect(190, 190 + i * 18, 200 + 90 * Math.sin(i * 5 + t * 0.3), 8) } }
    if (k === 1) { const o = Math.floor(t * 3); for (let i = 0; i < 15; i++) { const q = (i + o) * 7919; g.fillStyle = a && (i + o) % 4 === 0 ? RED : i % 5 === 0 ? CYAN : 'rgba(158,220,245,.72)'; g.fillRect(16, 38 + i * 16.4, 60, 7); g.fillRect(90 + ((q % 3) * 14), 38 + i * 16.4, 90 + (q % 270), 7) } }
    if (k === 2) { g.save(); g.scale(0.36, 0.3); g.translate(-10, -20); for (const [i, j] of links) { g.strokeStyle = a && (i === foe || j === foe) ? RED : 'rgba(41,217,242,.55)'; g.lineWidth = 4; g.beginPath(); g.moveTo(nodes[i].x, nodes[i].y); g.lineTo(nodes[j].x, nodes[j].y); g.stroke() } nodes.forEach((n, i) => { g.fillStyle = a && i === foe ? RED : SNOW; g.beginPath(); g.arc(n.x, n.y, 15, 0, 7); g.fill() }); g.restore() }
    if (k === 3) { if (a) triangle(g, 130, 160, 74, 0.5 + 0.5 * Math.sin(t * 5)); else { g.lineWidth = 22; g.strokeStyle = '#123a5c'; g.beginPath(); g.arc(130, 158, 70, 0, 7); g.stroke(); g.strokeStyle = CYAN; g.beginPath(); g.arc(130, 158, 70, -1.6, 2.6 + 0.4 * Math.sin(t * 0.5)); g.stroke() } for (let i = 0; i < 7; i++) { g.fillStyle = a && i < 3 ? RED : i % 2 ? GLAC : ICE; g.fillRect(250, 50 + i * 32, 130 + 100 * Math.abs(Math.sin(i * 2.3 + t * 0.35)), 14) } }
  }
  function drawPortal(s, t) {
    const { g } = s; frame(s, 'Security Command Center', false)
    ;[['Active incidents', '12'], ['Critical and high', '5'], ['Source addresses', '9']].forEach(([l, v], i) => { const x = 44 + i * 400; g.fillStyle = 'rgba(76,159,203,.14)'; g.fillRect(x, 110, 380, 140); txt(g, l, x + 22, 150, 24, ICE); txt(g, v, x + 22, 228, 68, SNOW, 600) })
    traffic(g, 44, 300, 780, 340, t, 0, CYAN); CATEGORIES.forEach(([n, v], i) => { const y = 320 + i * 82; txt(g, n, 870, y, 26, SNOW); g.fillStyle = 'rgba(76,159,203,.2)'; g.fillRect(870, y + 14, 366, 22); g.fillStyle = [RED, '#ff7d5c', CYAN, GLAC][i]; g.fillRect(870, y + 14, 366 * (v / 40), 22) })
  }
  const jobs = [() => 'main', () => 'left', () => 'right', () => 'desk']
  let turn = 0, last = -1, dk = 0
  const api = {
    main, left, right, portal, desks,
    drawAll(t, st) { drawMain(main, t, st); drawLeft(left, t, st); drawRight(right, t, st); desks.forEach((d, k) => { drawDesk(d, t, st, k); d.t.needsUpdate = true }); drawPortal(portal, t); [main, left, right, portal].forEach((s) => { s.t.needsUpdate = true }) },
    // one surface per tick keeps canvas uploads cheap
    update(t, st, zone) {
      if (t - last < 0.045) return
      last = t
      if (zone === 'dome') { drawPortal(portal, t); portal.t.needsUpdate = true; return }
      const j = jobs[turn++ % jobs.length]()
      if (j === 'main') { drawMain(main, t, st); main.t.needsUpdate = true } else if (j === 'left') { drawLeft(left, t, st); left.t.needsUpdate = true } else if (j === 'right') { drawRight(right, t, st); right.t.needsUpdate = true } else { const k = dk++ % 4; drawDesk(desks[k], t, st, k); desks[k].t.needsUpdate = true }
    }
  }
  return api
}

/* static holographic panels for the observatory and detection engine */
export function panelTexture(w, h, draw) { const s = surface(w, h); draw(s.g, w, h, txt); s.t.needsUpdate = true; return s.t }
export const drawReputation = (g, w, h) => {
  g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(7,30,52,.72)'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(158,220,245,.55)'; g.lineWidth = 3; g.strokeRect(2, 2, w - 4, h - 4)
  txt(g, 'Address reputation', 36, 64, 38, ICE, 500)
  REPUTATION.forEach(([ip, v, c], i) => { const y = 130 + i * 84; txt(g, ip, 36, y, 36, SNOW, 500); txt(g, c, 36, y + 32, 23, GLAC); g.fillStyle = 'rgba(76,159,203,.25)'; g.fillRect(400, y - 20, 280, 22); g.fillStyle = v > 75 ? RED : v > 50 ? '#ff9c7a' : CYAN; g.fillRect(400, y - 20, 2.8 * v, 22); txt(g, String(v), 748, y, 34, SNOW, 600, 'right') })
}
export const drawCategories = (g, w, h) => {
  g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(7,30,52,.72)'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(158,220,245,.55)'; g.lineWidth = 3; g.strokeRect(2, 2, w - 4, h - 4)
  txt(g, 'Attack categories', 36, 64, 38, ICE, 500)
  let a = -Math.PI / 2; const col = [RED, '#ff9c7a', CYAN, GLAC]
  CATEGORIES.forEach(([n, v], i) => { const e = a + (v / 100) * Math.PI * 2; g.strokeStyle = col[i]; g.lineWidth = 52; g.beginPath(); g.arc(210, 330, 120, a + 0.03, e - 0.03); g.stroke(); a = e; const y = 200 + i * 86; g.fillStyle = col[i]; g.fillRect(420, y - 24, 26, 26); txt(g, n, 458, y, 27, SNOW); txt(g, v + '%', 760, y, 30, SNOW, 600, 'right') })
}
export { txt as drawText, TARGET }
