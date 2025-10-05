import type { UnitDetails, UnitStats, WeaponProfile, Rule, Ability } from './types'

export function characteristicsMap(chs: any[]): Record<string, string> {
  const out: Record<string, string> = {}
  for (const ch of (chs || [])) if (ch?.name) out[ch.name] = ch.$text
  return out
}

export function ruleText(r: any): string {
  if (typeof r?.description === 'string' && r.description.trim()) return r.description.trim()
  const m = characteristicsMap(r?.characteristics || [])
  return (m['Description'] ?? m[''] ?? '').trim()
}

export function findUnitNode(json: any, unitName: string) {
  const sels = json?.roster?.forces?.[0]?.selections || []
  for (const s of sels) if ((s?.type === 'unit' || s?.type === 'model') && s?.name === unitName) return s
  return null
}

export function extractUnitDetails(node: any): UnitDetails {
  const statsCandidates: UnitStats[] = []
  const weapons: WeaponProfile[] = []
  const rulesUnitMap: Record<string, string> = {}
  const abilitiesArr: Ability[] = []
  const keywords: string[] = (node?.categories || []).map((c: any) => c?.name).filter(Boolean)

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
      const ch = characteristicsMap(p?.characteristics || [])
      const isWeapon = t.includes('Weapon') || t === 'Melee Weapons' || t === 'Ranged Weapons'
      const hasStat = ['M', 'T', 'SV', 'W', 'LD', 'OC'].some(k => ch[k])

      if (isWeapon) {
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
        statsCandidates.push({
          name,
          M: ch['M'] ?? null, T: ch['T'] ?? null, SV: ch['SV'] ?? null,
          W: ch['W'] ?? null, LD: ch['LD'] ?? null, OC: ch['OC'] ?? null,
        })
      }

      if (/abilities?/i.test(t)) {
        const text = (ch['Description'] ?? ch['Abilities'] ?? ch[''] ?? '').trim()
        if (name || text) abilitiesArr.push({ name: name || 'Ability', text })
      }
    }

    pushRules(localRules)

    for (const v of Object.values(n)) walk(v)
  }

  walk(node)

  const bestStats = statsCandidates.sort((a, b) => {
    const keys = ['M', 'T', 'SV', 'W', 'LD', 'OC'] as const
    const fa = keys.filter(k => a[k]).length
    const fb = keys.filter(k => b[k]).length
    const bonusA = ['unit', 'model'].includes((a.name || '').toLowerCase()) ? 2 : 0
    const bonusB = ['unit', 'model'].includes((b.name || '').toLowerCase()) ? 2 : 0
    return (fb + bonusB) - (fa + bonusA)
  })[0] || null

  const rules: Rule[] = Object.entries(rulesUnitMap).map(([name, text]) => ({ name, text }))

  return { stats: bestStats, weapons, rules, abilities: abilitiesArr, keywords }
}
