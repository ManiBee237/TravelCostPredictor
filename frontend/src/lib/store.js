// src/lib/store.js
const LS_QUOTES = 'tcp_quotes_v1'

// Add a quote (we’ll add id+createdAt here)
export function saveQuote(q) {
  if (!q || typeof q !== 'object') return
  const all = JSON.parse(localStorage.getItem(LS_QUOTES) || '[]')
  const withMeta = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    ...q,
  }
  all.unshift(withMeta)
  // keep last 200 quotes
  localStorage.setItem(LS_QUOTES, JSON.stringify(all.slice(0, 200)))
}

// Read all quotes
export function listQuotes() {
  const arr = JSON.parse(localStorage.getItem(LS_QUOTES) || '[]')
  return Array.isArray(arr) ? arr.filter(Boolean) : []
}

// Delete by id
export function deleteQuote(id) {
  const all = listQuotes().filter(q => q.id !== id)
  localStorage.setItem(LS_QUOTES, JSON.stringify(all))
}
