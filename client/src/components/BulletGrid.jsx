import React from 'react'
import { Box, Grid, Typography, Tooltip } from '@mui/material'

export default function BulletGrid({ categories = [], benchmark = {}, items = [] }) {
  return (
    <Grid container spacing={2}>
      {items.map(it => (
        <Grid key={it.id} item xs={12} md={6}>
          <Box sx={{ p: 2, background: '#0f131d', border: '1px solid #1e2230', borderRadius: 1 }}>
            <Typography sx={{ fontWeight: 700, mb: 1 }}>{it.name}</Typography>
            {categories.map(cat => (
              <BulletRow key={cat} label={cat.toUpperCase()} value={it.avg?.[cat] || 0} target={benchmark?.[cat] || 0} />
            ))}
          </Box>
        </Grid>
      ))}
    </Grid>
  )
}

function BulletRow({ label, value, target }) {
  const v = clamp(value)
  const t = clamp(target)
  return (
    <Box sx={{ mb: 1.2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.3 }}>
        <Typography variant="caption" color="text.secondary">{label}</Typography>
        <Typography variant="caption" color="text.secondary">{Math.round(v)}</Typography>
      </Box>
      <Box sx={{ position: 'relative', height: 12, borderRadius: 6, background: 'linear-gradient(90deg,#1d2335,#1a2030)' }}>
        <Box sx={{ position: 'absolute', inset: 0, borderRadius: 6, overflow: 'hidden' }}>
          <Box sx={{ width: `${v}%`, height: '100%', background: 'linear-gradient(90deg, rgba(111,108,241,0.8), rgba(0,191,166,0.6))' }} />
        </Box>
        <Tooltip title={`Benchmark ${Math.round(t)}`}>
          <Box sx={{ position: 'absolute', left: `${t}%`, top: -2, bottom: -2, width: 2, background: '#ffb020', borderRadius: 1 }} />
        </Tooltip>
      </Box>
    </Box>
  )
}

function clamp(n){ n = Number(n)||0; if (n<0) return 0; if (n>100) return 100; return n }

