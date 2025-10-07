// src/lib/prefs.js
const LS_PREFS = 'tcp_prefs_v1'
const LS_QUOTES = 'tcp_quotes_v1'

export const DEFAULT_PREFS = {
  theme: 'system',         // 'system' | 'light' | 'dark'
  currency: 'INR',         // 'INR' | 'USD'
  defaultMode: 'car',      // 'car' | 'bus' | 'train' | 'flight'
  defaultTravellers: 2,
  distanceMax: 2000,       // max for sliders
  includeDriverDefault: false,
  driverPerDayDefault: 300,
  driverDaysDefault: 1,
  includeHillsDefault: false,
  hillsPercentDefault: 10,
  quoteRetention: 200,     // keep last N quotes
}

export function getPrefs() {
  try {
    const raw = localStorage.getItem(LS_PREFS)
    if (!raw) return { ...DEFAULT_PREFS }
    const parsed = JSON.parse(raw)
    return { ...DEFAULT_PREFS, ...parsed }
  } catch {
    return { ...DEFAULT_PREFS }
  }
}

export function savePrefs(next) {
  const merged = { ...DEFAULT_PREFS, ...(next || {}) }
  localStorage.setItem(LS_PREFS, JSON.stringify(merged))
  applyTheme(merged.theme)
  // Optional: enforce retention cap right away
  try {
    const quotes = JSON.parse(localStorage.getItem(LS_QUOTES) || '[]')
    if (Array.isArray(quotes) && quotes.length > merged.quoteRetention) {
      localStorage.setItem(LS_QUOTES, JSON.stringify(quotes.slice(0, merged.quoteRetention)))
    }
  } catch {}
  return merged
}

export function applyTheme(theme) {
  const root = document.documentElement
  const isDark = () => {
    if (theme === 'dark') return true
    if (theme === 'light') return false
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
  }
  root.classList.toggle('dark', isDark())
}

export function exportPrefs() {
  const prefs = getPrefs()
  const blob = new Blob([JSON.stringify(prefs, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'travel-cost-prefs.json'
  a.click()
  URL.revokeObjectURL(url)
}

export async function importPrefs(file) {
  const text = await file.text()
  const json = JSON.parse(text)
  return savePrefs(json)
}
