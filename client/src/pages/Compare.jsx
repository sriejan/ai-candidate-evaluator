import React, { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { getCandidates, compareCandidates, getCandidate, SERVER_BASE } from '../api'
import { Box, Paper, Typography, Stack, Autocomplete, TextField, Button, Grid, Chip } from '@mui/material'
import { Bar, Scatter } from 'react-chartjs-2'
import BulletGrid from '../components/BulletGrid'
import Heatmap from '../components/Heatmap'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js'

ChartJS.register(CategoryScale, LinearScale, BarElement, PointElement, Title, Tooltip, Legend)

export default function Compare() {
  const loc = useLocation()
  const preselect = loc.state?.preselect || []
  const [cands, setCands] = useState([])
  const [selected, setSelected] = useState([])
  const [benchmark, setBenchmark] = useState(null)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [details, setDetails] = useState({})

  useEffect(() => {
    (async () => {
      const list = await getCandidates()
      setCands(list.filter(c => !!c.evaluation))
      if (preselect.length) setSelected(list.filter(c => preselect.includes(c.id)))
      const bm = list.find(c => c.isBenchmark) || list[0]
      if (bm) setBenchmark(bm)
    })()
  }, [])

  async function runCompare() {
    if (!selected.length) return
    setLoading(true)
    try {
      const ids = selected.map(s => s.id)
      const data = await compareCandidates(ids, benchmark?.id)
      setResult(data)
    } finally { setLoading(false) }
  }

  const barData = useMemo(() => {
    if (!result) return null
    const labels = result.keys
    const datasets = result.comparisons.map((c, i) => ({
      label: c.name,
      data: labels.map(k => c.diff[k]),
      backgroundColor: palette[i % palette.length]
    }))
    return { labels, datasets }
  }, [result])

  const catData = useMemo(() => {
    if (!result) return null
    const labels = result.categories
    const datasets = result.category.items.map((it, i) => ({
      label: it.name,
      data: labels.map(k => it.delta[k] || 0),
      backgroundColor: palette[i % palette.length]
    }))
    return { labels, datasets }
  }, [result])

  const scatterData = useMemo(() => {
    if (!result) return null
    return {
      datasets: [
        {
          label: 'Candidates',
          data: result.ranking.map(r => ({ x: r.similarity, y: (r.holistic||0)/100, name: r.name })),
          backgroundColor: 'rgba(111,108,241,0.8)'
        }
      ]
    }
  }, [result])

  const scatterOptions = useMemo(() => ({
    scales: {
      x: { min: 0, max: 1, ticks: { callback: (v) => `${Math.round(v * 100)}%` } },
      y: { min: 0, max: 1, ticks: { callback: (v) => `${Math.round(v * 100)}%` } },
    },
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (ctx) => {
            const p = ctx.raw || { x: 0, y: 0, name: '' }
            return `${p.name}: sim ${(p.x * 100).toFixed(0)}%, hol ${(p.y * 100).toFixed(0)}%`
          }
        }
      }
    }
  }), [])

  // (Weights removed; using default model-based ranking and insights)

  // Fetch details for top two ranked candidates for media/CV
  useEffect(() => {
    (async () => {
      if (!result?.ranking?.length) return
      const ids = result.ranking.slice(0,2).map(r => r.id)
      const missing = ids.filter(id => !details[id])
      if (!missing.length) return
      const fetched = await Promise.all(missing.map(id => getCandidate(id)))
      const map = {}
      for (const d of fetched) map[d.candidate.id] = d
      setDetails(prev => ({ ...prev, ...map }))
    })()
  }, [result])

  return (
    <Box>
      <Typography variant="h4" sx={{ mb: 2, fontWeight: 800 }}>Compare Candidates</Typography>
      <Paper sx={{ p: 2, background: '#121521', border: '1px solid #1e2230', mb: 2 }}>
        <Stack spacing={2}>
          <Autocomplete
            options={cands}
            getOptionLabel={(o) => o.name}
            multiple
            value={selected}
            onChange={(_, v) => setSelected(v)}
            renderInput={(params) => <TextField {...params} label="Candidates" />}
          />
          <Autocomplete
            options={cands}
            getOptionLabel={(o) => o.name}
            value={benchmark}
            onChange={(_, v) => setBenchmark(v)}
            renderInput={(params) => <TextField {...params} label="Benchmark" />}
          />
          <Button variant="contained" color="secondary" onClick={runCompare} disabled={loading}>{loading ? 'Comparing…' : 'Compare'}</Button>
        </Stack>
      </Paper>
      {result && (
        <Grid container spacing={2}>
          <Grid item xs={12} md={6}>
            <Paper sx={{ p: 2, background: '#121521', border: '1px solid #1e2230' }}>
              <Typography variant="h6" sx={{ mb: 1 }}>Quadrant · Similarity vs Holistic</Typography>
              <Scatter data={scatterData} options={scatterOptions} />
            </Paper>
          </Grid>
          <Grid item xs={12} md={6}>
            <Paper sx={{ p: 2, background: '#121521', border: '1px solid #1e2230' }}>
              <Typography variant="h6" sx={{ mb: 1 }}>AI Insights</Typography>
              <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap', mb: 1 }}>{result.insights?.summary || result.narrative}</Typography>
              <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1 }}>
                {(result.insights?.keyDimensions || []).map((d,i)=>(<Chip key={i} size="small" label={d} color="info" variant="outlined" />))}
              </Stack>
            </Paper>
          </Grid>
          <Grid item xs={12} md={5}>
            <Paper sx={{ p: 2, background: '#121521', border: '1px solid #1e2230' }}>
              <Typography variant="h6" sx={{ mb: 1 }}>Ranking vs. {result.benchmark.name}</Typography>
              <Stack spacing={1}>
                {result.ranking?.map((r,i)=>(
                  <Stack key={r.id} direction="row" alignItems="center" justifyContent="space-between" sx={{ p: 1.2, borderRadius: 1, background: '#0f131d' }}>
                    <Typography sx={{ fontWeight: 600 }}>{i+1}. {r.name}</Typography>
                    <Stack direction="row" spacing={1}>
                      <Chip size="small" label={`sim ${(r.similarity*100).toFixed(0)}%`} />
                      <Chip size="small" color="secondary" label={`hol ${r.holistic||0}`} />
                    </Stack>
                  </Stack>
                ))}
              </Stack>
            </Paper>
          </Grid>
          <Grid item xs={12} md={7}>
            <Paper sx={{ p: 2, background: '#121521', border: '1px solid #1e2230' }}>
              <Typography variant="h6" sx={{ mb: 1 }}>Category Differences vs. {result.benchmark.name}</Typography>
              <Bar data={catData} options={{ responsive: true, plugins: { legend: { position: 'bottom' } } }} />
            </Paper>
          </Grid>
          <Grid item xs={12}>
            <Paper sx={{ p: 2, background: '#121521', border: '1px solid #1e2230' }}>
              <Typography variant="h6" sx={{ mb: 1 }}>Dimension Differences vs. {result.benchmark.name}</Typography>
              <Bar data={barData} options={{ responsive: true, plugins: { legend: { position: 'bottom' } } }} />
            </Paper>
          </Grid>
          <Grid item xs={12}>
            <Paper sx={{ p: 2, background: '#121521', border: '1px solid #1e2230' }}>
              <Typography variant="h6" sx={{ mb: 1 }}>Category Bullet Charts</Typography>
              <BulletGrid categories={result.categories} benchmark={result.category.benchmark} items={result.category.items} />
            </Paper>
          </Grid>
          <Grid item xs={12}>
            <Paper sx={{ p: 2, background: '#121521', border: '1px solid #1e2230' }}>
              <Typography variant="h6" sx={{ mb: 1 }}>Heatmap · Dimension Deltas</Typography>
              <Heatmap labels={result.keys} rows={result.comparisons.map(c => ({ id: c.id, name: c.name, values: result.keys.map(k => c.diff[k]) }))} />
            </Paper>
          </Grid>
          {result.insights?.perCandidate && (
            <Grid item xs={12}>
              <Paper sx={{ p: 2, background: '#121521', border: '1px solid #1e2230' }}>
                <Typography variant="h6" sx={{ mb: 1 }}>Per‑candidate Guidance</Typography>
                <Grid container spacing={2}>
                  {result.insights.perCandidate.map(pc => (
                    <Grid key={pc.id} item xs={12} md={6} lg={4}>
                      <Paper sx={{ p: 2, background: '#0f131d', border: '1px solid #1e2230', height: '100%' }}>
                        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                          <Typography sx={{ fontWeight: 700 }}>{pc.name}</Typography>
                          <Chip size="small" color={verdictColor(pc.verdict)} label={pc.verdict} />
                        </Stack>
                        <Typography variant="body2" sx={{ mb: 1, whiteSpace: 'pre-wrap' }}>{pc.reasons?.[0] || ''}</Typography>
                        <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1 }}>
                          {(pc.strengths||[]).slice(0,3).map((s,i)=>(<Chip key={i} size="small" label={s} color="success" variant="outlined" />))}
                          {(pc.gaps||[]).slice(0,3).map((s,i)=>(<Chip key={`g${i}`} size="small" label={s} color="error" variant="outlined" />))}
                        </Stack>
                      </Paper>
                    </Grid>
                  ))}
                </Grid>
              </Paper>
            </Grid>
          )}
          {(result.ranking?.length >= 1) && (
            <Grid item xs={12}>
              <Paper sx={{ p: 2, background: '#121521', border: '1px solid #1e2230' }}>
                <Typography variant="h6" sx={{ mb: 1 }}>Side‑by‑Side Media & CV (Top 2)</Typography>
                <Grid container spacing={2}>
                  {result.ranking.slice(0,2).map(r => {
                    const d = details[r.id];
                    const cv = d?.assets?.find(a => a.kind === 'cv');
                    const vid = d?.assets?.find(a => a.kind === 'video');
                    const base = SERVER_BASE
                    return (
                      <Grid key={r.id} item xs={12} md={6}>
                        <Paper sx={{ p: 2, background: '#0f131d', border: '1px solid #1e2230' }}>
                          <Typography sx={{ fontWeight: 700, mb: 1 }}>{d?.candidate?.name || r.name}</Typography>
                          <Grid container spacing={2}>
                            <Grid item xs={12}>
                              {vid?.url ? (
                                <video controls playsInline preload="metadata" style={{ width: '100%', height: 260, display: 'block' }} src={new URL(vid.url, base).toString()} />
                              ) : (
                                <Typography variant="body2" color="text.secondary">No interview video</Typography>
                              )}
                            </Grid>
                            <Grid item xs={12}>
                              {cv?.url && /\.pdf$/i.test(cv.originalName || '') ? (
                                <iframe src={`${new URL(cv.url, base).toString()}#toolbar=0&navpanes=0&view=FitH`} title={`CV-${r.id}`} style={{ width: '100%', height: 260, border: 'none' }} />
                              ) : cv?.url ? (
                                <Typography variant="body2" color="text.secondary">CV preview unsupported. Open from profile.</Typography>
                              ) : (
                                <Typography variant="body2" color="text.secondary">No CV uploaded</Typography>
                              )}
                            </Grid>
                          </Grid>
                        </Paper>
                      </Grid>
                    )
                  })}
                </Grid>
              </Paper>
            </Grid>
          )}
        </Grid>
      )}
    </Box>
  )
}

const palette = [
  'rgba(111,108,241,0.6)',
  'rgba(0,191,166,0.6)',
  'rgba(255,159,67,0.6)',
  'rgba(255,99,132,0.6)'
]

function verdictColor(v){
  if (v === 'accept') return 'success'
  if (v === 'consider') return 'info'
  if (v === 'risk') return 'warning'
  return 'error'
}
