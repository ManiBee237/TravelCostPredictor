import express from 'express'
import cors from 'cors'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import dotenv from 'dotenv'
import { trainMode, predictMode, listModels } from './ml/model.js'

dotenv.config()
const app = express()
app.use(cors())
app.use(express.json({ limit: '2mb' }))

const __dirname = path.dirname(fileURLToPath(import.meta.url))

app.get('/health', (_req, res) => res.json({ ok: true }))

// GET which models exist
app.get('/ml/modes', (_req, res) => {
  res.json({ models: listModels() })
})

// Train models per mode
// Body: { rows: [ { mode, distanceKm, travellers, driverPerDay, driverDays, hillsPercent, totalInInr } ] }
app.post('/ml/train', async (req, res) => {
  try {
    const rows = Array.isArray(req.body?.rows) ? req.body.rows : []
    if (!rows.length) return res.status(400).json({ error: 'rows[] required' })

    const byMode = {}
    for (const r of rows) {
      if (!r.mode) continue
      byMode[r.mode] ||= []
      byMode[r.mode].push(r)
    }

    const trained = []
    for (const [mode, arr] of Object.entries(byMode)) {
      const m = trainMode(mode, arr)
      trained.push({ mode, rows: m.rows, trainedAt: m.trainedAt })
    }
    res.json({ ok: true, trained })
  } catch (e) {
    console.error(e)
    res.status(500).json({ error: e.message || 'train failed' })
  }
})

// Predict
// Body: { mode, distanceKm, travellers, driverPerDay, driverDays, hillsPercent }
app.post('/ml/predict', async (req, res) => {
  try {
    const { mode, ...row } = req.body || {}
    if (!mode) return res.status(400).json({ error: 'mode required' })
    const out = predictMode(mode, row)
    res.json(out)
  } catch (e) {
    res.status(400).json({ error: e.message || 'predict failed' })
  }
})

// Quick helper to train from sample file
app.post('/ml/train-sample', (_req, res) => {
  try {
    const sample = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'sample-training.json'), 'utf-8'))
    const byMode = {}
    for (const r of sample) {
      byMode[r.mode] ||= []
      byMode[r.mode].push(r)
    }
    const trained = []
    for (const [mode, arr] of Object.entries(byMode)) {
      const m = trainMode(mode, arr)
      trained.push({ mode, rows: m.rows, trainedAt: m.trainedAt })
    }
    res.json({ ok: true, trained })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

const PORT = process.env.PORT || 4000
app.listen(PORT, () => {
  console.log(`ML service listening on http://localhost:${PORT}`)
})
