// src/pages/About.jsx
import React, { useState } from 'react'
import { NavLink } from 'react-router-dom'

function FAQ({ q, a }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="rounded-2xl border border-slate-200 bg-white/70 backdrop-blur-xl">
      <button
        onClick={() => setOpen(!open)}
        className="w-full text-left px-4 py-3 flex items-center justify-between"
      >
        <span className="font-medium text-slate-800">{q}</span>
        <span className="text-slate-400">{open ? '−' : '+'}</span>
      </button>
      {open && (
        <div className="px-4 pb-4 text-sm text-slate-600">
          {a}
        </div>
      )}
    </div>
  )
}

export default function About() {
  return (
    <div className="container-2xl py-10 space-y-8">
      {/* Hero */}
      <div className="rounded-2xl border border-slate-200 bg-gradient-to-r from-indigo-600 via-sky-500 to-blue-400 p-[1px] shadow-lg overflow-hidden">
        <div className="rounded-2xl bg-white/70 backdrop-blur-xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">About Travel Cost Predictor</h1>
            <p className="text-sm text-slate-600 mt-1">
              Plan smarter, budget faster. Estimate, compare, and save trip quotes with a clean, modern UI.
            </p>
          </div>
          <div className="flex gap-2">
            <NavLink to="/" className="px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 text-sm">
              Go to Estimate
            </NavLink>
            <NavLink to="/compare" className="px-4 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-sm">
              Open Compare
            </NavLink>
          </div>
        </div>
      </div>

      {/* What it is */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="rounded-3xl bg-white/70 backdrop-blur-xl border border-slate-200 p-6 shadow-md">
          <h3 className="text-sm font-semibold text-slate-700">What is this?</h3>
          <p className="text-sm text-slate-600 mt-2">
            <b>Travel Cost Predictor</b> is a lightweight web app to estimate trip costs across modes
            (Car, Bus, Train, Flight), apply common surcharges (driver allowance, hills/ghat), and export/share quotes.
          </p>
        </div>

        <div className="rounded-3xl bg-white/70 backdrop-blur-xl border border-slate-200 p-6 shadow-md">
          <h3 className="text-sm font-semibold text-slate-700">How it works</h3>
          <ul className="list-disc pl-5 text-sm text-slate-600 mt-2 space-y-1">
            <li><b>Estimate:</b> Base + (Per-Km × Distance) + (Per-Person × Travellers) + Driver + Hills</li>
            <li><b>Compare:</b> Side-by-side cards with donut & sparkline trends, highlights the cheapest mode</li>
            <li><b>Save:</b> Store quotes locally, filter & manage them in Saved Quotes</li>
            <li><b>Export:</b> One-click PDF with clean layout for sharing</li>
          </ul>
        </div>

        <div className="rounded-3xl bg-white/70 backdrop-blur-xl border border-slate-200 p-6 shadow-md">
          <h3 className="text-sm font-semibold text-slate-700">Under the hood</h3>
          <ul className="list-disc pl-5 text-sm text-slate-600 mt-2 space-y-1">
            <li>Frontend: <b>Vite</b> + <b>React</b> + <b>Tailwind</b></li>
            <li>Charts: <b>recharts</b> (donut, trend sparkline)</li>
            <li>PDF: <b>jsPDF</b> + <b>html2canvas</b> (foreignObject rendering)</li>
            <li>State & Storage: localStorage for quotes and preferences</li>
          </ul>
        </div>
      </div>

      {/* ML note & features */}
      <div className="rounded-3xl bg-white/70 backdrop-blur-xl border border-slate-200 p-6 shadow-md">
        <div className="grid lg:grid-cols-2 gap-6">
          <div>
            <h3 className="text-sm font-semibold text-slate-700">ML angle (optional)</h3>
            <p className="text-sm text-slate-600 mt-2">
              The current model uses transparent rule-based pricing. You can swap in a simple
              <b> Linear Regression </b> to learn <i>per-km</i> and <i>base</i> from historical trip data,
              or cluster typical routes for better presets later. The UI is ready—just plug a backend API
              that returns <code>{'{ base, perKm, perPerson }'}</code> for the selected mode.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-700">Key features</h3>
            <div className="grid sm:grid-cols-2 gap-3 mt-3 text-sm">
              {[
                'Quick presets',
                'Cheapest mode highlight',
                'Driver & hills surcharges',
                'Sparkline trends',
                'Currency switch (INR/USD)',
                'PDF export',
                'Local quote history',
                'Settings for defaults',
              ].map((t) => (
                <div key={t} className="rounded-xl border border-slate-200 px-3 py-2 bg-white/60">{t}</div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Privacy / data */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-3xl bg-white/70 backdrop-blur-xl border border-slate-200 p-6 shadow-md">
          <h3 className="text-sm font-semibold text-slate-700">Privacy</h3>
          <p className="text-sm text-slate-600 mt-2">
            Your data never leaves your browser. Quotes and preferences are stored in <b>localStorage</b>.
            You can export/import settings, and clear quotes anytime.
          </p>
          <div className="mt-3 flex gap-2">
            <NavLink to="/saved" className="px-3 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-sm">
              Manage Quotes
            </NavLink>
            <NavLink to="/settings" className="px-3 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-sm">
              Open Settings
            </NavLink>
          </div>
        </div>

        <div className="rounded-3xl bg-white/70 backdrop-blur-xl border border-slate-200 p-6 shadow-md">
          <h3 className="text-sm font-semibold text-slate-700">Why we built this</h3>
          <p className="text-sm text-slate-600 mt-2">
            Budgeting a trip shouldn’t be a spreadsheet chore. This tool gives a fast, visual breakdown and a
            shareable quote for teams, families, or tour agencies—without any sign-up or backend.
          </p>
        </div>
      </div>

      {/* FAQ */}
      <div className="rounded-3xl bg-white/70 backdrop-blur-xl border border-slate-200 p-6 shadow-md">
        <h3 className="text-sm font-semibold text-slate-700 mb-3">FAQs</h3>
        <div className="grid md:grid-cols-2 gap-3">
          <FAQ
            q="Are tolls, night halts, or taxes included?"
            a="Not by default. Add them via driver allowance and hills/ghat surcharge. You can also adjust tariffs (base/per-km/per-person) to reflect local rates."
          />
          <FAQ
            q="Can I use my own currency?"
            a="Currently INR and USD are available. You can add more in code (CURRENCIES map) or expose a rate input in Settings."
          />
          <FAQ
            q="Why does the PDF look different from the screen?"
            a="For broad browser support, PDFs use a safe color palette and image rendering. Layout and numbers remain accurate."
          />
          <FAQ
            q="How do I reset everything?"
            a={<span>Open <NavLink to="/settings" className="text-blue-600 underline">Settings</NavLink> and click <b>Reset to Defaults</b>. You can also clear saved quotes from the Saved Quotes page.</span>}
          />
        </div>
      </div>

      {/* CTA */}
      <div className="rounded-2xl bg-gradient-to-r from-sky-500 via-indigo-500 to-blue-600 p-[1px]">
        <div className="rounded-2xl bg-white/90 backdrop-blur-xl p-5 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="text-sm text-slate-700">
            Ready to plan a trip? Start with presets, tweak tariffs, and export a polished PDF quote.
          </div>
          <div className="flex gap-2">
            <NavLink to="/" className="px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 text-sm">
              Create an Estimate
            </NavLink>
            <NavLink to="/compare" className="px-4 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-sm">
              Compare Modes
            </NavLink>
          </div>
        </div>
      </div>
    </div>
  )
}
