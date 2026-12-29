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

setupInstall()
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Recover>
      <App />
    </Recover>
  </StrictMode>,
)
