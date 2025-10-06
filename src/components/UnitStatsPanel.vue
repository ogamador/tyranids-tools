<script setup lang="ts">
import type { UnitStats, ModelVariant } from '../lib/types'
import { STAT_ICONS } from '../lib/icons'

const props = defineProps<{
  title?: string
  color?: string
  /** globalne staty jednostki (dla 1×) */
  stats?: UnitStats | null
  /** warianty modeli (dla składu) */
  models?: ModelVariant[]
  /** ukryj sekcję, jeśli jednostka to 1× model */
  hideWhenSingle?: boolean
  /** opcjonalna funkcja obliczająca metryki obrażeń dla wariantu */
  damageFn?: (variant: ModelVariant) => null | {
    flatDamage?: number
    pct?: number   // 0..1
    value?: number // punktowa wartość ataku
  }
}>()

function statBadge(label: string, value?: string | null) {
  return { icon: STAT_ICONS[label] || '⬤', label, value: value ?? '-' }
}

</script>
<template>
    <h2 v-if="title" class="h2" :style="{ color: color || 'inherit' }">{{ title }}</h2>

    <!-- Pojedyncze staty -->
    <div v-if="(models?.length ?? 0) === 0 && stats" class="badges">
      <div class="badge" v-for="b in [
        statBadge('M', stats?.M),
        statBadge('T', stats?.T),
        statBadge('SV', stats?.SV),
        statBadge('W', stats?.W),
        statBadge('LD', stats?.LD),
        statBadge('OC', stats?.OC),
      ]" :key="b.label">
        <span class="badge__icon">{{ b.icon }}</span>
        <span class="badge__label">{{ b.label }}</span>
        <span class="badge__value" :style="{ color: color }">{{ b.value }}</span>
      </div>
    </div>

    <!-- Skład jednostki -->
    <div v-else-if="(models?.length ?? 0) > 0" class="grid" style="grid-template-columns: repeat(auto-fill, minmax(260px,1fr)); gap:12px;">
      <div v-for="m in models" :key="m.name" class="card card--soft">
        <div class="row" style="justify-content:space-between; align-items:center;">
          <div class="mono"><strong>{{ m.name }}</strong></div>
          <div class="chip" :style="{ borderColor: color || 'currentColor' }">
            {{ m.count === 1 ? '1 model' : (m.count + ' models') }}
          </div>
        </div>

        <div class="sep-compact"></div>

        <div class="badges" v-if="m.stats">
          <div class="badge" v-for="b in [
            statBadge('M', m.stats?.M),
            statBadge('T', m.stats?.T),
            statBadge('SV', m.stats?.SV),
            statBadge('W', m.stats?.W),
            statBadge('LD', m.stats?.LD),
            statBadge('OC', m.stats?.OC),
          ]" :key="b.label">
            <span class="badge__icon">{{ b.icon }}</span>
            <span class="badge__label">{{ b.label }}</span>
            <span class="badge__value" :style="{ color: color }">{{ b.value }}</span>
          </div>
        </div>

        <!-- Metryki obrażeń (opcjonalnie) -->
        <div
          v-if="damageFn && damageFn(m)"
          class="row"
          style="gap:8px; flex-wrap:wrap; margin-top:8px;"
        >
          <div class="badge" v-if="damageFn(m)?.flatDamage != null">
            <span class="badge__label">E[Dmg]</span>
            <span class="badge__value" :style="{ color: color }">
              {{ (damageFn(m)?.flatDamage as number).toFixed(2) }}
            </span>
          </div>
          <div class="badge" v-if="damageFn(m)?.pct != null">
            <span class="badge__label">% HP</span>
            <span class="badge__value" :style="{ color: color }">
              {{ ((damageFn(m)?.pct as number) * 100).toFixed(1) }}%
            </span>
          </div>
          <div class="badge" v-if="damageFn(m)?.value != null">
            <span class="badge__label">Wartość</span>
            <span class="badge__value" :style="{ color: color }">
              {{ Math.round(damageFn(m)?.value as number) }}
            </span>
          </div>
        </div>
      </div>
    </div>

    <div v-else class="muted mono">brak danych</div>
</template>