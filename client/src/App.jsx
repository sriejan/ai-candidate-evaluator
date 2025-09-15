import React from 'react'
import { Routes, Route, Link, useNavigate } from 'react-router-dom'
import { AppBar, Toolbar, Typography, Container, Box, Button } from '@mui/material'
import Dashboard from './pages/Dashboard'
import NewCandidate from './pages/NewCandidate'
import CandidateDetail from './pages/CandidateDetail'
import Compare from './pages/Compare'

function NavBar() {
  const navigate = useNavigate()
  return (
    <AppBar position="sticky" elevation={0} sx={{ background: 'linear-gradient(90deg, #11131a, #151a24)' }}>
      <Toolbar>
        <Typography variant="h6" sx={{ flexGrow: 1, fontWeight: 700, letterSpacing: 0.4 }}>Talent-X</Typography>
        <Button color="inherit" onClick={() => navigate('/')}>Dashboard</Button>
        <Button color="inherit" onClick={() => navigate('/compare')}>Compare</Button>
        <Button color="secondary" variant="contained" sx={{ ml: 2 }} onClick={() => navigate('/new')}>New Candidate</Button>
      </Toolbar>
    </AppBar>
  )
}

export default function App() {
  return (
    <Box sx={{ minHeight: '100vh', background: 'radial-gradient(1200px 600px at -10% -10%, #1b2030 0, #0e0f14 60%)' }}>
      <NavBar />
      <Container maxWidth="xl" sx={{ py: 4 }}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/new" element={<NewCandidate />} />
          <Route path="/c/:id" element={<CandidateDetail />} />
          <Route path="/compare" element={<Compare />} />
        </Routes>
      </Container>
    </Box>
  )
}
