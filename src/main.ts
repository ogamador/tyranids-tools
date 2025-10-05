import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { createRouter, createWebHistory } from 'vue-router'
import App from './App.vue'
import Home from './pages/Home.vue'
import Units from './pages/Units.vue'
import Games from './pages/Games.vue'
import GameDetail from './pages/GameDetail.vue'
import './style.css'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: Home, name: 'home' },
    { path: '/units', component: Units, name: 'units' },
    { path: '/games', component: Games, name: 'games' },
    { path: '/games/:id', component: GameDetail, name: 'game' },
  ],
})

createApp(App).use(createPinia()).use(router).mount('#app')
