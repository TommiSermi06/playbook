/* ==========================================================================
   SELEZIONE MULTIPLA (computer)
   --------------------------------------------------------------------------
   - Maiusc + clic su un giocatore: lo aggiunge o lo toglie dalla selezione
   - trascinando sul prato vuoto: riquadro che seleziona chi ci sta dentro
   - Ctrl/⌘ + A: seleziona tutti
   - trascinando uno dei selezionati si sposta tutto il gruppo
     (nessuno supera la linea di scrimmage: il gruppo si ferma prima)
   - frecce: spostano il gruppo; Canc: lo toglie dal campo; Esc: deseleziona
   - nel pannello: allinea alla stessa profondità, togli tracce, togli dal campo
   Con un solo giocatore selezionato l'app funziona come prima (menu tracce).
   ========================================================================== */

const Selezione = {
  ids: new Set(),   // i tuoi giocatori
  avv: new Set(),   // le pedine avversarie in trasparenza (avversari.js)

  attiva() { return this.ids.size + this.avv.size >= 2; },

  giocatori() {
    return schemaCorrente ? schemaCorrente.giocatori.filter((g) => this.ids.has(g.id)) : [];
  },
  avversari() {
    return schemaCorrente ? (schemaCorrente.avversari || []).filter((g) => this.avv.has(g.id)) : [];
  },

  // Imposta la selezione: con 2 o più pedine (tue e/o avversarie) si passa alla selezione multipla
  imposta(ids, avvIds = []) {
    this.ids = new Set(ids);
    this.avv = new Set(avvIds);
    chiudiMenuTracce();
    if (this.attiva()) {
      giocatoreSelezionato = null;
      Avversari.sel = null;
      disegnaCampo(svgCampo, schemaCorrente, {});
      mostraInfoGiocatore();
    } else if (this.avv.size) {
      // Una sola pedina avversaria: si sceglie lei (Ruolo e Numero nel pannello)
      Avversari.sel = [...this.avv][0];
      this.avv.clear();
      giocatoreSelezionato = null;
      disegnaCampo(svgCampo, schemaCorrente, {});
      mostraInfoGiocatore();
    } else {
      const unico = [...this.ids][0] || null;
      this.ids.clear();
      selezionaGiocatore(unico);
    }
  },

  svuota() {
    if (!this.ids.size && !this.avv.size) return;
    this.ids.clear();
    this.avv.clear();
    if (schemaCorrente) { disegnaCampo(svgCampo, schemaCorrente, { selezionato: giocatoreSelezionato }); mostraInfoGiocatore(); }
  },

  // Maiusc + clic: aggiunge o toglie (partendo da quello già selezionato)
  partenza() {
    const ids = new Set(this.ids.size || this.avv.size ? this.ids : giocatoreSelezionato ? [giocatoreSelezionato] : []);
    const avv = new Set(this.ids.size || this.avv.size ? this.avv : Avversari.sel ? [Avversari.sel] : []);
    return { ids, avv };
  },
  commuta(g) {
    const { ids, avv } = this.partenza();
    ids.has(g.id) ? ids.delete(g.id) : ids.add(g.id);
    this.imposta([...ids], [...avv]);
  },
  commutaAvversario(a) {
    const { ids, avv } = this.partenza();
    avv.has(a.id) ? avv.delete(a.id) : avv.add(a.id);
    this.imposta([...ids], [...avv]);
  },
};

/* Ogni volta che il campo dell'editor si ridisegna, i selezionati
   riprendono l'anello (disegnaCampo ne disegna uno solo). */
const disegnaCampoBase = disegnaCampo;
disegnaCampo = function (svg, schema, opzioni) {
  disegnaCampoBase(svg, schema, opzioni);
  if (svg === svgCampo && Selezione.attiva()) {
    for (const id of Selezione.ids) {
      const el = svg.querySelector(`.giocatore[data-id="${id}"]`);
      if (el) el.classList.add("selezionato", "multi");
    }
    for (const id of Selezione.avv) {
      const el = svg.querySelector(`.avversario[data-avversario="${id}"]`);
      if (el) el.classList.add("selezionato", "multi");
    }
  }
};

/* ---------- Trascinamento del gruppo ---------- */
function iniziaTrascinamentoGruppo(p) {
  const origini = new Map(Selezione.giocatori().map((g) => [g.id, { x: g.x, y: g.y }]));
  const originiAvv = new Map(Selezione.avversari().map((g) => [g.id, { x: g.x, y: g.y }]));
  return { tipo: "gruppo", da: p, origini, originiAvv, prima: istantanea(), mosso: false };
}

function muoviGruppo(t, p, agganciaMezza) {
  const passo = agganciaMezza ? 0.5 : 0.1;
  let dx = Math.round((p.x - t.da.x) / passo) * passo;
  let dy = Math.round((t.da.y - p.y) / passo) * passo; // in yarde: in su = avanti
  // Limiti: nessuno esce dal campo né supera la linea di scrimmage
  // (i tuoi dalla tua parte, gli avversari dalla loro)
  let dxMin = -Infinity, dxMax = Infinity, dyMin = -Infinity, dyMax = Infinity;
  const limita = (origini, { min, max }) => {
    for (const o of origini.values()) {
      dxMin = Math.max(dxMin, 0.6 - o.x); dxMax = Math.min(dxMax, LARGHEZZA_CAMPO - 0.6 - o.x);
      dyMin = Math.max(dyMin, min - o.y); dyMax = Math.min(dyMax, max - o.y);
    }
  };
  limita(t.origini, limitiY(schemaCorrente.lato));
  if (t.originiAvv && t.originiAvv.size) limita(t.originiAvv, limitiY(versoAvversario(schemaCorrente)));
  const fuoriLinea = dy > dyMax + 0.01 || dy < dyMin - 0.01;
  dx = Math.min(dxMax, Math.max(dxMin, dx));
  dy = Math.min(dyMax, Math.max(dyMin, dy));
  if (fuoriLinea) segnalaLinea(); // la linea si illumina come per un giocatore solo
  for (const g of Selezione.giocatori()) {
    const o = t.origini.get(g.id);
    g.x = +(o.x + dx).toFixed(1);
    g.y = +(o.y + dy).toFixed(1);
  }
  for (const g of Selezione.avversari()) {
    const o = t.originiAvv && t.originiAvv.get(g.id);
    if (!o) continue;
    g.x = +(o.x + dx).toFixed(1);
    g.y = +(o.y + dy).toFixed(1);
  }
  t.mosso = t.mosso || Math.abs(dx) > 0 || Math.abs(dy) > 0;
  disegnaCampo(svgCampo, schemaCorrente, {});
}

/* ---------- Riquadro di selezione sul prato ---------- */
function iniziaRiquadro(p) {
  return { tipo: "riquadro", da: p, a: p, mosso: false };
}

function muoviRiquadro(t, p) {
  t.a = p;
  t.mosso = t.mosso || Math.hypot(p.x - t.da.x, p.y - t.da.y) > 0.6;
  let r = svgCampo.querySelector(".riquadro-selezione");
  if (!r) r = crea("rect", { class: "riquadro-selezione", rx: 0.3 }, svgCampo);
  r.setAttribute("x", Math.min(t.da.x, p.x));
  r.setAttribute("y", Math.min(t.da.y, p.y));
  r.setAttribute("width", Math.abs(p.x - t.da.x));
  r.setAttribute("height", Math.abs(p.y - t.da.y));
  // Mentre trascini, si accendono i giocatori che stanno dentro (anche gli avversari)
  const dentro = new Set(giocatoriNelRiquadro(t).map((g) => g.id));
  const dentroAvv = new Set(avversariNelRiquadro(t).map((g) => g.id));
  svgCampo.querySelectorAll(".giocatore").forEach((el) => el.classList.toggle("nel-riquadro",
    el.dataset.avversario ? dentroAvv.has(el.dataset.avversario) : dentro.has(el.dataset.id)));
}

function avversariNelRiquadro(t) {
  const x0 = Math.min(t.da.x, t.a.x), x1 = Math.max(t.da.x, t.a.x);
  const y0 = Math.min(t.da.y, t.a.y), y1 = Math.max(t.da.y, t.a.y);
  return avversariVisibili(schemaCorrente).filter((g) => g.x >= x0 && g.x <= x1 && yDisegno(g.y) >= y0 && yDisegno(g.y) <= y1);
}

function giocatoriNelRiquadro(t) {
  const x0 = Math.min(t.da.x, t.a.x), x1 = Math.max(t.da.x, t.a.x);
  const y0 = Math.min(t.da.y, t.a.y), y1 = Math.max(t.da.y, t.a.y);
  return schemaCorrente.giocatori.filter((g) => g.x >= x0 && g.x <= x1 && yDisegno(g.y) >= y0 && yDisegno(g.y) <= y1);
}

function fineRiquadro(t) {
  const r = svgCampo.querySelector(".riquadro-selezione");
  if (r) r.remove();
  if (!t.mosso) { Selezione.svuota(); selezionaGiocatore(null); return; } // semplice clic sul prato
  const scelti = giocatoriNelRiquadro(t).map((g) => g.id);
  const sceltiAvv = avversariNelRiquadro(t).map((g) => g.id);
  if (!scelti.length && !sceltiAvv.length) { Selezione.svuota(); selezionaGiocatore(null); return; }
  Selezione.imposta(scelti, sceltiAvv);
}

/* ---------- Azioni sul gruppo ---------- */
function allineaProfondita() {
  const miei = Selezione.giocatori(), loro = Selezione.avversari();
  if (miei.length < 2 && loro.length < 2) return;
  ricordaStato();
  // La profondità di riferimento: quella più vicina alla linea (come una linea d'attacco);
  // i tuoi e gli avversari si allineano ognuno dalla propria parte
  const allinea = (gruppo, verso, latoLimite) => {
    if (gruppo.length < 2) return;
    const rif = verso === "attacco" ? Math.max(...gruppo.map((g) => g.y)) : Math.min(...gruppo.map((g) => g.y));
    for (const g of gruppo) g.y = limitaY(latoLimite, rif, { avvisa: false });
  };
  allinea(miei, versoSchema(schemaCorrente), schemaCorrente.lato);
  allinea(loro, versoAvversario(schemaCorrente), versoAvversario(schemaCorrente));
  ridisegna();
  salvaTraPoco();
  mostraAvviso("Stessa profondità", annulla);
}

function togliTracceGruppo() {
  const gruppo = Selezione.giocatori().filter((g) => g.traccia);
  if (!gruppo.length) { mostraAvviso("Nessuna traccia da togliere"); return; }
  ricordaStato();
  for (const g of gruppo) delete g.traccia;
  ridisegna();
  salvaTraPoco();
  mostraAvviso(`Tolte ${gruppo.length} tracce`, annulla);
}

function togliGruppo() {
  const gruppo = Selezione.giocatori(), loro = Selezione.avversari();
  if (!gruppo.length && !loro.length) return;
  ricordaStato();
  const via = new Set(gruppo.map((g) => g.id));
  const viaAvv = new Set(loro.map((g) => g.id));
  schemaCorrente.giocatori = schemaCorrente.giocatori.filter((g) => !via.has(g.id));
  schemaCorrente.avversari = (schemaCorrente.avversari || []).filter((g) => !viaAvv.has(g.id));
  for (const g of schemaCorrente.giocatori) if (g.uomo && viaAvv.has(g.uomo)) delete g.uomo; // niente più uomo da marcare
  Selezione.ids.clear();
  Selezione.avv.clear();
  giocatoreSelezionato = null;
  ridisegna();
  salvaTraPoco();
  mostraAvviso(`${gruppo.length + loro.length} ${gruppo.length + loro.length === 1 ? "pedina tolta" : "pedine tolte"} dal campo`, annulla);
}

function spostaGruppoConFrecce(dx, dy, ripetuto) {
  const t = iniziaTrascinamentoGruppo({ x: 0, y: 0 });
  if (!ripetuto) ricordaStato(t.prima);
  muoviGruppo(t, { x: dx, y: -dy }, false);
  salvaTraPoco();
}

// Pannello a destra quando sono selezionati più giocatori
function mostraPannelloSelezione() {
  const box = $("#info-giocatore");
  const gruppo = Selezione.giocatori(), loro = Selezione.avversari();
  const titolo = [gruppo.length ? `${gruppo.length} ${gruppo.length === 1 ? "giocatore" : "giocatori"}` : "",
    loro.length ? `${loro.length} ${loro.length === 1 ? "avversario" : "avversari"}` : ""].filter(Boolean).join(" + ");
  box.innerHTML = `
    <p class="selezione-titolo"><strong>${titolo} selezionati</strong>
      <span>${[...gruppo.map((g) => g.etichetta), ...loro.map((g) => testoPedina(g) + " avv.")].join(" · ")}</span></p>
    <p class="testo-secondario selezione-aiuto">Trascinane uno per spostarli insieme, oppure usa le frecce.</p>
    <div class="azioni-selezione">
      <button type="button" class="btn-mini" id="sel-allinea">Stessa profondità</button>
      <button type="button" class="btn-mini" id="sel-tracce">Togli le tracce</button>
      <button type="button" class="btn-mini distruttiva" id="sel-togli">Togli dal campo</button>
      <button type="button" class="btn-mini" id="sel-nessuno">Deseleziona (Esc)</button>
    </div>`;
  $("#sel-allinea").addEventListener("click", allineaProfondita);
  $("#sel-tracce").addEventListener("click", togliTracceGruppo);
  $("#sel-togli").addEventListener("click", togliGruppo);
  $("#sel-nessuno").addEventListener("click", () => Selezione.svuota());
}

/* Tasti della selezione multipla. Restituisce true se il tasto è stato usato. */
function tastiSelezione(e, cmd, staScrivendo) {
  if (staScrivendo || !schemaCorrente || schemaCorrente.bloccato) return false;
  if (cmd && e.key.toLowerCase() === "a") {
    e.preventDefault();
    if (schemaCorrente.giocatori.length >= 2) Selezione.imposta(schemaCorrente.giocatori.map((g) => g.id));
    return true;
  }
  if (!Selezione.attiva()) return false;
  if (e.key === "Escape") { Selezione.svuota(); Avversari.sel = null; ridisegna(); return true; }
  if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); togliGruppo(); return true; }
  const direzioni = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
  if (direzioni[e.key] && !e.altKey) {
    e.preventDefault();
    const passo = e.shiftKey ? 2 : 0.5;
    spostaGruppoConFrecce(direzioni[e.key][0] * passo, direzioni[e.key][1] * passo, e.repeat);
    return true;
  }
  return false;
}
