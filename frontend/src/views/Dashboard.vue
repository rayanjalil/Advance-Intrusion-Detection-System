<script setup>
// Security Command Center: every number below is computed from the real /records
// and /health endpoints. Features the backend does not have yet are labelled as such.
import { ref, computed, onMounted } from 'vue'
import { RouterLink } from 'vue-router'
import { auth } from '../stores/auth'
import { api, errorText } from '../api'

const health = ref(null)
const records = ref([])
const users = ref([])
const error = ref('')
const loading = ref(true)
const isAdmin = computed(() => auth.user && auth.user.role === 'admin')

onMounted(async () => {
  const jobs = [
    api('/health').then((d) => (health.value = d)),
    api('/records').then((d) => (records.value = d))
  ]
  if (isAdmin.value) jobs.push(api('/admin/users').then((d) => (users.value = d)))
  const res = await Promise.allSettled(jobs)
  const bad = res.find((r) => r.status === 'rejected')
  if (bad) error.value = errorText(bad.reason)
  loading.value = false
})

const SEV = ['critical', 'high', 'medium', 'low']
const CAT = { brute_force: 'Brute force', malicious_ip: 'Malicious IP', port_scan: 'Port scan', suspicious_traffic: 'Suspicious traffic' }
const CATCOL = { brute_force: '#ff2a4d', malicious_ip: '#b04dff', port_scan: '#ffa33a', suspicious_traffic: '#19e3ff' }
const rank = { low: 1, medium: 2, high: 3, critical: 4 }

const total = computed(() => records.value.length)
const sevCount = computed(() => Object.fromEntries(SEV.map((s) => [s, records.value.filter((r) => r.severity === s).length])))
const urgent = computed(() => sevCount.value.critical + sevCount.value.high)
const catCount = computed(() => Object.keys(CAT).map((k) => ({ k, n: records.value.filter((r) => r.category === k).length })))
const topIps = computed(() => {
  const m = {}
  records.value.forEach((r) => { const e = (m[r.source_ip] ||= { ip: r.source_ip, n: 0, worst: 'low', cat: r.category }); e.n++; if (rank[r.severity] > rank[e.worst]) e.worst = r.severity })
  return Object.values(m).sort((a, b) => b.n - a.n || rank[b.worst] - rank[a.worst]).slice(0, 6)
})
const uniqueIps = computed(() => new Set(records.value.map((r) => r.source_ip)).size)
const recent = computed(() => records.value.slice().reverse().slice(0, 7))

const days = computed(() => {
  const out = []
  for (let i = 13; i >= 0; i--) { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i); out.push({ d, n: 0 }) }
  records.value.forEach((r) => { const t = new Date(r.created_at); t.setHours(0, 0, 0, 0); const e = out.find((x) => x.d.getTime() === t.getTime()); if (e) e.n++ })
  return out
})
const maxDay = computed(() => Math.max(1, ...days.value.map((d) => d.n)))
const donut = computed(() => {
  const C = 2 * Math.PI * 42; let off = 0
  return catCount.value.filter((c) => c.n).map((c) => { const len = (c.n / (total.value || 1)) * C; const seg = { ...c, len, C, off }; off += len; return seg })
})
const when = (iso) => new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })

async function setRole(u, role) {
  try { const r = await api(`/admin/users/${u.id}/role`, { method: 'PUT', body: { role } }); u.role = r.role } catch (e) { error.value = errorText(e) }
}
</script>

<template>
  <section class="page wide-page cc">
    <div class="head">
      <div>
        <p class="eyebrow">Security Command Center</p>
        <h1>{{ isAdmin ? 'All incidents' : 'Your incidents' }}</h1>
      </div>
      <div class="sys" v-if="health">
        <span class="pulse" :class="health.database ? 'ok' : 'bad'"></span>
        <span class="mono">{{ health.hostname }} · {{ health.ip }}</span>
        <strong :class="health.database ? 'ok' : 'bad'">database {{ health.database ? 'online' : 'offline' }}</strong>
      </div>
    </div>
    <p v-if="error" class="error">{{ error }}</p>

    <div class="kpis">
      <div class="kpi"><span>Detected incidents</span><strong>{{ total }}</strong></div>
      <div class="kpi hot"><span>Critical + high</span><strong>{{ urgent }}</strong></div>
      <div class="kpi"><span>Unique source IPs</span><strong>{{ uniqueIps }}</strong></div>
      <div class="kpi"><span>{{ isAdmin ? 'Registered users' : 'Your role' }}</span><strong>{{ isAdmin ? users.length : auth.user.role }}</strong></div>
    </div>

    <div class="cc-grid">
      <div class="pane span2">
        <h3>Incident activity · last 14 days</h3>
        <div class="spark">
          <div v-for="d in days" :key="d.d" class="col" :title="`${d.d.toLocaleDateString()}: ${d.n}`">
            <i :style="{ height: (d.n / maxDay) * 100 + '%' }" :class="{ z: !d.n }"></i><small>{{ d.d.getDate() }}</small>
          </div>
        </div>
      </div>

      <div class="pane">
        <h3>Threat severity</h3>
        <ul class="hbars">
          <li v-for="s in SEV" :key="s"><span>{{ s }}</span><i><b :class="s" :style="{ width: (sevCount[s] / (total || 1)) * 100 + '%' }"></b></i><em>{{ sevCount[s] }}</em></li>
        </ul>
      </div>

      <div class="pane">
        <h3>Attack categories</h3>
        <div class="donutrow">
          <svg viewBox="0 0 100 100" class="donut" role="img" aria-label="Attack categories">
            <circle cx="50" cy="50" r="42" class="track" />
            <circle v-for="s in donut" :key="s.k" cx="50" cy="50" r="42" fill="none" stroke-width="12" :stroke="CATCOL[s.k]" :stroke-dasharray="`${Math.max(s.len - 1, 0)} ${s.C}`" :stroke-dashoffset="-s.off" transform="rotate(-90 50 50)" />
            <text x="50" y="54" text-anchor="middle" class="dn">{{ total }}</text>
          </svg>
          <ul class="legend2">
            <li v-for="c in catCount" :key="c.k"><i :style="{ background: CATCOL[c.k] }"></i>{{ CAT[c.k] }}<em>{{ c.n }}</em></li>
          </ul>
        </div>
      </div>

      <div class="pane">
        <h3>Top source IPs</h3>
        <table class="table tight">
          <tbody>
            <tr v-if="!topIps.length"><td class="muted">No data yet</td></tr>
            <tr v-for="t in topIps" :key="t.ip"><td class="mono">{{ t.ip }}</td><td class="muted">{{ t.n }}×</td><td><span class="sev" :class="t.worst">{{ t.worst }}</span></td></tr>
          </tbody>
        </table>
      </div>

      <div class="pane span2">
        <h3>Recent incidents <RouterLink to="/records" class="more">All records</RouterLink></h3>
        <table class="table tight">
          <tbody>
            <tr v-if="!recent.length"><td class="muted">{{ loading ? 'Loading…' : 'No incidents reported yet.' }}</td></tr>
            <tr v-for="r in recent" :key="r.id">
              <td><strong>{{ r.title }}</strong></td><td class="mono">{{ r.source_ip }}</td><td>{{ CAT[r.category] }}</td>
              <td><span class="sev" :class="r.severity">{{ r.severity }}</span></td><td class="muted">{{ when(r.created_at) }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="pane pending">
        <h3>Blocked IPs &amp; live connections</h3>
        <p class="muted">Not implemented in the backend yet. This panel will show active connections and the blocked-IP list once the detection engine API exists. No placeholder numbers are shown.</p>
      </div>

      <div v-if="isAdmin" class="pane span3">
        <h3>User access</h3>
        <table class="table tight">
          <tbody>
            <tr v-for="u in users" :key="u.id">
              <td class="mono">#{{ u.id }}</td><td>{{ u.email }}</td><td><span class="badge" :class="u.role">{{ u.role }}</span></td>
              <td class="rowact"><button v-if="u.id !== auth.user.id" class="link" @click="setRole(u, u.role === 'admin' ? 'user' : 'admin')">Make {{ u.role === 'admin' ? 'user' : 'admin' }}</button></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
</template>
