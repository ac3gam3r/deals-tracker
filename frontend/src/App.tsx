import React from 'react'
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom'
import Dashboard from './pages/Dashboard'
import Items from './pages/Items'
import Sites from './pages/Sites'
import AddSite from './pages/AddSite'
import AddItem from './pages/AddItem'
import { initPush } from './push'

export default function App() {
  React.useEffect(() => {
    initPush().catch(() => {})
  }, [])

  return (
    <BrowserRouter>
      <div className="app">
        <header>
          <h1>Deals Tracker</h1>
          <nav>
            <Link to="/">Dashboard</Link>
            <Link to="/items">Items</Link>
            <Link to="/sites">Sites</Link>
          </nav>
        </header>
        <main>
          <section className="controls">
            <Link to="/items/new"><button>Add Item</button></Link>
            <Link to="/sites/new"><button>Add Site</button></Link>
          </section>
          <section className="content">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/items" element={<Items />} />
              <Route path="/items/new" element={<AddItem />} />
              <Route path="/sites" element={<Sites />} />
              <Route path="/sites/new" element={<AddSite />} />
            </Routes>
          </section>
        </main>
      </div>
    </BrowserRouter>
  )
}
