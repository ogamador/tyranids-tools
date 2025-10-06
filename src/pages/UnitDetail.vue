<script setup lang="ts">
import { ruleItems, abilityItems } from '../lib/rules'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useGamesStore } from '../stores/games'
import { findUnitNode, extractUnitDetails } from '../lib/roster'
import type { WeaponProfile, UnitDetails } from '../lib/types'
import { WEAPON_SPEC_ICONS } from '../lib/icons'
import { normalizeHex } from '../lib/colors'
import InfoChips from '../components/InfoChips.vue'
import UnitStatsPanel from '../components/UnitStatsPanel.vue'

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

/* roster i frakcja */
const roster = computed(() => game.value?.rosters?.[side])
const faction = computed(() => roster.value?.roster?.forces?.[0]?.catalogueName || (side === 'a' ? 'Frakcja A' : 'Frakcja B'))

const node = computed(() => findUnitNode(roster.value, unitName))
const details = computed<UnitDetails>(() =>
    node.value ? extractUnitDetails(node.value)
        : { stats: null, weapons: [], rules: [], abilities: [], keywords: [], models: [] }
)

// ── Jedno-modelowa jednostka? (gdy parser nie zwróci modeli, traktujemy jako 1×)
const totalModels = computed(() =>
    details.value.models.reduce((sum, m) => sum + (m.count || 0), 0)
)
const singleModelUnit = computed(() =>
    details.value.models.length === 0 ||
    (details.value.models.length === 1 && totalModels.value === 1)
)

type SpecRow = { key: string; label: string; value: string; icon?: string }

function weaponSpecsLine(w: WeaponProfile, count: number): SpecRow[] {
    const out: SpecRow[] = []

    // ×N przed A (ilość modeli używających tego profilu)
    if (count > 1) {
        out.push({ key: 'COUNT', label: '×', value: String(count) })
    }

    // A, BS/WS, S, AP, D
    if (w.A) out.push({ key: 'A', label: 'A', value: String(w.A), icon: WEAPON_SPEC_ICONS.A })
    if (w.BS) out.push({ key: 'BS', label: 'BS', value: String(w.BS), icon: WEAPON_SPEC_ICONS.BS })
    if (!w.BS && w.WS) out.push({ key: 'WS', label: 'WS', value: String(w.WS), icon: WEAPON_SPEC_ICONS.WS })
    if (w.S) out.push({ key: 'S', label: 'S', value: String(w.S), icon: WEAPON_SPEC_ICONS.S })
    if (w.AP) out.push({ key: 'AP', label: 'AP', value: String(w.AP), icon: WEAPON_SPEC_ICONS.AP })
    if (w.D) out.push({ key: 'D', label: 'D', value: String(w.D), icon: WEAPON_SPEC_ICONS.D })

    // Range tylko jeśli NIE jest "Melee"
    if (w.Range && String(w.Range).trim().toLowerCase() !== 'melee') {
        out.push({ key: 'Range', label: 'Range', value: String(w.Range), icon: WEAPON_SPEC_ICONS.Range })
    }

    return out
}

// ── Agregacja unikalnych profili broni + LICZEBNOŚĆ
function weaponSig(w: WeaponProfile): string {
    return [
        w.name, w.kind, w.Range, w.A, w.BS, w.WS, w.S, w.AP, w.D,
        (w.Keywords || '').replace(/\s+/g, ' ').toLowerCase()
    ].join('|')
}
type AggWeapon = { profile: WeaponProfile; count: number }

const aggregatedWeapons = computed<AggWeapon[]>(() => {
    const map = new Map<string, AggWeapon>()

    // ŹRÓDŁO: jeśli mamy modele → sumuj po modelach; inaczej fallback do globalnych profili
    if (details.value.models.length > 0) {
        for (const m of details.value.models) {
            const n = m.count || 0
            for (const w of (m.weapons || [])) {
                const sig = weaponSig(w)
                const prev = map.get(sig)
                if (prev) prev.count += n
                else map.set(sig, { profile: w, count: n })
            }
        }
    } else {
        for (const w of details.value.weapons) {
            const sig = weaponSig(w)
            const prev = map.get(sig)
            if (prev) prev.count += 1
            else map.set(sig, { profile: w, count: 1 })
        }
    }

    // Usuń puste/nieistotne (np. gdy count=0 po dziwnych danych)
    return Array.from(map.values()).filter(x => (x.count || 0) > 0)
})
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

                <!-- Środek: staty tylko dla jednostek 1× -->
                <div v-if="singleModelUnit" style="flex:1;">
                    <UnitStatsPanel :color="color" :stats="details.stats" :models="details.models" />
                </div>

                <div v-else style="flex:1;"></div>

                <!-- Prawo -->
                <router-link class="btn" :to="{ name: 'game', params: { id: gameId } }">← Wróć</router-link>
            </div>
        </header>

        <!-- Skład jednostki -->
        <section v-if="!singleModelUnit" class="card">
            <UnitStatsPanel title="Skład jednostki" :color="color" :stats="details.stats" :models="details.models"
                :hideWhenSingle="true" />
        </section>

        <!-- Profile broni (z chipami zasad) -->
        <section class="card">
            <h2 class="h2" :style="{ color: color }">Profile broni</h2>

            <div v-if="!aggregatedWeapons.length" class="muted mono">brak profili</div>

            <div v-else class="stack">
                <div v-for="aw in aggregatedWeapons" :key="aw.profile.name + '|' + (aw.profile.Range || '')"
                    class="card card--soft weapon-card">
                    <!-- nagłówek = jedna linia z możliwością zawinięcia -->
                    <div class="weapon-head"
                        @click="$router.push({ name: 'weapon', params: { id: gameId, side, unit: unitName, weaponId: aw.profile.id || encodeURIComponent(aw.profile.name) } })"
                        style="cursor:pointer;">
                        <!-- nazwa + (kind) -->
                        <div class="weapon-name mono" style="font-size:15px;">
                            <strong>{{ aw.profile.name }}</strong>
                            <span class="muted"> ({{ aw.profile.kind }})</span>
                        </div>

                        <!-- SPECY w tej samej linii; przy braku miejsca łamie się do nowej -->
                        <div class="weapon-specs inline">
                            <div class="badge" v-for="s in weaponSpecsLine(aw.profile, aw.count)" :key="s.key">
                                <span class="badge__icon" v-if="s.icon">{{ s.icon }}</span>
                                <span class="badge__label">{{ s.label }}</span>
                                <span class="badge__value" :style="{ color: color }">{{ s.value }}</span>
                            </div>
                        </div>

                        <!-- opcjonalnie keywords po PRAWEJ (możesz zostawić lub przenieść niżej) -->
                        <div v-if="aw.profile.Keywords" class="chips dense">
                            <span class="chip">{{ aw.profile.Keywords }}</span>
                        </div>
                    </div>

                    <!-- (opcjonalnie) reguły lokalne profilu -->
                    <div v-if="aw.profile.rules && Object.keys(aw.profile.rules).length" class="sep-compact"></div>
                    <InfoChips v-if="aw.profile.rules && Object.keys(aw.profile.rules).length" :items="Object.entries(aw.profile.rules as Record<string, string>)
                        .map(([name, text]) => ({ name, text: String(text) }))" :color="color" title="Weapon Rules"
                        :dense="true" />

                </div>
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