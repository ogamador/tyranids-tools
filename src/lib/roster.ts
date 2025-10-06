import type { UnitDetails, UnitStats, WeaponProfile, Rule, Ability, ModelVariant } from './types'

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

function weaponSig(w: WeaponProfile): string {
  // podpis profilu broni do deduplikacji
  return [
    w.name, w.kind, w.Range, w.A, w.BS, w.WS, w.S, w.AP, w.D,
    (w.Keywords || '').replace(/\s+/g,' ')
  ].join('|').toLowerCase()
}

function dedupeWeapons(list: WeaponProfile[]): WeaponProfile[] {
  const seen = new Set<string>()
  const out: WeaponProfile[] = []
  for (const w of list) {
    const sig = weaponSig(w)
    if (!seen.has(sig)) { seen.add(sig); out.push(w) }
  }
  return out
}

function extractWeaponProfilesFromNode(n: any): WeaponProfile[] {
  const profs = Array.isArray(n?.profiles) ? n.profiles : []
  const localRules = Array.isArray(n?.rules) ? n.rules : []
  const rulesMap: Record<string, string> = {}
  for (const r of localRules) {
    const name = r?.name; if (!name) continue
    const txt = ruleText(r); if (txt) rulesMap[name] = txt
  }
  const out: WeaponProfile[] = []
  for (const p of profs) {
    const t = String(p?.typeName || '')
    const isWeapon = t.includes('Weapon') || t === 'Melee Weapons' || t === 'Ranged Weapons'
    if (!isWeapon) continue
    const ch = characteristicsMap(p?.characteristics || [])
    out.push({
      id: p?.id,
      name: p?.name,
      kind: t.includes('Melee') ? 'Melee' : (t.includes('Ranged') ? 'Ranged' : 'Weapon'),
      Range: ch['Range'], A: ch['A'], BS: ch['BS'], WS: ch['WS'], S: ch['S'], AP: ch['AP'], D: ch['D'],
      Keywords: ch['Keywords'],
      rules: { ...rulesMap },
    })
  }
  return out
}

function extractStatsProfileFromNode(n: any): UnitStats | null {
  const profs = Array.isArray(n?.profiles) ? n.profiles : []
  const candidates: UnitStats[] = []
  for (const p of profs) {
    const t = String(p?.typeName || '')
    const ch = characteristicsMap(p?.characteristics || [])
    const hasStat = ['M','T','SV','W','LD','OC'].some(k => ch[k])
    if (hasStat || ['Unit','Model','Unit Stats','Unit Statline'].includes(t)) {
      candidates.push({
        name: p?.name ?? null,
        M: ch['M'] ?? null, T: ch['T'] ?? null, SV: ch['SV'] ?? null,
        W: ch['W'] ?? null, LD: ch['LD'] ?? null, OC: ch['OC'] ?? null,
      })
    }
  }
  if (!candidates.length) return null
  // najlepsza linia
  return candidates.sort((a,b)=>{
    const keys = ['M','T','SV','W','LD','OC'] as const
    const fa = keys.filter(k=>a[k]).length
    const fb = keys.filter(k=>b[k]).length
    const bonusA = ['unit','model'].includes((a.name||'').toLowerCase()) ? 2 : 0
    const bonusB = ['unit','model'].includes((b.name||'').toLowerCase()) ? 2 : 0
    return (fb+bonusB) - (fa+bonusA)
  })[0]
}

function extractModelVariants(unitNode: any): ModelVariant[] {
  const arr: ModelVariant[] = []
  const selections = Array.isArray(unitNode?.selections) ? unitNode.selections : []
  for (const sel of selections) {
    if (sel?.type !== 'model') continue
    const count = Number(sel?.number ?? 1)
    const name = sel?.name || 'Model'
    // staty modelu
    const stats = extractStatsProfileFromNode(sel)
    // bronie modelu: bezpośrednio w dzieciach modelu (selections: upgrades/wargear)
    let weapons: WeaponProfile[] = []
    const childSels = Array.isArray(sel?.selections) ? sel.selections : []
    for (const c of childSels) weapons = weapons.concat(extractWeaponProfilesFromNode(c))
    // czasem bronie wiszą też „tuż obok” (gdy nie ma zagnieżdżonych selections)
    weapons = weapons.concat(extractWeaponProfilesFromNode(sel))
    arr.push({ name, count, stats, weapons: dedupeWeapons(weapons) })
  }
  return arr
}

export function extractUnitDetails(node: any): UnitDetails {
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

  // zbierz reguły i abilities z całego poddrzewa
  (function walk(n: any) {
    if (!n) return
    if (Array.isArray(n)) { n.forEach(walk); return }
    if (typeof n !== 'object') return
    const localRules = Array.isArray(n.rules) ? n.rules : []
    pushRules(localRules)
    const profs = Array.isArray(n.profiles) ? n.profiles : []
    for (const p of profs) {
      const t = String(p?.typeName || '')
      const ch = characteristicsMap(p?.characteristics || [])
      if (/abilities?/i.test(t)) {
        const text = (ch['Description'] ?? ch['Abilities'] ?? ch[''] ?? '').trim()
        const name = p?.name || 'Ability'
        if (name || text) abilitiesArr.push({ name, text })
      }
    }
    for (const v of Object.values(n)) walk(v)
  })(node)

  // modele
  const models = extractModelVariants(node)

  // globalne staty – jeśli nie ma modeli, albo dla legacy – wyciągnij z samego node’a
  let globalStats = extractStatsProfileFromNode(node)

  // bronie globalne: z węzła oraz z dzieci (używane jako „zestaw ogólny” i fallback)
  let allWeapons: WeaponProfile[] = extractWeaponProfilesFromNode(node)
  const sels = Array.isArray(node?.selections) ? node.selections : []
  for (const s of sels) allWeapons = allWeapons.concat(extractWeaponProfilesFromNode(s))
  allWeapons = dedupeWeapons(allWeapons)

  return {
    stats: globalStats,
    weapons: allWeapons,
    rules: Object.entries(rulesUnitMap).map(([name, text]) => ({ name, text })),
    abilities: abilitiesArr,
    keywords,
    models,
  }
}