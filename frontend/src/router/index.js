import { createRouter, createWebHistory } from 'vue-router'
import { auth, loadUser } from '../stores/auth'
const Landing = () => import('../views/Landing.vue')
import Login from '../views/Login.vue'
import Register from '../views/Register.vue'
import ChangePassword from '../views/ChangePassword.vue'
import Dashboard from '../views/Dashboard.vue'
import Records from '../views/Records.vue'
import RecordForm from '../views/RecordForm.vue'

const router = createRouter({
  history: createWebHistory(),
  scrollBehavior: (to) => (to.path === '/' ? false : { top: 0 }),
  routes: [
    { path: '/', component: Landing },
    { path: '/login', component: Login, meta: { guest: true } },
    { path: '/register', component: Register, meta: { guest: true } },
    { path: '/dashboard', component: Dashboard, meta: { auth: true } },
    { path: '/change-password', component: ChangePassword, meta: { auth: true } },
    { path: '/records', component: Records, meta: { auth: true } },
    { path: '/records/new', component: RecordForm, meta: { auth: true } },
    { path: '/records/:id/edit', component: RecordForm, meta: { auth: true } },
    { path: '/:pathMatch(.*)*', redirect: '/' }
  ]
})

router.beforeEach(async (to) => {
  if (!auth.ready) {
    await loadUser()
  }
  if (to.meta.auth && !auth.user) {
    return { path: '/login', query: { next: to.fullPath } }
  }
  if (to.meta.guest && auth.user) {
    return '/dashboard'
  }
})

export default router
