<script setup>
import { ref, computed, onMounted } from 'vue'
import { RouterLink } from 'vue-router'
import { auth } from '../stores/auth'
import { api, errorText } from '../api'

const records = ref([])
const loading = ref(true)
const error = ref('')
const q = ref('')
const sev = ref('')

async function load() {
  try { records.value = await api('/records') } catch (e) { error.value = errorText(e) } finally { loading.value = false }
}
onMounted(load)

const shown = computed(() => {
  const t = q.value.trim().toLowerCase()
  return records.value.filter((r) => (!sev.value || r.severity === sev.value) && (!t || [r.title, r.source_ip, r.category, r.description || ''].some((x) => x.toLowerCase().includes(t)))).slice().reverse()
})
const label = (c) => c.replace(/_/g, ' ')
const when = (iso) => new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })

async function remove(r) {
  if (!window.confirm(`Delete record "${r.title}"?`)) return
  try { await api(`/records/${r.id}`, { method: 'DELETE' }); records.value = records.value.filter((x) => x.id !== r.id) } catch (e) { error.value = errorText(e) }
}
</script>

<template>
  <section class="page">
    <div class="head">
      <div>
        <p class="eyebrow">{{ auth.user.role === 'admin' ? 'All incidents' : 'Your incidents' }}</p>
        <h1>Records</h1>
      </div>
      <RouterLink to="/records/new" class="btn">Report incident</RouterLink>
    </div>
    <div class="toolbar">
      <input v-model="q" placeholder="Search title, IP, category" aria-label="Search records" />
      <select v-model="sev" aria-label="Filter by severity"><option value="">All severities</option><option>critical</option><option>high</option><option>medium</option><option>low</option></select>
      <span class="muted">{{ shown.length }} of {{ records.length }}</span>
    </div>
    <p v-if="error" class="error">{{ error }}</p>
    <div class="tablewrap">
      <table class="table">
        <thead><tr><th>Incident</th><th>Source IP</th><th>Category</th><th>Severity</th><th>Phone</th><th>Reported</th><th v-if="auth.user.role === 'admin'">User</th><th></th></tr></thead>
        <tbody>
          <tr v-if="loading"><td colspan="8" class="muted">Loading…</td></tr>
          <tr v-else-if="!shown.length"><td colspan="8" class="muted">No records yet. <RouterLink to="/records/new">Report the first incident</RouterLink>.</td></tr>
          <tr v-for="r in shown" :key="r.id">
            <td><strong>{{ r.title }}</strong><small v-if="r.description">{{ r.description }}</small></td>
            <td class="mono">{{ r.source_ip }}</td>
            <td>{{ label(r.category) }}</td>
            <td><span class="sev" :class="r.severity">{{ r.severity }}</span></td>
            <td class="mono">{{ r.reporter_phone }}</td>
            <td class="muted">{{ when(r.created_at) }}</td>
            <td v-if="auth.user.role === 'admin'" class="mono">#{{ r.user_id }}</td>
            <td class="rowact"><RouterLink :to="`/records/${r.id}/edit`">Edit</RouterLink><button class="link danger" @click="remove(r)">Delete</button></td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
