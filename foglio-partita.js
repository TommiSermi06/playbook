/* ==========================================================================
   FOGLIO PARTITA (versione di carta della modalità partita)
   --------------------------------------------------------------------------
   Quando in campo non si può usare il telefono:
   1. si stampa il «Foglio partita» (galleria di stampa): un assistente
      scrive a mano, riga per riga, chiamata, yarde, esito e giocatore;
   2. a fine partita il foglio diventa testo (a mano, o dalle foto)
      e si incolla in «Partite e statistiche» → «＋ Aggiungi dal foglio»:
      down, distanza e posizione si ricalcolano da soli (partite.js) e la
      partita entra nel report e nei consigli come quelle del telefono.

   Formato del testo, una riga per azione:
     avversario: Rhinos          data: 30/11/2026      (facoltative, in cima)
     D P25                       inizio drive dalla propria 25 (D L30 = loro 30, D 50)
     12 +5 C #22                 chiamata (numero o nome), yarde, esito, giocatore
     GOLD HITCH 0 I              col nome dello schema
     14 -3 S [2&8]               tra quadre il down & distanza scritto sul foglio (controllo)
     PUNT · FG OK · FG NO        fine del drive col calcio
     // commento                 riga ignorata
   Esiti: C corsa · P completo · I incompleto · S sack · INT intercetto ·
          F fumble perso · PEN penalità (yarde + a favore, − contro)
   ========================================================================== */

const CODICI_ESITO = {
  c: "corsa", corsa: "corsa", run: "corsa", r: "corsa",
  p: "completo", completo: "completo", comp: "completo",
  i: "incompleto", inc: "incompleto", incompleto: "incompleto",
  s: "sack", sack: "sack",
  int: "intercetto", intercetto: "intercetto",
  f: "fumble", fum: "fumble", fumble: "fumble",
  pen: "penalita", penalita: "penalita", "penalità": "penalita", flag: "penalita",
};

/* ==========================================================================
   1. LA STAMPA
   ========================================================================== */
function costruisciFoglioPartita(opzioni, contenitore) {
  const conElenco = opzioni.stileFoglio !== "righe";
  const righe = 32; // righe da 7 mm: riempiono il foglio A4 sotto intestazione e legenda
  const fogli = Math.max(1, Math.min(6, opzioni.fogliPartita || 3));
  const schemi = schemiDelPlaybook().filter((s) => s.lato === "attacco" && !s.bozza)
    .sort((a, b) => (a.chiamata || 9999) - (b.chiamata || 9999) || (a.nome || "").localeCompare(b.nome || "", "it"));
  const pagine = Math.min(fogli, opzioni.limite ? 1 : fogli);
  for (let n = 0; n < pagine; n++) {
    const pag = elemento("section", "pagina-stampa pagina-foglio-partita");
    pag.appendChild(intestazione(`Foglio partita · ${playbookCorrente.nome}`, n + 1, fogli));

    const campi = elemento("div", "foglio-campi");
    for (const [nome, largo] of [["Avversario", 3], ["Data", 1.4], ["Scrive", 2]]) {
      const c = elemento("div", "foglio-campo");
      c.style.flex = largo;
      c.appendChild(elemento("span", "", nome));
      campi.appendChild(c);
    }
    pag.appendChild(campi);

    if (n === 0 || !conElenco) {
      const leg = elemento("div", "foglio-legenda");
      leg.innerHTML =
        "<strong>Esito</strong> C corsa · P completo · I incompleto · S sack · INT intercetto · F fumble perso · PEN penalità " +
        "&nbsp;·&nbsp; <strong>Yarde</strong> +guadagnate / −perse " +
        "&nbsp;·&nbsp; <strong>Righe speciali</strong> nella colonna Chiamata: <em>D P25</em> inizio drive dalla propria 25 (<em>D L30</em> loro 30) · <em>PUNT</em> · <em>FG OK</em> / <em>FG NO</em>";
      pag.appendChild(leg);
    }

    const corpo = elemento("div", "foglio-corpo");
    const tab = elemento("table", "foglio-tabella");
    const testa = elemento("tr");
    for (const [t, c] of [["#", "n"], ["Chiamata", "chiamata"], ["Yarde", "yarde"], ["Esito", "esito"], ["Gioc. #", "gioc"], ["Down & dist.", "down"], ["Note", "note"]]) {
      testa.appendChild(elemento("th", "col-" + c, t));
    }
    tab.appendChild(testa);
    for (let r = 1; r <= righe; r++) {
      const tr = elemento("tr");
      tr.appendChild(elemento("td", "col-n", String(n * righe + r)));
      for (const c of ["chiamata", "yarde", "esito", "gioc", "down", "note"]) tr.appendChild(elemento("td", "col-" + c));
      tab.appendChild(tr);
    }
    corpo.appendChild(tab);

    if (conElenco) {
      const lato = elemento("aside", "foglio-elenco" + (schemi.length > 44 ? " due-colonne" : ""));
      lato.appendChild(elemento("strong", "", "Chiamate"));
      const ul = elemento("ul");
      for (const s of schemi) {
        const li = elemento("li");
        li.appendChild(elemento("b", "", s.chiamata ? String(s.chiamata) : "–"));
        li.appendChild(elemento("span", "", s.nome || "Senza nome"));
        ul.appendChild(li);
      }
      if (!schemi.length) ul.appendChild(elemento("li", "vuoto", "Nessuno schema d'attacco"));
      lato.appendChild(ul);
      corpo.appendChild(lato);
    }
    pag.appendChild(corpo);
    pag.appendChild(elemento("p", "foglio-piede", "Down & dist.: facoltativo, per controllo — l'app li ricalcola da sola. A fine partita: Partite e statistiche → ＋ Aggiungi dal foglio."));
    contenitore.appendChild(pag);
  }
  return { titolo: `${playbookCorrente.nome} - Foglio partita`, pagine };
}

/* ==========================================================================
   2. DAL TESTO ALLA PARTITA
   ========================================================================== */
function normalizzaNome(t) {
  return String(t || "").toLowerCase().replace(/[^a-z0-9à-ù]+/g, " ").trim();
}

function leggiDataFoglio(t) {
  t = t.trim();
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?$/);
  if (m) {
    const anno = m[3] ? (m[3].length === 2 ? "20" + m[3] : m[3]) : String(new Date().getFullYear());
    return `${anno}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  return null;
}

function ylDaTesto(t) {
  // P25 / propria 25 → 25 · L30 / loro 30 → 70 · 50 / metà → 50
  t = t.toLowerCase().replace(/\s+/g, "");
  if (/^(50|meta|metà|mc)$/.test(t)) return 50;
  let m = t.match(/^(p|propria|n|nostra)(\d{1,2})$/);
  if (m) return Math.max(1, Math.min(50, Number(m[2])));
  m = t.match(/^(l|loro|a|avv)(\d{1,2})$/);
  if (m) return 100 - Math.max(1, Math.min(50, Number(m[2])));
  m = t.match(/^(\d{1,2})$/);
  if (m) return Math.max(1, Math.min(99, Number(m[1])));
  return null;
}

/* Restituisce { avversario, data, righe: [{ testo, azione?, errore?, avviso? }] } */
function leggiFoglio(testo, schemi) {
  const out = { avversario: "", data: null, righe: [] };
  const perNumero = new Map(schemi.filter((s) => s.chiamata).map((s) => [String(s.chiamata), s]));
  const perNome = schemi.map((s) => ({ s, nome: normalizzaNome(s.nome) })).filter((x) => x.nome)
    .sort((a, b) => b.nome.length - a.nome.length);

  const linee = String(testo || "").split(/\r?\n|;/);
  for (const grezza of linee) {
    const riga = grezza.replace(/\/\/.*$/, "").replace(/^\s*\d+\s*[).]\s+/, "").trim(); // via i commenti e «12) » numeri di riga
    if (!riga) continue;
    const r = { testo: riga };
    out.righe.push(r);
    let m;
    if ((m = riga.match(/^(avversario|vs|contro)\s*[:=]?\s*(.+)$/i))) { out.avversario = m[2].trim().slice(0, 60); r.info = `Avversario: ${out.avversario}`; continue; }
    if ((m = riga.match(/^data\s*[:=]?\s*(.+)$/i))) {
      const d = leggiDataFoglio(m[1]);
      if (d) { out.data = d; r.info = `Data: ${d}`; } else r.errore = "Data non capita (es. 30/11/2026)";
      continue;
    }
    if ((m = riga.match(/^(d|drive)\s+(.+)$/i))) {
      const yl = ylDaTesto(m[2]);
      if (yl == null) r.errore = "Inizio drive non capito (es. D P25, D L30, D 50)";
      else r.azione = { tipo: "drive", yl };
      continue;
    }
    if (/^punt$/i.test(riga)) { r.azione = { tipo: "calcio", calcio: "punt" }; continue; }
    if ((m = riga.match(/^fg\s*(.*)$/i))) {
      const e = m[1].trim().toLowerCase();
      if (/^(ok|si|sì|✓|v|buono|dentro|segnato|\+)?$/.test(e)) r.azione = { tipo: "calcio", calcio: "fg-ok" };
      else if (/^(no|x|✗|fuori|sbagliato|-)$/.test(e)) r.azione = { tipo: "calcio", calcio: "fg-no" };
      else r.errore = "Field goal: scrivi FG OK o FG NO";
      continue;
    }

    // Un gioco: chiamata, yarde, esito, #giocatore, [controllo]
    let resto = riga;
    let controllo = null;
    resto = resto.replace(/\[([^\]]*)\]/, (_, c) => { controllo = c.trim(); return " "; });
    let giocatore = null;
    resto = resto.replace(/#\s*(\d{1,3})\b/, (_, n) => { giocatore = n; return " "; });
    const parole = resto.split(/\s+/).filter(Boolean);
    // Chiamata: numero di chiamata, oppure il nome più lungo che combacia
    let schema = null, usate = 0;
    if (parole.length && perNumero.has(parole[0])) { schema = perNumero.get(parole[0]); usate = 1; }
    else {
      const testoNorm = normalizzaNome(parole.join(" "));
      for (const x of perNome) {
        if (testoNorm === x.nome || testoNorm.startsWith(x.nome + " ")) {
          schema = x.s;
          usate = x.nome.split(" ").length;
          // le parole «di punteggiatura» non contano: riallinea sulle parole originali
          let conta = 0, i = 0;
          while (i < parole.length && conta < usate) { conta += normalizzaNome(parole[i]).split(" ").filter(Boolean).length; i++; }
          usate = i;
          break;
        }
      }
    }
    let dopo = parole.slice(usate);
    let nomeLibero = null;
    if (!schema && /^\d{1,3}$/.test(parole[0] || "") && parole.length >= 3) {
      // Un numero di chiamata che nel playbook non c'è
      nomeLibero = `N° ${parole[0]}`;
      dopo = parole.slice(1);
    } else if (!schema) {
      // Chiamata sconosciuta: tutto fino alle yarde
      const iy = dopo.findIndex((w) => /^[+−-]?\d{1,2}$/.test(w));
      if (iy <= 0) { r.errore = "Non trovo chiamata, yarde ed esito (es. 12 +5 C #22)"; continue; }
      nomeLibero = dopo.slice(0, iy).join(" ");
      dopo = dopo.slice(iy);
    }
    let yarde = null, esito = null;
    for (const w of dopo) {
      const k = w.toLowerCase().replace(/[.,]$/, "");
      if (yarde == null && /^[+−-]?\d{1,2}$/.test(k)) { yarde = Number(k.replace("−", "-")); continue; }
      if (esito == null && CODICI_ESITO[k]) { esito = CODICI_ESITO[k]; continue; }
      if (giocatore == null && /^\d{1,3}$/.test(k) && yarde != null && esito != null) { giocatore = k; continue; }
    }
    if (!esito) { r.errore = "Manca l'esito (C, P, I, S, INT, F, PEN)"; continue; }
    if (yarde == null) {
      if (esito === "incompleto") yarde = 0;
      else { r.errore = "Mancano le yarde (es. +5, −3, 0)"; continue; }
    }
    r.azione = {
      tipo: "gioco", schema: schema ? schema.id : null, nome: schema ? schema.nome : nomeLibero,
      chiamata: schema ? schema.chiamata || null : null,
      formazione: schema ? nomeFormazione(schema) : "", categoria: schema ? schema.categoria || null : null,
      yarde, esito, giocatore: giocatore || null,
    };
    if (!schema) r.avviso = `«${nomeLibero}» non è nel playbook: conta lo stesso, ma senza formazione e categoria (controlla il numero)`;
    if (controllo) r.controllo = controllo;
  }
  return out;
}

// Rilegge le azioni come farebbe la partita: situazione di ogni gioco e confronto col controllo scritto
function verificaFoglio(letto) {
  const partita = { azioni: letto.righe.filter((r) => r.azione).map((r) => r.azione) };
  const rilettura = Partite.rileggi(partita);
  const perAzione = new Map(rilettura.giochi.map((g) => [g.azione, g]));
  let inCorso = false; // c'è un drive in corso?
  for (const r of letto.righe) {
    if (!r.azione) continue;
    if (r.azione.tipo === "drive") { inCorso = true; continue; }
    if (r.azione.tipo === "gioco") {
      const g = perAzione.get(r.azione);
      if (!g) { r.errore = "Prima di questa azione manca l'inizio del drive (es. D P25)"; continue; }
      r.sit = g.sit;
      r.evento = g.evento;
      inCorso = !["td", "palla-persa", "downs", "safety"].includes(g.evento);
      if (r.controllo) {
        const m = r.controllo.match(/^(\d)\s*[&°ºe\-x/ ]+\s*(\d{1,2}|g|goal)/i);
        if (m) {
          const d = Number(m[1]);
          const dist = /^g/i.test(m[2]) ? 100 - g.sit.yl : Number(m[2]);
          if (d !== g.sit.down || dist !== g.sit.distanza) {
            r.avviso = (r.avviso ? r.avviso + " · " : "") + `sul foglio c'è ${r.controllo}, ricalcolato ${Partite.testoSituazione(g.sit)}: controlla le yarde delle righe prima`;
          }
        }
      }
    } else if (r.azione.tipo === "calcio") {
      if (!inCorso) r.avviso = "Calcio senza un drive in corso (il drive era già finito): verrà ignorato";
      inCorso = false;
    }
  }
  return rilettura;
}

/* ==========================================================================
   3. LA FINESTRA «AGGIUNGI DAL FOGLIO» (dentro «Partite e statistiche»)
   ========================================================================== */
const ImportaFoglio = (() => {
  let pb = null, finito = null;

  function el(tag, classe, testo) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (testo != null) e.textContent = testo;
    return e;
  }

  function apri(playbook, corpo, alTermine) {
    pb = playbook;
    finito = alTermine;
    corpo.innerHTML = "";
    corpo.appendChild(el("p", "quiz-testo",
      "Incolla qui il foglio partita trascritto, una riga per azione. Down, distanza e posizione si ricalcolano da soli: controlla l'anteprima a destra e salva."));
    const griglia = el("div", "importa-griglia");
    const sx = el("div", "importa-sx");
    const area = el("textarea", "importa-testo");
    area.spellcheck = false;
    area.placeholder = "avversario: Rhinos\ndata: 30/11/2026\nD P25\n12 +5 C #22\n14 0 I\n9 +11 P #11 [3&5]\nPUNT\nD L40\n…";
    sx.appendChild(area);
    const aiuto = el("details", "importa-aiuto");
    aiuto.innerHTML = "<summary>Come si scrive</summary>" +
      "<p><b>D P25</b> inizio drive dalla propria 25 (<b>D L30</b> loro 30, <b>D 50</b> metà campo)<br>" +
      "<b>12 +5 C #22</b> chiamata (numero o nome), yarde, esito, giocatore<br>" +
      "<b>[2&amp;8]</b> facoltativo: il down scritto sul foglio, per controllo<br>" +
      "<b>PUNT</b> · <b>FG OK</b> · <b>FG NO</b> fine del drive<br>" +
      "Esiti: <b>C</b> corsa · <b>P</b> completo · <b>I</b> incompleto · <b>S</b> sack · <b>INT</b> intercetto · <b>F</b> fumble perso · <b>PEN</b> penalità<br>" +
      "In cima, facoltativo: <b>avversario: Rhinos</b> e <b>data: 30/11/2026</b></p>";
    sx.appendChild(aiuto);
    griglia.appendChild(sx);
    const dx = el("div", "importa-dx");
    griglia.appendChild(dx);
    corpo.appendChild(griglia);

    const piede = el("div", "quiz-azioni");
    const annulla = el("button", "quiz-secondario", "Annulla");
    annulla.type = "button";
    annulla.addEventListener("click", () => finito(null));
    const salva = el("button", "quiz-pieno", "Salva la partita");
    salva.type = "button";
    piede.append(annulla, salva);
    corpo.appendChild(piede);

    let letto = null;
    const aggiorna = () => {
      letto = leggiFoglio(area.value, schemiDelPlaybook(pb.id).filter((s) => s.lato === "attacco" && !s.bozza));
      verificaFoglio(letto);
      mostraAnteprima(dx, letto);
      const errori = letto.righe.filter((r) => r.errore).length;
      const giochi = letto.righe.filter((r) => r.azione && r.azione.tipo === "gioco" && !r.errore).length;
      salva.disabled = Boolean(errori) || !giochi;
      salva.textContent = errori ? `Correggi ${errori} ${errori === 1 ? "riga" : "righe"}` : `Salva la partita (${giochi} azioni)`;
    };
    area.addEventListener("input", aggiorna);
    salva.addEventListener("click", () => {
      if (!letto || salva.disabled) return;
      const p = Partite.nuova(pb, { avversario: letto.avversario, data: letto.data });
      p.azioni = letto.righe.filter((r) => r.azione && !r.errore).map((r) => ({ ...r.azione }));
      p.chiusa = true;
      p.daFoglio = true;
      Partite.salva(p);
      finito(p);
    });
    aggiorna();
    setTimeout(() => area.focus(), 50);
  }

  function mostraAnteprima(box, letto) {
    box.innerHTML = "";
    const righe = letto.righe;
    if (!righe.length) { box.appendChild(el("p", "importa-vuoto", "L'anteprima compare qui mentre scrivi.")); return; }
    const testa = el("p", "importa-riassunto");
    const giochi = righe.filter((r) => r.azione && r.azione.tipo === "gioco" && !r.errore).length;
    const errori = righe.filter((r) => r.errore).length;
    const avvisi = righe.filter((r) => r.avviso && !r.errore).length;
    testa.textContent = [letto.avversario ? `vs ${letto.avversario}` : "Avversario non scritto", letto.data || "data di oggi",
      `${giochi} azioni`, errori ? `${errori} da correggere` : "", avvisi ? `${avvisi} da controllare` : ""].filter(Boolean).join(" · ");
    box.appendChild(testa);
    const lista = el("ol", "importa-lista");
    for (const r of righe) {
      const li = el("li", r.errore ? "errore" : r.avviso ? "avviso" : r.info ? "info" : "");
      const sopra = el("div", "importa-riga");
      if (r.sit) sopra.appendChild(el("span", "importa-sit", `${Partite.testoSituazione(r.sit)} · ${Partite.testoPosizione(r.sit.yl)}`));
      else sopra.appendChild(el("span", "importa-sit vuota", !r.azione ? (r.info ? "info" : "?") : r.azione.tipo === "drive" ? "drive" : r.azione.tipo === "calcio" ? "calcio" : "—"));
      sopra.appendChild(el("span", "importa-cosa", descrivi(r)));
      li.appendChild(sopra);
      if (r.errore) li.appendChild(el("small", null, "✗ " + r.errore));
      else if (r.avviso) li.appendChild(el("small", null, "⚠ " + r.avviso));
      lista.appendChild(li);
    }
    box.appendChild(lista);
  }

  function descrivi(r) {
    if (r.info) return r.info;
    if (!r.azione) return r.testo;
    const a = r.azione;
    if (a.tipo === "drive") return `Inizio drive · ${Partite.testoPosizione(a.yl)}`;
    if (a.tipo === "calcio") return Partite.FINE_DRIVE[a.calcio];
    const e = ESITI.find((x) => x.id === a.esito) || {};
    const ev = r.evento === "td" ? " → TOUCHDOWN" : r.evento === "primo-down" ? " → primo down" : r.evento === "palla-persa" ? " → palla persa" : r.evento === "downs" ? " → persa sui down" : "";
    return `${a.chiamata ? a.chiamata + " · " : ""}${a.nome} · ${e.zero ? "" : (a.yarde > 0 ? "+" : "") + a.yarde + " yd · "}${e.nome}${a.giocatore ? " · #" + a.giocatore : ""}${ev}`;
  }

  return { apri };
})();
