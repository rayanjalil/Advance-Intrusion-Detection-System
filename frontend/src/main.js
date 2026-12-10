import { createApp } from 'vue'
import '@fontsource-variable/big-shoulders-display'
import '@fontsource-variable/ibm-plex-sans'
import '@fontsource-variable/jetbrains-mono'
import App from './App.vue'
import router from './router'
import './styles.css'

createApp(App).use(router).mount('#app')
