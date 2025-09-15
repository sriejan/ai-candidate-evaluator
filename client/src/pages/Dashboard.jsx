import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getCandidates, setBenchmark, deleteCandidate, reevaluateCandidate } from '../api'
import {
  Box, Paper, Typography, Grid, Chip, Stack, Button, IconButton,
} from '@mui/material'
import StarIcon from '@mui/icons-material/Star'
import StarBorderIcon from '@mui/icons-material/StarBorder'
import ScoreGauge from '../components/ScoreGauge'

export default function Dashboard() {
  const [list, setList] = useState([])
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  useEffect(() => {
    (async () => {
      setLoading(true)
      try { setList(await getCandidates()) } finally { setLoading(false) }
    })()
  }, [])

  return (
    <Box>
      <Typography variant="h4" sx={{ mb: 2, fontWeight: 800 }}>Candidates</Typography>
      <Grid container spacing={2}>
        {list.map(c => (
          <Grid item xs={12} md={6} lg={4} key={c.id}>
            <Paper sx={{ p: 2, background: '#121521', border: '1px solid #1e2230' }}>
              <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1 }}>
                <Box>
                  <Typography variant="h6" sx={{ fontWeight: 700 }}>{c.name}</Typography>
                  <Typography variant="body2" color="text.secondary">{c.role}</Typography>
                </Box>
                <IconButton onClick={async () => {
                  await setBenchmark(c.id, !c.isBenchmark)
                  // refresh to reflect single benchmark constraint
                  setList(await getCandidates())
                }}>
                  {c.isBenchmark ? <StarIcon color="secondary" /> : <StarBorderIcon sx={{ color: '#64748b' }} />}
                </IconButton>
              </Stack>
              <Stack alignItems="center" sx={{ py: 1 }}>
                {c.evaluation ? (
                  <ScoreGauge value={c.evaluation?.cross?.holisticCandidateScore ?? 0} size={180} />
                ) : (
                  <Typography variant="body2" color="text.secondary">{c.status === 'processing' ? 'Processing…' : 'Awaiting evaluation'}</Typography>
                )}
              </Stack>
              <Stack direction="row" spacing={1} sx={{ mt: 1, flexWrap: 'wrap' }}>
                {c.evaluation?.highlights?.slice(0, 3)?.map((t, i) => <Chip key={i} size="small" label={t} color="secondary" variant="outlined" />)}
              </Stack>
              <Stack direction="row" spacing={1} sx={{ mt: 2, flexWrap: 'wrap' }}>
                <Button variant="contained" color="primary" onClick={() => navigate(`/c/${c.id}`)}>Open</Button>
                <Button variant="text" onClick={() => navigate('/compare', { state: { preselect: [c.id] } })}>Compare</Button>
                <Button variant="outlined" onClick={async () => {
                  await reevaluateCandidate(c.id)
                  setList(await getCandidates())
                }}>Re-evaluate</Button>
                <Button variant="outlined" color="error" onClick={async () => {
                  if (!confirm(`Delete ${c.name}? This cannot be undone.`)) return
                  await deleteCandidate(c.id)
                  setList(await getCandidates())
                }}>Delete</Button>
              </Stack>
            </Paper>
          </Grid>
        ))}
      </Grid>
      {(!loading && !list.length) && (
        <Paper sx={{ p: 4, mt: 3, textAlign: 'center', background: '#121521', border: '1px solid #1e2230' }}>
          <Typography color="text.secondary">No candidates yet. Click "New Candidate" to begin.</Typography>
        </Paper>
      )}
    </Box>
  )
}
