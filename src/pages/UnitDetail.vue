<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useGamesStore } from '../stores/games'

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
const color = computed(() => game.value?.unitsMeta?.[metaKey]?.color || '#46e3a1')
const icon = computed(() => game.value?.unitsMeta?.[metaKey]?.icon || '🐛')

/* roster i frakcja */
const roster = computed(() => game.value?.rosters?.[side])
const faction = computed(() => roster.value?.roster?.forces?.[0]?.catalogueName || (side === 'a' ? 'Frakcja A' : 'Frakcja B'))

/* utils */
function characteristicsMap(chs: any[]): Record<string, string> {
    const out: Record<string, string> = {}
    for (const ch of (chs || [])) if (ch?.name) out[ch.name] = ch.$text
    return out
}

function findNode(json: any, name: string) {
    const sels = json?.roster?.forces?.[0]?.selections || []
    for (const s of sels) if ((s?.type === 'unit' || s?.type === 'model') && s?.name === name) return s
    return null
}

/** Extract full details.
 * - stats: best statline (M,T,SV,W,LD,OC)
 * - weapons: each weapon with (Range,A,BS/WS,S,AP,D,Keywords) + rules local to that weapon's node
 * - abilities: string[] (from profiles typeName like 'Abilities' or characteristic named 'Abilities')
 * - rules: unit-level rules in subtree (unique by name)
 * - keywords: from node.categories
 */
function extractDetails(node: any) {
    const statsCandidates: any[] = []
    const weapons: any[] = []
    const rulesUnitMap: Record<string, string> = {}
    const abilitiesArr: { name: string; text: string }[] = []
    const keywords: string[] = (node?.categories || []).map((c: any) => c?.name).filter(Boolean)

    const charMap = (chs: any[]) => {
        const out: Record<string, string> = {}
        for (const ch of (chs || [])) if (ch?.name) out[ch.name] = ch.$text
        return out
    }

    const ruleText = (r: any) => {
        // najpierw 'description', dopiero potem characteristics
        if (typeof r?.description === 'string' && r.description.trim()) return r.description.trim()
        const m = charMap(r?.characteristics || [])
        return (m['Description'] ?? m[''] ?? '').trim()
    }

    function pushRules(arr: any[]) {
        for (const r of (arr || [])) {
            const name = r?.name
            const text = ruleText(r)
            if (name && text && !rulesUnitMap[name]) rulesUnitMap[name] = text
        }
    }

    function walk(n: any) {
        if (!n) return
        if (Array.isArray(n)) { n.forEach(walk); return }
        if (typeof n !== 'object') return

        const profs = Array.isArray(n.profiles) ? n.profiles : []
        const localRules = Array.isArray(n.rules) ? n.rules : []

        for (const p of profs) {
            const t = String(p?.typeName || '')
            const name = p?.name
            const ch = charMap(p?.characteristics || [])
            const isWeapon = t.includes('Weapon') || t === 'Melee Weapons' || t === 'Ranged Weapons'
            const hasStat = ['M', 'T', 'SV', 'W', 'LD', 'OC'].some(k => ch[k])

            if (isWeapon) {
                // reguły „obok” profilu broni
                const localRulesMap: Record<string, string> = {}
                for (const r of localRules) {
                    const rn = r?.name; if (!rn) continue
                    const txt = ruleText(r)
                    if (txt) localRulesMap[rn] = txt
                }
                weapons.push({
                    name,
                    kind: t.includes('Melee') ? 'Melee' : (t.includes('Ranged') ? 'Ranged' : 'Weapon'),
                    Range: ch['Range'], A: ch['A'], BS: ch['BS'], WS: ch['WS'], S: ch['S'], AP: ch['AP'], D: ch['D'],
                    Keywords: ch['Keywords'],
                    rules: localRulesMap,
                })
            } else if (hasStat || ['Unit', 'Model', 'Unit Stats', 'Unit Statline'].includes(t)) {
                statsCandidates.push({ name, ...['M', 'T', 'SV', 'W', 'LD', 'OC'].reduce((o, k) => (o[k] = ch[k] || null, o), {} as any) })
            }

            // Abilities – jak wcześniej, ale czytaj też 'description'
            if (/abilities?/i.test(t)) {
                const text = (ch['Description'] ?? ch['Abilities'] ?? ch[''] ?? '').trim()
                if (name || text) {
                    abilitiesArr.push({ name: name || 'Ability', text })
                }
            }
        }

        // reguły na tym poziomie
        pushRules(localRules)

        // zejście w głąb
        for (const v of Object.values(n)) walk(v)
    }

    walk(node)

    const bestStats = statsCandidates.sort((a, b) => {
        const keys = ['M', 'T', 'SV', 'W', 'LD', 'OC']
        const fa = keys.filter(k => a[k]).length, fb = keys.filter(k => b[k]).length
        const ba = (a.name || '').toLowerCase(), bb = (b.name || '').toLowerCase()
        return (fb + (bb === 'unit' || bb === 'model' ? 2 : 0)) - (fa + (ba === 'unit' || ba === 'model' ? 2 : 0))
    })[0] || null

    return {
        stats: bestStats,
        weapons,
        rules: Object.entries(rulesUnitMap).map(([name, text]) => ({ name, text })),
        abilities: abilitiesArr,
        keywords,
    }
}

const node = computed(() => findNode(roster.value, unitName))
const details = computed(() => node.value ? extractDetails(node.value) : { stats: null, weapons: [], rules: [], abilities: [], keywords: [] })

// Popover/sekcja z opisem reguły
const openedRule = ref<{ weapon: string; rule: string } | null>(null)
function toggleRule(w: string, r: string) {
    if (openedRule.value && openedRule.value.weapon === w && openedRule.value.rule === r) {
        openedRule.value = null
    } else {
        openedRule.value = { weapon: w, rule: r }
    }
}

function ruleTextFor(weapon: any, kw: string, unitRules: { name: string; text: string }[]) {
    // 1) lokalne reguły przy broni
    if (weapon?.rules && weapon.rules[kw]) return weapon.rules[kw]

    // 2) reguły jednostkowe – pełna nazwa
    const hit = unitRules.find(r => r.name === kw)
    if (hit) return hit.text

    // 3) dopasowanie „bazowe” (obcina końcowy token, np. 'Deadly Demise D3' -> 'Deadly Demise')
    const base = kw.replace(/\s+\S+$/, '')
    if (base !== kw) {
        if (weapon?.rules && weapon.rules[base]) return weapon.rules[base]
        const baseHit = unitRules.find(r => r.name === base)
        if (baseHit) return baseHit.text
    }

    return ''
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

                <!-- Środek: „kokpit” statystyk -->
                <div class="row" style="gap:8px; flex:1; justify-content:center; flex-wrap:wrap;">
                    <div class="card card--soft" v-for="(obj, i) in [
                        { label: 'M', val: details.stats?.M || '-', tip: 'Move' },
                        { label: 'T', val: details.stats?.T || '-', tip: 'Toughness' },
                        { label: 'SV', val: details.stats?.SV || '-', tip: 'Save' },
                        { label: 'W', val: details.stats?.W || '-', tip: 'Wounds' },
                        { label: 'LD', val: details.stats?.LD || '-', tip: 'Leadership' },
                        { label: 'OC', val: details.stats?.OC || '-', tip: 'Objective Control' },
                    ]" :key="i"
                        style="padding:8px 10px; min-width:78px; text-align:center; border-color: transparent;">
                        <div class="muted" style="font-size:11px; letter-spacing:.6px;" :title="obj.tip">{{ obj.label }}
                        </div>
                        <div class="mono" :style="{ color: color, fontSize: '16px', fontWeight: 700 }">{{ obj.val }}
                        </div>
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

            <div v-else class="stack">
                <div v-for="w in details.weapons" :key="w.name" class="card card--soft">
                    <div class="row" style="justify-content:space-between; align-items:flex-start;">
                        <div class="mono" style="font-size:15px;">
                            <strong>{{ w.name }}</strong>
                            <span class="muted"> ({{ w.kind }})</span>
                        </div>
                        <div class="mono">
                            <span v-if="w.Range">Rng {{ w.Range }}</span>
                            <span v-if="w.A"> • A {{ w.A }}</span>
                            <span v-if="w.BS"> • BS {{ w.BS }}</span>
                            <span v-if="w.WS"> • WS {{ w.WS }}</span>
                            <span v-if="w.S"> • S {{ w.S }}</span>
                            <span v-if="w.AP"> • AP {{ w.AP }}</span>
                            <span v-if="w.D"> • D {{ w.D }}</span>
                        </div>
                    </div>

                    <!-- Keywords broni: rozbijamy i podpinamy pod reguły jeśli mamy opis -->
                    <div v-if="w.Keywords" class="chips mt-2">
                        <template v-for="kw in String(w.Keywords).split(',').map(k => k.trim()).filter(Boolean)"
                            :key="kw">
                            <button v-if="ruleTextFor(w, kw, details.rules)" class="chip"
                                @click="toggleRule(w.name, kw)"
                                :style="openedRule && openedRule.weapon === w.name && openedRule.rule === kw ? 'outline: 2px solid ' + color : ''">{{
                                kw }}</button>
                            <span v-else class="chip">{{ kw }}</span>
                        </template>
                    </div>

                    <!-- Treść klikniętej reguły (z keywords lub z listy rules) -->
                    <div v-if="openedRule && openedRule.weapon === w.name" class="card mt-2">
                        <div class="mono" style="white-space:pre-wrap;">
                            {{ ruleTextFor(w, openedRule.rule, details.rules) }}
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <!-- Abilities / Rules / Keywords -->
        <section class="grid cols-2">
            <div class="card card--soft">
                <h2 class="h2" :style="{ color: color }">Abilities</h2>
                <div v-if="!details.abilities.length" class="muted mono">brak</div>
                <div v-else class="stack">
                    <div v-for="a in details.abilities" :key="a.name + a.text.slice(0, 10)" class="card">
                        <div class="mono"><strong>{{ a.name }}</strong></div>
                        <div class="separator"></div>
                        <div class="mono" style="white-space:pre-wrap;">{{ a.text }}</div>
                    </div>
                </div>
            </div>

            <div class="card card--soft">
                <h2 class="h2" :style="{ color: color }">Rules</h2>
                <div v-if="!details.rules.length" class="muted mono">brak</div>
                <div v-else class="stack">
                    <div v-for="r in details.rules" :key="r.name" class="card">
                        <div class="mono"><strong>{{ r.name }}</strong></div>
                        <div class="separator"></div>
                        <div class="mono" style="white-space:pre-wrap;">{{ r.text }}</div>
                    </div>
                </div>
            </div>

            <div class="card" style="grid-column: 1 / -1;">
                <h2 class="h2" :style="{ color: color }">Keywords</h2>
                <div v-if="!details.keywords.length" class="muted mono">brak</div>
                <div v-else class="chips">
                    <span v-for="k in details.keywords" :key="k" class="chip">{{ k }}</span>
                </div>
            </div>
        </section>
    </main>
</template>
