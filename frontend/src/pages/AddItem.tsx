import React, { useState } from 'react'
import { api } from '../api'

export default function AddItem() {
  const [name, setName] = useState('')
  const [tags, setTags] = useState('')

  async function save() {
    await api.post('/items', { name, tags })
    alert('saved (demo)')
  }

  return (
    <div>
      <h2>Add Item</h2>
      <label>Name</label>
      <input value={name} onChange={e => setName(e.target.value)} />
      <label>Tags (comma)</label>
      <input value={tags} onChange={e => setTags(e.target.value)} />
      <button onClick={save}>Save</button>
    </div>
  )
}
