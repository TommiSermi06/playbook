-- ============================================================================
-- COMMENTI DELLO STAFF SUGLI SCHEMI
-- ----------------------------------------------------------------------------
-- Da far girare UNA VOLTA nel SQL Editor di Supabase, dopo setup.sql,
-- coallenatori.sql e permessi.sql.
--
-- Ogni schema ha un piccolo filo di commenti («il 3-tech qui lo teniamo?»):
--   • li leggono e li scrivono il proprietario del playbook e tutto lo staff
--     (anche chi ha solo il permesso di lettura o di proposta);
--   • ognuno può cancellare i propri; il proprietario può cancellarli tutti;
--   • i commenti non si modificano: si cancella e si riscrive.
-- ============================================================================

create table if not exists public.schemi_commenti (
  id        bigint generated always as identity primary key,
  schema_id text not null,
  utente    uuid not null references auth.users (id) on delete cascade, -- proprietario del playbook
  playbook  text not null,
  autore    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nome      text check (nome is null or char_length(nome) <= 60),      -- come firmare il commento
  testo     text not null check (char_length(testo) between 1 and 1000),
  creato    timestamptz not null default now()
);

create index if not exists schemi_commenti_schema_idx on public.schemi_commenti (schema_id, creato);
create index if not exists schemi_commenti_playbook_idx on public.schemi_commenti (utente, playbook);

alter table public.schemi_commenti enable row level security;

drop policy if exists "commenti: lo staff legge" on public.schemi_commenti;
create policy "commenti: lo staff legge" on public.schemi_commenti
  for select to authenticated
  using (utente = auth.uid() or public.collaboro(playbook, utente));

drop policy if exists "commenti: lo staff scrive" on public.schemi_commenti;
create policy "commenti: lo staff scrive" on public.schemi_commenti
  for insert to authenticated
  with check (
    autore = auth.uid()
    and (utente = auth.uid() or public.collaboro(playbook, utente))
  );

drop policy if exists "commenti: cancella chi scrive o il proprietario" on public.schemi_commenti;
create policy "commenti: cancella chi scrive o il proprietario" on public.schemi_commenti
  for delete to authenticated
  using (autore = auth.uid() or utente = auth.uid());

grant select, insert, delete on public.schemi_commenti to authenticated;

-- Quando uno schema viene eliminato, i suoi commenti se ne vanno con lui
create or replace function public.togli_commenti_schema()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from schemi_commenti where schema_id = old.id and utente = old.utente;
  return old;
end;
$$;

drop trigger if exists togli_commenti_schema on public.schemi;
create trigger togli_commenti_schema
  after delete on public.schemi
  for each row execute function public.togli_commenti_schema();
