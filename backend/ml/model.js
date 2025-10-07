// ml/model.js
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { makeFeatures, fields, MODES } from './featurize.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const MODELS_DIR = path.join(__dirname, '..', 'models')
if (!fs.existsSync(MODELS_DIR)) fs.mkdirSync(MODELS_DIR, { recursive: true })

function dot(a, b) {
  let s = 0
  for (let i = 0; i < a.length; i++) s += a[i] * b[i]
  return s
}

// Matrix helpers
function transpose(A) {
  const m = A.length, n = A[0].length
  const T = Array.from({ length: n }, () => Array(m).fill(0))
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) T[j][i] = A[i][j]
  return T
}

function matmul(A, B) {
  const m = A.length, n = A[0].length, p = B[0].length
  const C = Array.from({ length: m }, () => Array(p).fill(0))
  for (let i = 0; i < m; i++) {
    for (let k = 0; k < n; k++) {
      const aik = A[i][k]
      for (let j = 0; j < p; j++) C[i][j] += aik * B[k][j]
    }
  }
  return C
}

// Solve Ax = b with Gaussian elimination
function solve(A, b) {
  const n = A.length
  // Augment
  const M = A.map((row, i) => [...row, b[i]])
  for (let i = 0; i < n; i++) {
    // pivot
    let max = i
    for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[max][i])) max = r
    if (Math.abs(M[max][i]) < 1e-12) throw new Error('Singular matrix')
    if (max !== i) [M[i], M[max]] = [M[max], M[i]]

    // normalize
    const pivot = M[i][i]
    for (let j = i; j <= n; j++) M[i][j] /= pivot

    // eliminate
    for (let r = 0; r < n; r++) {
      if (r === i) continue
      const f = M[r][i]
      for (let j = i; j <= n; j++) M[r][j] -= f * M[i][j]
    }
  }
  // solution
  return M.map(row => row[n])
}

function pseudoInverseNormalEq(X, y, ridge = 1e-6) {
  // w = (X^T X + λI)^(-1) X^T y
  const XT = transpose(X)
  const XTX = matmul(XT, X)
  const n = XTX.length
  for (let i = 0; i < n; i++) XTX[i][i] += ridge

  const XTy = matmul(XT, y.map(v => [v])) // column
  // Solve XTX * w = XTy
  const w = solve(XTX, XTy.map(r => r[0]))
  return w
}

export function loadModel(mode) {
  const file = path.join(MODELS_DIR, `${mode}.json`)
  if (!fs.existsSync(file)) return null
  const parsed = JSON.parse(fs.readFileSync(file, 'utf-8'))
  return parsed
}

export function saveModel(mode, model) {
  const file = path.join(MODELS_DIR, `${mode}.json`)
  fs.writeFileSync(file, JSON.stringify(model, null, 2))
}

export function trainMode(mode, rows) {
  if (!MODES.includes(mode)) throw new Error(`Unknown mode: ${mode}`)
  const X = []
  const y = []
  let used = 0

  for (const r of rows) {
    if (Number.isFinite(r.totalInInr ?? r.total)) {
      const yy = Number(r.totalInInr ?? r.total)
      const phi = makeFeatures(r)
      X.push(phi)
      y.push(yy)
      used++
    }
  }
  if (used < fields().length) throw new Error(`Not enough rows to train ${mode} (need ≥ ${fields().length})`)

  const w = pseudoInverseNormalEq(X, y)
  const f = fields()
  const model = {
    mode,
    fields: f,
    weights: w,
    rows: used,
    trainedAt: new Date().toISOString()
  }
  saveModel(mode, model)
  return model
}

export function predictMode(mode, row) {
  const model = loadModel(mode)
  if (!model) throw new Error(`Model for ${mode} not trained yet`)
  const phi = makeFeatures(row)
  const yhat = dot(phi, model.weights)

  // Try to infer tariff-ish pieces from weights (purely heuristic):
  // distance coeff ~ perKm; travellers coeff ~ perPerson; intercept ~ base-ish
  const [w0, wDist, wTrav, wDays, wDriverPerDay, wHillsPct] = model.weights
  const base = Math.max(0, w0)
  const perKm = Math.max(0, wDist)
  const perPerson = Math.max(0, wTrav)

  return {
    mode,
    totalInInr: Math.max(0, yhat),
    inferredTariff: { base, perKm, perPerson },
    weights: model.weights,
    fields: model.fields,
    trainedAt: model.trainedAt,
  }
}

export function listModels() {
  const out = []
  for (const m of MODES) {
    const mm = loadModel(m)
    if (mm) out.push({ mode: m, rows: mm.rows, trainedAt: mm.trainedAt })
  }
  return out
}
