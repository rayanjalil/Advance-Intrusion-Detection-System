<script setup>
// Hosts the real-time 3D station. One instance serves the landing story and,
// in ambient mode, the background of the login and register pages.
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { World } from './World'
import { journey, world } from './journey'

const props = defineProps({ mode: { type: String, default: 'story' } })
const host = ref(null)
let engine = null
let gone = false

const covered = () => props.mode === 'story' && journey.covered
function sync() {
  if (!engine || !world.ready) return
  engine.mode = props.mode === 'ambient' ? 'ambient' : 'story'
  if (props.mode === 'off' || document.hidden || covered()) engine.stop()
  else engine.start()
}
journey.sync = sync

onMounted(async () => {
  world.ready = false; world.failed = false; world.progress = 0
  try {
    await Promise.race([document.fonts.load('500 40px "Geologica Variable"'), new Promise((r) => setTimeout(r, 2500))]).catch(() => {})
    if (gone) return
    engine = new World(host.value, { calm: window.matchMedia('(prefers-reduced-motion: reduce)').matches })
    engine.renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); engine.stop(); world.failed = true })
    await engine.build((p) => { world.progress = p })
    if (gone) { engine.dispose(); engine = null; return }
    engine.frame(0.016)
    world.ready = true
    sync()
  } catch (e) {
    console.error('3D scene could not start', e)
    world.failed = true
  }
})
watch(() => props.mode, sync)
document.addEventListener('visibilitychange', sync)
onBeforeUnmount(() => {
  gone = true
  document.removeEventListener('visibilitychange', sync)
  journey.sync = null
  if (engine) { engine.dispose(); engine = null }
  world.ready = false
})
</script>

<template>
  <div class="world" :class="[mode, { on: world.ready && !world.failed }]" aria-hidden="true">
    <div ref="host" class="world-canvas"></div>
  </div>
</template>
