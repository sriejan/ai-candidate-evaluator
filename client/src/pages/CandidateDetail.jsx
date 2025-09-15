import React, { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { getCandidate, setBenchmark, reevaluateCandidate, deleteCandidate, SERVER_BASE } from '../api'
import { Box, Paper, Typography, Grid, Stack, Chip, Button, LinearProgress, Divider, Alert } from '@mui/material'
import ScoreGauge from '../components/ScoreGauge'
import ScoreList from '../components/ScoreList'

export default function CandidateDetail() {
  const { id } = useParams()
  const [data, setData] = useState(null)
  const [refreshTick, setRefreshTick] = useState(0)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const d = await getCandidate(id)
      if (cancelled) return
      setData(d)
      // keep polling while transcript is processing
      const hasProcessing = d.analyses?.some(a => a.kind === 'transcript' && a.status === 'processing')
      if (hasProcessing) {
        setTimeout(() => setRefreshTick(x => x + 1), 7000)
      }
    })()
    return () => { cancelled = true }
  }, [id, refreshTick])

  // Always call hooks in the same order; compute verdict even if data is null
  const verdict = useMemo(() => makeVerdict(data?.evaluation), [data?.evaluation])

  if (!data) return null
  const { candidate, evaluation } = data
  const interview = evaluation?.interview || {}
  const cv = evaluation?.cv || {}
  const sow = evaluation?.sow || {}
  const cross = evaluation?.cross || {}
  const cvAsset = data.assets?.find(a => a.kind === 'cv')
  const videoAsset = data.assets?.find(a => a.kind === 'video')


  return (
    <Box>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2, gap: 2, flexWrap: 'wrap' }}>
        <Typography variant="h4" sx={{ fontWeight: 800 }}>{candidate.name}</Typography>
        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
          <Button size="small" variant={candidate.isBenchmark ? 'contained' : 'outlined'} color="secondary" onClick={async () => {
            const updated = await setBenchmark(candidate.id, !candidate.isBenchmark)
            setData(prev => ({ ...prev, candidate: { ...prev.candidate, isBenchmark: updated.isBenchmark } }))
          }}>{candidate.isBenchmark ? 'Benchmark' : 'Set as Benchmark'}</Button>
          <Button size="small" variant="outlined" onClick={async () => { await reevaluateCandidate(candidate.id); setRefreshTick(x => x + 1) }}>Re-evaluate</Button>
          <Button size="small" variant="outlined" onClick={async () => { await reevaluateCandidate(candidate.id, { retranscribe: true }); setRefreshTick(x => x + 1) }}>Re-transcribe + Re-eval</Button>
          <Button size="small" variant="outlined" color="error" onClick={async () => { if (!confirm(`Delete ${candidate.name}? This cannot be undone.`)) return; await deleteCandidate(candidate.id); window.history.back() }}>Delete</Button>
        </Stack>
      </Stack>
      <Grid container spacing={2}>
        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 2, background: '#121521', border: '1px solid #1e2230', height: '100%', overflow: 'hidden' }}>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>{candidate.role || '—'}</Typography>
            <Typography variant="body2" color="text.secondary">Holistic score</Typography>
            <Stack alignItems="center">
              <ScoreGauge value={cross?.holisticCandidateScore ?? 0} label="Holistic" />
            </Stack>
            <Divider sx={{ my: 2, borderColor: '#21283a' }} />
            <Stack direction="row" spacing={2}>
              <MiniStat label="Interview" value={avgObject(interview)} />
              <MiniStat label="CV" value={avgObject(cv)} />
              <MiniStat label="SOW" value={avgObject(sow)} />
            </Stack>
          </Paper>
        </Grid>
        <Grid item xs={12} md={8}>
          <Paper sx={{ p: 2, background: '#121521', border: '1px solid #1e2230', height: '100%' }}>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>AI Summary</Typography>
            <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap' }}>{evaluation?.summary || '—'}</Typography>
            <Stack direction="row" spacing={1} sx={{ mt: 2, flexWrap: 'wrap', gap: 1 }}>
              {evaluation?.highlights?.map((s,i) => <Chip key={`h-${i}`} label={s} size="small" color="success" variant="outlined" />)}
            </Stack>
            <Stack direction="row" spacing={1} sx={{ mt: 1, flexWrap: 'wrap', gap: 1 }}>
              {evaluation?.risks?.map((s,i) => <Chip key={`r-${i}`} label={s} size="small" color="error" variant="outlined" />)}
            </Stack>
            <Stack direction="row" spacing={1} sx={{ mt: 1, flexWrap: 'wrap', gap: 1 }}>
              {evaluation?.recommendations?.map((s,i) => <Chip key={`rec-${i}`} label={s} size="small" color="info" variant="outlined" />)}
            </Stack>
          </Paper>
        </Grid>
      </Grid>
      {verdict && (
        <Grid container spacing={2} sx={{ mt: 1 }}>
          <Grid item xs={false} md={4} display={{ xs: 'none', md: 'block' }} />
          <Grid item xs={12} md={8}>
            <Paper sx={{ p: 2, background: '#121521', border: '1px solid #1e2230' }}>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>Decision Aid</Typography>
              <Alert severity={verdict.severity} sx={{ mb: 1 }}>
                {verdict.text}
              </Alert>
              <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1 }}>
                {verdict.tags.map((t,i) => <Chip key={i} label={t.label} color={t.color} size="small" variant="outlined" />)}
              </Stack>
            </Paper>
          </Grid>
        </Grid>
      )}
      <Grid container spacing={2} sx={{ mt: 1 }}>
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2, background: 'linear-gradient(180deg,#121521,#0e111a)', border: '1px solid #1e2230', overflow: 'hidden' }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>Interview Video</Typography>
              {videoAsset?.url && <Button size="small" href={new URL(videoAsset.url, SERVER_BASE).toString()} target="_blank">Open</Button>}
            </Stack>
            {videoAsset?.url ? (
              <Box sx={{ borderRadius: 2, overflow: 'hidden', background: '#0b0d12' }}>
                <video controls playsInline preload="metadata" style={{ width: '100%', height: 360, display: 'block' }} src={new URL(videoAsset.url, SERVER_BASE).toString()} />
              </Box>
            ) : (
              <Typography variant="body2" color="text.secondary">No interview video uploaded.</Typography>
            )}
          </Paper>
        </Grid>
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2, background: 'linear-gradient(180deg,#121521,#0e111a)', border: '1px solid #1e2230', overflow: 'hidden' }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>CV Preview</Typography>
              {cvAsset?.url && <Button size="small" href={new URL(cvAsset.url, SERVER_BASE).toString()} target="_blank">Open</Button>}
            </Stack>
            {cvAsset?.url && /\.pdf$/i.test(cvAsset.originalName || '') ? (
              <Box sx={{ borderRadius: 2, overflow: 'hidden', background: '#0b0d12' }}>
                <iframe src={`${new URL(cvAsset.url, SERVER_BASE).toString()}#toolbar=0&navpanes=0&view=FitH`} title="CV" style={{ width: '100%', height: 360, border: 'none' }} />
              </Box>
            ) : cvAsset?.url ? (
              <Typography variant="body2" color="text.secondary">Preview not supported for this file type. Use Open to view/download.</Typography>
            ) : (
              <Typography variant="body2" color="text.secondary">No CV uploaded.</Typography>
            )}
          </Paper>
        </Grid>
      </Grid>
      <Grid container spacing={2} sx={{ mt: 1 }}>
        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 2, background: '#121521', border: '1px solid #1e2230' }}>
            <Typography variant="subtitle1" sx={{ mb: 1 }}>Interview</Typography>
            <ScoreList scores={interview} />
          </Paper>
        </Grid>
        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 2, background: '#121521', border: '1px solid #1e2230' }}>
            <Typography variant="subtitle1" sx={{ mb: 1 }}>CV / Resume</Typography>
            <ScoreList scores={cv} />
          </Paper>
        </Grid>
        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 2, background: '#121521', border: '1px solid #1e2230' }}>
            <Typography variant="subtitle1" sx={{ mb: 1 }}>Scope of Work</Typography>
            <ScoreList scores={sow} />
          </Paper>
        </Grid>
        {data.analyses?.some(a => a.kind === 'transcript' && a.status === 'processing') && (
          <Grid item xs={12}>
            <Paper sx={{ p: 2, background: '#121521', border: '1px solid #1e2230' }}>
              <Typography variant="subtitle1" sx={{ mb: 1 }}>Transcribing interview…</Typography>
              <LinearProgress />
            </Paper>
          </Grid>
        )}
        {data.analyses?.map(a => (
          <Grid item xs={12} md={6} key={a.id}>
            <Paper sx={{ p: 2, background: '#121521', border: '1px solid #1e2230', overflow: 'hidden' }}>
              <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>{a.kind.toUpperCase()} · {a.status}</Typography>
              <Box className="prose" sx={{ maxHeight: 360, overflow: 'auto', pr: 1 }}>
                <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.8 }}>{a.content || '—'}</Typography>
              </Box>
            </Paper>
          </Grid>
        ))}
      </Grid>
    </Box>
  )
}

function avgObject(obj) {
  const vals = Object.values(obj || {}).map(Number).filter(v => Number.isFinite(v))
  if (!vals.length) return 0
  return Math.round(vals.reduce((a,b)=>a+b,0)/vals.length)
}

function MiniStat({ label, value }) {
  return (
    <Stack alignItems="center" sx={{ flex: 1 }}>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
      <Typography variant="h6" sx={{ fontWeight: 700 }}>{value}</Typography>
    </Stack>
  )
}

function makeVerdict(e) {
  if (!e || !e.cross) return null
  const s = Number(e.cross.holisticCandidateScore || 0)
  let severity = 'info', text = 'Consider candidate; gather more evidence.'
  if (s >= 85) { severity = 'success'; text = 'Recommend hire: strong overall performance and alignment.' }
  else if (s >= 70) { severity = 'warning'; text = 'Strong consider: solid profile; verify critical gaps.' }
  else if (s >= 55) { severity = 'warning'; text = 'Borderline: needs further interviews or a take-home test.' }
  else { severity = 'error'; text = 'Do not move forward based on current signals.' }
  const tags = []
  ;(e.highlights || []).slice(0,3).forEach(h => tags.push({ label: h, color: 'success' }))
  ;(e.risks || []).slice(0,3).forEach(r => tags.push({ label: r, color: 'error' }))
  return { severity, text, tags }
}
