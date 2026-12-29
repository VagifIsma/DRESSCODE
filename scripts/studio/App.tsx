import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import { LockKeyhole } from 'lucide-react'
import { Shops } from './Shops'
import { Editorial } from './Editorial'
import { Pilot } from './Pilot'

const tabs = ['Магазины', 'Редакция', 'Пилот']
function Workspace() {
  const [tab, choose] = useState(0)
  return (
    <div className="book">
      <a href="#main" className="skip">
        К содержанию
      </a>
      <header>
        <div className="mast">
          <strong>DRESSCODE</strong>
          <span>Студия</span>
        </div>
        <nav aria-label="Рабочие разделы">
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
          Локальный режим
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
        <p>Файлы остаются в этом окне. Скачай результаты перед закрытием.</p>
        <p>Студия ничего не публикует.</p>
      </footer>
    </div>
  )
}
createRoot(document.getElementById('studio')!).render(<Workspace />)
