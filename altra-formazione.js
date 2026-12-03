/* ==========================================================================
   STESSO SCHEMA DA UN'ALTRA FORMAZIONE (computer)
   --------------------------------------------------------------------------
   «Stesso schema da un'altra formazione…» (pannello dello schema, Ctrl+K,
   o dalla scelta di più schemi): scegli una o più formazioni e l'app crea
   schemi NUOVI con lo stesso concetto: ogni giocatore della formazione
   nuova prende la traccia (route, blocco, motion…) e il compito della linea
   del giocatore che fa lo stesso lavoro nello schema di partenza.
   Chi prende cosa: prima la stessa sigla (X → X, LT → LT), poi lo stesso
   ruolo (un ricevitore da un ricevitore, un back da un back), scegliendo il
   più vicino come posizione. Se un giocatore passa dall'altra parte del
   pallone, la sua traccia si gira a specchio (un Out resta un Out verso
   l'esterno). L'originale non cambia.
   Prima di creare vedi l'anteprima di ogni schema nuovo e chi è rimasto
   senza posto o senza compito.
   ========================================================================== */
const AltraFormazione = (() => {
  let velo = null, sorgenti = [], scelte = new Set();

  function el(tag, classe, testo) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (testo != null) e.textContent = testo;
    return e;
  }
  const C = () => (typeof CENTRO !== "undefined" ? CENTRO : LARGHEZZA_CAMPO / 2);
  const lato = (x) => (Math.abs(x - C()) < 1 ? 0 : Math.sign(x - C()));
  const gruppo = (s, g) => ruoloDi(s.lato, g.etichetta);
  const haCompito = (g) => Boolean(g.traccia || g.compito || g.uomo);

  /* ---------- Chi prende il posto di chi ---------- */
  function abbina(schema, nuovi) {
    const vecchi = schema.giocatori || [];
    const n = Math.max(vecchi.length, nuovi.length);
    const NO = 1e6;
    const costi = [];
    for (let i = 0; i < n; i++) {
      const riga = [];
      for (let j = 0; j < n; j++) {
        const v = vecchi[i], t = nuovi[j];
        if (!v || !t) { riga.push(5000); continue; } // posto vuoto: meglio abbinare, se si può
        let c;
        if (v.etichetta === t.etichetta) c = 0;
        else if (gruppo(schema, v) === gruppo(schema, t)) c = 30;
        else { riga.push(NO); continue; }
        c += Math.abs(v.x - t.x) * 0.8 + Math.abs(v.y - t.y) * 0.4;
        if (lato(v.x) && lato(t.x) && lato(v.x) !== lato(t.x)) c += 6; // cambiare lato costa un po'
        if (!haCompito(v)) c += 1; // a parità, prima chi ha qualcosa da fare
        riga.push(c);
      }
      costi.push(riga);
    }
    const scelta = Coperture.ungherese(costi);
    const coppie = new Map(); // vecchio → nuovo
    vecchi.forEach((v, i) => {
      const j = scelta[i];
      if (j != null && j >= 0 && j < nuovi.length && costi[i][j] < NO) coppie.set(v, nuovi[j]);
    });
    return coppie;
  }

  function specchia(traccia) {
    traccia.punti.forEach((p) => { p.dx = -p.dx; });
    (traccia.rami || []).forEach((r) => r.punti.forEach((p) => { p.dx = -p.dx; }));
    if (traccia.zona && traccia.zona.angolo) traccia.zona.angolo = -traccia.zona.angolo;
  }
  function tieniInCampo(t, traccia) {
    const fix = (p) => { const d = dentroCampo(t, p.dx, p.dy); p.dx = d.dx; p.dy = d.dy; };
    traccia.punti.forEach(fix);
    (traccia.rami || []).forEach((r) => r.punti.forEach(fix));
  }

  /* Lo schema nuovo (senza salvarlo): { schema, senzaPosto, senzaCompito } */
  function costruisci(sorgente, idFormazione) {
    const nuovi = giocatoriDaFormazione(sorgente.lato, idFormazione);
    const coppie = abbina(sorgente, nuovi);
    const presi = new Set();
    const senzaPosto = [];
    for (const v of sorgente.giocatori || []) {
      const t = coppie.get(v);
      if (!t) { if (haCompito(v)) senzaPosto.push(v.etichetta); continue; }
      presi.add(t);
      // Tutto quello che il giocatore aveva (traccia, compito, uomo, numero…), tranne il posto
      for (const [k, val] of Object.entries(v)) {
        if (["id", "etichetta", "x", "y", "forma"].includes(k)) continue;
        t[k] = JSON.parse(JSON.stringify(val));
      }
      if (t.traccia) {
        if (lato(v.x) && lato(t.x) && lato(v.x) !== lato(t.x)) specchia(t.traccia);
        tieniInCampo(t, t.traccia);
      }
    }
    const senzaCompito = nuovi.filter((t) => !presi.has(t) && ruoloDi(sorgente.lato, t.etichetta) !== "linea" && !(sorgente.lato === "attacco" && ruoloDi("attacco", t.etichetta) === "qb")).map((t) => t.etichetta);
    const schema = JSON.parse(JSON.stringify(sorgente));
    schema.formazione = idFormazione;
    schema.giocatori = nuovi;
    schema.ribaltato = false;
    schema.bloccato = false;
    delete schema.chiamata; // il numero di chiamata resta all'originale
    delete schema.bozza;
    delete schema.nuovo;
    const nomeF = nomeFormazione(schema);
    schema.nome = `${sorgente.nome || "Schema"} · ${nomeF}`;
    return { schema, senzaPosto, senzaCompito, nomeF };
  }

  /* ---------- Finestra ---------- */
  function formazioniPer(s) {
    const formato = formatoDi(s).id;
    const pronte = formazioniPronte(s.lato, formato).map((f) => ({ id: f.id, nome: f.nome, mia: false }));
    const mie = FormazioniMie.perLato(s.lato, formato).map((f) => ({ id: f.id, nome: f.nome, mia: true }));
    return [...mie, ...pronte];
  }

  function apri(ids) {
    if (!playbookCorrente || (typeof modificheVietate === "function" && modificheVietate())) return;
    if (typeof salvaInSospeso === "function") salvaInSospeso();
    const lista = (Array.isArray(ids) && ids.length ? ids : schemaCorrente ? [schemaCorrente.id] : [])
      .map((id) => (schemaCorrente && schemaCorrente.id === id ? schemaCorrente : Dati.trova(id))).filter((s) => s && (s.giocatori || []).length);
    if (!lista.length) { mostraAvviso("Lo schema non ha ancora giocatori"); return; }
    const lati = new Set(lista.map((s) => s.lato + "|" + formatoDi(s).id));
    if (lati.size > 1) { mostraAvviso("Scegli schemi dello stesso lato e dello stesso formato"); return; }
    if (lista[0].lato === "speciali") { mostraAvviso("Per gli special teams non serve: cambia direttamente l'unità"); return; }
    sorgenti = lista;
    scelte = new Set();
    chiudi();
    velo = el("div", "quiz-velo altra-velo");
    velo.id = "altra-formazione-pc";
    const foglio = el("div", "quiz-foglio altra-foglio");
    foglio.setAttribute("role", "dialog");
    const testa = el("div", "quiz-testa");
    testa.appendChild(el("h2", "quiz-titolo", "⇄ Stesso schema da un'altra formazione"));
    const x = el("button", "quiz-chiudi", "✕");
    x.type = "button";
    x.setAttribute("aria-label", "Chiudi");
    x.addEventListener("click", chiudi);
    testa.appendChild(x);
    const corpo = el("div", "quiz-corpo altra-corpo");
    const piede = el("div", "multipla-piede");
    foglio.append(testa, corpo, piede);
    velo.appendChild(foglio);
    velo.addEventListener("pointerdown", (e) => { if (e.target === velo) chiudi(); });
    velo.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); chiudi(); } });
    document.body.appendChild(velo);
    mostra();
    requestAnimationFrame(() => velo && velo.classList.add("visibile"));
  }

  function mostra() {
    const corpo = velo.querySelector(".altra-corpo");
    const piede = velo.querySelector(".multipla-piede");
    corpo.innerHTML = "";
    piede.innerHTML = "";
    const primo = sorgenti[0];
    corpo.appendChild(el("p", "multipla-aiuto", sorgenti.length === 1
      ? `«${primo.nome || "Senza nome"}» (${nomeFormazione(primo)}): scegli le formazioni. Per ognuna nasce uno schema nuovo con le stesse tracce; l'originale non cambia.`
      : `${sorgenti.length} schemi scelti: per ogni formazione che spunti nasce una copia di ognuno. L'anteprima mostra il primo («${primo.nome || "Senza nome"}»).`));
    const griglia = el("div", "altra-griglia");
    const formazioni = formazioniPer(primo).filter((f) => sorgenti.length > 1 || f.id !== primo.formazione);
    if (!formazioni.length) corpo.appendChild(el("p", "multipla-aiuto", "Non ci sono altre formazioni per questo formato."));
    for (const f of formazioni) {
      const r = costruisci(primo, f.id);
      const card = el("button", "altra-card" + (scelte.has(f.id) ? " scelta" : ""));
      card.type = "button";
      card.dataset.formazione = f.id;
      card.setAttribute("aria-pressed", String(scelte.has(f.id)));
      const svg = document.createElementNS(SVG_NS, "svg");
      svg.setAttribute("class", "miniatura altra-mini");
      disegnaCampo(svg, r.schema, { miniatura: true });
      card.appendChild(svg);
      card.appendChild(el("span", "altra-nome", (f.mia ? "★ " : "") + f.nome));
      const note = [];
      if (r.senzaPosto.length) note.push(`senza posto: ${r.senzaPosto.join(", ")}`);
      if (r.senzaCompito.length) note.push(`senza traccia: ${r.senzaCompito.join(", ")}`);
      card.appendChild(el("span", "altra-nota" + (note.length ? " avviso" : ""), note.length ? note.join(" · ") : "✓ Tutti al loro posto"));
      card.addEventListener("click", () => {
        if (scelte.has(f.id)) scelte.delete(f.id); else scelte.add(f.id);
        card.classList.toggle("scelta", scelte.has(f.id));
        card.setAttribute("aria-pressed", String(scelte.has(f.id)));
        aggiornaPiede();
      });
      griglia.appendChild(card);
    }
    corpo.appendChild(griglia);
    const sx = el("p", "altra-conta");
    const dx = el("div", "multipla-piede-dx");
    const annulla = el("button", "btn-secondario", "Annulla");
    annulla.type = "button";
    annulla.addEventListener("click", chiudi);
    const ok = el("button", "btn-pieno altra-crea", "Crea");
    ok.type = "button";
    ok.addEventListener("click", crea);
    dx.append(annulla, ok);
    piede.append(sx, dx);
    aggiornaPiede();
  }

  function aggiornaPiede() {
    if (!velo) return;
    const n = scelte.size * sorgenti.length;
    velo.querySelector(".altra-conta").textContent = n ? `Nasceranno ${n} ${n === 1 ? "schema nuovo" : "schemi nuovi"}` : "Clicca le formazioni che vuoi";
    const ok = velo.querySelector(".altra-crea");
    ok.disabled = !n;
    ok.textContent = n ? `Crea ${n} ${n === 1 ? "schema" : "schemi"}` : "Crea";
  }

  function crea() {
    if (!scelte.size) return;
    const creati = [];
    const formazioni = formazioniPer(sorgenti[0]).filter((f) => scelte.has(f.id));
    for (const s of sorgenti) {
      for (const f of formazioni) {
        if (sorgenti.length === 1 && f.id === s.formazione) continue;
        const { schema } = costruisci(s, f.id);
        schema.id = Dati.nuovoId();
        schema.creato = Date.now();
        Dati.salva(schema);
        creati.push(schema);
      }
    }
    chiudi();
    if (!creati.length) return;
    if (typeof Multipla !== "undefined" && Multipla.attivo) Multipla.esci();
    apriEditor(creati[0].id);
    mostraElenco();
    mostraAvviso(`${creati.length === 1 ? "Creato «" + creati[0].nome + "»" : `Creati ${creati.length} schemi nuovi`}`, () => {
      for (const s of creati) Dati.elimina(s.id);
      if (schemaCorrente && creati.some((s) => s.id === schemaCorrente.id)) {
        schemaCorrente = null;
        if (sorgenti[0] && Dati.trova(sorgenti[0].id)) apriEditor(sorgenti[0].id); else chiudiEditor();
      }
      mostraElenco();
    });
  }

  function chiudi() {
    if (!velo) return;
    velo.remove();
    velo = null;
  }

  // Esc chiude anche se il cursore non è dentro la finestra (come le altre finestre)
  document.addEventListener("keydown", (e) => {
    if (velo && e.key === "Escape") { e.preventDefault(); e.stopPropagation(); chiudi(); }
  }, true);

  const pulsante = document.getElementById("btn-altra-formazione");
  if (pulsante) pulsante.addEventListener("click", () => apri());
  // Il pulsante nel pannello: non per gli special teams né in sola lettura
  function aggiorna() {
    if (!pulsante || !schemaCorrente) return;
    pulsante.hidden = schemaCorrente.lato === "speciali" || (typeof modificheVietate === "function" && modificheVietate());
  }

  return { apri, chiudi, costruisci, abbina, aggiorna };
})();
