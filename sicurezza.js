/* ==========================================================================
   COPIA DI SICUREZZA AUTOMATICA (computer)
   --------------------------------------------------------------------------
   Una volta a settimana, quando apri Playbook su questo computer, l'app
   scarica da sola un file con TUTTO: i playbook (anche quelli condivisi
   con te), gli schemi, le tue formazioni, rosa e depth chart, protezioni,
   piani partita, sezioni, ordine, partite e scouting. Il file va nella
   cartella Download: «Playbook - copia di sicurezza 2026-12-09.json».
   È in più rispetto alla cronologia degli schemi (che sta online):
   la copia resta sul tuo computer anche se succede qualcosa all'account.

   Per ripristinare: «I tuoi playbook» → Importa → il file della copia.
   Scegli quali playbook riportare: tornano come COPIE accanto a quelli che
   hai (nomi «… (copia del 9 dic)»), così non si sovrascrive niente.

   Finestra «💾 Copia di sicurezza» (home, menu ⋯ del playbook, Ctrl+K):
   ultima copia, «Scarica una copia adesso», copia automatica sì/no.
   Le impostazioni valgono per questo computer e questo account.
   ========================================================================== */
const TIPO_COPIA = "playbook-app/copia-sicurezza";

const CopiaSicurezza = (() => {
  const OGNI = 7 * 24 * 3600 * 1000; // una settimana
  const avvio = Date.now();
  let inCorso = false, velo = null;

  function el(tag, classe, testo) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (testo != null) e.textContent = testo;
    return e;
  }
  const bottone = (classe, testo, azione) => {
    const b = el("button", classe, testo);
    b.type = "button";
    b.addEventListener("click", azione);
    return b;
  };

  const io = () => (typeof Cloud !== "undefined" && Cloud.utente ? Cloud.utente.id : "locale");
  const chiave = () => `playbook.copia-sicurezza.${io()}`;
  const impostazioni = () => ({ auto: true, ultima: null, ...(leggiLocale(chiave()) || {}) });
  const salvaImpostazioni = (v) => scriviLocale(chiave(), { ...impostazioni(), ...v });
  const dataBella = (t) => new Date(t).toLocaleString("it-IT", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
  const oggi = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

  /* ---------- Il contenuto della copia ---------- */
  // Campi del playbook che riguardano solo la condivisione (non si copiano)
  const SOLO_CONDIVISIONE = ["proprietario", "permesso", "squadra", "email"];

  async function costruisci() {
    const playbook = Playbook.tutti();
    // Le partite e lo scouting di ogni playbook: prima le aggiorniamo da online
    if (typeof Partite !== "undefined") {
      for (const pb of playbook) { try { await Partite.scarica(pb.id); } catch (e) { /* senza rete: quelle che ci sono */ } }
    }
    const formazioniMie = typeof FormazioniMie !== "undefined" ? FormazioniMie.tutte() : [];
    const voci = playbook.map((pb) => {
      const dati = JSON.parse(JSON.stringify(pb));
      for (const k of SOLO_CONDIVISIONE) delete dati[k];
      const schemi = Dati.tutti().filter((s) => s.playbook === pb.id && !s.bozza);
      const idF = new Set(schemi.map((s) => s.formazione));
      return {
        condiviso: Boolean(pb.proprietario),
        playbook: dati,
        schemi: JSON.parse(JSON.stringify(schemi)),
        formazioni: formazioniMie.filter((f) => idF.has(f.id)),
        partite: typeof Partite !== "undefined" ? Partite.tutte().filter((p) => p.playbook === pb.id && !p.eliminata) : [],
      };
    });
    return {
      tipo: TIPO_COPIA, versione: 1,
      creata: new Date().toISOString(),
      app: typeof VERSIONE_PAGINA !== "undefined" ? VERSIONE_PAGINA : "",
      squadra: typeof Squadra !== "undefined" ? Squadra.nome || "" : "",
      playbook: voci,
    };
  }

  function scaricaFile(dati) {
    const blob = new Blob([JSON.stringify(dati)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `Playbook - copia di sicurezza ${oggi()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 4000);
    return blob.size;
  }

  // Fa la copia adesso (a mano o in automatico)
  async function fai({ automatica = false } = {}) {
    if (inCorso) return;
    inCorso = true;
    try {
      if (typeof salvaInSospeso === "function") salvaInSospeso();
      const dati = await costruisci();
      if (!dati.playbook.length) { if (!automatica) mostraAvviso("Non hai ancora playbook da copiare"); return; }
      const peso = scaricaFile(dati);
      salvaImpostazioni({ ultima: Date.now() });
      const n = dati.playbook.reduce((t, v) => t + v.schemi.length, 0);
      mostraAvviso(`💾 Copia di sicurezza${automatica ? " della settimana" : ""} nei Download: ${dati.playbook.length} ${dati.playbook.length === 1 ? "playbook" : "playbook"}, ${n} schemi (${Math.max(1, Math.round(peso / 1024))} KB)`);
      if (velo) mostra();
    } catch (e) {
      if (!automatica) mostraAvviso("Copia non riuscita: " + e.message);
    } finally {
      inCorso = false;
    }
  }

  /* ---------- In automatico, una volta a settimana ---------- */
  function controlla() {
    const imp = impostazioni();
    if (!imp.auto || inCorso) return;
    if (typeof CODICE_VISTA !== "undefined" && CODICE_VISTA) return; // link dei giocatori: no
    if (!Cloud.utente) return;
    if (!document.getElementById("intro") || !document.getElementById("intro").hidden) return; // ancora all'accesso
    if (typeof Blocco !== "undefined" && Blocco.aperto) return; // lavagna d'accesso aperta
    if (Date.now() - avvio < 20000) return; // prima lasciamo finire la sincronizzazione
    const sync = document.getElementById("stato-sync");
    if (sync && sync.classList.contains("inizio")) return;
    if (imp.ultima && Date.now() - imp.ultima < OGNI) return;
    if (!Playbook.tutti().length || !Dati.tutti().length) return;
    fai({ automatica: true });
  }
  setInterval(controlla, 30000);

  /* ---------- Finestra «Copia di sicurezza» ---------- */
  function apri() {
    chiudi();
    velo = el("div", "quiz-velo");
    velo.id = "sicurezza-pc";
    const foglio = el("div", "quiz-foglio sicurezza-foglio");
    foglio.setAttribute("role", "dialog");
    foglio.setAttribute("aria-label", "Copia di sicurezza");
    const testa = el("div", "quiz-testa");
    testa.appendChild(el("h2", "quiz-titolo", "💾 Copia di sicurezza"));
    const x = bottone("quiz-chiudi", "✕", chiudi);
    x.setAttribute("aria-label", "Chiudi");
    testa.appendChild(x);
    foglio.append(testa, el("div", "quiz-corpo sicurezza-corpo"));
    velo.appendChild(foglio);
    velo.addEventListener("pointerdown", (e) => { if (e.target === velo) chiudi(); });
    document.body.appendChild(velo);
    mostra();
    requestAnimationFrame(() => velo && velo.classList.add("visibile"));
  }

  function mostra() {
    if (!velo) return;
    const corpo = velo.querySelector(".sicurezza-corpo");
    corpo.innerHTML = "";
    const imp = impostazioni();
    corpo.appendChild(el("p", "quiz-testo", "Una volta a settimana, quando apri Playbook su questo computer, scarico da solo un file con tutto: playbook, schemi, formazioni, depth chart, piani, partite e scouting. Lo trovi nella cartella Download."));

    const stato = el("div", "sicurezza-stato");
    const ultima = el("div", "sicurezza-riga");
    ultima.append(el("span", "", "Ultima copia"), el("b", "", imp.ultima ? dataBella(imp.ultima) : "non ancora fatta"));
    stato.appendChild(ultima);
    if (imp.auto) {
      const prossima = el("div", "sicurezza-riga");
      const quando = imp.ultima ? Math.max(Date.now(), imp.ultima + OGNI) : Date.now();
      const giorno = new Date(quando).toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" });
      prossima.append(el("span", "", "Prossima"), el("b", "", imp.ultima && quando > Date.now() + 60000 ? `${giorno}, o la prima volta che apri l'app dopo` : "tra poco, appena l'app ha finito di caricare"));
      stato.appendChild(prossima);
    }
    const auto = el("label", "sicurezza-riga sicurezza-auto");
    const casella = el("input", "interruttore");
    casella.type = "checkbox";
    casella.checked = imp.auto;
    casella.addEventListener("change", () => { salvaImpostazioni({ auto: casella.checked }); mostra(); });
    auto.append(el("span", "", "Copia automatica ogni settimana"), casella);
    stato.appendChild(auto);
    corpo.appendChild(stato);

    const ora = bottone("quiz-pieno sicurezza-ora", inCorso ? "Preparo la copia…" : "⬇︎ Scarica una copia adesso", () => fai());
    ora.disabled = inCorso;
    corpo.appendChild(ora);

    const come = el("div", "sicurezza-come");
    come.appendChild(el("h3", "", "Per ripristinare"));
    come.appendChild(el("p", "", "Pagina «I tuoi playbook» → Importa → scegli il file della copia. Scegli quali playbook riportare: tornano come copie accanto a quelli che hai, con schemi, depth chart, piani e partite. Non si sovrascrive niente."));
    come.appendChild(el("p", "sicurezza-consiglio", "Consiglio: ogni tanto sposta l'ultima copia in un posto sicuro (Google Drive, iCloud o una chiavetta)."));
    corpo.appendChild(come);
  }

  function chiudi() {
    if (!velo) return;
    velo.remove();
    velo = null;
  }
  document.addEventListener("keydown", (e) => {
    if (velo && e.key === "Escape") { e.preventDefault(); e.stopPropagation(); chiudi(); }
  }, true);

  /* ---------- Ripristino da un file di copia ---------- */
  const breve = (iso) => new Date(iso).toLocaleDateString("it-IT", { day: "numeric", month: "short" });

  function apriRipristino(dati) {
    chiudi();
    const voci = (dati.playbook || []).filter((v) => v && v.playbook && Array.isArray(v.schemi));
    if (!voci.length) { mostraAvviso("Nel file non ci sono playbook da ripristinare"); return; }
    const scelti = new Set(voci.map((_, i) => i));
    velo = el("div", "quiz-velo");
    velo.id = "sicurezza-pc";
    const foglio = el("div", "quiz-foglio sicurezza-foglio");
    const testa = el("div", "quiz-testa");
    testa.appendChild(el("h2", "quiz-titolo", "💾 Ripristina dalla copia"));
    const x = bottone("quiz-chiudi", "✕", chiudi);
    x.setAttribute("aria-label", "Chiudi");
    testa.appendChild(x);
    const corpo = el("div", "quiz-corpo sicurezza-corpo");
    corpo.appendChild(el("p", "quiz-testo", `Copia del ${new Date(dati.creata).toLocaleString("it-IT", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })}. I playbook che scegli tornano come copie accanto a quelli che hai: non si sovrascrive niente.`));
    const lista = el("div", "sicurezza-lista");
    const piede = el("div", "multipla-piede");
    const ok = bottone("btn-pieno sicurezza-ripristina", "", () => { const sel = voci.filter((_, i) => scelti.has(i)); chiudi(); ripristina(sel, dati); });
    const aggiorna = () => { ok.textContent = scelti.size ? `Ripristina ${scelti.size} ${scelti.size === 1 ? "playbook" : "playbook"}` : "Ripristina"; ok.disabled = !scelti.size; };
    voci.forEach((v, i) => {
      const riga = el("label", "sicurezza-voce");
      const c = el("input");
      c.type = "checkbox";
      c.checked = true;
      c.addEventListener("change", () => { if (c.checked) scelti.add(i); else scelti.delete(i); aggiorna(); });
      const testi = el("span", "sicurezza-voce-testi");
      testi.appendChild(el("b", "", v.playbook.nome || "Playbook"));
      const partite = (v.partite || []).filter((p) => !p.scout).length, scout = (v.partite || []).filter((p) => p.scout).length;
      const extra = [
        `${v.schemi.length} schemi`,
        (v.playbook.rosa || []).length ? `rosa di ${v.playbook.rosa.length}` : "",
        (v.playbook.piani || []).length ? `${v.playbook.piani.length} ${v.playbook.piani.length === 1 ? "piano" : "piani"}` : "",
        partite ? `${partite} ${partite === 1 ? "partita" : "partite"}` : "", scout ? `${scout} scouting` : "",
        v.condiviso ? "condiviso con te" : "",
      ].filter(Boolean).join(" · ");
      testi.appendChild(el("small", "", extra));
      riga.append(c, testi);
      lista.appendChild(riga);
    });
    corpo.appendChild(lista);
    const dx = el("div", "multipla-piede-dx");
    dx.append(bottone("btn-secondario", "Annulla", chiudi), ok);
    piede.append(el("span", ""), dx);
    aggiorna();
    foglio.append(testa, corpo, piede);
    velo.appendChild(foglio);
    velo.addEventListener("pointerdown", (e) => { if (e.target === velo) chiudi(); });
    document.body.appendChild(velo);
    requestAnimationFrame(() => velo && velo.classList.add("visibile"));
  }

  // Sostituisce gli id vecchi con quelli nuovi in tutto un oggetto (ordine, piani, partite…)
  function rimappa(valore, mappa) {
    if (typeof valore === "string") return mappa.has(valore) ? mappa.get(valore) : valore;
    if (Array.isArray(valore)) return valore.map((v) => rimappa(v, mappa));
    if (valore && typeof valore === "object") {
      const fuori = {};
      for (const [k, v] of Object.entries(valore)) fuori[k] = rimappa(v, mappa);
      return fuori;
    }
    return valore;
  }

  function ripristina(voci, dati) {
    if (!voci.length) return;
    const quando = breve(dati.creata);
    const nomi = new Set(Playbook.tutti().map((p) => p.nome.toLowerCase()));
    let schemiTot = 0, nuoviPb = [];
    for (const v of voci) {
      // Il nome: «Offense (copia del 9 dic)», con un numero se c'è già
      let nome = `${(v.playbook.nome || "Playbook").trim()} (copia del ${quando})`;
      if (nomi.has(nome.toLowerCase())) { let n = 2; while (nomi.has(`${nome} ${n}`.toLowerCase())) n++; nome = `${nome} ${n}`; }
      nomi.add(nome.toLowerCase());
      const formato = FORMATI[v.playbook.formato] ? v.playbook.formato : "11";
      const pb = Playbook.crea({ nome, formato });
      const mappa = new Map([[v.playbook.id, pb.id]]);
      // Formazioni: se sul computer c'è già la stessa, la riusiamo; altrimenti la ricreiamo
      for (const f of v.formazioni || []) {
        if (FormazioniMie.trova(f.id)) continue;
        const nuova = FormazioniMie.crea(f.nome, f.lato, f.formato || formato, f.giocatori);
        mappa.set(f.id, nuova.id);
      }
      // Schemi: id nuovi (le copie non toccano gli originali)
      const adesso = Date.now();
      v.schemi.forEach((s, i) => mappa.set(s.id, Dati.nuovoId() + "r" + i));
      const schemi = v.schemi.map((s, i) => {
        const c = rimappa(JSON.parse(JSON.stringify(s)), mappa);
        delete c.bozza; delete c.nuovo; delete c.modificatoDa;
        c.playbook = pb.id;
        c.modificato = adesso - i;
        return c;
      });
      // Il resto del playbook: rosa, depth chart, protezioni, piani, sezioni, ordine
      const extra = rimappa(JSON.parse(JSON.stringify(v.playbook)), mappa);
      for (const k of ["id", "nome", "formato", "creato", "modificato", ...SOLO_CONDIVISIONE]) delete extra[k];
      Object.assign(pb, extra);
      Playbook.salva(pb);
      Dati.importa(schemi);
      // Partite e scouting
      if (typeof Partite !== "undefined") {
        for (const p of v.partite || []) {
          const c = rimappa(JSON.parse(JSON.stringify(p)), mappa);
          c.id = (p.scout ? "s_" : "g_") + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
          c.playbook = pb.id;
          c.utente = Cloud.utente ? Cloud.utente.id : "locale";
          delete c.eliminata;
          Partite.salva(c);
        }
      }
      schemiTot += schemi.length;
      nuoviPb.push(pb);
    }
    if (typeof disegnaHome === "function") disegnaHome();
    if (typeof festeggiaStemma === "function") festeggiaStemma();
    mostraAvviso(nuoviPb.length === 1
      ? `Ripristinato «${nuoviPb[0].nome}»: ${schemiTot} schemi`
      : `Ripristinati ${nuoviPb.length} playbook: ${schemiTot} schemi`);
  }

  const pulsante = document.getElementById("btn-sicurezza");
  if (pulsante) pulsante.addEventListener("click", apri);

  return { apri, chiudi, fai, costruisci, apriRipristino, controlla, impostazioni };
})();
