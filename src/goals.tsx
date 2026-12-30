import { useState } from 'react'
import { Archive, ArchiveRestore, PenLine, Plus, X } from 'lucide-react'
import {
  type Goal,
  type Note,
  type Area,
  type Task,
  AREAS,
  newTask,
  weekdays,
  uid,
  newGoal,
  removeGoal,
  done,
  due,
  fmt,
} from './model'
import { useLife, Title, Modal, TaskLine, Footer, Empty, NewGoal } from './common'
import { Gallery } from './memories'

function GoalCard({ goal: g }: { goal: Goal }) {
  const { s, change, busy, open, today } = useLife()
  return (
    <article className="card goal">
      <div className="split">
        <h3>{g.title}</h3>
        <div className="row tight">
          <button
            className="icon tiny"
            title={g.archived ? 'Reativar' : 'Arquivar'}
            aria-label={g.archived ? 'Reativar' : 'Arquivar'}
            disabled={busy}
            onClick={() =>
              change(
                (d) => {
                  d.goals.find((x) => x.id === g.id)!.archived = !g.archived
                },
                g.archived ? 'Meta reativada' : 'Meta arquivada',
              )
            }
          >
            {g.archived ? <ArchiveRestore /> : <Archive />}
          </button>
          <button
            className="icon tiny"
            aria-label="Editar meta"
            onClick={() => open({ type: 'goal', goal: g })}
          >
            <PenLine />
          </button>
        </div>
      </div>
      {g.notes && <p className="prose">{g.notes}</p>}
      {g.tasks.map((t) => (
        <div key={t.id} className="goal-action">
          {due(g, t, today) || done(s, t.id, today) ? (
            <TaskLine g={g} t={t} date={today} edit={false} />
          ) : (
            <div className="split">
              <b>{t.name}</b>
              <span className="xp">{t.xp} XP</span>
            </div>
          )}
          <p className="muted">
            {t.days.length === 7 ? 'Todos os dias' : t.days.map((n) => weekdays[n]).join(', ')} ·{' '}
            {fmt(t.start, { dateStyle: 'short' })}
            {t.end ? ' até ' + fmt(t.end, { dateStyle: 'short' }) : ''}
          </p>
          <small>
            {s.logs[t.id]?.length || 0} registros · {(s.logs[t.id]?.length || 0) * t.xp} XP{' '}
            {t.end && t.end < today ? '· Encerrada' : ''}
          </small>
        </div>
      ))}
    </article>
  )
}
export function AreaPage({ area }: { area: Area }) {
  const { s, stats, open, go } = useLife()
  const [archived, set] = useState(false)
  const goals = s.goals.filter((g) => g.area === area && g.archived === archived)
  return (
    <div className="stack">
      <Title
        name={s.areas[area].icon + ' ' + s.areas[area].name}
        sub={stats.xp[area] + ' XP acumulados'}
      >
        <div className="row wrap">
          {area === 'bank' && (
            <button className="btn quiet" onClick={() => go('finance')}>
              Abrir Finanças ↗
            </button>
          )}
          <NewGoal area={area} />
        </div>
      </Title>
      <div className="tabs">
        <button aria-pressed={!archived} onClick={() => set(false)}>
          Minhas metas
        </button>
        <button aria-pressed={archived} onClick={() => set(true)}>
          Arquivadas
        </button>
      </div>
      {goals.length ? (
        <div className="tiles">
          {goals.map((g) => (
            <GoalCard key={g.id} goal={g} />
          ))}
        </div>
      ) : (
        <section className="card">
          <Empty
            text={
              archived
                ? 'Ainda não há metas arquivadas.'
                : 'Crie uma meta e escolha os dias em que ela aparece no painel.'
            }
          />
        </section>
      )}
      {area === 'estudos' && (
        <section className="stack compact">
          <div className="split wrap">
            <h2>Caderno livre</h2>
            <button className="btn quiet" onClick={() => open({ type: 'note' })}>
              <Plus /> Anotação
            </button>
          </div>
          <p className="muted">Assuntos para explorar quando quiser, sem prazo ou pontuação.</p>
          <div className="tiles">
            {s.notes.map((n) => (
              <article className="card" key={n.id}>
                <div className="split">
                  <h3>{n.title}</h3>
                  <button
                    className="icon"
                    aria-label="Editar nota"
                    onClick={() => open({ type: 'note', item: n })}
                  >
                    <PenLine />
                  </button>
                </div>
                <p className="prose">{n.notes}</p>
              </article>
            ))}
          </div>
        </section>
      )}
      <Gallery area={area} />
    </div>
  )
}
export function GoalForm({ goal }: { goal: Goal }) {
  const { s, change } = useLife()
  const [g, set] = useState(goal)
  const exists = s.goals.some((x) => x.id === g.id)
  const [error, warn] = useState('')
  const patch = (id: string, p: Partial<Task>) =>
    set({ ...g, tasks: g.tasks.map((t) => (t.id === id ? { ...t, ...p } : t)) })
  const removed = goal.tasks.filter((t) => !g.tasks.some((x) => x.id === t.id))
  function submit() {
    if (g.tasks.some((t) => !t.days.length))
      return warn('Escolha pelo menos um dia para cada ação.')
    if (!g.title.trim() || g.tasks.some((t) => !t.name.trim()))
      return warn('Preencha os títulos das metas e ações.')
    if (
      removed.some((t) => s.logs[t.id]?.length) &&
      !confirm('Excluir também os registros e pontos das ações removidas?')
    )
      return
    change(
      (d) => {
        if (exists) d.goals = d.goals.map((x) => (x.id === g.id ? g : x))
        else d.goals.push(g)
        for (const t of removed) delete d.logs[t.id]
      },
      'Meta salva',
      {},
      true,
    )
  }
  return (
    <Modal title={exists ? 'Editar meta' : 'Nova meta'} wide>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <div className="fields">
          <label>
            Minha meta
            <input
              value={g.title}
              required
              maxLength={120}
              placeholder="Ex. Falar inglês com confiança"
              onChange={(e) => set({ ...g, title: e.target.value })}
            />
          </label>
          <label>
            Área
            <select value={g.area} onChange={(e) => set({ ...g, area: e.target.value as Area })}>
              {AREAS.map((a) => (
                <option value={a} key={a}>
                  {s.areas[a].icon} {s.areas[a].name}
                </option>
              ))}
            </select>
          </label>
        </div>
        {g.tasks.map((t, i) => (
          <fieldset className="stack compact" key={t.id}>
            <div className="split">
              <b>Ação {i + 1}</b>
              {g.tasks.length > 1 && (
                <button
                  className="icon tiny"
                  type="button"
                  aria-label="Remover ação"
                  onClick={() => set({ ...g, tasks: g.tasks.filter((x) => x.id !== t.id) })}
                >
                  <X />
                </button>
              )}
            </div>
            <div className="action-fields">
              <label>
                O que vou fazer?
                <input
                  value={t.name}
                  required
                  maxLength={120}
                  placeholder="Ex. Ouvir um podcast por 20 min"
                  onChange={(e) => patch(t.id, { name: e.target.value })}
                />
              </label>
              <label>
                Pontos (XP)
                <input
                  type="number"
                  min="1"
                  max="100"
                  required
                  value={t.xp || ''}
                  onChange={(e) => patch(t.id, { xp: +e.target.value })}
                />
              </label>
            </div>
            <div className="fields">
              <label>
                Início
                <input
                  value={t.start}
                  type="date"
                  required
                  min="1900-01-01"
                  max="2200-12-31"
                  onChange={(e) => patch(t.id, { start: e.target.value })}
                />
              </label>
              <label>
                Fim opcional
                <input
                  value={t.end}
                  type="date"
                  min={t.start}
                  max="2200-12-31"
                  onChange={(e) => patch(t.id, { end: e.target.value })}
                />
              </label>
            </div>
            <div className="day-pills">
              {weekdays.map((w, k) => (
                <button
                  type="button"
                  key={k}
                  aria-pressed={t.days.includes(k)}
                  onClick={() =>
                    patch(t.id, {
                      days: t.days.includes(k)
                        ? t.days.filter((x) => x !== k)
                        : [...t.days, k].sort(),
                    })
                  }
                >
                  {w}
                </button>
              ))}
            </div>
          </fieldset>
        ))}
        {g.tasks.length < 60 && (
          <button
            className="link"
            type="button"
            onClick={() => set({ ...g, tasks: [...g.tasks, newTask(g.tasks[0].start)] })}
          >
            <Plus size={16} /> Outra ação
          </button>
        )}
        <label>
          Observações
          <textarea
            maxLength={6000}
            value={g.notes}
            onChange={(e) => set({ ...g, notes: e.target.value })}
          />
        </label>
        {exists && (
          <p className="muted">
            Alterar pontos ou área recalcula o histórico. Mudar os dias mantém as marcações
            anteriores. Arquive a meta para interromper a rotina sem perder XP.
          </p>
        )}
        {error && <p className="error">{error}</p>}
        <Footer
          del={
            exists
              ? () => {
                  if (confirm('Excluir a meta, suas ações e todos os pontos dela?'))
                    change((d) => removeGoal(d, goal), 'Meta excluída', {}, true)
                }
              : undefined
          }
        />
      </form>
    </Modal>
  )
}
export function NoteForm({ item }: { item?: Note }) {
  const { open, change, today } = useLife()
  const [note, set] = useState(item ?? { id: uid(), title: '', notes: '' })
  return (
    <Modal title="Caderno livre">
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          change(
            (d) => {
              if (item) d.notes = d.notes.map((n) => (n.id === note.id ? note : n))
              else d.notes.unshift(note)
            },
            'Anotação salva',
            {},
            true,
          )
        }}
      >
        <label>
          Assunto
          <input
            required
            maxLength={120}
            value={note.title}
            onChange={(e) => set({ ...note, title: e.target.value })}
          />
        </label>
        <label>
          Anotações
          <textarea
            rows={7}
            maxLength={6000}
            value={note.notes}
            onChange={(e) => set({ ...note, notes: e.target.value })}
          />
        </label>
        {item && (
          <button
            type="button"
            className="link"
            onClick={() =>
              open({
                type: 'goal',
                goal: { ...newGoal('estudos', today, item.title), notes: item.notes },
              })
            }
          >
            Usar nota salva para criar uma meta
          </button>
        )}
        <Footer
          del={
            item
              ? () => {
                  if (confirm('Excluir anotação?'))
                    change(
                      (d) => {
                        d.notes = d.notes.filter((x) => x.id !== item.id)
                      },
                      'Anotação excluída',
                      {},
                      true,
                    )
                }
              : undefined
          }
        />
      </form>
    </Modal>
  )
}
