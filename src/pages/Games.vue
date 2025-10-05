<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useGamesStore } from '../stores/games'

type RosterJson = any

const router = useRouter()
const games = useGamesStore()

const fileA = ref<File | null>(null)
const fileB = ref<File | null>(null)
const rosterA = ref<RosterJson | null>(null)
const rosterB = ref<RosterJson | null>(null)
const manualName = ref('')

function getRosterName(json: any): string {
  return json?.roster?.name || json?.name || 'Unnamed'
}
async function readJson(file: File){ return JSON.parse(await file.text()) }

async function onPickA(e: Event) {
  const f = (e.target as HTMLInputElement).files?.[0] || null
  fileA.value = f
  rosterA.value = f ? await readJson(f) : null
  if (!manualName.value && rosterA.value) {
    manualName.value = getRosterName(rosterA.value)
  } else if (manualName.value && rosterA.value && !manualName.value.includes('VS') && rosterB.value) {
    manualName.value = `${getRosterName(rosterA.value)} VS ${getRosterName(rosterB.value)}`
  }
  ;(e.target as HTMLInputElement).value = ''
}
async function onPickB(e: Event) {
  const f = (e.target as HTMLInputElement).files?.[0] || null
  fileB.value = f
  rosterB.value = f ? await readJson(f) : null
  const aName = rosterA.value ? getRosterName(rosterA.value) : ''
  const bName = rosterB.value ? getRosterName(rosterB.value) : ''
  manualName.value = aName && bName ? `${aName} VS ${bName}` : (manualName.value || bName)
  ;(e.target as HTMLInputElement).value = ''
}
const canCreate = computed(() => !!(rosterA.value && rosterB.value))
function createGame() {
  const id = games.createGame(manualName.value, { a: rosterA.value!, b: rosterB.value! })
  fileA.value = fileB.value = null
  rosterA.value = rosterB.value = null
  router.push({ name: 'game', params: { id } })
}
</script>

<template>
  <main class="container stack">
    <h1 class="h1">Gry</h1>

    <section class="card stack">
      <h2 class="h2">Nowa gra</h2>

      <div class="grid cols-2">
        <div class="stack">
          <label class="label">Plik JSON – Strona A</label>
          <input class="file" type="file" accept="application/json" @change="onPickA" />
          <div class="muted mono text-xs">
            Status: <span v-if="rosterA">✅ {{ getRosterName(rosterA) }}</span><span v-else>—</span>
          </div>
        </div>

        <div class="stack">
          <label class="label">Plik JSON – Strona B</label>
          <input class="file" type="file" accept="application/json" @change="onPickB" />
          <div class="muted mono text-xs">
            Status: <span v-if="rosterB">✅ {{ getRosterName(rosterB) }}</span><span v-else>—</span>
          </div>
        </div>
      </div>

      <div class="stack">
        <label class="label">Nazwa gry (edytowalna)</label>
        <input class="input" v-model="manualName" placeholder="Nazwa gry" />
      </div>

      <div>
        <button class="btn btn--primary" :disabled="!canCreate" @click="createGame">Utwórz grę</button>
      </div>
    </section>

    <section class="stack">
      <h2 class="h2">Istniejące gry</h2>
      <ul v-if="games.list.length" class="stack">
        <li v-for="g in games.list" :key="g.id" class="card row" style="justify-content:space-between;">
          <div class="stack">
            <div class="h2" style="font-size:16px">{{ g.name }}</div>
            <div class="muted mono">ID: {{ g.id }} • {{ new Date(g.createdAt).toLocaleString() }}</div>
            <div class="muted mono">A: {{ g.rosters.a ? '✅' : '—' }} • B: {{ g.rosters.b ? '✅' : '—' }}</div>
          </div>
          <div class="row">
            <button class="btn btn--sm" @click="$router.push({ name: 'game', params: { id: g.id } })">Otwórz</button>
            <button class="btn btn--sm btn--danger" @click="games.removeGame(g.id)">Usuń</button>
          </div>
        </li>
      </ul>
      <p v-else class="muted">Brak gier.</p>
    </section>
  </main>
</template>
