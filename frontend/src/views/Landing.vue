<script setup>
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { auth } from '../stores/auth'
import { END, journey, world } from '../world/journey'
import { STORY, ScrollTrigger, goToChapter, gsap } from '../world/scroll'
import CommandCenter from '../components/CommandCenter.vue'

const story = ref(null)
const stage = ref(null)

// Chapter names double as the journey rail on the right edge.
const chapters = [
  ['Polar night', 0], ['Approach', 1.4], ['Entry', 2.55], ['Operations centre', 3.4], ['Threat', 4.6], ['Detection', 5.5], ['Defence', 6.62], ['Intelligence', 7.5], ['Command Center', 9]
]
// Simulated read-outs for the story. Real figures only appear in the Command Center.
const sim = reactive({ chapter: 0, attempts: 0, step: 0, score: 0, blocked: false })
const steps = [
  ['Traffic captured', 'Every packet passes the inspection ring.'],
  ['Behaviour analysed', '25 failed logins from one address in 40 seconds.'],
  ['Threat identified', 'The route is traced to server 10.0.0.20, port 22.'],
  ['Severity calculated', 'Brute force, scored high.']
]
const clamp = (x) => Math.min(1, Math.max(0, x))

function read() {
  const f = journey.f
  sim.chapter = journey.covered ? 8 : Math.min(7, f < 1 ? 0 : f < 2.1 ? 1 : f < 3.1 ? 2 : f < 4 ? 3 : f < 5 ? 4 : f < 6.05 ? 5 : f < 7.02 ? 6 : 7)
  sim.attempts = Math.round(25 * clamp((f - 4.25) / 0.45))
  sim.step = f < 5.16 ? 0 : f < 5.34 ? 1 : f < 5.54 ? 2 : f < 5.72 ? 3 : 4
  sim.score = Math.round(87 * clamp((f - 5.66) / 0.2))
  sim.blocked = f >= 6.68
}

let ctx
onMounted(() => {
  window.scrollTo(0, 0)
  journey.f = 0; journey.velocity = 0; journey.covered = false
  ctx = gsap.context((self) => {
    const q = self.selector
    // One master timeline. Its unit is a chapter; scroll drives it, the 3D camera follows it.
    const tl = gsap.timeline({
      defaults: { ease: 'none' }, onUpdate: read,
      scrollTrigger: { id: STORY, trigger: stage.value, start: 'top top', end: () => '+=' + window.innerHeight * END * 1.75, pin: true, scrub: 1.1, anticipatePin: 1, invalidateOnRefresh: true, onUpdate: (st) => { gsap.to(journey, { velocity: st.getVelocity() / 4200, duration: 0.35, overwrite: 'auto' }) } }
    })
    const travel = { f: 0 }
    tl.to(travel, { f: END, duration: END, onUpdate: () => { journey.f = travel.f } }, 0)
    const show = (name, a, b, c, d) => {
      const el = q(`[data-ch="${name}"]`)
      if (b > 0) tl.fromTo(el, { autoAlpha: 0, y: 36 }, { autoAlpha: 1, y: 0, duration: b - a, ease: 'power2.out' }, a)
      tl.to(el, { autoAlpha: 0, y: -28, duration: d - c, ease: 'power1.in' }, c)
    }
    show('hero', 0, 0, 0.42, 0.82)
    show('approach', 1.08, 1.28, 1.72, 1.94)
    show('entry', 2.14, 2.3, 2.62, 2.8)
    show('people', 3.02, 3.2, 3.44, 3.56)
    show('threat', 4.2, 4.36, 4.8, 4.96)
    show('detect', 5.08, 5.2, 5.86, 5.98)
    show('defence', 6.34, 6.46, 6.86, 6.97)
    show('intel', 7.2, 7.36, 7.84, 7.98)
    tl.to({}, { duration: 0.001 }, END - 0.001)

    // Stop drawing the 3D scene once the dashboard covers it.
    ScrollTrigger.create({ trigger: q('.arrival')[0], start: 'top 12%', onToggle: (s) => { journey.covered = s.isActive; read(); journey.sync && journey.sync() }, end: '+=100000' })
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) gsap.from(q('.hero h1 span'), { yPercent: 105, duration: 1.5, ease: 'expo.out', stagger: 0.12, delay: 0.15 })
  }, story.value)
})
onBeforeUnmount(() => { gsap.killTweensOf(window); gsap.killTweensOf(journey); ctx && ctx.revert(); journey.covered = false; journey.f = 0; journey.velocity = 0 })
</script>

<template>
  <div ref="story" class="story">
    <section ref="stage" class="stage" aria-label="Journey through the ADVANCE / IDS station">
      <div v-if="!world.ready && !world.failed" class="loading" role="status"><span>Preparing the station</span><i><b :style="{ transform: `scaleX(${world.progress})` }"></b></i></div>
      <p v-if="world.failed" class="nogl">The 3D scene needs WebGL 2, which this browser or graphics card has not made available. You can still read the story, and the Command Center works normally.</p>

      <div class="ch hero" data-ch="hero">
        <h1><b><span>BEYOND</span></b><b><span>THE FIREWALL.</span></b></h1>
        <p>Intelligence that protects your digital world.</p>
        <button class="cue" @click="goToChapter(1.35)"><i></i>Scroll to approach</button>
      </div>

      <div class="ch low" data-ch="approach">
        <h2>Someone has to keep watch.</h2>
        <p>The coldest night on Earth is quiet. The network inside this building is not.</p>
      </div>

      <div class="ch low" data-ch="entry">
        <h2>Come in from the storm.</h2>
        <p>Every visitor passes the gate. So does every packet.</p>
      </div>

      <div class="ch low" data-ch="people">
        <h2>People, and the system behind them.</h2>
        <p>Analysts follow connections, addresses and alerts around the clock.</p>
      </div>

      <div class="ch strip" data-ch="threat">
        <h2>A threat has entered the network.</h2>
        <dl class="readout red">
          <div><dt>SOURCE IP</dt><dd>192.168.1.105</dd></div>
          <div><dt>ATTACK TYPE</dt><dd>BRUTE FORCE</dd></div>
          <div><dt>FAILED ATTEMPTS</dt><dd class="count">{{ sim.attempts }}</dd></div>
          <div><dt>THREAT LEVEL</dt><dd class="hot">HIGH</dd></div>
        </dl>
        <small class="simnote">Simulated attack</small>
      </div>

      <div class="ch detect" data-ch="detect">
        <ol>
          <li v-for="([name, text], i) in steps" :key="name" :class="{ on: sim.step > i, now: sim.step === i + 1 }">
            <span>0{{ i + 1 }}</span><h3>{{ name }}</h3><p>{{ text }}<template v-if="i === 3 && sim.score"> {{ sim.score }} of 100.</template></p>
          </li>
        </ol>
        <ul class="key"><li class="tcp">TCP</li><li class="udp">UDP</li><li class="bad">Hostile</li><li class="simnote">Simulated traffic</li></ul>
      </div>

      <div class="ch strip" data-ch="defence">
        <h2>{{ sim.blocked ? 'The wall holds.' : 'It never reaches the server.' }}</h2>
        <dl class="readout" :class="sim.blocked ? 'safe' : 'red'">
          <div><dt>THREAT DETECTED</dt><dd>BRUTE FORCE</dd></div>
          <div><dt>IP</dt><dd>192.168.1.105</dd></div>
          <div><dt>ACTION</dt><dd>{{ sim.blocked ? 'CONNECTION BLOCKED' : 'RAISING FIREWALL' }}</dd></div>
          <div><dt>STATUS</dt><dd :class="sim.blocked ? 'cool' : 'hot'">{{ sim.blocked ? 'NETWORK PROTECTED' : 'UNDER ATTACK' }}</dd></div>
        </dl>
        <small class="simnote">Simulated response</small>
      </div>

      <div class="ch low right" data-ch="intel">
        <h2>Every attack teaches the next defence.</h2>
        <p>Severity, reputation, categories and 120 days of history, read together.</p>
        <small class="simnote">Simulated intelligence data</small>
      </div>

      <nav class="rail" aria-label="Chapters">
        <button v-for="([name, f], i) in chapters" :key="name" :class="{ on: sim.chapter === i }" :aria-current="sim.chapter === i ? 'step' : undefined" @click="goToChapter(f)"><span>{{ name }}</span><i></i></button>
      </nav>
    </section>

    <section class="arrival" aria-label="Security Command Center">
      <CommandCenter v-if="auth.user" />
      <template v-else>
        <CommandCenter demo>
          <div class="gate">
            <p>This is a preview with simulated data. Sign in to see the incidents your team has recorded.</p>
            <div class="actions"><RouterLink to="/login" class="btn">Secure Access</RouterLink><RouterLink to="/register" class="btn ghost">Create account</RouterLink></div>
          </div>
        </CommandCenter>
      </template>
    </section>
  </div>
</template>
