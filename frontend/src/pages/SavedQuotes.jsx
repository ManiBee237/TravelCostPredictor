// src/pages/SavedQuotes.jsx
import React, { useEffect, useMemo, useState } from 'react'
import { listQuotes, deleteQuote } from '../lib/store.js'
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts'

const COLORS = ['#2563eb', '#10b981', '#f59e0b', '#ef4444', '#7c3aed']
const MODE_LABELS = { car: 'Car', bus: 'Bus', train: 'Train', flight: 'Flight' }

// --- normalize any saved shape into a consistent card model ---
function normalize(q) {
  const currency = q?.costDisplay?.currency || q?.currency || 'INR'
  const sym = currency === 'USD' ? '$' : '₹'

  const use = q?.costDisplay || q?.costInInr || q?.cost || {}
  const base = Number(use.base || 0)
  const distance = Number(use.distance || 0)
  const perPerson = Number(use.perPerson || 0)
  const driver = Number(use.driver || 0)
  const hills = Number(use.hills || 0)
  const total = Number(use.total || base + distance + perPerson + driver + hills)
  const travellers = Number(q?.travellers || 1)
  const perHead = travellers > 0 ? total / travellers : total

  const chartData = [
    { name: 'Base', value: base },
    { name: 'Distance', value: distance },
    { name: 'Per Person', value: perPerson },
  ]
  if (driver > 0) chartData.push({ name: 'Driver', value: driver })
  if (hills > 0) chartData.push({ name: 'Hills', value: hills })

  return {
    id: q?.id || crypto.randomUUID(),
    source: q?.source || q?.from || '(unknown)',
    dest: q?.dest || q?.to || '(unknown)',
    mode: q?.mode || '-',
    distanceKm: q?.distanceKm ?? q?.distance ?? '-',
    travellers,
    when: q?.createdAt ? new Date(q.createdAt).toLocaleString() : '-',
    currency, sym, total, perHead,
    chartData,
  }
}

export default function SavedQuotes() {
  const [rows, setRows] = useState([])
  const [query, setQuery] = useState('')
  const [modeFilter, setModeFilter] = useState('all')
  const [sortBy, setSortBy] = useState('date_desc') // date_desc | total_asc | total_desc

  useEffect(() => {
    const raw = listQuotes()
    setRows(raw.map(normalize))
  }, [])

  function remove(id) {
    deleteQuote(id)
    const raw = listQuotes()
    setRows(raw.map(normalize))
  }

  function clearAll() {
    if (!rows.length) return
    if (!confirm(`Delete all ${rows.length} saved quotes?`)) return
    // best-effort: delete one by one
    rows.forEach(r => deleteQuote(r.id))
    const raw = listQuotes()
    setRows(raw.map(normalize))
  }

  const filtered = useMemo(() => {
    let arr = [...rows]
    // search by route/mode
    if (query.trim()) {
      const q = query.trim().toLowerCase()
      arr = arr.filter(r =>
        r.source.toLowerCase().includes(q) ||
        r.dest.toLowerCase().includes(q) ||
        (MODE_LABELS[r.mode]?.toLowerCase() || r.mode).includes(q)
      )
    }
    // mode filter
    if (modeFilter !== 'all') {
      arr = arr.filter(r => r.mode === modeFilter)
    }
    // sort
    arr.sort((a, b) => {
      if (sortBy === 'total_asc') return a.total - b.total
      if (sortBy === 'total_desc') return b.total - a.total
      // date_desc — created order is already newest first generally, but we rely on `when`
      // `when` is a formatted string; we can’t sort safely on it, so keep current order.
      return 0
    })
    return arr
  }, [rows, query, modeFilter, sortBy])

  return (
    <div className="container-2xl py-10 space-y-6">
      {/* Header */}
      <div className="rounded-2xl border border-slate-200 bg-gradient-to-r from-indigo-600 via-sky-500 to-blue-400 p-[1px] shadow-lg">
        <div className="rounded-2xl bg-white/70 backdrop-blur-xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">Saved Quotes</h1>
            <p className="text-sm text-slate-600">Browse, filter, and manage your saved travel quotes.</p>
          </div>
          <button
            onClick={clearAll}
            className={`px-3 py-2 rounded-lg border text-sm transition ${
              rows.length ? 'border-slate-300 hover:bg-slate-50' : 'border-slate-200 text-slate-400 cursor-not-allowed'
            }`}
            disabled={!rows.length}
            title={rows.length ? 'Delete all saved quotes' : 'No quotes to clear'}
          >
            Clear all
          </button>
        </div>
      </div>

      {/* Toolbar */}
      <div className="rounded-3xl bg-white/70 backdrop-blur-xl border border-slate-200 p-4 shadow-md">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="flex-1">
            <input
              className="input w-full rounded-lg border-slate-300"
              placeholder="Search by source, destination, or mode…"
              value={query}
              onChange={(e)=>setQuery(e.target.value)}
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">Mode</span>
            <div className="inline-flex rounded-xl overflow-hidden border border-slate-200">
              {[
                { k: 'all', label: 'All' },
                { k: 'car', label: 'Car' },
                { k: 'bus', label: 'Bus' },
                { k: 'train', label: 'Train' },
                { k: 'flight', label: 'Flight' },
              ].map(opt => (
                <button
                  key={opt.k}
                  onClick={()=>setModeFilter(opt.k)}
                  className={`px-3 py-1.5 text-sm ${
                    modeFilter === opt.k ? 'bg-blue-600 text-white' : 'bg-white hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">Sort</span>
            <select
              className="input h-9 rounded-lg border-slate-300"
              value={sortBy}
              onChange={(e)=>setSortBy(e.target.value)}
            >
              <option value="date_desc">Newest first</option>
              <option value="total_asc">Total: Low → High</option>
              <option value="total_desc">Total: High → Low</option>
            </select>
          </div>
        </div>
      </div>

      {/* Content */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl bg-white/70 backdrop-blur-xl border border-slate-200 p-12 text-center text-slate-500">
          {rows.length === 0
            ? <>No saved quotes yet. Head to <b>Estimate</b> and click <i>Save Quote</i>.</>
            : <>No matching quotes. Try clearing filters or changing your search.</>}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((r) => (
            <div
              key={r.id}
              className="rounded-3xl bg-white/70 backdrop-blur-xl border border-slate-200 p-6 shadow-md hover:shadow-lg transition"
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-slate-800 text-lg">
                    {r.source} <span className="text-slate-400">→</span> {r.dest}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {MODE_LABELS[r.mode] || r.mode} · {r.distanceKm} km · 👥 {r.travellers}
                  </p>
                  <p className="text-[11px] text-slate-400">{r.when}</p>
                </div>
                <button
                  className="text-red-500 hover:text-red-600 text-sm"
                  onClick={() => remove(r.id)}
                  title="Delete quote"
                >
                  🗑️
                </button>
              </div>

              {/* Chart */}
              <div className="h-48 mt-3 rounded-xl bg-gradient-to-t from-slate-50 to-white p-1 shadow-inner">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={r.chartData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={40}
                      outerRadius={65}
                      paddingAngle={3}
                      startAngle={90}
                      endAngle={-270}
                    >
                      {r.chartData.map((_, idx) => (
                        <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend verticalAlign="bottom" height={24} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              {/* Totals */}
              <div className="mt-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Total</span>
                  <span className="font-semibold text-blue-700">
                    {r.sym} {Math.round(r.total * 100) / 100}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>Per Head</span>
                  <span>{r.sym} {Math.round(r.perHead * 100) / 100}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
