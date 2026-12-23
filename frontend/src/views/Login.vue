<script setup>
import { ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { login } from '../stores/auth'
import { errorText } from '../api'

const route = useRoute()
const router = useRouter()
const email = ref('')
const password = ref('')
const error = ref('')
const busy = ref(false)

function target() {
  const next = route.query.next
  if (typeof next === 'string' && next.startsWith('/') && !next.startsWith('//')) {
    return next
  }
  return '/dashboard'
}

async function submit() {
  error.value = ''
  busy.value = true
  try {
    await login(email.value.trim(), password.value)
    router.push(target())
  } catch (e) {
    error.value = errorText(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="page narrow">
    <div class="panel">
      <h1>Secure Access</h1>
      <p class="lede">Log in to open the Command Center.</p>
      <form @submit.prevent="submit">
        <label class="field">
          <span>Email</span>
          <input v-model="email" type="email" autocomplete="username" required />
        </label>
        <label class="field">
          <span>Password</span>
          <input v-model="password" type="password" autocomplete="current-password" required />
        </label>
        <p v-if="error" class="error">{{ error }}</p>
        <button class="btn block" :disabled="busy">{{ busy ? 'Logging in…' : 'Log in' }}</button>
      </form>
      <p class="muted center">No account yet? <RouterLink to="/register">Create one</RouterLink></p>
    </div>
  </section>
</template>
