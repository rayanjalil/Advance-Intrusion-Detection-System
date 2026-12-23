<script setup>
import { computed, defineAsyncComponent, ref, watch } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { auth, logout } from './stores/auth'

// The 3D station is only downloaded when a page actually shows it.
const PolarWorld = defineAsyncComponent(() => import('./world/PolarWorld.vue'))

const route = useRoute()
const router = useRouter()
const landing = computed(() => route.path === '/')
const mode = computed(() => (landing.value ? 'story' : route.meta.guest ? 'ambient' : 'off'))
const needed = ref(false)
watch(mode, (m) => { if (m !== 'off') needed.value = true }, { immediate: true })

const goToChapter = (f) => import('./world/scroll').then((m) => m.goToChapter(f))
const explore = [['Explore', 1.35], ['Our Technology', 5.1], ['Threat Intelligence', 7.4]]

async function signOut() {
  try {
    await logout()
  } finally {
    router.push('/login')
  }
}
</script>

<template>
  <div class="app" :class="{ landing, guest: route.meta.guest }">
    <PolarWorld v-if="needed" :mode="mode" />
    <div v-if="mode === 'off'" class="polar-bg" aria-hidden="true">
      <svg viewBox="0 0 1600 300" preserveAspectRatio="none"><path class="r1" d="M0 300V190l90-60 70 38 110-96 80 70 60-30 130 74 96-92 74 50 92-104 120 118 88-46 104 66 90-84 96 60 100-70 100 76v170z" /><path class="r2" d="M0 300v-70l140-46 130 34 150-60 170 62 160-40 190 50 170-54 180 48 150-44 160 40v80z" /></svg>
    </div>
    <header class="nav">
      <RouterLink to="/" class="brand" aria-label="ADVANCE / IDS, home">ADVANCE <i></i> IDS</RouterLink>
      <nav v-if="auth.ready || landing" aria-label="Main">
        <template v-if="landing">
          <button v-for="[name, f] in explore" :key="name" class="navlink wide" @click="goToChapter(f)">{{ name }}</button>
          <RouterLink :to="auth.user ? '/dashboard' : '/login'" class="btn small">Secure Access</RouterLink>
        </template>
        <template v-else-if="auth.user">
          <RouterLink to="/dashboard" class="navlink">Command Center</RouterLink>
          <RouterLink to="/records" class="navlink">Records</RouterLink>
          <RouterLink to="/records/new" class="navlink">Report</RouterLink>
          <RouterLink to="/change-password" class="navlink">Password</RouterLink>
          <span class="who">{{ auth.user.email }}<small>{{ auth.user.role }}</small></span>
          <button class="btn ghost small" @click="signOut">Log out</button>
        </template>
        <template v-else>
          <RouterLink to="/login" class="navlink">Log in</RouterLink>
          <RouterLink to="/register" class="btn small">Create account</RouterLink>
        </template>
      </nav>
    </header>
    <main>
      <RouterView v-slot="{ Component }">
        <Transition name="page" mode="out-in"><component :is="Component" /></Transition>
      </RouterView>
    </main>
  </div>
</template>
