<script setup lang="ts">
import { onMounted, ref, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useGamesStore } from '../stores/games'
import type { Side } from '../stores/games'

const route = useRoute()
const router = useRouter()
const games = useGamesStore()
const id = String(route.params.id)
const game = computed(() => games.byId[id])

onMounted(() => {
  if (!game.value) router.replace({ name: 'games' })
})

async function readJson(file: File) {
  const text = await file.text()
  return JSON.parse(text)
}

async function onPick(side: Side, ev: Event) {
  const input = ev.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  try {
    const json = await readJson(file)
    games.setRoster(id, side, json)
  } catch (e: any) {
    alert('Nie udało się wczytać JSON: ' + (e?.message || e))
  } finally {
    input.value = ''
  }
}
</script>

<template>
  <main class="p-6 max-w-3xl mx-auto" v-if="game">
    <h1 class="text-2xl font-bold mb-2">{{ game.name }}</h1>
    <p class="text-xs text-gray-500 mb-6">ID: {{ game.id }} • {{ new Date(game.createdAt).toLocaleString() }}</p>

    <section class="grid md:grid-cols-2 gap-6">
      <div class="border rounded p-4">
        <h2 class="font-semibold mb-2">Strona A</h2>
        <input type="file" accept="application/json" @change="onPick('a', $event)" />
        <div class="mt-2 text-sm">
          Status: <span v-if="game.rosters.a">✅ wczytano</span><span v-else>—</span>
        </div>
        <details v-if="game.rosters.a" class="mt-2">
          <summary class="cursor-pointer text-sm">Podgląd JSON (A)</summary>
          <pre class="text-xs overflow-auto max-h-64 bg-gray-50 p-2 rounded">{{ game.rosters.a }}</pre>
        </details>
      </div>

      <div class="border rounded p-4">
        <h2 class="font-semibold mb-2">Strona B</h2>
        <input type="file" accept="application/json" @change="onPick('b', $event)" />
        <div class="mt-2 text-sm">
          Status: <span v-if="game.rosters.b">✅ wczytano</span><span v-else>—</span>
        </div>
        <details v-if="game.rosters.b" class="mt-2">
          <summary class="cursor-pointer text-sm">Podgląd JSON (B)</summary>
          <pre class="text-xs overflow-auto max-h-64 bg-gray-50 p-2 rounded">{{ game.rosters.b }}</pre>
        </details>
      </div>
    </section>

    <div class="mt-6">
      <router-link class="underline" :to="{ name: 'games' }">← Wróć do listy</router-link>
    </div>
  </main>
</template>
