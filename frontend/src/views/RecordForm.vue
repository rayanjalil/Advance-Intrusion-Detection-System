<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import { api, errorText } from '../api'

const route = useRoute()
const router = useRouter()
const id = computed(() => route.params.id)
const editing = computed(() => !!id.value)
const form = ref({ title: '', description: '', source_ip: '', category: 'brute_force', severity: 'medium', reporter_phone: '' })
const error = ref('')
const busy = ref(false)

const categories = [['brute_force', 'Brute force'], ['port_scan', 'Port scan'], ['suspicious_traffic', 'Suspicious traffic'], ['malicious_ip', 'Malicious IP']]
const severities = ['low', 'medium', 'high', 'critical']

onMounted(async () => {
  if (!editing.value) return
  try {
    const r = await api(`/records/${id.value}`)
    form.value = { title: r.title, description: r.description || '', source_ip: r.source_ip, category: r.category, severity: r.severity, reporter_phone: r.reporter_phone || '' }
  } catch (e) { error.value = errorText(e) }
})

async function submit() {
  error.value = ''
  busy.value = true
  const body = { ...form.value, title: form.value.title.trim(), source_ip: form.value.source_ip.trim(), reporter_phone: form.value.reporter_phone.trim() }
  if (!body.description.trim()) delete body.description
  try {
    await api(editing.value ? `/records/${id.value}` : '/records', { method: editing.value ? 'PUT' : 'POST', body })
    router.push('/records')
  } catch (e) { error.value = errorText(e) } finally { busy.value = false }
}
</script>

<template>
  <section class="page narrow">
    <div class="panel">
      <p class="eyebrow">{{ editing ? 'Edit incident' : 'New incident' }}</p>
      <h1>{{ editing ? 'Update record' : 'Report an incident' }}</h1>
      <form @submit.prevent="submit">
        <label class="field"><span>Title</span><input v-model="form.title" maxlength="200" required /></label>
        <label class="field"><span>Description</span><textarea v-model="form.description" rows="3" maxlength="2000"></textarea></label>
        <div class="row2">
          <label class="field"><span>Source IP</span><input v-model="form.source_ip" placeholder="192.168.1.105" required /></label>
          <label class="field"><span>Reporter phone</span><input v-model="form.reporter_phone" placeholder="+92 300 1234567" required /></label>
        </div>
        <div class="row2">
          <label class="field"><span>Category</span><select v-model="form.category"><option v-for="[v, l] in categories" :key="v" :value="v">{{ l }}</option></select></label>
          <label class="field"><span>Severity</span><select v-model="form.severity"><option v-for="s in severities" :key="s" :value="s">{{ s }}</option></select></label>
        </div>
        <p v-if="error" class="error">{{ error }}</p>
        <div class="actions">
          <button class="btn" :disabled="busy">{{ busy ? 'Saving...' : editing ? 'Save changes' : 'Submit incident' }}</button>
          <RouterLink to="/records" class="btn ghost">Cancel</RouterLink>
        </div>
      </form>
    </div>
  </section>
</template>
