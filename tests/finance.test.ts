import test from 'node:test'
import assert from 'node:assert/strict'
import { blank, demo, schema } from '../src/model.ts'
import { makeMove, makeBook, makeCap } from '../src/finance/data.ts'
import {
  summary,
  brl,
  addMonth,
  dueFor,
  monthOf,
  emptyLedger,
  ensure,
  invoices,
  cents,
  plan,
  notices,
  flow,
  ledgerSchema,
} from '../src/finance/ledger.ts'

const d = '2026-12-01'
function account() {
  const f = emptyLedger()
  const a = makeBook('account', d, 'Principal', 100000)
  a.limit = 20000
  const c = makeBook('card', d, 'Cartão')
  c.limit = 35000
  f.books.push(a, c)
  return { f, a, c }
}
test('dados anteriores e cópias válidas abrem sem exemplos ou perda de histórico', () => {
  const { finance, ...old } = demo()
  const migrated = schema.parse(old)
  assert.deepEqual(migrated.finance, emptyLedger())
  migrated.finance = finance
  assert.deepEqual(schema.parse(JSON.parse(JSON.stringify(migrated))), { ...old, finance })
  assert.deepEqual(blank().finance, emptyLedger())
  assert.equal(schema.safeParse({ ...old, finance: { unexpected: true } }).success, false)
})
test('valores brasileiros são inteiros e entradas ambíguas inválidas são recusadas', () => {
  for (const [value, expected] of Object.entries({
    'R$ 1.290,51': 129051,
    '1.234.567,89': 123456789,
    '1.234': 123400,
    '0,01': 1,
    '.25': 25,
    '1,9': 190,
    '4192.57': 419257,
    '-1.000,01': -100001,
  }))
    assert.equal(cents(value, true), expected)
  for (const value of ['1 2', '1e5', '1,000.50', '1.00.1', '-10', '1,234', 'a', '1000000000000'])
    assert.throws(() => cents(value))
  assert.equal(cents(brl(12344)), 12344)
})
test('parcelas atravessam a virada do ano, usam o valor cheio e preservam os centavos', () => {
  const { f, a, c } = account()
  const credit = makeMove('credit', d, c.id, 30001, 'Feira', '', 'Casa')
  credit.first = dueFor(c, d)
  credit.parts = 3
  f.moves.push(credit)
  ensure(f)
  assert.equal(dueFor(c, '2026-12-24'), '2027-01-05')
  assert.equal(dueFor(c, '2026-12-25'), '2027-02-05')
  assert.equal(dueFor({ ...c, closing: 5, due: 15 }, d), '2026-12-15')
  const dec = summary(f, d)
  assert.deepEqual(
    [dec.free, dec.cash, dec.cards, dec.spent, dec.net],
    [69999, 100000, 30001, 30001, 69999],
  )
  assert.deepEqual(
    invoices(f, c, d).map((i) => [i.date, i.open]),
    [
      ['2027-01-05', 10001],
      ['2027-02-05', 10000],
      ['2027-03-05', 10000],
    ],
  )
  f.moves.push(makeMove('bill', '2027-01-05', c.id, 10001, 'Fatura', a.id, 'Cartão'))
  ensure(f)
  const jan = summary(f, '2027-01-05')
  assert.deepEqual(
    [jan.free, jan.cash, jan.cards, jan.spent, jan.net, jan.result],
    [69999, 89999, 20000, 0, 69999, 0],
  )
  assert.equal(summary(f, d).cards, 30001)
  f.moves.push(makeMove('refund', '2027-01-14', c.id, 5000, 'Cancelamento', '', 'Casa'))
  assert.deepEqual(
    invoices(f, c, '2027-01-16').map((i) => i.open),
    [0, 5000, 10000],
  )
  assert.equal(summary(f, '2027-01-16').free, 74999)
  f.moves.splice(0, 1)
  assert.throws(() => ensure(f), /Saldo insuficiente/)
})
test('datas no fim do mês com dia 31, ano bissexto e pagamento parcial', () => {
  const { f, a, c } = account()
  c.closing = 20
  c.due = 31
  const t = makeMove('credit', '2028-01-02', c.id, 8000, 'Passagens', '', 'Viagens')
  t.parts = 3
  t.first = dueFor(c, t.date)
  f.moves.push(t, makeMove('bill', '2028-01-31', c.id, 1200, 'Fatura', a.id, 'Cartão'))
  ensure(f)
  assert.deepEqual(
    invoices(f, c, '2028-01-31').map((i) => [i.date, i.open]),
    [
      ['2028-01-31', 1467],
      ['2028-02-29', 2667],
      ['2028-03-31', 2666],
    ],
  )
  assert.equal(addMonth('2027-01', -1), '2026-12')
})
test('próximo do limite, excesso, orçamento, cheque especial e avisos de vencimento', () => {
  const { f, c, a } = account()
  c.opening = 28500
  c.deadline = '2026-12-05'
  f.caps.push(makeCap(monthOf(d), 'Casa', 100000), makeCap(monthOf(d), '', 99000))
  f.moves.push(makeMove('expense', d, '', 121000, 'Aluguel', a.id, 'casa'))
  ensure(f)
  const s = summary(f, d)
  assert.equal(s.overdraft, 21000)
  assert.equal(s.net, s.gross - s.overdraft - s.debt - s.cards)
  assert.deepEqual(
    s.caps.map((c) => c.used),
    [121000, 121000],
  )
  const ns = notices(f, s)
  assert.equal(ns.filter((n) => n.tab === 'Orçamento' && n.high).length, 2)
  assert.ok(ns.find((n) => n.tab === 'Contas' && n.text.includes('excedido')))
  assert.equal(ns.filter((n) => n.tab === 'Cartões').length, 2)
  f.alert = 95
  assert.equal(notices(f, s).filter((n) => n.tab === 'Cartões').length, 1)
  c.limit = 22000
  assert.ok(notices(f, s).some((n) => n.tab === 'Cartões' && n.high))
  assert.equal(summary(f, '2027-01-01').caps.length, 0)
  f.caps.push(makeCap(monthOf(d), 'CASA', 20000))
  assert.throws(() => ensure(f), /já existe/)
})
test('transferências, metas e aportes mantêm patrimônio, valorização e perda o alteram', () => {
  const { f, a } = account()
  const b = makeBook('account', d, 'Carteira')
  const g = makeBook('goal', d, 'Sonho')
  const fund = makeBook('asset', d, 'Fundo')
  g.limit = 120000
  g.monthly = 20000
  g.deadline = '2027-04-06'
  f.books.push(b, g, fund)
  f.moves.push(
    makeMove('transfer', d, b.id, 2200, 'Pix', a.id, 'Conta'),
    makeMove('invest', d, fund.id, 15000, 'Aplicação', a.id, 'Fundo'),
    makeMove('reserve', d, g.id, 20000, 'Sonho', '', 'Metas'),
  )
  ensure(f)
  let s = summary(f, d)
  assert.deepEqual(
    [s.net, s.cash, s.free, s.invested, s.spent, s.result],
    [100000, 85000, 65000, 15000, 0, -35000],
  )
  assert.deepEqual(plan(g, s.balance(g), d), {
    eta: '2027-05',
    required: 25000,
    late: false,
    n: 5,
    remaining: 100000,
  })
  f.moves.push(
    makeMove('gain', d, fund.id, 1200, 'Rendeu', '', 'Fundo'),
    makeMove('loss', d, fund.id, 200, 'Caiu', '', 'Fundo'),
    makeMove('redeem', d, fund.id, 4000, 'Resgate', a.id, 'Fundo'),
    makeMove('release', d, g.id, 3000, 'Volta', '', 'Metas'),
  )
  ensure(f)
  s = summary(f, d)
  assert.deepEqual(
    [s.net, s.free, s.assets, s.variation, s.reserved, s.income],
    [101000, 72000, 12000, 1000, 17000, 0],
  )
  assert.equal(plan({ ...g, monthly: 0 }, 0, d).n, null)
  assert.equal(plan(g, g.limit, d).n, 0)
  assert.equal(plan(g, 0, '2027-04-07').late, true)
})
test('empréstimo não infla renda e amortização sai da conta reduzindo a dívida', () => {
  const { f, a } = account()
  const b = makeBook('debt', d, 'Crédito')
  f.books.push(b)
  f.moves.push(
    makeMove('borrow', d, b.id, 23000, 'Empréstimo', a.id, 'Dívidas'),
    makeMove('payment', d, b.id, 15000, 'Parcela', a.id, 'Dívidas'),
  )
  ensure(f)
  const s = summary(f, d)
  assert.deepEqual([s.income, s.spent, s.cash, s.debt, s.net], [0, 15000, 108000, 8000, 100000])
  assert.equal(flow(f.moves).result, 8000)
  f.moves[1].value = 25000
  assert.throws(() => ensure(f), /Saldo insuficiente/)
})
test('validação de lançamentos sem conta, vínculos e datas inválidas', () => {
  const { f, a, c } = account()
  const t = makeMove('expense', d, '', 1000, 'Café', a.id, 'Casa')
  f.moves.push(t)
  ensure(f)
  t.account = c.id
  assert.equal(ledgerSchema.safeParse(f).success, false)
  t.account = a.id
  t.date = '2026-11-21'
  assert.throws(() => ensure(f), /anterior/)
  t.date = d
  t.kind = 'transfer'
  t.target = a.id
  assert.throws(() => ensure(f), /diferentes/)
  f.books = []
  assert.throws(() => ensure(f))
})
test('CSV para planilha usa centavos, escapa aspas e neutraliza fórmulas em texto', async () => {
  const { csv } = await import('../src/finance/export.ts')
  const { a, f } = account()
  const item = makeMove('expense', d, '', 1501, '=1+1', a.id, 'Compras')
  item.note = 'Um "teste"; outra linha'
  const result = csv(f, [item], d)
  assert.ok(result.includes('"\'=1+1";"15,01"'))
  assert.ok(result.includes('"Um ""teste""; outra linha"'))
})
