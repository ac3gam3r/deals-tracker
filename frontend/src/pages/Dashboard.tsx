import React from 'react'
import useSWR from 'swr'
import { api } from '../api'

export default function Dashboard() {
  const { data } = useSWR('/observations', () => api.get('/observations'))
  return (
    <div>
      <h2>Dashboard</h2>
      <p>Observations: {data ? JSON.stringify(data) : 'loading...'}</p>
    </div>
  )
}
