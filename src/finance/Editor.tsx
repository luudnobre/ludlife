import { useState, type ReactNode } from 'react'
import { Info } from 'lucide-react'
import { Modal, Footer, useLife } from '../common'
import { type Editor, makeBook } from './data'
import {
  type BookKind,
  type Book,
  type Move,
  type Cap,
  type Kind,
  type Ledger,
  brl,
  numText,
  cents,
  books,
  kinds,
  commonCategories,
  ensure,
  dueFor,
  needsAccount,
  targetType,
  summary,
  counted,
} from './ledger'

const hints: Record<Kind, string> = {
  credit:
    'Informe o total da compra. Ele reduz o disponível e o limite agora, mesmo parcelado. O dia do fechamento já conta no próximo ciclo.',
  expense: 'Para Pix, débito, boleto ou dinheiro. A despesa reduz o saldo da conta.',
  income: 'Dinheiro que entrou na conta, como salário ou serviços.',
  payment:
    'Registre o valor que abateu a dívida. Ele sai da conta e entra nas despesas. Registre juros à parte como despesa.',
  bill: 'Baixa a fatura mais antiga e libera limite. O gasto já foi contado na compra.',
  borrow:
    'O valor entra na conta e aumenta a dívida, sem contar como renda. Use dívida com saldo inicial zero para um empréstimo novo.',
  refund:
    'Reduz os gastos do mês e abate o saldo mais antigo do cartão. Use a categoria da compra. Para reembolso em conta, use Entrada.',
  transfer: 'Move dinheiro entre duas contas sem gerar renda ou despesa.',
  invest: 'Transfere da conta para o investimento. O aporte aparece separado das despesas.',
  redeem:
    'Volta para a conta sem gerar renda nova. Registre a valorização antes de resgatar rendimentos.',
  gain: 'Aumenta o patrimônio. Informe só a diferença de valor do ativo, sem incluir aportes.',
  loss: 'Reduz o patrimônio. Registre apenas a perda de valor, sem incluir resgates.',
  reserve:
    'Separa parte do saldo das contas para esta meta. O dinheiro continua na conta e no patrimônio. Evite reservar dinheiro já aplicado.',
  release:
    'Libera dinheiro reservado. Para gastar ou aplicar, registre também a despesa ou o aporte.',
}
const names: Record<BookKind, string> = {
  account: 'Nome da conta',
  card: 'Apelido do cartão',
  asset: 'Nome do investimento ou bem',
  debt: 'Dívida ou credor',
  goal: 'Nome da meta',
}
const initial: Record<BookKind, string> = {
  account: 'Saldo inicial (R$)',
  card: 'Fatura em aberto no início (R$)',
  debt: 'Dívida inicial (R$)',
  asset: 'Valor inicial (R$)',
  goal: 'Já reservado nas contas (R$)',
}
const creation: Record<BookKind, string> = {
  account: 'Nova conta',
  card: 'Novo cartão',
  asset: 'Novo investimento ou bem',
  debt: 'Nova dívida',
  goal: 'Nova meta financeira',
}
const article: Record<BookKind, string> = {
  account: 'a conta',
  card: 'o cartão',
  asset: 'o investimento ou bem',
  goal: 'a meta',
  debt: 'a dívida',
}
const format = (n: number) => (n ? numText(n) : '')
function Hint({ children }: { children: ReactNode }) {
  return (
    <div className="fin-hint">
      <Info size={17} />
      <span>{children}</span>
    </div>
  )
}
function Amount({
  label,
  name,
  value = 0,
  required = false,
}: {
  label: string
  name: string
  value?: number
  required?: boolean
}) {
  return (
    <label>
      {label}
      <input
        defaultValue={format(value)}
        inputMode="decimal"
        name={name}
        required={required}
        maxLength={22}
        placeholder="0,00"
        autoComplete="off"
      />
    </label>
  )
}
function BookFields({ b, editing }: { b: Book; editing: boolean }) {
  const k = b.kind
  return (
    <>
      <label>
        {names[k]}
        <input
          name="title"
          defaultValue={b.name}
          required
          maxLength={100}
          placeholder={
            {
              card: 'Ex. Roxinho',
              goal: 'Ex. Entrada do apartamento',
              asset: 'Ex. Tesouro Selic',
              account: 'Ex. Conta principal',
              debt: 'Ex. Financiamento',
            }[k]
          }
        />
      </label>
      {k === 'card' && (
        <Hint>
          Use só um apelido. Nunca informe número do cartão, código de segurança ou senha.
        </Hint>
      )}
      <div className="fin-fields">
        <label>
          Data inicial
          <input
            type="date"
            name="start"
            required
            defaultValue={b.start}
            min="1900-01-01"
            max="2200-12-31"
          />
        </label>
        <Amount label={initial[k]} name="opening" value={b.opening} />
      </div>
      {k === 'account' && (
        <>
          <Amount label="Limite do cheque especial (R$)" name="limit" value={b.limit} />
          <Hint>
            Aceita saldo inicial negativo. O cheque especial é o limite da conta e fica fora do
            dinheiro disponível.
          </Hint>
        </>
      )}
      {k === 'card' && (
        <>
          <Amount label="Limite do cartão (R$)" name="limit" value={b.limit} required />
          <div className="fin-fields">
            <label>
              Dia de fechamento
              <input
                type="number"
                name="closing"
                min="1"
                max="31"
                required
                defaultValue={b.closing}
              />
            </label>
            <label>
              Dia de vencimento
              <input type="number" name="due" min="1" max="31" required defaultValue={b.due} />
            </label>
          </div>
          <label>
            Vencimento da fatura inicial, se houver
            <input
              type="date"
              name="deadline"
              defaultValue={b.deadline}
              min="1900-01-01"
              max="2200-12-31"
            />
          </label>
          <small>
            A fatura inicial ocupa limite e reduz o disponível. Compras já incluídas nela não devem
            ser lançadas de novo.
          </small>
        </>
      )}
      {k === 'asset' && (
        <>
          <label>
            Classe
            <input
              list="fin-groups"
              name="group"
              maxLength={60}
              defaultValue={b.group}
              placeholder="Ex. Renda fixa"
            />
          </label>
          <datalist id="fin-groups">
            {['Renda fixa', 'Ações', 'Fundos', 'Previdência', 'Imóvel', 'Veículo', 'Outros'].map(
              (g) => (
                <option key={g}>{g}</option>
              ),
            )}
          </datalist>
          <Hint>
            O valor inicial entra no patrimônio sem debitar a conta. Para uma aplicação nova, comece
            com zero e registre um aporte.
          </Hint>
        </>
      )}
      {k === 'goal' && (
        <>
          <Amount label="Quanto quero juntar (R$)" name="limit" value={b.limit} required />
          <small>
            O valor reservado já deve estar no saldo das contas. Ele fica separado do disponível,
            sem somar duas vezes ao patrimônio.
          </small>
        </>
      )}
      {(k === 'goal' || k === 'debt') && (
        <>
          <div className="fin-fields">
            <Amount
              label={k === 'goal' ? 'Poupança mensal (R$)' : 'Pagamento mensal (R$)'}
              name="monthly"
              value={b.monthly}
            />
            <label>
              {k === 'goal' ? 'Data desejada' : 'Prazo para quitar'}
              <input
                type="date"
                name="deadline"
                defaultValue={b.deadline}
                min="1900-01-01"
                max="2200-12-31"
              />
            </label>
          </div>
          <small>
            O valor mensal serve para calcular o prazo, sem gerar lançamentos automáticos.
          </small>
        </>
      )}
      {editing && (
        <small>
          Alterações no cadastro recalculam o histórico. Para registrar mudanças de saldo, use um
          lançamento.
        </small>
      )}
      <label>
        Observações
        <textarea name="note" defaultValue={b.note} maxLength={600} />
      </label>
    </>
  )
}
function Category({
  value,
  f,
  optional = false,
}: {
  value: string
  f: Ledger
  optional?: boolean
}) {
  const options = [
    ...new Set(
      [
        ...commonCategories,
        ...f.moves.map((t) => t.category),
        ...f.caps.map((t) => t.category),
      ].filter(Boolean),
    ),
  ].sort()
  return (
    <>
      <label>
        {optional ? 'Categoria (vazia para o mês inteiro)' : 'Categoria'}
        <input
          list="fin-categories"
          name="category"
          maxLength={50}
          required={!optional}
          defaultValue={value}
          placeholder={optional ? 'Todas as despesas' : 'Digite ou escolha uma categoria'}
        />
      </label>
      <datalist id="fin-categories">
        {options.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </datalist>
    </>
  )
}
function MoveFields({ v, f }: { v: Move; f: Ledger }) {
  const { open } = useLife()
  const [kind, select] = useState(v.kind),
    [date, setDate] = useState(v.date),
    [target, pick] = useState(v.target),
    [account, choose] = useState(v.account)
  const [parts, split] = useState(String(v.parts)),
    [value, amount] = useState(format(v.value)),
    [override, set] = useState(v.first)
  const tk = targetType[kind],
    cash = needsAccount(kind)
  const accounts = f.books.filter((b) => b.kind === 'account')
  const options = f.books.filter((b) => b.kind === tk)
  const from = account || accounts.find((x) => x.start <= date)?.id || accounts[0]?.id || ''
  const to =
    options.find((x) => x.id === target && x.id !== from) ??
    options.find((x) => x.id !== from && x.start <= date) ??
    options.find((x) => x.id !== from)
  const missing = cash && !accounts.length ? 'account' : tk && !to ? tk : null
  const first = override || (date && to && kind === 'credit' ? dueFor(to, date) : '')
  let parsed = 0
  try {
    parsed = cents(value)
  } catch {}
  const action = kind === 'transfer' ? 'Conta de destino' : tk ? books[tk] : ''
  return (
    <>
      <div className="fin-fields">
        <label>
          Tipo
          <select
            name="kind"
            value={kind}
            onChange={(e) => {
              select(e.target.value as Kind)
              pick('')
              set('')
            }}
          >
            {Object.entries(kinds).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Data
          <input
            name="date"
            type="date"
            min="1900-01-01"
            max="2200-12-31"
            required
            value={date}
            onChange={(e) => {
              setDate(e.target.value)
              set('')
            }}
          />
        </label>
      </div>
      <Hint>{hints[kind]}</Hint>
      {missing && (
        <p className="error" role="alert">
          Antes deste lançamento, cadastre{' '}
          {kind === 'transfer' && accounts.length ? 'outra conta' : article[missing]} na aba
          correspondente.{' '}
          <button
            className="link"
            type="button"
            onClick={() =>
              open({
                type: 'finance',
                section: 'books',
                value: makeBook(missing, (date || v.date).slice(0, 7) + '-01'),
              })
            }
          >
            {creation[missing]} →
          </button>
        </p>
      )}
      <div className="fin-fields">
        {cash && (
          <label>
            {kind === 'transfer' ? 'Conta de origem' : 'Conta'}
            <select
              required
              name="account"
              value={from}
              onChange={(e) => {
                choose(e.target.value)
                if (kind === 'transfer') pick('')
              }}
            >
              {!accounts.length && <option value="">Cadastre uma conta</option>}
              {accounts.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {tk && (
          <label>
            {action}
            <select
              required
              name="target"
              value={to?.id || ''}
              onChange={(e) => {
                pick(e.target.value)
                set('')
              }}
            >
              {!to && <option value="">Selecione</option>}
              {options
                .filter((b) => b.id !== from)
                .map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
            </select>
          </label>
        )}
      </div>
      <label>
        Descrição
        <input
          name="title"
          defaultValue={v.name}
          placeholder={kind === 'credit' ? 'Ex. Supermercado' : 'Identifique este lançamento'}
          maxLength={100}
        />
      </label>
      <div className="fin-fields">
        <label>
          {kind === 'credit' ? 'Valor total da compra (R$)' : 'Valor (R$)'}
          <input
            name="value"
            inputMode="decimal"
            autoComplete="off"
            value={value}
            onChange={(e) => amount(e.target.value)}
            required
            placeholder="0,00"
            maxLength={22}
          />
        </label>
        {(counted(kind) || kind === 'income') && <Category value={v.category} f={f} />}
      </div>
      {kind === 'credit' && (
        <>
          <div className="fin-fields">
            <label>
              Parcelas
              <input
                type="number"
                min={1}
                max={60}
                name="parts"
                value={parts}
                required
                onChange={(e) => split(e.target.value)}
              />
            </label>
            <label>
              Primeiro vencimento
              <input
                type="date"
                name="first"
                required
                min={date}
                max="2200-12-31"
                value={first}
                onChange={(e) => set(e.target.value)}
              />
            </label>
          </div>
          {parsed > 0 && +parts >= 1 && +parts <= 60 && (
            <small>
              Primeira parcela de {brl(Math.ceil(parsed / +parts))} · o disponível cai {brl(parsed)}{' '}
              na compra.
            </small>
          )}
        </>
      )}
      <label>
        Observações
        <textarea name="note" maxLength={300} defaultValue={v.note} />
      </label>
    </>
  )
}
function CapFields({ c, f }: { c: Cap; f: Ledger }) {
  return (
    <>
      <label>
        Mês
        <input
          name="month"
          type="month"
          required
          min="1900-01"
          max="2200-12"
          defaultValue={c.month}
        />
      </label>
      <Category value={c.category} f={f} optional />
      <Amount name="value" label="Teto de gastos (R$)" required value={c.value} />
      <Hint>O teto geral inclui todas as categorias. Cada limite vale só no mês escolhido.</Hint>
    </>
  )
}
function replace<T extends { id: string }>(items: T[], value: T) {
  const index = items.findIndex((b) => b.id === value.id)
  if (index < 0) items.push(value)
  else items[index] = value
}
function apply(f: Ledger, editor: Editor, form: FormData) {
  const get = (key: string) => String(form.get(key) ?? '').trim()
  const number = (key: string) => cents(get(key))
  if (editor.section === 'rules') {
    f.alert = Number(get('alert'))
    return
  }
  const v = editor.value
  if (editor.section === 'caps') {
    if (!number('value')) throw Error('Informe um teto de gastos maior que zero.')
    replace(f.caps, {
      id: v.id,
      month: get('month'),
      category: get('category'),
      value: number('value'),
    })
  } else if (editor.section === 'books') {
    const b = editor.value
    if (!get('title')) throw Error('Informe o nome do cadastro.')
    replace(f.books, {
      ...b,
      start: get('start'),
      opening: cents(get('opening'), b.kind === 'account'),
      name: get('title'),
      group: get('group'),
      note: get('note'),
      monthly: number('monthly'),
      deadline: get('deadline'),
      limit: number('limit'),
      closing: Number(get('closing') || 25),
      due: Number(get('due') || 5),
    })
  } else {
    const kind = get('kind') as Kind
    const t = editor.value
    const name = get('title') || kinds[kind]
    if (!number('value')) throw Error('Informe um valor maior que zero para o lançamento.')
    const category = form.has('category') ? get('category') : kinds[kind]
    replace(f.moves, {
      id: t.id,
      kind,
      date: get('date'),
      name,
      note: get('note'),
      value: number('value'),
      account: get('account'),
      target: get('target'),
      category,
      parts: Number(get('parts') || 1),
      first: get('first'),
    })
  }
}
export function FinanceForm({ editor: e }: { editor: Editor }) {
  const { s, change, busy, today } = useLife()
  const f = s.finance
  const exists = e.section !== 'rules' && f[e.section].some((x) => x.id === e.value.id)
  const title =
    e.section === 'rules'
      ? 'Configurar alertas'
      : e.section === 'books'
        ? exists
          ? 'Editar ' + article[e.value.kind]
          : creation[e.value.kind]
        : e.section === 'moves'
          ? exists
            ? 'Editar lançamento'
            : 'Novo lançamento'
          : exists
            ? 'Editar limite'
            : 'Novo limite'
  const [error, warn] = useState('')
  function save(data?: FormData) {
    const next = structuredClone(f)
    try {
      if (data) apply(next, e, data)
      else if (e.section !== 'rules') {
        if (
          e.section === 'books' &&
          f.moves.some((m) => m.account === e.value.id || m.target === e.value.id)
        )
          throw Error(
            'Há lançamentos vinculados. Edite ou exclua esses lançamentos antes de remover este cadastro.',
          )
        const list = next[e.section]
        list.splice(
          list.findIndex((x) => x.id === e.value.id),
          1,
        )
      }
      ensure(next)
      if (data && e.section === 'moves') {
        const item = next.moves.find((m) => m.id === e.value.id)!
        if (
          item.kind === 'reserve' &&
          summary(next, item.date).free < 0 &&
          !confirm('A reserva deixa seu disponível negativo nessa data. Salvar mesmo assim?')
        )
          return
      }
    } catch (err) {
      warn((err as Error).message)
      return
    }
    warn('')
    change(
      (d) => {
        d.finance = next
      },
      data
        ? e.section === 'moves' && String(data.get('date')) > today
          ? 'Lançamento previsto salvo'
          : 'Finanças salvas'
        : 'Registro excluído',
      {},
      true,
    )
  }
  return (
    <Modal title={title} wide>
      <form
        className="stack compact fin-form"
        onSubmit={(ev) => {
          ev.preventDefault()
          if (!busy) save(new FormData(ev.currentTarget))
        }}
      >
        <fieldset disabled={busy} className="stack compact">
          {e.section === 'books' ? (
            <BookFields b={e.value} editing={exists} />
          ) : e.section === 'caps' ? (
            <CapFields c={e.value} f={f} />
          ) : e.section === 'rules' ? (
            <>
              <label>
                Avisar ao atingir (%)
                <input
                  type="number"
                  name="alert"
                  required
                  min={1}
                  max={100}
                  defaultValue={e.value}
                />
              </label>
              <Hint>
                O aviso vale para cartões, cheque especial e orçamentos. Vencimentos em até sete
                dias também aparecem no painel. Os avisos ficam dentro do aplicativo.
              </Hint>
            </>
          ) : (
            <MoveFields v={e.value} f={f} />
          )}
        </fieldset>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <Footer
          del={
            exists
              ? () => {
                  if (confirm('Excluir este registro e recalcular os saldos?')) save()
                }
              : undefined
          }
        />
      </form>
    </Modal>
  )
}
