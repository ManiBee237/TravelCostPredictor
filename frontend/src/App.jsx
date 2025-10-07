import React from 'react'
import { Routes, Route } from 'react-router-dom'
import NavBar from './components/NavBar.jsx'
import Estimate from './pages/Estimate.jsx'
import Compare from './pages/Compare.jsx'
import SavedQuotes from './pages/SavedQuotes.jsx'
import Settings from './pages/Settings.jsx'
import About from './pages/About.jsx'
import Models from './pages/Models.jsx'
import MLTrain from './pages/MLTrain.jsx'

export default function App() {
  return (
    <div className="min-h-screen flex flex-col">
      <NavBar />
      <div className="flex-grow">
        <Routes>
          <Route path="/" element={<Estimate />} />
          <Route path="/compare" element={<Compare />} />
          <Route path="/quotes" element={<SavedQuotes />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/about" element={<About />} />
          <Route path="/models" element={<Models />} />
          <Route path="/ml-train" element={<MLTrain />} />
        </Routes>
      </div>
    </div>
  )
}
