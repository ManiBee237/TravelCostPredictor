import React from 'react'
import { Link, NavLink } from 'react-router-dom'

const nav = [
  { to: '/', label: 'Estimate' },
  { to: '/compare', label: 'Compare' },
  { to: '/quotes', label: 'Saved Quotes' },
  { to: '/settings', label: 'Settings' },
  { to: '/about', label: 'About' },
  { to: '/models', label: 'Models' },
  { to: '/ml-train', label: 'ML Train' },
]

export default function NavBar() {
  return (
    <header className="bg-gradient-to-r from-blue-600 to-sky-500 text-white shadow">
      <div className="container-2xl py-4 flex items-center justify-between">
        <Link to="/" className="text-2xl font-semibold">🚌 Travel Cost Predictor</Link>
        <nav className="flex gap-4">
          {nav.map(n => (
            <NavLink key={n.to} to={n.to}
              className={({ isActive }) =>
                `px-3 py-1.5 rounded-lg hover:bg-white/10 ${isActive ? 'bg-white/20' : ''}`
              }>
              {n.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  )
}
