<script setup>
// Security Command Center.
// Signed in: every figure is computed from /records, /health, /whoami and /admin/users.
// `demo`: the signed-out preview on the landing page, filled with simulated data.
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { auth } from '../stores/auth'
import { api, errorText } from '../api'
import { CATEGORIES, RANK, SEVERITIES, buildReport, toDate, when } from '../incidents'
import { demoBlocked, demoRecords, nextConnections } from './demoFeed'

const props = defineProps({ demo: Boolean })
const records = ref([])
const users = ref([])
const health = ref(null)
const me = ref(null)
const samples = ref([])
const error = ref('')
const expired = ref(false)
const loading = ref(true)
const isAdmin = computed(() => !props.demo && auth.user?.role === 'admin')

function fail(e) {
  if (e.status === 401) expired.value = true
  else error.value = errorText(e)
}
async function ping() {
  const t0 = performance.now()
  try {
    health.value = await api('/health')
    samples.value = [...samples.value, Math.round(performance.now() - t0)].slice(-30)
  } catch (e) {
    health.value = null
    fail(e)
  }
}
async function load() {
  error.value = ''
  const jobs = [api('/records').then((d) => (records.value = d)), api('/whoami').then((d) => (me.value = d))]
  if (isAdmin.value) jobs.push(api('/admin/users').then((d) => (users.value = d)))
  const done = await Promise.allSettled(jobs)
  done.filter((r) => r.status === 'rejected').forEach((r) => fail(r.reason))
  loading.value = false
}

const live = ref(nextConnections())
let feed, poll
onMounted(async () => {
  feed = setInterval(() => { if (!document.hidden) live.value = nextConnections() }, 2600)
  if (props.demo) { records.value = demoRecords(); loading.value = false; return }
  await Promise.all([load(), ping()])
  poll = setInterval(() => { if (!document.hidden && !expired.value) ping() }, 10000)
})
onBeforeUnmount(() => { clearInterval(feed); clearInterval(poll) })

/* ---- figures ---- */
const total = computed(() => records.value.length)
const sev = computed(() => SEVERITIES.map((s) => ({ s, n: records.value.filter((r) => r.severity === s).length })))
const urgent = computed(() => sev.value[0].n + sev.value[1].n)
const lastDay = computed(() => records.value.filter((r) => Date.now() - toDate(r.created_at) < 86400000).length)
const cats = computed(() => Object.entries(CATEGORIES).map(([k, name]) => ({ k, name, n: records.value.filter((r) => r.category === k).length })).sort((a, b) => b.n - a.n))
const maxCat = computed(() => Math.max(1, ...cats.value.map((c) => c.n)))
const sources = computed(() => {
  const m = {}
  records.value.forEach((r) => { const e = (m[r.source_ip] ||= { ip: r.source_ip, n: 0, worst: 'low' }); e.n++; if (RANK[r.severity] > RANK[e.worst]) e.worst = r.severity })
  return Object.values(m).sort((a, b) => RANK[b.worst] - RANK[a.worst] || b.n - a.n)
})
const span = ref(14)
const days = computed(() => {
  const out = []
  for (let i = span.value - 1; i >= 0; i--) { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i); out.push({ d, key: d.toDateString(), n: 0 }) }
  records.value.forEach((r) => { const e = out.find((x) => x.key === toDate(r.created_at).toDateString()); if (e) e.n++ })
  return out
})
const maxDay = computed(() => Math.max(4, ...days.value.map((d) => d.n)))
const hover = ref(null)
const shortDay = (d) => d.toLocaleDateString([], { day: 'numeric', month: 'short' })
const latest = computed(() => samples.value[samples.value.length - 1])
const pingLine = computed(() => { const s = samples.value, m = Math.max(20, ...s); return s.map((v, i) => `${s.length < 2 ? 0 : (i / (s.length - 1)) * 200},${46 - (v / m) * 40}`).join(' ') })

/* ---- history and report ---- */
const q = ref('')
const only = ref('')
const history = computed(() => {
  const t = q.value.trim().toLowerCase()
  return records.value.filter((r) => (!only.value || r.severity === only.value) && (!t || `${r.title} ${r.source_ip} ${CATEGORIES[r.category]}`.toLowerCase().includes(t))).slice().sort((a, b) => toDate(b.created_at) - toDate(a.created_at))
})
const chosen = ref(null)
const current = computed(() => records.value.find((r) => r.id === chosen.value) || history.value[0] || null)
const report = computed(() => (current.value ? buildReport(current.value, records.value) : ''))
const copied = ref(false)
async function copy() {
  try {
    await navigator.clipboard.writeText(report.value)
  } catch { // plain-HTTP lab deployments have no clipboard API
    const t = document.createElement('textarea'); t.value = report.value; document.body.append(t); t.select(); document.execCommand('copy'); t.remove()
  }
  copied.value = true; setTimeout(() => (copied.value = false), 1800)
}
function download() {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([report.value], { type: 'text/plain' })); a.download = `incident-${current.value.id}.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
async function setRole(u, role) {
  try { u.role = (await api(`/admin/users/${u.id}/role`, { method: 'PUT', body: { role } })).role } catch (e) { fail(e) }
}
</script>

<template>
  <section class="page cc" :class="{ demo }">
    <header class="head">
      <div>
        <h1>Security Command Center</h1>
        <p class="lede" v-if="demo">Preview</p>
        <p class="lede" v-else>{{ isAdmin ? 'Incidents reported by every user.' : 'Incidents you have reported.' }}</p>
      </div>
      <span v-if="demo" class="flag">Simulated data</span>
      <div v-else class="sys" role="status">
        <i :class="health ? (health.database ? 'ok' : 'bad') : 'bad'"></i>
        <span v-if="health">{{ health.hostname }} at {{ health.ip }}, database {{ health.database ? 'online' : 'offline' }}</span>
        <span v-else>{{ loading ? 'Checking the backend…' : 'Backend not reachable' }}</span>
      </div>
    </header>
    <slot />
    <p v-if="expired" class="error">Your session has expired. <RouterLink :to="{ path: '/login', query: { next: '/dashboard' } }" @click="auth.user = null">Log in again</RouterLink> to refresh the figures.</p>
    <p v-if="error" class="error">{{ error }}. <button class="link" @click="load(); ping()">Try again</button></p>

    <dl class="figures">
      <div><dt>Detected attacks</dt><dd>{{ total }}</dd></div>
      <div :class="{ warn: urgent }"><dt>Critical and high</dt><dd>{{ urgent }}</dd></div>
      <div><dt>Source addresses</dt><dd>{{ sources.length }}</dd></div>
      <div><dt>In the last 24 hours</dt><dd>{{ lastDay }}</dd></div>
    </dl>

    <div class="grid">
      <section class="pane w8">
        <div class="ph"><h2>Attack activity</h2><div class="seg" role="group" aria-label="Range"><button v-for="n in [14, 30]" :key="n" :aria-pressed="span === n" @click="span = n">{{ n }} days</button></div></div>
        <div class="bars" role="img" :aria-label="`Incidents per day over the last ${span} days, ${days.reduce((a, d) => a + d.n, 0)} in total`" @mouseleave="hover = null">
          <span class="ax top">{{ maxDay }}</span><span class="ax mid">{{ maxDay / 2 }}</span>
          <div v-for="(d, i) in days" :key="d.key" class="bar" @mouseenter="hover = i"><b :style="{ height: (d.n / maxDay) * 100 + '%' }" :class="{ dim: hover !== null && hover !== i }"></b><small v-if="i % (span === 14 ? 3 : 6) === 0">{{ shortDay(d.d) }}</small><em v-if="hover === i" :class="{ flip: i > days.length * 0.7 }">{{ shortDay(d.d) }}<strong>{{ d.n }} {{ d.n === 1 ? 'incident' : 'incidents' }}</strong></em></div>
        </div>
      </section>

      <section class="pane w4">
        <h2>Threat severity</h2>
        <ul class="hb"><li v-for="x in sev" :key="x.s"><span class="sev" :class="x.s">{{ x.s }}</span><i><b :class="x.s" :style="{ width: (x.n / (total || 1)) * 100 + '%' }"></b></i><strong>{{ x.n }}</strong></li></ul>
        <h2 class="gap">Attack categories</h2>
        <ul class="hb cat"><li v-for="c in cats" :key="c.k"><span>{{ c.name }}</span><i><b :style="{ width: (c.n / maxCat) * 100 + '%' }"></b></i><strong>{{ c.n }}</strong></li></ul>
      </section>

      <section class="pane w8 hist">
        <div class="ph"><h2>Incident history</h2><RouterLink v-if="!demo" to="/records">Manage records</RouterLink></div>
        <div class="toolbar"><input v-model="q" placeholder="Search title, address or category" aria-label="Search incidents" /><select v-model="only" aria-label="Filter by severity"><option value="">All severities</option><option v-for="s in SEVERITIES" :key="s" :value="s">{{ s }}</option></select></div>
        <div class="tablewrap tall">
          <table class="table">
            <thead><tr><th>Incident</th><th>Source address</th><th>Category</th><th>Severity</th><th>Reported</th></tr></thead>
            <tbody>
              <tr v-if="!history.length"><td colspan="5" class="muted"><template v-if="loading">Loading…</template><template v-else-if="total">Nothing matches this search.</template><template v-else>No incidents yet. <RouterLink to="/records/new">Report the first one</RouterLink>.</template></td></tr>
              <tr v-for="r in history" :key="r.id" class="pickrow" :class="{ on: current && current.id === r.id }" @click="chosen = r.id">
                <td><button class="link title" :aria-label="`Open report for ${r.title}`" @click.stop="chosen = r.id">{{ r.title }}</button></td><td class="num">{{ r.source_ip }}</td><td>{{ CATEGORIES[r.category] }}</td><td><span class="sev" :class="r.severity">{{ r.severity }}</span></td><td class="muted">{{ when(r.created_at) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="pane w4 report">
        <h2>Incident report</h2>
        <template v-if="current"><pre>{{ report }}</pre><div class="actions"><button class="btn small" @click="copy">{{ copied ? 'Copied' : 'Copy report' }}</button><button class="btn ghost small" @click="download">Download</button></div></template>
        <p v-else class="muted">Pick an incident to read its report.</p>
      </section>

      <section class="pane w4">
        <h2>Source addresses</h2>
        <table class="table tight"><tbody><tr v-if="!sources.length"><td class="muted">No addresses recorded.</td></tr><tr v-for="s in sources.slice(0, 6)" :key="s.ip"><td class="num">{{ s.ip }}</td><td class="muted">{{ s.n }} {{ s.n === 1 ? 'incident' : 'incidents' }}</td><td><span class="sev" :class="s.worst">{{ s.worst }}</span></td></tr></tbody></table>
      </section>

      <section v-if="!demo" class="pane w8 net">
        <h2>Network activity</h2>
        <div class="netrow">
          <dl><div><dt>Your address</dt><dd class="num">{{ me ? me.x_real_ip || me.client_ip : '…' }}</dd></div><div><dt>Server address</dt><dd class="num">{{ me ? me.server_ip : '…' }}</dd></div><div><dt>Connection</dt><dd>{{ me ? `${me.connection_type}, ${me.via_proxy ? 'through the proxy' : 'direct'}` : '…' }}</dd></div></dl>
          <div class="lat"><span>API response time</span><strong>{{ latest === undefined ? '…' : latest + ' ms' }}</strong><svg viewBox="0 0 200 48" preserveAspectRatio="none" role="img" :aria-label="`Last ${samples.length} response times`"><polyline :points="pingLine" /></svg><small>Measured from this browser every 10 seconds</small></div>
        </div>
      </section>

      <section class="pane sim" :class="demo ? 'w8' : 'w12'">
        <div class="ph"><h2>Live connections and blocked addresses</h2><span class="flag">Simulated data</span></div>
        <p v-if="!demo" class="muted note">The backend does not capture live traffic or keep a block list yet, so this panel shows an example of what it will display. The other panels on this page use real data.</p>
        <div class="simrow">
          <table class="table tight"><thead><tr><th>Active connection</th><th>Port</th><th>Protocol</th><th>Packets/s</th></tr></thead><tbody><tr v-for="c in live" :key="c.key"><td class="num">{{ c.src }}</td><td class="num">{{ c.port }}</td><td>{{ c.proto }}</td><td class="num">{{ c.rate }}</td></tr></tbody></table>
          <table class="table tight"><thead><tr><th>Blocked address</th><th>Reason</th></tr></thead><tbody><tr v-for="b in demoBlocked" :key="b.ip"><td class="num">{{ b.ip }}</td><td>{{ b.why }}</td></tr></tbody></table>
        </div>
      </section>

      <section v-if="isAdmin" class="pane w12">
        <h2>User access</h2>
        <div class="tablewrap"><table class="table"><thead><tr><th>ID</th><th>Email</th><th>Role</th><th></th></tr></thead><tbody><tr v-for="u in users" :key="u.id"><td class="num">{{ u.id }}</td><td>{{ u.email }}</td><td>{{ u.role }}</td><td class="rowact"><button v-if="u.id !== auth.user?.id" class="link" @click="setRole(u, u.role === 'admin' ? 'user' : 'admin')">Make {{ u.role === 'admin' ? 'user' : 'admin' }}</button><span v-else class="muted">You</span></td></tr></tbody></table></div>
      </section>
    </div>
  </section>
</template>
