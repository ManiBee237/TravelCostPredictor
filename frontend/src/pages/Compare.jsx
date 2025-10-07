// src/pages/Compare.jsx
import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer,
  LineChart, Line, XAxis, YAxis, CartesianGrid, AreaChart, Area,
  BarChart, Bar, RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis
} from 'recharts'
import { MODES, estimateCost } from '../lib/model.js'

/* ---------- CONFIG ---------- */
const COLORS = ['#2563eb', '#10b981', '#f59e0b', '#ef4444', '#7c3aed']
const SPARK_COLORS = { car: '#2563eb', bus: '#10b981', train: '#f59e0b', flight: '#ef4444' }
const CURRENCIES = { INR: { symbol: '₹', rateToInr: 1 }, USD: { symbol: '$', rateToInr: 0.012 } }
const LS_KEY_ESTIMATE = 'tcp_estimate_form_v3'
const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100

/* ---------- HELPERS ---------- */
function computeModeCost(modeCfg, km, travellers, opts) {
  const baseCost = estimateCost({
    distanceKm: km,
    travellers,
    tariff: { base: modeCfg.base, perKm: modeCfg.perKm, perPerson: modeCfg.perPerson },
  })
  const driver = opts.includeDriver ? (opts.driverPerDay * opts.driverDays) : 0
  const hills = opts.includeHills ? (opts.hillsPercent / 100) * baseCost.distance : 0
  const total = baseCost.total + driver + hills
  return { ...baseCost, driver, hills, total }
}

function seriesByDistance(modeCfg, travellers, opts, step = 100, maxKm = 2000) {
  const out = []
  for (let d = step; d <= maxKm; d += step) {
    const c = computeModeCost(modeCfg, d, travellers, opts)
    out.push({ distance: d, total: Math.round(c.total) })
  }
  return out
}

function normalizeRadar(values) {
  // normalize each metric 0..1 across modes
  const metrics = Object.keys(values[0]).filter(k => k !== 'mode' && k !== 'label')
  const mins = {}, maxs = {}
  metrics.forEach(m => {
    mins[m] = Math.min(...values.map(v => v[m]))
    maxs[m] = Math.max(...values.map(v => v[m]))
  })
  return values.map(row => {
    const nr = { mode: row.mode, label: row.label }
    metrics.forEach(m => {
      const span = Math.max(1e-6, maxs[m] - mins[m])
      nr[m] = (row[m] - mins[m]) / span
    })
    return nr
  })
}

/* ---------- COMPONENT ---------- */
export default function Compare() {
  const navigate = useNavigate()

  // Controls
  const [currency, setCurrency] = useState('INR')
  const [distanceKm, setDistanceKm] = useState(350)
  const [travellers, setTravellers] = useState(2)
  const [includeDriver, setIncludeDriver] = useState(false)
  const [driverPerDay, setDriverPerDay] = useState(300)
  const [driverDays, setDriverDays] = useState(1)
  const [includeHills, setIncludeHills] = useState(false)
  const [hillsPercent, setHillsPercent] = useState(15)

  const rate = CURRENCIES[currency].rateToInr
  const sym = CURRENCIES[currency].symbol

  // Basic validations
  const errors = {}
  if (distanceKm <= 0) errors.distance = 'Distance must be greater than 0.'
  if (travellers < 1) errors.travellers = 'Minimum 1 traveller.'
  if (includeDriver) {
    if ((parseFloat(driverPerDay) || 0) < 0) errors.driverPerDay = 'Cannot be negative.'
    if ((parseInt(driverDays) || 0) < 1) errors.driverDays = 'At least 1 day.'
  }
  if (includeHills) {
    const p = parseFloat(hillsPercent) || 0
    if (p < 0 || p > 100) errors.hillsPercent = 'Use 0–100%.'
  }
  const hasErrors = Object.keys(errors).length > 0

  const opts = { includeDriver, driverPerDay: Number(driverPerDay) || 0, driverDays: Number(driverDays) || 0, includeHills, hillsPercent: Number(hillsPercent) || 0 }
  const t = Math.max(1, parseInt(travellers) || 1)
  const km = Math.max(0, parseFloat(distanceKm) || 0)

  // Compute rows for each mode
  const rows = useMemo(() => {
    return Object.values(MODES).map((m) => {
      const inr = computeModeCost(m, km, t, opts)
      const disp = {
        base: round2(inr.base * rate),
        distance: round2(inr.distance * rate),
        perPerson: round2(inr.perPerson * rate),
        driver: round2(inr.driver * rate),
        hills: round2(inr.hills * rate),
        total: round2(inr.total * rate),
        perHead: round2((inr.total * rate) / t),
      }
      const chartData = [
        { name: 'Base', value: disp.base },
        { name: 'Distance', value: disp.distance },
        { name: 'Per Person', value: disp.perPerson },
        ...(includeDriver ? [{ name: 'Driver', value: disp.driver }] : []),
        ...(includeHills ? [{ name: 'Hills', value: disp.hills }] : []),
      ]
      const sparklineData = seriesByDistance(m, t, opts, 100, 2000)
      return { key: m.key, label: m.label, disp, chartData, sparklineData, rawInr: inr }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [km, t, includeDriver, driverPerDay, driverDays, includeHills, hillsPercent, rate])

  const cheapestKey = useMemo(() => {
    let min = Infinity, key = null
    for (const r of rows) if (r.disp.total < min) { min = r.disp.total; key = r.key }
    return key
  }, [rows])

  // Data for stacked bar breakdown (one bar per mode)
  const stackedData = useMemo(() => {
    return rows.map(r => ({
      mode: r.label,
      Base: r.disp.base,
      Distance: r.disp.distance,
      'Per Person': r.disp.perPerson,
      ...(includeDriver ? { Driver: r.disp.driver } : {}),
      ...(includeHills ? { Hills: r.disp.hills } : {}),
    }))
  }, [rows, includeDriver, includeHills])

  // Combined area chart: cost vs distance for each mode
  const linesVsDistance = useMemo(() => {
    const maxKm = 2000
    const step = 100
    const obj = {}
    Object.values(MODES).forEach(m => { obj[m.key] = seriesByDistance(m, t, opts, step, maxKm).map(p => ({ ...p, total: round2(p.total * rate) })) })
    // rechart wants array per mode; we'll render from rows directly; here we keep per-mode arrays
    return obj
  }, [t, opts, rate])

  // Per-head vs travellers curve (for current distance)
  const perHeadByTravellers = useMemo(() => {
    const arr = []
    for (let tr = 1; tr <= 10; tr++) {
      const point = { travellers: tr }
      Object.values(MODES).forEach(m => {
        const c = computeModeCost(m, km, tr, opts)
        point[m.key] = round2((c.total * rate) / tr)
      })
      arr.push(point)
    }
    return arr
  }, [km, opts, rate])

  // Radar metrics (normalized)
  const radarData = useMemo(() => {
    const base = rows.map(r => {
      const shareDistance = r.disp.distance / Math.max(1e-6, r.disp.total)
      const sharePerPerson = r.disp.perPerson / Math.max(1e-6, r.disp.total)
      return {
        mode: r.key,
        label: r.label,
        total: r.disp.total,              // lower is better
        perHead: r.disp.perHead,          // lower is better
        distanceShare: shareDistance,     // lower can be better if seeking stability
        perPersonShare: sharePerPerson,   // lower means less sensitive to group size
      }
    })
    return normalizeRadar(base)
  }, [rows])

  function applyToEstimate() {
    if (hasErrors) return
    const existing = JSON.parse(localStorage.getItem(LS_KEY_ESTIMATE) || '{}')
    const merged = {
      ...existing,
      mode: cheapestKey || existing.mode || 'car',
      useCoords: false,
      manualDistanceKm: distanceKm,
      travellers,
      currency,
      includeDriver,
      driverPerDay,
      driverDays,
      includeHills,
      hillsPercent,
    }
    localStorage.setItem(LS_KEY_ESTIMATE, JSON.stringify(merged))
    navigate('/')
  }

  /* ---- RENDER ---- */
  return (
    <div className="container-2xl py-10 space-y-8">
      {/* Header / Controls */}
      <div className="rounded-2xl border border-slate-200 bg-gradient-to-r from-indigo-600 via-sky-500 to-blue-400 p-[1px] shadow-lg overflow-hidden">
        <div className="rounded-2xl bg-white/70 backdrop-blur-xl p-6 grid lg:grid-cols-3 gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">Compare Travel Modes</h1>
            <p className="text-sm text-slate-600 mt-1">Tune inputs and visualize detailed cost breakdowns across modes.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-600">Currency</label>
              <select className="input h-9 rounded-lg border border-slate-300 bg-white/80" value={currency} onChange={(e)=>setCurrency(e.target.value)}>
                {Object.keys(CURRENCIES).map(k => <option key={k} value={k}>{k}</option>)}
              </select>
            </div>
            <div className="flex-1">
              <label className="text-xs text-slate-600">Distance: <b>{distanceKm} km</b></label>
              <input type="range" min={50} max={2000} step={10} value={distanceKm} onChange={(e)=>setDistanceKm(parseInt(e.target.value)||50)} className="w-full" />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex-1">
              <label className="text-xs text-slate-600">Travellers: <b>{travellers}</b></label>
              <input type="range" min={1} max={10} value={travellers} onChange={(e)=>setTravellers(parseInt(e.target.value)||1)} className="w-full" />
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-600">Driver</label>
              <input type="checkbox" checked={includeDriver} onChange={(e)=>setIncludeDriver(e.target.checked)} />
            </div>
            {includeDriver && (
              <div className="flex items-center gap-2">
                <input className="input h-9 w-24" type="number" min={0} value={driverPerDay} onChange={(e)=>setDriverPerDay(e.target.value)} placeholder="₹/day"/>
                <input className="input h-9 w-20" type="number" min={1} value={driverDays} onChange={(e)=>setDriverDays(e.target.value)} placeholder="days"/>
              </div>
            )}
            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-600">Hills</label>
              <input type="checkbox" checked={includeHills} onChange={(e)=>setIncludeHills(e.target.checked)} />
            </div>
            {includeHills && (
              <div className="flex items-center gap-2">
                <input className="input h-9 w-20" type="number" min={0} max={100} value={hillsPercent} onChange={(e)=>setHillsPercent(e.target.value)} placeholder="%"/>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Quick summary */}
      <div className="rounded-2xl bg-gradient-to-r from-sky-500 via-indigo-500 to-blue-600 p-[1px]">
        <div className="rounded-2xl bg-white/90 backdrop-blur-xl p-5 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex flex-wrap gap-3 text-sm text-slate-700">
            <span>Distance: <b>{distanceKm} km</b></span>
            <span>Travellers: <b>{travellers}</b></span>
            {includeDriver && <span>Driver: <b>₹{driverPerDay}/day × {driverDays}</b></span>}
            {includeHills && <span>Hills: <b>{hillsPercent}%</b></span>}
            <span className="text-slate-400">•</span>
            <span>Cheapest: <b>{Object.values(MODES).find(m => m.key === cheapestKey)?.label || '-'}</b></span>
          </div>
          <button
            className={`px-5 py-2 rounded-lg text-white font-medium transition ${hasErrors ? 'bg-slate-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'}`}
            onClick={applyToEstimate}
            disabled={hasErrors}
          >
            Apply in Estimate
          </button>
        </div>
      </div>

      {/* Mode Cards */}
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
        {rows.map((r) => {
          const cheapest = r.key === cheapestKey
          return (
            <div
              key={r.key}
              className={`relative rounded-3xl bg-white/60 backdrop-blur-xl border border-slate-200 shadow-md transition-all duration-300 hover:-translate-y-1 hover:shadow-xl p-5 ${
                cheapest ? 'ring-2 ring-emerald-400' : ''
              }`}
            >
              {cheapest && (
                <div className="absolute -top-2 right-3 rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[11px] text-emerald-700">
                  Cheapest
                </div>
              )}
              <h3 className="text-lg font-semibold text-slate-800">{r.label}</h3>

              {/* Donut */}
              <div className="mt-4 h-40">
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
                      isAnimationActive
                    >
                      {r.chartData.map((_, i) => (
                        <Cell key={i} fill={COLORS[i % COLORS.length]} stroke="none" />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              {/* Sparkline */}
              <div className="mt-4 h-16 bg-gradient-to-t from-slate-50 to-white rounded-xl p-1 shadow-inner">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={r.sparklineData}>
                    <Line
                      type="monotone"
                      dataKey="total"
                      stroke={SPARK_COLORS[r.key] || '#2563eb'}
                      strokeWidth={2.2}
                      dot={false}
                      animationDuration={600}
                    />
                    <XAxis dataKey="distance" hide />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <p className="text-[11px] text-slate-500 text-center mt-1">Total vs distance</p>

              {/* Stats */}
              <div className="grid gap-2 mt-4 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Total</span>
                  <span className="font-semibold text-blue-700">{sym} {r.disp.total}</span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>Per Head</span>
                  <span>{sym} {r.disp.perHead}</span>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Section: Stacked Breakdown */}
      <div className="rounded-3xl bg-white/60 backdrop-blur-xl border border-slate-200 p-6 shadow-md">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-semibold text-slate-700">Component Breakdown (by mode)</h3>
          <span className="text-xs text-slate-500">Stacked totals in {currency}</span>
        </div>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stackedData}>
              <CartesianGrid stroke="#e5e7eb" vertical={false} />
              <XAxis dataKey="mode" stroke="#94a3b8" />
              <YAxis stroke="#94a3b8" width={56} />
              <Tooltip />
              <Legend />
              <Bar dataKey="Base" stackId="a" fill={COLORS[0]} />
              <Bar dataKey="Distance" stackId="a" fill={COLORS[1]} />
              <Bar dataKey="Per Person" stackId="a" fill={COLORS[2]} />
              {includeDriver && <Bar dataKey="Driver" stackId="a" fill={COLORS[3]} />}
              {includeHills && <Bar dataKey="Hills" stackId="a" fill={COLORS[4]} />}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Section: Cost vs Distance (multi-mode) */}
      <div className="rounded-3xl bg-white/60 backdrop-blur-xl border border-slate-200 p-6 shadow-md">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-semibold text-slate-700">Total Cost vs Distance (all modes)</h3>
          <span className="text-xs text-slate-500">{travellers} travellers · driver/hills applied if enabled</span>
        </div>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart>
              <CartesianGrid stroke="#e5e7eb" vertical={false} />
              <XAxis dataKey="distance" type="number" domain={[0, 2000]} stroke="#94a3b8" />
              <YAxis stroke="#94a3b8" width={56} />
              <Tooltip />
              {Object.values(MODES).map((m) => (
                <Area
                  key={m.key}
                  type="monotone"
                  data={linesVsDistance[m.key]}
                  dataKey="total"
                  name={m.label}
                  stroke={SPARK_COLORS[m.key] || '#2563eb'}
                  fillOpacity={0.2}
                  fill={SPARK_COLORS[m.key] || '#2563eb'}
                  dot={false}
                />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Section: Per-head vs Travellers */}
      <div className="rounded-3xl bg-white/60 backdrop-blur-xl border border-slate-200 p-6 shadow-md">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-semibold text-slate-700">Per-head Cost vs Travellers (current distance)</h3>
          <span className="text-xs text-slate-500">{distanceKm} km · lower is better</span>
        </div>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={perHeadByTravellers}>
              <CartesianGrid stroke="#e5e7eb" vertical={false} />
              <XAxis dataKey="travellers" stroke="#94a3b8" />
              <YAxis stroke="#94a3b8" width={56} />
              <Tooltip />
              {Object.values(MODES).map(m => (
                <Line
                  key={m.key}
                  type="monotone"
                  dataKey={m.key}
                  name={m.label}
                  stroke={SPARK_COLORS[m.key] || '#2563eb'}
                  strokeWidth={2.2}
                  dot={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Section: Radar comparison */}
      {/* <div className="rounded-3xl bg-white/60 backdrop-blur-xl border border-slate-200 p-6 shadow-md">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-semibold text-slate-700">Multi-Metric Comparison (normalized 0–1)</h3>
          <span className="text-xs text-slate-500">Metrics: Total, PerHead, Distance Share, Per-Person Share</span>
        </div>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart outerRadius="70%">
              <PolarGrid />
              <PolarAngleAxis dataKey="metric" />
              <PolarRadiusAxis angle={30} domain={[0, 1]} tickCount={6} />
              
              {Object.values(MODES).map((m, idx) => {
                
                const mrow = radarData.find(r => r.mode === m.key) || {}
                const d = [
                  { metric: 'Total', value: mrow.total ?? 0 },
                  { metric: 'PerHead', value: mrow.perHead ?? 0 },
                  { metric: 'DistShare', value: mrow.distanceShare ?? 0 },
                  { metric: 'PpShare', value: mrow.perPersonShare ?? 0 },
                ]
                return (
                  <Radar
                    key={m.key}
                    name={m.label}
                    data={d}
                    dataKey="value"
                    stroke={SPARK_COLORS[m.key] || COLORS[idx % COLORS.length]}
                    fill={SPARK_COLORS[m.key] || COLORS[idx % COLORS.length]}
                    fillOpacity={0.25}
                  />
                )
              })}
              <Legend />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </div> */}

      {/* Legend: colors */}
      {/* <div className="rounded-3xl bg-white/60 backdrop-blur-xl border border-slate-200 p-4 shadow-md w-80 ">
        <div className="flex flex-wrap gap-4 justify-center text-xs text-slate-700">
          {Object.values(MODES).map((m) => (
            <div key={m.key} className="flex items-center gap-1">
              <span className="inline-block w-3 h-3 rounded-full" style={{ backgroundColor: SPARK_COLORS[m.key] || '#2563eb' }}></span>
              {m.label}
            </div>
          ))}
        </div>
      </div> */}
    </div>
  )
}
