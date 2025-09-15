import React from 'react'
import { Radar } from 'react-chartjs-2'
import {
  Chart as ChartJS,
  RadialLinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
} from 'chart.js'

ChartJS.register(RadialLinearScale, PointElement, LineElement, Filler, Tooltip, Legend)

export default function SkillRadar({ title, data: skills, color='rgba(111,108,241,0.6)' }) {
  const labels = Object.keys(skills || {})
  const values = labels.map(k => Number(skills[k] ?? 0))
  const data = {
    labels,
    datasets: [
      {
        label: title || 'Skills',
        data: values,
        backgroundColor: color,
        borderColor: color.replace('0.6', '1'),
        borderWidth: 2,
      },
    ],
  }
  const options = {
    scales: { r: { beginAtZero: true, max: 10, grid: { color: '#222633' }, angleLines: { color: '#2a2f3f' }, pointLabels: { color: '#c8ced8' } } },
    plugins: { legend: { display: false } },
  }
  return <Radar data={data} options={options} />
}

