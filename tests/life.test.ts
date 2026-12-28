import test from 'node:test'
import assert from 'node:assert/strict'
import {
  blank,
  demo,
  schema,
  today,
  newGoal,
  stats,
  toggle,
  removeGoal,
  checklist,
  shift,
} from '../src/model.ts'

test('a virada de data respeita Recife e o ano bissexto', () => {
  assert.equal(today(new Date('2027-01-01T02:59:59Z')), '2026-12-31')
  assert.equal(today(new Date('2027-01-01T03:00:00Z')), '2027-01-01')
  assert.equal(shift('2028-02-28', 1), '2028-02-29')
})
test('o exemplo separado e o diário em branco passam na validação', () => {
  const s = demo()
  assert.equal(schema.parse(s).example, true)
  assert.equal(stats(s).daily[today()], 50)
  assert.equal(stats(blank()).total, 0)
})
test('frequência, data de fim, desfazer, recalcular, arquivar e excluir', () => {
  const s = blank(),
    d = '2025-01-01',
    g = newGoal('estudos', d, 'Idiomas', 'Inglês', 10),
    t = g.tasks[0]
  s.goals.push(g)
  t.days = [3]
  t.end = '2025-01-08'
  assert.equal(checklist(s, '2024-12-25').length, 0)
  assert.equal(checklist(s, d).length, 1)
  assert.equal(checklist(s, '2025-01-02').length, 0)
  assert.equal(checklist(s, '2025-01-08').length, 1)
  assert.equal(checklist(s, '2025-01-15').length, 0)
  assert.throws(() => toggle(s, g, t, '2025-01-08', d))
  toggle(s, g, t, d, d)
  assert.equal(stats(s).xp.estudos, 10)
  t.xp = 25
  assert.equal(stats(s).daily[d], 25)
  s.logs[t.id].push(d)
  assert.equal(schema.safeParse(s).success, false)
  s.logs[t.id].pop()
  toggle(s, g, t, d, d)
  assert.equal(stats(s).total, 0)
  toggle(s, g, t, d, d)
  g.archived = true
  assert.equal(checklist(s, '2025-01-08').length, 0)
  assert.equal(stats(s).total, 25)
  removeGoal(s, g)
  assert.equal(stats(s).total, 0)
  assert.deepEqual(s.logs, {})
})
test('sugestões de rotina começam sem pontos, respeitam os dias e não trazem dados de exemplo', async () => {
  const { suggestions } = await import('../src/model.ts')
  const s = blank()
  s.goals = suggestions('2027-01-01')
  assert.equal(schema.parse(s).example, false)
  assert.equal(new Set(s.goals.map((g) => g.area)).size, 6)
  assert.equal(stats(s).total, 0)
  assert.equal(checklist(s, '2026-12-31').length, 0)
  assert.equal(
    checklist(s, '2027-01-03').some((x) => x.g.area === 'bank'),
    true,
  )
  assert.equal(
    checklist(s, '2027-01-04').some((x) => x.g.area === 'bank'),
    false,
  )
})
