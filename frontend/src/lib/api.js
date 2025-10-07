const BASE = import.meta.env.VITE_ML_BASE || 'http://localhost:4000'

export async function mlPredict(payload) {
  const res = await fetch(`${BASE}/ml/predict`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  })
  if (!res.ok) throw new Error(await res.text())
  return res.json()
}

export async function mlTrain(rows) {
  const res = await fetch(`${BASE}/ml/train`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rows })
  })
  if (!res.ok) throw new Error(await res.text())
  return res.json()
}

export async function mlTrainSample() {
  const res = await fetch(`${BASE}/ml/train-sample`, { method: 'POST' })
  if (!res.ok) throw new Error(await res.text())
  return res.json()
}

export async function mlModes() {
  const res = await fetch(`${BASE}/ml/modes`)
  if (!res.ok) throw new Error(await res.text())
  return res.json()
}

export async function mlHealth() {
  const res = await fetch(`${BASE}/health`)
  if (!res.ok) throw new Error(await res.text())
  return res.json()
}
