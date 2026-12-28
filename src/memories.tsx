import { useState } from 'react'
import {
  ArrowUp,
  Archive,
  ArchiveRestore,
  Check,
  Expand,
  ImagePlus,
  PenLine,
  Plus,
  Pin,
} from 'lucide-react'
import { AREAS, fmt, money, uid, type Area, type Wish, type Vision } from './model'
import type { Uploads } from './storage'
import { Bar, Empty, Footer, Modal, Photo, PhotoField, Title, useLife } from './common'

function useUploads() {
  const [files] = useState<Uploads>({})
  const [n, update] = useState(0)
  return { files, wait: n > 0, loading: (delta: number) => update((old) => old + delta) }
}
export function VisionForm({ item, area }: { item?: Vision; area?: Area }) {
  const { s, change } = useLife(),
    u = useUploads()
  const [v, set] = useState<Vision>(
    item ?? {
      id: uid(),
      title: '',
      before: '',
      after: '',
      areas: [area ?? 'estudos'],
      why: '',
      date: '',
    },
  )
  const [error, warn] = useState('')
  return (
    <Modal title={item ? 'Editar sonho' : 'Novo sonho'} wide>
      <form
        className="stack compact"
        onSubmit={(e) => {
          e.preventDefault()
          if (u.wait) return
          if (!v.before && !v.after) return warn('Escolha pelo menos uma foto.')
          if (!v.areas.length) return warn('Escolha uma área para o sonho.')
          change(
            (d) => {
              if (item) d.visions = d.visions.map((x) => (x.id === v.id ? v : x))
              else d.visions.unshift(v)
            },
            'Sonho salvo',
            u.files,
            true,
          )
        }}
      >
        <label>
          Meu sonho
          <input
            required
            maxLength={120}
            value={v.title}
            onChange={(e) => set({ ...v, title: e.target.value })}
          />
        </label>
        <div className="fields duo">
          <PhotoField
            {...u}
            label="Inspiração"
            id={v.before}
            setId={(k) => set((old) => ({ ...old, before: k }))}
          />
          <PhotoField
            {...u}
            label="Eu consegui"
            id={v.after}
            setId={(k) => set((old) => ({ ...old, after: k }))}
          />
        </div>
        <label>
          Por que quero realizar isso?
          <textarea
            maxLength={6000}
            value={v.why}
            onChange={(e) => set({ ...v, why: e.target.value })}
          />
        </label>
        <fieldset>
          <legend>Áreas vinculadas</legend>
          <div className="tags">
            {AREAS.map((a) => (
              <button
                type="button"
                key={a}
                aria-pressed={v.areas.includes(a)}
                onClick={() =>
                  set({
                    ...v,
                    areas: v.areas.includes(a) ? v.areas.filter((x) => x !== a) : [...v.areas, a],
                  })
                }
              >
                {s.areas[a].icon} {s.areas[a].name}
              </button>
            ))}
          </div>
        </fieldset>
        <label>
          Data opcional
          <input
            type="date"
            min="1900-01-01"
            max="2200-12-31"
            value={v.date}
            onChange={(e) => set({ ...v, date: e.target.value })}
          />
        </label>
        {error && <p className="error">{error}</p>}
        <Footer
          wait={u.wait}
          del={
            item
              ? () => {
                  if (confirm('Excluir este sonho e as fotos vinculadas?'))
                    change(
                      (d) => {
                        d.visions = d.visions.filter((x) => x.id !== v.id)
                      },
                      'Sonho excluído',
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
export function Gallery({ area }: { area?: Area }) {
  const { s, change, open, busy } = useLife()
  const [filter, set] = useState<Area | ''>(area || '')
  const list = s.visions.filter((v) => !filter || v.areas.includes(filter))
  const button = (
    <button
      className={'btn ' + (area ? 'quiet' : 'primary')}
      onClick={() => open({ type: 'vision', area: filter || undefined })}
    >
      <ImagePlus /> Novo sonho
    </button>
  )
  return (
    <section className="stack">
      {area ? (
        <div className="split wrap">
          <h2>Vision Board</h2>
          {button}
        </div>
      ) : (
        <>
          <Title name="Vision Board" sub="Do sonho à realização">
            {button}
          </Title>
          <div className="tags">
            <button aria-pressed={!filter} onClick={() => set('')}>
              Tudo
            </button>
            {AREAS.map((a) => (
              <button key={a} aria-pressed={filter === a} onClick={() => set(a)}>
                {s.areas[a].icon} {s.areas[a].name}
              </button>
            ))}
          </div>
        </>
      )}
      {!list.length ? (
        <div className="card">
          <Empty text="Guarde uma inspiração agora. Quando acontecer, coloque sua foto ao lado dela." />
        </div>
      ) : (
        <div className="tiles">
          {list.map((v) => (
            <article className="card memory" key={v.id}>
              <div className="pair">
                {([v.before, v.after] as const).map((id, i) =>
                  id ? (
                    <button
                      className="image"
                      key={i}
                      onClick={() => open({ type: 'photo', id, title: v.title })}
                    >
                      <Photo id={id} alt={v.title} />
                      <span>
                        {i ? 'Eu consegui' : 'Inspiração'} <Expand size={13} />
                      </span>
                    </button>
                  ) : (
                    <button
                      key={i}
                      className="placeholder"
                      onClick={() => open({ type: 'vision', item: v })}
                    >
                      <ImagePlus />
                      {i ? 'Minha conquista' : 'Inspiração'}
                    </button>
                  ),
                )}
              </div>
              <div className="split">
                <h3>{v.title}</h3>
                <div className="row tight">
                  {s.visions[0].id !== v.id && (
                    <button
                      className="icon tiny"
                      disabled={busy}
                      title="Mover para o início"
                      aria-label="Mover para o início"
                      onClick={() =>
                        change((d) => {
                          d.visions = [v, ...d.visions.filter((x) => x.id !== v.id)]
                        }, 'Em primeiro no painel')
                      }
                    >
                      <ArrowUp />
                    </button>
                  )}
                  <button
                    className="icon tiny"
                    aria-label="Editar sonho"
                    onClick={() => open({ type: 'vision', item: v })}
                  >
                    <PenLine />
                  </button>
                </div>
              </div>
              <p className="prose">{v.why}</p>
              <small>
                {v.areas.map((a) => s.areas[a].name).join(' · ')}
                {v.date ? ' · ' + fmt(v.date) : ''}
              </small>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
export function WishForm({ item }: { item?: Wish }) {
  const { change } = useLife(),
    u = useUploads()
  const [w, set] = useState<Wish>(
    item ?? {
      id: uid(),
      title: '',
      price: 0,
      date: '',
      why: '',
      progress: 0,
      photo: '',
      notes: '',
      pin: true,
      kind: 'Fazer',
      priority: 'Média',
      archived: false,
    },
  )
  return (
    <Modal title={item ? 'Editar desejo' : 'Novo desejo'} wide>
      <form
        className="stack compact"
        onSubmit={(e) => {
          e.preventDefault()
          if (!u.wait)
            change(
              (d) => {
                if (item) d.wishes = d.wishes.map((x) => (x.id === w.id ? w : x))
                else d.wishes.unshift(w)
              },
              'Desejo salvo',
              u.files,
              true,
            )
        }}
      >
        <label>
          O que eu quero
          <input
            required
            value={w.title}
            maxLength={120}
            onChange={(e) => set({ ...w, title: e.target.value })}
          />
        </label>
        <div className="fields">
          <label>
            Tipo
            <select
              value={w.kind}
              onChange={(e) => set({ ...w, kind: e.target.value as Wish['kind'] })}
            >
              <option>Fazer</option>
              <option>Comprar</option>
            </select>
          </label>
          <label>
            Prioridade
            <select
              value={w.priority}
              onChange={(e) => set({ ...w, priority: e.target.value as Wish['priority'] })}
            >
              <option>Alta</option>
              <option>Média</option>
              <option>Baixa</option>
            </select>
          </label>
          <label>
            Valor em R$ (opcional)
            <input
              type="number"
              min="0"
              max="100000000000"
              step="0.01"
              value={w.price || ''}
              onChange={(e) => set({ ...w, price: +e.target.value })}
            />
          </label>
          <label>
            Data desejada
            <input
              type="date"
              value={w.date}
              min="1900-01-01"
              max="2200-12-31"
              onChange={(e) => set({ ...w, date: e.target.value })}
            />
          </label>
        </div>
        <div className="fields">
          <PhotoField
            {...u}
            id={w.photo}
            label="Foto"
            setId={(photo) => set((old) => ({ ...old, photo }))}
          />
          <div className="stack compact">
            <label>
              Motivo
              <textarea
                maxLength={6000}
                value={w.why}
                onChange={(e) => set({ ...w, why: e.target.value })}
              />
            </label>
            <label>
              Detalhes
              <textarea
                maxLength={6000}
                value={w.notes}
                onChange={(e) => set({ ...w, notes: e.target.value })}
              />
            </label>
          </div>
        </div>
        <label>
          Progresso · {w.progress}%
          <input
            type="range"
            value={w.progress}
            onChange={(e) => set({ ...w, progress: +e.target.value })}
          />
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={w.pin}
            onChange={(e) => set({ ...w, pin: e.target.checked })}
          />{' '}
          Fixar no painel até concluir
        </label>
        <Footer
          wait={u.wait}
          del={
            item
              ? () => {
                  if (confirm('Excluir este desejo?'))
                    change(
                      (d) => {
                        d.wishes = d.wishes.filter((x) => x.id !== w.id)
                      },
                      'Desejo excluído',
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
export function Wishes() {
  const { s, open, change, busy } = useLife()
  const [tab, choose] = useState(0)
  const list = s.wishes.filter((w) => tab === (w.archived ? 2 : w.progress === 100 ? 1 : 0))
  return (
    <div className="stack">
      <Title name="Wish List" sub="Metas palpáveis">
        <button className="btn primary" onClick={() => open({ type: 'wish' })}>
          <Plus />
          Novo desejo
        </button>
      </Title>
      <div className="tabs">
        {['Desejos', 'Realizados', 'Arquivo'].map((t, i) => (
          <button key={t} aria-pressed={i === tab} onClick={() => choose(i)}>
            {t}
          </button>
        ))}
      </div>
      {!list.length && (
        <div className="card">
          <Empty text={tab ? 'Nenhum desejo nesta lista.' : 'O que você quer fazer ou comprar?'} />
        </div>
      )}
      <div className="tiles">
        {list.map((w) => {
          const patch = (p: Partial<Wish>) =>
            change((d) => {
              Object.assign(
                d.wishes.find((x) => x.id === w.id)!,
                p,
              )
            }, 'Desejo atualizado')
          return (
            <article key={w.id} className="card stack compact">
              {w.photo && (
                <button
                  className="cover"
                  onClick={() => open({ type: 'photo', id: w.photo, title: w.title })}
                >
                  <Photo id={w.photo} alt={w.title} />
                </button>
              )}
              <div className="split">
                <small>
                  {w.kind} · Prioridade {w.priority.toLowerCase()}
                </small>
                <div className="row tight">
                  <button
                    className="icon tiny"
                    disabled={busy}
                    aria-label="Fixar no painel"
                    aria-pressed={w.pin}
                    onClick={() => patch({ pin: !w.pin })}
                  >
                    <Pin />
                  </button>
                  <button
                    className="icon tiny"
                    aria-label="Editar desejo"
                    onClick={() => open({ type: 'wish', item: w })}
                  >
                    <PenLine />
                  </button>
                </div>
              </div>
              <h3>{w.title}</h3>
              <p className="prose">{w.why}</p>
              <p className="muted prose">{w.notes}</p>
              <div className="split">
                <b>{w.price ? money(w.price) : ''}</b>
                <small>{w.date ? fmt(w.date) : ''}</small>
              </div>
              <div className="row">
                <Bar percent={w.progress} />
                <b>{w.progress}%</b>
              </div>
              <div className="split">
                {!tab && (
                  <button className="link" disabled={busy} onClick={() => patch({ progress: 100 })}>
                    <Check /> Realizei
                  </button>
                )}
                <button
                  className="link"
                  disabled={busy}
                  onClick={() => patch({ archived: !w.archived })}
                >
                  {w.archived ? (
                    <>
                      <ArchiveRestore /> Restaurar
                    </>
                  ) : (
                    <>
                      <Archive /> Arquivar
                    </>
                  )}
                </button>
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}
