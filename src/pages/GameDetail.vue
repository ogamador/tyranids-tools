<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useGamesStore } from '../stores/games' 
import UnitCard from '../components/UnitCard.vue'

const route = useRoute()
const router = useRouter()
const games = useGamesStore()
const id = String(route.params.id)
const game = computed(() => games.byId[id])
if (!game.value) router.replace({ name: 'games' })

type UnitTile = { name: string; kind: 'unit'|'model' }

function extractUnits(json: any): UnitTile[] {
  const out: UnitTile[] = []
  const selections = json?.roster?.forces?.[0]?.selections || []
  for (const s of selections) {
    if (!s?.type || !s?.name) continue
    if (s.type === 'unit' || s.type === 'model') {
      out.push({ name: s.name, kind: s.type })
    }
  }
  return out
}

const rosterA = computed(()=> game.value?.rosters.a)
const rosterB = computed(()=> game.value?.rosters.b)
const factionA = computed(()=> rosterA.value?.roster?.forces?.[0]?.catalogueName || 'Frakcja A')
const factionB = computed(()=> rosterB.value?.roster?.forces?.[0]?.catalogueName || 'Frakcja B')

const unitsA = computed(()=> rosterA.value ? extractUnits(rosterA.value) : [])
const unitsB = computed(()=> rosterB.value ? extractUnits(rosterB.value) : [])

function getMeta(side:'a'|'b', name:string){
  return game.value?.unitsMeta?.[`${side}_${name}`] || { color:'#888', icon:'❔' }
}
</script>

<template>
  <main v-if="game" class="container stack">
    <header class="center stack">
      <h1 class="h1">{{ game.name }}</h1>
      <p class="muted mono">ID: {{ game.id }}</p>
    </header>

    <section class="grid cols-2">
      <!-- Frakcja A -->
      <div class="card">
        <h2 class="h2 center">{{ factionA }}</h2>
        <div class="grid" style="grid-template-columns: repeat(auto-fill, minmax(220px,1fr));">
          <UnitCard
            v-for="u in unitsA"
            :key="u.name + '_A'"
            :game-id="id"
            side="a"
            :unit-name="u.name"
            :color="getMeta('a', u.name).color"
            :icon="getMeta('a', u.name).icon"
          />
        </div>
      </div>

      <!-- Frakcja B -->
      <div class="card">
        <h2 class="h2 center">{{ factionB }}</h2>
        <div class="grid" style="grid-template-columns: repeat(auto-fill, minmax(220px,1fr));">
          <UnitCard
            v-for="u in unitsB"
            :key="u.name + '_B'"
            :game-id="id"
            side="b"
            :unit-name="u.name"
            :color="getMeta('b', u.name).color"
            :icon="getMeta('b', u.name).icon"
          />
        </div>
      </div>
    </section>

    <div class="center mt-6">
      <router-link class="btn" :to="{ name: 'games' }">← Wróć</router-link>
    </div>
  </main>
</template>
