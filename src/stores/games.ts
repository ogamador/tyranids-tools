import { defineStore } from 'pinia'
import { MONSTER_ICONS } from '../lib/icons'
import { paletteColor } from '../lib/colors'

export type Side = 'a' | 'b'
export type RosterJson = any

export interface UnitMeta {
    color: string
    icon: string
}
export interface Game {
    id: string
    name: string
    createdAt: string
    rosters: { a?: RosterJson; b?: RosterJson }
    unitsMeta: Record<string, UnitMeta> // ← bez ?
}

const LS_KEY = 'tt_games_v1'

function uid() {
    return Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
}
function loadFromLS(): Record<string, Game> {
    try { return JSON.parse(localStorage.getItem(LS_KEY) || '{}') || {} } catch { return {} }
}
function saveToLS(obj: Record<string, Game>) {
    localStorage.setItem(LS_KEY, JSON.stringify(obj))
}

/* --- generatory --- */
function randomColor() {
  return paletteColor(Math.floor(Math.random() * 1000))
}

function randomIcon() { return MONSTER_ICONS[Math.floor(Math.random() * MONSTER_ICONS.length)] }

export const useGamesStore = defineStore('games', {
    state: () => ({ byId: loadFromLS() as Record<string, Game> }),
    getters: {
        list: (s) => Object.values(s.byId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    },
    actions: {
        createGame(name: string, rosters?: { a?: RosterJson; b?: RosterJson }) {
            const id = uid()
            const game: Game = {
                id,
                name: name?.trim() || `Game ${new Date().toLocaleString()}`,
                createdAt: new Date().toISOString(),
                rosters: rosters || {},
                unitsMeta: {},
            }

            // jeśli mamy roster - przypisz losowe kolory / ikony jednostkom
            const sides: Side[] = ['a', 'b']
            for (const side of sides) {
                const r = rosters?.[side]
                const selections = r?.roster?.forces?.[0]?.selections || []
                for (const s of selections) {
                    if (!s?.name) continue
                    const key = `${side}_${s.name}`
                    game.unitsMeta![key] = { color: randomColor(), icon: randomIcon() }
                }
            }

            this.byId[id] = game
            saveToLS(this.byId)
            return id
        },
        setUnitMeta(gameId: string, key: string, meta: Partial<UnitMeta>) {
            const g = this.byId[gameId]
            if (!g) return

            // jeśli ktoś wywoła dla nowego klucza, daj sensowne domyślne
            const current: UnitMeta = g.unitsMeta[key] ?? { color: randomColor(), icon: randomIcon() }

            // zbuduj PEŁNY obiekt UnitMeta
            const next: UnitMeta = {
                color: meta.color ?? current.color,
                icon: meta.icon ?? current.icon,
            }

            g.unitsMeta[key] = next
            saveToLS(this.byId)
        },
        removeGame(id: string) { delete this.byId[id]; saveToLS(this.byId) },
    },
})