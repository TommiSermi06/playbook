-- ===========================================================================
-- PLAYBOOK — PARTITE: le azioni segnate in gara (versione 0.53)
-- ---------------------------------------------------------------------------
-- Come usarlo: Supabase → il progetto → SQL Editor → New query,
-- incolla TUTTO questo file e premi "Run". Si può rilanciare senza danni.
-- (Serve aver già lanciato coallenatori.sql e permessi.sql.)
--
-- Cosa crea:
--   partite → una riga per partita (avversario, data, tutte le azioni in JSON)
-- Chi può fare cosa:
--   - il proprietario del playbook e i co-allenatori con permesso «modifica»
--     segnano le partite;
--   - tutto lo staff del playbook le legge (statistiche);
--   - solo il proprietario le elimina.
-- La riga appartiene sempre al proprietario del playbook (colonna utente).
-- ===========================================================================

create table if not exists public.partite (
  id         text primary key,
  utente     uuid not null references auth.users (id) on delete cascade, -- proprietario del playbook
  playbook   text not null,
  dati       jsonb not null,
  modificato timestamptz not null default now()
);

create index if not exists partite_playbook_idx on public.partite (utente, playbook);

alter table public.partite enable row level security;

drop policy if exists "partite: lo staff legge" on public.partite;
create policy "partite: lo staff legge" on public.partite
  for select to authenticated
  using (utente = auth.uid() or public.collaboro(playbook, utente));

drop policy if exists "partite: chi modifica le segna" on public.partite;
create policy "partite: chi modifica le segna" on public.partite
  for insert to authenticated
  with check (utente = auth.uid() or public.posso_modificare(playbook, utente));

drop policy if exists "partite: chi modifica le aggiorna" on public.partite;
create policy "partite: chi modifica le aggiorna" on public.partite
  for update to authenticated
  using (utente = auth.uid() or public.posso_modificare(playbook, utente))
  with check (utente = auth.uid() or public.posso_modificare(playbook, utente));

drop policy if exists "partite: il proprietario elimina" on public.partite;
create policy "partite: il proprietario elimina" on public.partite
  for delete to authenticated
  using (utente = auth.uid());

grant select, insert, update, delete on public.partite to authenticated;
