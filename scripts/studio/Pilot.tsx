import { useState, useMemo } from 'react'
import { Printer } from 'lucide-react'
import { byAsset } from '../../src/domain/catalog'
import { type PilotReport, summarizePilot } from '../../src/domain/pilot'
import { practicePilot, readPilot } from './data'
import { chooseJson, Demo, Files, Note, Reset, Save, Start, Stat } from './ui'

export function Pilot() {
  const [all, set] = useState<PilotReport[]>([]),
    [demo, example] = useState(false)
  const [size, change] = useState('30')
  const codes = useMemo(() => new Set(all.map((x) => x.code)).size, [all])
  const n = Number(size)
  const summary = useMemo(
    () => (Number.isInteger(n) && n >= codes && n > 0 && n <= 1000000 ? summarizePilot(all, n) : null),
    [all, n, codes],
  )
  const input = (
    <Files
      label="Загрузить отчёты"
      accept=".json"
      multiple
      dark
      help="Выбери сразу все добровольные отчёты JSON одной группы. Личные копии гардеробов не подходят."
      load={async (files) => {
        const entries = await Promise.all(
          files
            .sort((a, b) => a.name.localeCompare(b.name))
            .map(async (file, index) => {
              try {
                return readPilot(chooseJson(await file.text()))
              } catch (e) {
                throw Error(
                  'Файл ' + (index + 1) + '. ' + (e instanceof Error ? e.message : 'Проверь формат.'),
                  { cause: e },
                )
              }
            }),
        )
        set(entries)
        example(false)
      }}
    />
  )
  if (!all.length)
    return (
      <Start
        kicker="03 / Пилот"
        title={
          <>
            Повторный
            <br />
            выбор
          </>
        }
        summary="Посмотри, сколько людей действительно надели предложенные комплекты и вернулись на второй неделе."
        action={input}
        pieces={['bomber', 'cream', 'trousers', 'loafers'].map((k) => byAsset[k])}
        demo={() => {
          example(true)
          set(practicePilot())
        }}
      />
    )
  const seconds = (s: number | null) => (s === null ? 'Нет замеров' : s.toLocaleString('ru') + ' с')
  return (
    <div className="report">
      <div className="heading">
        <div>
          <div className="eyebrow">03 / Пилот · 14 дней</div>
          <h1>Повторный выбор</h1>
        </div>
        <div className="right">
          <Demo show={demo} />
          <Reset
            label="Закрыть отчёты"
            onReset={() => {
              set([])
              change('30')
              example(false)
              window.scrollTo(0, 0)
            }}
          />
        </div>
      </div>
      <div className="pilot-total">
        <label>
          Участников на старте
          <input
            type="number"
            min={codes}
            max={1000000}
            value={size}
            onChange={(e) => change(e.target.value)}
          />
        </label>
        <p className="sub">
          Учитывай и тех, кто перестал участвовать. Загружено файлов — {all.length}, уникальных кодов —{' '}
          {codes}.
        </p>
      </div>
      {!summary ? (
        <p role="alert" className="error">
          Укажи целое число участников от {codes} до 1 000 000.
        </p>
      ) : (
        <>
          <dl className="stats">
            <Stat
              name="Возвращались"
              n={summary.eligible + ' из ' + summary.enrolled}
              sub="Носили в три разных дня, хотя бы раз на второй неделе"
            />
            <Stat name="На второй неделе" n={summary.secondWeek} sub="Носили от двух дней" />
            <Stat name="Подтверждений" n={summary.confirmed} sub="Дней в предложенном комплекте" />
            <Stat name="Меняли комплект" n={summary.changed} sub="Дней с поправкой после решения" />
          </dl>
          <div className="spread">
            <div>
              <h2>Данные группы</h2>
              <div className="bars">
                {[
                  ['Получены отчёты', summary.reports],
                  ['Охвачены две недели', summary.completed],
                  ['Есть с чем сравнить время', summary.paired],
                  ['Выбирают быстрее', summary.faster],
                ].map(([text, value]) => (
                  <div key={text}>
                    <div className="between">
                      <span>{text}</span>
                      <b>
                        {value} из {n}
                      </b>
                    </div>
                    <div className="bar">
                      <span style={{ width: (100 * Number(value)) / n + '%' }} />
                    </div>
                  </div>
                ))}
              </div>
              <Note>
                <b>{summary.verdict}</b>
                <p>
                  Для оценки по исходным критериям нужны полные данные 30 человек. Проверь сопоставимость
                  дней и согласие на участие.
                </p>
              </Note>
            </div>
            <aside>
              <h2>Время выбора</h2>
              <dl className="lines">
                <div>
                  <dt>Первый раз, медиана</dt>
                  <dd>{seconds(summary.firstMedian)}</dd>
                </div>
                <div>
                  <dt>Повторно, медиана</dt>
                  <dd>{seconds(summary.medianSeconds)}</dd>
                </div>
                <div>
                  <dt>Повторно, 90-й процентиль</dt>
                  <dd>{seconds(summary.p90Seconds)}</dd>
                </div>
                <div>
                  <dt>Дней с открытием</dt>
                  <dd>{summary.opened}</dd>
                </div>
                <div>
                  <dt>Без решения</dt>
                  <dd>{summary.incomplete}</dd>
                </div>
              </dl>
              <small>
                Для повторных решений сначала считается медиана каждого участника. Интервалы длиннее 15
                минут исключаются. «Надену» учитывается как решение. Факт носки подтверждается отдельно в
                дневнике.
              </small>
            </aside>
          </div>
          {all.length !== codes && (
            <Note>
              Обнаружены повторы. Для одинаковых кодов использованы самые длинные наблюдения с наибольшим
              числом событий.
            </Note>
          )}
          <div className="actions end">
            <Save name="dresscode-pilot-summary.json" value={{ demo, ...summary }}>
              Скачать сводку
            </Save>
            <button className="light" onClick={() => window.print()}>
              <Printer />
              Печать сводки
            </button>
          </div>
          <small>
            В сводку входят только общие результаты. Чтобы изменить набор файлов, закрой отчёты и загрузи
            новую группу.
          </small>
        </>
      )}
    </div>
  )
}
