import type { Rule, WeaponProfile } from './types'

/** Dopasuj opis keywordu: najpierw reguły lokalne broni, potem unit rules, a na końcu „bazowy” wariant. */
export function ruleTextForKeyword(
  weapon: WeaponProfile | any,
  name: string,
  unitRules: Rule[]
): string | undefined {
  if (weapon?.rules?.[name]) return weapon.rules[name]
  const full = unitRules.find(r => r.name === name)
  if (full) return full.text
  const base = name.replace(/\s+\S+$/, '')
  if (base !== name) {
    if (weapon?.rules?.[base]) return weapon.rules[base]
    const baseHit = unitRules.find(r => r.name === base)
    if (baseHit) return baseHit.text
  }
  return undefined
}

/** Rozbij CSV keywordów broni na listę obiektów. */
export function weaponKeywordItems(w: WeaponProfile | any): { name: string }[] {
  const list = String(w?.Keywords || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean)
  return list.map(name => ({ name }))
}

/** Mapery do InfoChips. */
export const ruleItems = (unitRules: Rule[]) =>
  unitRules.map(r => ({ name: r.name, text: r.text }))

export const abilityItems = (abilities: { name: string; text: string }[]) =>
  abilities.map(a => ({ name: a.name || 'Ability', text: a.text }))
