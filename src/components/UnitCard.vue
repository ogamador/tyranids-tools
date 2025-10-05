<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useGamesStore } from '../stores/games'

const router = useRouter()
const games = useGamesStore()

const props = defineProps<{
  gameId: string
  side: 'a'|'b'
  unitName: string
  color: string
  icon: string
}>()

/* kolor: normalizacja do HEX (jak wcześniej) */
const colorHex = ref('#46e3a1')
function normalizeToHex(c:string){ return c?.startsWith('#') ? c : '#46e3a1' }
onMounted(()=>{ colorHex.value = normalizeToHex(props.color) })

/* Ustawienia (klik w IKONĘ) */
const showEdit = ref(false)
function toggleEdit(){ showEdit.value = !showEdit.value }
const icons = ['🐛','🪲','🦠','👾','💀','🔥','⚡','🧠','🦴','🧬']
function updateColor(e: Event){
  const hex = (e.target as HTMLInputElement).value
  colorHex.value = hex
  games.setUnitMeta(props.gameId, `${props.side}_${props.unitName}`, { color: hex })
}
function updateIcon(newIcon: string){
  games.setUnitMeta(props.gameId, `${props.side}_${props.unitName}`, { icon: newIcon })
}

/* Nawigacja do karty jednostki (klik w kafelek) */
function openDetail(){
  router.push({ name: 'unit', params: { id: props.gameId, side: props.side, unit: props.unitName } })
}
</script>

<template>
  <div class="tile" :style="{ borderColor: colorHex }" @click="openDetail">
    <div class="row" style="justify-content:space-between;align-items:center;">
      <div class="tile__name">
        <!-- ikona = przycisk ustawień -->
        <button class="btn btn--sm" style="margin-right:8px" @click.stop="toggleEdit">{{ icon }}</button>
        {{ unitName }}
      </div>
    </div>

    <!-- USTAWIENIA (po kliknięciu ikony) -->
    <div v-if="showEdit" class="mt-2" @click.stop>
      <label class="label">Kolor</label>
      <input type="color" :value="colorHex" @input="updateColor" style="width:64px;cursor:pointer;">
      <div class="mt-2 chips">
        <span v-for="ic in icons" :key="ic" class="chip" style="cursor:pointer;font-size:16px;" @click="updateIcon(ic)">{{ ic }}</span>
      </div>
    </div>
  </div>
</template>
