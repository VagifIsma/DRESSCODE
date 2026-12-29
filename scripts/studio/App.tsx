import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import { LockKeyhole } from 'lucide-react'
import { Shops } from './Shops'
import { Editorial } from './Editorial'
import { Pilot } from './Pilot'

const tabs = ['Stores', 'Editorial', 'Pilot']
function Workspace() {
  const [tab, choose] = useState(0)
  return (
    <div className="book">
      <a href="#main" className="skip">
        Skip to content
      </a>
      <header>
        <div className="mast">
          <strong>DRESSCODE</strong>
          <span>Studio</span>
        </div>
        <nav aria-label="Studio sections">
          {tabs.map((name, i) => (
            <button
              key={i}
              aria-pressed={tab === i}
              onClick={() => {
                choose(i)
                window.scrollTo(0, 0)
              }}
            >
              {name}
            </button>
          ))}
        </nav>
        <div className="privacy">
          <LockKeyhole />
          Local mode
        </div>
      </header>
      <main id="main" tabIndex={-1}>
        <section hidden={tab !== 0}>
          <Shops />
        </section>
        <section hidden={tab !== 1}>
          <Editorial />
        </section>
        <section hidden={tab !== 2}>
          <Pilot />
        </section>
      </main>
      <footer>
        <p>Your files stay in this window. Download your results before closing it.</p>
        <p>Studio doesn’t publish anything.</p>
      </footer>
    </div>
  )
}
createRoot(document.getElementById('studio')!).render(<Workspace />)
