import { useState, useMemo, useEffect, useRef, type ReactNode } from 'react'
import { downloadCsv } from './export'
import {
  Download,
  Wallet,
  ArrowUpRight,
  ArrowDownLeft,
  ChevronLeft,
  ChevronRight,
  Plus,
  PenLine,
  ArrowRight,
  SlidersHorizontal,
  TriangleAlert,
  Bell,
  Landmark,
  ChartNoAxesCombined,
  Send,
  ReceiptText,
  Target,
  TrendingUp,
  Coins,
  Info,
  Search,
  ChevronDown,
  CalendarDays,
  Copy,
  Eye,
  EyeOff,
  CreditCard,
} from 'lucide-react'
import { useLife, Empty, Title } from '../common'
import { fmt, short, months } from '../model'
import {
  flow,
  summary,
  brl,
  addMonth,
  endOf,
  monthOf,
  percent,
  notices,
  invoices,
  plan,
  byDay,
  kinds,
  books,
  norm,
  type BookKind,
  type Book,
  type Cap,
  type Move,
  type Kind,
  type Snapshot,
  type Ledger,
} from './ledger'
import { makeMove, makeCap, makeBook, hasData } from './data'

const tabs = [
  'Resumo',
  'Lançamentos',
  'Contas',
  'Cartões',
  'Orçamento',
  'Dívidas',
  'Investimentos',
  'Metas',
] as const
type Tab = (typeof tabs)[number]
const groups = {
  Contas: 'account',
  Cartões: 'card',
  Dívidas: 'debt',
  Investimentos: 'asset',
  Metas: 'goal',
} as const
const icon = {
  account: Landmark,
  card: CreditCard,
  debt: ReceiptText,
  asset: TrendingUp,
  goal: Target,
}
const newLabel = {
  account: 'Nova conta',
  card: 'Novo cartão',
  debt: 'Nova dívida',
  asset: 'Novo ativo',
  goal: 'Nova meta',
}
const prompts = {
  account: 'Cadastre a conta corrente, a carteira e o cheque especial de cada banco.',
  card: 'Informe o limite, fechamento e vencimento de cada cartão. Compras já reduzem o disponível.',
  debt: 'Registre o saldo devedor, o prazo de quitação e quanto pretende pagar todo mês.',
  asset: 'Acompanhe dinheiro aplicado, rendimentos e bens pelo valor que você informar.',
  goal: 'Defina um objetivo e acompanhe quanto falta guardar para realizá-lo.',
}
const monthName = (m: string) =>
  fmt(m + '-01', { month: 'long', year: 'numeric' }).replace(/^./, (v) => v.toUpperCase())
const md = (d: string) => d.split('-').reverse().join('/')
const dayIn = (m: string, now: string) =>
  m === monthOf(now) ? now : m < monthOf(now) ? endOf(m) : m + '-01'
const clamp = (x: number) => Math.max(0, Math.min(100, x))
const nf = (n: number) => n.toLocaleString('pt-BR')
const tones = [
  '#8d486b',
  '#cc886e',
  '#798e7a',
  '#b69aca',
  '#c9aa61',
  '#697da0',
  '#ad5c54',
  '#89aeae',
]
function NumberText({ n }: { n: number }) {
  return <span className="fin-money">{brl(n)}</span>
}
function Meter({ value, limit, warn = false }: { value: number; limit: number; warn?: boolean }) {
  return (
    <div className={'fin-meter' + (warn ? ' fin-over' : '')}>
      <div style={{ width: clamp(percent(value, limit)) + '%' }} />
    </div>
  )
}
function Pair({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="split fin-pair">
      <span>{label}</span>
      <b>{children}</b>
    </div>
  )
}
function Go({ children, go }: { children: ReactNode; go: () => void }) {
  return (
    <button className="link" onClick={go}>
      {children} <ArrowUpRight />
    </button>
  )
}
function Edit({ name, onClick }: { name: string; onClick: () => void }) {
  return (
    <button
      className="icon"
      aria-label={'Editar ' + name}
      title={'Editar ' + name}
      onClick={onClick}
    >
      <PenLine size={17} />
    </button>
  )
}
function Intro({
  heading,
  children,
  action,
}: {
  heading: string
  children: ReactNode
  action: ReactNode
}) {
  return (
    <div className="split wrap fin-section">
      <div>
        <h2>{heading}</h2>
        <p className="muted">{children}</p>
      </div>
      {action}
    </div>
  )
}
function Linework() {
  return (
    <svg
      className="fin-decoration"
      viewBox="0 0 250 200"
      preserveAspectRatio="xMaxYMid slice"
      fill="none"
      aria-hidden="true"
    >
      {Array.from({ length: 23 }, (_, n) => (
        <path
          key={n}
          d={
            'M' +
            (32 + n * 9) +
            ' 220 Q' +
            (200 + n * 5) +
            ' 148 ' +
            (131 + n * 9) +
            ' 85 T' +
            (249 + n * 7) +
            ' -46'
          }
          stroke="currentColor"
          strokeWidth=".8"
        />
      ))}
      <path
        d="M189 41 Q189 58 203 58 Q189 58 189 75 Q189 58 175 58 Q189 58 189 41 M214 28 Q214 37 222 37 Q214 37 214 46 Q214 37 206 37 Q214 37 214 28"
        fill="currentColor"
      />
    </svg>
  )
}
function Hero({ s, go }: { s: Snapshot; go: (t: Tab) => void }) {
  return (
    <section className="fin-topline">
      <div className="fin-total">
        <Linework />
        <span className="row">
          <Wallet size={19} />
          Disponível após reservas
        </span>
        <strong>
          <NumberText n={s.free} />
        </strong>
        <div className="fin-formula">
          <button onClick={() => go('Contas')}>Contas {brl(s.cash)}</button>
          <span>−</span>
          <button onClick={() => go('Cartões')}>Cartões {brl(s.cards)}</button>
          <span>−</span>
          <button onClick={() => go('Metas')}>Metas {brl(s.reserved)}</button>
        </div>
      </div>
      <div className="card fin-numbers">
        {(
          [
            [ArrowDownLeft, 'Entradas', s.income, 'Lançamentos', 'green'],
            [ArrowUpRight, 'Saídas', s.spent, 'Lançamentos', 'red'],
            [ChartNoAxesCombined, 'Aportes', s.invested, 'Investimentos', 'gold'],
            [Coins, 'Saldo do mês', s.result, 'Lançamentos', 'plum'],
          ] as const
        ).map(([Icon, label, n, to, color]) => (
          <button key={label} onClick={() => go(to)}>
            <span>
              <i className={'fin-stamp ' + color}>
                <Icon size={17} />
              </i>
              {label}
            </span>
            <strong className={n < 0 ? 'danger' : ''}>
              <NumberText n={n} />
            </strong>
          </button>
        ))}
      </div>
    </section>
  )
}
function Trend({ s, f, pick }: { s: Snapshot; f: Ledger; pick: (m: string) => void }) {
  const data = useMemo(() => {
    const series = Array.from({ length: 6 }, (_, i) => addMonth(s.month, i - 5))
    return series.map((m) => ({
      m,
      ...flow(f.moves.filter((t) => monthOf(t.date) === m && t.date <= s.cut)),
    }))
  }, [f, s.month, s.cut])
  const [focus, point] = useState('')
  const chosen = data.find((x) => x.m === focus) ?? data[5]
  const max = Math.max(1, ...data.flatMap((d) => [d.spent, d.income, d.invested]))
  const info = (d: typeof chosen) =>
    monthName(d.m) +
    ' · Entradas ' +
    brl(d.income) +
    ' · Saídas ' +
    brl(d.spent) +
    ' · Aportes ' +
    brl(d.invested)
  return (
    <section className="card fin-trend">
      <div className="split wrap">
        <h2>Fluxo mensal</h2>
        <small>Últimos 6 meses</small>
      </div>
      <div className="row wrap fin-key">
        {['Entradas', 'Saídas', 'Aportes'].map((x, i) => (
          <span key={x}>
            <i className={'fin-dot c' + i} />
            {x}
          </span>
        ))}
      </div>
      <div className="fin-bars" onMouseLeave={() => point('')}>
        {data.map((d) => (
          <button
            key={d.m}
            aria-label={info(d)}
            title={info(d)}
            aria-pressed={chosen === d}
            disabled={d.m < '1900-01'}
            onFocus={() => point(d.m)}
            onBlur={() => point('')}
            onMouseEnter={() => point(d.m)}
            onClick={() => {
              point('')
              pick(d.m)
            }}
          >
            <span>
              {[d.income, d.spent, d.invested].map((x, i) => (
                <i
                  key={i}
                  className={'c' + i}
                  style={{ height: (x > 0 ? Math.max(1, (x / max) * 100) : 0) + '%' }}
                />
              ))}
            </span>
            {months[Number(d.m.slice(-2)) - 1]}
          </button>
        ))}
      </div>
      <p className="hint fin-caption">{info(chosen)}</p>
    </section>
  )
}
function Wealth({ s, go }: { s: Snapshot; go: (t: Tab) => void }) {
  const [focus, point] = useState<number | null>(null)
  let start = 0
  const slices = s.positive.map((b, i) => {
    const size = (s.balance(b) / s.gross) * 100
    const part = { b, size, start, color: tones[i % tones.length] }
    start += size
    return part
  })
  const chosen = focus === null ? undefined : slices[focus]
  return (
    <section className="card fin-wealth">
      <div className="split wrap">
        <h2>Patrimônio</h2>
        <Go go={() => go('Investimentos')}>Ativos</Go>
      </div>
      <div className="fin-piebox">
        <svg
          viewBox="0 0 120 120"
          role="img"
          aria-label={
            s.gross
              ? 'Participação de contas positivas e ativos no patrimônio bruto'
              : 'Sem bens ou saldos positivos'
          }
        >
          <circle cx="60" cy="60" fill="none" r="49" stroke="var(--line)" strokeWidth="19" />
          {slices.map(({ b, start, size, color }, i) => (
            <circle
              key={b.id}
              fill="none"
              cx="60"
              cy="60"
              r="49"
              strokeWidth={focus === i ? 21 : 18}
              stroke={color}
              pathLength="100"
              strokeDasharray={
                Math.max(size * 0.94, size - (slices.length > 1 ? 0.55 : 0)) + ' 100'
              }
              strokeDashoffset={-start}
              transform="rotate(-90 60 60)"
              onMouseEnter={() => point(i)}
              onMouseLeave={() => point(null)}
            />
          ))}
          <text x="60" y="60" textAnchor="middle" fill="var(--ink)" fontSize="19">
            {chosen ? Math.round(chosen.size) + '%' : slices.length}
          </text>
          <text x="60" y="74" textAnchor="middle" fill="var(--soft)" fontSize="9">
            {chosen ? 'do total' : slices.length === 1 ? 'ativo' : 'ativos'}
          </text>
        </svg>
        <div className="fin-legend">
          {slices.map(({ b, color, size }, i) => (
            <button
              key={b.id}
              onFocus={() => point(i)}
              onBlur={() => point(null)}
              onMouseEnter={() => point(i)}
              onMouseLeave={() => point(null)}
              onClick={() => go(b.kind === 'asset' ? 'Investimentos' : 'Contas')}
            >
              <i className="fin-dot" style={{ background: color }} />
              <span>
                {b.name}
                <small>{brl(s.balance(b))}</small>
              </span>
              <b>{size.toFixed(1).replace('.', ',')}%</b>
            </button>
          ))}
          {!slices.length && (
            <p className="muted">Adicione uma conta ou um investimento para ver a distribuição.</p>
          )}
        </div>
      </div>
      <Pair label="Ativos brutos">
        <NumberText n={s.gross} />
      </Pair>
      <Pair label="Dívidas, cartões e cheque especial">
        <NumberText n={s.debt + s.cards + s.overdraft} />
      </Pair>
      <div className="split fin-net">
        <span>Patrimônio líquido</span>
        <strong className={s.net < 0 ? 'danger' : ''}>
          <NumberText n={s.net} />
        </strong>
      </div>
    </section>
  )
}
function Alerts({ s, f, go }: { s: Snapshot; f: Ledger; go: (t: Tab) => void }) {
  const [expanded, toggle] = useState(false)
  const noticesNow = notices(f, s)
  const more = noticesNow.length - 1
  const { open } = useLife()
  return (
    <section className={'fin-alerts' + (noticesNow.length ? ' has-alerts' : '')}>
      <div className="split wrap">
        <b className="row tight">
          <Bell size={17} />
          {noticesNow.length
            ? nf(noticesNow.length) + (noticesNow.length === 1 ? ' aviso' : ' avisos')
            : 'Sem alertas neste período'}
        </b>
        <button
          className="link"
          onClick={() => open({ type: 'finance', section: 'rules', value: f.alert })}
        >
          <SlidersHorizontal /> Avisar a partir de {f.alert}%
        </button>
      </div>
      {(expanded ? noticesNow : noticesNow.slice(0, 1)).map(({ tab, text, high }, i) => (
        <button key={i} onClick={() => go(tab)} className={'fin-alert' + (high ? ' danger' : '')}>
          <span className="row">
            {high ? <TriangleAlert size={16} /> : <Info size={16} />}
            {text}
          </span>
          <ArrowRight size={15} />
        </button>
      ))}
      {more > 0 && (
        <button className="link" aria-expanded={expanded} onClick={() => toggle(!expanded)}>
          {expanded ? 'Recolher avisos' : 'Ver mais ' + more + (more === 1 ? ' aviso' : ' avisos')}{' '}
          <ChevronDown />
        </button>
      )}
    </section>
  )
}
function Categories({ s, go }: { s: Snapshot; go: (t: Tab) => void }) {
  return (
    <section className="card fin-cats">
      <div className="split wrap">
        <h2>Gastos por categoria</h2>
        <Go go={() => go('Orçamento')}>Limites</Go>
      </div>
      {s.categories.map(({ name, value }, i) => (
        <div key={name}>
          <Pair label={name}>
            <NumberText n={value} />
          </Pair>
          <div className="fin-meter">
            <div
              style={{
                background: tones[i % tones.length],
                width: clamp(percent(value, Math.max(1, s.spent))) + '%',
              }}
            />
          </div>
        </div>
      ))}
      {!s.categories.length && <Empty text="As despesas e compras do mês aparecerão aqui." />}
    </section>
  )
}
function Details({ s }: { s: Snapshot }) {
  return (
    <details className="fin-details">
      <summary>
        Como os saldos são calculados? <ChevronDown size={16} />
      </summary>
      <div className="stack compact">
        <p>
          O disponível é a soma das contas menos o total em aberto nos cartões e o dinheiro
          reservado para metas. Empréstimos reduzem o patrimônio líquido, e cada pagamento reduz o
          disponível.
        </p>
        <p>
          O saldo do mês mede as movimentações. Saldos iniciais não entram no fluxo. A compra
          parcelada conta por inteiro na data da compra. Pagar fatura libera limite sem repetir a
          despesa.
        </p>
        <div>
          {(
            [
              ['Entradas', s.income],
              ['Saídas, já com estornos', -s.spent],
              ['Aportes', -s.invested],
              ['Resgates', s.redeemed],
              ['Empréstimos recebidos', s.borrowed],
              ['Retiradas menos reservas', -s.saved],
              ['Saldo do mês', s.result],
            ] as const
          ).map(([k, v]) => (
            <Pair key={k} label={k}>
              {brl(v)}
            </Pair>
          ))}
        </div>
        <p>
          A pizza distribui os bens e os saldos positivos. O patrimônio líquido desconta dívidas,
          cartões em aberto e contas negativas. Metas são parte das contas. O limite do cartão e o
          cheque especial não são ativos.
        </p>
      </div>
    </details>
  )
}
const plusTypes: Kind[] = ['income', 'refund', 'borrow', 'gain', 'release', 'redeem']
function Rows({ f, rows }: { f: Ledger; rows: Move[] }) {
  const { open, today } = useLife()
  const names = new Map(f.books.map((b) => [b.id, b.name]))
  return (
    <div className="fin-rows">
      {rows.map((t) => {
        const pos = plusTypes.includes(t.kind),
          neutral = t.kind === 'transfer' || t.kind === 'bill'
        const Icon = neutral ? ArrowRight : pos ? ArrowDownLeft : ArrowUpRight
        return (
          <button
            key={t.id}
            onClick={() => open({ type: 'finance', section: 'moves', value: t })}
            aria-label={'Editar ' + t.name + ' de ' + brl(t.value)}
          >
            <i className={'fin-stamp ' + (neutral ? 'plum' : pos ? 'green' : 'red')}>
              <Icon size={18} />
            </i>
            <span>
              <b>{t.name}</b>
              <small>
                {short(t.date)}
                {t.date > today ? ' · Previsto' : ''} ·{' '}
                {[kinds[t.kind], t.category, names.get(t.account), names.get(t.target)]
                  .filter((v, i, arr) => v && arr.indexOf(v) === i)
                  .join(' · ')}
                {t.parts > 1 ? ' · ' + t.parts + 'x' : ''}
              </small>
            </span>
            <b className={pos ? 'fin-plus' : ''}>
              {neutral ? '' : pos ? '+ ' : '− '}
              <NumberText n={t.value} />
            </b>
            <PenLine size={15} />
          </button>
        )
      })}
      {!rows.length && <Empty text="Nenhum lançamento encontrado neste período." />}
    </div>
  )
}
type OpenFn = (kind: Kind, target?: string, value?: number, name?: string) => void
function History({ f, s, launch }: { f: Ledger; s: Snapshot; launch: OpenFn }) {
  const { today } = useLife()
  const [query, search] = useState(''),
    [kind, filter] = useState(''),
    [item, choose] = useState(''),
    [page, setPage] = useState(0)
  const names = new Map(f.books.map((b) => [b.id, b.name]))
  const filtered = f.moves
    .filter(
      (t) =>
        monthOf(t.date) === s.month &&
        (!kind || t.kind === kind) &&
        (!item || t.target === item || t.account === item) &&
        norm(
          [
            t.category,
            t.note,
            t.name,
            kinds[t.kind],
            names.get(t.account),
            names.get(t.target),
          ].join(' '),
        ).includes(norm(query)),
    )
    .sort(byDay)
    .reverse()
  const groups = flow(filtered)
  const limit = 25,
    p = Math.max(0, Math.min(page, Math.ceil(filtered.length / limit) - 1))
  return (
    <section className="card stack compact">
      <Intro
        heading="Lançamentos"
        action={
          <div className="row wrap">
            <button
              className="link"
              disabled={!filtered.length}
              onClick={() => downloadCsv(f, filtered, s.month, today)}
            >
              <Download />
              Exportar CSV
            </button>
            <button className="btn quiet" onClick={() => launch('income')}>
              <Plus />
              Entrada
            </button>
          </div>
        }
      >
        Clique em uma linha para editar ou excluir. Datas futuras entram no saldo ao chegar o dia.
      </Intro>
      <div className="fin-filters">
        <label>
          <span className="row tight">
            <Search size={14} /> Buscar
          </span>
          <input
            type="search"
            value={query}
            placeholder="Nome, categoria ou nota"
            onChange={(e) => {
              search(e.target.value)
              setPage(0)
            }}
          />
        </label>
        <label>
          Movimento
          <select
            value={kind}
            onChange={(e) => {
              filter(e.target.value)
              setPage(0)
            }}
          >
            <option value="">Todos os tipos</option>
            {Object.entries(kinds).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          Vínculo
          <select
            value={item}
            onChange={(e) => {
              choose(e.target.value)
              setPage(0)
            }}
          >
            <option value="">Todos os cadastros</option>
            {f.books.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} · {books[b.kind]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="muted">
        {filtered.length} registros no filtro · Entradas {brl(groups.income)} · Saídas{' '}
        {brl(groups.spent)} · Aportes {brl(groups.invested)}
        {filtered.some((t) => t.date > s.cut) ? ' · Inclui previstos' : ''}
      </p>
      <Rows f={f} rows={filtered.slice(p * limit, (p + 1) * limit)} />
      {filtered.length > limit && (
        <div className="split">
          <button className="btn quiet" disabled={p === 0} onClick={() => setPage(p - 1)}>
            Anterior
          </button>
          {p + 1} de {Math.ceil(filtered.length / limit)}
          <button
            className="btn quiet"
            disabled={(p + 1) * limit >= filtered.length}
            onClick={() => setPage(p + 1)}
          >
            Próxima
          </button>
        </div>
      )}
    </section>
  )
}
function Budget({ f, s }: { f: Ledger; s: Snapshot }) {
  const { open, change, busy } = useLife()
  const previous = f.caps.filter(
    (c) =>
      c.month === addMonth(s.month, -1) &&
      !s.caps.some((x) => norm(x.category) === norm(c.category)),
  )
  function edit(c: Cap = makeCap(s.month)) {
    const { id, month, category, value } = c
    open({ type: 'finance', section: 'caps', value: { id, month, category, value } })
  }
  return (
    <div className="stack">
      <Intro
        heading="Orçamento do mês"
        action={
          <button className="btn quiet" onClick={() => edit()}>
            <Plus />
            Novo limite
          </button>
        }
      >
        Defina um limite geral e tetos por categoria. Aviso a partir de {f.alert}%.
      </Intro>
      {!!previous.length && (
        <div>
          <button
            className="link"
            disabled={busy}
            onClick={() =>
              change((d) => {
                d.finance.caps.push(...previous.map((x) => makeCap(s.month, x.category, x.value)))
                if (d.finance.caps.length > 3000) throw Error('Limite de orçamentos atingido.')
              }, 'Limites copiados sem alterar os já existentes')
            }
          >
            <Copy /> Copiar {previous.length}{' '}
            {previous.length === 1 ? 'limite ausente' : 'limites ausentes'} do mês anterior
          </button>
        </div>
      )}
      <div className="fin-deck">
        {s.caps.map((c) => (
          <section className="card stack compact" key={c.id}>
            <div className="split">
              <h3>{c.category || 'Todas as despesas'}</h3>
              <Edit name={c.category || 'limite mensal'} onClick={() => edit(c)} />
            </div>
            <Pair label={percent(c.used, c.value) + '% usados'}>
              {brl(c.used)} de {brl(c.value)}
            </Pair>
            <Meter value={c.used} limit={c.value} warn={c.used >= c.value} />
            <b className={c.used >= c.value ? 'danger' : 'fin-plus'}>
              {c.used > c.value
                ? 'Excedido em '
                : c.used === c.value
                  ? 'Limite atingido'
                  : 'Restam '}
              {c.used !== c.value && brl(Math.abs(c.value - c.used))}
            </b>
          </section>
        ))}
      </div>
      {!s.caps.length && (
        <div className="card">
          <Empty text="Escolha quanto quer gastar este mês. Deixe a categoria vazia para definir o teto geral.">
            <button className="btn primary" onClick={() => edit()}>
              Definir orçamento
            </button>
          </Empty>
        </div>
      )}
    </div>
  )
}
function PlanBody({ b, n, cut, launch }: { b: Book; n: number; cut: string; launch: OpenFn }) {
  const { eta, n: monthsLeft, remaining, required, late } = plan(b, n, cut)
  const debt = b.kind === 'debt'
  return (
    <>
      {debt ? (
        <Pair label="Falta quitar">{brl(n)}</Pair>
      ) : (
        <>
          <Pair label={percent(n, b.limit) + '% da meta'}>
            {brl(n)} de {brl(b.limit)}
          </Pair>
          <Meter value={n} limit={b.limit} />
          <Pair label="Falta guardar">{brl(remaining)}</Pair>
        </>
      )}
      {remaining === 0 ? (
        <b className="fin-plus">{debt ? 'Dívida quitada' : 'Meta alcançada'}</b>
      ) : (
        <>
          <Pair label={debt ? 'Pagamento mensal' : 'Poupança mensal'}>
            {b.monthly ? brl(b.monthly) : 'Não definido'}
          </Pair>
          <Pair label="Previsão">
            {monthsLeft === null
              ? 'Defina o valor mensal'
              : nf(monthsLeft) +
                (monthsLeft === 1 ? ' mês' : ' meses') +
                (eta ? ' · ' + monthName(eta) : '')}
          </Pair>
          {b.deadline && (
            <>
              <Pair label={late ? 'Prazo encerrado' : 'Prazo'}>{md(b.deadline)}</Pair>
              {!late && (
                <Pair
                  label={
                    monthOf(cut) === monthOf(b.deadline) ? 'Ainda neste mês' : 'Por mês até o prazo'
                  }
                >
                  {brl(required)}
                </Pair>
              )}
            </>
          )}
        </>
      )}
      <div className="row wrap fin-buttons">
        {debt ? (
          <>
            <button
              className="btn quiet"
              disabled={!n}
              onClick={() =>
                launch('payment', b.id, Math.min(n, b.monthly || n), 'Pagamento · ' + b.name)
              }
            >
              Pagar dívida
            </button>
            <button
              className="link"
              onClick={() => launch('borrow', b.id, 0, 'Crédito · ' + b.name)}
            >
              Receber crédito
            </button>
          </>
        ) : (
          <>
            <button
              className="btn quiet"
              onClick={() =>
                launch('reserve', b.id, Math.min(remaining, b.monthly), 'Reserva · ' + b.name)
              }
            >
              Guardar
            </button>
            <button
              className="link"
              disabled={!n}
              onClick={() => launch('release', b.id, 0, 'Retirada · ' + b.name)}
            >
              Retirar
            </button>
          </>
        )}
      </div>
    </>
  )
}
function CardBody({
  b,
  n,
  f,
  s,
  launch,
}: {
  b: Book
  n: number
  f: Ledger
  s: Snapshot
  launch: OpenFn
}) {
  const bills = invoices(f, b, s.cut)
  const next = bills.find((x) => x.open > 0)
  return (
    <>
      <div className="fin-plastic">
        <Linework />
        <span className="split">
          <CreditCard size={21} /> {percent(n, b.limit)}% em uso
        </span>
        <small>{n > b.limit ? 'Acima do limite' : 'Limite disponível'}</small>
        <strong>{brl(Math.abs(b.limit - n))}</strong>
        <Meter value={n} limit={b.limit} warn={n >= b.limit} />
        <span className="split">
          <span>Em aberto {brl(n)}</span>
          <span>Limite {brl(b.limit)}</span>
        </span>
      </div>
      <Pair label={'Fecha dia ' + b.closing}>Vence dia {b.due}</Pair>
      {next ? (
        <Pair label={(next.date < s.cut ? 'Em atraso · ' : 'Próxima · ') + md(next.date)}>
          {brl(next.open)}
        </Pair>
      ) : (
        <p className="muted">Sem faturas em aberto.</p>
      )}
      {bills.length > 0 && (
        <details className="fin-details">
          <summary>
            Faturas e parcelas <ChevronDown size={16} />
          </summary>
          <div>
            {bills.map((i) => (
              <Pair key={i.date} label={md(i.date)}>
                {i.open ? brl(i.open) + ' em aberto' : 'Quitada'} · {brl(i.amount)}
              </Pair>
            ))}
            <small>
              Pagamentos e estornos quitam as cobranças mais antigas primeiro. As datas são
              estimativas e podem ser ajustadas no lançamento.
            </small>
          </div>
        </details>
      )}
      <div className="row wrap fin-buttons">
        <button className="btn quiet" onClick={() => launch('credit', b.id)}>
          <Plus />
          Compra
        </button>
        <button
          className="link"
          disabled={!n}
          onClick={() => launch('bill', b.id, next?.open, 'Fatura · ' + b.name)}
        >
          Pagar fatura
        </button>
      </div>
    </>
  )
}
function AccountBody({ b, n, launch }: { b: Book; n: number; launch: OpenFn }) {
  const used = Math.max(0, -n)
  return (
    <>
      <Pair label="Saldo em conta">
        <span className={n < 0 ? 'danger' : 'fin-plus'}>{brl(n)}</span>
      </Pair>
      <Pair label="Cheque especial">
        {brl(used)} de {brl(b.limit)}
      </Pair>
      <Meter value={used} limit={b.limit || 1} warn={used > b.limit} />
      <Pair label={used > b.limit ? 'Excesso' : 'Limite restante'}>
        {brl(Math.abs(b.limit - used))}
      </Pair>
      <div className="row wrap fin-buttons">
        <button className="btn quiet" onClick={() => launch('income', b.id)}>
          Entrada
        </button>
        <button className="link" onClick={() => launch('expense', b.id)}>
          Despesa
        </button>
      </div>
    </>
  )
}
function AssetBody({ b, n, s, launch }: { b: Book; n: number; s: Snapshot; launch: OpenFn }) {
  const data = flow(s.monthly.filter((t) => t.target === b.id))
  return (
    <>
      <Pair label={b.group || 'Valor atual'}>{brl(n)}</Pair>
      <Pair label="Aportes no mês">{brl(data.invested)}</Pair>
      <Pair label="Resgates">{brl(data.redeemed)}</Pair>
      <Pair label="Variação de valor">{brl(data.variation)}</Pair>
      <div className="row wrap fin-buttons">
        {(['invest', 'redeem', 'gain', 'loss'] as const).map((k, i) => (
          <button
            className={i === 0 ? 'btn quiet' : 'link'}
            key={k}
            onClick={() => launch(k, b.id, 0, kinds[k] + ' · ' + b.name)}
          >
            {kinds[k]}
          </button>
        ))}
      </div>
    </>
  )
}
function Registry({
  group,
  f,
  s,
  launch,
  add,
}: {
  group: BookKind
  f: Ledger
  s: Snapshot
  launch: OpenFn
  add: (k: BookKind) => void
}) {
  const { open } = useLife()
  const entries = f.books.filter((b) => b.kind === group)
  const amount = {
    account: s.cash,
    asset: s.assets,
    card: s.cards,
    goal: s.reserved,
    debt: s.debt,
  }[group]
  const title = {
    account: 'Em contas',
    asset: 'Investimentos e bens',
    card: 'Total em aberto',
    goal: 'Reservado',
    debt: 'Dívidas pendentes',
  }[group]
  const Icon = icon[group]
  return (
    <div className="stack">
      <Intro
        heading={title + ' · ' + brl(amount)}
        action={
          <button className="btn quiet" onClick={() => add(group)}>
            <Plus />
            {newLabel[group]}
          </button>
        }
      >
        {prompts[group]}
      </Intro>
      {(group === 'debt' || group === 'goal') && (
        <p className="muted">
          Estimativa com um pagamento por mês a partir do próximo mês, sem juros ou rendimentos. A
          data é uma referência. Registre cada movimentação para atualizar o saldo.
        </p>
      )}
      <div className="fin-deck">
        {entries.map((b) => {
          const n = s.balance(b)
          const transactions = s.monthly
            .filter((t) => t.target === b.id || t.account === b.id)
            .sort(byDay)
            .reverse()
          return (
            <article key={b.id} className="card stack compact fin-entry">
              <div className="split">
                <h3 className="row">
                  <i className="fin-stamp plum">
                    <Icon size={19} />
                  </i>
                  <span>{b.name}</span>
                </h3>
                <Edit
                  name={b.name}
                  onClick={() => open({ type: 'finance', section: 'books', value: b })}
                />
              </div>
              {b.start > s.cut ? (
                <p className="muted">Início em {md(b.start)}. Selecione o mês correspondente.</p>
              ) : group === 'card' ? (
                <CardBody {...{ b, n, f, s, launch }} />
              ) : group === 'account' ? (
                <AccountBody {...{ b, n, launch }} />
              ) : group === 'asset' ? (
                <AssetBody {...{ b, n, s, launch }} />
              ) : (
                <PlanBody {...{ b, n, launch }} cut={s.cut} />
              )}
              {b.note && <p className="prose">{b.note}</p>}
              {transactions.length > 0 && (
                <details className="fin-details">
                  <summary>
                    {transactions.length} {transactions.length === 1 ? 'movimento' : 'movimentos'}{' '}
                    no mês <ChevronDown size={16} />
                  </summary>
                  <Rows f={f} rows={transactions} />
                </details>
              )}
            </article>
          )
        })}
      </div>
      {!entries.length && (
        <section className="card">
          <Empty
            text={
              group === 'card'
                ? 'Você pode cadastrar vários cartões, um de cada vez.'
                : 'Comece com o saldo na data em que você quer iniciar o controle.'
            }
          >
            <button className="btn primary" onClick={() => add(group)}>
              {newLabel[group]}
            </button>
          </Empty>
        </section>
      )}
    </div>
  )
}
function Overview({
  s,
  f,
  go,
  pick,
  launch,
  add,
}: {
  s: Snapshot
  f: Ledger
  go: (t: Tab) => void
  pick: (m: string) => void
  launch: OpenFn
  add: (k: BookKind) => void
}) {
  const goals = s.list('goal')
  const recent = s.monthly.slice().sort(byDay).reverse().slice(0, 5)
  const budget = s.caps.find((c) => !c.category)
  const noAccount = !f.books.some((b) => b.kind === 'account')
  const { today } = useLife()
  return (
    <>
      {noAccount && (
        <section className="card fin-start">
          <Intro
            heading="Por onde começar?"
            action={
              <button className="btn primary" onClick={() => add('account')}>
                <Plus />
                Adicionar conta
              </button>
            }
          >
            Informe o saldo de uma conta antes do primeiro lançamento. Depois, cadastre cartões e
            limites.
          </Intro>
        </section>
      )}
      <Hero s={s} go={go} />
      <div className="fin-shortcuts">
        <button onClick={() => launch('income')}>
          <ArrowDownLeft />
          Entrada
        </button>
        <button onClick={() => launch('expense')}>
          <ArrowUpRight />
          Despesa
        </button>
        <button onClick={() => launch('credit')}>
          <CreditCard />
          Compra no cartão
        </button>
        <button onClick={() => launch('invest')}>
          <TrendingUp />
          Aporte
        </button>
        <button onClick={() => launch('transfer')}>
          <Send />
          Transferência
        </button>
      </div>
      <Alerts key={s.month} s={s} f={f} go={go} />
      <div className="fin-duo">
        <Trend s={s} f={f} pick={pick} />
        <Wealth s={s} go={go} />
      </div>
      <div className="fin-duo">
        <section className="card">
          <div className="split wrap">
            <h2>Últimos lançamentos</h2>
            <Go go={() => go('Lançamentos')}>Ver todos</Go>
          </div>
          <Rows f={f} rows={recent} />
        </section>
        <section className="card stack compact">
          <div className="split wrap">
            <h2>Orçamento</h2>
            <Go go={() => go('Orçamento')}>Ajustar</Go>
          </div>
          {budget ? (
            <>
              <Pair label={'Gastos · ' + percent(budget.used, budget.value) + '%'}>
                {brl(budget.used)} de {brl(budget.value)}
              </Pair>
              <Meter value={budget.used} limit={budget.value} warn={budget.used >= budget.value} />
            </>
          ) : (
            <p className="muted">
              Defina um teto de despesas para {monthName(s.month).toLowerCase()}.
            </p>
          )}
          <div className="split wrap fin-divider">
            <h2>Minhas metas</h2>
            <Go go={() => go('Metas')}>Ver metas</Go>
          </div>
          {goals.slice(0, 3).map((g) => (
            <div key={g.id}>
              <Pair label={g.name}>{percent(s.balance(g), g.limit)}%</Pair>
              <Meter value={s.balance(g)} limit={g.limit} />
              <small>
                {s.balance(g) >= g.limit ? 'Alcançada' : 'Faltam ' + brl(g.limit - s.balance(g))}
              </small>
            </div>
          ))}
          {!goals.length && (
            <button className="btn quiet" onClick={() => add('goal')}>
              <Plus />
              Criar meta financeira
            </button>
          )}
        </section>
      </div>
      <div className="fin-duo">
        <Categories s={s} go={go} />
        <section className="card stack compact">
          <h2>Compromissos</h2>
          {(
            [
              ['Cartões', s.cards],
              ['Dívidas', s.debt],
              ['Contas', s.overdraft],
            ] as const
          ).map(([t, v]) => (
            <button className="fin-obligation" key={t} onClick={() => go(t)}>
              <Pair label={t === 'Contas' ? 'Cheque especial em uso' : t}>
                {brl(v)} <ArrowUpRight size={15} />
              </Pair>
            </button>
          ))}
          {s.month === monthOf(today) && (
            <Pair label="Saldo previsto no fim do mês">{brl(summary(f, endOf(s.month)).free)}</Pair>
          )}
          <Details s={s} />
        </section>
      </div>
    </>
  )
}
export function FinanceLink() {
  const {
    today,
    s: { finance: f },
    go,
  } = useLife()
  const active = hasData(f)
  const alerts = active ? notices(f, summary(f, today)).length : 0
  return (
    <section className="card split wrap fin-home">
      <div className="row">
        <i className="fin-stamp plum">
          <Wallet size={21} />
        </i>
        <div>
          <h2>Finanças</h2>
          <p className="muted">
            {alerts
              ? alerts + (alerts === 1 ? ' aviso para revisar' : ' avisos para revisar')
              : active
                ? 'Seus saldos, metas e próximos vencimentos.'
                : 'Organize contas, cartões e metas financeiras.'}
          </p>
        </div>
      </div>
      <Go go={() => go('finance')}>Abrir painel</Go>
    </section>
  )
}
export function Finance() {
  const {
    today,
    s: { finance: f },
    open,
    go: navigate,
  } = useLife()
  const current = monthOf(today)
  const [month, pick] = useState(current),
    [tab, setTab] = useState<Tab>('Resumo')
  const priorMonth = useRef(current)
  useEffect(() => {
    const last = priorMonth.current
    priorMonth.current = current
    pick((m) => (m === last ? current : m))
  }, [current])
  function go(t: Tab) {
    setTab(t)
    const nav = document.querySelector('.fin-tabs')
    if (nav && nav.getBoundingClientRect().top < 0) nav.scrollIntoView({ block: 'start' })
  }
  const [hidden, hide] = useState(false)
  const cut = month === current ? today : endOf(month)
  const s = useMemo(() => summary(f, cut), [cut, f])
  const date = dayIn(month, today)
  const add = (k: BookKind) =>
    open({ type: 'finance', section: 'books', value: makeBook(k, month + '-01') })
  const launch: OpenFn = (k, id = '', amount = 0, name = '') => {
    const onAccount = ['expense', 'income'].includes(k)
    const account = onAccount ? id : ''
    const related = f.books.find((x) => x.id === id)
    const effective = related && related.start > date ? related.start : date
    if (k === 'credit' && !f.books.some((b) => b.kind === 'card')) return add('card')
    if (k === 'invest' && !f.books.some((b) => b.kind === 'asset')) return add('asset')
    if (
      (k === 'transfer' && f.books.filter((b) => b.kind === 'account').length < 2) ||
      (!f.books.some((b) => b.kind === 'account') &&
        !['credit', 'gain', 'loss', 'release', 'reserve'].includes(k))
    )
      return add('account')
    const value = makeMove(k, effective, onAccount ? '' : id, amount, name.slice(0, 100), account)
    if (k === 'payment') value.category = 'Dívidas'
    open({ type: 'finance', section: 'moves', value })
  }
  const group = tab in groups ? groups[tab as keyof typeof groups] : null
  return (
    <div className="stack finance">
      <Title name="Finanças" sub="Meu dinheiro">
        <div className="row wrap tight">
          <button
            className="icon"
            title={hidden ? 'Mostrar valores' : 'Ocultar valores'}
            aria-label={hidden ? 'Mostrar valores' : 'Ocultar valores'}
            onClick={() => hide(!hidden)}
          >
            {hidden ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>
          {!hidden && (
            <button className="btn primary" onClick={() => launch('expense')}>
              <Plus />
              {f.books.length ? 'Novo lançamento' : 'Primeira conta'}
            </button>
          )}
        </div>
      </Title>
      <div className="split wrap fin-selector">
        <div className="row tight">
          <button
            className="icon"
            aria-label="Mês anterior"
            disabled={month <= '1900-01'}
            onClick={() => pick(addMonth(month, -1))}
          >
            <ChevronLeft size={18} />
          </button>
          <label className="fin-month">
            <CalendarDays size={17} />
            {monthName(month)}
            <input
              type="month"
              aria-label="Escolher mês"
              value={month}
              min="1900-01"
              max="2200-12"
              onChange={(e) => {
                const m = e.target.value
                if (/^\d{4}-(0[1-9]|1[0-2])$/.test(m) && m >= '1900-01' && m <= '2200-12') pick(m)
              }}
            />
          </label>
          <button
            className="icon"
            aria-label="Próximo mês"
            disabled={month >= '2200-12'}
            onClick={() => pick(addMonth(month, 1))}
          >
            <ChevronRight size={18} />
          </button>
        </div>
        {month === current ? (
          <small>Até {md(cut)} · lançamentos manuais</small>
        ) : (
          <div className="row wrap">
            <small>
              {month > current ? 'Previsão até ' : 'Fechamento em '}
              {md(cut)}
            </small>
            <button className="link" onClick={() => pick(current)}>
              Mês atual
            </button>
          </div>
        )}
      </div>
      <nav className="fin-tabs" aria-label="Seções financeiras">
        {tabs.map((t) => (
          <button
            key={t}
            aria-label={t}
            aria-current={t === tab ? 'page' : undefined}
            onClick={() => go(t)}
          >
            <span>{t}</span>
            <span className="fin-short">
              {t === 'Investimentos'
                ? 'Ativos'
                : t === 'Lançamentos'
                  ? 'Extrato'
                  : t === 'Orçamento'
                    ? 'Limites'
                    : t}
            </span>
          </button>
        ))}
      </nav>
      {hidden ? (
        <section className="card">
          <Empty text="Os valores estão ocultos.">
            <button className="btn quiet" onClick={() => hide(false)}>
              Mostrar painel
            </button>
          </Empty>
        </section>
      ) : (
        <>
          {tab !== 'Resumo' && <Alerts key={month} s={s} f={f} go={go} />}
          {tab === 'Resumo' ? (
            <Overview {...{ f, s, go, pick, launch, add }} />
          ) : tab === 'Lançamentos' ? (
            <History key={month} {...{ f, s, launch }} />
          ) : tab === 'Orçamento' ? (
            <>
              <Budget f={f} s={s} />
              <Categories go={go} s={s} />
            </>
          ) : (
            group && (
              <>
                <Registry key={group + month} {...{ f, s, launch, add, group }} />
                {group === 'asset' && <Wealth go={go} s={s} />}
              </>
            )
          )}
          <div className="split wrap fin-last">
            <small>Registros manuais em reais · {monthName(month)}</small>
            <Go go={() => navigate('bank')}>Hábitos financeiros</Go>
          </div>
        </>
      )}
    </div>
  )
}
