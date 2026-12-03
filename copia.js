/* ==========================================================================
   COPIA SCHEMI IN UN ALTRO PLAYBOOK (computer)
   --------------------------------------------------------------------------
   Pannello dello schema → «Copia in un altro playbook…» (o menu ⋯ del
   playbook): scegli il playbook di destinazione (tuo, o di un altro coach
   se hai il permesso «modifica»), gli schemi da copiare (quello aperto è
   già spuntato) e, se vuoi, una sezione dove metterli (anche nuova, es.
   «Difesa Rhinos»). Le copie sono schemi nuovi e indipendenti: l'originale
   resta dov'è.
   Una copia perde ciò che vale solo nel playbook di partenza: la sezione,
   il numero di chiamata se nel nuovo è già usato, la protezione (i compiti
   della linea restano scritti sulle pedine).
   ========================================================================== */
const Copia = (() => {
  let scelti = new Set(), cerca = "";

  function el(tag, classe, testo) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (testo != null) e.textContent = testo;
    return e;
  }

  const destinazioni = () => Playbook.tutti().filter((p) => p.id !== (playbookCorrente && playbookCorrente.id)
    && ["proprietario", "modifica"].includes(Playbook.permesso(p.id)));

  function finestra() {
    let velo = document.getElementById("copia-pc");
    if (!velo) {
      velo = el("div", "quiz-velo");
      velo.id = "copia-pc";
      velo.hidden = true;
      const foglio = el("div", "quiz-foglio");
      const testa = el("div", "quiz-testa");
      testa.appendChild(el("h2", "quiz-titolo", "↪ Copia in un altro playbook"));
      const x = el("button", "quiz-chiudi", "✕");
      x.type = "button";
      x.setAttribute("aria-label", "Chiudi");
      x.addEventListener("click", chiudi);
      testa.appendChild(x);
      foglio.append(testa, el("div", "quiz-corpo"));
      velo.appendChild(foglio);
      velo.addEventListener("click", (e) => { if (e.target === velo) chiudi(); });
      document.addEventListener("keydown", (e) => {
        if (velo.hidden) return;
        e.stopPropagation();
        if (e.key === "Escape") { e.preventDefault(); chiudi(); }
      }, true);
      document.body.appendChild(velo);
    }
    return velo;
  }

  // ids: gli schemi già spuntati (dalla scelta multipla); senza, quello aperto
  function apri(ids) {
    if (!playbookCorrente) return;
    if (typeof salvaInSospeso === "function") salvaInSospeso();
    scelti = new Set(Array.isArray(ids) && ids.length ? ids : schemaCorrente ? [schemaCorrente.id] : []);
    cerca = "";
    const velo = finestra();
    velo.hidden = false;
    requestAnimationFrame(() => velo.classList.add("visibile"));
    mostra();
  }
  function chiudi() {
    const velo = document.getElementById("copia-pc");
    if (!velo || velo.hidden) return;
    velo.classList.remove("visibile");
    setTimeout(() => { velo.hidden = true; }, 200);
  }

  function mostra(idDest) {
    const corpo = finestra().querySelector(".quiz-corpo");
    corpo.innerHTML = "";
    const dest = destinazioni();
    if (!dest.length) {
      corpo.appendChild(el("p", "quiz-testo", "Non hai altri playbook in cui copiare: creane uno dalla pagina «I tuoi playbook» (o fatti dare il permesso «modifica» da un altro coach)."));
      return;
    }
    const modulo = el("form", "quiz-modulo copia-modulo");
    // Dove
    const riga = el("div", "quiz-riga");
    const campoDest = el("label", "quiz-campo");
    campoDest.appendChild(el("span", "", "Nel playbook"));
    const selDest = el("select");
    for (const p of dest.sort((a, b) => a.nome.localeCompare(b.nome, "it"))) {
      selDest.appendChild(new Option(p.proprietario ? `${p.nome} (di un altro coach)` : p.nome, p.id));
    }
    if (idDest) selDest.value = idDest;
    campoDest.appendChild(selDest);
    const campoSez = el("label", "quiz-campo");
    campoSez.appendChild(el("span", "", "Nella sezione"));
    const selSez = el("select");
    campoSez.appendChild(selSez);
    riga.append(campoDest, campoSez);
    modulo.appendChild(riga);
    const nuova = el("input", "copia-nuova-sezione");
    nuova.placeholder = "Nome della nuova sezione (es. Difesa Rhinos)";
    nuova.maxLength = 40;
    nuova.hidden = true;
    modulo.appendChild(nuova);

    const aggiornaSezioni = () => {
      const pb = Playbook.trova(selDest.value);
      const mio = Playbook.permesso(selDest.value) === "proprietario";
      selSez.innerHTML = "";
      selSez.appendChild(new Option("Nessuna sezione", ""));
      for (const s of (pb && pb.sezioni) || []) selSez.appendChild(new Option(`${s.nome} · ${NOMI_LATO[s.lato]}`, s.id));
      if (mio) selSez.appendChild(new Option("＋ Nuova sezione…", "__nuova"));
      selSez.disabled = !mio && !((pb && pb.sezioni) || []).length;
      nuova.hidden = selSez.value !== "__nuova";
    };
    selDest.addEventListener("change", aggiornaSezioni);
    selSez.addEventListener("change", () => { nuova.hidden = selSez.value !== "__nuova"; if (!nuova.hidden) nuova.focus(); });
    aggiornaSezioni();

    // Quali schemi
    modulo.appendChild(el("p", "copia-titolo", "Schemi da copiare"));
    const filtro = el("input", "copia-cerca");
    filtro.type = "search";
    filtro.placeholder = "Cerca…";
    filtro.value = cerca;
    modulo.appendChild(filtro);
    const lista = el("div", "copia-lista");
    modulo.appendChild(lista);
    const bottone = el("button", "quiz-pieno");
    bottone.type = "submit";
    const errore = el("p", "quiz-errore");
    const azioni = el("div", "quiz-azioni");
    azioni.appendChild(bottone);

    const conta = () => {
      bottone.textContent = scelti.size === 1 ? "Copia 1 schema" : `Copia ${scelti.size} schemi`;
      bottone.disabled = !scelti.size;
    };
    const disegnaLista = () => {
      lista.innerHTML = "";
      const t = cerca.toLowerCase();
      for (const lato of ORDINE_LATI) {
        const schemi = schemiDelPlaybook().filter((s) => s.lato === lato && (!t || (s.nome || "").toLowerCase().includes(t)));
        if (!schemi.length) continue;
        const gruppo = el("div", "copia-gruppo");
        const testa = el("label", "copia-testa");
        const tutti = el("input");
        tutti.type = "checkbox";
        tutti.checked = schemi.every((s) => scelti.has(s.id));
        tutti.addEventListener("change", () => {
          for (const s of schemi) if (tutti.checked) scelti.add(s.id); else scelti.delete(s.id);
          disegnaLista(); conta();
        });
        testa.append(tutti, document.createTextNode(` ${NOMI_LATO[lato]} (${schemi.length})`));
        gruppo.appendChild(testa);
        for (const s of schemi) {
          const r = el("label", "copia-riga");
          const c = el("input");
          c.type = "checkbox";
          c.checked = scelti.has(s.id);
          c.addEventListener("change", () => { if (c.checked) scelti.add(s.id); else scelti.delete(s.id); conta(); });
          const sez = typeof sezioneDi === "function" ? sezioneDi(s) : null;
          r.append(c, el("span", "", s.nome || "Senza nome"), el("small", "", [nomeFormazione(s), sez ? sez.nome : ""].filter(Boolean).join(" · ")));
          gruppo.appendChild(r);
        }
        lista.appendChild(gruppo);
      }
    };
    filtro.addEventListener("input", () => { cerca = filtro.value; disegnaLista(); });
    disegnaLista();
    conta();
    modulo.append(azioni, errore);
    modulo.addEventListener("submit", (e) => {
      e.preventDefault();
      if (selSez.value === "__nuova" && !nuova.value.trim()) { errore.textContent = "Scrivi il nome della nuova sezione."; nuova.focus(); return; }
      copia(selDest.value, selSez.value, nuova.value.trim());
    });
    corpo.appendChild(modulo);
  }

  function copia(idDest, idSezione, nomeNuova) {
    const dest = Playbook.trova(idDest);
    if (!dest || !scelti.size) return;
    const originali = schemiDelPlaybook().filter((s) => scelti.has(s.id));
    const pbOrig = Playbook.trova(playbookCorrente.id) || playbookCorrente;
    // Sezione nuova: una per ogni lato degli schemi copiati (solo il proprietario)
    const sezioniNuove = new Map();
    if (idSezione === "__nuova" && Playbook.permesso(dest.id) === "proprietario") {
      dest.sezioni = dest.sezioni || [];
      for (const lato of new Set(originali.map((s) => s.lato))) {
        const sez = { id: "sz_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), nome: nomeNuova.slice(0, 40), lato };
        dest.sezioni.push(sez);
        sezioniNuove.set(lato, sez.id);
      }
      Playbook.salva(dest);
    }
    const sezEsistente = ((dest.sezioni || []).find((s) => s.id === idSezione)) || null;
    const numeriUsati = new Set(Dati.tutti().filter((s) => s.playbook === dest.id && s.chiamata).map((s) => `${s.lato}|${s.chiamata}`));
    const adesso = Date.now();
    const copie = originali.map((o) => {
      const c = JSON.parse(JSON.stringify(o));
      c.id = Dati.nuovoId();
      c.playbook = dest.id;
      c.creato = adesso;
      c.modificato = adesso;
      delete c.bozza; delete c.nuovo; delete c.sezione;
      if (sezioniNuove.has(c.lato)) c.sezione = sezioniNuove.get(c.lato);
      else if (sezEsistente && sezEsistente.lato === c.lato) c.sezione = sezEsistente.id;
      if (c.chiamata && numeriUsati.has(`${c.lato}|${c.chiamata}`)) delete c.chiamata;
      // La protezione è del playbook di partenza: i compiti restano sulle pedine
      if (c.protezione && typeof Linea !== "undefined") {
        const comp = Linea.compiti(o, pbOrig);
        for (const g of c.giocatori) {
          const orig = o.giocatori.find((x) => x.id === g.id);
          const k = orig && comp.get(orig);
          if (k && !g.compito) g.compito = { regola: k.regola || "", nota: k.nota || "" };
        }
        delete c.protezione;
      }
      return c;
    });
    Dati.importa(copie);
    chiudi();
    mostraAvviso(`${copie.length === 1 ? "1 schema copiato" : `${copie.length} schemi copiati`} in «${dest.nome}»`);
  }

  return { apri };
})();

document.getElementById("btn-copia-in").addEventListener("click", () => Copia.apri());
