import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Plus,
  X,
  ImagePlus,
  Check,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Trash2,
  PenLine,
} from 'lucide-react'
import {
  type Life,
  type Goal,
  type Area,
  type Task,
  type Vision,
  type Wish,
  type Note,
  type Stats,
  suggestions,
  short,
  shift,
  toggle,
  done,
  newGoal,
  fmt,
  weekdays,
  dateOf,
  numbers,
  startWeek,
  checklist,
  uid,
} from './model'
import { type Uploads, compress, getPhoto } from './storage'

export type Page = Area | 'finance' | 'home' | 'year' | 'now' | 'board' | 'wishes' | 'settings'
export type Dialog =
  | import('./finance/data').Editor
  | { type: 'goal'; goal: Goal }
  | { type: 'vision'; item?: Vision; area?: Area }
  | { type: 'wish'; item?: Wish }
  | { type: 'note'; item?: Note }
  | { type: 'photo'; id: string; title: string }
  | { type: 'menu' }
  | { type: 'day'; date: string }
type AppState = {
  s: Life
  user: string
  today: string
  day: string
  select: (day: string) => void
  stats: Stats
  go: (to: Page) => void
  open: (dlg: Dialog | null) => void
  notify: (msg: string) => void
  busy: boolean
  change: (
    edit: (s: Life) => void,
    msg?: string,
    files?: Uploads,
    close?: boolean,
  ) => Promise<boolean>
}
export const Context = createContext<AppState>(null!)
export const useLife = () => useContext(Context)
export function Title({
  name,
  sub,
  children,
}: {
  name: string
  sub?: string
  children?: ReactNode
}) {
  return (
    <header className="heading split">
      <div>
        {sub && <p className="cap">{sub}</p>}
        <h1>{name}</h1>
      </div>
      {children}
    </header>
  )
}
export function NewGoal({
  area = 'estudos',
  start,
  label = 'Nova meta',
}: {
  area?: Area
  start?: string
  label?: string
}) {
  const { open, today } = useLife()
  return (
    <button
      className="btn primary"
      onClick={() => open({ type: 'goal', goal: newGoal(area, start ?? today) })}
    >
      <Plus size={18} />
      {label}
    </button>
  )
}
export function Empty({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <p>{text}</p>
      {children}
    </div>
  )
}
export function Bar({ percent }: { percent: number }) {
  return (
    <div className="bar">
      <div style={{ width: Math.min(percent, 100) + '%' }} />
    </div>
  )
}
export function Modal({
  title,
  children,
  wide = false,
}: {
  title: string
  children: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const { open, busy } = useLife()
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={wide ? 'wide' : ''}
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) open(null)
      }}
    >
      <div className="split modal-head">
        <h2>{title}</h2>
        <button className="icon" aria-label="Fechar" disabled={busy} onClick={() => open(null)}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  )
}
export function Photo({ id, alt, file }: { id: string; alt: string; file?: Blob }) {
  const { user } = useLife()
  const [src, setSrc] = useState('')
  const [fail, setFail] = useState(false)
  useEffect(() => {
    setFail(false)
    setSrc('')
    if (!id || id.startsWith('idea-')) return
    let active = true,
      href = ''
    ;(file ? Promise.resolve(file) : getPhoto(user, id))
      .then((b) => {
        if (active) {
          href = URL.createObjectURL(b)
          setSrc(href)
        }
      })
      .catch(() => {
        if (active) setFail(true)
      })
    return () => {
      active = false
      if (href) URL.revokeObjectURL(href)
    }
  }, [id, user, file])
  if (!id)
    return (
      <span className="placeholder">
        <ImagePlus />
      </span>
    )
  if (id.startsWith('idea-')) return <img loading="lazy" src={'/' + id + '.webp'} alt={alt} />
  if (fail) return <span className="placeholder">Foto indisponível</span>
  return src ? <img src={src} alt={alt} /> : <span className="placeholder">…</span>
}
export function PhotoField({
  label,
  id,
  files,
  setId,
  loading,
}: {
  label: string
  id: string
  files: Uploads
  setId: (s: string) => void
  loading: (n: number) => void
}) {
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  return (
    <div className="photo-field">
      <label>
        {label}
        <span className="upload">
          {id ? <Photo id={id} file={files[id]} alt={label} /> : <ImagePlus />}
          <span>{pending ? 'Preparando…' : id ? 'Trocar foto' : 'Adicionar foto'}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={pending}
            onChange={async (e) => {
              const f = e.currentTarget.files?.[0]
              e.currentTarget.value = ''
              if (!f) return
              loading(1)
              setError('')
              setPending(true)
              try {
                const k = uid()
                files[k] = await compress(f)
                setId(k)
              } catch (e) {
                setError((e as Error).message)
              } finally {
                loading(-1)
                setPending(false)
              }
            }}
          />
        </span>
      </label>
      {id && (
        <button type="button" className="link" disabled={pending} onClick={() => setId('')}>
          Remover foto
        </button>
      )}
      {error && <p className="error">{error}</p>}
    </div>
  )
}
export function Footer({ del, wait = false }: { del?: () => void; wait?: boolean }) {
  const { busy, open } = useLife()
  return (
    <footer className="row formfoot">
      {del && (
        <button
          aria-label="Excluir"
          type="button"
          className="icon danger"
          onClick={del}
          disabled={busy || wait}
        >
          <Trash2 />
        </button>
      )}
      <button type="button" className="btn quiet" onClick={() => open(null)} disabled={busy}>
        Cancelar
      </button>
      <button type="submit" className="btn primary" disabled={busy || wait}>
        {busy ? 'Salvando…' : 'Salvar'}
      </button>
    </footer>
  )
}
export function TaskLine({
  g,
  t,
  date,
  edit = true,
}: {
  g: Goal
  t: Task
  date: string
  edit?: boolean
}) {
  const { s, change, today, busy, open } = useLife()
  const checked = done(s, t.id, date),
    a = s.areas[g.area]
  return (
    <div className={'task ' + (checked ? 'checked' : '')}>
      <button
        role="checkbox"
        aria-checked={checked}
        aria-label={t.name}
        title={date > today ? 'Agendada para ' + short(date) : t.name}
        className="row tick"
        disabled={busy || date > today}
        onClick={() =>
          change(
            (d) => toggle(d, g, t, date, today),
            checked ? 'Marcação desfeita' : '+' + t.xp + ' XP · ' + a.name,
          )
        }
      >
        <span className="box">{checked && <Check size={14} strokeWidth={3} />}</span>
        <span className="action">
          <strong>{t.name}</strong>
          <small>
            {a.icon} {a.name}
          </small>
        </span>
        <span className="xp">+{t.xp} XP</span>
      </button>
      {edit && (
        <button
          className="icon tiny edit"
          aria-label={'Editar ' + g.title}
          onClick={() => open({ type: 'goal', goal: g })}
        >
          <PenLine size={15} />
        </button>
      )}
    </div>
  )
}
export function Daily() {
  const { s, day, today, select, stats, open, busy, change } = useLife()
  const items = checklist(s, day),
    n = items.filter((x) => x.checked).length
  return (
    <section className="card daily">
      <div className="split">
        <h2>{day === today ? 'Metas de hoje' : 'Metas de ' + short(day)}</h2>
        <div className="row tight">
          <span className="count">
            {n} de {items.length}
          </span>
          <button
            className="icon tiny"
            aria-label="Semana anterior"
            onClick={() => select(shift(day, -7))}
          >
            <ChevronLeft />
          </button>
          <button
            className="icon tiny"
            aria-label="Próxima semana"
            onClick={() => select(shift(day, 7))}
          >
            <ChevronRight />
          </button>
        </div>
      </div>
      <div className="week">
        {numbers(7).map((i) => {
          const d = shift(startWeek(day), i)
          return (
            <button
              key={i}
              aria-label={fmt(d)}
              aria-pressed={d === day}
              className={(day === d ? 'chosen ' : '') + (stats.daily[d] ? 'logged' : '')}
              onClick={() => select(d)}
            >
              <small>{weekdays[i]}</small>
              <b>{dateOf(d).getUTCDate()}</b>
            </button>
          )
        })}
      </div>
      {day !== today && (
        <div className="split hint">
          <span>
            {fmt(day)} · {stats.daily[day] || 0} XP
          </span>
          <button className="link" onClick={() => select(today)}>
            Hoje
          </button>
        </div>
      )}
      {items.map(({ g, t }) => (
        <TaskLine key={t.id} g={g} t={t} date={day} />
      ))}
      {!items.length && (
        <Empty
          text={
            s.goals.length
              ? 'Nenhuma ação programada para esse dia.'
              : 'Qual é o primeiro passo que você quer repetir?'
          }
        >
          <NewGoal start={day} />
          {!s.goals.length && (
            <details className="suggestions">
              <summary>Ver 6 sugestões de rotina</summary>
              {suggestions(day).map((g) => (
                <p key={g.area}>
                  {s.areas[g.area].icon} {g.tasks[0].name} ·{' '}
                  {g.tasks[0].days.length === 7
                    ? 'Todo dia'
                    : g.tasks[0].days.map((i) => weekdays[i]).join(', ')}
                </p>
              ))}
              <button
                className="btn quiet"
                disabled={busy}
                onClick={() =>
                  change((d) => {
                    d.goals = suggestions(day)
                  }, 'Metas adicionadas. Você já pode editar cada uma.')
                }
              >
                Usar as 6 a partir de {short(day)}
              </button>
            </details>
          )}
        </Empty>
      )}
      {items.length > 0 && (
        <button
          className="link add-line"
          onClick={() => open({ type: 'goal', goal: newGoal('estudos', day) })}
        >
          <Plus size={16} /> Adicionar meta
        </button>
      )}
    </section>
  )
}
export function MiniBoard() {
  const { s, go, open } = useLife()
  return (
    <section className="card mini-board">
      <div className="split">
        <h2>Vision Board</h2>
        <button className="link" onClick={() => go('board')}>
          Ver tudo <ArrowUpRight size={16} />
        </button>
      </div>
      <div className="triptych">
        {numbers(3).map((i) => {
          const v = s.visions[i]
          return v ? (
            <button key={v.id} onClick={() => open({ type: 'vision', item: v })} title={v.title}>
              <Photo id={v.after || v.before} alt={v.title} />
            </button>
          ) : (
            <button
              key={i}
              className="placeholder"
              aria-label="Novo sonho"
              onClick={() => open({ type: 'vision' })}
            >
              <Plus />
            </button>
          )
        })}
      </div>
    </section>
  )
}
