import { useState } from 'react'
import { Check } from 'lucide-react'
const styles = [
  { layout: 'studio', accent: '#8b3152', name: 'Studio', description: 'Editorial' },
  { layout: 'pop', accent: '#6b48e0', name: 'Pop', description: 'Playful' },
  { layout: 'focus', accent: '#007567', name: 'Focus', description: 'Compact' },
]
type Design = { layout: string; accent: string }
function readDesign(): Design {
  try {
    const d = JSON.parse(localStorage.getItem('dc-design') || 'null')
    if (styles.some((s) => s.layout === d?.layout) && /^#[a-f0-9]{6}$/i.test(d?.accent)) return d
  } catch {
    /* use defaults */
  }
  return styles[0]
}
function accessible(hex: string, light: boolean) {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  for (let n = 0; n <= 20; n++) {
    const channels = rgb.map((c) => Math.round(c + ((Number(light) * 255 - c) * n) / 20))
    const y = channels.reduce(
      (sum, c, i) =>
        sum + [0.2126, 0.7152, 0.0722][i] * (c <= 10 ? c / 3294.6 : ((c / 255 + 0.055) / 1.055) ** 2.4),
      0,
    )
    if (light ? y > 0.51 : y < 0.14) return 'rgb(' + channels.join(',') + ')'
  }
  return light ? 'white' : 'black'
}
export function applyDesign(d = readDesign()) {
  const root = document.documentElement
  root.dataset.layout = d.layout
  root.style.setProperty('--accent', d.accent)
  root.style.setProperty('--day-accent', accessible(d.accent, false))
  root.style.setProperty('--night-accent', accessible(d.accent, true))
}
export function DesignPicker() {
  const [value, set] = useState(readDesign)
  const [draft, edit] = useState(value.accent)
  function choose({ layout, accent }: Design) {
    const d = { layout, accent }
    applyDesign(d)
    set(d)
    edit(accent)
    try {
      localStorage.setItem('dc-design', JSON.stringify(d))
    } catch {
      /* session only */
    }
  }
  return (
    <section className="design-picker">
      <h3>Make it yours</h3>
      <div className="presets">
        {styles.map((s) => (
          <button key={s.layout} aria-pressed={value.layout === s.layout} onClick={() => choose(s)}>
            <strong style={{ color: s.accent }}>Aa</strong>
            {s.name}
            <small>{s.description}</small>
          </button>
        ))}
      </div>
      <div className="swatches">
        {['#8b3152', '#de5427', '#cd9406', '#007567', '#1667ba', '#6b48e0'].map((hex) => (
          <button
            key={hex}
            aria-label={'Accent ' + hex}
            aria-pressed={value.accent === hex}
            style={{ background: hex }}
            onClick={() => choose({ ...value, accent: hex })}
          >
            {value.accent === hex && <Check size={17} />}
          </button>
        ))}
      </div>
      <label>
        Custom color
        <input
          type="color"
          value={value.accent}
          onChange={(e) => choose({ ...value, accent: e.target.value })}
        />
      </label>
      <label>
        Hex code
        <input
          className="hex-value"
          value={draft}
          maxLength={7}
          autoComplete="off"
          spellCheck={false}
          onFocus={(e) => e.target.select()}
          onBlur={() => edit(value.accent)}
          onChange={(e) => {
            const text = e.target.value
            edit(text)
            if (/^#?[a-f0-9]{6}$/i.test(text))
              choose({ ...value, accent: '#' + text.replace('#', '').toLowerCase() })
          }}
        />
      </label>
      <small>Saved on this device. Text and buttons adapt for contrast.</small>
      <button className="text-link" onClick={() => choose(styles[0])}>
        Restore default design
      </button>
    </section>
  )
}
