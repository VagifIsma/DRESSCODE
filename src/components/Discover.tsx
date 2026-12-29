import { useRef, useState } from 'react'
import {
  Heart,
  X,
  Undo2,
  Camera,
  ScanLine,
  ArrowUpRight,
  CloudSun,
  MapPin,
  SlidersHorizontal,
} from 'lucide-react'
import { useApp } from './controller'
import { Collage } from './common'
import { collection } from '../domain/taste'
import { discoveries, titleOf } from '../domain/stylist'
import { fits } from '../domain/model'
import { resetSelection } from '../domain/decisions'

export function Discover() {
  const { v, open, patch, edition, nearby, go, tab } = useApp()
  const { profile: p, day } = v
  const votes = p.taste || []
  const [saved, view] = useState(false)
  const liked = votes
    .filter((x) => x.like)
    .map((x) => collection.find((o) => o.key === x.key)!)
    .filter(Boolean)
    .reverse()
  const [look, browse] = useState(0)
  const index = Math.min(look, Math.max(0, liked.length - 1))
  const pool = discoveries(v, edition)
  const outfit = saved ? liked[index] : pool[0]
  const start = useRef<{ x: number; y: number } | null>(null)
  const [dx, move] = useState(0)
  function save(taste: typeof votes) {
    patch((s) => ({
      ...s,
      profile: { ...s.profile, taste: taste.slice(-180) },
      day: s.day.selectionOrigin ? s.day : resetSelection(s.day),
    }))
  }
  function vote(like: boolean) {
    if (!outfit) return
    if (saved) {
      browse((index + (like ? 1 : liked.length - 1)) % liked.length)
      return
    }
    save([...votes, { like, at: Date.now(), key: outfit.key }])
  }
  const settings = () => open({ kind: 'fit' })
  const body = [
    p.height && 'рост ' + p.height,
    p.chest && 'грудь ' + p.chest,
    p.waist && 'талия ' + p.waist,
    p.hips && 'бёдра ' + p.hips,
  ]
    .filter(Boolean)
    .join(', ')
  const onboarding = tab === 'today' && !v.items.length
  const title = !outfit ? (saved ? 'Пока нет любимых' : 'Больше нет идей') : outfit.title
  const controls = (
    <div className="rate">
      {saved ? (
        <>
          <button className="outline" onClick={() => vote(false)} disabled={liked.length < 2}>
            Назад
          </button>
          <button className="text-link" onClick={() => save(votes.filter((x) => x.key !== outfit.key))}>
            Убрать
          </button>
          <button className="outline" onClick={() => vote(true)} disabled={liked.length < 2}>
            Далее
          </button>
        </>
      ) : (
        <>
          <button className="outline" onClick={() => vote(false)}>
            <X size={21} />
            Не моё
          </button>
          <button
            className="undo-rate"
            aria-label="Отменить оценку"
            disabled={!votes.length}
            onClick={() => save(votes.slice(0, -1))}
          >
            <Undo2 size={20} />
          </button>
          <button className="primary" onClick={() => vote(true)}>
            <Heart size={19} />
            Нравится
          </button>
        </>
      )}
    </div>
  )
  return (
    <section className="discover page" aria-label="Выбор образа">
      <div className="idea-top">
        <button className="text-link" onClick={() => open({ kind: 'context' })}>
          <CloudSun size={20} />
          <span className="sr-only">Погода и планы на день · </span>
          {day.custom
            ? titleOf(day) +
              (day.weather.confirmed || !day.weather.manual ? ' · ' + day.weather.temp + '°' : '')
            : 'Планы и погода'}
        </button>
        <button
          className="text-link"
          aria-pressed={saved}
          onClick={() => {
            view(!saved)
            browse(0)
          }}
        >
          <span className="sr-only">Понравившиеся идеи · </span>
          <Heart size={17} fill={saved ? 'currentColor' : 'none'} />
          {saved ? 'К подбору' : 'Нравится · ' + liked.length}
        </button>
      </div>
      {onboarding && (
        <div className="start-path">
          <button onClick={settings}>
            <ScanLine size={19} />
            {body || p.size ? 'Мои мерки' : 'Снять мерки'}
          </button>
          <button onClick={() => open({ kind: 'photo' })}>
            <Camera size={19} />
            Снять вещи
          </button>
          <button onClick={() => go('ideas')}>
            <Heart size={18} />
            Листать идеи
          </button>
        </div>
      )}
      <div className="idea-grid">
        <div
          className="idea-art"
          tabIndex={0}
          role="group"
          aria-label="Листай стрелками влево и вправо"
          onKeyDown={(e) => {
            if (!e.repeat && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
              e.preventDefault()
              vote(e.key === 'ArrowRight')
            }
          }}
          onPointerDown={(e) => {
            if (e.isPrimary && e.button === 0) {
              start.current = { x: e.clientX, y: e.clientY }
              e.currentTarget.setPointerCapture(e.pointerId)
            }
          }}
          onPointerMove={(e) => {
            if (start.current && e.isPrimary) move(e.clientX - start.current.x)
          }}
          onPointerUp={(e) => {
            if (!start.current || !e.isPrimary) return
            const d = e.clientX - start.current.x
            if (Math.abs(d) > 65 && Math.abs(d) > Math.abs(e.clientY - start.current.y) * 1.35)
              vote(d > 0)
            start.current = null
            move(0)
          }}
          onPointerCancel={() => {
            start.current = null
            move(0)
          }}
        >
          {outfit ? (
            <div
              key={outfit.key}
              className="swipe-frame"
              style={{ transform: 'translateX(' + dx * 0.55 + 'px) rotate(' + dx / 35 + 'deg)' }}
            >
              <Collage items={outfit.pieces} />
            </div>
          ) : (
            <Heart size={56} strokeWidth={1} />
          )}
          {Math.abs(dx) > 45 && !saved && (
            <strong className="swipe-hint">{dx > 0 ? 'Нравится' : 'Не моё'}</strong>
          )}
        </div>
        <div className="idea-copy">
          <div className="eyebrow">
            <span className="red-rule" />
            {saved
              ? 'Любимые идеи' + (liked.length ? ' · ' + (index + 1) + ' / ' + liked.length : '')
              : 'Идея образа · ' + String(votes.length + 1).padStart(2, '0')}
          </div>
          <div className="idea-heading">
            <h1 aria-live="polite">{title}</h1>
          </div>
          {outfit ? (
            <>
              <p className="idea-pieces">{outfit.pieces.map((x) => x.name).join(' · ')}</p>
              {controls}
              <p className="idea-note">
                {saved
                  ? 'Выбери вещь ниже, чтобы найти похожую в Баку.'
                  : !votes.length
                    ? 'Смахни вправо, если нравится, или влево, чтобы пропустить.'
                    : pool[0]?.affinity > 0
                      ? 'В этом образе повторяются детали, которые тебе понравились.'
                      : 'Оценки влияют и на подбор из твоего гардероба.'}
              </p>
            </>
          ) : (
            <>
              <p>
                {saved
                  ? 'Отметь понравившиеся образы сердцем.'
                  : 'Измени планы или предпочтения, чтобы открыть другие сочетания.'}
              </p>
              {saved ? (
                <button className="primary" onClick={() => view(false)}>
                  Смотреть идеи
                </button>
              ) : (
                <button className="outline" onClick={() => open({ kind: 'context' })}>
                  Изменить планы
                </button>
              )}
            </>
          )}
          <div className="idea-actions">
            {onboarding ? (
              <button className="text-link" onClick={() => open({ kind: 'context', story: true })}>
                Что мне надеть сегодня? <ArrowUpRight size={17} />
              </button>
            ) : (
              <button className="text-link" onClick={settings}>
                <ScanLine size={18} />
                Мои параметры · фото и мерки
              </button>
            )}
            <button
              className="text-link"
              aria-label="Мой стиль"
              onClick={() => open({ kind: 'preferences' })}
            >
              <SlidersHorizontal size={19} />
            </button>
          </div>
          {(body || p.size || p.fit !== 'any') && (
            <p className="idea-note">
              {p.fit !== 'any' && fits[p.fit] + ' посадка. '}
              {body && 'Для сверки с таблицей марки — ' + body + ' см. '}
              {p.size && 'Одежда ' + p.size + '.'}
            </p>
          )}
        </div>
      </div>
      <div className="idea-next">
        <div>
          <h3>{v.items.length ? 'Мой гардероб' : 'Что уже есть в шкафу?'}</h3>
          <div className="actions">
            <button className="primary" onClick={() => open({ kind: 'photo' })}>
              <Camera size={18} />
              Добавить по фото
            </button>
            {v.items.length ? (
              <button className="text-link" onClick={() => go('today')}>
                Что мне надеть?
              </button>
            ) : (
              <button className="text-link" onClick={() => open({ kind: 'pick' })}>
                Выбрать свои вещи
              </button>
            )}
          </div>
        </div>
        <div>
          <h3>
            <MapPin size={18} /> Найти похожее в Баку
          </h3>
          <div className="actions">
            {outfit?.pieces.map((i) => (
              <button
                className="text-link"
                key={i.id}
                aria-label={'Искать в Баку · ' + i.name}
                onClick={() => nearby(i.asset)}
              >
                {i.name}
                <ArrowUpRight size={14} />
              </button>
            ))}
          </div>
        </div>
      </div>
      {!!votes.length && (
        <button
          className="text-link"
          onClick={() =>
            open({
              kind: 'confirm',
              title: 'Начать подбор заново?',
              text: 'Все оценки идей будут удалены. Избранное из гардероба останется.',
              button: 'Сбросить оценки',
              danger: true,
              action: () => {
                save([])
                view(false)
              },
            })
          }
        >
          Сбросить оценки · {votes.length}
        </button>
      )}
    </section>
  )
}
