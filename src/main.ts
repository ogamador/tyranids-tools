import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { createRouter, createWebHistory } from 'vue-router'
import App from './App.vue'
import Games from './pages/Games.vue'
import GameDetail from './pages/GameDetail.vue'
import UnitDetail from './pages/UnitDetail.vue'
import WeaponCalc from './pages/WeaponCalc.vue'
import './style.css'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/games' },
    { path: '/games', component: Games, name: 'games' },
    { path: '/games/:id', component: GameDetail, name: 'game' },
    { path: '/games/:id/unit/:side/:unit', component: UnitDetail, name: 'unit' },
    { path: '/games/:id/weapon/:side/:unit/:weaponId', component: WeaponCalc, name: 'weapon' }, // +++
  ],
})

createApp(App).use(createPinia()).use(router).mount('#app')
