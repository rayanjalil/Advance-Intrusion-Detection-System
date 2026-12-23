<script setup>
import { ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { api, errorText } from '../api'
import { login } from '../stores/auth'

const router = useRouter()
const email = ref('')
const password = ref('')
const confirm = ref('')
const error = ref('')
const busy = ref(false)

async function submit() {
  error.value = ''
  const bytes = new TextEncoder().encode(password.value).length
  if (password.value.length < 8) {
    error.value = 'Password must be at least 8 characters'
    return
  }
  if (bytes > 72) {
    error.value = 'Password must be at most 72 bytes'
    return
  }
  if (password.value !== confirm.value) {
    error.value = 'Passwords do not match'
    return
  }
  busy.value = true
  try {
    await api('/auth/register', {
      method: 'POST',
      body: { email: email.value.trim(), password: password.value }
    })
    await login(email.value.trim(), password.value)
    router.push('/dashboard')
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
      <h1>Create account</h1>
      <p class="lede">New accounts can report incidents and see their own records.</p>
      <form @submit.prevent="submit">
        <label class="field">
          <span>Email</span>
          <input v-model="email" type="email" autocomplete="username" required />
        </label>
        <label class="field">
          <span>Password</span>
          <input v-model="password" type="password" autocomplete="new-password" required />
        </label>
        <label class="field">
          <span>Confirm password</span>
          <input v-model="confirm" type="password" autocomplete="new-password" required />
        </label>
        <p v-if="error" class="error">{{ error }}</p>
        <button class="btn block" :disabled="busy">{{ busy ? 'Creating…' : 'Create account' }}</button>
      </form>
      <p class="muted center">Already registered? <RouterLink to="/login">Log in</RouterLink></p>
    </div>
  </section>
</template>
