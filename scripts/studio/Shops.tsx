import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Printer } from 'lucide-react'
import { byAsset } from '../../src/domain/catalog'
import { visible, type Stock } from '../../src/domain/market'
import { training } from '../training'
import { amend, figures, inventory, money, post, practice, type Scenario } from './data'
import { chooseJson, Demo, Files, Note, Reset, Save, Start, Stat } from './ui'

const stockState = (r: Stock, at: number) =>
  !r.quantity ? 'Нет в наличии' : visible(r, at) ? 'В наличии' : 'Срок истёк'
const filters = ['Все статусы', 'В наличии', 'Нет в наличии', 'Срок истёк']
const size = 12
export function Shops() {
  const [s, set] = useState<Scenario>()
  const [now, time] = useState(Date.now),
    [filter, state] = useState(filters[0]),
    [q, query] = useState(''),
    [branch, pick] = useState(''),
    [page, go] = useState(0)
  const current = useRef<Scenario | undefined>(undefined)
  function apply(value?: Scenario) {
    set(value)
    current.current = value
    go(0)
    time(Date.now())
    if (!value) {
      query('')
      pick('')
      state(filters[0])
      window.scrollTo(0, 0)
    }
  }
  useEffect(() => {
    if (!s) return
    const tick = setInterval(() => time(Date.now()), 15000)
    return () => clearInterval(tick)
  }, [s])
  if (!s)
    return (
      <Start
        kicker="01 / Магазины"
        title={
          <>
            Проверка
            <br />
            ассортимента
          </>
        }
        summary="Проверь наличие по точкам, сроки обновления и расчёт за заказы с учётом возвратов."
        action={
          <Files
            label="Проверить файлы"
            dark
            multiple
            accept=".csv,.json"
            help="Выбери вместе два файла — кампанию JSON и полный остаток CSV."
            load={async (files) => {
              const config = files.find((f) => /\.json$/i.test(f.name)),
                csv = files.find((f) => /\.csv$/i.test(f.name))
              if (!config || !csv || files.length !== 2)
                throw Error('Нужны один JSON кампании и один CSV с остатками.')
              const [params, rows] = await Promise.all([config.text(), csv.text()])
              const parsed = inventory(chooseJson(params), rows)
              if (!current.current) apply(parsed)
            }}
          />
        }
        pieces={['coat', 'oxford', 'jeans', 'boots'].map((k) => byAsset[k])}
        demo={() => apply(practice(Date.now()))}
      />
    )
  const summary = figures(s, now)
  const example = training(now)
  const test = s.demo && s.campaign.id === 'preview' && s.campaign.partner === 'preview'
  const change = (f: (value: Scenario) => Scenario) => {
    if (!current.current || current.current.campaign !== s.campaign) throw Error('Проверка уже закрыта.')
    apply(f(current.current))
  }
  const selected = s.rows.filter(
    (r) =>
      (!branch || r.branch === branch) &&
      (filter === filters[0] || filter === stockState(r, now)) &&
      [r.title, r.district, r.city, r.store, r.size, r.variant]
        .join(' ')
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  )
  const pages = Math.max(1, Math.ceil(selected.length / size)),
    index = Math.min(page, pages - 1)
  const paid = s.events.some((x) => x.order === example.payment.order && x.kind === 'paid'),
    refunded = s.events.some((x) => x.order === example.refund.order && x.kind === 'refund')
  return (
    <div className="report">
      <div className="heading">
        <div>
          <div className="eyebrow">01 / Магазины</div>
          <h1>Ассортимент</h1>
          <p className="sub">
            {s.campaign.partner} · {s.campaign.id} · {summary.status}
          </p>
        </div>
        <div className="right">
          <Demo show={s.demo} />
          <Reset label="Закрыть проверку" onReset={() => apply()} />
        </div>
      </div>
      <dl className="stats">
        <Stat
          n={summary.available}
          name="В наличии"
          sub={'из ' + summary.total + ' вариантов по точкам'}
        />
        <Stat n={summary.soldOut} name="Нет в наличии" />
        <Stat n={summary.expired} name="Просрочено" />
        <Stat n={summary.canShow} name="Могут попасть в выдачу" sub="До личных фильтров" />
      </dl>
      <div className="spread">
        <div>
          <div className="between">
            <h2>Остатки</h2>
            <span className="sub">Найдено · {selected.length}</span>
          </div>
          <div className="filters">
            <input
              aria-label="Поиск по ассортименту"
              type="search"
              placeholder="Название, размер…"
              value={q}
              onChange={(e) => {
                query(e.target.value)
                go(0)
              }}
            />
            <select
              aria-label="Филиал"
              value={branch}
              onChange={(e) => {
                pick(e.target.value)
                go(0)
              }}
            >
              <option value="">Все точки</option>
              {s.campaign.branches.map((b) => (
                <option key={b} value={b}>
                  {b} · {s.rows.find((r) => r.branch === b)?.district || 'Без остатков'}
                </option>
              ))}
            </select>
            <select
              aria-label="Наличие"
              value={filter}
              onChange={(e) => {
                state(e.target.value)
                go(0)
              }}
            >
              {filters.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </div>
          <ul className="stock">
            {selected.slice(index * size, (index + 1) * size).map((r) => (
              <li key={r.branch + '/' + r.variant}>
                <div className="product">
                  <b>
                    {r.title} · {r.size}
                  </b>
                  <small>
                    {r.city}, {r.district} · {r.branch}
                  </small>
                </div>
                <div className="stock-meta">
                  <span>{money(r.price)}</span>
                  <small>{r.quantity} шт.</small>
                </div>
                <small className={visible(r, now) ? 'ok' : 'bad'}>{stockState(r, now)}</small>
              </li>
            ))}
          </ul>
          {!selected.length && (
            <Note>По этим условиям вариантов нет. Измени фильтры или строку поиска.</Note>
          )}
          {pages > 1 && (
            <div className="pager">
              <button
                className="light"
                aria-label="Предыдущая страница"
                disabled={!index}
                onClick={() => go(index - 1)}
              >
                <ArrowLeft />
              </button>
              <span aria-live="polite">
                {index + 1} / {pages}
              </span>
              <button
                className="light"
                aria-label="Следующая страница"
                disabled={index + 1 >= pages}
                onClick={() => go(index + 1)}
              >
                <ArrowRight />
              </button>
            </div>
          )}
          <div className="actions">
            <Files
              label="Обновить из CSV"
              accept=".csv"
              load={async ([f]) => {
                const csv = await f.text()
                change((x) => amend(x, csv))
                return 'Изменения проверены. Остатки обновлены в этом окне.'
              }}
            />
          </div>
          <small>
            Добавляются только изменения. Варианты старше одного часа или с истёкшим сроком скрыты от
            покупателей.
          </small>
        </div>
        <aside>
          <h2>Сверка заказов</h2>
          <dl className="lines">
            <div>
              <dt>Оплачено заказов</dt>
              <dd>{summary.orders + summary.returns}</dd>
            </div>
            <div>
              <dt>Полных возвратов</dt>
              <dd>{summary.returns}</dd>
            </div>
            <div>
              <dt>После возвратов</dt>
              <dd>{summary.orders}</dd>
            </div>
            <div>
              <dt>Оборот</dt>
              <dd>{money(summary.turnover)}</dd>
            </div>
            <div>
              <dt>За один заказ</dt>
              <dd>{money(s.campaign.fee)}</dd>
            </div>
            <div>
              <dt>Бюджет</dt>
              <dd>{money(s.campaign.budget)}</dd>
            </div>
            <div>
              <dt>Остаток бюджета</dt>
              <dd>{money(summary.remaining)}</dd>
            </div>
          </dl>
          <div className="total" role="status">
            <span>Расчётное начисление</span>
            <strong>{money(summary.charge)}</strong>
          </div>
          <small>
            Учитывается один платёж за заказ. Дополнительные продажи не измерены. Средства не
            списываются.
          </small>
          {test ? (
            <div className="actions">
              <button
                className="solid"
                disabled={paid}
                onClick={() => change((x) => post(x, [example.payment]))}
              >
                {paid && <Check />}Учесть оплату
              </button>
              <button
                className="light"
                disabled={!paid || refunded}
                onClick={() => change((x) => post(x, [example.refund]))}
              >
                Полный возврат
              </button>
              {paid && (
                <button className="text-link" onClick={() => apply({ ...s, events: [] })}>
                  Сбросить расчёт
                </button>
              )}
            </div>
          ) : (
            <div className="actions">
              <Files
                label="Загрузить события"
                multiple
                accept=".json"
                help="Один JSON на оплату или полный возврат. При одновременном выборе сначала идут оплаты."
                load={async (list) => {
                  const events = await Promise.all(
                    list.map(async (f) => chooseJson<{ kind?: string }>(await f.text())),
                  )
                  events.sort((a, b) => Number(a?.kind === 'refund') - Number(b?.kind === 'refund'))
                  change((x) => post(x, events))
                  return 'События обработаны. Дубликаты исключены.'
                }}
              />
            </div>
          )}
          {test && (
            <details>
              <summary>Шаблоны для магазина</summary>
              <div className="actions">
                <Save name="campaign.json" value={example.campaign}>
                  Кампания
                </Save>
                <Save csv name="inventory.csv" value={example.inventory}>
                  Остатки
                </Save>
                <Save csv name="delta.csv" value={example.delta}>
                  Изменения
                </Save>
              </div>
              <small>
                Показ выключен. Подставь реквизиты магазина и актуальные даты перед использованием.
              </small>
            </details>
          )}
        </aside>
      </div>
      <div className="actions end">
        <Save name="dresscode-stock-summary.json" value={summary}>
          Скачать сводку
        </Save>
        <button className="light" onClick={() => window.print()}>
          <Printer />
          Печать сводки
        </button>
      </div>
      <small>В печать попадут сводные показатели и текущая страница остатков.</small>
    </div>
  )
}
