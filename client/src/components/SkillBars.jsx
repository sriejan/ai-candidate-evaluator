import React from 'react'
import { Box, LinearProgress, Typography, Stack } from '@mui/material'

export default function SkillBars({ skills }) {
  const entries = Object.entries(skills || {})
  return (
    <Stack spacing={1.5}>
      {entries.map(([k, v]) => (
        <Box key={k}>
          <Stack direction="row" justifyContent="space-between">
            <Typography variant="body2" color="text.secondary">{labelize(k)}</Typography>
            <Typography variant="body2" color="text.secondary">{Number(v)}/10</Typography>
          </Stack>
          <LinearProgress variant="determinate" value={Number(v) * 10} sx={{ height: 8, borderRadius: 6 }} />
        </Box>
      ))}
    </Stack>
  )
}

function labelize(s) {
  return s.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').replace(/^./, c => c.toUpperCase())
}

