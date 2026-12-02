-- ============================================================================
-- CRONOLOGIA DEGLI SCHEMI (versioni precedenti)
-- ----------------------------------------------------------------------------
-- Da far girare UNA VOLTA nel SQL Editor di Supabase, dopo setup.sql,
-- coallenatori.sql e permessi.sql.
--
-- Come funziona:
--   • versioni AUTOMATICHE: quando uno schema cambia, il database mette da
--     parte com'era PRIMA (al massimo una ogni 10 minuti per schema, così
--     una sessione di lavoro = una versione). Si tengono le ultime 50.
--   • versioni FISSATE: il coach le salva a mano con un nome
--     («Prima della partita con i Rhinos») e non si cancellano mai da sole.
--   • se uno schema viene eliminato, la sua ultima versione resta qui.
-- Chi vede cosa: come per gli schemi (proprietario del playbook e staff).
-- ============================================================================

create table if not exists public.schemi_versioni (
  id        bigint generated always as identity primary key,
  schema_id text not null,
  utente    uuid not null references auth.users (id) on delete cascade, -- proprietario del playbook
  playbook  text,
  dati      jsonb not null,
  nome      text check (nome is null or char_length(nome) <= 80),
  fissata   boolean not null default false,
  autore    uuid default auth.uid(),          -- chi ha fatto la modifica (o fissato la versione)
  creato    timestamptz not null default now()
);

create index if not exists schemi_versioni_schema_idx on public.schemi_versioni (schema_id, creato desc);
create index if not exists schemi_versioni_utente_idx on public.schemi_versioni (utente);

alter table public.schemi_versioni enable row level security;

drop policy if exists "versioni: lo staff legge" on public.schemi_versioni;
create policy "versioni: lo staff legge" on public.schemi_versioni
  for select to authenticated
  using (utente = auth.uid() or public.collaboro(playbook, utente));

-- Fissare una versione (o mettere da parte lo stato prima di un ripristino):
-- chi può modificare lo schema
drop policy if exists "versioni: chi modifica salva" on public.schemi_versioni;
create policy "versioni: chi modifica salva" on public.schemi_versioni
  for insert to authenticated
  with check (
    (utente = auth.uid() or public.posso_modificare(playbook, utente))
    and exists (select 1 from public.schemi s where s.id = schema_id and s.utente = schemi_versioni.utente)
  );

-- Rinominare o «sfissare» una versione: chi può modificare
drop policy if exists "versioni: chi modifica rinomina" on public.schemi_versioni;
create policy "versioni: chi modifica rinomina" on public.schemi_versioni
  for update to authenticated
  using (utente = auth.uid() or public.posso_modificare(playbook, utente))
  with check (utente = auth.uid() or public.posso_modificare(playbook, utente));

-- Eliminare una versione: solo il proprietario del playbook
drop policy if exists "versioni: il proprietario elimina" on public.schemi_versioni;
create policy "versioni: il proprietario elimina" on public.schemi_versioni
  for delete to authenticated
  using (utente = auth.uid());

grant select, insert, update, delete on public.schemi_versioni to authenticated;

-- Il database mette da parte la versione precedente da solo --------------
create or replace function public.ricorda_versione_schema()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    insert into schemi_versioni (schema_id, utente, playbook, dati, nome)
    values (old.id, old.utente, old.dati ->> 'playbook', old.dati, 'Prima dell''eliminazione');
    return old;
  end if;

  -- Solo se è cambiato davvero qualcosa (non conta la sola data di modifica)
  if (old.dati - 'modificato' - 'bozza' - 'nuovo') is not distinct from (new.dati - 'modificato' - 'bozza' - 'nuovo') then
    return new;
  end if;

  -- Una versione ogni 10 minuti al massimo: è com'era all'inizio della sessione
  if not exists (select 1 from schemi_versioni v
                 where v.schema_id = old.id and not v.fissata
                   and v.creato > now() - interval '10 minutes') then
    insert into schemi_versioni (schema_id, utente, playbook, dati)
    values (old.id, old.utente, old.dati ->> 'playbook', old.dati);

    -- Delle automatiche teniamo le ultime 50
    delete from schemi_versioni v
    where v.schema_id = old.id and not v.fissata
      and v.id not in (select id from schemi_versioni
                       where schema_id = old.id and not fissata
                       order by creato desc, id desc limit 50);
  end if;
  return new;
end;
$$;

revoke all on function public.ricorda_versione_schema() from public;

drop trigger if exists schemi_versioni_update on public.schemi;
create trigger schemi_versioni_update
  before update on public.schemi
  for each row execute function public.ricorda_versione_schema();

drop trigger if exists schemi_versioni_delete on public.schemi;
create trigger schemi_versioni_delete
  before delete on public.schemi
  for each row execute function public.ricorda_versione_schema();
