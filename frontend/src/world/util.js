import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export const PAL = {
  navy: '#07182B', midnight: '#0B2038', ice: '#9EDCF5', snow: '#EAF6FF',
  glacier: '#4C9FCB', cyan: '#29D9F2', red: '#FF354D'
}
export const V = (x, y, z) => new THREE.Vector3(x, y, z)
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
export const windowed = (x, a, b, c, d) => smooth(a, b, x) * (1 - smooth(c, d, x))
export const lerp = (a, b, t) => a + (b - a) * t
export function rng(seed) {
  let s = seed | 0
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Light emitting material. Values above 1 are picked up by the bloom pass.
export function glow(color, power = 2, extra = {}) {
  return new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), ...extra })
}

// Collects primitives per material and merges them, so thousands of
// architectural parts end up as a handful of draw calls.
export class Builder {
  constructor() { this.parts = new Map(); this.m = new THREE.Matrix4(); this.base = new THREE.Matrix4() }
  geo(mat, geometry, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone()
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k)
    g.applyMatrix4(this.m.makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z))
    g.applyMatrix4(this.base)
    if (!this.parts.has(mat)) this.parts.set(mat, [])
    this.parts.get(mat).push(g)
    geometry.dispose()
    return this
  }
  box(mat, w, h, d, x, y, z, ry = 0, rx = 0, rz = 0) { return this.geo(mat, new THREE.BoxGeometry(w, h, d), x, y, z, ry, rx, rz) }
  cyl(mat, r1, r2, h, x, y, z, seg = 16, ry = 0, rx = 0, rz = 0) { return this.geo(mat, new THREE.CylinderGeometry(r1, r2, h, seg), x, y, z, ry, rx, rz) }
  beam(mat, a, b, w, d = w) {
    const dir = b.clone().sub(a), len = dir.length()
    const g = new THREE.BoxGeometry(w, d, len)
    g.lookAt(dir.normalize())
    const c = a.clone().add(b).multiplyScalar(0.5)
    return this.geo(mat, g, c.x, c.y, c.z)
  }
  // closed outline in the (a, y) plane, extruded along depth
  extrude(mat, pts, depth, x, y, z, ry = 0, bevel = 0) {
    const s = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b)))
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1 })
    return this.geo(mat, g, x, y, z, ry)
  }
  at(x, y, z, ry = 0, fn) {
    const keep = this.base.clone()
    this.base.multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z))
    fn()
    this.base.copy(keep)
    return this
  }
  build(mats, { layer = 0, cast = false, receive = false } = {}) {
    const group = new THREE.Group()
    for (const [key, list] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(list, false), mats[key])
      list.forEach((g) => g.dispose())
      mesh.name = key
      mesh.layers.set(layer)
      mesh.castShadow = cast && !mats[key].transparent
      mesh.receiveShadow = receive
      if (mats[key].transparent) mesh.renderOrder = 5
      group.add(mesh)
    }
    this.parts.clear()
    return group
  }
}

export const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for(int i=0;i<5;i++){ s += a*vnoise(p); p = mat2(1.6,1.2,-1.2,1.6)*p; a *= 0.5; } return s; }
`

// Height-aware fog shared by every fogged material: denser close to the ice.
export function installPolarFog() {
  THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth; varying float vFogY;\n#endif'
  THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogDepth = length(mvPosition.xyz); vFogY = (transpose(mat3(viewMatrix)) * mvPosition.xyz).y + cameraPosition.y;\n#endif'
  THREE.ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\n uniform vec3 fogColor; varying float vFogDepth; varying float vFogY; uniform float fogDensity; uniform float fogNear; uniform float fogFar;\n#endif'
  THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
    float fogLow = exp(-max(vFogY + 1.0, 0.0) * 0.032);
    float fogD = fogDensity * (0.72 + 1.15 * fogLow);
    float fogFactor = 1.0 - exp(-fogD * fogD * vFogDepth * vFogDepth);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * (0.8 + 0.45 * fogLow), fogFactor);
  #endif`
}

export function softTexture(size = 128) {
  const c = document.createElement('canvas'); c.width = c.height = size
  const g = c.getContext('2d'), r = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.45)'); r.addColorStop(0.6, 'rgba(255,255,255,.1)'); r.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = r; g.fillRect(0, 0, size, size)
  return new THREE.CanvasTexture(c)
}

export function disposeTree(root) {
  const seen = new Set()
  root.traverse((o) => {
    if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose() }
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []
    for (const m of mats) {
      if (seen.has(m)) continue
      seen.add(m)
      for (const v of Object.values(m)) if (v && v.isTexture && !seen.has(v)) { seen.add(v); v.dispose() }
      if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u.value && u.value.isTexture) u.value.dispose()
      m.dispose()
    }
    if (o.isInstancedMesh || o.isReflector) o.dispose()
  })
}
