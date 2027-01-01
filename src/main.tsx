import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/fonts.css'
import '@fontsource/prata/latin-400.css'
import './styles/base.css'
import './styles/today.css'
import './styles/controls.css'
import './styles/sections.css'
import './styles/discover.css'
import { setupInstall } from './storage/install'
import { App } from './App'
import { Recover } from './components/Recover'

import './styles/refresh.css'
import './styles/design.css'
import { applyDesign } from './components/Design'
applyDesign()
let appearance = ''
try {
  appearance = localStorage.getItem('dc-appearance') || ''
} catch {
  /* private browsing */
}
const dark = appearance ? appearance === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
document.documentElement.dataset.theme = dark ? 'dark' : 'light'
if (dark) document.querySelector('meta[name=theme-color]')?.setAttribute('content', '#181819')
setupInstall()
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Recover>
      <App />
    </Recover>
  </StrictMode>,
)
