import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

// Seated analysts. Local space: hips at the origin, facing +z, desk in front.
// x, z = chair position · ry = heading · who = model in analysts.glb
const S = (who, x, z, ry, lift = 0) => ({ who, x, z, ry, y: lift })
const PI = Math.PI
export const SEATS = [
  S('f1', -4.6, -15, PI - 0.12), S('m1', -8.0, -15.3, PI - 0.18), S('f3', -11.4, -15.9, PI - 0.24), S('m3', -14.8, -16.7, PI - 0.3),
  S('m2', 4.6, -15, PI + 0.12), S('f2', 8.0, -15.3, PI + 0.18), S('m3', 11.4, -15.9, PI + 0.24), S('f1', 14.8, -16.7, PI + 0.3),
  S('m3', -4.6, -20.6, PI - 0.12), S('f2', -8.0, -20.9, PI - 0.18), S('m2', -11.4, -21.5, PI - 0.24), null,
  S('f3', 4.6, -20.6, PI + 0.12), S('m1', 8.0, -20.9, PI + 0.18), null, S('f2', 14.8, -22.3, PI + 0.3),
  S('m1', -6.4, -35.2, PI - 0.1), S('f1', -9.9, -34.8, PI - 0.2), S('m2', 6.4, -35.2, PI + 0.1), S('f3', 9.9, -34.8, PI + 0.2)
]
export const DESKS = [...[[-4.6, -15, -0.12], [-8, -15.3, -0.18], [-11.4, -15.9, -0.24], [-14.8, -16.7, -0.3], [4.6, -15, 0.12], [8, -15.3, 0.18], [11.4, -15.9, 0.24], [14.8, -16.7, 0.3],
  [-4.6, -20.6, -0.12], [-8, -20.9, -0.18], [-11.4, -21.5, -0.24], [-14.8, -22.3, -0.3], [4.6, -20.6, 0.12], [8, -20.9, 0.18], [11.4, -21.5, 0.24], [14.8, -22.3, 0.3],
  [-6.4, -35.2, -0.1], [-9.9, -34.8, -0.2], [6.4, -35.2, 0.1], [9.9, -34.8, 0.2]].map(([x, z, a]) => [x, z, PI + a])]
const STANDING = [
  S('s2', 3.4, -27.2, PI + 1.15), S('s1', -3.9, -29.4, PI - 1.9), S('s1', 18.6, -24, PI + 0.9, 4.7), S('s2', -18.8, -30, PI - 1.0, 4.7), S('s1', -12, -4.5, 0.3, 4.7),
  S('s2', 13.5, -3.6, -0.4, 4.7), S('s1', 9.5, -5.5, 0.1), S('s1', 5.4, -109.4, PI - 0.55)
]

const HAND_Y = 0.8
const HEAD_GLSL = `
attribute vec4 _rig; attribute vec3 aAnim; uniform float uTime; uniform float uAlert; uniform vec3 uHead; uniform vec3 uHandL; uniform vec3 uHandR; uniform float uSeated;
mat3 rX(float a){ float s = sin(a), c = cos(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }
mat3 rY(float a){ float s = sin(a), c = cos(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
mat3 headR(){ float t = uTime * aAnim.y + aAnim.x; float look = smoothstep(-0.2, 0.2, sin(t * 0.31)) * 2.0 - 1.0;
  return rY((look * 0.20 + 0.07 * sin(t * 0.83)) * (1.0 - uAlert * 0.6)) * rX(0.05 * sin(t * 0.57) - uAlert * 0.10 * uSeated); }
mat3 handR(float k){ float t = uTime * (7.0 + aAnim.y * 3.0) + aAnim.x * 7.0 + k; float work = smoothstep(-0.35, 0.1, sin(uTime * 0.6 * aAnim.y + aAnim.x * 3.0 + k)); return rX((0.07 * sin(t) + 0.05 * sin(t * 1.7)) * work * uSeated) * rY(0.05 * sin(t * 0.6) * work * uSeated); }
`
export function loadAnalysts(shared) {
  const base = import.meta.env.BASE_URL || '/'
  return new GLTFLoader().loadAsync(base + 'models/analysts.glb').then((gltf) => {
    const group = new THREE.Group(), byName = {}
    const src = {}; gltf.scene.children.forEach((n) => { src[n.name] = n })
    ;[...SEATS, ...STANDING].filter(Boolean).forEach((s) => (byName[s.who] ||= []).push(s))
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1)
    for (const [who, list] of Object.entries(byName)) {
      const node = src[who]; if (!node) continue
      const piv = node.userData.pivots, seated = node.userData.kind.startsWith('sit') || node.userData.kind === 'recline'
      const lift = seated ? HAND_Y - piv.handL[1] : 0
      const meshes = []; node.traverse((o) => { if (o.isMesh) meshes.push(o) })
      const anim = new Float32Array(list.length * 3); list.forEach((s, i) => anim.set([(s.x * 3.7 + s.z * 1.3) % 6.28, 0.8 + ((Math.abs(s.x * 7 + s.z) * 10) % 10) / 22, 0], i * 3))
      for (const o of meshes) {
        const g = o.geometry; g.setAttribute('aAnim', new THREE.InstancedBufferAttribute(anim, 3))
        const m = o.material; m.envMapIntensity = 0.5
        m.onBeforeCompile = (sh) => {
          Object.assign(sh.uniforms, { uTime: shared.uTime, uAlert: shared.uAlert, uSeated: { value: seated ? 1 : 0 }, uHead: { value: new THREE.Vector3(...piv.head) }, uHandL: { value: new THREE.Vector3(...piv.handL) }, uHandR: { value: new THREE.Vector3(...piv.handR) } })
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD_GLSL)
            .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal; objectNormal = mix(objectNormal, headR() * objectNormal, _rig.x);')
            .replace('#include <begin_vertex>', `vec3 transformed = position;
              transformed = mix(transformed, uHead + headR() * (transformed - uHead), _rig.x);
              transformed = mix(transformed, uHandL + handR(0.0) * (transformed - uHandL), _rig.y);
              transformed = mix(transformed, uHandR + handR(2.0) * (transformed - uHandR), _rig.z);
              { float chest = smoothstep(0.35, 0.0, abs(position.y - uHead.y + 0.22)) * (1.0 - _rig.x) * (1.0 - _rig.y) * (1.0 - _rig.z); transformed += normal * chest * 0.005 * sin(uTime * 1.5 + aAnim.x); }`)
        }
        const im = new THREE.InstancedMesh(g, m, list.length)
        list.forEach((s, i) => { q.setFromAxisAngle(up, s.ry); im.setMatrixAt(i, m4.compose(new THREE.Vector3(s.x, s.y + lift, s.z), q, one)) })
        im.frustumCulled = false; im.name = who
        group.add(im)
      }
    }
    return group
  })
}
export { STANDING }
