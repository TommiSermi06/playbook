/* ==========================================================================
   PARTITE: le azioni segnate in gara e le statistiche (computer e telefono)
   --------------------------------------------------------------------------
   Una partita è una lista di azioni, in ordine:
     { tipo: "drive", yl }                         → inizia un drive da yl
     { tipo: "gioco", schema, nome, formazione, categoria,
       yarde, esito, giocatore }                   → uno schema giocato
     { tipo: "calcio", calcio: "punt" | "fg-ok" | "fg-no" } → fine drive col calcio
     { tipo: "situazione", down, distanza, yl }    → correzione a mano
   Down, distanza e posizione NON si salvano: si ricalcolano ogni volta
   rileggendo le azioni («come la catena degli arbitri»). Così annullare o
   correggere un'azione di metà partita sistema da solo tutte le successive.

   yl = yarde dalla PROPRIA linea di meta (0–100): 25 = «propria 25»,
   70 = «loro 30», 100 = touchdown.

   Archivio: sul telefono/computer (localStorage) e online (supabase/partite.sql)
   quando c'è rete. Le partite appartengono al proprietario del playbook.
   ========================================================================== */

const ESITI = [
  { id: "corsa",      nome: "Corsa",         icona: "🏃", tipo: "corsa" },
  { id: "completo",   nome: "Completo",      icona: "✅", tipo: "passaggio" },
  { id: "incompleto", nome: "Incompleto",    icona: "✖️", tipo: "passaggio", zero: true },
  { id: "sack",       nome: "Sack",          icona: "💥", tipo: "passaggio" },
  { id: "intercetto", nome: "Intercetto",    icona: "🔄", tipo: "passaggio", perdita: true },
  { id: "fumble",     nome: "Fumble perso",  icona: "🏈", perdita: true },
  { id: "penalita",   nome: "Penalità",      icona: "🚩", penalita: true },
];

const Partite = (() => {
  const CATEGORIE_PASSAGGIO = ["passaggio", "play-action", "screen"];

  /* ---------- Archivio ---------- */
  const chiave = () => "playbook.partite." + (typeof Cloud !== "undefined" && Cloud.utente ? Cloud.utente.id : "locale");
  const chiaveDaInviare = () => chiave() + ".da-inviare";
  function leggi(k, vuoto) { try { return JSON.parse(localStorage.getItem(k)) || vuoto; } catch { return vuoto; } }
  function scrivi(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* memoria piena */ } }

  const tutte = () => leggi(chiave(), []);
  // Le partite giocate (lo scouting dell'avversario sta nello stesso archivio, con scout: true)
  const delPlaybook = (idPb) => tutte().filter((p) => p.playbook === idPb && !p.eliminata && !p.scout)
    .sort((a, b) => (b.data || "").localeCompare(a.data || "") || (b.creata || 0) - (a.creata || 0));
  /* Scouting (scouting.js): un video dell'avversario osservato = un record
     { scout: true, avversario, fonte, azioni: [ { down, distanza, zona, fronte, copertura, pressione, contro, nota } ] }
     Stesso archivio e stessa tabella online delle partite: lo compilano
     anche i co-allenatori con «modifica» e funziona senza rete. */
  const scoutDelPlaybook = (idPb) => tutte().filter((p) => p.playbook === idPb && !p.eliminata && p.scout)
    .sort((a, b) => (a.creata || 0) - (b.creata || 0));
  const trova = (id) => tutte().find((p) => p.id === id) || null;

  function salva(p, { invia = true } = {}) {
    p.aggiornata = Date.now();
    const lista = tutte().filter((x) => x.id !== p.id);
    lista.push(p);
    scrivi(chiave(), lista);
    const da = new Set(leggi(chiaveDaInviare(), []));
    da.add(p.id);
    scrivi(chiaveDaInviare(), [...da]);
    if (invia) inviaInAttesa();
    return p;
  }

  async function elimina(id) {
    scrivi(chiave(), tutte().filter((p) => p.id !== id));
    const da = new Set(leggi(chiaveDaInviare(), []));
    da.delete(id);
    scrivi(chiaveDaInviare(), [...da]);
    if (online()) await Cloud.eliminaPartita(id);
  }

  const online = () => typeof Cloud !== "undefined" && Cloud.attivo && Cloud.utente;

  let invioInCorso = null;
  async function inviaInAttesa() {
    if (!online()) return false;
    if (invioInCorso) return invioInCorso;
    invioInCorso = (async () => {
      const ids = leggi(chiaveDaInviare(), []);
      const lista = tutte().filter((p) => ids.includes(p.id));
      try {
        await Cloud.salvaPartite(lista);
        const resto = new Set(leggi(chiaveDaInviare(), []));
        for (const p of lista) if (trova(p.id) && trova(p.id).aggiornata === p.aggiornata) resto.delete(p.id);
        scrivi(chiaveDaInviare(), [...resto]);
        ultimoErrore = "";
        return true;
      } catch (errore) {
        ultimoErrore = errore.message;
        return false;
      } finally {
        invioInCorso = null;
      }
    })();
    const giro = invioInCorso;
    giro.then((ok) => {
      // Modifiche arrivate durante l'invio: si manda anche quelle
      if (ok && inAttesa()) setTimeout(inviaInAttesa, 50);
      else for (const f of ascoltatori) f(ok);
    });
    return giro;
  }
  const ascoltatori = [];
  const quandoInviato = (f) => ascoltatori.push(f);
  let ultimoErrore = "";
  const inAttesa = () => leggi(chiaveDaInviare(), []).length;

  // Scarica le partite di un playbook e tiene la versione più recente di ognuna
  async function scarica(idPb) {
    if (!online()) return false;
    const remote = await Cloud.partite(idPb);
    const lista = tutte();
    const per = new Map(lista.map((p) => [p.id, p]));
    const daInviare = new Set(leggi(chiaveDaInviare(), []));
    for (const r of remote) {
      const l = per.get(r.id);
      if (!l || (!daInviare.has(r.id) && (r.aggiornata || 0) >= (l.aggiornata || 0))) per.set(r.id, r);
    }
    // Eliminate da un altro dispositivo: sparite online e non in attesa di invio
    const ids = new Set(remote.map((r) => r.id));
    for (const [id, p] of per) if (p.playbook === idPb && !ids.has(id) && !daInviare.has(id)) per.delete(id);
    scrivi(chiave(), [...per.values()]);
    inviaInAttesa();
    return true;
  }

  function nuova(pb, { avversario = "", data = null } = {}) {
    const id = "g_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    const oggi = new Date();
    const p = {
      id, playbook: pb.id,
      utente: pb.proprietario || (typeof Cloud !== "undefined" && Cloud.utente ? Cloud.utente.id : "locale"),
      avversario: String(avversario || "").trim().slice(0, 60),
      data: data || `${oggi.getFullYear()}-${String(oggi.getMonth() + 1).padStart(2, "0")}-${String(oggi.getDate()).padStart(2, "0")}`,
      azioni: [], chiusa: false, creata: Date.now(),
    };
    return salva(p);
  }

  /* ---------- La catena: down, distanza, posizione ---------- */
  const limita = (v, a, b) => Math.max(a, Math.min(b, v));
  const distanzaPrimoDown = (yl) => Math.min(10, 100 - yl);

  function testoPosizione(yl) {
    if (yl == null) return "";
    yl = Math.round(yl);
    if (yl === 50) return "metà campo";
    return yl < 50 ? `propria ${yl}` : `loro ${100 - yl}`;
  }
  function testoSituazione(s) {
    if (!s) return "";
    const goal = s.distanza >= 100 - s.yl;
    return `${s.down}° & ${goal ? "goal" : s.distanza}`;
  }

  // Dopo un gioco: la nuova situazione (o null se il drive è finito) e cosa è successo
  function avanza(s, yarde, esito) {
    const e = ESITI.find((x) => x.id === esito) || {};
    const y = e.zero ? 0 : yarde;
    const yl = s.yl + y;
    if (e.penalita) {
      const nyl = limita(yl, 1, 99);
      const fatte = nyl - s.yl;
      if (fatte >= s.distanza) return { stato: { down: 1, distanza: distanzaPrimoDown(nyl), yl: nyl }, evento: "primo-down" };
      return { stato: { down: s.down, distanza: limita(s.distanza - fatte, 1, 100 - nyl), yl: nyl }, evento: "penalita" };
    }
    if (yl >= 100 && !e.perdita) return { stato: null, evento: "td" };
    if (e.perdita) return { stato: null, evento: "palla-persa" };
    if (yl <= 0) return { stato: null, evento: "safety" };
    if (y >= s.distanza) return { stato: { down: 1, distanza: distanzaPrimoDown(yl), yl }, evento: "primo-down" };
    if (s.down >= 4) return { stato: null, evento: "downs" };
    return { stato: { down: s.down + 1, distanza: limita(s.distanza - y, 1, 100 - yl), yl }, evento: null };
  }

  /* Rilegge tutte le azioni: ogni gioco riceve la sua situazione (prima del
     gioco), il drive e l'esito; alla fine la situazione attuale. */
  function rileggi(p) {
    let stato = null, drive = 0, ultimoEvento = null;
    const giochi = [], drives = [];
    for (const a of p.azioni || []) {
      if (a.tipo === "drive") {
        drive++;
        stato = { down: 1, distanza: distanzaPrimoDown(a.yl), yl: a.yl };
        drives.push({ n: drive, inizio: a.yl, giochi: 0, yarde: 0, fine: null });
        ultimoEvento = null;
      } else if (a.tipo === "situazione") {
        if (!stato) { drive++; drives.push({ n: drive, inizio: a.yl, giochi: 0, yarde: 0, fine: null }); }
        stato = { down: limita(a.down, 1, 4), distanza: limita(a.distanza, 1, 99), yl: limita(a.yl, 1, 99) };
      } else if (a.tipo === "gioco" && stato) {
        const prima = { ...stato };
        const r = avanza(stato, a.yarde || 0, a.esito);
        const d = drives[drives.length - 1];
        const e = ESITI.find((x) => x.id === a.esito) || {};
        if (!e.penalita) { d.giochi++; d.yarde += e.zero ? 0 : (a.yarde || 0); }
        giochi.push({ azione: a, sit: prima, drive, evento: r.evento, partita: p });
        stato = r.stato;
        ultimoEvento = r.evento;
        if (!stato) d.fine = r.evento;
      } else if (a.tipo === "calcio" && stato) {
        const d = drives[drives.length - 1];
        d.fine = a.calcio;
        stato = null;
        ultimoEvento = a.calcio;
      }
    }
    return { stato, drive, giochi, drives, ultimoEvento };
  }

  /* ---------- Riuscita e situazioni ---------- */
  // Regola classica: 1° down almeno 40% della distanza, 2° il 60%, 3°/4° il primo down
  function riuscito(g) {
    const e = ESITI.find((x) => x.id === g.azione.esito) || {};
    if (e.penalita) return null; // non conta
    if (g.evento === "td") return true;
    if (e.perdita || g.evento === "safety") return false;
    const y = e.zero ? 0 : (g.azione.yarde || 0);
    const quota = g.sit.down === 1 ? 0.4 : g.sit.down === 2 ? 0.6 : 1;
    return y >= Math.ceil(g.sit.distanza * quota - 1e-9);
  }

  // Le situazioni del call sheet (SITUAZIONI di partita.js / mobile.js)
  function fasce(s) {
    if (!s) return [];
    const out = [];
    if (s.down === 1) out.push("1-10");
    else if (s.down === 2) out.push(s.distanza <= 3 ? "2-corto" : "2-lungo");
    else out.push(s.distanza <= 2 ? "3-corto" : s.distanza <= 6 ? "3-medio" : "3-lungo");
    if (s.yl >= 97 || (s.yl >= 95 && s.distanza >= 100 - s.yl)) out.push("goal-line");
    else if (s.yl >= 80) out.push("red-zone");
    return out;
  }

  function tipoGioco(a) {
    const e = ESITI.find((x) => x.id === a.esito) || {};
    if (e.tipo) return e.tipo;
    return CATEGORIE_PASSAGGIO.includes(a.categoria) ? "passaggio" : a.categoria === "corsa" ? "corsa" : "altro";
  }
  const grande = (g) => (g.azione.yarde || 0) >= (tipoGioco(g.azione) === "corsa" ? 10 : 15) && !(ESITI.find((x) => x.id === g.azione.esito) || {}).zero;

  /* ---------- Statistiche ---------- */
  function vuoto() { return { prove: 0, riuscite: 0, valide: 0, yarde: 0, grandi: 0, td: 0, perse: 0, primi: 0 }; }
  function aggiungi(t, g) {
    const r = riuscito(g);
    const e = ESITI.find((x) => x.id === g.azione.esito) || {};
    t.prove++;
    if (r === null) return;
    t.valide++;
    if (r) t.riuscite++;
    t.yarde += e.zero ? 0 : (g.azione.yarde || 0);
    if (grande(g)) t.grandi++;
    if (g.evento === "td") t.td++;
    if (e.perdita) t.perse++;
    if (g.evento === "primo-down") t.primi++;
  }
  const quota = (t) => (t.valide ? t.riuscite / t.valide : 0);
  const media = (t) => (t.valide ? t.yarde / t.valide : 0);

  function statistiche(partite) {
    const giochi = partite.flatMap((p) => rileggi(p).giochi);
    const tot = vuoto(), perSchema = new Map(), perFascia = new Map(), perFormazione = new Map(), perGiocatore = new Map();
    const perDown = { 1: { corsa: 0, passaggio: 0 }, 2: { corsa: 0, passaggio: 0 }, 3: { corsa: 0, passaggio: 0 }, 4: { corsa: 0, passaggio: 0 } };
    const per = (mappa, k, info) => { if (!mappa.has(k)) mappa.set(k, { ...vuoto(), ...info }); return mappa.get(k); };
    for (const g of giochi) {
      aggiungi(tot, g);
      const a = g.azione;
      if ((ESITI.find((x) => x.id === a.esito) || {}).penalita) continue;
      aggiungi(per(perSchema, a.schema || "nome:" + a.nome, { id: a.schema, nome: a.nome || "Schema", formazione: a.formazione, categoria: a.categoria, perFascia: new Map() }), g);
      for (const f of fasce(g.sit)) {
        aggiungi(per(perFascia, f, { id: f }), g);
        aggiungi(per(perSchema.get(a.schema || "nome:" + a.nome).perFascia, f, { id: f }), g);
      }
      if (a.formazione) aggiungi(per(perFormazione, a.formazione, { nome: a.formazione }), g);
      if (a.giocatore) aggiungi(per(perGiocatore, a.giocatore, { numero: a.giocatore }), g);
      const t = tipoGioco(a);
      if (perDown[g.sit.down] && (t === "corsa" || t === "passaggio")) perDown[g.sit.down][t]++;
    }
    return { giochi, tot, perSchema, perFascia, perFormazione, perGiocatore, perDown };
  }

  // Per i consigli in gara: come è andato ogni schema nelle situazioni date
  function consigli(partite, situazioni) {
    const st = statistiche(partite);
    const out = new Map();
    for (const [k, s] of st.perSchema) {
      const t = vuoto();
      for (const f of situazioni) {
        const x = s.perFascia.get(f);
        if (!x) continue;
        for (const c of Object.keys(t)) t[c] += x[c];
      }
      if (t.valide) out.set(s.id || k, t);
    }
    return out;
  }
  // Punteggio per ordinare: la riuscita «prudente» (poche prove contano meno)
  const punteggio = (t) => (t.riuscite + 1) / (t.valide + 2);

  /* ---------- Il report (stesso disegno su telefono e computer) ---------- */
  const NOMI_FASCE = {
    "1-10": "1° down", "2-corto": "2° & corto (1–3)", "2-lungo": "2° & lungo (4+)",
    "3-corto": "3°/4° & corto (1–2)", "3-medio": "3°/4° & medio (3–6)", "3-lungo": "3°/4° & lungo (7+)",
    "red-zone": "Red zone", "goal-line": "Goal line",
  };
  const FINE_DRIVE = { td: "Touchdown", "palla-persa": "Palla persa", downs: "Persa sui down", safety: "Safety",
    punt: "Punt", "fg-ok": "Field goal ✓", "fg-no": "Field goal sbagliato" };

  function el(tag, classe, testo) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (testo != null) e.textContent = testo;
    return e;
  }
  const pct = (t) => (t.valide ? Math.round(quota(t) * 100) + "%" : "–");
  const yd = (v) => (Math.round(v * 10) / 10).toLocaleString("it-IT");
  const classeQuota = (t) => (!t.valide ? "" : quota(t) >= 0.55 ? "alto" : quota(t) >= 0.4 ? "medio" : "basso");

  function report(box, partite, { drive = false, rosa = [], ordine = "chiamate" } = {}) {
    box.innerHTML = "";
    const st = statistiche(partite);
    if (!st.giochi.length) {
      box.appendChild(el("p", "report-vuoto", "Ancora nessuna azione segnata."));
      return st;
    }
    const t = st.tot;
    // Numeri grandi
    const kpi = el("div", "report-kpi");
    const tessera = (val, nome, classe = "") => {
      const k = el("div", "report-tessera " + classe);
      k.appendChild(el("strong", null, val));
      k.appendChild(el("span", null, nome));
      kpi.appendChild(k);
    };
    tessera(pct(t), "riuscita", classeQuota(t));
    tessera(yd(media(t)), "yarde a gioco");
    tessera(String(t.valide), "giochi");
    tessera(String(t.primi), "primi down");
    tessera(String(t.td), "touchdown");
    tessera(String(t.perse), "palle perse", t.perse ? "basso" : "");
    tessera(String(t.grandi), "big play");
    tessera(String(t.yarde), "yarde totali");
    box.appendChild(kpi);
    box.appendChild(el("p", "report-nota", "Riuscita: al 1° down almeno il 40% della distanza, al 2° il 60%, al 3° e 4° il primo down. Le penalità non contano."));

    // Corsa / passaggio per down
    box.appendChild(el("h3", "report-titolo", "Corsa o passaggio, per down"));
    const downs = el("div", "report-downs");
    for (const d of [1, 2, 3, 4]) {
      const x = st.perDown[d];
      const n = x.corsa + x.passaggio;
      if (!n) continue;
      const riga = el("div", "report-down");
      riga.appendChild(el("span", "report-down-nome", `${d}° down`));
      const barra = el("span", "report-divisa");
      const c = el("span", "corsa"); c.style.width = (x.corsa / n) * 100 + "%";
      const p = el("span", "passaggio"); p.style.width = (x.passaggio / n) * 100 + "%";
      if (x.corsa) c.textContent = `${Math.round((x.corsa / n) * 100)}%`;
      if (x.passaggio) p.textContent = `${Math.round((x.passaggio / n) * 100)}%`;
      barra.append(c, p);
      riga.appendChild(barra);
      riga.appendChild(el("span", "report-n", `${n}`));
      downs.appendChild(riga);
    }
    const legenda = el("p", "report-legenda");
    legenda.innerHTML = '<span class="pallino corsa"></span>Corsa <span class="pallino passaggio"></span>Passaggio';
    downs.appendChild(legenda);
    box.appendChild(downs);

    // Per situazione
    box.appendChild(el("h3", "report-titolo", "Per situazione"));
    const sit = el("div", "report-lista");
    for (const [id, nome] of Object.entries(NOMI_FASCE)) {
      const x = st.perFascia.get(id);
      if (!x || !x.valide) continue;
      const migliori = [...st.perSchema.values()]
        .map((s) => ({ s, f: s.perFascia.get(id) })).filter((o) => o.f && o.f.riuscite && quota(o.f) >= 0.5)
        .sort((a, b) => punteggio(b.f) - punteggio(a.f) || b.f.valide - a.f.valide).slice(0, 2);
      const riga = el("div", "report-riga");
      const testi = el("div", "report-testi");
      testi.appendChild(el("strong", null, nome));
      if (migliori.length) testi.appendChild(el("span", null, "Meglio: " + migliori.map((o) => `${o.s.nome} ${o.f.riuscite}/${o.f.valide}`).join(" · ")));
      riga.appendChild(testi);
      riga.appendChild(el("span", "report-voto " + classeQuota(x), pct(x)));
      riga.appendChild(el("span", "report-n", `${x.valide} gioc. · ${yd(media(x))} yd`));
      sit.appendChild(riga);
    }
    box.appendChild(sit);

    // Schemi
    box.appendChild(el("h3", "report-titolo", "Schemi"));
    const schemi = [...st.perSchema.values()].filter((s) => s.valide)
      .sort(ordine === "riuscita" ? (a, b) => punteggio(b) - punteggio(a) : (a, b) => b.valide - a.valide || punteggio(b) - punteggio(a));
    box.appendChild(tabella(["Schema", "Volte", "Riuscita", "Yd medie", "Big"], schemi.map((s) => [
      [s.nome, s.formazione || ""], String(s.valide), [pct(s), "voto " + classeQuota(s)], yd(media(s)), s.grandi ? String(s.grandi) : "",
    ])));

    // Formazioni
    const forma = [...st.perFormazione.values()].filter((f) => f.valide).sort((a, b) => b.valide - a.valide);
    if (forma.length > 1) {
      box.appendChild(el("h3", "report-titolo", "Formazioni"));
      box.appendChild(tabella(["Formazione", "Volte", "Riuscita", "Yd medie"], forma.map((f) => [f.nome, String(f.valide), [pct(f), "voto " + classeQuota(f)], yd(media(f))])));
    }

    // Giocatori
    const gioc = [...st.perGiocatore.values()].filter((g) => g.valide).sort((a, b) => b.yarde - a.yarde);
    if (gioc.length) {
      const nomi = new Map(rosa.filter((r) => r.numero).map((r) => [String(r.numero), r.nome]));
      box.appendChild(el("h3", "report-titolo", "Giocatori"));
      box.appendChild(tabella(["Giocatore", "Palloni", "Yarde", "Media", "TD"], gioc.map((g) => [
        [`#${g.numero}`, nomi.get(String(g.numero)) || ""], String(g.valide), String(g.yarde), yd(media(g)), g.td ? String(g.td) : "",
      ])));
    }

    // Drive (solo per una partita)
    if (drive && partite.length === 1) {
      const r = rileggi(partite[0]);
      if (r.drives.length) {
        box.appendChild(el("h3", "report-titolo", "Drive"));
        box.appendChild(tabella(["Drive", "Partenza", "Giochi", "Yarde", "Finale"], r.drives.map((d) => [
          `${d.n}`, testoPosizione(d.inizio), String(d.giochi), String(d.yarde), [FINE_DRIVE[d.fine] || (d.fine ? d.fine : partite[0].chiusa ? "Fine partita" : "in corso"), d.fine === "td" || d.fine === "fg-ok" ? "voto alto" : d.fine === "palla-persa" || d.fine === "downs" || d.fine === "safety" ? "voto basso" : ""],
        ])));
      }
    }
    return st;
  }

  // celle: testo, oppure [testo, sotto] / [testo, "voto alto"] (classe se inizia con «voto»)
  function tabella(intestazioni, righe) {
    const box = el("div", "report-tabella-box");
    const tab = el("table", "report-tabella");
    const tr = el("tr");
    for (const h of intestazioni) tr.appendChild(el("th", null, h));
    tab.appendChild(tr);
    for (const r of righe) {
      const riga = el("tr");
      for (const c of r) {
        const td = el("td");
        if (Array.isArray(c)) {
          if (String(c[1]).startsWith("voto")) td.appendChild(el("span", "report-voto " + c[1].slice(5), c[0]));
          else { td.appendChild(el("strong", null, c[0])); if (c[1]) td.appendChild(el("small", null, c[1])); }
        } else td.textContent = c;
        riga.appendChild(td);
      }
      tab.appendChild(riga);
    }
    box.appendChild(tab);
    return box;
  }

  return {
    report, NOMI_FASCE, FINE_DRIVE,
    tutte, delPlaybook, scoutDelPlaybook, trova, salva, elimina, scarica, inviaInAttesa, inAttesa, nuova, quandoInviato,
    get ultimoErrore() { return ultimoErrore; },
    rileggi, avanza, riuscito, fasce, tipoGioco, statistiche, consigli, punteggio, quota, media,
    testoPosizione, testoSituazione, distanzaPrimoDown,
  };
})();
