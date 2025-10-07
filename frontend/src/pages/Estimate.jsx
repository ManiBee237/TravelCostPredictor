// src/pages/Estimate.jsx
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { haversine_km, round2 } from '../lib/math.js'
import { MODES, estimateCost } from '../lib/model.js'
import { saveQuote } from '../lib/store.js'
import { mlPredict } from '../lib/api.js'
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'

/** New-user UX:
 * - Field help text & placeholders
 * - Validations (required, ranges, numbers)
 * - Error badges inline + disabled actions until valid
 * - Optional constraints:
 *    • Driver Charges (per day × days)
 *    • Hills / Ghat Surcharge (% of distance component)
 * - Donut chart & crisp PDF export (scale=2)
 * - ML Tariff toggle: fetches /ml/predict and fills base/perKm/perPerson
 */

const COLORS = ['#2563eb', '#10b981', '#f97316', '#7c3aed', '#ef4444'] // blue/green/orange/purple/red

const PRESETS = [
  { label: 'Chennai → Bengaluru (350 km)', a: 'Chennai', b: 'Bengaluru', km: 350 },
  { label: 'Bengaluru → Hyderabad (570 km)', a: 'Bengaluru', b: 'Hyderabad', km: 570 },
  { label: 'Delhi → Jaipur (280 km)', a: 'Delhi', b: 'Jaipur', km: 280 },
  { label: 'Mumbai → Pune (150 km)', a: 'Mumbai', b: 'Pune', km: 150 },
]

const CURRENCIES = {
  INR: { symbol: '₹', rateToInr: 1 },
  USD: { symbol: '$', rateToInr: 0.012 },
}
const LS_KEY = 'tcp_estimate_form_v3'

function Chip({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-full border text-sm transition
        ${active ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'}`}
    >
      {children}
    </button>
  )
}

function SectionLabel({ title, note }) {
  return (
    <div className="flex items-center justify-between">
      <h3 className="text-sm font-semibold text-slate-700">{title}</h3>
      {note ? <span className="text-xs text-slate-400">{note}</span> : null}
    </div>
  )
}

function FieldError({ msg }) {
  if (!msg) return null
  return (
    <div className="mt-1 text-xs text-red-600">
      {msg}
    </div>
  )
}

function Help({ children }) {
  return <p className="text-xs text-slate-500 mt-1">{children}</p>
}

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const p = payload[0]
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm text-xs">
      <div className="font-medium">{p?.name}</div>
      <div className="text-slate-600">{p?.payload?.label}</div>
      <div className="text-slate-600">{p?.payload?.display}</div>
    </div>
  )
}

export default function Estimate() {
  // Trip basics
  const [source, setSource] = useState('Chennai')
  const [dest, setDest] = useState('Bengaluru')
  const [mode, setMode] = useState('car')
  const [travellers, setTravellers] = useState(2)

  // Currency
  const [currency, setCurrency] = useState('INR') // 'INR' | 'USD'

  // Distance inputs
  const [useCoords, setUseCoords] = useState(false)
  const [manualDistanceKm, setManualDistanceKm] = useState(350)

  // Coordinates (Haversine)
  const [aLat, setALat] = useState(13.0827)
  const [aLon, setALon] = useState(80.2707)
  const [bLat, setBLat] = useState(12.9716)
  const [bLon, setBLon] = useState(77.5946)

  // Tariff overrides (INR)
  const [customBase, setCustomBase] = useState('')
  const [customPerKm, setCustomPerKm] = useState('')
  const [customPerPerson, setCustomPerPerson] = useState('')

  // ML toggle + backup of manual values
  const [useML, setUseML] = useState(false)
  const [mlLoading, setMlLoading] = useState(false)
  const [manualTariffBackup, setManualTariffBackup] = useState(null)

  // Constraints
  const [includeDriver, setIncludeDriver] = useState(false)
  const [driverPerDay, setDriverPerDay] = useState(300)   // INR/day
  const [driverDays, setDriverDays] = useState(1)
  const [includeHills, setIncludeHills] = useState(false)
  const [hillsPercent, setHillsPercent] = useState(15)    // % of distance component

  const printableRef = useRef(null)

  // Restore persisted
  useEffect(() => {
    try {
      const raw = localStorage.getItem(LS_KEY)
      if (!raw) return
      const s = JSON.parse(raw)
      setSource(s.source ?? 'Chennai')
      setDest(s.dest ?? 'Bengaluru')
      setMode(s.mode ?? 'car')
      setTravellers(s.travellers ?? 2)
      setCurrency(s.currency ?? 'INR')
      setUseCoords(s.useCoords ?? false)
      setManualDistanceKm(s.manualDistanceKm ?? 350)
      setALat(s.aLat ?? 13.0827)
      setALon(s.aLon ?? 80.2707)
      setBLon(s.bLon ?? 77.5946)
      setBLat(s.bLat ?? 12.9716)
      setCustomBase(s.customBase ?? '')
      setCustomPerKm(s.customPerKm ?? '')
      setCustomPerPerson(s.customPerPerson ?? '')
      setIncludeDriver(s.includeDriver ?? false)
      setDriverPerDay(s.driverPerDay ?? 300)
      setDriverDays(s.driverDays ?? 1)
      setIncludeHills(s.includeHills ?? false)
      setHillsPercent(s.hillsPercent ?? 15)
    } catch {}
  }, [])

  useEffect(() => {
    const s = {
      source, dest, mode, travellers, currency,
      useCoords, manualDistanceKm, aLat, aLon, bLat, bLon,
      customBase, customPerKm, customPerPerson,
      includeDriver, driverPerDay, driverDays,
      includeHills, hillsPercent
    }
    localStorage.setItem(LS_KEY, JSON.stringify(s))
  }, [
    source, dest, mode, travellers, currency,
    useCoords, manualDistanceKm, aLat, aLon, bLat, bLon,
    customBase, customPerKm, customPerPerson,
    includeDriver, driverPerDay, driverDays,
    includeHills, hillsPercent
  ])

  // Distance calc
  const distanceKm = useMemo(() => {
    if (!useCoords) return Math.max(0, parseFloat(manualDistanceKm) || 0)
    return round2(Math.max(0, haversine_km(parseFloat(aLat)||0, parseFloat(aLon)||0, parseFloat(bLat)||0, parseFloat(bLon)||0)))
  }, [useCoords, manualDistanceKm, aLat, aLon, bLat, bLon])

  // Tariff in INR
  const tariffInInr = useMemo(() => {
    const t = MODES[mode]
    return {
      base: customBase !== '' ? parseFloat(customBase) || 0 : t.base,
      perKm: customPerKm !== '' ? parseFloat(customPerKm) || 0 : t.perKm,
      perPerson: customPerPerson !== '' ? parseFloat(customPerPerson) || 0 : t.perPerson,
    }
  }, [mode, customBase, customPerKm, customPerPerson])

  // Base costs in INR (model): base + distance + perPerson
  const costInInrBase = useMemo(
    () => estimateCost({ distanceKm, travellers: Math.max(1, parseInt(travellers)||1), tariff: tariffInInr }),
    [distanceKm, travellers, tariffInInr]
  )

  // Constraint costs in INR
  const driverCostInInr = useMemo(() => (
    includeDriver
      ? Math.max(0, (parseFloat(driverPerDay) || 0) * Math.max(1, parseInt(driverDays) || 0))
      : 0
  ), [includeDriver, driverPerDay, driverDays])

  const hillsCostInInr = useMemo(() => (
    includeHills
      ? Math.max(0, (parseFloat(hillsPercent) || 0) / 100) * (costInInrBase.distance || 0)
      : 0
  ), [includeHills, hillsPercent, costInInrBase.distance])

  const totalInInr = useMemo(() => (
    (costInInrBase.total || 0) + driverCostInInr + hillsCostInInr
  ), [costInInrBase.total, driverCostInInr, hillsCostInInr])

  // Display in chosen currency
  const rate = CURRENCIES[currency].rateToInr
  const sym = CURRENCIES[currency].symbol
  const display = useMemo(() => ([
    ['base', round2((costInInrBase.base || 0) * rate)],
    ['distance', round2((costInInrBase.distance || 0) * rate)],
    ['perPerson', round2((costInInrBase.perPerson || 0) * rate)],
    ['driver', round2(driverCostInInr * rate)],
    ['hills', round2(hillsCostInInr * rate)],
    ['total', round2(totalInInr * rate)],
  ].reduce((a,[k,v]) => (a[k]=v,a), {})), [costInInrBase, driverCostInInr, hillsCostInInr, totalInInr, rate])

  const perHead = useMemo(() => round2((display.total || 0) / Math.max(1, travellers)), [display.total, travellers])

  const chartData = [
    { name: 'Base', value: display.base, label: 'Fixed base fare', display: `${sym} ${display.base}` },
    { name: 'Distance', value: display.distance, label: 'Per-km × Distance', display: `${sym} ${display.distance}` },
    { name: 'Per Person', value: display.perPerson, label: 'Per-person × Travellers', display: `${sym} ${display.perPerson}` },
    ...(includeDriver ? [{ name: 'Driver', value: display.driver, label: 'Driver allowance', display: `${sym} ${display.driver}` }] : []),
    ...(includeHills ? [{ name: 'Hills', value: display.hills, label: 'Hills/Ghat surcharge', display: `${sym} ${display.hills}` }] : []),
  ]

  // Helpers
  function applyPreset(p) {
    setSource(p.a); setDest(p.b); setUseCoords(false); setManualDistanceKm(p.km)
  }
  function swapRoute() { setSource(dest); setDest(source) }
  function resetTariff() { setCustomBase(''); setCustomPerKm(''); setCustomPerPerson('') }

  // Validations (show inline + disable actions)
  const errors = {}
  if (!source.trim()) errors.source = 'Enter a source city/place.'
  if (!dest.trim()) errors.dest = 'Enter a destination city/place.'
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

  // ----- ML: fetch & apply inferred tariff -----
  async function fetchMlTariff() {
    try {
      if (hasErrors) {
        alert('Fix the highlighted fields before fetching ML tariff.')
        return
      }
      setMlLoading(true)

      const payload = {
        mode,
        distanceKm,
        travellers: Math.max(1, parseInt(travellers) || 1),
        driverPerDay: includeDriver ? Number(driverPerDay) : 0,
        driverDays: includeDriver ? Number(driverDays) : 0,
        hillsPercent: includeHills ? Number(hillsPercent) : 0,
      }

      const out = await mlPredict(payload)
      if (!out?.inferredTariff) throw new Error('No inferredTariff in response')

      // Preserve manual values once so we can restore later
      if (!manualTariffBackup) {
        setManualTariffBackup({
          customBase,
          customPerKm,
          customPerPerson
        })
      }

      const { base, perKm, perPerson } = out.inferredTariff
      setCustomBase(Math.max(0, Math.round(base)).toString())
      setCustomPerKm((Math.max(0, perKm)).toFixed(2))
      setCustomPerPerson((Math.max(0, perPerson)).toFixed(2))
    } catch (e) {
      console.error('ML predict failed:', e)
      alert('ML prediction failed. Ensure backend is running and model is trained.')
      // If it failed while toggled ON, turn it off and restore immediately
      setUseML(false)
    } finally {
      setMlLoading(false)
    }
  }

  // Toggle effect: ON -> fetch; OFF -> restore manual backup
  useEffect(() => {
    if (useML) {
      fetchMlTariff()
    } else if (manualTariffBackup) {
      setCustomBase(manualTariffBackup.customBase)
      setCustomPerKm(manualTariffBackup.customPerKm)
      setCustomPerPerson(manualTariffBackup.customPerPerson)
      setManualTariffBackup(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useML])

  // Export / Save
  async function exportPDF() {
    try {
      if (hasErrors) {
        alert('Fix the highlighted fields before exporting the quote.')
        return
      }
      const node = printableRef.current
      if (!node) {
        console.error('exportPDF: printableRef is null')
        alert('Cannot find the quote panel to export.')
        return
      }

      // Enable PDF-safe colors just for the capture
      document.body.classList.add('pdf-mode')

      // Let layout settle (charts/fonts)
      await new Promise(r => setTimeout(r, 100))

      // Render using foreignObject to support modern CSS colors
      const scale = 2
      const canvas = await html2canvas(node, {
        scale,
        backgroundColor: '#ffffff',
        foreignObjectRendering: true,
        useCORS: true,
        logging: false,
      })
      const imgData = canvas.toDataURL('image/png')

      const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' })
      const pageWidth = pdf.internal.pageSize.getWidth()
      const pageHeight = pdf.internal.pageSize.getHeight()
      const margin = 24

      pdf.setFontSize(16)
      pdf.text('Travel Cost Predictor — Quote', margin, margin)
      pdf.setFontSize(10)
      let y = margin
      const addLine = (t) => { y += 12; pdf.text(t, margin, y) }
      addLine(`Route: ${source} → ${dest}`)
      addLine(`Mode: ${MODES[mode].label}`)
      addLine(`Travellers: ${travellers}`)
      addLine(`Distance: ${distanceKm} km`)
      addLine(`Currency: ${currency}`)
      if (includeDriver) addLine(`Driver: INR ${driverPerDay}/day × ${driverDays} day(s)`)
      if (includeHills) addLine(`Hills Surcharge: ${hillsPercent}% of distance component`)

      const headerBottom = y + 12
      const startY = headerBottom + 6

      const imgWidth = pageWidth - margin * 2
      const imgHeight = canvas.height * (imgWidth / canvas.width)

      // Pagination helpers
      let drawnPx = 0
      const ratio = imgWidth / canvas.width
      const firstUsable = pageHeight - startY - margin

      const addSlice = (slicePxHeight, topPadding) => {
        const sliceCanvas = document.createElement('canvas')
        sliceCanvas.width = canvas.width
        sliceCanvas.height = slicePxHeight
        const ctx = sliceCanvas.getContext('2d')
        ctx.drawImage(canvas, 0, drawnPx, canvas.width, slicePxHeight, 0, 0, sliceCanvas.width, sliceCanvas.height)
        const sliceData = sliceCanvas.toDataURL('image/png')
        const drawHeight = slicePxHeight * ratio
        pdf.addImage(sliceData, 'PNG', margin, topPadding, imgWidth, drawHeight)
        drawnPx += slicePxHeight
      }

      if (imgHeight <= firstUsable) {
        pdf.addImage(imgData, 'PNG', margin, startY, imgWidth, imgHeight)
      } else {
        const firstSlicePx = Math.floor(firstUsable / ratio)
        addSlice(firstSlicePx, startY)

        const fullPageUsable = pageHeight - margin * 2
        const fullSlicePx = Math.floor(fullPageUsable / ratio)
        while (canvas.height - drawnPx > 0) {
          pdf.addPage()
          const remainingPx = canvas.height - drawnPx
          const chunkPx = Math.min(remainingPx, fullSlicePx)
          addSlice(chunkPx, margin)
          if (chunkPx < fullSlicePx) break
        }
      }

      const safeFrom = (source || 'from').replace(/\s+/g, '-')
      const safeTo = (dest || 'to').replace(/\s+/g, '-')
      pdf.save(`travel-quote-${safeFrom}-to-${safeTo}.pdf`)
    } catch (err) {
      console.error('exportPDF error:', err)
      alert('Failed to generate PDF. Open the console for details.')
    } finally {
      document.body.classList.remove('pdf-mode')
    }
  }

  function save() {
    if (hasErrors) return
    const record = {
      source, dest, mode,
      travellers: Math.max(1, parseInt(travellers)||1),
      distanceKm,
      currency,
      tariff: tariffInInr,
      constraints: {
        includeDriver, driverPerDay, driverDays,
        includeHills, hillsPercent
      },
      costInInr: {
        base: round2(costInInrBase.base),
        distance: round2(costInInrBase.distance),
        perPerson: round2(costInInrBase.perPerson),
        driver: round2(driverCostInInr),
        hills: round2(hillsCostInInr),
        total: round2(totalInInr),
      },
      costDisplay: { ...display, currency },
      createdBy: 'local-user',
    }
    saveQuote(record)
    alert('Saved quote! Check the “Saved Quotes” page.')
  }

  return (
    <main className="container-2xl py-8 grid lg:grid-cols-3 gap-6">
      {/* LEFT — Inputs */}
      <section className="lg:col-span-2 space-y-6">
        {/* Top Summary */}
        <div className="card p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-slate-700 text-sm">
            <span className="font-semibold">{source || 'Source'}</span> → <span className="font-semibold">{dest || 'Destination'}</span>
            <span className="ml-2 text-slate-400">({distanceKm} km)</span>
          </div>
          <div className="flex items-center gap-2">
            <select className="input h-9" value={currency} onChange={(e)=>setCurrency(e.target.value)} aria-label="Currency">
              {Object.keys(CURRENCIES).map(k => <option key={k} value={k}>{k}</option>)}
            </select>
            <div className="px-3 py-1.5 rounded-full border border-slate-300 text-xs">Mode: {MODES[mode].label}</div>
            <div className="px-3 py-1.5 rounded-full border border-slate-300 text-xs">👥 {travellers}</div>
          </div>
        </div>

        {/* Presets */}
        <div className="card p-6">
          <SectionLabel title="Quick Presets" note="Click to auto-fill route & distance" />
          <div className="mt-3 flex flex-wrap gap-2">
            {PRESETS.map(p => (
              <Chip key={p.label} onClick={()=>applyPreset(p)}>{p.label}</Chip>
            ))}
          </div>
          <Help>New here? Click a preset, then adjust travellers/tariffs to see how the total changes.</Help>
        </div>

        {/* Trip details */}
        <div className="card p-6">
          <div className="flex items-start justify-between">
            <SectionLabel title="Trip Details" />
            <button className="px-3 py-1.5 rounded-xl border border-slate-300 text-sm hover:bg-slate-50" onClick={swapRoute} aria-label="Swap source and destination">↔ Swap</button>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 mt-3">
            <div>
              <label className="label" htmlFor="source">Source</label>
              <input id="source" className="input" value={source} onChange={(e)=>setSource(e.target.value)} placeholder="e.g., Chennai" aria-invalid={!!errors.source}/>
              <FieldError msg={errors.source} />
            </div>
            <div>
              <label className="label" htmlFor="dest">Destination</label>
              <input id="dest" className="input" value={dest} onChange={(e)=>setDest(e.target.value)} placeholder="e.g., Bengaluru" aria-invalid={!!errors.dest}/>
              <FieldError msg={errors.dest} />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 mt-4">
            <div>
              <SectionLabel title={`Travellers`} note={`${travellers}`} />
              <input type="range" min={1} max={12} value={travellers} onChange={(e)=>setTravellers(parseInt(e.target.value)||1)} className="w-full" aria-label="Travellers"/>
              <FieldError msg={errors.travellers} />
            </div>

            <div>
              <SectionLabel title="Distance Input Mode" />
              <div className="mt-2 inline-flex rounded-xl border border-slate-300 overflow-hidden" role="group" aria-label="Distance input mode">
                <button
                  className={`px-4 py-1.5 text-sm ${!useCoords ? 'bg-blue-600 text-white' : 'bg-white'}`}
                  onClick={()=>setUseCoords(false)}
                >Manual</button>
                <button
                  className={`px-4 py-1.5 text-sm border-l border-slate-300 ${useCoords ? 'bg-blue-600 text-white' : 'bg-white'}`}
                  onClick={()=>setUseCoords(true)}
                >Coordinates</button>
              </div>
            </div>
          </div>

          {!useCoords && (
            <div className="mt-4">
              <SectionLabel title="Distance (km)" note={`${manualDistanceKm}`} />
              <input type="range" min={1} max={2000} value={manualDistanceKm} onChange={(e)=>setManualDistanceKm(e.target.value)} className="w-full" aria-label="Distance in kilometers"/>
              <Help>Tip: Use the <b>road distance</b> from a maps app (not straight-line) for better accuracy.</Help>
              <FieldError msg={errors.distance} />
            </div>
          )}

          {useCoords && (
            <div className="mt-4 grid sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="label">Source Lat</label>
                    <input className="input" value={aLat} onChange={(e)=>setALat(e.target.value)} placeholder="e.g., 13.0827"/>
                  </div>
                  <div>
                    <label className="label">Source Lon</label>
                    <input className="input" value={aLon} onChange={(e)=>setALon(e.target.value)} placeholder="e.g., 80.2707"/>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="label">Dest Lat</label>
                    <input className="input" value={bLat} onChange={(e)=>setBLat(e.target.value)} placeholder="e.g., 12.9716"/>
                  </div>
                  <div>
                    <label className="label">Dest Lon</label>
                    <input className="input" value={bLon} onChange={(e)=>setBLon(e.target.value)} placeholder="e.g., 77.5946"/>
                  </div>
                </div>
                <p className="text-xs text-slate-500">Geodesic (straight-line) distance: <b>{distanceKm} km</b></p>
              </div>
            </div>
          )}
        </div>

        {/* Mode & Tariff */}
        <div className="card p-6">
          <SectionLabel title="Mode & Tariff (INR basis)" note="Edit INR; summary converts to selected currency" />
          <div className="mt-3 flex flex-wrap gap-2">
            {Object.values(MODES).map(m => (
              <Chip key={m.key} active={mode===m.key} onClick={()=>setMode(m.key)}>
                {m.label}
              </Chip>
            ))}
          </div>

          {/* ML Tariff Toggle */}
          <div className="mt-3 flex items-center justify-between rounded-xl border border-slate-200 bg-white/60 p-3">
            <div>
              <div className="text-sm font-medium text-slate-700">Use ML Tariff</div>
              <div className="text-xs text-slate-500">
                Fetch predicted <b>base</b>, <b>per-km</b>, and <b>per-person</b> from the ML service (INR basis).
              </div>
            </div>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={useML}
                onChange={(e) => setUseML(e.target.checked)}
                disabled={mlLoading}
              />
              <span className={`px-3 py-1.5 rounded-full text-xs ${useML ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                {mlLoading ? 'Fetching…' : (useML ? 'On' : 'Off')}
              </span>
            </label>
          </div>

          {useML && (
            <div className="mt-2">
              <button
                className={`px-3 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-sm ${mlLoading ? 'opacity-60 cursor-not-allowed' : ''}`}
                onClick={fetchMlTariff}
                disabled={mlLoading}
                title="Re-fetch ML tariff with current inputs"
              >
                {mlLoading ? 'Updating…' : 'Refresh ML Tariff'}
              </button>
            </div>
          )}

          <div className="grid sm:grid-cols-3 gap-4 mt-4">
            <div>
              <label className="label">Base Fare (INR)</label>
              <input className="input" placeholder={`${MODES[mode].base}`} value={customBase} onChange={(e)=>setCustomBase(e.target.value)} />
              <Help>Fixed charge per trip.</Help>
            </div>
            <div>
              <label className="label">Per Km (INR)</label>
              <input className="input" placeholder={`${MODES[mode].perKm}`} value={customPerKm} onChange={(e)=>setCustomPerKm(e.target.value)} />
              <Help>Rate × road distance.</Help>
            </div>
            <div>
              <label className="label">Per Person (INR)</label>
              <input className="input" placeholder={`${MODES[mode].perPerson}`} value={customPerPerson} onChange={(e)=>setCustomPerPerson(e.target.value)} />
              <Help>Extra per traveller (if any).</Help>
            </div>
          </div>

          <p className="text-xs text-slate-500 mt-2">Total = Base + (PerKm × DistanceKm) + (PerPerson × Travellers) + Driver + Hills</p>

          <div className="flex gap-3 mt-4">
            <button className="px-4 py-2 rounded-xl border border-slate-300 hover:bg-slate-50" onClick={resetTariff}>Reset Tariff</button>
          </div>
        </div>

        {/* Constraints */}
        <div className="card p-6">
          <SectionLabel title="Optional Constraints" note="Add common surcharges" />

          {/* Driver */}
          <div className="mt-3">
            <label className="inline-flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={includeDriver} onChange={(e)=>setIncludeDriver(e.target.checked)} />
              Include driver charges
            </label>
            {includeDriver && (
              <div className="mt-3 grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">Driver Allowance per Day (INR)</label>
                  <input className="input" type="number" min={0} value={driverPerDay} onChange={(e)=>setDriverPerDay(e.target.value)} />
                  <FieldError msg={errors.driverPerDay} />
                </div>
                <div>
                  <label className="label">No. of Days</label>
                  <input className="input" type="number" min={1} value={driverDays} onChange={(e)=>setDriverDays(e.target.value)} />
                  <FieldError msg={errors.driverDays} />
                </div>
              </div>
            )}
            <Help>Useful for outstation trips where driver bata/allowance applies.</Help>
          </div>

          {/* Hills */}
          <div className="mt-4">
            <label className="inline-flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={includeHills} onChange={(e)=>setIncludeHills(e.target.checked)} />
              Include hills / ghat surcharge
            </label>
            {includeHills && (
              <div className="mt-3 grid sm:grid-cols-3 max-w-md gap-4">
                <div>
                  <label className="label">Percentage (%)</label>
                  <input className="input" type="number" min={0} max={100} value={hillsPercent} onChange={(e)=>setHillsPercent(e.target.value)} />
                  <FieldError msg={errors.hillsPercent} />
                </div>
                <div className="sm:col-span-2">
                  <Help>Applied on the <b>distance component</b> only (not on base or per-person tariffs).</Help>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* RIGHT — Output */}
      <aside className="space-y-6 lg:sticky lg:top-6 lg:self-start">
        <div ref={printableRef} className="card p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Estimate</h2>
              <p className="text-sm text-slate-600">
                {source || '—'} → {dest || '—'} · {MODES[mode].label} · {travellers} traveller(s)
              </p>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs border-slate-300 text-slate-600">
              {distanceKm} km · {currency}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4 mt-6">
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-xs text-slate-500">Base</p>
              <p className="text-xl font-semibold">{sym} {display.base}</p>
            </div>
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-xs text-slate-500">Distance</p>
              <p className="text-xl font-semibold">{sym} {display.distance}</p>
            </div>
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-xs text-slate-500">Per Person</p>
              <p className="text-xl font-semibold">{sym} {display.perPerson}</p>
            </div>
            {includeDriver && (
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-xs text-slate-500">Driver</p>
                <p className="text-xl font-semibold">{sym} {display.driver}</p>
              </div>
            )}
            {includeHills && (
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-xs text-slate-500">Hills / Ghat</p>
                <p className="text-xl font-semibold">{sym} {display.hills}</p>
              </div>
            )}
            <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 col-span-2">
              <p className="text-xs text-blue-600">Estimated Total</p>
              <p className="text-2xl font-bold text-blue-700">{sym} {display.total}</p>
              <p className="text-xs text-blue-700/80 mt-1">≈ {sym} {perHead} per traveller</p>
            </div>
          </div>

          <div className="h-64 mt-6">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={60}
                  outerRadius={95}
                  paddingAngle={4}
                  startAngle={90}
                  endAngle={-270}
                  isAnimationActive
                >
                  {chartData.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
                <Legend verticalAlign="bottom" height={24} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="flex gap-3">
          <button className={`btn btn-primary flex-1 ${hasErrors ? 'opacity-60 cursor-not-allowed' : ''}`} onClick={exportPDF} disabled={hasErrors}>
            Download PDF Quote
          </button>
          <button className={`btn btn-ghost ${hasErrors ? 'opacity-60 cursor-not-allowed' : ''}`} onClick={save} disabled={hasErrors}>
            Save Quote
          </button>
        </div>

        {!hasErrors ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700">
            ✅ Ready! Download or save your quote.
          </div>
        ) : (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-700">
            ⚠️ Fix the fields marked above to proceed.
          </div>
        )}

        <div className="text-xs text-slate-500">
          <p><b>Note:</b> Real-world pricing may vary due to tolls, peak-time, car type/class, and taxes.</p>
        </div>
      </aside>
    </main>
  )
}
