import translations from '../domain/translations.json'
import { useState } from 'react'
import { useApp } from './controller'
import '../styles/moments.css'
const languages = { en: 'English', ru: translations.ru, tr: 'Türkçe', az: 'Azərbaycanca' }
const locale = localStorage.getItem('dc-language') || 'en'
const index = Object.keys(languages).indexOf(locale)
document.documentElement.lang = index > 0 ? locale : 'en'
const phrases: Record<string, string[]> = translations.phrases
export const t = (key: string) => phrases[key]?.[index - 1] ?? key
export function Language() {
  return (
    <label className="field">
      {t('Language')}
      <select
        value={locale}
        onChange={(e) => {
          localStorage.setItem('dc-language', e.target.value)
          location.reload()
        }}
      >
        {Object.entries(languages).map(([k, name]) => (
          <option value={k} key={k}>
            {name}
          </option>
        ))}
      </select>
    </label>
  )
}
export function Tour() {
  const { go, v } = useApp()
  const [step, next] = useState(() => (localStorage.getItem('dc-tour') || v.items.length ? -1 : 0))
  if (step < 0 || v.items.length) return null
  const tabs = ['closet', 'today', 'ideas'] as const
  const finish = () => {
    localStorage.setItem('dc-tour', 'done')
    next(-1)
  }
  return (
    <aside className="dc-guide">
      <div>
        <b>
          {t('Quick tour')} · {step + 1}/3
        </b>{' '}
        <button className="text-link" onClick={finish}>
          {t('Skip')}
        </button>
      </div>
      <p>
        {t(
          [
            'Start with a few items. Photos stay private until you share them.',
            'Pick your plans and weather to get an outfit.',
            'Save ideas or explore looks from the community.',
          ][step],
        )}
      </p>
      <div>
        <button
          className="outline"
          onClick={() => {
            go(tabs[step])
            finish()
          }}
        >
          {t(['Open wardrobe', 'Open today', 'Explore ideas'][step])}
        </button>
        <button className="primary" onClick={() => (step === 2 ? finish() : next(step + 1))}>
          {t(step === 2 ? 'Done' : 'Next')}
        </button>
      </div>
    </aside>
  )
}
