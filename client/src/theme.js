import { createTheme } from '@mui/material/styles'

const theme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: '#6f6cf1' },
    secondary: { main: '#00bfa6' },
    background: { default: '#0e0f14', paper: '#11131a' },
    text: { primary: '#e9edf1', secondary: '#b7bdc8' },
  },
  typography: {
    fontFamily: 'Inter, system-ui, Avenir, Helvetica, Arial, sans-serif',
  },
  components: {
    MuiPaper: { styleOverrides: { root: { borderRadius: 16, backgroundImage: 'none' } } },
    MuiButton: { styleOverrides: { root: { textTransform: 'none', borderRadius: 12 } } },
  }
})

export default theme
