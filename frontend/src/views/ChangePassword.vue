<script setup>
import { ref } from 'vue'
import { api, errorText } from '../api'

const current = ref('')
const fresh = ref('')
const confirm = ref('')
const error = ref('')
const message = ref('')
const busy = ref(false)

async function submit() {
  error.value = ''
  message.value = ''
  const bytes = new TextEncoder().encode(fresh.value).length
  if (fresh.value.length < 8) {
    error.value = 'New password must be at least 8 characters'
    return
  }
  if (bytes > 72) {
    error.value = 'New password must be at most 72 bytes'
    return
  }
  if (fresh.value !== confirm.value) {
    error.value = 'Passwords do not match'
    return
  }
  busy.value = true
  try {
    await api('/auth/change-password', {
      method: 'POST',
      body: { current_password: current.value, new_password: fresh.value }
    })
    message.value = 'Password changed'
    current.value = ''
    fresh.value = ''
    confirm.value = ''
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
      <p class="eyebrow">Account</p>
      <h1>Change password</h1>
      <form @submit.prevent="submit">
        <label class="field">
          <span>Current password</span>
          <input v-model="current" type="password" autocomplete="current-password" required />
        </label>
        <label class="field">
          <span>New password</span>
          <input v-model="fresh" type="password" autocomplete="new-password" required />
        </label>
        <label class="field">
          <span>Confirm new password</span>
          <input v-model="confirm" type="password" autocomplete="new-password" required />
        </label>
        <p v-if="error" class="error">{{ error }}</p>
        <p v-if="message" class="success">{{ message }}</p>
        <button class="btn block" :disabled="busy">{{ busy ? 'Saving...' : 'Update password' }}</button>
      </form>
    </div>
  </section>
</template>
