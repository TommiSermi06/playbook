/* ==========================================================================
   COMMENTI DELLO STAFF e «MODIFICATO DA» (computer)
   --------------------------------------------------------------------------
   1. COMMENTI: sotto ogni schema un piccolo filo di messaggi tra coach
      («il 3-tech qui lo teniamo?»). Li leggono e scrivono il proprietario
      e lo staff del playbook (tabella schemi_commenti, commenti.sql).
      Nell'elenco degli schemi: 💬 e il numero dei commenti.
   2. MODIFICATO DA: ogni salvataggio firma lo schema
      (schema.modificatoDa = { id, nome }); in alto nell'editor compare
      «modificato da Marco · 2 ore fa» se l'ultimo a toccarlo non sei tu.
   3. NOVITÀ: nei playbook con lo staff, un pallino arancione segna gli
      schemi cambiati da un altro coach dopo l'ultima volta che li hai aperti.
   La firma è il nome con cui ti presenti allo staff: la prima volta è la
   parte dell'email prima della @, la cambi dalla card dei commenti.
   ========================================================================== */
const Commenti = (() => {
  let conteggi = new Map(); // id schema → numero di commenti (playbook aperto)
  let pbConteggi = null;
  let lista = []; // commenti dello schema aperto
  let schemaLista = null;
  let manca = false; // la tabella non c'è ancora (commenti.sql non eseguito)

  function el(tag, classe, testo) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (testo != null) e.textContent = testo;
    return e;
  }

  const io = () => (typeof Cloud !== "undefined" && Cloud.utente && Cloud.utente.id !== "locale" ? Cloud.utente : null);
  const online = () => Boolean(io()) && Cloud.attivo;

  /* ---------- La firma ---------- */
  const chiaveNome = () => `playbook.nome-staff.${io() ? io().id : "locale"}`;
  function nomeMio() {
    const salvato = leggiLocale(chiaveNome());
    if (salvato) return salvato;
    const u = io();
    const base = u && u.email ? u.email.split("@")[0] : "Coach";
    return base.split(/[._-]+/).filter(Boolean).map((p) => p[0].toUpperCase() + p.slice(1)).join(" ").slice(0, 40) || "Coach";
  }
  // Il nome si cambia lì dove è scritto: diventa una casella (Invio per salvare)
  function cambiaNome(bottone) {
    const input = el("input", "commenti-nome-input");
    input.type = "text";
    input.maxLength = 40;
    input.value = nomeMio();
    input.setAttribute("aria-label", "Come ti firmi con lo staff");
    input.placeholder = "es. Coach Marco, OC";
    let fatto = false;
    const fine = (salva) => {
      if (fatto) return;
      fatto = true;
      const nuovo = input.value.trim().slice(0, 40);
      if (salva && nuovo) scriviLocale(chiaveNome(), nuovo);
      disegna();
    };
    input.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Enter") { e.preventDefault(); fine(true); }
      if (e.key === "Escape") { e.preventDefault(); fine(false); }
    });
    input.addEventListener("blur", () => fine(true));
    bottone.replaceWith(input);
    input.focus();
    input.select();
  }

  // Chiamata da Dati.salva / aggiornaMolti: chi ha fatto l'ultima modifica
  function firma(schema) {
    const u = io();
    if (!u || !Cloud.attivo || !schema) return;
    schema.modificatoDa = { id: u.id, nome: nomeMio() };
  }

  /* ---------- Novità: schemi cambiati da altri dopo che li hai visti ---------- */
  const chiaveVisti = () => `playbook.visti.${io() ? io().id : "locale"}`;
  const visti = () => leggiLocale(chiaveVisti()) || {};
  function segnaVisto(id) {
    if (!io() || !id) return;
    const v = visti();
    v[id] = Date.now();
    // Teniamo solo gli ultimi 1500 schemi
    const voci = Object.entries(v);
    scriviLocale(chiaveVisti(), voci.length > 1500 ? Object.fromEntries(voci.sort((a, b) => b[1] - a[1]).slice(0, 1500)) : v);
  }
  function conStaff(pb) {
    if (!pb || typeof CODICE_VISTA !== "undefined" && CODICE_VISTA) return false;
    return Boolean(pb.proprietario) || (typeof staffDi === "function" && staffDi(pb.id) > 0);
  }
  function nuovo(schema) {
    const u = io();
    if (!u || !schema || !schema.modificatoDa || schema.modificatoDa.id === u.id) return false;
    if (schemaCorrente && schemaCorrente.id === schema.id) return false;
    if (!conStaff(typeof Playbook !== "undefined" ? Playbook.trova(schema.playbook) : null)) return false;
    const quando = visti()[schema.id];
    return !quando || (schema.modificato || 0) > quando;
  }
  function segnaTuttiVisti() {
    if (!playbookCorrente) return;
    const v = visti();
    const ora = Date.now();
    for (const s of schemiDelPlaybook()) v[s.id] = ora;
    scriviLocale(chiaveVisti(), v);
    mostraElenco();
    mostraAvviso("Tutti gli schemi segnati come visti");
  }

  /* ---------- Tempo «2 ore fa» ---------- */
  function fa(t) {
    const s = Math.max(0, (Date.now() - t) / 1000);
    if (s < 60) return "adesso";
    if (s < 3600) return `${Math.floor(s / 60)} min fa`;
    if (s < 86400) { const h = Math.floor(s / 3600); return `${h} ${h === 1 ? "ora" : "ore"} fa`; }
    const g = Math.floor(s / 86400);
    if (g === 1) return "ieri";
    if (g < 7) return `${g} giorni fa`;
    return new Date(t).toLocaleDateString("it-IT", { day: "numeric", month: "short" });
  }

  /* ---------- Intestazione dell'editor ---------- */
  function mostraFirma() {
    const span = document.getElementById("modificato-da");
    if (!span) return;
    const s = schemaCorrente;
    const u = io();
    const m = s && s.modificatoDa;
    if (!s || !m || !u || m.id === u.id || !conStaff(playbookCorrente)) { span.hidden = true; return; }
    span.hidden = false;
    span.textContent = `modificato da ${m.nome || "un coach dello staff"}${s.modificato ? ", " + fa(s.modificato) : ""}`;
    span.title = s.modificato ? new Date(s.modificato).toLocaleString("it-IT") : "";
  }

  /* ---------- Conteggi per l'elenco ---------- */
  async function caricaConteggi(pb = playbookCorrente) {
    if (!online() || !pb || manca) return;
    pbConteggi = pb.id;
    try {
      const n = await Cloud.contaCommenti(pb);
      if (pbConteggi !== pb.id) return;
      conteggi = n;
      if (playbookCorrente && playbookCorrente.id === pb.id) mostraElenco();
    } catch (e) {
      if (/commenti\.sql/.test(e.message)) manca = true;
    }
  }
  const quanti = (id) => (playbookCorrente && pbConteggi === playbookCorrente.id ? conteggi.get(id) || 0 : 0);

  // Il pezzo di testo per la riga dell'elenco
  function prefissoRiga(schema) {
    const n = quanti(schema.id);
    return n ? `💬${n} · ` : "";
  }

  /* ---------- Card nell'editor ---------- */
  async function caricaLista(id) {
    if (!online() || manca) return;
    schemaLista = id;
    lista = [];
    disegna({ caricando: true });
    try {
      const righe = await Cloud.commentiSchema(id);
      if (schemaLista !== id) return;
      lista = righe;
      const prima = conteggi.get(id) || 0;
      if (righe.length) conteggi.set(id, righe.length); else conteggi.delete(id);
      if (prima !== righe.length && playbookCorrente) aggiornaRiga(id);
      disegna();
      if (typeof Pannello !== "undefined") Pannello.aggiorna();
    } catch (e) {
      if (/commenti\.sql/.test(e.message)) manca = true;
      disegna({ errore: e.message });
    }
  }

  function aggiornaRiga(id) {
    const riga = document.querySelector(`#lista-schemi .riga[data-id="${id}"]`);
    if (!riga) return;
    const s = schemaCorrente && schemaCorrente.id === id ? schemaCorrente : Dati.trova(id);
    if (s) riga.replaceWith(rigaSchema(s));
  }

  function mostra() {
    const box = document.getElementById("pannello-commenti");
    const titolo = document.getElementById("titolo-commenti");
    if (!box || !titolo) return;
    const vis = online() && Boolean(schemaCorrente) && Boolean(playbookCorrente);
    box.hidden = titolo.hidden = !vis;
    if (!vis) return;
    // Si ridisegna solo cambiando schema: così non si perde quello che stai scrivendo
    if (schemaLista !== schemaCorrente.id || !box.childElementCount) caricaLista(schemaCorrente.id);
  }

  function disegna({ caricando = false, errore = null } = {}) {
    const box = document.getElementById("pannello-commenti");
    if (!box || box.hidden || !schemaCorrente) return;
    box.innerHTML = "";
    if (manca) {
      box.appendChild(el("p", "testo-secondario commenti-aiuto", "Per i commenti dello staff manca un passaggio su Supabase: esegui lo script «commenti.sql» nell'SQL Editor (una volta sola)."));
      return;
    }
    if (errore) box.appendChild(el("p", "commenti-errore", errore));
    const filo = el("div", "commenti-filo");
    if (caricando) filo.appendChild(el("p", "testo-secondario commenti-aiuto", "Carico i commenti…"));
    else if (!lista.length) filo.appendChild(el("p", "testo-secondario commenti-aiuto", conStaff(playbookCorrente)
      ? "Nessun commento. Scrivi una domanda o un'idea per lo staff: la vedranno qui sotto lo schema."
      : "Nessun commento. Quando condividi il playbook con lo staff, qui vi scrivete sullo schema."));
    const u = io();
    const proprietario = Playbook.permesso(playbookCorrente.id) === "proprietario";
    for (const c of lista) {
      const mio = u && c.autore === u.id;
      const r = el("div", "commento" + (mio ? " mio" : ""));
      const testa = el("div", "commento-testa");
      testa.appendChild(el("span", "commento-nome", mio ? "Tu" : c.nome || "Coach"));
      const quando = el("span", "commento-quando", fa(Date.parse(c.creato)));
      quando.title = new Date(c.creato).toLocaleString("it-IT");
      testa.appendChild(quando);
      if (mio || proprietario) {
        const x = el("button", "commento-togli", "✕");
        x.type = "button";
        x.title = "Cancella il commento";
        x.setAttribute("aria-label", "Cancella il commento");
        x.addEventListener("click", () => togli(c));
        testa.appendChild(x);
      }
      r.append(testa, el("p", "commento-testo", c.testo));
      filo.appendChild(r);
    }
    box.appendChild(filo);
    // Scrivi
    const form = el("div", "commenti-scrivi");
    const area = el("textarea", "commenti-input");
    area.rows = 2;
    area.maxLength = 1000;
    area.placeholder = "Scrivi allo staff… (Ctrl+Invio per mandare)";
    area.setAttribute("aria-label", "Nuovo commento");
    const piede = el("div", "commenti-piede");
    const firmaBtn = el("button", "btn-link commenti-firma", `Ti firmi come «${nomeMio()}» ✎`);
    firmaBtn.type = "button";
    firmaBtn.title = "Il nome con cui lo staff vede i tuoi commenti e le tue modifiche";
    firmaBtn.addEventListener("click", () => cambiaNome(firmaBtn));
    const invia = el("button", "btn-mini commenti-invia", "Invia");
    invia.type = "button";
    const manda = () => scrivi(area, invia);
    invia.addEventListener("click", manda);
    area.addEventListener("keydown", (e) => {
      e.stopPropagation(); // le scorciatoie dell'editor non devono scattare mentre scrivi
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); manda(); }
      if (e.key === "Escape") area.blur();
    });
    piede.append(firmaBtn, invia);
    form.append(area, piede);
    box.appendChild(form);
    filo.scrollTop = filo.scrollHeight;
  }

  async function scrivi(area, bottone) {
    const testo = area.value.trim();
    if (!testo || !schemaCorrente) return;
    const schema = schemaCorrente;
    bottone.disabled = true;
    try {
      const c = await Cloud.aggiungiCommento(schema, testo.slice(0, 1000), nomeMio());
      area.value = "";
      if (schemaLista === schema.id) lista.push(c);
      conteggi.set(schema.id, (conteggi.get(schema.id) || 0) + 1);
      disegna();
      aggiornaRiga(schema.id);
      if (typeof Pannello !== "undefined") Pannello.aggiorna();
      const nuova = document.querySelector("#pannello-commenti .commenti-input");
      if (nuova) nuova.focus();
    } catch (e) {
      if (/commenti\.sql/.test(e.message)) { manca = true; disegna(); return; }
      mostraAvviso(e.message);
    } finally {
      bottone.disabled = false;
    }
  }

  async function togli(c) {
    try {
      await Cloud.eliminaCommento(c.id);
      lista = lista.filter((x) => x.id !== c.id);
      const n = (conteggi.get(c.schema_id) || 1) - 1;
      if (n > 0) conteggi.set(c.schema_id, n); else conteggi.delete(c.schema_id);
      disegna();
      aggiornaRiga(c.schema_id);
      if (typeof Pannello !== "undefined") Pannello.aggiorna();
    } catch (e) {
      mostraAvviso(e.message);
    }
  }

  return {
    nomeMio, firma, nuovo, segnaVisto, segnaTuttiVisti, mostra, mostraFirma, caricaConteggi, prefissoRiga, quanti,
    nuoviNelPlaybook: () => (playbookCorrente ? schemiDelPlaybook().filter(nuovo).length : 0),
  };
})();
