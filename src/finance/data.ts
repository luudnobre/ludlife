import {
  type Book,
  type BookKind,
  type Ledger,
  type Kind,
  type Move,
  type Cap,
  addMonth,
  onDay,
  monthOf,
  emptyLedger,
  dueFor,
} from './ledger'
export type Editor =
  | { type: 'finance'; section: 'books'; value: Book }
  | { type: 'finance'; section: 'caps'; value: Cap }
  | { type: 'finance'; section: 'moves'; value: Move }
  | { type: 'finance'; section: 'rules'; value: number }
export const makeBook = (kind: BookKind, start: string, name = '', opening = 0): Book => ({
  kind,
  start,
  name,
  opening,
  id: crypto.randomUUID(),
  group: '',
  note: '',
  limit: 0,
  closing: 25,
  due: 5,
  deadline: '',
  monthly: 0,
})
export const makeMove = (
  kind: Kind,
  date: string,
  target = '',
  value = 0,
  name = '',
  account = '',
  category = '',
): Move => ({
  id: crypto.randomUUID(),
  kind,
  date,
  target,
  value,
  name,
  account,
  category,
  parts: 1,
  first: '',
  note: '',
})
export const makeCap = (month: string, category = '', value = 0): Cap => ({
  id: crypto.randomUUID(),
  month,
  category,
  value,
})
// Apenas a demonstração em localhost recebe esta carteira.
export function sampleLedger(now: string): Ledger {
  const f = emptyLedger()
  const m = monthOf(now),
    start = addMonth(m, -6) + '-01'
  const bank = makeBook('account', start, 'Conta principal', 185000)
  bank.limit = 100000
  const card = makeBook('card', start, 'Meu cartão')
  card.limit = 180000
  const travel = makeBook('goal', start, 'Viagem à Itália', 300000)
  travel.limit = 1200000
  travel.monthly = 75000
  travel.deadline = addMonth(m, 12) + '-15'
  const savings = makeBook('asset', start, 'Tesouro Selic', 420000)
  savings.group = 'Renda fixa'
  const cash = makeBook('account', start, 'Carteira', 38000)
  const debt = makeBook('debt', start, 'Curso de fotografia', 210000)
  debt.monthly = 15000
  debt.deadline = addMonth(m, 9) + '-10'
  f.books.push(bank, card, travel, savings, cash, debt)
  for (let i = 0; i < 6; i++) {
    const day = onDay(addMonth(m, i - 5), 1)
    f.moves.push(
      makeMove(
        'income',
        day,
        '',
        [490000, 450000, 540000, 470000, 500000, 520000][i],
        'Salário',
        bank.id,
        'Trabalho',
      ),
      makeMove(
        'expense',
        day,
        '',
        [250000, 280000, 210000, 264000, 277000, 151000][i],
        'Aluguel e condomínio',
        bank.id,
        'Casa',
      ),
      makeMove('payment', day, debt.id, 15000, 'Mensalidade', bank.id, 'Educação'),
      makeMove('reserve', day, travel.id, 20000, 'Para a viagem', '', 'Viagens'),
      makeMove(
        'invest',
        day,
        savings.id,
        [30000, 45000, 70000, 55000, 34000, 65000][i],
        'Aporte mensal',
        bank.id,
        'Investimentos',
      ),
    )
  }
  const when = (n: number) => onDay(m, Math.min(+now.slice(-2), n))
  f.moves.push(
    makeMove('expense', when(6), '', 16200, 'Internet', bank.id, 'Casa'),
    makeMove('expense', when(11), '', 32000, 'Feira da semana', bank.id, 'Alimentação'),
    makeMove('expense', when(13), '', 16800, 'Combustível', bank.id, 'Transporte'),
    {
      ...makeMove('credit', when(17), card.id, 89400, 'Passagens aéreas', '', 'Viagens'),
      parts: 3,
      first: dueFor(card, when(17)),
    },
    {
      ...makeMove('credit', when(24), card.id, 18470, 'Jantar de sábado', '', 'Alimentação'),
      first: dueFor(card, when(24)),
    },
  )
  f.caps.push(
    makeCap(m, '', 395000),
    makeCap(m, 'Alimentação', 60000),
    makeCap(m, 'Transporte', 49000),
  )
  return f
}
export function hasData(f: Ledger) {
  return f.books.length + f.moves.length + f.caps.length > 0 || f.alert !== 80
}
