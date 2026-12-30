import { createRoot } from 'react-dom/client'
import { useState, useRef, useEffect, useLayoutEffect, useMemo, type ReactNode } from 'react'
import {
  Flower2,
  Wallet,
  LayoutGrid,
  CalendarDays,
  Sparkles,
  Images,
  Heart,
  SlidersHorizontal,
  Menu,
  CloudCheck,
  HardDrive,
  RefreshCw,
  ChevronDown,
} from 'lucide-react'
import { AREAS, stats, today, fmt, blank, type Life } from './model'
import { api, read, commit, type Row, type Uploads } from './storage'
import { Context, useLife, NewGoal, Modal, Photo, type Page, type Dialog } from './common'
import { Dashboard, DaySummary, Studio, Doll, avatar } from './dashboard'
import { GoalForm, NoteForm, AreaPage } from './goals'
import { Gallery, Wishes, VisionForm, WishForm } from './memories'
import { Settings, theme } from './settings'
import { Login, Logo } from './auth'
import './style.css'
import { Finance } from './finance/Finance'
import { FinanceForm } from './finance/Editor'
import './finance/finance.css'

function Links({ page }: { page: Page }) {
  const { s, go } = useLife()
  const nav = (to: Page, icon: ReactNode, title: string) => (
    <button key={to} aria-current={page === to ? 'page' : undefined} onClick={() => go(to)}>
      <span>{icon}</span>
      {title}
    </button>
  )
  return (
    <nav className="stack sidenav">
      <section>
        {nav('home', <LayoutGrid />, 'Visão geral')}
        {nav('year', <CalendarDays />, 'Meu ano')}
        {nav('now', <Sparkles />, 'Lud Now')}
        {nav('finance', <Wallet />, 'Finanças')}
      </section>
      <section>
        <p className="cap">Minhas áreas</p>
        {AREAS.map((a) => nav(a, s.areas[a].icon, s.areas[a].name))}
      </section>
      <section>
        <p className="cap">Inspirações</p>
        {nav('wishes', <Heart />, 'Wish List')}
        {nav('board', <Images />, 'Vision Board')}
      </section>
      <section>{nav('settings', <SlidersHorizontal />, 'Ajustes')}</section>
    </nav>
  )
}
function Pop({ dlg, page }: { dlg: Dialog; page: Page }) {
  switch (dlg.type) {
    case 'finance':
      return <FinanceForm key={dlg.section} editor={dlg} />
    case 'menu':
      return (
        <Modal title="Menu">
          <Links page={page} />
        </Modal>
      )
    case 'goal':
      return <GoalForm goal={dlg.goal} />
    case 'note':
      return <NoteForm item={dlg.item} />
    case 'wish':
      return <WishForm item={dlg.item} />
    case 'vision':
      return <VisionForm item={dlg.item} area={dlg.area} />
    case 'photo':
      return (
        <Modal title={dlg.title} wide>
          <div className="viewer">
            <Photo id={dlg.id} alt={dlg.title} />
          </div>
        </Modal>
      )
    case 'day':
      return (
        <Modal title={fmt(dlg.date)}>
          <DaySummary date={dlg.date} />
        </Modal>
      )
  }
}
function Content({ page }: { page: Page }) {
  switch (page) {
    case 'finance':
      return <Finance />
    case 'home':
      return <Dashboard />
    case 'year':
      return <Dashboard annual />
    case 'now':
      return <Studio />
    case 'settings':
      return <Settings />
    case 'board':
      return <Gallery />
    case 'wishes':
      return <Wishes />
    default:
      return <AreaPage area={page} />
  }
}
function Diary({ user }: { user: string }) {
  const [row, set] = useState<Row>(),
    [problem, fail] = useState(''),
    [page, nav] = useState<Page>('home'),
    [dlg, open] = useState<Dialog | null>(null)
  const [now, clock] = useState(today()),
    [day, select] = useState(now),
    [busy, wait] = useState(false),
    [message, notify] = useState(''),
    [warning, warn] = useState('')
  const lock = useRef(false)
  const s = row?.data
  const totals = useMemo(() => stats(s ?? blank(), now), [s, now])
  useEffect(() => {
    let active = true
    read(user)
      .then((r) => {
        if (active) set(r)
      })
      .catch((e) => fail(e.message))
    return () => {
      active = false
    }
  }, [user])
  useEffect(() => {
    function update() {
      const n = today()
      if (n !== now) {
        clock(n)
        select((d) => (d === now ? n : d))
      }
    }
    const timer = setInterval(update, 30000)
    window.addEventListener('focus', update)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', update)
    }
  }, [now])
  useLayoutEffect(() => {
    if (s) theme(s.profile)
  }, [s?.profile])
  useEffect(() => {
    if (!message) return
    const t = setTimeout(() => notify(''), 3000)
    return () => clearTimeout(t)
  }, [message])
  useEffect(() => {
    if (dlg || busy) return
    warn('')
  }, [dlg])
  if (problem)
    return (
      <div className="center">
        <div className="card stack" role="alert">
          <Logo />
          <p>{problem}</p>
          <button className="btn primary" onClick={() => location.reload()}>
            Tentar de novo
          </button>
          {api && (
            <button className="btn quiet" onClick={() => api?.auth.signOut({ scope: 'local' })}>
              Sair da conta
            </button>
          )}
        </div>
      </div>
    )
  if (!row || !s) return <Loading />
  function go(to: Page) {
    open(null)
    nav(to)
    select(now)
    window.scrollTo(0, 0)
  }
  async function change(
    edit: (s: Life) => void,
    msg = 'Salvo',
    files: Uploads = {},
    close = false,
  ) {
    if (!row || lock.current) return false
    lock.current = true
    wait(true)
    warn('')
    try {
      const draft = structuredClone(row.data)
      edit(draft)
      const { result, warning } = await commit(user, row, draft, files)
      set(result)
      if (close) open(null)
      notify(warning ? 'Salvo. Ainda pode haver fotos antigas no armazenamento.' : msg)
      return true
    } catch (e) {
      warn((e as Error).message)
      return false
    } finally {
      wait(false)
      lock.current = false
    }
  }
  const cloud = api ? 'Na nuvem' : s.example ? 'Exemplo local' : 'Neste navegador'
  return (
    <Context.Provider
      value={{ user, s, today: now, day, select, stats: totals, change, busy, notify, open, go }}
    >
      <a className="skip" href="#main">
        Ir ao conteúdo
      </a>
      <div className="layout">
        <aside className="sidebar">
          <button className="wordmark" onClick={() => go('home')}>
            <Logo />
          </button>
          <Links page={page} />
          <button className="identity row" onClick={() => go('settings')}>
            <span className="userpic">
              <Doll index={avatar(s, totals)} />
            </span>
            <span>
              <b>{s.profile.name}</b>
              <small>
                Nível {totals.level} · {totals.total.toLocaleString('pt-BR')} XP
              </small>
            </span>
            <ChevronDown size={16} />
          </button>
        </aside>
        <main className="main" id="main">
          <div className="top split">
            <div className="row mobile-brand">
              <button className="icon" onClick={() => open({ type: 'menu' })} aria-label="Menu">
                <Menu />
              </button>
              <button onClick={() => go('home')}>
                <Logo />
              </button>
            </div>
            <span className="row date">
              <CalendarDays />
              {fmt(now, { dateStyle: 'full' })}
            </span>
            <div className="row top-actions">
              <button className="link sync" aria-label={cloud} onClick={() => go('settings')}>
                {api ? <CloudCheck /> : <HardDrive />}
                <span>{busy ? 'Salvando…' : cloud}</span>
              </button>
              <button
                className="icon refresh"
                aria-label="Recarregar dados"
                title="Recarregar dados"
                disabled={busy}
                onClick={() => location.reload()}
              >
                <RefreshCw size={16} />
              </button>
              {page === 'home' && <NewGoal start={day} />}
            </div>
          </div>
          <div className="mobile-date">
            {fmt(now, { dateStyle: 'full' })}
            {!api && ' · ' + cloud}
          </div>
          <Content page={page} key={page} />
          <footer className="foot">
            <Flower2 size={18} /> Lud Life 27’s
          </footer>
        </main>
      </div>
      <nav className="bottom">
        {(
          [
            ['home', <LayoutGrid />, 'Início'],
            ['year', <CalendarDays />, 'Ano'],
            ['now', <Sparkles />, 'Lud Now'],
            ['board', <Images />, 'Mural'],
            ['menu', <Menu />, 'Menu'],
          ] as const
        ).map(([p, ic, text]) => (
          <button
            key={p}
            aria-current={page === p ? 'page' : undefined}
            onClick={() => (p === 'menu' ? open({ type: p }) : go(p))}
          >
            {ic}
            {text}
          </button>
        ))}
      </nav>
      {dlg && <Pop key={dlg.type} dlg={dlg} page={page} />}
      {message && (
        <div role="status" className="toast">
          {message}
        </div>
      )}
      {warning && !dlg && (
        <div className="toast alert" role="alert">
          {warning} <button onClick={() => location.reload()}>Recarregar</button>
        </div>
      )}
      {dlg && warning && <DialogError text={warning} />}
    </Context.Provider>
  )
}
function DialogError({ text }: { text: string }) {
  useEffect(() => {
    const el = document.createElement('p')
    el.role = 'alert'
    el.className = 'error sticky'
    el.textContent = text
    document.querySelector('dialog')?.appendChild(el)
    return () => el.remove()
  }, [text])
  return null
}
function Loading() {
  return (
    <div className="center" role="status">
      <Logo />
      <p>Preparando seu diário…</p>
    </div>
  )
}
function App() {
  const [user, set] = useState<string | null | undefined>(api ? undefined : 'local')
  const [recovery, reset] = useState(location.hash.includes('type=recovery'))
  useEffect(() => {
    if (!api) return
    const { data } = api.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') reset(true)
      if (!session && event === 'SIGNED_OUT') {
        reset(false)
        theme(blank().profile)
      }
      set(session?.user.id ?? null)
    })
    return () => data.subscription.unsubscribe()
  }, [])
  if (user === undefined) return <Loading />
  if (!user || recovery)
    return (
      <Login
        recovery={!!user && recovery}
        finish={() => {
          reset(false)
          history.replaceState(null, '', '/')
        }}
      />
    )
  return <Diary user={user} key={user} />
}
createRoot(document.getElementById('root')!).render(<App />)
