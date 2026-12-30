import { FinanceLink } from './finance/Finance'
import { useState, useMemo } from 'react'
import {
  ArrowUpRight,
  Flame,
  CheckCheck,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  LockKeyhole,
} from 'lucide-react'
import {
  AREAS,
  months,
  shift,
  dateOf,
  fmt,
  short,
  numbers,
  checklist,
  sum,
  hello,
  startWeek,
  type Stats,
  type Area,
  type Life,
} from './model'
import { useLife, Title, Bar, Daily, MiniBoard, Photo, Empty } from './common'
const looks = [
  'Brisa',
  'Rosé',
  'Atleta',
  'Leitora',
  'Executiva',
  'Potência',
  'Pérola',
  'Intelectual',
  'Campeã',
]
const skies = ['Ameixa', 'Pôr do sol', 'Lavanda', 'Floresta']
const unlock = [0, 0, 0, 60, 120, 250, 0, 500, 500]
export function avatar(s: Life, stats: Stats) {
  const p = s.profile
  if (!p.auto) return stats.total >= unlock[p.look] ? p.look : 0
  const a = AREAS.reduce((best, a) => (stats.xp[a] > stats.xp[best] ? a : best), 'estudos')
  if (!stats.total) return unlock[p.look] === 0 ? p.look : 0
  switch (a) {
    case 'corpo':
      return stats.xp.corpo >= 500 ? 8 : stats.total >= 250 ? 5 : 2
    case 'estudos':
      return stats.xp.estudos >= 500 ? 7 : stats.total >= 60 ? 3 : 0
    case 'business':
    case 'bank':
      return stats.total >= 120 ? 4 : 1
    case 'mental':
      return stats.xp.mental >= 60 ? 6 : 1
    default:
      return 0
  }
}
export function Doll({ index }: { index: number }) {
  return (
    <span
      className="doll"
      role="img"
      aria-label={'Lud Now · ' + looks[index]}
      style={{
        backgroundImage: 'url(/' + ['lud', 'looks', 'extra'][Math.floor(index / 3)] + '.webp)',
        backgroundPosition: [0, 50, 100, 0, 50, 100, 0, 50.7, 100][index] + '% top',
        backgroundSize: index >= 6 ? [281, 340, 289][index - 6] + '% auto' : undefined,
      }}
    />
  )
}
export function Character({
  full = false,
  profile,
}: {
  full?: boolean
  profile?: Life['profile']
}) {
  const { stats, s, go } = useLife()
  const p = profile || s.profile
  const look = avatar({ ...s, profile: p }, stats)
  const score = stats.total % 250
  return (
    <section className={'character sky' + p.sky + (full ? ' full' : '')}>
      <div className="orbits" aria-hidden="true" />
      <Doll index={look} />
      <div className="char-txt">
        <p className="overline">
          <Sparkles size={15} /> Nível {stats.level}
        </p>
        <h2>
          Lud <i>Now</i>
        </h2>
        <Bar percent={score / 2.5} />
        <div className="split score">
          <b>{score} / 250 XP</b>
        </div>
        {full ? (
          <p>
            {looks[look]} · {stats.total.toLocaleString('pt-BR')} XP
          </p>
        ) : (
          <button className="glass" onClick={() => go('now')}>
            Ver evolução <ArrowUpRight size={15} />
          </button>
        )}
      </div>
    </section>
  )
}
function Welcome() {
  const { s, today, stats } = useLife(),
    list = checklist(s, today)
  return (
    <section className="welcome">
      <h1>
        {hello()}, <i>{s.profile.name}</i>
        <span className="twinkle">✧</span>
      </h1>
      <p>
        {list.length === 0
          ? 'O que você quer cultivar hoje?'
          : list.every((i) => i.checked)
            ? 'Todas as ações de hoje concluídas. Hora de descansar.'
            : 'Um dia de cada vez, no seu ritmo.'}
      </p>
      <div className="metrics">
        <div>
          <Sparkles />
          <div>
            <b>{stats.daily[today] || 0} XP</b>
            <small>Pontos hoje</small>
          </div>
        </div>
        <div>
          <CheckCheck />
          <div>
            <b>
              {list.filter((r) => r.checked).length}/{list.length}
            </b>
            <small>Concluídas</small>
          </div>
        </div>
        <div>
          <Flame />
          <div>
            <b>
              {stats.streak} {stats.streak === 1 ? 'dia' : 'dias'}
            </b>
            <small>Sequência</small>
          </div>
        </div>
      </div>
    </section>
  )
}
function Calendar({ year, setYear }: { year: number; setYear: (n: number) => void }) {
  const { stats, today, open } = useLife()
  const [selected, choose] = useState('')
  const [focus, move] = useState('')
  const first = year + '-01-01',
    start = startWeek(first),
    end = year + '-12-31'
  const dates = useMemo(() => numbers(54 * 7).map((i) => shift(start, i)), [start])
  const labels = useMemo(() => {
    const f = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeZone: 'UTC' })
    return Object.fromEntries(dates.map((d) => [d, f.format(dateOf(d))]))
  }, [dates])
  const total = dates.filter((d) => d >= first && d <= end && stats.daily[d]).length
  const nWeeks = Math.ceil((dates.indexOf(end) + 1) / 7)
  const cell = (d: string, j?: number) => {
    const pts = stats.daily[d] || 0
    const text = labels[d] + ' · ' + (d > today ? 'Futuro' : pts + ' XP')
    const pivot = focus.startsWith(String(year))
      ? focus
      : today.startsWith(String(year))
        ? today
        : first
    return (
      <button
        key={d}
        tabIndex={d === pivot ? 0 : -1}
        data-date={d}
        onKeyDown={(e) => {
          const vertical = j === undefined ? 7 : 1,
            horizontal = vertical === 1 ? 7 : 1
          const step = (
            {
              ArrowUp: -vertical,
              ArrowDown: vertical,
              ArrowLeft: -horizontal,
              ArrowRight: horizontal,
            } as Record<string, number>
          )[e.key]
          if (!step) return
          e.preventDefault()
          const next = shift(d, step)
          e.currentTarget
            .closest('.calendar')
            ?.querySelector<HTMLButtonElement>(
              (j === undefined ? '.miniheat' : '.heat') + ' [data-date="' + next + '"]',
            )
            ?.focus()
        }}
        style={
          j === undefined ? undefined : { gridRow: (j % 7) + 2, gridColumn: Math.floor(j / 7) + 2 }
        }
        data-l={d > today ? 'future' : !pts ? 0 : pts < 25 ? 1 : pts < 50 ? 2 : pts < 80 ? 3 : 4}
        aria-label={text}
        className={d === today ? 'current' : ''}
        onFocus={() => {
          choose(d)
          move(d)
        }}
        onMouseEnter={() => choose(d)}
        onClick={() => open({ type: 'day', date: d })}
        title={text}
      />
    )
  }
  return (
    <section className="card calendar">
      <div className="split wrap">
        <div>
          <h2>Minha constância</h2>
          <p className="sub">
            {total} {total === 1 ? 'dia ativo' : 'dias ativos'} em {year}
          </p>
        </div>
        <div className="row tight year-select">
          <button
            className="icon tiny"
            disabled={year <= 1901}
            aria-label="Ano anterior"
            onClick={() => {
              setYear(year - 1)
              choose('')
            }}
          >
            <ChevronLeft />
          </button>
          <b>{year}</b>
          <button
            className="icon tiny"
            disabled={year >= 2199}
            aria-label="Próximo ano"
            onClick={() => {
              setYear(year + 1)
              choose('')
            }}
          >
            <ChevronRight />
          </button>
        </div>
      </div>
      <div
        className="heat"
        style={{ gridTemplateColumns: '26px repeat(' + nWeeks + ',minmax(0,1fr))' }}
      >
        {months.map((m, i) => (
          <span
            key={m}
            style={{
              gridColumn:
                2 +
                Math.floor(dates.indexOf(year + '-' + String(i + 1).padStart(2, '0') + '-01') / 7) +
                ' / span 3',
              gridRow: 1,
            }}
          >
            {m}
          </span>
        ))}
        {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((w, i) => (
          <span key={i} style={{ gridRow: i + 2, gridColumn: 1 }}>
            {i % 2 ? w : ''}
          </span>
        ))}
        {dates.slice(0, nWeeks * 7).map((d, j) => (d < first || d > end ? null : cell(d, j)))}
      </div>
      <div className="miniheat">
        {months.map((m, i) => (
          <div key={m}>
            <small>{m}</small>
            <div>
              {dates
                .filter((d) => d.startsWith(year + '-' + String(i + 1).padStart(2, '0')))
                .map((d, j) => (
                  <div
                    key={d}
                    style={{ gridColumn: j === 0 ? dateOf(d).getUTCDay() + 1 : undefined }}
                  >
                    {cell(d)}
                  </div>
                ))}
            </div>
          </div>
        ))}
      </div>
      <div className="split wrap legend">
        <span>
          {selected
            ? short(selected) + ' · ' + (stats.daily[selected] || 0) + ' XP'
            : 'Toque em um dia ou use as setas do teclado.'}
        </span>
        <div className="row tight">
          Menos{' '}
          {numbers(5).map((i) => (
            <i key={i} data-l={i} />
          ))}{' '}
          Mais
        </div>
      </div>
    </section>
  )
}
export function DaySummary({ date }: { date: string }) {
  const { s, stats, go, select } = useLife()
  const count = stats.entries.filter((e) => e.date === date).length
  return (
    <div className="stack">
      <h3>
        {count} {count === 1 ? 'ação concluída' : 'ações concluídas'} · {stats.daily[date] || 0} XP
      </h3>
      <p className="muted">{checklist(s, date).length} ações na lista desse dia.</p>
      <button
        className="btn primary"
        onClick={() => {
          go('home')
          select(date)
        }}
      >
        Abrir lista do dia <ArrowRight />
      </button>
    </div>
  )
}
function Monthly({ year }: { year: number }) {
  const { s, stats } = useLife()
  const [filter, set] = useState<Area | ''>(''),
    [chosen, pick] = useState(-1)
  const pts = numbers(12).map(() => 0),
    count = pts.slice()
  for (const e of stats.entries)
    if (e.date.startsWith(String(year)) && (!filter || filter === e.area)) {
      const index = +e.date.slice(5, 7) - 1
      pts[index] += e.xp
      count[index]++
    }
  const max = Math.max(1, ...pts)
  return (
    <section className="card monthly">
      <div className="split wrap">
        <h2>Evolução mensal</h2>
        <select
          className="small-select"
          aria-label="Filtrar por área"
          value={filter}
          onChange={(e) => set(e.target.value as Area)}
        >
          <option value="">Todas as áreas</option>
          {AREAS.map((a) => (
            <option key={a} value={a}>
              {s.areas[a].name}
            </option>
          ))}
        </select>
      </div>
      <p className="sub" aria-live="polite">
        {chosen === -1
          ? year + ' · ' + sum(pts).toLocaleString('pt-BR') + ' XP · ' + sum(count) + ' ações'
          : months[chosen] + ' · ' + pts[chosen] + ' XP · ' + count[chosen] + ' ações'}
      </p>
      <div className="bars">
        {pts.map((v, i) => (
          <button
            key={i}
            aria-pressed={chosen === i}
            onClick={() => pick(chosen === i ? -1 : i)}
            aria-label={months[i] + ' ' + v + ' XP'}
          >
            <span>
              <i style={{ height: (v / max) * 100 + '%' }} />
            </span>
            {months[i]}
          </button>
        ))}
      </div>
      <button className="link" onClick={() => pick(-1)}>
        Total do ano
      </button>
    </section>
  )
}
function Breakdown({ year }: { year?: number }) {
  const { stats, s, go } = useLife()
  const totals = AREAS.map((a) =>
    year
      ? sum(
          stats.entries
            .filter((e) => e.area === a && e.date.startsWith(String(year)))
            .map((e) => e.xp),
        )
      : stats.xp[a],
  )
  return (
    <section className="card distribution">
      <h2>{year ? 'Pontos por área' : 'Meus atributos'}</h2>
      <p className="sub">
        {year || 'Desde o início'} · {sum(totals).toLocaleString('pt-BR')} XP
      </p>
      {AREAS.map((a, i) => (
        <button key={a} className="spread" onClick={() => go(a)}>
          <span>
            {s.areas[a].icon}{' '}
            {year
              ? s.areas[a].name
              : ['Aprendizado', 'Força', 'Criação', 'Planejamento', 'Presença', 'Clareza'][i]}
          </span>
          <Bar percent={(100 * totals[i]) / Math.max(...totals, 1)} />
          <small>{totals[i]} XP</small>
        </button>
      ))}
    </section>
  )
}
function Reminders() {
  const { s, open, go } = useLife()
  const items = s.wishes.filter((w) => w.pin && !w.archived && w.progress < 100)
  return (
    <section className="card">
      <div className="split">
        <h2>No meu horizonte</h2>
        <button className="link" onClick={() => go('wishes')}>
          Wish List <ArrowUpRight size={15} />
        </button>
      </div>
      {items.length === 0 ? (
        <Empty text="Fixe seus próximos desejos aqui.">
          <button className="link" onClick={() => open({ type: 'wish' })}>
            Novo desejo
          </button>
        </Empty>
      ) : (
        <div className="pins">
          {items.map((w) => (
            <button className="pin row" key={w.id} onClick={() => open({ type: 'wish', item: w })}>
              <Photo id={w.photo} alt="" />
              <div>
                <b>{w.title}</b>
                <small>
                  {w.date ? fmt(w.date) + ' · ' : ''}
                  {w.progress}%
                </small>
                <Bar percent={w.progress} />
              </div>
            </button>
          ))}
        </div>
      )}
    </section>
  )
}
export function Dashboard({ annual = false }: { annual?: boolean }) {
  const { today } = useLife()
  const [year, set] = useState(annual ? Math.max(2027, +today.slice(0, 4)) : +today.slice(0, 4))
  return (
    <div className="stack">
      {annual ? (
        <Title name="Meu ano" sub="Calendário e evolução" />
      ) : (
        <>
          <Welcome />
          <div className="grid primary-grid">
            <Daily />
            <aside className="stack">
              <Character />
              <MiniBoard />
            </aside>
          </div>
        </>
      )}
      <Calendar year={year} setYear={set} />
      <div className="grid">
        <Monthly year={year} />
        <Breakdown year={year} />
      </div>
      {!annual && (
        <>
          <FinanceLink />
          <Reminders />
        </>
      )}
    </div>
  )
}
export function Studio() {
  const { s, stats, change, busy } = useLife()
  const [p, set] = useState(s.profile),
    [changed, mark] = useState(false)
  function patch(data: Partial<typeof p>) {
    set({ ...p, ...data })
    mark(true)
  }
  return (
    <div className="stack">
      <Title name="Lud Now" sub="Meu personagem" />
      <div className="grid studio">
        <div className="stack">
          <Character full profile={p} />
          <Breakdown />
        </div>
        <div className="card stack">
          <h2>Meu estilo</h2>
          <label className="check">
            <input
              type="checkbox"
              checked={p.auto}
              onChange={(e) => patch({ auto: e.target.checked })}
            />{' '}
            Evoluir com minhas atividades
          </label>
          <p className="muted">
            O visual automático acompanha a área com mais XP. A cada 250 XP, você sobe de nível.
            Dias de descanso não tiram pontos.
          </p>
          <div className="looks">
            {looks.map((l, i) => {
              const locked = stats.total < unlock[i]
              return (
                <button
                  key={l}
                  aria-pressed={avatar({ ...s, profile: p }, stats) === i}
                  disabled={locked}
                  onClick={() => patch({ look: i, auto: false })}
                >
                  <Doll index={i} />
                  <b>{l}</b>
                  {locked && (
                    <small>
                      <LockKeyhole size={13} /> {unlock[i]} XP
                    </small>
                  )}
                </button>
              )
            })}
          </div>
          <label>
            Cenário
            <select value={p.sky} onChange={(e) => patch({ sky: +e.target.value })}>
              {skies.map((x, i) => (
                <option key={i} value={i}>
                  {x}
                </option>
              ))}
            </select>
          </label>
          <button
            className="btn primary"
            disabled={busy || !changed}
            onClick={async () => {
              if (
                await change((d) => {
                  d.profile = p
                }, 'Visual salvo')
              )
                mark(false)
            }}
          >
            Salvar visual
          </button>
          <details>
            <summary>Como os visuais mudam?</summary>
            <p>
              Com evolução ativa, Estudos libera a Leitora a partir de 60 XP totais, Business e Bank
              usam a Executiva a partir de 120 XP. Corpo usa Atleta e passa a Potência com 250 XP.
              Mental usa Rosé e passa a Pérola com 60 XP na área. Espiritual usa Brisa. A partir de
              500 XP acumulados você pode escolher Intelectual ou Campeã. No automático elas
              aparecem ao somar 500 XP em Estudos ou Corpo, respectivamente, quando a área lidera.
              Para escolher livremente entre os visuais liberados, toque em um deles.
            </p>
            <p>
              São ilustrações de jogo. Os atributos representam ações registradas e não medem sua
              saúde ou seu corpo.
            </p>
          </details>
        </div>
      </div>
    </div>
  )
}
