/* ==========================================================================
   PIANI PARTITA (computer, solo attacco)
   --------------------------------------------------------------------------
   Menu ⋯ del playbook → «📋 Piani partita…». Per ogni partita un piano:
     pb.piani = [ {
       id, avversario: "Rhinos", data: "2026-10-12", creato, modificato,
       sezioni: [ { id: "1-10", nome: "1° & 10", sit: "1-10", schemi: ["s_…", …] }, … ],
       note: { fronte, coperture, blitz, giocatori, libere }
     } ]
   Si salva nel playbook (come depth chart e protezioni): lo modifica il
   proprietario, lo staff lo vede.
   La schermata ha tre colonne:
   - gli schemi d'attacco del playbook, con quanto hanno funzionato in
     stagione e contro questo avversario (partite.js);
   - le sezioni del piano (le situazioni del call sheet + quelle tue):
     gli schemi si trascinano dentro (o «＋» nella sezione scelta), si
     riordinano, ✕ li toglie; «✨ Suggerisci» riempie una sezione con gli
     schemi di quella situazione che hanno funzionato di più;
   - le note sull'avversario.
   Dal piano: call sheet e wristband (galleria di stampa, «Cosa stampare»)
   e la riunione, sezione per sezione.
   ========================================================================== */
const Piani = (() => {
  let idPb = null, aperto = null, sezioneAttiva = null;
  let filtro = { testo: "", categoria: "", formazione: "" };
  let trascinato = null; // { schema, da: idSezione|null, indice }
  let precompila = ""; // avversario da scrivere nel «Nuovo piano» (dallo scouting)

  const NOTE = [
    ["fronte", "Fronte difensivo di base", "Es. 4-3 Over, 3-4, Nickel sui 3° down"],
    ["coperture", "Coperture", "Es. Cover 3 di base, Cover 1 in red zone"],
    ["blitz", "Quando mandano il blitz", "Es. 3° & lungo, dal lato del TE"],
    ["giocatori", "Giocatori da tenere d'occhio", "Es. #52 MLB, molto veloce sul gioco di corsa"],
    ["libere", "Altre note", ""],
  ];

  function el(tag, classe, testo) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (testo != null) e.textContent = testo;
    return e;
  }
  function bottone(testo, classe, azione, titolo) {
    const b = el("button", classe, testo);
    b.type = "button";
    if (titolo) b.title = titolo;
    b.addEventListener("click", azione);
    return b;
  }

  const pb = () => Playbook.trova(idPb);
  const puoModificare = () => !CODICE_VISTA && Playbook.permesso(idPb) === "proprietario";
  const nuovoId = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const normale = (t) => String(t || "").toLowerCase().replace(/[^a-z0-9à-ù]+/g, " ").trim();
  const dataBreve = (iso) => {
    const d = new Date((iso || "") + "T12:00:00");
    return isNaN(d) ? "" : d.toLocaleDateString("it-IT", { day: "numeric", month: "short", year: "numeric" });
  };
  const titoloPiano = (p) => `vs ${p.avversario || "?"}${p.data ? " · " + dataBreve(p.data) : ""}`;
  const schemiAttacco = () => schemiDelPlaybook(idPb).filter((s) => s.lato === "attacco" && !s.bozza);

  // Le sezioni di partenza: le situazioni del call sheet, con l'apertura per prima
  function sezioniBase() {
    const ordine = ["apertura", ...SITUAZIONI.map((s) => s.id).filter((x) => x !== "apertura")];
    return ordine.map((id) => ({ id, nome: (SITUAZIONI.find((s) => s.id === id) || {}).nome || id, sit: id, schemi: [] }));
  }

  function salva(p) {
    const b = pb();
    if (!b || !puoModificare()) return;
    p.modificato = Date.now();
    b.piani = (b.piani || []).map((x) => (x.id === p.id ? p : x));
    if (!b.piani.some((x) => x.id === p.id)) b.piani.push(p);
    Playbook.salva(b);
    if (playbookCorrente && playbookCorrente.id === idPb) playbookCorrente = Playbook.trova(idPb);
  }

  /* ---------- Statistiche dalle partite (partite.js) ---------- */
  let cacheStat = null;
  function statistiche(p) {
    const scout = typeof Scout !== "undefined" && p ? Scout.tendenze(idPb, p.avversario) : null;
    const chiave = `${idPb}|${p ? normale(p.avversario) : ""}|${Partite.delPlaybook(idPb).length}|${scout ? scout.n : 0}`;
    if (cacheStat && cacheStat.chiave === chiave) return cacheStat;
    const tutte = Partite.delPlaybook(idPb);
    const contro = p && p.avversario ? tutte.filter((x) => normale(x.avversario) === normale(p.avversario)) : [];
    const stagione = Partite.statistiche(tutte).perSchema;
    const vs = Partite.statistiche(contro).perSchema;
    cacheStat = { chiave, stagione, vs, partite: tutte, contro, scout };
    return cacheStat;
  }
  const quota = (t) => (t && t.valide ? Math.round((t.riuscite / t.valide) * 100) : null);

  /* Quello che fa l'avversario in una situazione (scouting.js): la sua
     distribuzione se ci sono almeno 2 azioni, sennò quella di base. */
  function tendenzaPer(st, sit) {
    if (!st.scout || !st.scout.n) return null;
    const d = sit && st.scout.perFascia.get(sit);
    if (d && d.n >= 2) return { d, sit };
    return st.scout.n >= 3 ? { d: st.scout.totale, sit: null } : null;
  }

  /* ---------- Finestra ---------- */
  function finestra() {
    let velo = document.getElementById("piani-pc");
    if (!velo) {
      velo = el("div", "quiz-velo");
      velo.id = "piani-pc";
      velo.hidden = true;
      const foglio = el("div", "quiz-foglio piani-foglio");
      const testa = el("div", "quiz-testa");
      testa.appendChild(el("h2", "quiz-titolo"));
      const x = bottone("✕", "quiz-chiudi", chiudi);
      x.setAttribute("aria-label", "Chiudi");
      testa.appendChild(x);
      foglio.append(testa, el("div", "quiz-corpo"));
      velo.appendChild(foglio);
      velo.addEventListener("click", (e) => { if (e.target === velo) chiudi(); });
      document.addEventListener("keydown", (e) => {
        if (velo.hidden) return;
        e.stopPropagation();
        if (e.key === "Escape") {
          e.preventDefault();
          if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) document.activeElement.blur();
          else if (aperto) { aperto = null; mostra(); } else chiudi();
        }
      }, true);
      document.body.appendChild(velo);
    }
    return velo;
  }

  function apri(playbook, idPiano = null, { nuovo = "" } = {}) {
    if (!playbook) return;
    precompila = nuovo;
    if (typeof salvaInSospeso === "function" && !CODICE_VISTA) salvaInSospeso();
    idPb = playbook.id;
    aperto = idPiano;
    cacheStat = null;
    const velo = finestra();
    velo.hidden = false;
    requestAnimationFrame(() => velo.classList.add("visibile"));
    mostra();
    Partite.scarica(idPb).then(() => { cacheStat = null; if (!velo.hidden) mostra(); }).catch(() => { /* senza rete: le partite sul computer */ });
  }
  function chiudi() {
    const velo = document.getElementById("piani-pc");
    if (!velo || velo.hidden) return;
    if (document.activeElement && velo.contains(document.activeElement)) document.activeElement.blur();
    velo.classList.remove("visibile");
    setTimeout(() => { velo.hidden = true; }, 200);
  }

  function mostra() {
    const velo = finestra();
    const p = aperto && ((pb() || {}).piani || []).find((x) => x.id === aperto);
    if (aperto && !p) aperto = null;
    velo.querySelector(".quiz-titolo").textContent = p ? `📋 Piano ${titoloPiano(p)}` : `📋 Piani partita · ${(pb() || {}).nome || ""}`;
    velo.querySelector(".piani-foglio").classList.toggle("aperto", Boolean(p));
    const corpo = velo.querySelector(".quiz-corpo");
    const scorri = corpo.scrollTop;
    corpo.innerHTML = "";
    if (p) mostraPiano(corpo, p); else mostraElenco(corpo);
    corpo.scrollTop = scorri;
  }

  /* ---------- Elenco dei piani ---------- */
  function mostraElenco(corpo) {
    const lista = [...((pb() || {}).piani || [])].sort((a, b) => (b.data || "").localeCompare(a.data || "") || b.creato - a.creato);
    if (puoModificare()) {
      const form = el("form", "piani-nuovo");
      const avv = el("input");
      avv.placeholder = "Avversario (es. Rhinos)";
      avv.maxLength = 40;
      if (precompila) { avv.value = precompila; setTimeout(() => data.focus()); } // resta finché non crei il piano
      avv.setAttribute("aria-label", "Avversario");
      const data = el("input");
      data.type = "date";
      data.setAttribute("aria-label", "Data della partita");
      const base = el("select");
      base.setAttribute("aria-label", "Parti da");
      base.appendChild(new Option("Parti da zero", ""));
      for (const x of lista) base.appendChild(new Option(`Copia il piano ${titoloPiano(x)}`, x.id));
      const ok = el("button", "quiz-pieno", "＋ Nuovo piano");
      ok.type = "submit";
      form.append(avv, data, base, ok);
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        if (!avv.value.trim()) { avv.focus(); return; }
        precompila = "";
        const da = lista.find((x) => x.id === base.value);
        const p = {
          id: nuovoId("pp_"), avversario: avv.value.trim().slice(0, 40), data: data.value || "",
          creato: Date.now(), modificato: Date.now(),
          sezioni: da ? JSON.parse(JSON.stringify(da.sezioni)) : sezioniBase(),
          note: da ? { ...da.note } : {},
        };
        salva(p);
        aperto = p.id;
        sezioneAttiva = null;
        mostra();
      });
      corpo.appendChild(form);
    }
    if (!lista.length) {
      corpo.appendChild(el("p", "quiz-testo", puoModificare()
        ? "Ancora nessun piano. Scrivi l'avversario e la data della prossima partita e premi «＋ Nuovo piano»: dentro trovi le situazioni del call sheet (Apertura, 1° & 10, 3° & corto, Red zone…) da riempire con i tuoi schemi."
        : "Ancora nessun piano partita in questo playbook."));
      return;
    }
    const ul = el("div", "piani-elenco");
    for (const p of lista) {
      const n = new Set(p.sezioni.flatMap((s) => s.schemi)).size;
      const carta = el("div", "piani-carta");
      const apri = bottone("", "piani-carta-apri", () => { aperto = p.id; sezioneAttiva = null; mostra(); });
      apri.appendChild(el("strong", "", `vs ${p.avversario}`));
      apri.appendChild(el("span", "", `${p.data ? dataBreve(p.data) + " · " : ""}${n} ${n === 1 ? "schema" : "schemi"}`));
      carta.appendChild(apri);
      if (puoModificare()) {
        const via = bottone("Elimina…", "quiz-link distruttivo", () => {
          if (via.dataset.conferma !== "1") { via.dataset.conferma = "1"; via.textContent = "Sicuro? Clicca di nuovo"; return; }
          const b = pb();
          b.piani = (b.piani || []).filter((x) => x.id !== p.id);
          Playbook.salva(b);
          mostra();
          mostraAvviso(`Piano ${titoloPiano(p)} eliminato`);
        });
        carta.appendChild(via);
      }
      ul.appendChild(carta);
    }
    corpo.appendChild(ul);
  }

  /* ---------- Il piano: tre colonne ---------- */
  function mostraPiano(corpo, p) {
    const modifica = puoModificare();
    const st = statistiche(p);
    // Barra: torna all'elenco, avversario, data, stampa, presenta
    const barra = el("div", "piani-barra");
    barra.appendChild(bottone("‹ Piani", "quiz-secondario", () => { aperto = null; mostra(); }));
    const avv = el("input", "piani-avversario");
    avv.value = p.avversario;
    avv.maxLength = 40;
    avv.disabled = !modifica;
    avv.setAttribute("aria-label", "Avversario");
    avv.addEventListener("change", () => { if (avv.value.trim()) { p.avversario = avv.value.trim(); salva(p); cacheStat = null; mostra(); } else avv.value = p.avversario; });
    const data = el("input", "piani-data");
    data.type = "date";
    data.value = p.data || "";
    data.disabled = !modifica;
    data.setAttribute("aria-label", "Data");
    data.addEventListener("change", () => { p.data = data.value; salva(p); mostra(); });
    barra.append(avv, data);
    const tot = new Set(p.sezioni.flatMap((s) => s.schemi)).size;
    barra.appendChild(el("span", "piani-conta", `${tot} ${tot === 1 ? "schema" : "schemi"}`));
    barra.appendChild(bottone("🖨 Stampa", "quiz-secondario", () => stampa(p), "Call sheet o wristband di questo piano"));
    barra.appendChild(bottone("📽 Presenta", "quiz-pieno", () => presenta(p), "Modalità riunione: gli schemi del piano, sezione per sezione"));
    corpo.appendChild(barra);
    if (st.contro.length) {
      corpo.appendChild(el("p", "piani-nota", `Contro ${p.avversario} avete già giocato ${st.contro.length} ${st.contro.length === 1 ? "partita" : "partite"}: accanto agli schemi vedi come sono andati («vs»).`));
    }

    const griglia = el("div", "piani-griglia");
    griglia.append(colonnaSchemi(p, st, modifica), colonnaSezioni(p, st, modifica), colonnaNote(p, modifica));
    corpo.appendChild(griglia);
  }

  // Indicatori: stagione e contro questo avversario
  function indicatori(s, st) {
    const box = el("span", "piani-indicatori");
    const t = st.stagione.get(s.id), v = st.vs.get(s.id);
    const q = quota(t);
    if (q != null) {
      const b = el("span", "piani-quota " + (q >= 60 ? "bene" : q >= 40 ? "medio" : "male"), `${q}%`);
      b.title = `Stagione: riuscito ${t.riuscite} volte su ${t.valide}`;
      box.appendChild(b);
    }
    if (v && v.valide) {
      const b = el("span", "piani-quota vs", `vs ${v.riuscite}/${v.valide}`);
      b.title = "Contro questo avversario: riuscito / chiamato";
      box.appendChild(b);
    }
    return box;
  }

  function colonnaSchemi(p, st, modifica) {
    const col = el("section", "piani-col piani-col-schemi");
    col.appendChild(el("h3", "", "Schemi d'attacco"));
    const cerca = el("input", "piani-cerca");
    cerca.type = "search";
    cerca.placeholder = "Cerca…";
    cerca.value = filtro.testo;
    cerca.setAttribute("aria-label", "Cerca uno schema");
    const filtri = el("div", "piani-filtri");
    const cat = el("select");
    cat.setAttribute("aria-label", "Categoria");
    cat.appendChild(new Option("Tutte le categorie", ""));
    for (const c of CATEGORIE.attacco || []) cat.appendChild(new Option(`${c.icona} ${c.nome}`, c.id));
    cat.value = filtro.categoria;
    const form = el("select");
    form.setAttribute("aria-label", "Formazione");
    form.appendChild(new Option("Tutte le formazioni", ""));
    const formazioni = [...new Map(schemiAttacco().map((s) => [chiaveFormazione(s), nomeFormazione(s)])).entries()];
    for (const [k, n] of formazioni.sort((a, b) => a[1].localeCompare(b[1]))) form.appendChild(new Option(n, k));
    form.value = filtro.formazione;
    filtri.append(cat, form);
    col.append(cerca, filtri);

    const lista = el("div", "piani-schemi");
    const usati = new Map();
    for (const s of p.sezioni) for (const id of s.schemi) usati.set(id, (usati.get(id) || 0) + 1);
    const disegna = () => {
      lista.innerHTML = "";
      const t = normale(filtro.testo);
      const schemi = schemiAttacco().filter((s) =>
        (!t || normale(s.nome).includes(t) || normale(nomeFormazione(s)).includes(t) || String(s.chiamata || "") === t)
        && (!filtro.categoria || s.categoria === filtro.categoria)
        && (!filtro.formazione || chiaveFormazione(s) === filtro.formazione))
        .sort((a, b) => (a.chiamata || 9999) - (b.chiamata || 9999) || (a.nome || "").localeCompare(b.nome || ""));
      for (const s of schemi) lista.appendChild(rigaSchema(s, st, { modifica, usato: usati.get(s.id) || 0, p }));
      if (!schemi.length) lista.appendChild(el("p", "piani-nota", "Nessuno schema con questi filtri."));
    };
    cerca.addEventListener("input", () => { filtro.testo = cerca.value; disegna(); });
    cat.addEventListener("change", () => { filtro.categoria = cat.value; disegna(); });
    form.addEventListener("change", () => { filtro.formazione = form.value; disegna(); });
    disegna();
    col.appendChild(lista);
    return col;
  }

  function rigaSchema(s, st, { modifica, usato = 0, p, sezione = null, indice = -1 }) {
    const riga = el("div", "piani-riga" + (usato ? " usato" : ""));
    riga.appendChild(el("span", "piani-chiamata", s.chiamata ? String(s.chiamata) : "–"));
    const testi = el("span", "piani-testi");
    testi.appendChild(el("span", "piani-nome", s.nome || "Senza nome"));
    const cat = categoriaDi(s);
    testi.appendChild(el("span", "piani-sotto", [nomeFormazione(s), cat ? `${cat.icona} ${cat.nome}` : ""].filter(Boolean).join(" · ")));
    riga.appendChild(testi);
    // «Funziona contro» (scouting.js): evidenziate le difese che l'avversario usa nella sezione scelta
    if (s.contro && s.contro.length && typeof Scout !== "undefined") {
      const t = tendenzaPer(st, (sezioneScelta(p) || {}).sit);
      const q = t ? Scout.quote(t.d) : {};
      const chips = el("span", "piani-contro");
      for (const id of s.contro.slice(0, 5)) {
        const v = Scout.voce(id);
        const c = el("span", "piani-contro-chip" + ((q[id] || 0) >= 0.25 ? " colpito" : ""), v.sigla);
        c.title = `Funziona contro: ${v.nome}${q[id] ? ` · l'avversario la usa nel ${Math.round(q[id] * 100)}%` : ""}`;
        chips.appendChild(c);
      }
      riga.appendChild(chips);
    }
    riga.appendChild(indicatori(s, st));
    if (usato && !sezione) riga.appendChild(el("span", "piani-usato", usato > 1 ? `✓${usato}` : "✓"));
    if (modifica) {
      riga.draggable = true;
      riga.addEventListener("dragstart", (e) => {
        trascinato = { id: s.id, da: sezione ? sezione.id : null, indice };
        e.dataTransfer.effectAllowed = sezione ? "move" : "copy";
        e.dataTransfer.setData("text/plain", s.id);
        riga.classList.add("in-trascinamento");
      });
      riga.addEventListener("dragend", () => { trascinato = null; riga.classList.remove("in-trascinamento"); });
      if (sezione) {
        riga.appendChild(bottone("✕", "piani-togli", () => {
          sezione.schemi.splice(indice, 1); salva(p); mostra();
        }, "Togli dalla sezione"));
      } else {
        const piu = bottone("＋", "piani-aggiungi", () => aggiungi(p, s.id), "Aggiungi alla sezione scelta");
        riga.appendChild(piu);
      }
    }
    return riga;
  }

  function sezioneScelta(p) {
    return p.sezioni.find((x) => x.id === sezioneAttiva) || p.sezioni[0];
  }

  function aggiungi(p, id, sezione = sezioneScelta(p), posizione = null) {
    if (!sezione) return;
    if (sezione.schemi.includes(id) && posizione == null) { mostraAvviso(`Già in «${sezione.nome}»`); return; }
    const i = posizione == null ? sezione.schemi.length : posizione;
    sezione.schemi.splice(i, 0, id);
    salva(p);
    mostra();
  }

  function colonnaSezioni(p, st, modifica) {
    const col = el("section", "piani-col piani-col-sezioni");
    col.appendChild(el("h3", "", "Il piano"));
    if (modifica) col.appendChild(el("p", "piani-nota", "Trascina gli schemi nelle sezioni (o ＋ per la sezione evidenziata). Trascinandoli si riordinano; lo stesso schema può stare in più sezioni."));
    const tutti = new Map(schemiAttacco().map((s) => [s.id, s]));
    const attiva = sezioneScelta(p);
    for (const sez of p.sezioni) {
      const box = el("div", "piani-sezione" + (sez === attiva ? " attiva" : ""));
      const testa = el("div", "piani-sezione-testa");
      const nome = bottone(sez.nome, "piani-sezione-nome", () => { sezioneAttiva = sez.id; mostra(); }, "Scegli questa sezione per ＋");
      testa.appendChild(nome);
      testa.appendChild(el("span", "piani-sezione-conta", String(sez.schemi.length)));
      if (modifica && sez.sit) testa.appendChild(bottone("✨ Suggerisci", "piani-mini", () => suggerisci(p, sez, st),
        "Aggiunge gli schemi di questa situazione che hanno funzionato di più (e quelli segnati con questa situazione)"));
      if (modifica && !sez.sit) {
        testa.appendChild(bottone("✎", "piani-mini", () => {
          const n = prompt("Nome della sezione", sez.nome);
          if (n && n.trim()) { sez.nome = n.trim().slice(0, 40); salva(p); mostra(); }
        }, "Rinomina"));
        testa.appendChild(bottone("🗑", "piani-mini", () => {
          p.sezioni = p.sezioni.filter((x) => x !== sez); salva(p); mostra();
        }, "Elimina la sezione"));
      }
      if (modifica && sez.schemi.length) testa.appendChild(bottone("Svuota", "piani-mini", () => {
        const prima = [...sez.schemi];
        sez.schemi = []; salva(p); mostra();
        mostraAvviso(`«${sez.nome}» svuotata`, () => { sez.schemi = prima; salva(p); mostra(); });
      }));
      box.appendChild(testa);
      const lista = el("div", "piani-sezione-schemi");
      sez.schemi.forEach((id, i) => {
        const s = tutti.get(id);
        if (!s) return;
        const r = rigaSchema(s, st, { modifica, p, sezione: sez, indice: i });
        lista.appendChild(r);
      });
      if (!sez.schemi.length) lista.appendChild(el("p", "piani-vuota", modifica ? "Trascina qui gli schemi" : "Vuota"));
      box.appendChild(lista);
      if (modifica) accettaTrascinamento(box, lista, p, sez);
      col.appendChild(box);
    }
    if (modifica) {
      const form = el("form", "piani-nuova-sezione");
      const n = el("input");
      n.placeholder = "Nuova sezione (es. Contro il blitz)";
      n.maxLength = 40;
      const ok = el("button", "quiz-secondario", "＋ Sezione");
      ok.type = "submit";
      form.append(n, ok);
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        if (!n.value.trim()) { n.focus(); return; }
        const sez = { id: nuovoId("ps_"), nome: n.value.trim().slice(0, 40), sit: null, schemi: [] };
        p.sezioni.push(sez);
        sezioneAttiva = sez.id;
        salva(p);
        mostra();
      });
      col.appendChild(form);
    }
    return col;
  }

  // Trascinamento: dall'elenco (copia) o da una sezione (sposta), nel punto giusto
  function accettaTrascinamento(box, lista, p, sez) {
    const posizione = (e) => {
      const righe = [...lista.querySelectorAll(".piani-riga")];
      const i = righe.findIndex((r) => e.clientY < r.getBoundingClientRect().top + r.offsetHeight / 2);
      return i < 0 ? righe.length : i;
    };
    box.addEventListener("dragover", (e) => {
      if (!trascinato) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = trascinato.da ? "move" : "copy";
      box.classList.add("bersaglio");
      lista.querySelectorAll(".piani-riga").forEach((r, i) => r.classList.toggle("prima-di", i === posizione(e)));
    });
    box.addEventListener("dragleave", (e) => {
      if (!box.contains(e.relatedTarget)) { box.classList.remove("bersaglio"); lista.querySelectorAll(".prima-di").forEach((r) => r.classList.remove("prima-di")); }
    });
    box.addEventListener("drop", (e) => {
      e.preventDefault();
      box.classList.remove("bersaglio");
      if (!trascinato) return;
      let i = posizione(e);
      const { id, da, indice } = trascinato;
      trascinato = null;
      if (da) {
        const origine = p.sezioni.find((x) => x.id === da);
        if (origine) {
          origine.schemi.splice(indice, 1);
          if (origine === sez && indice < i) i--;
        }
      } else if (sez.schemi.includes(id)) {
        // Già nella sezione: lo sposta nel punto scelto
        const j = sez.schemi.indexOf(id);
        sez.schemi.splice(j, 1);
        if (j < i) i--;
      }
      if (da && da !== sez.id && sez.schemi.includes(id)) { salva(p); mostra(); return; } // c'era già: niente doppioni
      sez.schemi.splice(i, 0, id);
      sezioneAttiva = sez.id;
      salva(p);
      mostra();
    });
  }

  /* «✨ Suggerisci»: gli schemi di quella situazione, prima quelli che hanno
     funzionato di più (riuscita «prudente», partite.js), poi quelli segnati
     con quella situazione nell'editor. Fino a 8 in tutto nella sezione. */
  function suggerisci(p, sez, st) {
    const resa = Partite.consigli(st.partite, [sez.sit]);
    // Lo scouting dell'avversario: cosa fa in questa situazione
    const tend = typeof Scout !== "undefined" ? tendenzaPer(st, sez.sit) : null;
    const q = tend ? Scout.quote(tend.d) : {};
    const bonus = (s) => (tend ? Scout.bonus(s, q) : 0);
    const candidati = schemiAttacco().filter((s) => !sez.schemi.includes(s.id)
      && ((s.situazioni || []).includes(sez.sit) || resa.has(s.id) || bonus(s) >= 0.3));
    const punti = (s) => {
      const t = resa.get(s.id);
      const base = t ? Partite.punteggio(t) : 0.5;
      return base + 0.5 * bonus(s) + ((s.situazioni || []).includes(sez.sit) ? 0.05 : 0);
    };
    candidati.sort((a, b) => punti(b) - punti(a) || (a.chiamata || 9999) - (b.chiamata || 9999));
    if (sez.sit === "apertura") candidati.sort((a, b) => (a.chiamata || 9999) - (b.chiamata || 9999));
    const posto = Math.max(0, 8 - sez.schemi.length);
    const nuovi = candidati.slice(0, posto || 3).map((s) => s.id);
    if (!nuovi.length) {
      mostraAvviso(`Niente da suggerire per «${sez.nome}»: segna la situazione negli schemi (pannello «Partita») o gioca qualche partita`);
      return;
    }
    const prima = [...sez.schemi];
    sez.schemi.push(...nuovi);
    sezioneAttiva = sez.id;
    salva(p);
    mostra();
    const perche = tend ? ` · contro ${p.avversario}${tend.sit ? "" : " (di base)"}: ${testoTendenza(tend.d)}` : "";
    mostraAvviso(`${nuovi.length} ${nuovi.length === 1 ? "schema suggerito" : "schemi suggeriti"} in «${sez.nome}»${perche}`, () => { sez.schemi = prima; salva(p); mostra(); });
  }

  // «Cover 1 55%, blitz 64%»
  function testoTendenza(d) {
    const c = Scout.prima(d.cop);
    return [c && d.copN ? `${Scout.nomeCopertura(c[0])} ${Scout.pct(c[1], d.copN)}%` : "", d.pressN ? `blitz ${Scout.pct(d.blitz, d.pressN)}%` : ""].filter(Boolean).join(", ");
  }

  // Le tendenze dallo scouting, in cima alle note
  function boxScouting(p, modifica) {
    const box = el("div", "piani-scouting");
    if (typeof Scout === "undefined") return box;
    const t = statistiche(p).scout;
    if (!t || !t.n) {
      box.appendChild(el("p", "piani-nota", `Nessuno scouting di ${p.avversario}. Con lo scouting, «✨ Suggerisci» mette prima gli schemi che battono quello che fanno.`));
      if (modifica || Playbook.permesso(idPb) === "modifica") box.appendChild(bottone(`🔎 Fai lo scouting di ${p.avversario}`, "piani-mini", () => { chiudi(); setTimeout(() => ScoutPC.apri(pb(), p.avversario), 220); }));
      return box;
    }
    box.appendChild(el("strong", "", `🔎 Dallo scouting · ${t.n} azioni`));
    const ul = el("ul");
    for (const fr of t.frasi.slice(0, 8)) ul.appendChild(el("li", "", fr.testo));
    if (!t.frasi.length) ul.appendChild(el("li", "", "Ancora poche azioni per dire qualcosa."));
    box.appendChild(ul);
    const azioni = el("div", "piani-scouting-azioni");
    azioni.appendChild(bottone("Apri lo scouting", "piani-mini", () => { chiudi(); setTimeout(() => ScoutPC.apri(pb(), p.avversario), 220); }));
    if (modifica && t.frasi.length) azioni.appendChild(bottone("Riempi le note dalle tendenze", "piani-mini", () => riempiNote(p, t)));
    box.appendChild(azioni);
    return box;
  }

  function riempiNote(p, t) {
    const prima = { ...(p.note || {}) };
    p.note = p.note || {};
    const f = Scout.prima(t.totale.fronti);
    const fronte = f ? `${Scout.nomeFronte(f[0])} (${Scout.pct(f[1], t.totale.frontiN)}%)` : "";
    const cop = [...t.totale.cop.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3)
      .map(([id, k]) => `${Scout.nomeCopertura(id)} ${Scout.pct(k, t.totale.copN)}%`).join(", ");
    const blitz = t.frasi.filter((x) => x.fascia && /blitz/.test(x.testo)).map((x) => x.testo).join(" · ")
      || (t.totale.pressN ? `Blitz nel ${Scout.pct(t.totale.blitz, t.totale.pressN)}% delle azioni` : "");
    const aggiungi = (k, v) => { if (v && !(p.note[k] || "").includes(v)) p.note[k] = [p.note[k], v].filter(Boolean).join("\n"); };
    aggiungi("fronte", fronte);
    aggiungi("coperture", cop);
    aggiungi("blitz", blitz);
    salva(p);
    mostra();
    mostraAvviso("Note riempite dallo scouting", () => { p.note = prima; salva(p); mostra(); });
  }

  function colonnaNote(p, modifica) {
    const col = el("section", "piani-col piani-col-note");
    col.appendChild(el("h3", "", `Note su ${p.avversario}`));
    col.appendChild(boxScouting(p, modifica));
    p.note = p.note || {};
    for (const [k, etichetta, esempio] of NOTE) {
      const l = el("label", "piani-campo-nota");
      l.appendChild(el("span", "", etichetta));
      const t = el("textarea");
      t.rows = k === "libere" ? 5 : 2;
      t.maxLength = 600;
      t.placeholder = esempio;
      t.value = p.note[k] || "";
      t.disabled = !modifica;
      t.addEventListener("change", () => { p.note[k] = t.value.trim(); salva(p); });
      l.appendChild(t);
      col.appendChild(l);
    }
    col.appendChild(el("p", "piani-nota", "Le note escono in testa al call sheet del piano."));
    return col;
  }

  /* ---------- Stampa e riunione ---------- */
  function stampa(p) {
    chiudi();
    opzioniStampa.cosa = "piano:" + p.id;
    setTimeout(() => apriFoglioStampa(), 220);
  }

  function presenta(p) {
    const tutti = new Map(schemiAttacco().map((s) => [s.id, s]));
    const lista = p.sezioni.flatMap((sez) => sez.schemi.map((id) => tutti.get(id)).filter(Boolean).map((s) => ({ schema: s, etichetta: sez.nome })));
    if (!lista.length) { mostraAvviso("Il piano è vuoto: aggiungi qualche schema"); return; }
    chiudi();
    setTimeout(() => Riunione.apri({ schemi: lista, titolo: `Piano ${titoloPiano(p)}` }), 220);
  }

  /* ---------- Per la stampa (stampa.js / partita.js) ---------- */
  function daCosa(cosa) {
    if (!String(cosa || "").startsWith("piano:") || !playbookCorrente) return null;
    const b = Playbook.trova(playbookCorrente.id) || playbookCorrente;
    return ((b && b.piani) || []).find((x) => x.id === cosa.slice(6)) || null;
  }
  // Gli schemi del piano, nell'ordine del piano, senza doppioni
  function schemiDelPiano(p) {
    const tutti = new Map(schemiDelPlaybook().map((s) => [s.id, s]));
    return [...new Set(p.sezioni.flatMap((s) => s.schemi))].map((id) => tutti.get(id)).filter(Boolean);
  }
  // I riquadri del call sheet: le sezioni del piano
  function riquadri(p, schemi) {
    const ammessi = new Set(schemi.map((s) => s.id));
    const tutti = new Map(schemiDelPlaybook().map((s) => [s.id, s]));
    return p.sezioni.map((sez) => ({ nome: sez.nome, schemi: sez.schemi.filter((id) => ammessi.has(id)).map((id) => tutti.get(id)).filter(Boolean) }))
      .filter((r) => r.schemi.length);
  }
  function testoNote(p) {
    const n = p.note || {};
    return NOTE.map(([k, etichetta]) => (n[k] ? `${etichetta}: ${n[k]}` : "")).filter(Boolean).join(" · ");
  }

  return { apri, chiudi, daCosa, schemiDelPiano, riquadri, titoloPiano, testoNote };
})();
