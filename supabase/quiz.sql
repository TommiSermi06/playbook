-- ===========================================================================
-- PLAYBOOK — risultati del QUIZ dei giocatori (versione 0.52)
-- ---------------------------------------------------------------------------
-- Come usarlo: Supabase → il progetto → SQL Editor → New query,
-- incolla TUTTO questo file e premi "Run". Si può rilanciare senza danni.
-- (Serve aver già lanciato condivisione.sql e coallenatori.sql.)
--
-- Cosa crea:
--   1. quiz_risultati → un punteggio per ogni quiz finito da un giocatore
--   2. salva_quiz(...) → la funzione che il giocatore usa dal link condiviso
--      (senza account): può SOLO aggiungere un risultato a quel playbook,
--      mai leggere quelli degli altri.
-- I risultati li leggono (e li cancellano) il proprietario del playbook
-- e i suoi co-allenatori.
-- ===========================================================================

-- 1. RISULTATI ---------------------------------------------------------------
create table if not exists public.quiz_risultati (
  id       bigint generated always as identity primary key,
  utente   uuid not null references auth.users (id) on delete cascade, -- proprietario del playbook
  playbook text not null,
  nome     text not null,
  numero   text,
  ruolo    text,
  punti    int  not null,
  totale   int  not null,
  errori   jsonb not null default '[]'::jsonb, -- [{ "schema": id, "nome": "Mesh", "tipo": "schema" | "route" }]
  creato   timestamptz not null default now()
);

create index if not exists quiz_risultati_playbook_idx on public.quiz_risultati (utente, playbook);

alter table public.quiz_risultati enable row level security;

drop policy if exists "quiz: lo staff legge" on public.quiz_risultati;
create policy "quiz: lo staff legge" on public.quiz_risultati
  for select to authenticated
  using (utente = auth.uid() or public.collaboro(playbook, utente));

drop policy if exists "quiz: il proprietario cancella" on public.quiz_risultati;
create policy "quiz: il proprietario cancella" on public.quiz_risultati
  for delete to authenticated
  using (utente = auth.uid());

grant select, delete on public.quiz_risultati to authenticated;

-- 2. SALVATAGGIO DAL LINK CONDIVISO ----------------------------------------
create or replace function public.salva_quiz(
  codice_link text, nome_giocatore text, numero_giocatore text, ruolo_giocatore text,
  punti_fatti int, domande int, sbagliati jsonb)
returns boolean
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  c record;
begin
  select utente, playbook into c from condivisioni
   where codice = codice_link and length(codice_link) >= 20;
  if not found then return false; end if;

  -- Controlli di buon senso: niente dati strani o enormi
  if coalesce(length(trim(nome_giocatore)), 0) = 0 or length(nome_giocatore) > 40 then return false; end if;
  if domande < 1 or domande > 50 or punti_fatti < 0 or punti_fatti > domande then return false; end if;
  if jsonb_typeof(sbagliati) <> 'array' or jsonb_array_length(sbagliati) > 50
     or length(sbagliati::text) > 8000 then return false; end if;
  -- Al massimo 300 quiz al giorno per playbook
  if (select count(*) from quiz_risultati
       where utente = c.utente and playbook = c.playbook and creato > now() - interval '1 day') >= 300 then
    return false;
  end if;

  insert into quiz_risultati (utente, playbook, nome, numero, ruolo, punti, totale, errori)
  values (c.utente, c.playbook, trim(nome_giocatore), left(nullif(trim(numero_giocatore), ''), 4),
          left(nullif(trim(ruolo_giocatore), ''), 12), punti_fatti, domande, sbagliati);
  return true;
end;
$$;

revoke all on function public.salva_quiz(text, text, text, text, int, int, jsonb) from public;
grant execute on function public.salva_quiz(text, text, text, text, int, int, jsonb) to anon, authenticated;
