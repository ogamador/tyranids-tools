import { defineStore } from 'pinia'

export type Side = 'a' | 'b'
export type RosterJson = unknown // na razie dowolny JSON

export interface Game {
  id: string
  name: string
  createdAt: string
  rosters: { a?: RosterJson; b?: RosterJson }
}

const LS_KEY = 'tt_games_v1'

function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
}

function loadFromLS(): Record<string, Game> {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function saveToLS(obj: Record<string, Game>) {
  localStorage.setItem(LS_KEY, JSON.stringify(obj))
}

export const useGamesStore = defineStore('games', {
  state: () => ({
    byId: loadFromLS() as Record<string, Game>,
  }),
  getters: {
    list: (s) =>
      Object.values(s.byId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  },
  actions: {
    createGame(name: string) {
      const id = uid()
      const game: Game = {
        id,
        name: name?.trim() || `Game ${new Date().toLocaleString()}`,
        createdAt: new Date().toISOString(),
        rosters: {},
      }
      this.byId[id] = game
      saveToLS(this.byId)
      return id
    },
    removeGame(id: string) {
      delete this.byId[id]
      saveToLS(this.byId)
    },
    setRoster(id: string, side: Side, data: RosterJson) {
      const g = this.byId[id]
      if (!g) throw new Error('Game not found')
      g.rosters[side] = data
      saveToLS(this.byId)
    },
  },
})
