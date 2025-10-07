import React, { useState } from 'react'
import Papa from 'papaparse'
import { mlTrain } from '../lib/api.js'

/*
CSV columns supported (case-insensitive):
- mode, distanceKm, travellers, driverPerDay, driverDays, hillsPercent, totalInInr
Sample:
mode,distanceKm,travellers,driverPerDay,driverDays,hillsPercent,totalInInr
car,350,3,300,1,10,12500
train,350,2,0,0,0,3600
*/

const REQUIRED = ['mode','distanceKm','travellers','totalInInr']

function normalizeRow(r) {
  // make keys case-insensitive
  const obj = {}
  for (const k in r) obj[k.trim().toLowerCase()] = r[k]

  const out = {
    mode: String(obj.mode || '').toLowerCase(),
    distanceKm: Number(obj.distancekm ?? obj.distance) || 0,
    travellers: Number(obj.travellers) || 1,
    driverPerDay: Number(obj.driverperday ?? obj.driver_day ?? 0) || 0,
    driverDays: Number(obj.driverdays ?? obj.driver_days ?? 0) || 0,
    hillsPercent: Number(obj.hillspercent ?? obj.hills_pct ?? 0) || 0,
    totalInInr: Number(obj.totalininr ?? obj.total) || 0,
  }
  return out
}

export default function MLTrain() {
  const [rows, setRows] = useState([])
  const [log, setLog] = useState([])
  const [busy, setBusy] = useState(false)
  const [jsonText, setJsonText] = useState('')

  function addLog(s) {
    setLog(l => [s, ...l].slice(0, 200))
  }

  function onCSV(e) {
    const file = e.target.files?.[0]
    if (!file) return
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (res) => {
        const parsed = (res.data || []).map(normalizeRow)
        const bad = parsed.filter(r => !REQUIRED.every(k => (r[k] ?? '') !== '' && r[k] !== null))
        if (bad.length) {
          alert(`Some rows are missing required fields (mode, distanceKm, travellers, totalInInr). Showing only valid rows.`)
        }
        const good = parsed.filter(r => REQUIRED.every(k => !!r[k]))
        setRows(good)
        addLog(`Loaded ${good.length} valid rows from CSV.`)
      },
      error: (err) => {
        console.error(err)
        alert('Failed to parse CSV')
      }
    })
    // reset input so selecting same file again re-triggers
    e.target.value = ''
  }

  function loadJson() {
    try {
      const arr = JSON.parse(jsonText)
      if (!Array.isArray(arr)) throw new Error('JSON must be an array of objects')
      const norm = arr.map(normalizeRow)
      const good = norm.filter(r => REQUIRED.every(k => !!r[k]))
      if (!good.length) return alert('No valid rows found in JSON')
      setRows(good)
      addLog(`Loaded ${good.length} valid rows from JSON.`)
    } catch (e) {
      alert('Invalid JSON')
    }
  }

  async function doTrain() {
    if (!rows.length) return alert('Load CSV or JSON rows first')
    try {
      setBusy(true)
      const res = await mlTrain(rows)
      addLog(`Trained: ${res.trained?.map(t => `${t.mode}(${t.rows})`).join(', ') || 'none'}`)
      alert('Training complete ✅')
    } catch (e) {
      console.error(e)
      alert('Training failed — check console and server logs.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="container-2xl py-10 space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-gradient-to-r from-indigo-600 via-sky-500 to-blue-400 p-[1px] shadow-lg">
        <div className="rounded-2xl bg-white/70 backdrop-blur-xl p-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">Train Models</h1>
            <p className="text-sm text-slate-600">Upload CSV or paste JSON with labeled totals (INR).</p>
          </div>
          <div className="flex gap-2">
            <button
              className={`px-4 py-2 rounded-lg ${busy ? 'bg-slate-400' : 'bg-blue-600 hover:bg-blue-700'} text-white text-sm`}
              onClick={doTrain}
              disabled={busy}
            >
              Train
            </button>
          </div>
        </div>
      </div>

      {/* Uploaders */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-3xl bg-white/70 backdrop-blur-xl border border-slate-200 p-6 shadow-md">
          <h3 className="text-sm font-semibold text-slate-700">Upload CSV</h3>
          <p className="text-xs text-slate-500 mt-1">Headers: mode, distanceKm, travellers, driverPerDay, driverDays, hillsPercent, totalInInr</p>
          <div className="mt-3">
            <input type="file" accept=".csv,text/csv" onChange={onCSV} />
          </div>
          <div className="mt-3 text-xs text-slate-600">
            Loaded rows: <b>{rows.length}</b>
          </div>
        </div>

        <div className="rounded-3xl bg-white/70 backdrop-blur-xl border border-slate-200 p-6 shadow-md">
          <h3 className="text-sm font-semibold text-slate-700">Paste JSON</h3>
          <textarea
            className="w-full h-40 p-3 rounded-lg border border-slate-300 text-sm"
            placeholder='[{"mode":"car","distanceKm":350,"travellers":3,"driverPerDay":300,"driverDays":1,"hillsPercent":10,"totalInInr":12500}]'
            value={jsonText}
            onChange={(e)=>setJsonText(e.target.value)}
          />
          <div className="mt-2">
            <button className="px-3 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-sm" onClick={loadJson}>
              Load JSON
            </button>
          </div>
        </div>
      </div>

      {/* Log / Preview */}
      <div className="rounded-3xl bg-white/70 backdrop-blur-xl border border-slate-200 p-6 shadow-md">
        <h3 className="text-sm font-semibold text-slate-700">Activity</h3>
        <div className="mt-2 grid md:grid-cols-2 gap-6">
          <div className="text-xs text-slate-600 space-y-1">
            {log.length === 0 ? <div className="text-slate-400">No activity yet.</div> : log.map((l, i) => <div key={i}>• {l}</div>)}
          </div>
          <div className="text-xs text-slate-600 overflow-auto max-h-56 rounded-lg border border-slate-200 p-2 bg-white/60">
            <pre className="whitespace-pre-wrap">{JSON.stringify(rows.slice(0, 5), null, 2)}</pre>
            {rows.length > 5 && <div className="text-slate-400 mt-1">…and {rows.length - 5} more</div>}
          </div>
        </div>
      </div>
    </div>
  )
}
