import React from 'react'
import useSWR from 'swr'
import { api } from '../api'

export default function Items() {
  const { data } = useSWR('/items', () => api.get('/items'))
  return (
    <div>
      <h2>Items</h2>
      <pre>{data ? JSON.stringify(data, null, 2) : 'loading...'}</pre>
    </div>
  )
}
