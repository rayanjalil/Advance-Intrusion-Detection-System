import * as THREE from 'three'
import { glow, rng } from './util'

function windowTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128
  const g = c.getContext('2d'), r = rng(31)
  const bg = g.createLinearGradient(0, 0, 0, 128); bg.addColorStop(0, '#d8f6ff'); bg.addColorStop(0.35, '#66c8ec'); bg.addColorStop(1, '#1b6d98')
  g.fillStyle = bg; g.fillRect(0, 0, 512, 128)
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(6,36,60,${0.25 + r() * 0.45})`; const w = 8 + r() * 34, h = 18 + r() * 60; g.fillRect(r() * 512, 128 - h, w, h) }
  for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(245,253,255,.95)'; g.fillRect(i * 44 + 6, 12, 26, 5) }
  g.fillStyle = '#04121f'; for (let i = 0; i <= 8; i++) g.fillRect(i * 64 - 3, 0, 6, 128)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4
  return t
}
function panelTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512
  const g = c.getContext('2d'), r = rng(77)
  g.fillStyle = '#eef4f9'; g.fillRect(0, 0, 512, 512)
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = 222 + r() * 30; g.fillStyle = `rgb(${v - 8},${v - 2},${v + 2})`; g.fillRect(x * 128 + 2, y * 128 + 2, 124, 124) }
  g.strokeStyle = 'rgba(40,66,92,.8)'; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, 512); g.moveTo(0, i * 128); g.lineTo(512, i * 128); g.stroke() }
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(80,110,140,${r() * 0.1})`; g.fillRect(r() * 512, r() * 512, 2 + r() * 4, 30 + r() * 120) }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4
  return t
}

export function createMaterials() {
  const std = (color, roughness, metalness, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra })
  const panels = panelTexture()
  return {
    hull: std('#b9cbdb', 0.5, 0.25, { map: panels }),
    dark: std('#1b3550', 0.45, 0.55),
    deep: std('#0c2036', 0.5, 0.5),
    steel: std('#6b8298', 0.36, 0.75),
    white: std('#d5e3ee', 0.4, 0.1),
    snow: std('#e4f0fa', 0.9, 0),
    rubber: std('#0d151e', 0.85, 0.1),
    desk: std('#223a52', 0.4, 0.35),
    fabric: std('#16293d', 0.92, 0),
    rack: std('#13253a', 0.38, 0.65),
    glass: std('#7fc4e6', 0.22, 0.1, { transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.6 }),
    facade: std('#58b7e2', 0.24, 0.2, { transparent: true, opacity: 0.17, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.8, emissive: '#1a86b4', emissiveIntensity: 0.16 }),
    window: new THREE.MeshBasicMaterial({ map: windowTexture(), color: new THREE.Color(1.5, 1.6, 1.7) }),
    cyan: glow('#29D9F2', 2.6),
    ice: glow('#bfeaff', 2.1),
    lamp: glow('#e6f8ff', 3.4),
    soft: glow('#5cb9e4', 0.9),
    redlamp: glow('#FF354D', 3.2),
    edge: glow('#29D9F2', 1.5),
    alarm: glow('#29D9F2', 1.8) // recoloured live when the alert state changes
  }
}
