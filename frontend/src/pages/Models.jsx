import React, { useEffect, useState } from 'react'
import { mlModes, mlHealth, mlTrainSample } from '../lib/api.js'

export default function Models() {
  const [health, setHealth] = useState(null)
  const [models, setModels] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function refresh() {
    try {
      setError('')
      const h = await mlHealth()
      setHealth(h)
      const m = await mlModes()
      setModels(m.models || [])
    } catch (e) {
      setError('Backend not reachable. Check VITE_ML_BASE and server.')
    }
  }

  async function trainSample() {
    try {
      setBusy(true)
      await mlTrainSample()
      await refresh()
      alert('Sample models trained ✅')
    } catch (e) {
      alert('Training failed. Open console for details.')
      console.error(e)
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => { refresh() }, [])

  return (
    <div className="container-2xl py-10 space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-gradient-to-r from-indigo-600 via-sky-500 to-blue-400 p-[1px] shadow-lg">
        <div className="rounded-2xl bg-white/70 backdrop-blur-xl p-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">ML Models</h1>
            <p className="text-sm text-slate-600">Check backend health and which modes are trained.</p>
          </div>
          <div className="flex gap-2">
            <button className="px-3 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-sm" onClick={refresh}>Refresh</button>
            <button
              className={`px-3 py-2 rounded-lg ${busy ? 'bg-slate-400' : 'bg-blue-600 hover:bg-blue-700'} text-white text-sm`}
              onClick={trainSample}
              disabled={busy}
              title="Train quick sample models on the server"
            >
              Train Sample
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-700 text-sm">{error}</div>
      )}

      <div className="rounded-3xl bg-white/70 backdrop-blur-xl border border-slate-200 p-6 shadow-md">
        <h3 className="text-sm font-semibold text-slate-700">Backend</h3>
        <div className="mt-2 text-sm text-slate-600">
          Status: {health?.ok ? <span className="text-emerald-600 font-medium">Healthy</span> : <span className="text-slate-500">Unknown</span>}
        </div>
      </div>

      <div className="rounded-3xl bg-white/70 backdrop-blur-xl border border-slate-200 p-6 shadow-md">
        <h3 className="text-sm font-semibold text-slate-700 mb-3">Trained Modes</h3>
        {(!models || models.length === 0) ? (
          <div className="text-slate-500 text-sm">No trained models yet. Click <b>Train Sample</b> or upload your own data.</div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {models.map(m => (
              <div key={m.mode} className="rounded-xl border border-slate-200 p-4 bg-white/60">
                <div className="text-slate-800 font-medium uppercase">{m.mode}</div>
                <div className="text-xs text-slate-500 mt-1">Rows: {m.rows}</div>
                <div className="text-xs text-slate-500">Trained: {new Date(m.trainedAt).toLocaleString()}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
