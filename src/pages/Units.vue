<script setup lang="ts">
import { ref, onMounted } from 'vue'
type UnitRow = { app_uid: string; name: string; type: string; categories?: string }
const rows = ref<UnitRow[]>([])

onMounted(async () => {
  // Tu później podepniemy endpoint (np. /api/units)
  // Na start można użyć pliku public/seed/units.json
  const r = await fetch('/seed/units.json')
  rows.value = await r.json()
})
</script>

<template>
  <main class="p-6">
    <h2>Units</h2>
    <ul>
      <li v-for="u in rows" :key="u.app_uid">
        {{ u.name }} <small>({{ u.type }})</small>
      </li>
    </ul>
  </main>
</template>
