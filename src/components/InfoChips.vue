<script setup lang="ts">
import { reactive, computed } from 'vue'

export interface Item {
  name: string
  text?: string
}

const props = defineProps<{
  title: string
  items: Item[]
  color?: string
  // opcjonalny resolver – gdy item.text jest pusty, tu możesz zwrócić opis (np. z rules)
  resolveText?: (name: string) => string | undefined
  // gęstszy układ chipów (używa .chips.dense z Twojego style.css)
  dense?: boolean
}>()

const state = reactive({
  open: null as string | null,
})

function toggle(name: string, hasText: boolean) {
  if (!hasText) return
  state.open = state.open === name ? null : name
}

const enhanced = computed<Item[]>(() =>
  (props.items || []).map(it => ({
    name: it.name,
    text: typeof it.text === 'string' && it.text.trim().length
      ? it.text
      : (props.resolveText?.(it.name) || undefined),
  }))
)
</script>

<template>
  <div v-if="items && items.length" class="stack" style="gap:8px;">
    <!-- tytuł + chipy w jednej linii (zawijają się przy braku miejsca) -->
    <div class="row" style="align-items:center; gap:10px; flex-wrap:wrap;">
      <span class="mono" :style="{ color: color || 'inherit', fontWeight: '600' }">{{ title }}:</span>

      <div class="chips" :class="{ dense }">
        <template v-for="it in enhanced" :key="it.name">
          <button v-if="it.text" class="chip" :style="{ borderColor: color || 'currentColor' }"
            @click="toggle(it.name, true)">
            {{ it.name }}
          </button>
          <span v-else class="chip" :style="{ borderColor: color || 'currentColor' }">{{ it.name }}</span>
        </template>
      </div>
    </div>

    <!-- panel z opisem pokazujemy tylko gdy coś jest otwarte -->
    <div v-if="state.open" class="card">
      <div class="mono" style="white-space:pre-wrap;">
        {{enhanced.find(i => i.name === state.open)?.text}}
      </div>
    </div>
  </div>
</template>
