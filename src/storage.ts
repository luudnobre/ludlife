import { createClient } from '@supabase/supabase-js'
import { get, set, del, update } from 'idb-keyval'
import { type Life, blank, demo, schema, uid, today } from './model'
const url = import.meta.env.VITE_SUPABASE_URL,
  key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
export const api = url && key ? createClient(url, key) : null
export const allowedLocal = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
const bucket = 'lud-fotos-v1'
const dbkey = 'lud-v1'
export const conflict =
  'Você fez alterações em outra aba ou dispositivo. Recarregue antes de continuar.'
export type Row = { data: Life; revision: number }
function valid(row: Row) {
  const parsed = schema.safeParse(row.data)
  if (!parsed.success)
    throw Error('Não reconheci os dados salvos. A versão existente foi preservada.')
  return { data: parsed.data, revision: row.revision }
}
export async function read(user: string): Promise<Row> {
  if (!api) {
    if (!allowedLocal) throw Error('Configure o Supabase na Vercel e publique de novo.')
    await update(dbkey, (v) => v ?? { data: demo(), revision: 1 })
    return valid((await get(dbkey)) as Row)
  }
  const r = await api.from('lud_diaries').select('revision,data').eq('user_id', user).maybeSingle()
  if (r.error)
    throw Error(
      'Não consegui abrir o diário. Confira a internet e a instalação do SQL no projeto correto.',
    )
  if (r.data) return valid(r.data)
  const first = await api
    .from('lud_diaries')
    .insert({ user_id: user, data: blank() })
    .select('revision,data')
    .single()
  if (first.error?.code === '23505') return read(user)
  if (first.error)
    throw Error('Não consegui iniciar seu diário. Confira as políticas e a instalação do SQL.')
  return valid(first.data)
}
export async function save(user: string, row: Row, draft: Life) {
  const next = valid({ revision: row.revision + 1, data: draft })
  if (!api) {
    let stale = false
    await update<Row>(dbkey, (old) => {
      if (old?.revision !== row.revision) {
        stale = true
        return old!
      }
      return next
    })
    if (stale) throw Error(conflict)
  } else {
    const r = await api
      .from('lud_diaries')
      .update(next)
      .eq('user_id', user)
      .eq('revision', row.revision)
      .select('revision')
      .maybeSingle()
    if (r.error?.code === '23514')
      throw Error(
        'O banco recusou os dados. Confira os campos e o limite de 5 MB do diário. Faça um backup antes de reduzir o histórico.',
      )
    if (r.error)
      throw Error(
        'Não foi possível confirmar a gravação. Confira a conexão e recarregue para verificar o que ficou salvo.',
      )
    if (!r.data) throw Error(conflict)
  }
  return next
}
export function photos(s: Life) {
  return new Set(
    [...s.wishes.map((x) => x.photo), ...s.visions.flatMap((x) => [x.before, x.after])].filter(
      (x) => x && !x.startsWith('idea-'),
    ),
  )
}
export async function getPhoto(user: string, id: string): Promise<Blob> {
  if (!api) {
    const b = await get('photo:' + id)
    if (!b) throw Error('Foto indisponível.')
    return b
  }
  const r = await api.storage.from(bucket).download(user + '/' + id + '.jpg')
  if (r.error) throw Error('Não consegui acessar uma das fotos.')
  return r.data
}
async function put(user: string, id: string, b: Blob) {
  if (!api) return set('photo:' + id, b)
  const r = await api.storage
    .from(bucket)
    .upload(user + '/' + id + '.jpg', b, { contentType: 'image/jpeg' })
  if (r.error)
    throw Error('Falha ao enviar a foto. Confira o bucket privado lud-fotos-v1 e sua conexão.')
}
async function clean(user: string, ids: string[]) {
  if (!ids.length) return
  if (!api) return Promise.all(ids.map((id) => del('photo:' + id)))
  for (let i = 0; i < ids.length; i += 100) {
    const r = await api.storage
      .from(bucket)
      .remove(ids.slice(i, i + 100).map((id) => user + '/' + id + '.jpg'))
    if (r.error) throw Error('Não foi possível apagar arquivos antigos.')
  }
}
export type Uploads = Record<string, Blob>
// IDs de foto nunca são reutilizados. Grava primeiro as novas fotos e só remove
// as antigas depois da confirmação da revisão do diário.
export async function commit(user: string, row: Row, draft: Life, files: Uploads) {
  const next = photos(draft),
    previous = photos(row.data)
  const uploaded: string[] = []
  try {
    for (const id of next)
      if (!previous.has(id)) {
        if (!files[id]) throw Error('Foto ausente. Selecione novamente.')
        await put(user, id, files[id])
        uploaded.push(id)
      }
  } catch (error) {
    await clean(user, uploaded).catch(() => {})
    throw error
  }
  let result: Row
  try {
    result = await save(user, row, draft)
  } catch (e) {
    // Uma falha de rede pode ser resposta perdida de uma gravação bem-sucedida.
    if ((e as Error).message === conflict) await clean(user, uploaded).catch(() => {})
    throw e
  }
  const warning = await clean(
    user,
    [...previous].filter((id) => !next.has(id)),
  ).then(
    () => false,
    () => true,
  )
  return { result, warning }
}
export async function compress(file: Blob) {
  if (
    !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
    file.size > 20 * 1024 * 1024
  )
    throw Error('Use JPG, PNG ou WebP de até 20 MB.')
  const bitmap = await createImageBitmap(file).catch(() => {
    throw Error('Não consegui ler a imagem. Tente outro arquivo.')
  })
  const canvas = document.createElement('canvas'),
    scale = Math.min(1, 1560 / Math.max(bitmap.width, bitmap.height))
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob && blob.size <= 3145728 ? resolve(blob) : reject(Error('Escolha uma foto menor.')),
      'image/jpeg',
      0.85,
    ),
  )
}
function encode(blob: Blob) {
  return new Promise<string>((ok, bad) => {
    const r = new FileReader()
    r.onload = () => ok(String(r.result))
    r.onerror = () => bad(Error('Falha ao ler imagem.'))
    r.readAsDataURL(blob)
  })
}
export async function backup(user: string, data: Life) {
  const files: Record<string, string> = {}
  for (const key of photos(data)) files[key] = await encode(await getPhoto(user, key))
  const href = URL.createObjectURL(
    new Blob([JSON.stringify({ data, files })], { type: 'application/json' }),
  )
  const a = document.createElement('a')
  a.href = href
  a.download = 'Lud-Life-' + today() + '.backup.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(href), 30000)
}
export async function restore(file: File) {
  const payload = JSON.parse(await file.text())
  const s = schema.parse(payload.data)
  const files: Uploads = {},
    mapping = new Map<string, string>()
  for (const old of photos(s)) {
    const url = payload.files[old]
    if (
      typeof url !== 'string' ||
      !/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(url) ||
      url.length > 4300000
    )
      throw Error('Foto inválida.')
    const b = new Blob([Uint8Array.from(atob(url.split(',')[1]), (s) => s.charCodeAt(0))], {
      type: 'image/jpeg',
    })
    const key = uid()
    mapping.set(old, key)
    files[key] = await compress(b)
  }
  for (const w of s.wishes) w.photo = mapping.get(w.photo) ?? w.photo
  for (const v of s.visions) {
    v.before = mapping.get(v.before) ?? v.before
    v.after = mapping.get(v.after) ?? v.after
  }
  return { data: s, files }
}
