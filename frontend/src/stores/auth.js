import { reactive } from 'vue'
import { api } from '../api'

export const auth = reactive({ user: null, ready: false })

export async function loadUser() {
  try {
    auth.user = await api('/auth/me')
  } catch {
    auth.user = null
  }
  auth.ready = true
}

export async function login(email, password) {
  auth.user = await api('/auth/login', {
    method: 'POST',
    body: { email, password }
  })
}

export async function logout() {
  try {
    await api('/auth/logout', { method: 'POST' })
  } finally {
    auth.user = null
  }
}
