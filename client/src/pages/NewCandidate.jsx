import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createCandidate } from '../api'
import { Box, Paper, Stack, Typography, TextField, Button, Divider } from '@mui/material'

export default function NewCandidate() {
  const [name, setName] = useState('')
  const [role, setRole] = useState('')
  const [notes, setNotes] = useState('')
  const [sowText, setSowText] = useState('')
  const [cv, setCv] = useState(null)
  const [video, setVideo] = useState(null)
  const [sowFile, setSowFile] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [progress, setProgress] = useState(0)
  const [cvError, setCvError] = useState('')
  const [videoError, setVideoError] = useState('')
  const [sowError, setSowError] = useState('')
  const navigate = useNavigate()

  const valid = useMemo(() => !cvError && !videoError && !sowError, [cvError, videoError, sowError])

  function onFileChange(setter, validator) {
    return e => {
      const f = e.target.files?.[0] || null
      setter(f)
      validator?.(f)
    }
  }

  async function onSubmit(e) {
    e.preventDefault()
    const form = new FormData()
    form.append('name', name)
    form.append('role', role)
    form.append('notes', notes)
    if (cv) form.append('cv', cv)
    if (video) form.append('video', video)
    if (sowFile) form.append('sow', sowFile)
    if (sowText && !sowFile) form.append('sowText', sowText)
    setSubmitting(true)
    setProgress(0)
    try {
      const created = await createCandidate(form, { onUploadProgress: (evt) => {
        if (!evt.total) return
        const pct = Math.round((evt.loaded / evt.total) * 100)
        setProgress(pct)
      }})
      navigate(`/c/${created.id}`)
    } finally {
      setSubmitting(false)
    }
  }

  const MAXS = { cv: 20 * 1024 * 1024, video: 500 * 1024 * 1024, sow: 10 * 1024 * 1024 }
  const VALID = {
    cv: ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    sow: ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain', 'text/markdown'],
  }

  function validateCv(f) {
    if (!f) return setCvError('')
    if (!VALID.cv.includes(f.type) && !/\.(pdf|docx)$/i.test(f.name)) return setCvError('CV must be PDF or DOCX')
    if (f.size > MAXS.cv) return setCvError('CV is too large (max 20MB)')
    setCvError('')
  }
  function validateVideo(f) {
    if (!f) return setVideoError('')
    if (!f.type.startsWith('video/')) return setVideoError('Video must be a video file')
    if (f.size > MAXS.video) return setVideoError('Video is too large (max 500MB)')
    setVideoError('')
  }
  function validateSow(f) {
    if (!f) return setSowError('')
    if (![...VALID.sow].some(t => t === f.type) && !/\.(pdf|docx|txt|md)$/i.test(f.name)) return setSowError('SOW must be PDF/DOCX/TXT/MD')
    if (f.size > MAXS.sow) return setSowError('SOW file is too large (max 10MB)')
    setSowError('')
  }

  function prettySize(bytes) {
    if (!bytes && bytes !== 0) return ''
    const units = ['B','KB','MB','GB']
    let i = 0
    let n = bytes
    while (n >= 1024 && i < units.length - 1) { n /= 1024; i++ }
    return `${n.toFixed(1)} ${units[i]}`
  }

  return (
    <Box>
      <Typography variant="h4" sx={{ mb: 2, fontWeight: 800 }}>New Candidate</Typography>
      <Paper sx={{ p: 3, background: '#121521', border: '1px solid #1e2230' }}>
        <form onSubmit={onSubmit}>
          <Stack spacing={2}>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
              <TextField fullWidth label="Name" value={name} onChange={e => setName(e.target.value)} required />
              <TextField fullWidth label="Role" value={role} onChange={e => setRole(e.target.value)} />
            </Stack>
            <TextField fullWidth label="Notes" value={notes} onChange={e => setNotes(e.target.value)} multiline minRows={2} />
            <Divider flexItem />
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
              <Button component="label" variant="outlined">Upload CV (PDF/DOCX)
                <input type="file" hidden accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={onFileChange(setCv, validateCv)} />
              </Button>
              {cv && <Typography variant="body2" color={cvError ? 'error' : 'text.secondary'}>{cv.name} · {prettySize(cv.size)}{cvError ? ` — ${cvError}` : ''}</Typography>}
            </Stack>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
              <Button component="label" variant="outlined">Upload Interview Video
                <input type="file" hidden accept="video/*" onChange={onFileChange(setVideo, validateVideo)} />
              </Button>
              {video && <Typography variant="body2" color={videoError ? 'error' : 'text.secondary'}>{video.name} · {prettySize(video.size)}{videoError ? ` — ${videoError}` : ''}</Typography>}
            </Stack>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
              <Button component="label" variant="outlined">Upload SOW (optional)
                <input type="file" hidden accept=".pdf,.docx,.txt,.md,text/plain,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={onFileChange(setSowFile, validateSow)} />
              </Button>
              {sowFile && <Typography variant="body2" color={sowError ? 'error' : 'text.secondary'}>{sowFile.name} · {prettySize(sowFile.size)}{sowError ? ` — ${sowError}` : ''}</Typography>}
            </Stack>
            <TextField fullWidth label="SOW Text (optional if no file)" value={sowText} onChange={e => setSowText(e.target.value)} multiline minRows={3} />
            {submitting && (
              <Stack spacing={1}>
                <Typography variant="body2" color="text.secondary">Uploading… {progress}%</Typography>
                <Box sx={{ width: '100%' }}>
                  <div role="progressbar" aria-valuenow={progress} style={{ height: 8, background: '#1f2433', borderRadius: 6 }}>
                    <div style={{ width: `${progress}%`, height: 8, background: '#00bfa6', borderRadius: 6 }} />
                  </div>
                </Box>
              </Stack>
            )}
            <Stack direction="row" spacing={2}>
              <Button type="submit" variant="contained" color="secondary" disabled={submitting || !valid}>{submitting ? 'Uploading…' : 'Create & Evaluate'}</Button>
            </Stack>
          </Stack>
        </form>
      </Paper>
    </Box>
  )
}
