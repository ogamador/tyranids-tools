<script setup lang="ts">
import { ref, watch, computed } from 'vue'

type Item = { name: string; text?: string }

const props = defineProps<{
  items: Item[]
  color?: string
  // optional: return description for a given name if text is missing
  resolveText?: (name: string) => string | undefined
  // optional: nagłówek sekcji (np. 'Weapon Keywords')
  title?: string
}>()

const open = ref<string | null>(null)

function toggle(name: string) {
  open.value = open.value === name ? null : name
}

const enhanced = computed<Item[]>(() =>
  (props.items || []).map(it => ({
    name: it.name,
    text: it.text ?? props.resolveText?.(it.name),
  }))
)

watch(() => props.items, () => { open.value = null })

</script>
<template>
  <section class="stack">
    <h3 v-if="title" class="h2" :style="{ color: color || 'inherit' }">{{ title }}</h3>

    <div class="chips dense">
      <template v-for="it in enhanced" :key="it.name">
        <button
          v-if="it.text"
          class="chip"
          :style="open === it.name ? 'outline: 2px solid '+(color || '#46e3a1') : ''"
          @click="toggle(it.name)"
        >{{ it.name }}</button>
        <span v-else class="chip">{{ it.name }}</span>
      </template>
    </div>

    <div v-if="open" class="card mt-2">
      <div class="mono" style="white-space: pre-wrap;">
        {{ enhanced.find(i => i.name === open)?.text }}
      </div>
    </div>
  </section>
</template>