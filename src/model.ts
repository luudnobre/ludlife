import { ledgerSchema, emptyLedger } from './finance/ledger'
import { sampleLedger } from './finance/data'
import { z } from 'zod'

export const AREAS = ['estudos', 'corpo', 'business', 'bank', 'espiritual', 'mental'] as const
export type Area = (typeof AREAS)[number]
export const areaId = z.enum(AREAS)
const names = ['Estudos', 'Corpo', 'Business', 'Bank', 'Espiritual', 'Mental']
const emoji = ['📚', '🏋️‍♀️', '💼', '💳', '🕊️', '🧠']
export const days = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
export const weekdays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
export const months = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
]
const zone = 'America/Recife'
export const today = (now = new Date()) =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
export const hello = () => {
  const h = Number(
    new Intl.DateTimeFormat('pt-BR', { timeZone: zone, hour: '2-digit', hourCycle: 'h23' }).format(
      new Date(),
    ),
  )
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
}
export const dateOf = (d: string) => new Date(d + 'T12:00:00Z')
export const shift = (d: string, n: number) =>
  new Date(+dateOf(d) + 86400000 * n).toISOString().slice(0, 10)
export const fmt = (d: string, options: Intl.DateTimeFormatOptions = { dateStyle: 'long' }) =>
  dateOf(d).toLocaleDateString('pt-BR', { ...options, timeZone: 'UTC' })
export const short = (d: string) =>
  fmt(d, { day: '2-digit', month: 'short' }).replace(' de ', ' ').replace('.', '')
export const startWeek = (d: string) => shift(d, -dateOf(d).getUTCDay())
export const money = (n: number) =>
  n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const uid = () => crypto.randomUUID()
export const palette = { plum: 'Ameixa', wine: 'Bordô', lilac: 'Violeta', moss: 'Bosque' }
export const allDays = [0, 1, 2, 3, 4, 5, 6]
const date = z.iso.date().refine((d) => d >= '1900-01-01' && d <= '2200-12-31')
const optDate = z.union([date, z.literal('')])
const id = z.uuid()
const title = z.string().trim().min(1).max(120)
const text = z.string().max(6000)
const photo = z.union([id, z.enum(['idea-0', 'idea-1', 'idea-2', ''])])
const areaSchema = z.object({
  name: z.string().trim().min(1).max(25),
  icon: z.string().trim().min(1).max(12),
})
const taskSchema = z
  .object({
    id,
    name: title,
    days: z.array(z.int().min(0).max(6)).min(1).max(7),
    start: date,
    end: optDate,
    xp: z.int().min(1).max(100),
  })
  .refine((t) => !t.end || t.end >= t.start)
const goalSchema = z.object({
  id,
  title,
  area: areaId,
  notes: text,
  tasks: z.array(taskSchema).min(1).max(60),
  archived: z.boolean(),
})
const wishSchema = z.object({
  id,
  title,
  kind: z.enum(['Fazer', 'Comprar']),
  why: text,
  notes: text,
  photo,
  date: optDate,
  price: z.number().min(0).max(1e11),
  priority: z.enum(['Alta', 'Média', 'Baixa']),
  progress: z.int().min(0).max(100),
  pin: z.boolean(),
  archived: z.boolean(),
})
const visionSchema = z.object({
  id,
  title,
  areas: z.array(areaId).min(1).max(6),
  why: text,
  date: optDate,
  before: photo,
  after: photo,
})
const noteSchema = z.object({ id, title, notes: text })
const prefs = z.object({
  name: z.string().trim().min(1).max(30),
  palette: z.enum(['plum', 'wine', 'lilac', 'moss']),
  dark: z.boolean(),
  brightness: z.int().min(85).max(110),
  glow: z.int().min(0).max(100),
  pulse: z.boolean(),
  motion: z.boolean(),
  look: z.int().min(0).max(8),
  auto: z.boolean(),
  sky: z.int().min(0).max(3),
  font: z.int().min(95).max(125),
})
export const schema = z
  .object({
    format: z.literal(1),
    finance: ledgerSchema.default(emptyLedger),
    profile: prefs,
    areas: z.record(areaId, areaSchema),
    goals: z.array(goalSchema).max(500),
    notes: z.array(noteSchema).max(2000),
    wishes: z.array(wishSchema).max(800),
    visions: z.array(visionSchema).max(800),
    logs: z.record(id, z.array(date).max(20000)),
    example: z.boolean(),
  })
  .superRefine((s, ctx) => {
    const tasks = s.goals.flatMap((g) => g.tasks)
    const current = today()
    const valid = new Set(tasks.map((t) => t.id))
    const ids = [...s.goals, ...tasks, ...s.notes, ...s.wishes, ...s.visions].map((r) => r.id)
    if (new Set(ids).size !== ids.length)
      ctx.addIssue({ code: 'custom', message: 'Há itens repetidos.' })
    for (const [k, ds] of Object.entries(s.logs))
      if (!valid.has(k) || ds.length !== new Set(ds).size || ds.some((d) => d > current))
        ctx.addIssue({ code: 'custom', message: 'Confira as datas dos registros.' })
  })
export type Life = z.infer<typeof schema>
export type Goal = z.infer<typeof goalSchema>
export type Task = z.infer<typeof taskSchema>
export type Wish = z.infer<typeof wishSchema>
export type Vision = z.infer<typeof visionSchema>
export type Note = z.infer<typeof noteSchema>
export const blank = (name = 'Lud'): Life => ({
  format: 1,
  finance: emptyLedger(),
  profile: {
    name,
    palette: 'plum',
    dark: false,
    brightness: 100,
    glow: 0,
    pulse: false,
    motion: true,
    look: 0,
    auto: true,
    sky: 0,
    font: 100,
  },
  areas: Object.fromEntries(
    AREAS.map((a, i) => [a, { name: names[i], icon: emoji[i] }]),
  ) as Life['areas'],
  goals: [],
  notes: [],
  wishes: [],
  visions: [],
  logs: {},
  example: false,
})
export const newTask = (start: string, name = '', xp = 10): Task => ({
  id: uid(),
  name,
  days: allDays,
  start,
  end: '',
  xp,
})
export function newGoal(area: Area, start: string, title = '', task = '', xp = 10): Goal {
  return { id: uid(), area, title, notes: '', archived: false, tasks: [newTask(start, task, xp)] }
}
export const done = (s: Life, id: string, d: string) => s.logs[id]?.includes(d) ?? false
export function due(g: Goal, t: Task, d: string) {
  return (
    !g.archived && t.start <= d && (!t.end || d <= t.end) && t.days.includes(dateOf(d).getUTCDay())
  )
}
export function checklist(s: Life, d: string) {
  return s.goals.flatMap((g) =>
    g.tasks
      .filter((t) => due(g, t, d) || done(s, t.id, d))
      .map((t) => ({ g, t, checked: done(s, t.id, d) })),
  )
}
export function toggle(s: Life, g: Goal, t: Task, d: string, now = today()) {
  if (d > now) throw Error('Ainda não chegou esse dia.')
  const ds = s.logs[t.id] ?? []
  if (ds.includes(d)) {
    s.logs[t.id] = ds.filter((x) => x !== d)
  } else if (due(g, t, d)) s.logs[t.id] = [...ds, d]
  else throw Error('Ação fora da programação.')
}
export function removeGoal(s: Life, g: Goal) {
  s.goals = s.goals.filter((x) => x.id !== g.id)
  for (const t of g.tasks) delete s.logs[t.id]
}
export const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0)
export const numbers = (n: number) => Array.from({ length: n }, (_, i) => i)
export function stats(s: Life, now = today()) {
  const daily: Record<string, number> = {}
  const xp = Object.fromEntries(AREAS.map((a) => [a, 0])) as Record<Area, number>
  const entries: { area: Area; date: string; xp: number }[] = []
  for (const g of s.goals)
    for (const t of g.tasks)
      for (const d of s.logs[t.id] ?? []) {
        daily[d] = (daily[d] || 0) + t.xp
        xp[g.area] += t.xp
        entries.push({ area: g.area, date: d, xp: t.xp })
      }
  let streak = 0
  for (let d = daily[now] ? now : shift(now, -1); daily[d]; d = shift(d, -1)) streak++
  const total = sum(Object.values(xp))
  return { daily, xp, entries, streak, total, level: 1 + Math.floor(total / 250) }
}
export type Stats = ReturnType<typeof stats>
export function suggestions(start: string) {
  const goals = [
    newGoal('estudos', start, 'Conversar em inglês', 'Ouvir um podcast em inglês por 15 min', 15),
    newGoal('corpo', start, 'Ganhar força', 'Fazer o treino do dia', 25),
    newGoal('business', start, 'Criar meu portfólio', 'Avançar 20 min no meu projeto', 20),
    newGoal('bank', start, 'Organizar minhas finanças', 'Revisar os gastos da semana', 15),
    newGoal('espiritual', start, 'Cultivar minha fé', 'Fazer meu devocional', 10),
    newGoal('mental', start, 'Ter tempo para mim', 'Escrever no diário por 5 min', 10),
  ]
  goals[1].tasks[0].days = [1, 3, 5]
  goals[2].tasks[0].days = [2, 4]
  goals[3].tasks[0].days = [0]
  return goals
}
export function demo(now = today()): Life {
  const s = blank()
  s.example = true
  s.finance = sampleLedger(now)
  const start = shift(now, -215)
  s.goals = [
    newGoal('estudos', start, 'Inglês fluente', 'Estudar inglês por 30 min', 20),
    newGoal('corpo', start, 'Ganhar força', 'Treino de musculação', 30),
    newGoal('espiritual', start, 'Cultivar a fé', 'Fazer meu devocional', 15),
    newGoal('mental', start, 'Ter tempo para mim', 'Ler 10 páginas', 10),
    newGoal('business', start, 'Portfólio criativo', 'Avançar no meu projeto', 25),
    newGoal('bank', start, 'Reserva de viagem', 'Revisar gastos da semana', 15),
  ]
  s.goals[5].tasks[0].days = [(dateOf(now).getUTCDay() + 1) % 7]
  s.goals.forEach((g, i) => {
    const t = g.tasks[0]
    s.logs[t.id] = numbers(216)
      .filter((j) => {
        const d = shift(now, -j)
        return (
          due(g, t, d) &&
          (j === 0
            ? i < 2
            : j === 6
              ? false
              : j < 6
                ? i < 3
                : Math.sin(j * 19 + i * 71) > 0.06 + j / 470 && j % 5 !== 1)
        )
      })
      .map((j) => shift(now, -j))
  })
  s.visions = [
    {
      id: uid(),
      title: 'Conhecer a costa italiana',
      areas: ['bank', 'mental'],
      why: 'Guardar uma semana inteira para explorar e descansar.',
      date: shift(now, 227),
      before: 'idea-0',
      after: '',
    },
    {
      id: uid(),
      title: 'Estudar com intenção',
      areas: ['estudos'],
      why: 'Ter tranquilidade para ler e criar.',
      date: '',
      before: 'idea-1',
      after: '',
    },
    {
      id: uid(),
      title: 'Domingo na feira de flores',
      areas: ['mental'],
      why: 'Encher minha casa de cor.',
      date: '',
      before: 'idea-2',
      after: '',
    },
  ]
  s.wishes = [
    {
      id: uid(),
      title: 'Viagem à Itália',
      photo: 'idea-0',
      kind: 'Fazer',
      price: 12000,
      date: shift(now, 227),
      priority: 'Alta',
      progress: 35,
      pin: true,
      archived: false,
      why: 'Viajar com calma.',
      notes: 'Pesquisar passagens.',
    },
  ]
  return s
}
