-- Lud Life 27’s. Execute inteiro no SQL Editor do projeto escolhido.
-- Não apaga tabelas nem reinicializa contas. Pode ser executado novamente.
begin;
create or replace function public.lud_valid(p jsonb)
returns boolean language plpgsql stable
set search_path = '' as $check$
declare
  g jsonb; t jsonb; k text; dates jsonb; ids text[]:='{}'; n integer;
begin
  if jsonb_typeof(p) is distinct from 'object'
    or not (p ?& array['format','profile','areas','goals','logs','visions','wishes','notes','example'])
    or (p->>'format') is distinct from '1' or octet_length(p::text)>5000000
    or jsonb_typeof(p->'profile') is distinct from 'object'
    or coalesce(length(trim(p->'profile'->>'name')),0) not between 1 and 30
    or jsonb_typeof(p->'areas') is distinct from 'object'
    or not ((p->'areas') ?& array['estudos','corpo','business','bank','espiritual','mental'])
    or jsonb_typeof(p->'logs') is distinct from 'object'
    or jsonb_typeof(p->'goals') is distinct from 'array' or jsonb_array_length(p->'goals')>500
    or jsonb_typeof(p->'notes') is distinct from 'array' or jsonb_array_length(p->'notes')>2000
    or jsonb_typeof(p->'wishes') is distinct from 'array' or jsonb_array_length(p->'wishes')>800
    or jsonb_typeof(p->'visions') is distinct from 'array' or jsonb_array_length(p->'visions')>800
    then return false; end if;
  for g in select value from jsonb_array_elements(p->'goals') loop
    if coalesce(g->>'area','') not in ('estudos','corpo','business','bank','espiritual','mental')
      or coalesce(length(trim(g->>'title')),0) not between 1 and 120
      or coalesce(jsonb_array_length(g->'tasks'),0) not between 1 and 60 then return false; end if;
    for t in select value from jsonb_array_elements(g->'tasks') loop
      k:=t->>'id';
      if k is null or k::uuid::text<>k or k=any(ids) or coalesce(length(trim(t->>'name')),0) not between 1 and 120
       or coalesce((t->>'xp')::int,0) not between 1 and 100
       or coalesce(jsonb_array_length(t->'days'),0) not between 1 and 7
       or not ((t->'days') <@ '[0,1,2,3,4,5,6]'::jsonb)
       or (t->>'start')::date is null or nullif(t->>'end','')::date<(t->>'start')::date
       then return false; end if;
      ids:=array_append(ids,k);
    end loop;
  end loop;
  for k,dates in select key,value from jsonb_each(p->'logs') loop
    if not k=any(ids) or jsonb_array_length(dates)>20000 then return false; end if;
    select count(distinct value::date) into n from jsonb_array_elements_text(dates)
      where value ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' and value::date<=(now() at time zone 'America/Recife')::date;
    if n<>jsonb_array_length(dates) then return false; end if;
  end loop;
  return true;
exception when others then return false;
end $check$;

revoke execute on function public.lud_valid(jsonb) from public, anon;
grant execute on function public.lud_valid(jsonb) to authenticated;

create table if not exists public.lud_diaries (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision integer not null default 1 check (revision>0),
  data jsonb not null check (public.lud_valid(data))
);
alter table public.lud_diaries enable row level security;
revoke all on public.lud_diaries from public,anon,authenticated;
grant select,insert,update(data,revision) on public.lud_diaries to authenticated;
drop policy if exists "lud_private" on public.lud_diaries;
create policy "lud_private" on public.lud_diaries for all to authenticated
using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);

create or replace function public.lud_version()
returns trigger language plpgsql set search_path='' as $rev$
begin
 if tg_op='INSERT' then new.revision:=1;
 elsif new.revision<>old.revision+1 then raise exception 'Revisão desatualizada'; end if;
 return new;
end $rev$;
revoke execute on function public.lud_version() from public, anon, authenticated;
drop trigger if exists lud_check_rev on public.lud_diaries;
create trigger lud_check_rev before insert or update on public.lud_diaries for each row execute function public.lud_version();

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('lud-fotos-v1','lud-fotos-v1',false,3145728,array['image/jpeg'])
on conflict(id) do update set public=false,file_size_limit=3145728,allowed_mime_types=array['image/jpeg'];
drop policy if exists "lud_read" on storage.objects;
drop policy if exists "lud_write" on storage.objects;
drop policy if exists "lud_delete" on storage.objects;
create policy "lud_read" on storage.objects for select to authenticated
using (bucket_id='lud-fotos-v1' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy "lud_write" on storage.objects for insert to authenticated
with check (bucket_id='lud-fotos-v1' and (storage.foldername(name))[1]=(select auth.uid())::text
 and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$');
create policy "lud_delete" on storage.objects for delete to authenticated
using (bucket_id='lud-fotos-v1' and (storage.foldername(name))[1]=(select auth.uid())::text);
commit;
select 'Lud Life instalado. Crie sua conta em Authentication > Users.' as resultado;
