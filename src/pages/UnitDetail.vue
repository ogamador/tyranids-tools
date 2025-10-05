<script setup lang="ts">
import { findUnitNode, extractUnitDetails } from '../lib/roster'
import type { WeaponProfile } from '../lib/types'
import { ruleItems, abilityItems, weaponKeywordItems } from '../lib/rules'
import { STAT_ICONS, WEAPON_SPEC_ICONS } from '../lib/icons'
import { normalizeHex } from '../lib/colors'
import type { UnitDetails } from '../lib/types'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useGamesStore } from '../stores/games'
import InfoChips from '../components/InfoChips.vue'

const route = useRoute()
const router = useRouter()
const games = useGamesStore()

const gameId = String(route.params.id)
const side = (route.params.side as 'a' | 'b')
const unitName = String(route.params.unit)

const game = computed(() => games.byId[gameId])
if (!game.value) router.replace({ name: 'games' })

/* motyw (kolor + ikona) */
const metaKey = `${side}_${unitName}`
const color = computed(() => normalizeHex(game.value?.unitsMeta?.[metaKey]?.color))
const icon = computed(() => game.value?.unitsMeta?.[metaKey]?.icon || '🐛')
// script setup
const weaponKeys = ['Range', 'A', 'BS', 'WS', 'S', 'AP', 'D'] as const
type WeaponKey = typeof weaponKeys[number]

function weaponSpecs(w: WeaponProfile) {
    return weaponKeys
        .map((k) => {
            const raw = w[k] as unknown as string | undefined
            const val = raw && String(raw).trim()
            return val ? { key: k, label: k, value: val, icon: WEAPON_SPEC_ICONS[k] || '⬤' } : null
        })
        .filter(Boolean) as Array<{ key: WeaponKey; label: string; value: string; icon: string }>
}

/* roster i frakcja */
const roster = computed(() => game.value?.rosters?.[side])
const faction = computed(() => roster.value?.roster?.forces?.[0]?.catalogueName || (side === 'a' ? 'Frakcja A' : 'Frakcja B'))

const node = computed(() => findUnitNode(roster.value, unitName))
const details = computed<UnitDetails>(() => node.value ? extractUnitDetails(node.value) : { stats: null, weapons: [], rules: [], abilities: [], keywords: [] })

function statBadge(label: string, value?: string | null) {
    return { icon: STAT_ICONS[label] || '⬤', label, value: value ?? '-' }
}
</script>

<template>
    <main v-if="game" class="container stack">
        <!-- Nagłówek: lewo (ikona, nazwa, frakcja), środek (staty), prawo (wróć) -->
        <header class="card" :style="{ borderColor: color }">
            <div class="row" style="justify-content:space-between; align-items:center; gap:16px;">
                <!-- Lewo -->
                <div class="row" style="gap:12px; align-items:center; min-width: 280px;">
                    <div class="btn btn--sm" :style="{ background: color, color: '#0b0d10', fontSize: '18px' }">{{ icon
                        }}</div>
                    <div>
                        <div class="h1" style="margin:0">{{ unitName }}</div>
                        <div class="muted mono">{{ faction }}</div>
                    </div>
                </div>

                <!-- Środek: „kokpit” statystyk (badges) -->
                <div class="badges" style="flex:1;">
                    <div class="badge" v-for="b in [
                        statBadge('M', details.stats?.M),
                        statBadge('T', details.stats?.T),
                        statBadge('SV', details.stats?.SV),
                        statBadge('W', details.stats?.W),
                        statBadge('LD', details.stats?.LD),
                        statBadge('OC', details.stats?.OC),
                    ]" :key="b.label">
                        <span class="badge__icon">{{ b.icon }}</span>
                        <span class="badge__label">{{ b.label }}</span>
                        <span class="badge__value" :style="{ color }">{{ b.value }}</span>
                    </div>
                </div>

                <!-- Prawo -->
                <router-link class="btn" :to="{ name: 'game', params: { id: gameId } }">← Wróć</router-link>
            </div>
        </header>

        <!-- Profile broni (z chipami zasad) -->
        <section class="card">
            <h2 class="h2" :style="{ color: color }">Profile broni</h2>

            <div v-if="!details.weapons.length" class="muted mono">brak profili</div>

            <div v-for="w in details.weapons" :key="w.name" class="card card--soft weapon-card">
                <!-- nagłówek -->
                <div class="weapon-head">
                    <div class="mono" style="font-size:15px;">
                        <strong>{{ w.name }}</strong>
                        <span class="muted"> ({{ w.kind }})</span>
                    </div>
                    <div v-if="w.Keywords" class="chips dense">
                        <span class="chip">{{ w.Keywords }}</span>
                    </div>
                </div>

                <!-- specs (ikonki + wartości, bez v-if na elemencie z v-for) -->
                <div class="weapon-specs">
                    <div class="badge" v-for="s in weaponSpecs(w)" :key="s.key">
                        <span class="badge__icon">{{ s.icon }}</span>
                        <span class="badge__label">{{ s.label }}</span>
                        <span class="badge__value" :style="{ color: color }">{{ s.value }}</span>
                    </div>
                </div>

                <div class="sep-compact"></div>

                <!-- Lokalne rules przy broni (opcjonalnie) -->
                <InfoChips v-if="w.rules && Object.keys(w.rules).length"
                    :items="Object.entries(w.rules as Record<string, string>).map(([name, text]) => ({ name, text: String(text) }))"
                    :color="color" title="Weapon Rules" />
            </div>
        </section>

        <!-- Abilities / Rules / Keywords -->
        <section class="grid cols-2 section-compact">
            <div class="card card--soft">
                <InfoChips :items="abilityItems(details.abilities)" :color="color" title="Abilities" />
            </div>

            <div class="card card--soft">
                <InfoChips :items="ruleItems(details.rules)" :color="color" title="Rules" />
            </div>

            <div class="card" style="grid-column: 1 / -1;">
                <InfoChips :items="details.keywords.map(k => ({ name: k }))" :color="color" title="Keywords" />
            </div>
        </section>
    </main>
</template>