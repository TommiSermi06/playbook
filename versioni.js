/* ==========================================================================
   CRONOLOGIA DELLO SCHEMA (computer)
   --------------------------------------------------------------------------
   Pannello dello schema → «🕘 Cronologia versioni…»:
   - a sinistra le versioni: «Adesso», quelle FISSATE (📌, con un nome,
     non si cancellano mai) e quelle AUTOMATICHE (il database mette da
     parte com'era lo schema all'inizio di ogni sessione di modifiche:
     supabase/versioni.sql);
   - a destra l'anteprima della versione scelta e cosa cambia rispetto ad
     adesso; «↩︎ Ripristina» la riporta nell'editor (Ctrl+Z annulla).
   Prima di ogni ripristino lo stato attuale si mette da parte come
   versione «Prima del ripristino», così non si perde mai niente.
   ========================================================================== */
const Versioni = (() => {
  let versioni = [];      // dal database, la più recente prima
  let scelta = "adesso";  // "adesso" oppure l'id della versione
  let errore = "";
  let caricamento = false;
  let idSchema = null;

  // Quello che si ripristina: tutto il contenuto, non il posto nel playbook
  const NON_RIPRISTINARE = ["id", "playbook", "creato", "modificato", "bozza", "nuovo", "bloccato", "sezione"];

  function el(tag, classe, testo) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (testo != null) e.textContent = testo;
    return e;
  }
  function bottone(testo, classe, azione) {
    const b = el("button", classe, testo);
    b.type = "button";
    b.addEventListener("click", azione);
    return b;
  }

  const ora = (iso) => new Date(iso).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
  function giorno(iso) {
    const d = new Date(iso), oggi = new Date();
    const ieri = new Date(); ieri.setDate(oggi.getDate() - 1);
    if (d.toDateString() === oggi.toDateString()) return "Oggi";
    if (d.toDateString() === ieri.toDateString()) return "Ieri";
    return d.toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long", year: d.getFullYear() === oggi.getFullYear() ? undefined : "numeric" });
  }
  const quando = (iso) => `${giorno(iso)} alle ${ora(iso)}`.replace(/^./, (c) => c.toUpperCase());

  // Chi può fissare o rinominare: proprietario e co-allenatori con «modifica»
  const puoFissare = () => ["proprietario", "modifica"].includes(Playbook.permesso(playbookCorrente && playbookCorrente.id));
  const proprietario = () => Playbook.permesso(playbookCorrente && playbookCorrente.id) === "proprietario";

  /* ---------- Cosa cambia rispetto ad adesso ---------- */
  function differenze(v, attuale) {
    const fuori = [];
    const plurale = (n, uno, tanti) => `${n} ${n === 1 ? uno : tanti}`;
    if ((v.nome || "") !== (attuale.nome || "")) fuori.push(`nome «${v.nome || "Senza nome"}»`);
    if (v.lato !== attuale.lato) fuori.push(`lato ${v.lato}`);
    if (v.formazione !== attuale.formazione || (v.formato || "11") !== (attuale.formato || "11")) fuori.push("formazione diversa");
    if (Boolean(v.ribaltato) !== Boolean(attuale.ribaltato)) fuori.push("ribaltato");
    const prima = new Map((v.giocatori || []).map((g) => [g.id, g]));
    const dopo = new Map((attuale.giocatori || []).map((g) => [g.id, g]));
    let spostati = 0, tracce = 0, altro = 0;
    for (const [id, g] of prima) {
      const a = dopo.get(id);
      if (!a) continue;
      if (Math.hypot(g.x - a.x, g.y - a.y) > 0.05) spostati++;
      if (JSON.stringify(g.traccia || null) !== JSON.stringify(a.traccia || null) || (g.uomo || null) !== (a.uomo || null)) tracce++;
      if ((g.etichetta || "") !== (a.etichetta || "") || (g.nome || "") !== (a.nome || "") || (g.numero || "") !== (a.numero || "")) altro++;
    }
    const inPiu = [...prima.keys()].filter((id) => !dopo.has(id)).length;
    const inMeno = [...dopo.keys()].filter((id) => !prima.has(id)).length;
    if (spostati) fuori.push(`${plurale(spostati, "giocatore", "giocatori")} in un altro punto`);
    if (tracce) fuori.push(`${plurale(tracce, "traccia diversa", "tracce diverse")}`);
    if (altro) fuori.push(`${plurale(altro, "ruolo o nome diverso", "ruoli o nomi diversi")}`);
    if (inPiu) fuori.push(`${plurale(inPiu, "giocatore", "giocatori")} in più`);
    if (inMeno) fuori.push(`${plurale(inMeno, "giocatore", "giocatori")} in meno`);
    if (JSON.stringify(v.annotazioni || []) !== JSON.stringify(attuale.annotazioni || [])) fuori.push("note sul campo diverse");
    if (JSON.stringify(v.avversari || []) !== JSON.stringify(attuale.avversari || [])
      || Boolean(v.avversariNascosti) !== Boolean(attuale.avversariNascosti)) fuori.push("avversari diversi");
    if ((v.note || "") !== (attuale.note || "")) fuori.push("note scritte diverse");
    if ((v.categoria || "") !== (attuale.categoria || "") || JSON.stringify(v.tag || []) !== JSON.stringify(attuale.tag || [])
      || JSON.stringify(v.situazioni || []) !== JSON.stringify(attuale.situazioni || []) || (v.chiamata || "") !== (attuale.chiamata || "")) fuori.push("dati della partita diversi");
    return fuori;
  }

  /* ---------- Finestra ---------- */
  function finestra() {
    let velo = document.getElementById("versioni-pc");
    if (!velo) {
      velo = el("div", "quiz-velo");
      velo.id = "versioni-pc";
      velo.hidden = true;
      const foglio = el("div", "quiz-foglio largo");
      const testa = el("div", "quiz-testa");
      testa.appendChild(el("h2", "quiz-titolo"));
      const x = bottone("✕", "quiz-chiudi", chiudi);
      x.setAttribute("aria-label", "Chiudi");
      testa.appendChild(x);
      foglio.appendChild(testa);
      foglio.appendChild(el("div", "quiz-corpo"));
      velo.appendChild(foglio);
      velo.addEventListener("click", (e) => { if (e.target === velo) chiudi(); });
      document.addEventListener("keydown", (e) => {
        if (velo.hidden) return;
        e.stopPropagation(); // niente scorciatoie dell'editor sotto la finestra
        if (e.key === "Escape") { e.preventDefault(); chiudi(); return; }
        if (["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) return;
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          const ids = ["adesso", ...ordinate().map((v) => v.id)];
          const i = ids.indexOf(scelta);
          const j = Math.max(0, Math.min(ids.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)));
          if (j !== i) { scelta = ids[j]; mostra(); }
        }
      }, true);
      document.body.appendChild(velo);
    }
    return velo;
  }

  function apri() {
    if (!schemaCorrente) return;
    salvaSubito(); // la versione «Adesso» è quella salvata
    idSchema = schemaCorrente.id;
    versioni = [];
    scelta = "adesso";
    errore = "";
    const velo = finestra();
    velo.querySelector(".quiz-titolo").textContent = `🕘 Cronologia · ${schemaCorrente.nome || "Senza nome"}`;
    velo.hidden = false;
    requestAnimationFrame(() => velo.classList.add("visibile"));
    if (!Cloud.attivo || !Cloud.utente || Cloud.utente.id === "locale") {
      errore = "La cronologia delle versioni si salva online: è disponibile quando entri con il tuo account.";
      mostra();
      return;
    }
    caricamento = true;
    mostra();
    Cloud.versioniSchema(idSchema)
      .then((lista) => { versioni = lista; })
      .catch((e) => { errore = e.message; })
      .finally(() => { caricamento = false; if (!velo.hidden && idSchema === (schemaCorrente && schemaCorrente.id)) mostra(); });
  }

  function chiudi() {
    const velo = document.getElementById("versioni-pc");
    if (!velo || velo.hidden) return;
    velo.classList.remove("visibile");
    setTimeout(() => { velo.hidden = true; }, 200);
  }

  // Le fissate prima (dalla più recente), poi le automatiche
  const ordinate = () => [...versioni.filter((v) => v.fissata), ...versioni.filter((v) => !v.fissata)];

  function mostra() {
    const corpo = finestra().querySelector(".quiz-corpo");
    corpo.innerHTML = "";
    if (!schemaCorrente || schemaCorrente.id !== idSchema) { chiudi(); return; }

    const griglia = el("div", "versioni");
    const lista = el("div", "versioni-lista");
    lista.setAttribute("role", "listbox");
    const dettaglio = el("div", "versioni-dettaglio");
    griglia.append(lista, dettaglio);
    corpo.appendChild(griglia);

    const voce = (id, titolo, sotto, classe = "") => {
      const b = bottone("", "versioni-voce" + (scelta === id ? " attiva" : "") + (classe ? " " + classe : ""), () => { scelta = id; mostra(); });
      b.setAttribute("role", "option");
      b.setAttribute("aria-selected", String(scelta === id));
      b.appendChild(el("span", "versioni-voce-titolo", titolo));
      if (sotto) b.appendChild(el("span", "versioni-voce-sotto", sotto));
      lista.appendChild(b);
      return b;
    };

    voce("adesso", "Adesso", "La versione nell'editor", "adesso");
    const fissate = versioni.filter((v) => v.fissata);
    if (fissate.length) {
      lista.appendChild(el("div", "versioni-gruppo", "📌 Fissate"));
      for (const v of fissate) voce(v.id, v.nome || "Senza nome", quando(v.creato), "fissata");
    }
    const automatiche = versioni.filter((v) => !v.fissata);
    let ultimoGiorno = "";
    for (const v of automatiche) {
      const g = giorno(v.creato);
      if (g !== ultimoGiorno) { lista.appendChild(el("div", "versioni-gruppo", g.replace(/^./, (c) => c.toUpperCase()))); ultimoGiorno = g; }
      voce(v.id, ora(v.creato), v.nome || "");
    }
    if (caricamento) lista.appendChild(el("p", "versioni-nota", "Carico le versioni…"));
    else if (errore) lista.appendChild(el("p", "quiz-errore", errore));
    else if (!versioni.length) lista.appendChild(el("p", "versioni-nota",
      "Ancora nessuna versione precedente: da ora, ogni volta che modifichi lo schema, com'era prima resta qui (una versione ogni 10 minuti di lavoro)."));

    const v = scelta === "adesso" ? null : versioni.find((x) => x.id === scelta);
    if (scelta !== "adesso" && !v) { scelta = "adesso"; mostra(); return; }
    mostraDettaglio(dettaglio, v);
    const attiva = lista.querySelector(".versioni-voce.attiva");
    if (attiva) attiva.scrollIntoView({ block: "nearest" });
  }

  function mostraDettaglio(box, v) {
    const dati = v ? v.dati : schemaCorrente;
    const testa = el("div", "versioni-testa");
    testa.appendChild(el("strong", "", v ? (v.fissata ? `📌 ${v.nome || "Senza nome"}` : quando(v.creato)) : "Adesso"));
    if (v && (v.fissata || v.nome)) testa.appendChild(el("span", "tenue", v.fissata ? quando(v.creato) : v.nome));
    box.appendChild(testa);

    // Anteprima del campo
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", "campo-versione");
    conCampoDi(dati, () => disegnaCampo(svg, dati, { stampa: true }));
    box.appendChild(svg);
    box.appendChild(el("p", "versioni-nome-schema", `${dati.nome || "Senza nome"}${dati.note ? " · " + dati.note.split("\n")[0].slice(0, 80) : ""}`));

    if (v) {
      const diff = differenze(v.dati, schemaCorrente);
      box.appendChild(el("p", "versioni-diff", diff.length ? `Rispetto ad adesso: ${diff.join(", ")}.` : "Uguale alla versione di adesso."));
      const azioni = el("div", "quiz-azioni in-alto");
      const rip = bottone("↩︎ Ripristina questa versione", "quiz-pieno", () => ripristina(v));
      if (!diff.length) rip.disabled = true;
      azioni.appendChild(rip);
      if (puoFissare()) {
        if (v.fissata) {
          azioni.appendChild(bottone("Rinomina", "quiz-secondario", () => chiediNome(box, v.nome, async (nome) => {
            await Cloud.aggiornaVersione(v.id, { nome }); v.nome = nome;
          })));
          azioni.appendChild(bottone("Togli 📌", "quiz-secondario", () => cambia(async () => {
            await Cloud.aggiornaVersione(v.id, { fissata: false }); v.fissata = false;
          })));
        } else {
          azioni.appendChild(bottone("📌 Fissala", "quiz-secondario", () => chiediNome(box, v.nome || "", async (nome) => {
            await Cloud.aggiornaVersione(v.id, { nome, fissata: true }); v.nome = nome; v.fissata = true;
          })));
        }
      }
      box.appendChild(azioni);
      if (schemaCorrente.bloccato) box.appendChild(el("p", "versioni-nota", "🔒 Lo schema è bloccato: sbloccalo col lucchetto per ripristinare una versione."));
      if (soloProposte()) box.appendChild(el("p", "versioni-nota", "Il ripristino diventa una tua bozza: la mandi al proprietario con «Invia proposta»."));
      if (proprietario()) {
        const via = bottone("Elimina questa versione…", "quiz-link distruttivo", async () => {
          if (via.dataset.conferma !== "1") { via.dataset.conferma = "1"; via.textContent = "Sicuro? Clicca di nuovo per eliminarla per sempre"; return; }
          cambia(async () => { await Cloud.eliminaVersione(v.id); versioni = versioni.filter((x) => x.id !== v.id); scelta = "adesso"; });
        });
        box.appendChild(via);
      }
    } else {
      box.appendChild(el("p", "versioni-diff",
        "Scegli una versione a sinistra per vederla e, se vuoi, riportarla nell'editor. Le versioni automatiche si creano da sole; quelle 📌 fissate le salvi tu con un nome e restano per sempre."));
      if (puoFissare() && !errore && !caricamento && !schemaCorrente.bozza) {
        const azioni = el("div", "quiz-azioni in-alto");
        azioni.appendChild(bottone("📌 Fissa questa versione…", "quiz-pieno", () => chiediNome(box, "", async (nome) => {
          const nuova = await Cloud.salvaVersione(JSON.parse(JSON.stringify(schemaCorrente)), { nome, fissata: true });
          versioni.unshift(nuova);
          scelta = nuova.id;
        })));
        box.appendChild(azioni);
      }
    }
    box.appendChild(el("p", "quiz-errore versioni-errore", ""));
  }

  // Esegue un'operazione sul database e ridisegna (con l'errore, se c'è)
  async function cambia(fn) {
    try { await fn(); mostra(); }
    catch (e) {
      const box = document.querySelector("#versioni-pc .versioni-errore");
      if (box) box.textContent = e.message;
    }
  }

  // Il nome di una versione fissata (es. «Prima della partita con i Rhinos»)
  function chiediNome(box, iniziale, salva) {
    if (box.querySelector(".versioni-nome")) return;
    const form = el("form", "versioni-nome");
    const input = el("input");
    input.type = "text";
    input.maxLength = 80;
    input.placeholder = "Es. Prima della partita con i Rhinos";
    input.value = iniziale || "";
    input.setAttribute("aria-label", "Nome della versione");
    const ok = el("button", "quiz-pieno", "Salva");
    ok.type = "submit";
    form.append(input, ok, bottone("Annulla", "quiz-secondario", () => form.remove()));
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const nome = input.value.trim();
      if (!nome) { input.focus(); return; }
      ok.disabled = true;
      cambia(() => salva(nome)).finally(() => { ok.disabled = false; });
    });
    box.querySelector(".quiz-azioni").after(form);
    input.focus();
    input.select();
  }

  /* ---------- Ripristino ---------- */
  function applica(dati) {
    for (const k of Object.keys(schemaCorrente)) {
      if (!NON_RIPRISTINARE.includes(k) && !(k in dati)) delete schemaCorrente[k];
    }
    for (const [k, valore] of Object.entries(dati)) {
      if (!NON_RIPRISTINARE.includes(k)) schemaCorrente[k] = JSON.parse(JSON.stringify(valore));
    }
    if (!schemaCorrente.giocatori) schemaCorrente.giocatori = [];
    impostaCampo(schemaCorrente);
    giocatoreSelezionato = null;
    Selezione.ids.clear();
    Avversari.sel = null;
    if (schemaCorrente.lato !== latoSelezionato) scegliLato(schemaCorrente.lato);
    $("#nome-schema").value = schemaCorrente.nome || "";
    $("#note-schema").value = schemaCorrente.note || "";
    ridisegna();
    salvaSubito();
    mostraElenco();
  }

  async function ripristina(v) {
    if (!schemaCorrente || schemaBloccato()) return;
    const prima = JSON.parse(JSON.stringify(schemaCorrente));
    // Lo stato di adesso resta in cronologia (se la tabella c'è e posso scrivere)
    if (puoFissare() && !schemaCorrente.bozza) {
      try { await Cloud.salvaVersione(prima, { nome: "Prima del ripristino" }); } catch (e) { /* il ripristino va avanti comunque */ }
    }
    if (!schemaCorrente || schemaCorrente.id !== prima.id) return;
    ricordaStato(); // Ctrl+Z riporta il campo com'era
    applica(v.dati);
    chiudi();
    const etichetta = v.fissata ? `«${v.nome}»` : `di ${quando(v.creato).replace(/^./, (c) => c.toLowerCase())}`;
    mostraAvviso(`Ripristinata la versione ${etichetta}`, () => {
      if (schemaCorrente && schemaCorrente.id === prima.id) applica(prima);
    });
  }

  return { apri, chiudi, differenze };
})();

$("#btn-cronologia").addEventListener("click", () => Versioni.apri());
