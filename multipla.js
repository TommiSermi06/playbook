/* ==========================================================================
   MODIFICHE A PIÙ SCHEMI INSIEME (computer)
   --------------------------------------------------------------------------
   Nell'elenco a sinistra:
   - Ctrl+clic (⌘+clic sul Mac) aggiunge o toglie uno schema dalla scelta;
   - Maiusc+clic sceglie tutti gli schemi tra l'ultimo scelto e questo;
   - oppure il pulsante «☑ Scegli», poi un clic per ogni schema.
   Compare una barra: «Modifica…» apre una finestra dove cambi in un colpo
   categoria, tag, situazioni, sezione, protezione della linea, «funziona
   contro», lucchetto; da lì anche «Copia in un altro playbook» ed
   «Elimina». Tutto si può annullare subito dopo (come il resto dell'app).
   Ogni voce parte da «lascia com'è»: cambia solo quello che tocchi.
   ========================================================================== */
const Multipla = (() => {
  let scelti = new Set();
  let ancora = null; // l'ultimo schema scelto (da dove parte Maiusc+clic)
  let modo = false; // vero col pulsante «Scegli»: il clic normale sceglie

  function el(tag, classe, testo) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (testo != null) e.textContent = testo;
    return e;
  }
  const bottone = (classe, testo, azione) => {
    const b = el("button", classe, testo);
    b.type = "button";
    if (azione) b.addEventListener("click", azione);
    return b;
  };

  const vietato = () => !playbookCorrente || (typeof modificheVietate === "function" && modificheVietate());
  const attivo = () => modo || scelti.size > 0;
  const ha = (id) => scelti.has(id);
  const idVisibili = () => [...document.querySelectorAll("#lista-schemi .riga[data-id]")].map((r) => r.dataset.id);
  // Lo schema aperto ha le modifiche più recenti: usiamo sempre quello
  const prendi = (id) => (schemaCorrente && schemaCorrente.id === id ? schemaCorrente : Dati.trova(id));
  const schemiScelti = () => [...scelti].map(prendi).filter(Boolean);

  /* ---------- Clic sulle righe dell'elenco ---------- */
  // Vero se il clic è servito per scegliere (allora la riga non apre l'editor)
  function clic(e, schema) {
    const cmd = e.ctrlKey || e.metaKey;
    if (vietato() || (!cmd && !e.shiftKey && !modo)) return false;
    e.preventDefault();
    if (typeof salvaInSospeso === "function") salvaInSospeso();
    // Il primo Ctrl+clic con uno schema aperto: si parte da quello (è già evidenziato)
    if (!scelti.size && !modo && schemaCorrente && schemaCorrente.id !== schema.id && schemaCorrente.lato === schema.lato) {
      scelti.add(schemaCorrente.id);
      ancora = schemaCorrente.id;
    }
    if (e.shiftKey && (ancora || schemaCorrente)) {
      const ordine = idVisibili();
      const a = ordine.indexOf(ancora || schemaCorrente.id), b = ordine.indexOf(schema.id);
      if (a >= 0 && b >= 0) {
        const [da, a2] = a < b ? [a, b] : [b, a];
        for (let i = da; i <= a2; i++) scelti.add(ordine[i]);
      } else scelti.add(schema.id);
    } else if (scelti.has(schema.id)) scelti.delete(schema.id);
    else scelti.add(schema.id);
    ancora = schema.id;
    aggiorna();
    return true;
  }

  function entra() {
    if (vietato()) return;
    modo = true;
    if (!scelti.size && schemaCorrente && schemaCorrente.lato === latoSelezionato) { scelti.add(schemaCorrente.id); ancora = schemaCorrente.id; }
    aggiorna();
  }
  function esci() {
    modo = false;
    scelti.clear();
    ancora = null;
    aggiorna();
  }
  function tutti() {
    const vis = idVisibili();
    const giaTutti = vis.length && vis.every((id) => scelti.has(id));
    if (giaTutti) vis.forEach((id) => scelti.delete(id)); else vis.forEach((id) => scelti.add(id));
    aggiorna();
  }

  // Righe evidenziate e barra in alto all'elenco
  function aggiorna() {
    // Via gli schemi che non esistono più (eliminati, o di un altro playbook)
    for (const id of [...scelti]) { const s = prendi(id); if (!s || s.playbook !== (playbookCorrente && playbookCorrente.id)) scelti.delete(id); }
    document.querySelectorAll("#lista-schemi .riga[data-id]").forEach((r) => r.classList.toggle("scelta", scelti.has(r.dataset.id)));
    const lista = document.getElementById("lista-schemi");
    if (lista) lista.classList.toggle("in-scelta", attivo());
    const pulsante = document.getElementById("btn-scegli-piu");
    if (pulsante) {
      pulsante.hidden = vietato();
      pulsante.classList.toggle("attivo", attivo());
    }
    let barra = document.getElementById("barra-multipla");
    if (!attivo()) { if (barra) barra.hidden = true; return; }
    if (!barra) {
      barra = el("div", "barra-multipla");
      barra.id = "barra-multipla";
      lista.parentNode.insertBefore(barra, lista);
    }
    barra.hidden = false;
    barra.innerHTML = "";
    const n = scelti.size;
    barra.appendChild(el("span", "multipla-conta", n ? `${n} ${n === 1 ? "scelto" : "scelti"}` : "Clicca gli schemi da scegliere"));
    const vis = idVisibili();
    barra.appendChild(bottone("btn-mini", vis.length && vis.every((id) => scelti.has(id)) ? "Nessuno" : "Tutti", tutti));
    const mod = bottone("btn-mini btn-multipla-modifica", "Modifica…", apriFinestra);
    mod.disabled = !n;
    barra.appendChild(mod);
    if (typeof Riunione !== "undefined") {
      const pres = bottone("btn-mini", "📽", presenta);
      pres.title = "Presenta questi schemi in modalità riunione";
      pres.disabled = !n;
      barra.appendChild(pres);
    }
    const x = bottone("btn-mini multipla-chiudi", "✕", esci);
    x.title = "Fine (Esc)";
    x.setAttribute("aria-label", "Fine della scelta");
    barra.appendChild(x);
  }

  // Nell'ordine dell'elenco, non in quello dei clic
  function ordinati() {
    const posto = new Map(schemiDelPlaybook().map((s, i) => [s.id, i]));
    return schemiScelti().sort((a, b) => (posto.get(a.id) ?? 0) - (posto.get(b.id) ?? 0));
  }

  function presenta() {
    const lista = ordinati();
    if (!lista.length) return;
    Riunione.apri({ schemi: lista.map((s) => ({ schema: s, etichetta: s.chiamata ? `#${s.chiamata}` : "" })), titolo: `${lista.length} schemi scelti` });
  }

  /* ---------- La finestra «Modifica N schemi» ---------- */
  let velo = null;
  function chiudiFinestra() {
    if (!velo) return;
    velo.remove();
    velo = null;
  }

  // Pillole a tre stati: com'è → a tutti ✓ → a nessuno ✕ → com'è
  function pillole(contenitore, voci, quanti, totale, scelte) {
    for (const v of voci) {
      const b = bottone("multipla-pillola", "");
      const disegna = () => {
        const s = scelte.get(v.id) || null;
        b.className = "multipla-pillola" + (s === "si" ? " si" : s === "no" ? " no" : "");
        const n = quanti(v.id);
        b.textContent = s === "si" ? `✓ ${v.nome}` : s === "no" ? `✕ ${v.nome}` : `${v.nome}${n ? ` · ${n === totale ? "tutti" : n + "/" + totale}` : ""}`;
        b.title = s === "si" ? "Si aggiunge a tutti gli schemi scelti (clic: si toglie a tutti)"
          : s === "no" ? "Si toglie da tutti gli schemi scelti (clic: lascia com'è)"
          : "Lascia com'è (clic: aggiungi a tutti)";
        b.setAttribute("aria-pressed", s ? "true" : "false");
      };
      b.addEventListener("click", () => {
        const s = scelte.get(v.id) || null;
        if (s === null) scelte.set(v.id, "si"); else if (s === "si") scelte.set(v.id, "no"); else scelte.delete(v.id);
        disegna();
      });
      disegna();
      contenitore.appendChild(b);
    }
  }
  const lascia = "— lascia com'è —";
  function tendina(opzioni, valore = "__lascia") {
    const s = el("select", "multipla-tendina");
    for (const [v, t] of [["__lascia", lascia], ...opzioni]) {
      const o = el("option", null, t);
      o.value = v;
      s.appendChild(o);
    }
    s.value = valore;
    return s;
  }
  function blocco(corpo, titolo, aiuto) {
    const b = el("section", "multipla-blocco");
    b.appendChild(el("h3", "multipla-titolo", titolo));
    if (aiuto) b.appendChild(el("p", "multipla-aiuto", aiuto));
    corpo.appendChild(b);
    return b;
  }
  // Quante volte, tra gli schemi scelti, compare un valore
  const conta = (schemi, fn) => (id) => schemi.filter((s) => fn(s).includes(id)).length;
  const valoriUguali = (schemi, fn) => { const v = new Set(schemi.map((s) => fn(s) || "")); return v.size === 1 ? [...v][0] : null; };

  function apriFinestra() {
    const schemi = ordinati();
    if (!schemi.length || vietato()) return;
    if (typeof salvaInSospeso === "function") salvaInSospeso();
    chiudiFinestra();
    const lati = new Set(schemi.map((s) => s.lato));
    const lato = lati.size === 1 ? [...lati][0] : null;
    const tot = schemi.length;
    const proprietario = Playbook.permesso(playbookCorrente.id) === "proprietario";

    velo = el("div", "quiz-velo multipla-velo");
    velo.id = "multipla-pc";
    const foglio = el("div", "quiz-foglio multipla-foglio");
    foglio.setAttribute("role", "dialog");
    foglio.setAttribute("aria-label", "Modifica più schemi");
    const testa = el("div", "quiz-testa");
    testa.appendChild(el("h2", "quiz-titolo", `☑ Modifica ${tot} ${tot === 1 ? "schema" : "schemi"}`));
    testa.appendChild(bottone("quiz-chiudi", "✕", chiudiFinestra));
    const corpo = el("div", "quiz-corpo multipla-corpo");
    const nomi = schemi.slice(0, 6).map((s) => (s.chiamata ? `#${s.chiamata} ` : "") + (s.nome || "Senza nome")).join(", ") + (tot > 6 ? ` e altri ${tot - 6}` : "");
    corpo.appendChild(el("p", "multipla-chi", nomi));
    corpo.appendChild(el("p", "multipla-aiuto", "Ogni voce parte da «lascia com'è»: cambia solo quello che tocchi. Potrai annullare subito dopo."));

    const cambi = {};

    // Categoria
    if (lato && CATEGORIE[lato]) {
      const b = blocco(corpo, "Categoria");
      const uguale = valoriUguali(schemi, (s) => s.categoria);
      const sel = tendina([["", "Nessuna categoria"], ...CATEGORIE[lato].map((c) => [c.id, `${c.icona} ${c.nome}`])]);
      if (uguale !== null) sel.title = `Ora: ${uguale ? CATEGORIE[lato].find((c) => c.id === uguale)?.nome || uguale : "nessuna"} per tutti`;
      sel.addEventListener("change", () => { if (sel.value === "__lascia") delete cambi.categoria; else cambi.categoria = sel.value; });
      b.appendChild(sel);
    }

    // Tag: aggiungi (scritti) e togli (quelli che ci sono già)
    {
      const b = blocco(corpo, "Tag", "Scrivi i tag da aggiungere a tutti, separati da virgola. Clicca un tag qui sotto per toglierlo da tutti.");
      const input = el("input", "multipla-input");
      input.type = "text";
      input.placeholder = "es. veloce, redzone";
      input.setAttribute("list", "multipla-tag-suggeriti");
      const dl = el("datalist");
      dl.id = "multipla-tag-suggeriti";
      for (const t of (typeof tagDelPlaybook === "function" ? tagDelPlaybook() : [])) { const o = el("option"); o.value = t; dl.appendChild(o); }
      input.addEventListener("input", () => { cambi.tagPiu = input.value.split(",").map((t) => t.trim().replace(/^#/, "")).filter(Boolean); });
      b.append(input, dl);
      const presenti = [...new Set(schemi.flatMap((s) => s.tag || []))];
      if (presenti.length) {
        const riga = el("div", "multipla-pillole");
        const quanti = conta(schemi, (s) => s.tag || []);
        const togli = new Set();
        for (const t of presenti) {
          const p = bottone("multipla-pillola", "");
          const disegna = () => {
            const via = togli.has(t);
            p.className = "multipla-pillola" + (via ? " no" : "");
            const n = quanti(t);
            p.textContent = via ? `✕ #${t}` : `#${t} · ${n === tot ? "tutti" : n + "/" + tot}`;
            p.title = via ? "Si toglie da tutti (clic: lascia com'è)" : "Clic: togli da tutti";
            p.setAttribute("aria-pressed", String(via));
          };
          p.addEventListener("click", () => {
            if (togli.has(t)) togli.delete(t); else togli.add(t);
            cambi.tagMeno = [...togli];
            disegna();
          });
          disegna();
          riga.appendChild(p);
        }
        b.appendChild(riga);
      }
    }

    // Situazioni di partita
    if (typeof SITUAZIONI !== "undefined") {
      const b = blocco(corpo, "Situazioni", "Clic: aggiungi a tutti ✓ · di nuovo: togli da tutti ✕ · di nuovo: lascia com'è.");
      const riga = el("div", "multipla-pillole");
      cambi.situazioni = new Map();
      pillole(riga, SITUAZIONI, conta(schemi, (s) => s.situazioni || []), tot, cambi.situazioni);
      b.appendChild(riga);
    }

    // Sezione
    if (lato && typeof sezioniDel === "function" && sezioniDel(lato).length && proprietario) {
      const b = blocco(corpo, "Sezione");
      const sel = tendina([["", "Senza sezione"], ...sezioniDel(lato).map((s) => [s.id, s.nome])]);
      sel.addEventListener("change", () => { if (sel.value === "__lascia") delete cambi.sezione; else cambi.sezione = sel.value; });
      b.appendChild(sel);
    }

    // Protezione della linea (solo attacco)
    const pb = Playbook.trova(playbookCorrente.id) || playbookCorrente;
    if (lato === "attacco" && (pb.protezioni || []).length) {
      const b = blocco(corpo, "Protezione della linea", "I compiti scritti su una singola pedina restano: valgono più della protezione.");
      const sel = tendina([["", "Nessuna protezione"], ...pb.protezioni.map((p) => [p.id, p.nome])]);
      sel.addEventListener("change", () => { if (sel.value === "__lascia") delete cambi.protezione; else cambi.protezione = sel.value; });
      b.appendChild(sel);
    }

    // Funziona contro (solo attacco)
    if (lato === "attacco" && typeof DIFESE !== "undefined") {
      const b = blocco(corpo, "Funziona contro", "Le difese contro cui questi schemi vanno bene (per il piano partita e il call sheet).");
      const voci = [
        ...DIFESE.coperture.map((c) => ({ id: c.id, nome: c.sigla || c.nome })),
        { id: "blitz", nome: "Blitz" },
        ...(typeof Scout !== "undefined" ? Scout.fronti(playbookCorrente.id).map((x) => ({ id: "f:" + x, nome: Scout.nomeFronte(x) })) : []),
      ];
      const riga = el("div", "multipla-pillole");
      cambi.contro = new Map();
      pillole(riga, voci, conta(schemi, (s) => s.contro || []), tot, cambi.contro);
      b.appendChild(riga);
    }

    // Lucchetto
    {
      const b = blocco(corpo, "Lucchetto");
      const sel = tendina([["si", "🔒 Blocca tutti"], ["no", "🔓 Sblocca tutti"]]);
      sel.addEventListener("change", () => { if (sel.value === "__lascia") delete cambi.bloccato; else cambi.bloccato = sel.value === "si"; });
      b.appendChild(sel);
    }

    // Piede: altre azioni a sinistra, Applica a destra
    const piede = el("div", "multipla-piede");
    const sinistra = el("div", "multipla-piede-sx");
    if (typeof Copia !== "undefined") sinistra.appendChild(bottone("btn-mini", "↪ Copia in un altro playbook…", () => { chiudiFinestra(); Copia.apri([...scelti]); }));
    if (lato && lato !== "speciali" && typeof AltraFormazione !== "undefined") sinistra.appendChild(bottone("btn-mini", "⇄ Da un'altra formazione…", () => { chiudiFinestra(); AltraFormazione.apri([...scelti]); }));
    if (!soloProposte()) sinistra.appendChild(bottone("btn-mini distruttiva", `🗑 Elimina ${tot}`, () => { chiudiFinestra(); elimina(); }));
    const destra = el("div", "multipla-piede-dx");
    destra.appendChild(bottone("btn-secondario", "Annulla", chiudiFinestra));
    const ok = bottone("btn-pieno", "Applica", () => { applica(cambi); });
    destra.appendChild(ok);
    piede.append(sinistra, destra);

    foglio.append(testa, corpo, piede);
    velo.appendChild(foglio);
    velo.addEventListener("pointerdown", (e) => { if (e.target === velo) chiudiFinestra(); });
    velo.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); chiudiFinestra(); }
      else if (e.key === "Enter" && e.target.tagName === "INPUT") { e.preventDefault(); ok.click(); }
    });
    document.body.appendChild(velo);
    velo.hidden = false;
    requestAnimationFrame(() => { velo.classList.add("visibile"); ok.focus(); });
  }

  /* ---------- Applicare (con Annulla) ---------- */
  function applica(cambi) {
    const schemi = ordinati();
    const prima = new Map(schemi.map((s) => [s.id, JSON.parse(JSON.stringify(s))]));
    const cambiati = [];
    const listaDa = (mappa, valore) => {
      let l = [...(valore || [])];
      for (const [id, v] of mappa || []) {
        if (v === "si" && !l.includes(id)) l.push(id);
        if (v === "no") l = l.filter((x) => x !== id);
      }
      return l;
    };
    for (const s of schemi) {
      const vecchio = JSON.stringify(s);
      if ("categoria" in cambi) { if (cambi.categoria) s.categoria = cambi.categoria; else delete s.categoria; }
      if ((cambi.tagPiu || []).length || (cambi.tagMeno || []).length) {
        let t = [...(s.tag || [])];
        for (const x of cambi.tagPiu || []) if (!t.some((y) => y.toLowerCase() === x.toLowerCase())) t.push(x);
        t = t.filter((x) => !(cambi.tagMeno || []).includes(x));
        if (t.length) s.tag = t; else delete s.tag;
      }
      if (cambi.situazioni && cambi.situazioni.size) {
        const l = listaDa(cambi.situazioni, s.situazioni);
        const ordine = SITUAZIONI.map((x) => x.id);
        if (l.length) s.situazioni = ordine.filter((id) => l.includes(id)); else delete s.situazioni;
      }
      if ("sezione" in cambi) { if (cambi.sezione) s.sezione = cambi.sezione; else delete s.sezione; }
      if ("protezione" in cambi && s.lato === "attacco") { if (cambi.protezione) s.protezione = cambi.protezione; else delete s.protezione; }
      if (cambi.contro && cambi.contro.size && s.lato === "attacco") {
        const l = listaDa(cambi.contro, s.contro);
        if (l.length) s.contro = l; else delete s.contro;
      }
      if ("bloccato" in cambi) s.bloccato = cambi.bloccato;
      if (JSON.stringify(s) !== vecchio) cambiati.push(s);
    }
    chiudiFinestra();
    if (!cambiati.length) { mostraAvviso("Niente da cambiare: era già tutto così"); return; }
    salvaTutti(cambiati);
    mostraAvviso(`${cambiati.length} ${cambiati.length === 1 ? "schema modificato" : "schemi modificati"}`, () => {
      salvaTutti(cambiati.map((s) => {
        const vecchio = prima.get(s.id);
        // Lo schema aperto resta lo stesso oggetto: ci ricopiamo dentro il prima
        if (schemaCorrente && schemaCorrente.id === s.id) {
          for (const k of Object.keys(schemaCorrente)) delete schemaCorrente[k];
          Object.assign(schemaCorrente, vecchio);
          return schemaCorrente;
        }
        return vecchio;
      }));
    });
  }

  function salvaTutti(lista) {
    Dati.aggiornaMolti(lista);
    mostraElenco();
    if (schemaCorrente && lista.some((s) => s.id === schemaCorrente.id)) {
      ridisegna();
      if (typeof aggiornaPulsantiStoria === "function") aggiornaPulsantiStoria();
    }
  }

  function elimina() {
    const schemi = ordinati();
    if (!schemi.length) return;
    const n = schemi.length;
    chiediConferma(`Eliminare ${n} ${n === 1 ? "schema" : "schemi"}?`, "Potrai annullare subito dopo.", "Elimina", () => {
      const ordineTutti = Dati.tutti().map((s) => s.id);
      const aperto = schemaCorrente && schemi.some((s) => s.id === schemaCorrente.id);
      if (aperto) salvaInSospeso();
      const eliminati = schemi.map((s) => Dati.elimina(s.id)).filter(Boolean);
      if (aperto) { schemaCorrente = null; chiudiEditor(); }
      esci();
      mostraElenco();
      mostraAvviso(`${eliminati.length} ${eliminati.length === 1 ? "schema eliminato" : "schemi eliminati"}`, () => {
        for (const s of eliminati) Dati.salva(s);
        // Ognuno torna al suo posto nell'elenco
        const posto = new Map(ordineTutti.map((id, i) => [id, i]));
        Dati._scrivi(Dati.tutti().slice().sort((a, b) => (posto.get(a.id) ?? -1) - (posto.get(b.id) ?? -1)));
        mostraElenco();
      });
    });
  }

  /* ---------- Tastiera ---------- */
  // Esc chiude la finestra «Modifica» anche se il cursore non è dentro
  document.addEventListener("keydown", (e) => {
    if (velo && e.key === "Escape") { e.preventDefault(); e.stopPropagation(); chiudiFinestra(); }
  }, true);
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !attivo() || velo) return;
    if (document.querySelector(".quiz-velo:not([hidden]), .ricerca-velo") || !document.getElementById("dialogo").hidden) return;
    if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) return;
    esci();
  });

  const pulsante = document.getElementById("btn-scegli-piu");
  if (pulsante) pulsante.addEventListener("click", () => (attivo() ? esci() : entra()));

  return { clic, ha, aggiorna, entra, esci, apriFinestra, get attivo() { return attivo(); }, get scelti() { return [...scelti]; } };
})();
