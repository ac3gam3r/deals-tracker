import React, { useState } from 'react'
import { api } from '../api'

export default function AddSite() {
  const [name, setName] = useState('')
  const [baseUrl, setBaseUrl] = useState('')
  const [selectors, setSelectors] = useState('{"list":".result","title":"h2","price":".price","link":"a"}')

  async function save() {
    await api.post('/sites', { name, baseUrl, selectors })
    alert('saved (demo)')
  }

  return (
    <div>
      <h2>Add Site</h2>
      <label>Name</label>
      <input value={name} onChange={e => setName(e.target.value)} />
      <label>Base URL</label>
      <input value={baseUrl} onChange={e => setBaseUrl(e.target.value)} />
      <label>Selectors (JSON)</label>
      <textarea value={selectors} onChange={e => setSelectors(e.target.value)} />
      <button onClick={save}>Save</button>
    </div>
  )
}
