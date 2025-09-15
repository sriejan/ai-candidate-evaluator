import React, { useMemo, useRef, useEffect } from 'react'
import { Doughnut } from 'react-chartjs-2'
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend
} from 'chart.js'

ChartJS.register(ArcElement, Tooltip, Legend)

export default function ScoreGauge({ value = 0, size = 200, color = '#6f6cf1', label = 'Score' }) {
  const val = Math.max(0, Math.min(100, Number(value) || 0))
  const data = useMemo(() => ({
    labels: [label],
    datasets: [{
      data: [val, 100 - val],
      backgroundColor: [color, 'rgba(32,37,53,0.7)'],
      borderWidth: 0,
      cutout: '70%'
    }]
  }), [val, color, label])

  const options = useMemo(() => ({
    circumference: 180,
    rotation: -90,
    plugins: { legend: { display: false }, tooltip: { enabled: false } }
  }), [])

  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      <Doughnut data={data} options={options} />
      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column' }}>
        <div style={{ fontSize: 32, fontWeight: 800 }}>{val}</div>
        <div style={{ fontSize: 12, color: '#a8b0bf' }}>{label}</div>
      </div>
    </div>
  )
}

