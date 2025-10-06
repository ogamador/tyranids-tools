export type Side = 'a' | 'b'

export type Ability = { name: string; text: string }
export type Rule = { name: string; text: string }

export type WeaponProfile = {
  id?: string
  name: string
  kind: 'Melee' | 'Ranged' | 'Weapon'
  Range?: string
  A?: string
  BS?: string
  WS?: string
  S?: string
  AP?: string
  D?: string
  Keywords?: string
  rules?: Record<string, string>
}

export type UnitStats = {
  name?: string | null
  M?: string | null
  T?: string | null
  SV?: string | null
  W?: string | null
  LD?: string | null
  OC?: string | null
}

export type ModelVariant = {
  name: string
  count: number
  stats: UnitStats | null
  weapons: WeaponProfile[]
}

export type UnitDetails = {
  stats: UnitStats | null
  weapons: WeaponProfile[]
  rules: Rule[]
  abilities: Ability[]
  keywords: string[]
  models: ModelVariant[]
}