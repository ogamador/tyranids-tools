export function normalizeHex(c?: string): string {
  if (!c) return '#46e3a1'
  if (c.startsWith('#')) return c
  // minimalny fallback (jeśli w storage zostało hsl)
  return '#46e3a1'
}

export function paletteColor(i: number): string {
  const palette = [
    // zielenie / turkusy
    '#46e3a1', '#34d399', '#10b981', '#059669', '#16a34a',
    '#5eead4', '#2dd4bf', '#14b8a6', '#0d9488', '#0f766e',
    // błękity / granaty
    '#5bd0ff', '#60a5fa', '#3b82f6', '#2563eb', '#1d4ed8',
    '#0ea5e9', '#0284c7', '#0369a1', '#075985', '#172554',
    // fiolety / róż
    '#a78bfa', '#8b5cf6', '#7c3aed', '#c084fc', '#d946ef',
    '#f472b6', '#ec4899', '#db2777', '#be185d', '#831843',
    // pomarańcze / żółcie
    '#f59e0b', '#fbbf24', '#fcd34d', '#fde047', '#f97316',
    '#fb923c', '#fdba74', '#fca5a5', '#f87171', '#ef4444',
    // dodatki - niebiesko-szare akcenty
    '#22d3ee', '#38bdf8', '#94a3b8', '#64748b', '#475569',
    '#e879f9', '#a855f7', '#9333ea', '#6d28d9', '#4c1d95',
  ]
  return palette[i % palette.length]
}
