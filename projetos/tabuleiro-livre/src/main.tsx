import '@fontsource/nunito/500.css'
import '@fontsource/nunito/700.css'
import '@fontsource/nunito/800.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AppThemeProvider } from 'ui-components'
import App from './App.tsx'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppThemeProvider defaultMode="dark">
      <App />
    </AppThemeProvider>
  </StrictMode>,
)
