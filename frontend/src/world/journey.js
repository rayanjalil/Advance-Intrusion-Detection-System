import { reactive } from 'vue'
import * as THREE from 'three'
import { V, clamp } from './util'

// Scroll position expressed in chapters. Written by Landing.vue (GSAP
// ScrollTrigger), read every frame by the 3D world.
export const journey = { f: 0, velocity: 0, covered: false, sync: null }
export const world = reactive({ ready: false, progress: 0, failed: false })
export const END = 8.5

// [chapter, camera position, look-at point]
const KEYS = [
  [0.0, [-30, 6.4, 148], [-50, 17.5, 0]], [0.55, [-25, 6.0, 134], [-36, 16, 0]], [1.0, [-13, 5.4, 114], [-17, 13, 0]],
  [1.4, [4, 4.4, 86], [-4, 9.5, 0]], [1.75, [7, 3.4, 58], [1, 7, 0]], [2.0, [3.0, 2.9, 36], [0, 5.4, 0]],
  [2.25, [0.3, 2.3, 19], [0, 3.4, -2]], [2.5, [0, 2.15, 6.6], [0, 2.7, -14]], [2.72, [0, 2.3, -2.2], [0, 3.4, -24]], [3.0, [-0.4, 3.0, -9.6], [-0.2, 4.6, -32]],
  [3.18, [-1.4, 2.3, -16.6], [-5.6, 1.6, -21.4]], [3.38, [-2.65, 1.62, -19.35], [-6.3, 1.1, -21.1]], [3.64, [-2.75, 1.48, -21.75], [-6.4, 1.12, -20.6]], [3.85, [-0.8, 2.0, -21.5], [-1.6, 2.7, -29]],
  [4.04, [1.4, 2.6, -18.8], [0.2, 4.9, -32]], [4.45, [3.3, 3.1, -18.6], [1.6, 5.5, -32]], [4.82, [3.5, 3.5, -17.6], [1.4, 5.3, -32]],
  [5.1, [0.8, 4.2, -15.4], [0.2, 4.1, -28]], [5.45, [-0.5, 4.3, -14.8], [-0.2, 3.8, -28]], [5.85, [1.5, 4.3, -15.6], [0.4, 3.8, -28]],
  [6.02, [2.9, 3.7, -23.6], [0.8, 3.2, -40]], [6.14, [2.2, 2.7, -34.5], [0, 2.4, -48]], [6.26, [0.3, 2.15, -43.8], [0, 2.4, -60]], [6.4, [3.0, 2.5, -48.6], [-0.4, 2.8, -62]], [6.62, [3.9, 2.6, -50.0], [-0.6, 2.8, -62.5]], [6.82, [3.5, 2.7, -52.6], [-0.2, 2.8, -66]],
  [6.98, [3.3, 2.8, -63.5], [2.0, 3.1, -80]], [7.1, [3.0, 3.1, -73.5], [0.4, 4.8, -92]], [7.24, [1.4, 4.2, -80.4], [-0.6, 5.6, -96]], [7.45, [7.4, 5.4, -84.6], [-2.8, 5.3, -97]], [7.7, [12.2, 5.0, -95], [-1.0, 5.1, -98.4]], [7.92, [9.2, 4.2, -104.4], [-2.6, 4.4, -104]],
  [8.1, [3.6, 3.7, -105.6], [0, 3.5, -113]], [8.3, [0.5, 3.45, -108.2], [0, 3.4, -113]], [8.5, [0, 3.4, -111.6], [0, 3.4, -113]]
].map(([f, p, l]) => ({ f, p: V(...p), l: V(...l) }))

// Monotone-time cubic Hermite: passes through every key with continuous speed.
function sample(field, f, out) {
  f = clamp(f, KEYS[0].f, KEYS[KEYS.length - 1].f)
  let i = 0; while (i < KEYS.length - 2 && f > KEYS[i + 1].f) i++
  const a = KEYS[i], b = KEYS[i + 1], h = b.f - a.f, t = (f - a.f) / h, t2 = t * t, t3 = t2 * t
  const slope = (j, ax) => { if (j <= 0 || j >= KEYS.length - 1) return 0; const l = KEYS[j - 1], m = KEYS[j], n = KEYS[j + 1], d0 = (m[field][ax] - l[field][ax]) / (m.f - l.f), d1 = (n[field][ax] - m[field][ax]) / (n.f - m.f); if (d0 * d1 <= 0) return 0; return (2 * d0 * d1) / (d0 + d1) }
  for (const ax of ['x', 'y', 'z']) out[ax] = (2 * t3 - 3 * t2 + 1) * a[field][ax] + (t3 - 2 * t2 + t) * h * slope(i, ax) + (-2 * t3 + 3 * t2) * b[field][ax] + (t3 - t2) * h * slope(i + 1, ax)
  return out
}
const look = new THREE.Vector3()
export function placeCamera(camera, f, t, mouse, calm) {
  sample('p', f, camera.position); sample('l', f, look)
  const out = 1 - clamp((f - 1.6) / 0.9), amp = calm ? 0 : 0.05 + out * 0.16, end = 1 - clamp((f - 8.1) / 0.3)
  camera.position.x += (Math.sin(t * 0.43) * amp + mouse.x * (0.25 + out * 1.3)) * end
  camera.position.y += (Math.sin(t * 0.61 + 1) * amp * 0.6 - mouse.y * (0.12 + out * 0.5)) * end
  camera.lookAt(look)
  const portrait = camera.aspect < 1
  const wide = f > 5 && f < 6 ? 6 : 0
  camera.fov = (portrait ? 62 : camera.aspect < 1.4 ? 52 : 45) + wide * Math.sin(clamp(f - 5) * Math.PI)
  if (!calm) camera.rotateZ(Math.sin(t * 0.3) * 0.004 * out + clamp(journey.velocity, -1, 1) * 0.012)
}
