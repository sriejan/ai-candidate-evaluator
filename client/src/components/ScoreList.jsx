import React from 'react'
import { Box, Stack, Typography, LinearProgress } from '@mui/material'

export default function ScoreList({ scores = {}, color = 'secondary' }) {
  const entries = Object.entries(scores)
  return (
    <Stack spacing={1.4}>
      {entries.map(([k,v]) => (
        <Box key={k}>
          <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
            <Typography variant="body2" color="text.secondary">{humanize(k)}</Typography>
            <Typography variant="body2" color="text.secondary">{Number(v)}/100</Typography>
          </Stack>
          <LinearProgress variant="determinate" value={Number(v)} color={color} sx={{ height: 8, borderRadius: 6 }} />
        </Box>
      ))}
    </Stack>
  )
}

function humanize(key) {
  return key
    .replace(/^.*\./, '')
    .replace(/([A-Z])/g, ' $1')
    .replace(/_/g, ' ')
    .replace(/^./, c => c.toUpperCase())
}

