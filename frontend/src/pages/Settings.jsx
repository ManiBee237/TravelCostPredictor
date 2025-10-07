import React, { useEffect, useRef, useState } from 'react'
import { getPrefs, savePrefs, DEFAULT_PREFS, exportPrefs, importPrefs, applyTheme } from '../lib/prefs.js'
import { MODES } from '../lib/model.js'

const CURRENCIES = { INR: '₹', USD: '$' }

export default function Settings() {
  const [prefs, setPrefs] = useState(getPrefs())
  const fileRef = useRef(null)

  useEffect(() => {
    // ensure theme applied when landing on settings
    applyTheme(prefs.theme)
  }, [])

  function update(partial) {
    setPrefs(p => ({ ...p, ...partial }))
  }

  function handleSave() {
    const next = savePrefs(prefs)
    setPrefs(next)
    alert('Settings saved ✅')
  }

  function handleReset() {
    if (!confirm('Reset all settings to defaults?')) return
    const next = savePrefs({ ...DEFAULT_PREFS })
    setPrefs(next)
  }

  function onExport() {
    exportPrefs()
  }

  function onImportClick() {
    fileRef.current?.click()
  }

  async function onImportFile(e) {
    const f = e.target.files?.[0]
    if (!f) return
    try {
      const next = await importPrefs(f)
      setPrefs(next)
      alert('Settings imported ✅')
    } catch (e1) {
      console.error(e1)
      alert('Import failed. Make sure the file is a valid JSON settings export.')
    } finally {
      e.target.value = ''
    }
  }

  return (
    <div className="container-2xl py-10 space-y-8">
      {/* Header */}
      <div className="rounded-2xl border border-slate-200 bg-gradient-to-r from-indigo-600 via-sky-500 to-blue-400 p-[1px] shadow-lg">
        <div className="rounded-2xl bg-white/70 backdrop-blur-xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">Settings</h1>
            <p className="text-sm text-slate-600">Customize defaults, theme, and storage behavior.</p>
          </div>
          <div className="flex gap-2">
            <button className="px-3 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-sm" onClick={onExport}>
              Export
            </button>
            <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={onImportFile}/>
            <button className="px-3 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-sm" onClick={onImportClick}>
              Import
            </button>
            <button className="px-3 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 text-sm" onClick={handleSave}>
              Save
            </button>
          </div>
        </div>
      </div>

      {/* Theme & Currency */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="rounded-3xl bg-white/70 backdrop-blur-xl border border-slate-200 p-6 shadow-md">
          <h3 className="text-sm font-semibold text-slate-700">Appearance</h3>
          <label className="label mt-3">Theme</label>
          <div className="inline-flex rounded-xl overflow-hidden border border-slate-200">
            {['system','light','dark'].map(k => (
              <button
                key={k}
                onClick={()=>update({ theme: k })}
                className={`px-4 py-2 text-sm ${prefs.theme===k ? 'bg-blue-600 text-white' : 'bg-white hover:bg-slate-50'}`}
              >
                {k[0].toUpperCase() + k.slice(1)}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-3xl bg-white/70 backdrop-blur-xl border border-slate-200 p-6 shadow-md">
          <h3 className="text-sm font-semibold text-slate-700">Currency</h3>
          <label className="label mt-3">Default Currency</label>
          <select className="input h-9 rounded-lg border-slate-300"
                  value={prefs.currency}
                  onChange={(e)=>update({ currency: e.target.value })}>
            {Object.keys(CURRENCIES).map(k => (
              <option key={k} value={k}>{k} ({CURRENCIES[k]})</option>
            ))}
          </select>
        </div>

        <div className="rounded-3xl bg-white/70 backdrop-blur-xl border border-slate-200 p-6 shadow-md">
          <h3 className="text-sm font-semibold text-slate-700">Quotes Storage</h3>
          <label className="label mt-3">Keep last N quotes</label>
          <input className="input rounded-lg border-slate-300" type="number" min={10} max={1000}
                 value={prefs.quoteRetention}
                 onChange={(e)=>update({ quoteRetention: Math.max(10, Math.min(1000, parseInt(e.target.value)||200)) })}/>
          <p className="text-xs text-slate-500 mt-2">Older quotes beyond this limit will be trimmed automatically.</p>
        </div>
      </div>

      {/* Defaults applied on Estimate */}
      <div className="rounded-3xl bg-white/70 backdrop-blur-xl border border-slate-200 p-6 shadow-md">
        <h3 className="text-sm font-semibold text-slate-700">Estimate Defaults</h3>

        <div className="grid md:grid-cols-4 gap-4 mt-3">
          <div>
            <label className="label">Default Mode</label>
            <select className="input rounded-lg border-slate-300"
                    value={prefs.defaultMode}
                    onChange={(e)=>update({ defaultMode: e.target.value })}>
              {Object.values(MODES).map(m => (
                <option key={m.key} value={m.key}>{m.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="label">Default Travellers</label>
            <input className="input rounded-lg border-slate-300" type="number" min={1} max={12}
                   value={prefs.defaultTravellers}
                   onChange={(e)=>update({ defaultTravellers: Math.max(1, Math.min(12, parseInt(e.target.value)||1)) })}/>
          </div>

          <div>
            <label className="label">Distance Slider Max (km)</label>
            <input className="input rounded-lg border-slate-300" type="number" min={200} max={5000}
                   value={prefs.distanceMax}
                   onChange={(e)=>update({ distanceMax: Math.max(200, Math.min(5000, parseInt(e.target.value)||2000)) })}/>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-6 mt-6">
          <div>
            <label className="inline-flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={prefs.includeDriverDefault}
                     onChange={(e)=>update({ includeDriverDefault: e.target.checked })}/>
              Include driver by default
            </label>
            {prefs.includeDriverDefault && (
              <div className="grid grid-cols-2 gap-3 mt-2">
                <div>
                  <label className="label">Driver/day (INR)</label>
                  <input className="input rounded-lg border-slate-300" type="number" min={0}
                         value={prefs.driverPerDayDefault}
                         onChange={(e)=>update({ driverPerDayDefault: Math.max(0, parseInt(e.target.value)||0) })}/>
                </div>
                <div>
                  <label className="label">Days</label>
                  <input className="input rounded-lg border-slate-300" type="number" min={1}
                         value={prefs.driverDaysDefault}
                         onChange={(e)=>update({ driverDaysDefault: Math.max(1, parseInt(e.target.value)||1) })}/>
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="inline-flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={prefs.includeHillsDefault}
                     onChange={(e)=>update({ includeHillsDefault: e.target.checked })}/>
              Include hills surcharge by default
            </label>
            {prefs.includeHillsDefault && (
              <div className="mt-2 max-w-[220px]">
                <label className="label">Hills %</label>
                <input className="input rounded-lg border-slate-300" type="number" min={0} max={100}
                       value={prefs.hillsPercentDefault}
                       onChange={(e)=>update({ hillsPercentDefault: Math.max(0, Math.min(100, parseInt(e.target.value)||0)) })}/>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 p-3 text-xs text-slate-600">
            These values pre-fill on the Estimate page for new routes/sessions. You can override them per quote.
          </div>
        </div>

        <div className="mt-6 flex gap-2">
          <button className="px-3 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 text-sm" onClick={handleSave}>
            Save Settings
          </button>
          <button className="px-3 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-sm" onClick={handleReset}>
            Reset to Defaults
          </button>
        </div>
      </div>
    </div>
  )
}
