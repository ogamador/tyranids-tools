<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useGamesStore } from '../stores/games'
import { findUnitNode, extractUnitDetails } from '../lib/roster'
import type { WeaponProfile, UnitDetails, ModelVariant } from '../lib/types'
import { WEAPON_SPEC_ICONS } from '../lib/icons'
import { normalizeHex } from '../lib/colors'
import UnitStatsPanel from '../components/UnitStatsPanel.vue'

/* Route & stores */
const route = useRoute()
const router = useRouter()
const games = useGamesStore()

const gameId = String(route.params.id)
const side = (route.params.side as 'a' | 'b')
const unitName = String(route.params.unit)
const weaponId = String(route.params.weaponId)

const game = computed(() => games.byId[gameId])
const rosterA = computed(() => game.value?.rosters?.['a'])
const rosterB = computed(() => game.value?.rosters?.['b'])
const myRoster = computed(() => game.value?.rosters?.[side])
const foeSide = computed(() => side === 'a' ? 'b' : 'a')
const foeRoster = computed(() => game.value?.rosters?.[foeSide.value])

/* Motyw (kolor + ikona) */
const metaKey = `${side}_${unitName}`
const color = computed(() => normalizeHex(game.value?.unitsMeta?.[metaKey]?.color))
const icon = computed(() => game.value?.unitsMeta?.[metaKey]?.icon || '🐛')

/* Dane jednostki i wybór profilu */
const unitNode = computed(() => findUnitNode(myRoster.value, unitName))
const unitDetail = computed<UnitDetails>(() => unitNode.value ? extractUnitDetails(unitNode.value) : { stats: null, weapons: [], rules: [], abilities: [], keywords: [], models: [] })

/* Znajdź profil i jego liczebność (ile modeli używa tego profilu) */
type AggWeapon = { profile: WeaponProfile; count: number }
function weaponSig(w: WeaponProfile): string {
    return [
        w.id || '',
        w.name, w.kind, w.Range, w.A, w.BS, w.WS, w.S, w.AP, w.D,
        (w.Keywords || '').replace(/\s+/g, ' ').toLowerCase()
    ].join('|')
}
const selectedAgg = computed<AggWeapon | null>(() => {
    // policz agregację jak w UnitDetail (sumuj po models; jeśli brak models -> global)
    const map = new Map<string, AggWeapon>()
    if (unitDetail.value.models.length > 0) {
        for (const m of unitDetail.value.models) {
            for (const w of (m.weapons || [])) {
                const sig = weaponSig(w)
                const prev = map.get(sig)
                const cnt = m.count || 0
                if (prev) prev.count += cnt
                else map.set(sig, { profile: w, count: cnt })
            }
        }
    } else {
        for (const w of unitDetail.value.weapons) {
            const sig = weaponSig(w)
            const prev = map.get(sig)
            if (prev) prev.count += 1
            else map.set(sig, { profile: w, count: 1 })
        }
    }
    // wybór po id albo po nazwie
    for (const aw of map.values()) {
        if ((aw.profile.id && aw.profile.id === weaponId) || encodeURIComponent(aw.profile.name) === weaponId) {
            return aw
        }
    }
    // fallback: pierwszy
    return map.values().next().value || null
})

/* --------- Matematyka bez zasad specjalnych --------- */

function toInt(s?: string | null): number | null {
    if (!s) return null
    const m = String(s).match(/-?\d+/)
    return m ? parseInt(m[0], 10) : null
}
function parseRoll(s?: string | null): number | null {
    // "3+" -> 3
    if (!s) return null
    const m = String(s).match(/(\d)\+/)
    return m ? parseInt(m[1], 10) : null
}
function probOnD6(req: number | null): number {
    if (!req) return 0
    if (req <= 1) return 1
    if (req >= 7) return 0
    return (7 - req) / 6
}
function expectedDice(expr?: string | null): number {
    if (!expr) return 0
    const e = String(expr).trim().toUpperCase()
    // Obsługa prostych form: D3, D6, 2D6, D6+3, D6+D3, 2D3+1 itd.
    // Rozbijamy po '+'
    const parts = e.split('+').map(p => p.trim())
    let total = 0
    for (const p of parts) {
        const m = p.match(/^(\d*)D(\d+)$/) // np. 2D6
        if (m) {
            const n = m[1] ? parseInt(m[1], 10) : 1
            const die = parseInt(m[2], 10)
            total += n * (die + 1) / 2
            continue
        }
        const m2 = p.match(/^(\d+)$/)
        if (m2) { total += parseInt(m2[1], 10); continue }
        if (p === 'D3') { total += 2; continue }
        if (p === 'D6') { total += 3.5; continue }
        // fallback: spróbuj liczbę
        const num = Number(p); if (!Number.isNaN(num)) total += num
    }
    return total
}
function woundReq(strength: number, toughness: number): number {
    // Tabela 10e:
    // S >= 2T -> 2+, S > T -> 3+, S==T ->4+, S < T ->5+, S*2 <= T -> 6+
    if (strength >= 2 * toughness) return 2
    if (strength > toughness) return 3
    if (strength === toughness) return 4
    if (strength * 2 <= toughness) return 6
    return 5
}

/* Cel: lista jednostek przeciwnika */
function listOpponentUnits(): { name: string; details: UnitDetails }[] {
    const out: { name: string; details: UnitDetails }[] = []
    const sels = foeRoster.value?.roster?.forces?.[0]?.selections || []
    for (const s of sels) {
        if (s?.type === 'unit' || s?.type === 'model') {
            const name = s?.name
            if (!name) continue
            const det = extractUnitDetails(s)
            out.push({ name, details: det })
        }
    }
    return out
}
const targets = computed(() => listOpponentUnits())

/* Punkty jednostki (jeśli masz je w store; inaczej zostaw null) */
function unitPointsByName(sideKey: 'a' | 'b', unitName: string): number | null {
    const g: any = games.byId[gameId]  // 🔧 typujemy luźno jako any
    const list = g?.units?.[sideKey] || []
    const hit = list.find(
        (u: any) => u?.unit === unitName || u?.display_name === unitName
    )
    return typeof hit?.points === 'number' ? hit.points : null
}


/* Oblicz E[obrażenia] dla targetu */
function expectedDamageAgainst(target: { details: UnitDetails, name: string }, aw: AggWeapon) {
    const w = aw.profile
    const count = Math.max(1, aw.count || 1)

    // Ataki, trafienia
    const A = expectedDice(w.A || '1') * count

    // Hit roll:
    let hitReq: number | null = null
    if (w.BS && w.kind !== 'Melee') hitReq = parseRoll(w.BS)
    else if (w.WS && w.kind === 'Melee') hitReq = parseRoll(w.WS)
    else if (String(w.Range || '').toLowerCase() === 'melee' && w.WS) hitReq = parseRoll(w.WS)
    else if (w.BS === 'N/A') hitReq = 2 // potraktuj jako auto-hit ~ 2+ (p=1), bo brak rzutów
    const pHit = (w.BS === 'N/A') ? 1 : probOnD6(hitReq)

    // Wound roll:
    const S = toInt(w.S) || 0
    const T = toInt(target.details.stats?.T || null) || 0
    const reqW = (S && T) ? woundReq(S, T) : 4
    const pWound = probOnD6(reqW)

    // Save (AP modyfikuje SV)
    const baseSV = parseRoll(target.details.stats?.SV || null) // np. "3+"
    const ap = toInt(w.AP) || 0 // w AP mamy np. -1, -2 – toInt zwróci -1
    // modyfikacja: 3+ z AP-2 -> 5+ (czyli base - ap)
    const modSV = (baseSV ? Math.max(2, baseSV - ap) : null)
    const pSave = probOnD6(modSV) // szansa UDANEGO sejwa
    const pFail = 1 - pSave

    // Damage:
    const D = expectedDice(w.D || '1')

    // E[unsaved] = A * pHit * pWound * pFail
    const expectedUnsaved = A * pHit * pWound * pFail
    const flatDamage = expectedUnsaved * D

    // Procent zdrowia jednostki i wartość punktowa ataku
    const modelW = Number(target.details.stats?.W || 0) || 0
    let modelsCount = 1
    if (target.details.models?.length) {
        modelsCount = target.details.models.reduce((s, m) => s + (m.count || 0), 0) || 1
    }
    const totalWounds = modelW * modelsCount || modelW || 1
    const dmgPct = Math.min(1, flatDamage / totalWounds)

    const pts = unitPointsByName(foeSide.value as 'a' | 'b', target.name)
    const valueScore = (pts != null) ? Math.round(dmgPct * pts) : null

    return {
        A, pHit, pWound, pFail, D,
        flatDamage,
        dmgPct,
        valueScore,
        totalWounds,
        modelW, modelsCount,
        S, T, baseSV, ap, modSV
    }
}

// pomocnicze: licz oczekiwane obrażenia, ale licząc %HP względem W * count wariantu
function damageForVariant(targetDetail: UnitDetails, aw: { profile: any; count: number }, variant: ModelVariant) {
    const base = expectedDamageAgainst({ details: targetDetail, name: '' }, aw)
    const wPerModel = Number(variant.stats?.W || targetDetail.stats?.W || 0) || 0
    const totalW = Math.max(1, wPerModel * Math.max(1, variant.count || 1))
    const pct = Math.min(1, base.flatDamage / totalW)
    // jeśli chcesz punktową wartość per wariant – użyj tych samych „pts” co dla całej jednostki
    const unitPts = unitPointsByName(foeSide.value as 'a' | 'b', '') // <- tu wstaw właściwą nazwę/cel jeśli masz dostęp
    const value = (unitPts != null) ? pct * unitPts : undefined
    return { flatDamage: base.flatDamage, pct, value }
}


/* Formatery */
const pct = (x: number) => (x * 100).toFixed(1) + '%'
const mono = (x: number) => Number.isFinite(x) ? x.toFixed(2) : '-'
</script>

<template>
    <main v-if="game && selectedAgg" class="container stack">
        <!-- Pasek podsumowania -->
        <header class="card" :style="{ borderColor: color }">
            <div class="row" style="justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
                <div class="row" style="gap:10px; align-items:center; min-width:280px;">
                    <div class="btn btn--sm" :style="{ background: color, color: '#0b0d10', fontSize: '18px' }">{{ icon
                        }}
                    </div>
                    <div>
                        <div class="h1" style="margin:0">{{ unitName }}</div>
                        <div class="muted mono">{{ selectedAgg.profile.name }} <span class="muted">({{
                            selectedAgg.profile.kind }})</span></div>
                    </div>
                </div>

                <div class="weapon-specs inline" style="flex:1; justify-content:flex-end;">
                    <!-- ×count → A → (BS/WS) → S → AP → D → Range (jeśli nie Melee) -->
                    <div class="badge">
                        <span class="badge__label">×</span>
                        <span class="badge__value" :style="{ color: color }">{{ Math.max(1, selectedAgg.count) }}</span>
                    </div>
                    <div class="badge" v-if="selectedAgg.profile.A">
                        <span class="badge__icon">{{ WEAPON_SPEC_ICONS.A }}</span>
                        <span class="badge__label">A</span>
                        <span class="badge__value" :style="{ color: color }">{{ selectedAgg.profile.A }}</span>
                    </div>
                    <div class="badge"
                        v-if="selectedAgg.profile.kind === 'Melee' ? selectedAgg.profile.WS : selectedAgg.profile.BS">
                        <span class="badge__icon">{{ selectedAgg.profile.kind === 'Melee' ? WEAPON_SPEC_ICONS.WS :
                            WEAPON_SPEC_ICONS.BS }}</span>
                        <span class="badge__label">{{ selectedAgg.profile.kind === 'Melee' ? 'WS' : 'BS' }}</span>
                        <span class="badge__value" :style="{ color: color }">{{ selectedAgg.profile.kind === 'Melee' ?
                            selectedAgg.profile.WS : selectedAgg.profile.BS }}</span>
                    </div>
                    <div class="badge" v-if="selectedAgg.profile.S">
                        <span class="badge__icon">{{ WEAPON_SPEC_ICONS.S }}</span>
                        <span class="badge__label">S</span>
                        <span class="badge__value" :style="{ color: color }">{{ selectedAgg.profile.S }}</span>
                    </div>
                    <div class="badge" v-if="selectedAgg.profile.AP">
                        <span class="badge__icon">{{ WEAPON_SPEC_ICONS.AP }}</span>
                        <span class="badge__label">AP</span>
                        <span class="badge__value" :style="{ color: color }">{{ selectedAgg.profile.AP }}</span>
                    </div>
                    <div class="badge" v-if="selectedAgg.profile.D">
                        <span class="badge__icon">{{ WEAPON_SPEC_ICONS.D }}</span>
                        <span class="badge__label">D</span>
                        <span class="badge__value" :style="{ color: color }">{{ selectedAgg.profile.D }}</span>
                    </div>
                    <div class="badge"
                        v-if="selectedAgg.profile.Range && String(selectedAgg.profile.Range).toLowerCase() !== 'melee'">
                        <span class="badge__icon">{{ WEAPON_SPEC_ICONS.Range }}</span>
                        <span class="badge__label">Range</span>
                        <span class="badge__value" :style="{ color: color }">{{ selectedAgg.profile.Range }}</span>
                    </div>
                </div>

                <router-link class="btn" :to="{ name: 'unit', params: { id: gameId, side, unit: unitName } }">←
                    Wróć</router-link>
            </div>
        </header>

        <!-- Lista celów -->
        <section class="card">
            <h2 class="h2" :style="{ color: color }">Cele ({{ foeSide.toUpperCase() }})</h2>

            <div v-if="!targets.length" class="muted mono">brak jednostek przeciwnika</div>

            <div class="grid" style="grid-template-columns: repeat(auto-fill, minmax(320px,1fr)); gap:12px;">
                <div v-for="t in targets" :key="t.name" class="card card--soft">
                    <div class="row" style="justify-content:space-between; align-items:center;">
                        <div class="mono"><strong>{{ t.name }}</strong></div>
                        <UnitStatsPanel :color="color" :stats="t.details.stats"
                            :models="t.details.models" :hideWhenSingle="false"
                            :damageFn="(m) => selectedAgg ? damageForVariant(t.details, selectedAgg, m) : null" />
                    </div>

                    <div class="separator"></div>

                    <template v-if="selectedAgg">
                        <div class="row" style="gap:8px; flex-wrap:wrap;">
                            <div class="row" style="gap:8px; flex-wrap:wrap;">
                                <div class="badge">
                                    <span class="badge__label">E[Dmg]</span>
                                    <span class="badge__value" :style="{ color: color }">
                                        {{ mono(expectedDamageAgainst(t, selectedAgg).flatDamage) }}
                                    </span>
                                </div>
                                <div class="badge">
                                    <span class="badge__label">% HP</span>
                                    <span class="badge__value" :style="{ color: color }">
                                        {{ pct(expectedDamageAgainst(t, selectedAgg).dmgPct) }}
                                    </span>
                                </div>
                                <div class="badge">
                                    <span class="badge__label">Wartość</span>
                                    <span class="badge__value" :style="{ color: color }">
                                        {{ expectedDamageAgainst(t, selectedAgg).valueScore ?? '—' }}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div class="muted mono" style="margin-top:6px; font-size:12px;">
                            A={{ mono(expectedDamageAgainst(t, selectedAgg).A) }},
                            p(Hit)={{ mono(expectedDamageAgainst(t, selectedAgg).pHit) }},
                            p(Wnd)={{ mono(expectedDamageAgainst(t, selectedAgg).pWound) }},
                            p(FailSV)={{ mono(expectedDamageAgainst(t, selectedAgg).pFail) }},
                            D={{ mono(expectedDamageAgainst(t, selectedAgg).D) }}
                        </div>
                    </template>
                </div>
            </div>
        </section>
    </main>
</template>