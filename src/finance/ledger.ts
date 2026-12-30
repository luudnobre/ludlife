import { z } from 'zod'

// Todos os valores persistidos e somas são em centavos inteiros.
const max = 99_999_999_999
const amount = z.int().min(0).max(max)
const label = z.string().trim().min(1).max(100)
const date = z.iso.date().refine((x) => x >= '1900-01-01' && x <= '2200-12-31')
const optionalDate = z.union([date, z.literal('')])
const link = z.union([z.uuid(), z.literal('')])
export const books = {
  account: 'Conta',
  card: 'Cartão',
  debt: 'Dívida',
  asset: 'Investimento ou bem',
  goal: 'Meta financeira',
}
export type BookKind = keyof typeof books
export const kinds = {
  expense: 'Despesa à vista',
  credit: 'Compra no cartão',
  income: 'Entrada',
  bill: 'Pagamento de fatura',
  payment: 'Pagamento de dívida',
  invest: 'Aporte',
  redeem: 'Resgate',
  reserve: 'Guardar para meta',
  release: 'Retirar da meta',
  transfer: 'Transferência',
  gain: 'Valorização',
  loss: 'Desvalorização',
  refund: 'Estorno no cartão',
  borrow: 'Empréstimo recebido',
} as const
export type Kind = keyof typeof kinds
export const targetType: Partial<Record<Kind, BookKind>> = {
  transfer: 'account',
  credit: 'card',
  bill: 'card',
  refund: 'card',
  payment: 'debt',
  borrow: 'debt',
  invest: 'asset',
  redeem: 'asset',
  gain: 'asset',
  loss: 'asset',
  reserve: 'goal',
  release: 'goal',
}
export const needsAccount = (k: Kind) =>
  !['credit', 'refund', 'gain', 'loss', 'reserve', 'release'].includes(k)
export const counted = (k: Kind) => ['expense', 'credit', 'payment', 'refund'].includes(k)
export const commonCategories = [
  'Alimentação',
  'Casa',
  'Transporte',
  'Saúde',
  'Lazer',
  'Educação',
  'Compras',
  'Trabalho',
  'Dívidas',
  'Viagens',
  'Outros',
]
export const monthOf = (d: string) => d.slice(0, 7)
export const addMonth = (m: string, n: number) => {
  const index = Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7)) - 1 + n
  return Math.floor(index / 12) + '-' + String((index % 12) + 1).padStart(2, '0')
}
export const onDay = (m: string, n: number) =>
  m +
  '-' +
  String(Math.min(n, new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).getUTCDate())).padStart(
    2,
    '0',
  )
export const endOf = (m: string) => onDay(m, 31)
export const distance = (a: string, b: string) =>
  (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 +
  Number(b.slice(5, 7)) -
  Number(a.slice(5, 7))
export const brl = (n: number) => currency.format(n / 100)
const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
export const numText = (n: number) => (n / 100).toFixed(2).replace('.', ',')
export const percent = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0)
export function cents(input: string, negative = false) {
  const raw = input.trim().replace(/^R\$\s*/, '')
  if (!raw) return 0
  if (
    !/^-?(?:\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?|[.,]\d{1,2})$/.test(raw) ||
    (!negative && raw.startsWith('-'))
  )
    throw Error(
      'Confira o valor. Use o formato 1.234,56' +
        (negative ? ' ou -100,00.' : ', sem sinal negativo.'),
    )
  const [i, d = ''] = raw
    .replace(/\.(?=\d{3}(?:\.|,|$))/g, '')
    .replace(',', '.')
    .split('.')
  const result =
    (Number(i.replace('-', '')) * 100 + Number(d.padEnd(2, '0'))) * (i.startsWith('-') ? -1 : 1)
  if (!Number.isSafeInteger(result) || Math.abs(result) > max)
    throw Error('O valor máximo por registro é ' + brl(max) + '.')
  return result
}
const book = z.object({
  id: z.uuid(),
  kind: z.enum(['account', 'card', 'asset', 'goal', 'debt']),
  name: label,
  start: date,
  opening: z.int().min(-max).max(max),
  limit: amount,
  closing: z.int().min(1).max(31),
  due: z.int().min(1).max(31),
  deadline: optionalDate,
  monthly: amount,
  group: z.string().trim().max(60),
  note: z.string().trim().max(600),
})
const move = z.object({
  id: z.uuid(),
  kind: z.enum([
    'expense',
    'credit',
    'income',
    'bill',
    'payment',
    'invest',
    'redeem',
    'reserve',
    'release',
    'transfer',
    'gain',
    'loss',
    'refund',
    'borrow',
  ]),
  date,
  name: label,
  category: z.string().trim().min(1).max(50),
  value: amount.min(1),
  account: link,
  target: link,
  parts: z.int().min(1).max(60),
  first: optionalDate,
  note: z.string().trim().max(300),
})
const cap = z.object({
  id: z.uuid(),
  month: z.string().regex(/^(19\d\d|20\d\d|21\d\d|2200)-(0[1-9]|1[0-2])$/),
  category: z.string().trim().max(50),
  value: amount.min(1),
})
export type Book = z.infer<typeof book>
export type Move = z.infer<typeof move>
export type Cap = z.infer<typeof cap>
const base = z.object({
  books: z.array(book).max(500),
  moves: z.array(move).max(12500),
  caps: z.array(cap).max(3000),
  alert: z.int().min(1).max(100),
})
export type Ledger = z.infer<typeof base>
export const emptyLedger = (): Ledger => ({ books: [], moves: [], caps: [], alert: 80 })
export const byDay = (a: Move, b: Move) => a.date.localeCompare(b.date)
export const norm = (s: string) => s.trim().toLocaleLowerCase('pt-BR')
export function targetChange(t: Move) {
  return ['bill', 'payment', 'refund', 'redeem', 'release', 'loss'].includes(t.kind)
    ? -t.value
    : t.value
}
function cashChange(t: Move) {
  return ['income', 'borrow', 'redeem'].includes(t.kind) ? t.value : -t.value
}
export function validate(f: Ledger) {
  const ids = [...f.books, ...f.moves, ...f.caps].map((x) => x.id)
  if (new Set(ids).size !== ids.length) return 'Há identificadores repetidos.'
  const caps = f.caps.map((c) => c.month + '|' + norm(c.category))
  if (new Set(caps).size !== caps.length)
    return 'Esse limite já existe neste mês. Edite o valor atual.'
  const names = f.books.map((b) => b.kind + '|' + norm(b.name))
  if (new Set(names).size !== names.length)
    return 'Use nomes diferentes para os itens do mesmo tipo.'
  const index = new Map(f.books.map((b) => [b.id, b]))
  const balance = new Map(f.books.map((b) => [b.id, b.opening]))
  for (const b of f.books) {
    if (b.kind !== 'account' && b.opening < 0) return 'Apenas a conta pode começar negativa.'
    if (['card', 'goal'].includes(b.kind) && !b.limit)
      return 'Informe um valor maior que zero para o limite ou objetivo.'
    if (b.kind === 'card' && b.opening && (!b.deadline || b.deadline < b.start))
      return 'Indique quando vence o saldo inicial do cartão, a partir da data inicial.'
  }
  // A ordem de inclusão no mesmo dia não interfere no saldo de fechamento.
  const ordered = f.moves.slice().sort(byDay)
  const touched = new Set<Book>()
  for (const [i, t] of ordered.entries()) {
    const a = index.get(t.account),
      b = index.get(t.target)
    if (needsAccount(t.kind) ? a?.kind !== 'account' : !!t.account)
      return 'Selecione uma conta válida. Para excluir, retire os lançamentos vinculados.'
    if (targetType[t.kind] ? !b || b.kind !== targetType[t.kind] : !!t.target)
      return 'Confira o vínculo. Para excluir, retire ou transfira os lançamentos vinculados.'
    if (a && a === b) return 'Escolha contas diferentes para a transferência.'
    if ((a && a.start > t.date) || (b && b.start > t.date))
      return '“' + t.name + '” é anterior à data inicial do cadastro. Ajuste as datas.'
    if (
      t.kind === 'credit'
        ? !t.first || t.first < t.date || t.parts > t.value
        : t.parts !== 1 || !!t.first
    )
      return 'Confira o primeiro vencimento e a quantidade de parcelas. Cada parcela deve valer ao menos um centavo.'
    if (b && b.kind !== 'account') {
      balance.set(b.id, balance.get(b.id)! + targetChange(t))
      touched.add(b)
    }
    if (ordered[i + 1]?.date !== t.date) {
      for (const item of touched)
        if (balance.get(item.id)! < 0)
          return (
            'Saldo insuficiente em “' +
            item.name +
            '” em ' +
            t.date.split('-').reverse().join('/') +
            '. Confira valores e lançamentos posteriores.'
          )
      touched.clear()
    }
  }
  return ''
}
export const ledgerSchema = base.superRefine((f, ctx) => {
  const msg = validate(f)
  if (msg) ctx.addIssue({ code: 'custom', message: msg })
})
export function ensure(f: Ledger) {
  const result = ledgerSchema.safeParse(f)
  if (!result.success)
    throw Error(
      result.error.issues.find((i) => i.code === 'custom')?.message ||
        'Confira os campos obrigatórios, valores, datas e limites de registros.',
    )
}
export function total<T>(xs: T[], fn: (x: T) => number) {
  return xs.reduce((s, x) => s + fn(x), 0)
}
export function flow(moves: Move[]) {
  const sum = (k: Kind) => total(moves, (t) => (t.kind === k ? t.value : 0))
  const income = sum('income'),
    spent = sum('expense') + sum('credit') + sum('payment') - sum('refund'),
    invested = sum('invest'),
    redeemed = sum('redeem'),
    saved = sum('reserve') - sum('release'),
    borrowed = sum('borrow')
  return {
    income,
    spent,
    invested,
    redeemed,
    saved,
    borrowed,
    variation: sum('gain') - sum('loss'),
    credit: sum('credit') - sum('refund'),
    result: income - spent - invested + redeemed + borrowed - saved,
  }
}
export function summary(f: Ledger, cut: string) {
  const month = monthOf(cut)
  const books = f.books.filter((b) => b.start <= cut)
  const balances = new Map(books.map((b) => [b.id, b.opening]))
  const moves = f.moves.filter((t) => t.date <= cut)
  for (const t of moves) {
    if (t.account) balances.set(t.account, balances.get(t.account)! + cashChange(t))
    if (t.target) balances.set(t.target, balances.get(t.target)! + targetChange(t))
  }
  const balance = (b: Book) => balances.get(b.id) ?? 0
  const list = (k: BookKind) => books.filter((b) => b.kind === k)
  const sum = (k: BookKind) => total(list(k), balance)
  const cash = sum('account'),
    assets = sum('asset'),
    cards = sum('card'),
    debt = sum('debt'),
    reserved = sum('goal')
  const positive = books
    .filter((b) => ['asset', 'account'].includes(b.kind) && balance(b) > 0)
    .sort((a, b) => balance(b) - balance(a))
  const gross = total(positive, balance)
  const overdraft = total(list('account'), (b) => Math.max(0, -balance(b)))
  const monthly = moves.filter((t) => monthOf(t.date) === month)
  const stats = flow(monthly)
  const category = new Map<string, { name: string; value: number }>()
  for (const t of monthly.filter((t) => counted(t.kind))) {
    const key = norm(t.category)
    const old = category.get(key) ?? { name: t.category, value: 0 }
    old.value += t.kind === 'refund' ? -t.value : t.value
    category.set(key, old)
  }
  const caps = f.caps
    .filter((c) => c.month === month)
    .map((c) => ({
      ...c,
      used: c.category ? (category.get(norm(c.category))?.value ?? 0) : stats.spent,
    }))
  return {
    cut,
    month,
    balance,
    list,
    cash,
    assets,
    cards,
    debt,
    reserved,
    overdraft,
    positive,
    gross,
    net: cash + assets - cards - debt,
    free: cash - cards - reserved,
    monthly,
    ...stats,
    caps,
    categories: [...category.values()].sort((a, b) => b.value - a.value),
  }
}
export type Snapshot = ReturnType<typeof summary>
// Compras no dia do fechamento entram no próximo ciclo. A primeira data pode ser corrigida no formulário.
export function dueFor(card: Book, d: string) {
  const m = monthOf(d)
  const close = onDay(m, card.closing)
  return onDay(addMonth(m, (d >= close ? 1 : 0) + (card.due <= card.closing ? 1 : 0)), card.due)
}
export function invoices(f: Ledger, card: Book, cut: string) {
  const charges = new Map<string, number>()
  if (card.opening && card.start <= cut) charges.set(card.deadline, card.opening)
  let paid = 0
  for (const t of f.moves) {
    if (t.target !== card.id || t.date > cut) continue
    if (t.kind !== 'credit') {
      paid += t.value
      continue
    }
    for (let n = 0; n < t.parts; n++) {
      const date = n === 0 ? t.first : onDay(addMonth(t.first, n), card.due)
      const amount = Math.floor(t.value / t.parts) + (n < t.value % t.parts ? 1 : 0)
      charges.set(date, (charges.get(date) || 0) + amount)
    }
  }
  const result: { date: string; amount: number; open: number }[] = []
  for (const [date, amount] of [...charges].sort(([a], [b]) => a.localeCompare(b))) {
    const applied = Math.min(paid, amount)
    result.push({ date, amount, open: amount - applied })
    paid -= applied
  }
  return result
}
export function plan(b: Book, balance: number, cut: string) {
  const remaining = b.kind === 'debt' ? balance : Math.max(0, b.limit - balance)
  const n = remaining ? (b.monthly ? Math.ceil(remaining / b.monthly) : null) : 0
  const months = b.deadline ? distance(cut, b.deadline) : 0
  const required = b.deadline && remaining ? Math.ceil(remaining / Math.max(1, months)) : 0
  const eta = n === null || n > 1200 ? '' : addMonth(cut, n)
  const late = !!remaining && !!b.deadline && b.deadline < cut
  return { remaining, n, eta, required, late }
}
export type Notice = {
  tab: 'Orçamento' | 'Contas' | 'Cartões' | 'Dívidas' | 'Metas'
  text: string
  high: boolean
}
export function notices(f: Ledger, s: Snapshot) {
  const out: Notice[] = []
  const limit = (tab: Notice['tab'], name: string, used: number, max: number) => {
    if (used <= 0 || used * 100 < max * f.alert) return
    const info =
      used > max
        ? 'excedido em ' + brl(used - max)
        : used === max
          ? 'limite atingido'
          : percent(used, max) + '% usados · restam ' + brl(max - used)
    out.push({ tab, text: name + ' · ' + info, high: used >= max })
  }
  const deadline = (tab: Notice['tab'], name: string, date: string, amount: number) => {
    if (!amount || !date) return
    const n = Math.round((Date.parse(date) - Date.parse(s.cut)) / 86400000)
    if (n <= 7)
      out.push({
        tab,
        text:
          name +
          ' · ' +
          brl(amount) +
          (n < 0
            ? ' em atraso'
            : n === 0
              ? ' vencem hoje'
              : ' até ' + date.slice(5).split('-').reverse().join('/')),
        high: n <= 0,
      })
  }
  for (const b of s.list('card')) {
    limit('Cartões', b.name, s.balance(b), b.limit)
    const next = invoices(f, b, s.cut).find((x) => x.open)
    if (next) deadline('Cartões', 'Fatura de ' + b.name, next.date, next.open)
  }
  for (const b of s.list('account')) {
    const used = -s.balance(b)
    if (used > 0) {
      if (used * 100 >= b.limit * f.alert)
        limit('Contas', b.name + ' · cheque especial', used, b.limit)
      else
        out.push({
          tab: 'Contas',
          text: b.name + ' · usando ' + brl(used) + ' do cheque especial',
          high: false,
        })
    }
  }
  for (const c of s.caps) limit('Orçamento', c.category || 'Orçamento do mês', c.used, c.value)
  for (const b of s.list('debt')) deadline('Dívidas', b.name, b.deadline, s.balance(b))
  for (const b of s.list('goal'))
    if (plan(b, s.balance(b), s.cut).late)
      out.push({ tab: 'Metas', text: b.name + ' · prazo da meta passou', high: false })
  if (s.free < 0)
    out.push({
      tab: 'Contas',
      text: 'Faltam ' + brl(-s.free) + ' para cobrir cartões e reservas com o saldo das contas.',
      high: true,
    })
  return out.sort((a, b) => Number(b.high) - Number(a.high))
}
