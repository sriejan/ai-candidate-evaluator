import React from 'react'
import { Box, Typography, Tooltip } from '@mui/material'

export default function Heatmap({ labels = [], rows = [] }) {
  const all = rows.flatMap(r => r.values || [])
  const max = Math.max(10, ...all.map(v => Math.abs(Number(v) || 0)))
  const color = (v) => {
    const n = Number(v) || 0
    const t = Math.max(-max, Math.min(max, n)) / max // -1..1
    if (t >= 0) return `rgba(0,191,166,${0.18 + 0.62 * t})`
    return `rgba(255,99,132,${0.18 + 0.62 * (-t)})`
  }

  const gridCols = `180px repeat(${labels.length}, 1fr)`

  return (
    <Box sx={{ overflow: 'auto' }}>
      <Box sx={{ display: 'grid', gridTemplateColumns: gridCols, gap: 8, alignItems: 'center', minWidth: 900 }}>
        <Box />
        {labels.map((l, i) => (
          <Box key={`h-${i}`}><Typography variant="caption" color="text.secondary">{shorten(l)}</Typography></Box>
        ))}
        {rows.map((r) => (
          <React.Fragment key={r.id}>
            <Box><Typography variant="body2" sx={{ fontWeight: 700 }}>{r.name}</Typography></Box>
            {(r.values || []).map((v, i) => (
              <Tooltip key={`c-${r.id}-${i}`} title={`${labels[i]}: ${Math.round(Number(v) || 0)}`}>
                <Box sx={{ height: 22, borderRadius: 1, background: color(v) }} />
              </Tooltip>
            ))}
          </React.Fragment>
        ))}
      </Box>
    </Box>
  )
}

function shorten(s) {
  return s.replace(/^.*\./, '').replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').toLowerCase()
}
