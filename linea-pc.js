/* ==========================================================================
   LINEA SUL COMPUTER: pannello «Linea» dell'editor + finestra «Protezioni»
   --------------------------------------------------------------------------
   Negli schemi d'attacco, nel pannello a destra:
   - «Protezione»: nessuna o una di quelle del playbook (Slide sinistra…);
   - una riga per ogni uomo di linea (e per chi altro blocca): regola
     dall'elenco + nota libera. Se c'è una protezione, le righe la mostrano
     («dalla protezione»); cambiandone una, quello schema fa eccezione (↺
     la riporta alla protezione);
   - «＋ Compito a…» per TE, RB o FB che bloccano;
   - «Salva come protezione…» (proprietario): i compiti di questo schema
     diventano una protezione con un nome, da usare negli altri schemi;
   - «Mostra le sigle sul campo».
   «Gestisci protezioni…» apre la finestra per rinominarle, cambiarle
   (valgono subito in tutti gli schemi che le usano) o eliminarle.
   Dati e regole: linea.js.
   ========================================================================== */
const LineaPC = (() => {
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

  const pbAperto = () => (playbookCorrente ? Playbook.trova(playbookCorrente.id) || playbookCorrente : null);
  const proprietario = () => playbookCorrente && !CODICE_VISTA && Playbook.permesso(playbookCorrente.id) === "proprietario";
  const nomePosto = (posto, g) => (posto && typeof Depth !== "undefined" ? Depth.descriviPosto(posto).testo : g.etichetta);

  // <select> con le regole, divise per corsa / passaggio
  function sceltaRegola(valore) {
    const s = el("select", "linea-regola");
    s.appendChild(new Option("—", ""));
    for (const [tipo, titolo] of [["corsa", "Corsa"], ["passaggio", "Passaggio"], ["altro", "Altro"]]) {
      const gr = document.createElement("optgroup");
      gr.label = titolo;
      for (const r of REGOLE_LINEA.filter((x) => x.tipo === tipo)) gr.appendChild(new Option(`${r.sigla} · ${r.nome}`, r.id));
      s.appendChild(gr);
    }
    s.value = valore || "";
    return s;
  }

  // Salva la playbook (protezioni) e ridisegna quello che le usa
  function salvaPb(pb) {
    Playbook.salva(pb);
    playbookCorrente = Playbook.trova(pb.id) || pb;
    if (schemaCorrente) ridisegna();
    if (typeof mostraElenco === "function") mostraElenco();
  }

  /* ---------- Pannello nell'editor ---------- */
  function mostra() {
    const box = document.getElementById("pannello-linea");
    const titolo = document.getElementById("titolo-linea");
    if (!box || !schemaCorrente) return;
    const attacco = schemaCorrente.lato === "attacco" && !formatoDi(schemaCorrente).flag;
    box.hidden = titolo.hidden = !attacco;
    if (!attacco) return;
    const pb = pbAperto();
    const prot = Linea.protezioneDi(schemaCorrente, pb);
    const compiti = Linea.compiti(schemaCorrente, pb);
    const posti = Depth.posti(schemaCorrente);
    const bloccato = Boolean(schemaCorrente.bloccato) || modificheVietate();
    // Se stavi scrivendo nelle note, dopo il ridisegno torni lì (stesso punto)
    const scrivendo = document.activeElement && document.activeElement.classList.contains("linea-note-schema")
      ? { inizio: document.activeElement.selectionStart, fine: document.activeElement.selectionEnd } : null;
    box.innerHTML = "";

    // Protezione
    const rigaProt = el("label", "riga-campo linea-protezione");
    rigaProt.appendChild(el("span", "", "Protezione"));
    const sel = el("select");
    sel.appendChild(new Option("Nessuna", ""));
    for (const p of (pb && pb.protezioni) || []) sel.appendChild(new Option(p.nome, p.id));
    if (proprietario() && ((pb && pb.protezioni) || []).length) sel.appendChild(new Option("Gestisci protezioni…", "__gestisci"));
    sel.value = prot ? prot.id : "";
    sel.disabled = bloccato && !proprietario();
    sel.addEventListener("change", () => {
      if (sel.value === "__gestisci") { sel.value = prot ? prot.id : ""; apriProtezioni(); return; }
      if (schemaBloccato()) { sel.value = prot ? prot.id : ""; return; }
      ricordaStato();
      if (sel.value) schemaCorrente.protezione = sel.value; else delete schemaCorrente.protezione;
      ridisegna();
      salvaTraPoco();
    });
    rigaProt.appendChild(sel);
    box.appendChild(rigaProt);

    // Chi blocca: la linea, chi ha un compito, chi è nella protezione
    const blocca = schemaCorrente.giocatori.filter((g) => Linea.eLinea(g) || compiti.has(g))
      .sort((a, b) => (Linea.eLinea(b) - Linea.eLinea(a)) || a.x - b.x);
    const tab = el("div", "linea-righe");
    for (const g of blocca) {
      const c = compiti.get(g);
      const riga = el("div", "linea-riga" + (c && c.daProtezione ? " da-protezione" : ""));
      riga.dataset.id = g.id;
      const nome = el("span", "linea-nome", nomePosto(posti.get(g), g));
      nome.title = c && c.daProtezione ? `Dalla protezione «${prot.nome}»` : "";
      riga.appendChild(nome);
      const r = sceltaRegola(c && c.regola);
      r.disabled = bloccato;
      r.setAttribute("aria-label", `Regola di ${nomePosto(posti.get(g), g)}`);
      r.addEventListener("change", () => {
        if (schemaBloccato()) { mostra(); return; }
        ricordaStato();
        g.compito = { regola: r.value || "", nota: (g.compito && g.compito.nota) || (c && c.daProtezione ? c.nota || "" : "") };
        if (!g.compito.regola && !g.compito.nota) delete g.compito;
        ridisegna();
        salvaTraPoco();
      });
      riga.appendChild(r);
      const nota = el("input", "linea-nota");
      nota.type = "text";
      nota.maxLength = 60;
      nota.placeholder = "Nota (es. sul 3-tech)";
      nota.value = (c && c.nota) || "";
      nota.disabled = bloccato;
      nota.setAttribute("aria-label", `Nota per ${nomePosto(posti.get(g), g)}`);
      nota.addEventListener("focus", () => ricordaStato());
      nota.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === "Escape") nota.blur(); });
      nota.addEventListener("input", () => {
        if (schemaCorrente.bloccato) return;
        const regolaAdesso = (g.compito && g.compito.regola) || (c && c.daProtezione ? c.regola : "") || "";
        g.compito = { regola: regolaAdesso, nota: nota.value.trim() };
        if (!g.compito.regola && !g.compito.nota) delete g.compito;
        disegnaCampo(svgCampo, schemaCorrente, { selezionato: giocatoreSelezionato });
        salvaTraPoco();
      });
      nota.addEventListener("change", () => ridisegna());
      riga.appendChild(nota);
      // ↺: torna alla protezione / ✕: togli il compito
      if (!bloccato && g.compito && prot && prot.compiti && prot.compiti[posti.get(g)]) {
        riga.appendChild(bottone("↺", "btn-mini linea-azione", () => {
          ricordaStato(); delete g.compito; ridisegna(); salvaTraPoco();
        }, `Torna alla protezione «${prot.nome}»`));
      } else if (!bloccato && g.compito && !Linea.eLinea(g)) {
        riga.appendChild(bottone("✕", "btn-mini linea-azione", () => {
          ricordaStato(); delete g.compito; ridisegna(); salvaTraPoco();
        }, "Togli il compito"));
      }
      tab.appendChild(riga);
    }
    if (!blocca.length) tab.appendChild(el("p", "testo-secondario", "Nessun uomo di linea in questo schema."));
    box.appendChild(tab);

    // Altri che bloccano (TE, RB, FB…)
    const altri = schemaCorrente.giocatori.filter((g) => !blocca.includes(g));
    if (!bloccato && altri.length) {
      const add = el("select", "linea-aggiungi");
      add.appendChild(new Option("＋ Compito a un altro giocatore…", ""));
      for (const g of altri) add.appendChild(new Option(nomePosto(posti.get(g), g), g.id));
      add.addEventListener("change", () => {
        const g = schemaCorrente.giocatori.find((x) => x.id === add.value);
        if (!g || schemaBloccato()) return;
        ricordaStato();
        g.compito = { regola: "pass", nota: "" };
        ridisegna();
        salvaTraPoco();
        const s = document.querySelector(`#pannello-linea .linea-riga[data-id="${g.id}"] .linea-regola`);
        if (s) s.focus();
      });
      box.appendChild(add);
    }

    // Protezioni: salva / aggiorna
    if (proprietario() && !bloccato && compiti.size) {
      const azioni = el("div", "linea-azioni");
      const eccezioni = prot ? [...compiti.values()].filter((x) => !x.daProtezione).length : 0;
      if (prot && eccezioni) {
        azioni.appendChild(bottone(`Aggiorna «${prot.nome}» con questo schema`, "btn-mini",
          () => aggiornaProtezione(prot.id), "I compiti di questo schema diventano quelli della protezione, in tutti gli schemi che la usano"));
      }
      azioni.appendChild(bottone("Salva come protezione…", "btn-mini", () => chiediNome(box), "Dai un nome a questi compiti per usarli negli altri schemi"));
      box.appendChild(azioni);
    }
    if (prot) {
      const n = schemiDelPlaybook().filter((s) => s.protezione === prot.id).length;
      box.appendChild(el("p", "testo-secondario linea-info", `«${prot.nome}» è usata in ${n} ${n === 1 ? "schema" : "schemi"}. Le righe chiare vengono dalla protezione; cambiandone una, vale solo per questo schema.`));
    }

    // Note sulla linea: come blocchiamo in questo schema, in generale (finiscono nel foglio «Linea (OL)»)
    const blocco = el("div", "linea-note-blocco");
    blocco.appendChild(el("span", "linea-note-titolo", "Note sulla linea"));
    if (bloccato) {
      blocco.appendChild(el("p", "linea-note-testo" + (schemaCorrente.notaLinea ? "" : " testo-secondario"), schemaCorrente.notaLinea || "Nessuna nota."));
    } else {
      const area = el("textarea", "linea-note-schema");
      area.rows = 3;
      area.maxLength = 600;
      area.placeholder = "Come blocchiamo in questo schema: es. «Zone a sinistra, il C chiama il Mike; contro il 3-tech LG e C fanno combo al LB»";
      area.value = schemaCorrente.notaLinea || "";
      area.setAttribute("aria-label", "Note sulla linea per questo schema");
      area.addEventListener("input", () => {
        if (schemaCorrente.bloccato) return;
        const v = area.value.slice(0, 600);
        if (v.trim()) schemaCorrente.notaLinea = v; else delete schemaCorrente.notaLinea;
        salvaTraPoco();
        if (typeof Pannello !== "undefined") Pannello.aggiorna();
      });
      area.addEventListener("keydown", (e) => { if (e.key === "Escape") area.blur(); });
      blocco.appendChild(area);
      blocco.appendChild(el("small", "linea-note-aiuto", "Compaiono nel foglio di stampa «Linea (OL)»."));
    }
    box.appendChild(blocco);

    // Sigle sul campo
    const vista = el("label", "riga-mostra linea-vista");
    const cb = el("input", "interruttore");
    cb.type = "checkbox";
    cb.checked = Linea.sulCampo;
    cb.addEventListener("change", () => { Linea.impostaSulCampo(cb.checked); ridisegna(); });
    vista.append(cb, document.createTextNode(" Mostra le sigle sul campo"));
    box.appendChild(vista);
    // Le frecce di blocco disegnate dai compiti (campo-extra.js)
    const vista2 = el("label", "riga-mostra linea-vista");
    const cb2 = el("input", "interruttore");
    cb2.type = "checkbox";
    cb2.checked = CampoExtra.frecce;
    cb2.addEventListener("change", () => { CampoExtra.impostaFrecce(cb2.checked); ridisegna(); if (typeof mostraElenco === "function") mostraElenco(); });
    vista2.append(cb2, document.createTextNode(" Frecce di blocco sul campo"));
    box.appendChild(vista2);
    if (scrivendo) {
      const a = box.querySelector(".linea-note-schema");
      if (a) { a.focus(); a.setSelectionRange(scrivendo.inizio, scrivendo.fine); }
    }
  }

  // «Salva come protezione…»: nome in linea
  function chiediNome(box) {
    if (box.querySelector(".linea-nome-prot")) return;
    const form = el("form", "linea-nome-prot");
    const input = el("input");
    input.type = "text";
    input.maxLength = 40;
    input.placeholder = "Es. Slide sinistra";
    input.setAttribute("aria-label", "Nome della protezione");
    const ok = el("button", "btn-mini primario", "Salva");
    ok.type = "submit";
    form.append(input, ok, bottone("Annulla", "btn-mini", () => form.remove()));
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const nome = input.value.trim();
      if (!nome) { input.focus(); return; }
      creaProtezione(nome);
    });
    box.querySelector(".linea-azioni").after(form);
    input.focus();
  }

  // I compiti dello schema aperto, per posto
  function compitiPerPosto() {
    const fuori = {};
    for (const [, c] of Linea.compiti(schemaCorrente, pbAperto())) {
      if (c.posto && (c.regola || c.nota)) fuori[c.posto] = { regola: c.regola || "", nota: c.nota || "" };
    }
    return fuori;
  }

  function creaProtezione(nome) {
    const pb = pbAperto();
    if (!pb || schemaBloccato()) return;
    const p = { id: Linea.nuovoId(), nome: nome.slice(0, 40), compiti: compitiPerPosto() };
    pb.protezioni = [...(pb.protezioni || []), p];
    ricordaStato();
    schemaCorrente.protezione = p.id;
    for (const g of schemaCorrente.giocatori) delete g.compito; // ora seguono la protezione
    salvaSubito();
    salvaPb(pb);
    mostraAvviso(`Protezione «${p.nome}» salvata: sceglila negli altri schemi da «Protezione»`);
  }

  function aggiornaProtezione(id) {
    const pb = pbAperto();
    const p = pb && (pb.protezioni || []).find((x) => x.id === id);
    if (!p || schemaBloccato()) return;
    const prima = JSON.parse(JSON.stringify(p.compiti || {}));
    p.compiti = compitiPerPosto();
    ricordaStato();
    for (const g of schemaCorrente.giocatori) delete g.compito;
    salvaSubito();
    salvaPb(pb);
    mostraAvviso(`«${p.nome}» aggiornata in tutti gli schemi che la usano`, () => {
      const pb2 = pbAperto();
      const p2 = pb2 && (pb2.protezioni || []).find((x) => x.id === id);
      if (p2) { p2.compiti = prima; salvaPb(pb2); }
    });
  }

  /* ---------- Finestra «Protezioni» ---------- */
  let scelta = null;
  function finestra() {
    let velo = document.getElementById("protezioni-pc");
    if (!velo) {
      velo = el("div", "quiz-velo");
      velo.id = "protezioni-pc";
      velo.hidden = true;
      const foglio = el("div", "quiz-foglio largo");
      const testa = el("div", "quiz-testa");
      testa.appendChild(el("h2", "quiz-titolo", "🧱 Protezioni"));
      const x = bottone("✕", "quiz-chiudi", chiudiProtezioni);
      x.setAttribute("aria-label", "Chiudi");
      testa.appendChild(x);
      foglio.append(testa, el("div", "quiz-corpo"));
      velo.appendChild(foglio);
      velo.addEventListener("click", (e) => { if (e.target === velo) chiudiProtezioni(); });
      document.addEventListener("keydown", (e) => {
        if (velo.hidden) return;
        e.stopPropagation();
        if (e.key === "Escape") { e.preventDefault(); chiudiProtezioni(); }
      }, true);
      document.body.appendChild(velo);
    }
    return velo;
  }

  function apriProtezioni(id) {
    const pb = pbAperto();
    if (!pb) return;
    scelta = id || (Linea.protezioneDi(schemaCorrente, pb) || (pb.protezioni || [])[0] || {}).id || null;
    const velo = finestra();
    velo.hidden = false;
    requestAnimationFrame(() => velo.classList.add("visibile"));
    mostraProtezioni();
  }
  function chiudiProtezioni() {
    const velo = document.getElementById("protezioni-pc");
    if (!velo || velo.hidden) return;
    if (document.activeElement && velo.contains(document.activeElement)) document.activeElement.blur();
    velo.classList.remove("visibile");
    setTimeout(() => { velo.hidden = true; }, 200);
  }

  function mostraProtezioni() {
    const corpo = finestra().querySelector(".quiz-corpo");
    corpo.innerHTML = "";
    const pb = pbAperto();
    const lista = (pb && pb.protezioni) || [];
    if (!lista.length) {
      corpo.appendChild(el("p", "quiz-testo", "Ancora nessuna protezione. Scrivi i compiti della linea in uno schema di passaggio (pannello «Linea») e premi «Salva come protezione…»."));
      return;
    }
    if (!lista.some((p) => p.id === scelta)) scelta = lista[0].id;
    const schede = el("div", "partite-scelte");
    for (const p of lista) schede.appendChild(bottone(p.nome, "partite-pillola" + (p.id === scelta ? " attiva" : ""), () => { scelta = p.id; mostraProtezioni(); }));
    corpo.appendChild(schede);

    const p = lista.find((x) => x.id === scelta);
    const usata = schemiDelPlaybook().filter((s) => s.protezione === p.id);
    const nome = el("label", "riga-campo linea-nome-campo");
    nome.appendChild(el("span", "", "Nome"));
    const inNome = el("input");
    inNome.value = p.nome;
    inNome.maxLength = 40;
    inNome.addEventListener("change", () => {
      const v = inNome.value.trim();
      if (!v) { inNome.value = p.nome; return; }
      p.nome = v; salvaPb(pb); mostraProtezioni();
    });
    nome.appendChild(inNome);
    corpo.appendChild(nome);
    corpo.appendChild(el("p", "quiz-testo", `Usata in ${usata.length} ${usata.length === 1 ? "schema" : "schemi"}${usata.length ? ": " + usata.slice(0, 6).map((s) => s.nome || "Senza nome").join(", ") + (usata.length > 6 ? "…" : "") : ""}. Le modifiche valgono subito in tutti (tranne le eccezioni scritte nei singoli schemi).`));

    // Posti: quelli della linea usati negli schemi d'attacco + quelli già nella protezione
    const tutti = Depth.postiDelPlaybook(pb, schemiDelPlaybook()).get("attacco") || [];
    const righe = tutti.filter((x) => ruoloDi("attacco", x.ruolo) === "linea" || (p.compiti || {})[x.chiave]);
    for (const k of Object.keys(p.compiti || {})) if (!righe.some((x) => x.chiave === k)) righe.push({ chiave: k, ...Depth.descriviPosto(k) });
    const tab = el("div", "linea-righe linea-righe-prot");
    for (const x of righe) {
      const c = (p.compiti || {})[x.chiave] || {};
      const riga = el("div", "linea-riga");
      riga.appendChild(el("span", "linea-nome", x.testo));
      const r = sceltaRegola(c.regola);
      const nota = el("input", "linea-nota");
      nota.value = c.nota || "";
      nota.maxLength = 60;
      nota.placeholder = "Nota";
      const salva = () => {
        p.compiti = p.compiti || {};
        if (!r.value && !nota.value.trim()) delete p.compiti[x.chiave];
        else p.compiti[x.chiave] = { regola: r.value, nota: nota.value.trim() };
        salvaPb(pb);
      };
      r.addEventListener("change", salva);
      nota.addEventListener("change", salva);
      riga.append(r, nota);
      tab.appendChild(riga);
    }
    // Un altro posto (TE, RB…)
    const altri = tutti.filter((x) => !righe.some((y) => y.chiave === x.chiave));
    corpo.appendChild(tab);
    if (altri.length) {
      const add = el("select", "linea-aggiungi");
      add.appendChild(new Option("＋ Compito a un altro ruolo (TE, RB…)…", ""));
      for (const x of altri) add.appendChild(new Option(x.testo, x.chiave));
      add.addEventListener("change", () => {
        p.compiti = { ...(p.compiti || {}), [add.value]: { regola: "pass", nota: "" } };
        salvaPb(pb);
        mostraProtezioni();
      });
      corpo.appendChild(add);
    }
    const via = bottone("Elimina questa protezione…", "quiz-link distruttivo", () => {
      if (via.dataset.conferma !== "1") {
        via.dataset.conferma = "1";
        via.textContent = usata.length ? `Sicuro? ${usata.length} schemi la usano: resteranno senza protezione. Clicca di nuovo` : "Sicuro? Clicca di nuovo per eliminarla";
        return;
      }
      pb.protezioni = lista.filter((x) => x.id !== p.id);
      // Gli schemi che la usavano: i compiti diventano loro, così non si perde niente
      const cambiati = [];
      for (const s of usata) {
        const vero = schemaCorrente && schemaCorrente.id === s.id ? schemaCorrente : s;
        const posti = Depth.posti(vero);
        for (const g of vero.giocatori) {
          const c = (p.compiti || {})[posti.get(g)];
          if (c && !g.compito) g.compito = { ...c };
        }
        delete vero.protezione;
        cambiati.push(vero);
      }
      if (cambiati.length) Dati.aggiornaMolti(cambiati);
      salvaPb(pb);
      mostraProtezioni();
      mostraAvviso(`Protezione «${p.nome}» eliminata${usata.length ? ": i suoi compiti restano scritti negli schemi" : ""}`);
    });
    corpo.appendChild(via);
  }

  return { mostra, apriProtezioni };
})();

/* ==========================================================================
   FOGLIO DELLA LINEA DA STAMPARE (galleria di stampa → «Linea (OL)»)
   - "schede":  4 schemi per foglio: mini-schema con le sigle e la tabella
                dei compiti (chi, regola, nota)
   - "tabella": A4 orizzontale, una riga per schema e una colonna per ogni
                uomo di linea (da sinistra a destra): si legge come un wristband
   Solo schemi d'attacco (quelli scelti in «Cosa stampare»).
   ========================================================================== */
function costruisciFoglioLinea(opzioni, contenitore) {
  const tutti = schemiDaStampare(opzioni.cosa || "attacco").filter((s) => s.lato === "attacco" && !s.bozza);
  const pb = Playbook.trova(playbookCorrente.id) || playbookCorrente;
  let schemi = tutti;
  if (opzioni.limite) schemi = schemi.slice(0, opzioni.stileLinea === "tabella" ? 22 : 4);
  const nomePosto = (posto, g) => (posto ? Depth.descriviPosto(posto).testo : g.etichetta);
  const testoProt = (s) => { const p = Linea.protezioneDi(s, pb); return p ? p.nome : ""; };
  const titoloSchema = (s) => `${s.chiamata ? s.chiamata + " · " : ""}${s.nome || "Senza nome"}`;
  const sezLinea = typeof sezioneDaCosa === "function" ? sezioneDaCosa(opzioni.cosa) : null; // stampa di una sola sezione

  if (opzioni.stileLinea === "tabella") {
    // Le colonne: i posti della linea, da sinistra a destra (posizione media)
    const xMedia = new Map();
    for (const s of schemi) for (const [g, posto] of Depth.posti(s)) {
      if (!Linea.eLinea(g)) continue;
      const v = xMedia.get(posto) || { somma: 0, n: 0 };
      v.somma += g.x; v.n++;
      xMedia.set(posto, v);
    }
    const colonne = [...xMedia.entries()].sort((a, b) => a[1].somma / a[1].n - b[1].somma / b[1].n).map(([k]) => k);
    // Righe per pagina: uno schema = una riga, due se ha le note
    const RIGHE = 22;
    const gruppi = [];
    let corrente = [], usate = 0;
    for (const s of schemi) {
      const r = (s.notaLinea || "").trim() ? 2 : 1;
      if (corrente.length && usate + r > RIGHE) { gruppi.push(corrente); corrente = []; usate = 0; }
      corrente.push(s);
      usate += r;
    }
    if (corrente.length || !gruppi.length) gruppi.push(corrente);
    const pagine = gruppi.length;
    for (let n = 0; n < pagine; n++) {
      const pag = elemento("section", "pagina-stampa pagina-linea orizzontale");
      pag.appendChild(intestazione(`Compiti della linea · ${pb.nome}${sezLinea ? " · " + sezLinea.nome : ""}`, n + 1, pagine));
      const t = elemento("table", "linea-stampa-tabella");
      const testa = elemento("tr");
      testa.appendChild(elemento("th", "col-schema", "Schema"));
      testa.appendChild(elemento("th", "col-prot", "Protezione"));
      for (const k of colonne) testa.appendChild(elemento("th", "", Depth.descriviPosto(k).testo));
      testa.appendChild(elemento("th", "col-altri", "Altri che bloccano"));
      t.appendChild(testa);
      for (const s of gruppi[n]) {
        const compiti = Linea.compiti(s, pb);
        const perPosto = new Map([...compiti.entries()].map(([g, c]) => [c.posto, { g, c }]));
        const tr = elemento("tr");
        tr.appendChild(elemento("td", "col-schema", titoloSchema(s)));
        tr.appendChild(elemento("td", "col-prot", testoProt(s)));
        for (const k of colonne) {
          const x = perPosto.get(k);
          const td = elemento("td");
          if (x) {
            const r = Linea.regola(x.c.regola);
            td.appendChild(elemento("b", "", r ? r.sigla : ""));
            if (x.c.nota) td.appendChild(elemento("small", "", x.c.nota));
          }
          tr.appendChild(td);
        }
        const altri = [...compiti.entries()].filter(([g]) => !Linea.eLinea(g))
          .map(([g, c]) => `${nomePosto(c.posto, g)}: ${(Linea.regola(c.regola) || {}).sigla || ""}${c.nota ? " " + c.nota : ""}`);
        tr.appendChild(elemento("td", "col-altri", altri.join(" · ")));
        t.appendChild(tr);
        if ((s.notaLinea || "").trim()) {
          const trNote = elemento("tr", "riga-note-linea");
          const td = elemento("td", "", "");
          td.colSpan = colonne.length + 3;
          td.appendChild(elemento("b", "", "Note: "));
          td.appendChild(document.createTextNode(s.notaLinea.trim()));
          trNote.appendChild(td);
          t.appendChild(trNote);
        }
      }
      pag.appendChild(t);
      pag.appendChild(legendaLinea());
      contenitore.appendChild(pag);
    }
    return { titolo: `${pb.nome} - Compiti della linea`, pagine, orizzontale: true, carta: "A4" };
  }

  // Schede: 4 per foglio
  const perPagina = 4;
  const pagine = Math.max(1, Math.ceil(schemi.length / perPagina));
  for (let n = 0; n < pagine; n++) {
    const pag = elemento("section", "pagina-stampa pagina-linea");
    pag.appendChild(intestazione(`Compiti della linea · ${pb.nome}${sezLinea ? " · " + sezLinea.nome : ""}`, n + 1, pagine));
    const griglia = elemento("div", "linea-stampa-griglia");
    for (const s of schemi.slice(n * perPagina, (n + 1) * perPagina)) {
      const scheda = elemento("article", "linea-stampa-scheda");
      const titolo = elemento("div", "linea-stampa-titolo");
      titolo.appendChild(elemento("strong", "", titoloSchema(s)));
      const prot = testoProt(s);
      titolo.appendChild(elemento("span", "", [nomeFormazione(s), prot ? `Protezione: ${prot}` : ""].filter(Boolean).join(" · ")));
      scheda.appendChild(titolo);
      const svg = document.createElementNS(SVG_NS, "svg");
      svg.setAttribute("class", "campo-stampa");
      conCampoDi(s, () => disegnaCampo(svg, s, { stampa: true }));
      scheda.appendChild(svg);
      const compiti = Linea.compiti(s, pb);
      const blocca = s.giocatori.filter((g) => Linea.eLinea(g) || compiti.has(g))
        .sort((a, b) => (Linea.eLinea(b) - Linea.eLinea(a)) || a.x - b.x);
      const posti = Depth.posti(s);
      const t = elemento("table", "linea-stampa-compiti");
      for (const g of blocca) {
        const c = compiti.get(g);
        const r = c && Linea.regola(c.regola);
        const tr = elemento("tr");
        tr.appendChild(elemento("th", "", nomePosto(posti.get(g), g)));
        tr.appendChild(elemento("td", "", r ? r.nome : ""));
        tr.appendChild(elemento("td", "nota", (c && c.nota) || ""));
        t.appendChild(tr);
      }
      scheda.appendChild(t);
      if ((s.notaLinea || "").trim()) {
        const note = elemento("p", "linea-stampa-note");
        note.appendChild(elemento("b", "", "Note: "));
        note.appendChild(document.createTextNode(s.notaLinea.trim()));
        scheda.appendChild(note);
      }
      griglia.appendChild(scheda);
    }
    if (!schemi.length) griglia.appendChild(elemento("p", "", "Nessuno schema d'attacco da stampare."));
    pag.appendChild(griglia);
    contenitore.appendChild(pag);
  }
  return { titolo: `${pb.nome} - Compiti della linea`, pagine, orizzontale: false, carta: "A4" };
}

function legendaLinea() {
  const p = elemento("p", "linea-stampa-legenda");
  p.textContent = REGOLE_LINEA.map((r) => `${r.sigla} ${r.nome}`).join(" · ");
  return p;
}
