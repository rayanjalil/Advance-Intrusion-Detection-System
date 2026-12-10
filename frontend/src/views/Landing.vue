<script setup>
import { reactive, ref, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import NetworkScene from '../scene/NetworkScene.vue'
import { story } from '../scene/story'
import { auth } from '../stores/auth'

gsap.registerPlugin(ScrollTrigger)
gsap.ticker.lagSmoothing(0)
const router = useRouter()
const root = ref(null)
const veil = ref(null)
const clamp = (x) => Math.min(1, Math.max(0, x))

// Simulation read-outs. These are DEMONSTRATION values that drive the story only;
// the real incident data lives in the authenticated Command Center.
const hud = reactive({ attempts: 0, step: 0, score: 0, blocked: false, intel: 0 })
const steps = ['Network traffic captured', 'Connection behaviour analysed', 'Suspicious activity identified', 'Threat severity calculated']
const fields = [
  ['Source IP', '192.168.1.105'], ['Destination IP', '10.0.0.20'], ['Source port', '51744'], ['Destination port', '22 / ssh'],
  ['Protocol', 'TCP'], ['Connection frequency', '25 in 40 s'], ['Login attempts', '25 failed'], ['Traffic pattern', 'abnormal']
]
const intel = [
  ['Brute force', 90, 'critical'], ['Malicious IP', 78, 'high'], ['Port scan', 60, 'medium'], ['Suspicious traffic', 44, 'low']
]

let tops = [], hs = [], chaps = [], ctx
function measure() {
  tops = chaps.map((c) => c.getBoundingClientRect().top + window.scrollY)
  hs = chaps.map((c) => c.offsetHeight)
}
function fIndex() {
  const y = window.scrollY
  let i = 0
  for (let k = 0; k < tops.length; k++) if (y >= tops[k] - 1) i = k
  const span = i === tops.length - 1 ? hs[i] - window.innerHeight : hs[i]
  return Math.min(tops.length, i + clamp((y - tops[i]) / span))
}
function update() {
  const f = fIndex()
  story.f = f
  hud.attempts = Math.round(25 * clamp((f - 3.8) / 0.8))
  hud.step = f < 5.1 ? 0 : f < 5.35 ? 1 : f < 5.6 ? 2 : f < 5.85 ? 3 : 4
  hud.score = clamp((f - 5.7) / 0.3)
  hud.blocked = f >= 6.45
  hud.intel = clamp((f - 7.1) / 0.5)
}

function enter() {
  const tl = gsap.timeline({ onComplete: () => router.push('/dashboard') })
  tl.to(story, { dive: 1, duration: 1.3, ease: 'power3.in' })
    .to(veil.value, { opacity: 1, duration: 0.45, ease: 'power2.in' }, '-=0.5')
}
function explore() {
  window.scrollTo({ top: tops[1], behavior: 'smooth' })
}

onMounted(() => {
  story.f = 0; story.dive = 0
  chaps = [...root.value.querySelectorAll('.chap')]
  ctx = gsap.context(() => {
    measure()
    ScrollTrigger.create({ trigger: root.value, start: 'top top', end: 'bottom bottom', onUpdate: update, onRefresh: () => { measure(); update() } })
    chaps.forEach((c, i) => {
      const inner = c.querySelector('.chap-in')
      const items = inner.querySelectorAll('[data-rise]')
      if (i === 0) {
        gsap.to(inner, { autoAlpha: 0, y: -80, ease: 'none', scrollTrigger: { trigger: c, start: '35% top', end: '75% top', scrub: true } })
        return
      }
      const last = i === chaps.length - 1
      const tl = gsap.timeline({ scrollTrigger: { trigger: c, start: 'top 75%', end: last ? 'top top' : 'bottom 35%', scrub: 0.6 } })
      tl.fromTo(inner, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2 })
      if (items.length) tl.fromTo(items, { y: 50, autoAlpha: 0 }, { y: 0, autoAlpha: 1, stagger: 0.04, duration: 0.2 }, 0)
      if (!last) tl.to({}, { duration: 0.5 }).to(inner, { autoAlpha: 0, y: -50, duration: 0.2 })
    })
    gsap.from('.hero-line', { yPercent: 110, duration: 1.2, ease: 'expo.out', stagger: 0.15, delay: 0.2 })
    gsap.from('.hero-fade', { autoAlpha: 0, y: 20, duration: 1, delay: 0.9, stagger: 0.1 })
  }, root.value)
  window.addEventListener('resize', measure)
  update()
})
onBeforeUnmount(() => { ctx && ctx.revert(); window.removeEventListener('resize', measure); story.dive = 0 })
</script>

<template>
  <div ref="root" class="story">
    <NetworkScene />

    <section class="chap c-hero" style="height: 165vh">
      <div class="chap-in hero">
        <h1 class="hero-title"><span class="mask"><span class="hero-line">YOUR NETWORK.</span></span><span class="mask"><span class="hero-line outline">OUR DEFENCE.</span></span></h1>
        <p class="hero-sub hero-fade">Advanced Network Intrusion Detection &amp; Threat Intelligence.</p>
        <div class="actions hero-fade">
          <button class="btn" @click="explore">Explore the System</button>
          <button class="btn ghost" @click="enter">Access Security Dashboard</button>
        </div>
        <div class="scroll-cue hero-fade"><span></span>Scroll</div>
      </div>
    </section>

    <section class="chap" style="height: 210vh">
      <div class="chap-in side-left">
        <h2 data-rise>Beneath the surface.</h2>
        <p data-rise>Deep inside the network sits the place that keeps your company running: one building, thousands of connections, all day and all night.</p>
      </div>
    </section>

    <section class="chap" style="height: 190vh">
      <div class="chap-in side-right">
        <h2 data-rise>Step inside.</h2>
        <p data-rise>Level B1. Behind the glass is the server room, where every request your company makes passes through.</p>
      </div>
    </section>

    <section class="chap" style="height: 200vh">
      <div class="chap-in side-left">
        <h2 data-rise>Every device is a doorway.</h2>
        <p data-rise>Racks, switches, the core router and the analysts' workstations all talk to each other. Every connection is a line your intrusion detection system has to understand.</p>
        <dl class="legend" data-rise>
          <div><dt class="dot c"></dt><dd>Legitimate traffic</dd></div>
          <div><dt class="dot g"></dt><dd>Servers &amp; gateway</dd></div>
        </dl>
        <p class="hint" data-rise>Hover the racks and the router.</p>
      </div>
    </section>

    <section class="chap" style="height: 220vh">
      <div class="chap-in side-left">
        <h2 data-rise class="red">Then, out of nowhere.</h2>
        <div class="readout red" data-rise>
          <span class="tagline">Simulation · demonstration data</span>
          <dl>
            <div><dt>Source IP</dt><dd>192.168.1.105</dd></div>
            <div><dt>Attack type</dt><dd>Brute force</dd></div>
            <div><dt>Failed attempts</dt><dd class="big">{{ hud.attempts }}</dd></div>
            <div><dt>Threat level</dt><dd class="lvl high">High</dd></div>
          </dl>
        </div>
      </div>
    </section>

    <section class="chap" style="height: 220vh">
      <div class="chap-in side-left">
        <h2 data-rise>The engine reads every packet.</h2>
        <ol class="steps" data-rise>
          <li v-for="(s, i) in steps" :key="s" :class="{ on: hud.step > i, now: hud.step === i + 1 }">{{ s }}</li>
        </ol>
        <div class="readout" data-rise>
          <span class="tagline">Inspected fields · demonstration data</span>
          <dl class="grid2">
            <div v-for="[k, v] in fields" :key="k"><dt>{{ k }}</dt><dd>{{ v }}</dd></div>
          </dl>
          <div class="meter"><span>Severity score</span><i><b :style="{ width: hud.score * 94 + '%' }"></b></i><em>{{ (hud.score * 0.94).toFixed(2) }}</em></div>
        </div>
      </div>
    </section>

    <section class="chap" style="height: 200vh">
      <div class="chap-in side-right">
        <h2 data-rise :class="hud.blocked ? 'ok' : 'red'">{{ hud.blocked ? 'Door closed.' : 'Containment in progress.' }}</h2>
        <div class="readout" :class="hud.blocked ? 'ok' : 'red'" data-rise>
          <span class="tagline">Simulation · demonstration data</span>
          <dl>
            <div><dt>Status</dt><dd>Threat detected</dd></div>
            <div><dt>IP</dt><dd>192.168.1.105</dd></div>
            <div><dt>Action</dt><dd>{{ hud.blocked ? 'Connection blocked' : 'Blocking…' }}</dd></div>
            <div><dt>Result</dt><dd class="lvl" :class="hud.blocked ? 'safe' : 'high'">{{ hud.blocked ? 'Protected' : 'Exposed' }}</dd></div>
          </dl>
          <p class="blocklist"><b>Blocked list</b> <span v-if="hud.blocked">192.168.1.105</span><span v-else class="muted">empty</span></p>
        </div>
      </div>
    </section>

    <section class="chap" style="height: 180vh">
      <div class="chap-in side-left">
        <h2 data-rise>Every attack leaves a pattern.</h2>
        <p data-rise>Incidents are scored, grouped by category and tracked over time, so one blocked address becomes knowledge about the next.</p>
        <ul class="bars" data-rise>
          <li v-for="[n, v, l] in intel" :key="n"><span>{{ n }}</span><i><b :class="l" :style="{ width: v * hud.intel + '%' }"></b></i><em>{{ Math.round(v * hud.intel) }}</em></li>
        </ul>
        <span class="tagline" data-rise>Demonstration scores · live figures are in the Command Center</span>
      </div>
    </section>

    <section class="chap" style="height: 190vh">
      <div class="chap-in center">
        <h2 data-rise class="giant">Step into the command center.</h2>
        <p data-rise>Active incidents, source IPs, severity and category breakdowns, all from your own records.</p>
        <div class="actions" data-rise>
          <button class="btn" @click="enter">{{ auth.user ? 'Open Command Center' : 'Sign in to enter' }}</button>
          <RouterLink v-if="!auth.user" to="/register" class="btn ghost">Create account</RouterLink>
        </div>
      </div>
    </section>

    <div ref="veil" class="veil"></div>
  </div>
</template>
