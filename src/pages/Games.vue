<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useGamesStore } from '../stores/games'

const router = useRouter()
const games = useGamesStore()
const name = ref('')

function create() {
  const id = games.createGame(name.value)
  name.value = ''
  router.push({ name: 'game', params: { id } })
}
</script>

<template>
  <main class="p-6 max-w-3xl mx-auto">
    <h1 class="text-2xl font-bold mb-4">Gry</h1>

    <div class="mb-6 flex gap-2">
      <input class="border rounded px-3 py-2 flex-1" placeholder="Nazwa gry" v-model="name" />
      <button class="px-4 py-2 rounded bg-black text-white" @click="create">➕ Utwórz</button>
    </div>

    <ul class="space-y-2" v-if="games.list.length">
      <li v-for="g in games.list" :key="g.id" class="border rounded p-3 flex items-center justify-between">
        <div>
          <div class="font-medium">{{ g.name }}</div>
          <div class="text-xs text-gray-500">ID: {{ g.id }} • {{ new Date(g.createdAt).toLocaleString() }}</div>
          <div class="text-xs">A: {{ g.rosters.a ? '✅' : '—' }} • B: {{ g.rosters.b ? '✅' : '—' }}</div>
        </div>
        <div class="flex gap-2">
          <button class="px-3 py-1 rounded border" @click="$router.push({ name: 'game', params: { id: g.id } })">Otwórz</button>
          <button class="px-3 py-1 rounded border text-red-600" @click="games.removeGame(g.id)">Usuń</button>
        </div>
      </li>
    </ul>

    <p v-else class="text-gray-500">Brak gier — utwórz pierwszą.</p>
  </main>
</template>
