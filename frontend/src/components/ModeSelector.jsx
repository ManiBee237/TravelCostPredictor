import React from 'react'
import { MODES } from '../lib/model.js'

export default function ModeSelector({ mode, setMode }) {
  return (
    <div className="flex flex-wrap gap-2">
      {Object.values(MODES).map(m => (
        <button key={m.key}
          onClick={() => setMode(m.key)}
          className={`btn ${mode === m.key ? 'btn-primary' : 'btn-ghost'}`}>
          {m.label}
        </button>
      ))}
    </div>
  )
}
