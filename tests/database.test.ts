import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { demo, today } from '../src/model.ts'

test('SQL em PostgreSQL local com auth e storage simulados: RLS, fotos, concorrência e integridade', async () => {
  const db = new PGlite()
  const a = crypto.randomUUID(),
    b = crypto.randomUUID()
  const setup = readFileSync(new URL('../supabase/01_instalar.sql', import.meta.url), 'utf8')
  await db.exec(`
 create role anon; create role authenticated;
 create schema auth;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$ select current_setting('lud.uid')::uuid $$;
 insert into auth.users values ('${a}'),('${b}');
 create schema storage;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(bucket_id text,name text);
 create function storage.foldername(text) returns text[] language sql immutable as $$select string_to_array($1,'/')$$;
 alter table storage.objects enable row level security;
 grant usage on schema auth,storage to authenticated,anon;
 grant all on storage.objects to authenticated,anon;
 `)
  await db.exec(setup)
  await db.exec(setup)
  await db.exec(`set role authenticated;set lud.uid='${a}'`)
  const s = demo()
  const insert = (u: string, data: unknown) =>
    db.query('insert into public.lud_diaries(user_id,data) values ($1,$2::jsonb)', [
      u,
      JSON.stringify(data),
    ])
  const { finance, ...old } = s
  await insert(a, old)
  await assert.rejects(insert(b, s), /row-level security/)
  const write = (user: string) =>
    db.query("insert into storage.objects values ('lud-fotos-v1',$1)", [
      user + '/' + crypto.randomUUID() + '.jpg',
    ])
  await write(a)
  await assert.rejects(write(b), /row-level security/)
  const edit = (data: unknown) =>
    db.query(
      'update public.lud_diaries set data=$1::jsonb,revision=2 where revision=1 returning revision',
      [JSON.stringify(data)],
    )
  const invalid = structuredClone(s)
  invalid.logs[s.goals[0].tasks[0].id].push(today())
  await assert.rejects(edit(invalid), /check constraint/)
  assert.equal((await edit(s)).rows.length, 1)
  assert.equal((await edit(s)).rows.length, 0)
  const saved = (await db.query<{ data: typeof s }>('select data from public.lud_diaries')).rows[0]
    .data
  assert.deepEqual(saved.finance, finance)
  assert.deepEqual(saved.goals, old.goals)
  assert.deepEqual(saved.logs, old.logs)
  await db.exec(`set lud.uid='${b}'`)
  assert.equal((await db.query('select * from public.lud_diaries')).rows.length, 0)
  assert.equal((await db.query('select * from storage.objects')).rows.length, 0)
  assert.equal((await db.query('delete from storage.objects returning name')).rows.length, 0)
  assert.equal(
    (await db.query('update public.lud_diaries set revision=3 returning revision')).rows.length,
    0,
  )
  await insert(b, s)
  await db.exec('set role anon')
  await assert.rejects(db.query('select * from public.lud_diaries'), /permission denied/)
  assert.equal((await db.query('select * from storage.objects')).rows.length, 0)
  await db.close()
})
