<script setup>
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { auth, logout } from './stores/auth'
import NetworkScene from './scene/NetworkScene.vue'

const route = useRoute()
const router = useRouter()

async function signOut() {
  await logout()
  router.push('/login')
}
</script>

<template>
  <div class="app" :class="{ landing: route.path === '/', guest: route.meta.guest }">
    <NetworkScene v-if="route.meta.guest" ambient />
    <div v-else-if="route.path !== '/'" class="app-bg"></div>
    <header class="nav">
      <RouterLink to="/" class="brand"><i class="mark"></i>ADVANCE<span>/</span>IDS</RouterLink>
      <nav v-if="auth.ready">
        <template v-if="auth.user">
          <RouterLink to="/dashboard">Command Center</RouterLink>
          <RouterLink to="/records">Records</RouterLink>
          <RouterLink to="/records/new">Report</RouterLink>
          <RouterLink to="/change-password">Password</RouterLink>
          <span class="chip">{{ auth.user.email }} · {{ auth.user.role }}</span>
          <button class="btn ghost small" @click="signOut">Logout</button>
        </template>
        <template v-else>
          <RouterLink to="/login">Login</RouterLink>
          <RouterLink to="/register" class="btn small">Register</RouterLink>
        </template>
      </nav>
    </header>
    <RouterView v-slot="{ Component }">
      <Transition name="page" mode="out-in"><component :is="Component" /></Transition>
    </RouterView>
  </div>
</template>
