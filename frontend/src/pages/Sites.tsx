import React from 'react'
import useSWR from 'swr'
import { api } from '../api'

export default function Sites() {
  const { data } = useSWR('/sites', () => api.get('/sites'))
  return (
    <div>
      <h2>Sites</h2>
      <pre>{data ? JSON.stringify(data, null, 2) : 'loading...'}</pre>
    </div>
  )
}
