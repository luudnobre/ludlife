import { kinds, numText, type Ledger, type Move } from './ledger'

// Delimitador e decimais para Excel/LibreOffice configurados em pt-BR.
export function csv(f: Ledger, rows: Move[], today: string) {
  const names = new Map(f.books.map((b) => [b.id, b.name]))
  function quote(value: string) {
    const safe = /^[\s\u0000-\u001f\uFEFF]*[=+@\-＝＋－＠]/u.test(value) ? "'" + value : value
    return '"' + safe.replace(/"/g, '""') + '"'
  }
  const data = [
    [
      'Data',
      'Situação',
      'Tipo',
      'Descrição',
      'Valor (R$)',
      'Categoria',
      'Conta',
      'Vínculo',
      'Parcelas',
      'Primeiro vencimento',
      'Observações',
    ],
    ...rows.map((t) => [
      t.date,
      t.date > today ? 'Previsto' : 'Registrado',
      kinds[t.kind],
      t.name,
      numText(t.value),
      t.category,
      names.get(t.account) || '',
      names.get(t.target) || '',
      t.kind === 'credit' ? String(t.parts) : '',
      t.first,
      t.note,
    ]),
  ]
  return '\ufeff' + data.map((line) => line.map(quote).join(';')).join('\r\n') + '\r\n'
}
export function downloadCsv(f: Ledger, rows: Move[], month: string, today: string) {
  const url = URL.createObjectURL(
    new Blob([csv(f, rows, today)], { type: 'text/csv;charset=utf-8' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = 'Lud-Life-Financas-' + month + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
