/* ==========================================================================
   MODALITÀ RIUNIONE (computer + proiettore)
   --------------------------------------------------------------------------
   Pulsante «📽 Riunione» nell'editor (tasto P): schermo intero e pulito, si
   presentano gli schemi che vedi nell'elenco (stesso lato, filtri, sezioni),
   partendo da quello aperto.
   - ← → (o PagSu/PagGiù, come i telecomandi da presentazione): schema prima/dopo
   - Spazio: ▶︎ Gioca / ferma (🐢 rallentatore con il tasto S)
   - Si disegna SOPRA lo schema, come la lavagna in TV: penna (1),
     freccia (2), evidenziatore (3), puntatore laser (4, sparisce da solo);
     colori con Q W E R; Z annulla l'ultimo segno, C cancella tutto.
     I disegni restano su ogni schema finché la riunione è aperta e
     NON modificano lo schema.
   - A: avversari in trasparenza (es. la difesa contro cui giochi): si
     caricano da una formazione o da uno schema, o si aggiungono una pedina
     alla volta; si schierano come nell'editor: clic per sceglierne una,
     Maiusc+clic per più di una, trascini (il gruppo si muove insieme),
     frecce per spostarle, Canc per toglierle, Z annulla. Restano sempre
     dalla loro parte della linea. Valgono per la riunione;
     «💾 Tieni nello schema» li salva nello schema. Il riquadro si sposta
     trascinandolo dal titolo
   - N: note dello schema · G: titolari / riserve / ruoli (depth.js)
   - B: schermo nero · F: schermo intero · Esc: esci
   - Sul TABLET: si disegna col dito o con la penna (con la Apple Pencil il
     dito non disegna: puoi appoggiare la mano); due dita che scorrono a
     destra / sinistra cambiano schema; la barra resta sempre visibile e ha
     i pulsanti più grandi; nel riquadro degli avversari «Scegli più pedine»
     e «Togli» fanno quello che sul computer fanno Maiusc e Canc
   ========================================================================== */
const Riunione = (() => {
  const STRUMENTI = [
    { id: "penna", icona: "✏️", nome: "Penna", tasto: "1" },
    { id: "freccia", icona: "➚", nome: "Freccia", tasto: "2" },
    { id: "evidenziatore", icona: "🖍", nome: "Evidenziatore", tasto: "3" },
    { id: "laser", icona: "🔴", nome: "Puntatore laser", tasto: "4" },
  ];
  const COLORI = [
    { id: "giallo", valore: "#FFD23F", tasto: "q" },
    { id: "rosso", valore: "#FF4D4D", tasto: "w" },
    { id: "bianco", valore: "#FFFFFF", tasto: "e" },
    { id: "azzurro", valore: "#4CC9FF", tasto: "r" },
  ];
  const SPESSORE = { penna: 0.32, freccia: 0.32, evidenziatore: 1.5 };

  let elenco = [], indice = 0, aperta = false;
  let strumento = "penna", colore = COLORI[0].valore, lento = false;
  let disegni = new Map(); // id schema → [segni]
  let tratto = null;       // segno in corso
  let laser = [];          // punti del laser { x, y, t }
  let timerBarra = null, rafLaser = null;
  let box = null;
  let copie = new Map();   // id schema → copia su cui si lavora in riunione (avversari spostati)
  let cambiati = new Set(); // schemi con avversari cambiati e non ancora tenuti
  let presa = null;         // pedine avversarie che stai trascinando
  let selAvv = new Set();   // pedine avversarie scelte (Maiusc+clic per sceglierne più di una)
  let storiaAvv = new Map(); // id schema → [ azioni da annullare: { segno } o { avv: json di prima } ]
  // Tablet
  const TOCCO = matchMedia("(pointer: coarse)").matches; // schermo da toccare (iPad, tablet)
  let tocchi = new Map();   // dita appoggiate: pointerId → { x, y } di partenza
  let gesto = null;         // due dita: { usato } (scorri per cambiare schema)
  let pennaVista = false;   // con la penna il dito non disegna (appoggio del palmo)
  let piuPedine = false;    // «Scegli più pedine»: il tocco aggiunge alla scelta (come Maiusc)

  const $r = (sel) => box.querySelector(sel);
  function el(tag, classe, testo) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (testo != null) e.textContent = testo;
    return e;
  }
  function bottone(testo, titolo, azione, classe = "") {
    const b = el("button", "riunione-btn " + classe, testo);
    b.type = "button";
    b.title = titolo;
    b.setAttribute("aria-label", titolo);
    b.addEventListener("click", (e) => { e.stopPropagation(); azione(); });
    return b;
  }
  const svgEl = (tag, attr, padre) => {
    const e = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attr)) e.setAttribute(k, v);
    if (padre) padre.appendChild(e);
    return e;
  };

  /* ---------- Struttura ---------- */
  function costruisci() {
    box = el("div", "riunione");
    box.id = "riunione";
    box.hidden = true;
    box.innerHTML = `
      <div class="riunione-testa">
        <div class="riunione-titolo"></div>
        <div class="riunione-sotto"></div>
      </div>
      <div class="riunione-campo">
        <svg class="riunione-svg" preserveAspectRatio="xMidYMid meet"></svg>
        <svg class="riunione-lavagna" preserveAspectRatio="xMidYMid meet"></svg>
      </div>
      <aside class="riunione-note" hidden></aside>
      <div class="riunione-avv" hidden></div>
      <div class="riunione-nero" hidden></div>
      <div class="riunione-barra"></div>`;
    document.body.appendChild(box);

    const barra = $r(".riunione-barra");
    barra.append(
      bottone("◀", "Schema precedente (←)", () => vai(indice - 1)),
      el("span", "riunione-conta"),
      bottone("▶", "Schema successivo (→)", () => vai(indice + 1)),
      el("span", "riunione-divisore"),
      bottone("▶︎ Gioca", "Gioca lo schema (Spazio)", gioca, "riunione-gioca"),
      bottone("🐢", "Al rallentatore (S)", commutaLento, "riunione-lento"),
      el("span", "riunione-divisore"),
    );
    for (const s of STRUMENTI) {
      const b = bottone(s.icona, `${s.nome} (${s.tasto})`, () => scegliStrumento(s.id), "riunione-strumento");
      b.dataset.strumento = s.id;
      barra.appendChild(b);
    }
    for (const c of COLORI) {
      const b = bottone("", `Colore ${c.id} (${c.tasto.toUpperCase()})`, () => scegliColore(c.valore), "riunione-colore");
      b.style.setProperty("--colore", c.valore);
      b.dataset.colore = c.valore;
      barra.appendChild(b);
    }
    barra.append(
      bottone("↶", "Annulla l'ultimo segno (Z)", annullaSegno),
      bottone("🗑", "Cancella i disegni di questo schema (C)", cancellaTutto),
      el("span", "riunione-divisore"),
      bottone("🛡 Avversari", "Avversari in trasparenza (A)", commutaPannelloAvv, "riunione-btn-avv"),
      bottone("👥", "Titolari / riserve / solo ruoli (G)", cambiaVista, "riunione-vista"),
      bottone("📝", "Note dello schema (N)", commutaNote, "riunione-btn-note"),
      bottone("⛶", "Schermo intero (F)", commutaSchermoIntero),
      bottone("✕ Esci", "Esci dalla riunione (Esc)", chiudi, "riunione-esci"),
    );

    // Disegno sopra lo schema
    const lavagna = $r(".riunione-lavagna");
    lavagna.addEventListener("pointerdown", inizioSegno);
    lavagna.addEventListener("pointermove", (e) => { mostraBarra(); sopraAvversario(e); muoviSegno(e); });
    lavagna.addEventListener("pointerup", fineSegno);
    lavagna.addEventListener("pointercancel", fineSegno);
    lavagna.addEventListener("pointerleave", () => { if (strumento === "laser") laser.push(null); });
    box.addEventListener("pointermove", mostraBarra);
    new ResizeObserver(() => { if (aperta) allinea(); }).observe(box);
    document.addEventListener("keydown", tasti, true);
    document.addEventListener("fullscreenchange", () => { if (aperta) aggiornaBarra(); });
  }

  /* ---------- Apri / chiudi ---------- */
  // Gli schemi da presentare: quelli dell'elenco, nell'ordine in cui li vedi
  function schemiDaPresentare() {
    const ids = [...document.querySelectorAll("#lista-schemi .riga[data-id]")].map((r) => r.dataset.id);
    const tutti = new Map(schemiDelPlaybook().map((s) => [s.id, s]));
    let lista = ids.map((id) => tutti.get(id)).filter(Boolean);
    if (!lista.length) lista = schemiDelPlaybook().filter((s) => s.lato === latoSelezionato);
    if (schemaCorrente && !lista.some((s) => s.id === schemaCorrente.id)) lista.unshift(schemaCorrente);
    return lista.filter((s) => (s.giocatori || []).length);
  }

  /* Apre la riunione. Senza opzioni: gli schemi dell'elenco. Con
     { schemi: [{ schema, etichetta }], titolo }: una lista data (es. un
     piano partita, piani.js), con l'etichetta della sezione sopra lo schema. */
  let etichette = [];
  function apri(opzioni = {}) {
    if (aperta) return;
    if (typeof salvaInSospeso === "function" && !CODICE_VISTA) salvaInSospeso();
    if (typeof fermaGioco === "function") fermaGioco();
    if (opzioni.schemi) {
      const voci = opzioni.schemi.filter((v) => (v.schema.giocatori || []).length);
      elenco = voci.map((v) => v.schema);
      etichette = voci.map((v) => v.etichetta || "");
    } else {
      elenco = schemiDaPresentare();
      etichette = [];
    }
    if (!elenco.length) { mostraAvviso("Niente da presentare: questo elenco non ha schemi con giocatori"); return; }
    if (!box) costruisci();
    indice = opzioni.schemi ? 0 : Math.max(0, schemaCorrente ? elenco.findIndex((s) => s.id === schemaCorrente.id) : 0);
    disegni = new Map();
    copie = new Map();
    cambiati = new Set();
    selAvv = new Set();
    storiaAvv = new Map();
    aperta = true;
    box.hidden = false;
    document.body.classList.add("in-riunione");
    if (!schermoIntero()) entraSchermoIntero();
    $r(".riunione-note").hidden = true;
    $r(".riunione-nero").hidden = true;
    $r(".riunione-avv").hidden = true;
    scegliStrumento(strumento);
    scegliColore(colore);
    mostra();
    mostraBarra();
    mostraAvviso(TOCCO
      ? "Riunione: scorri con due dita per cambiare schema, disegna col dito o con la penna · ✕ Esci per uscire"
      : "Riunione: ← → per cambiare schema, Spazio per giocarlo, disegna col mouse · Esc per uscire");
  }

  function chiudi() {
    if (!aperta) return;
    Animazione.ferma();
    aperta = false;
    box.hidden = true;
    document.body.classList.remove("in-riunione");
    cancelAnimationFrame(rafLaser);
    laser = [];
    if (schermoIntero()) esciSchermoIntero();
    tocchi.clear(); gesto = null; piuPedine = false;
    // Torna all'editor sullo schema dove eri arrivato
    const s = elenco[indice];
    impostaCampo(schemaCorrente);
    if (s && (!schemaCorrente || schemaCorrente.id !== s.id) && Dati.trova(s.id)) apriEditor(s.id);
    else if (schemaCorrente) ridisegna();
    if (typeof DepthPC !== "undefined") DepthPC.aggiornaPulsanteVista();
  }

  /* ---------- Schema a schermo ---------- */
  // Lo schema a schermo: una COPIA (spostare gli avversari non tocca lo schema vero)
  function schema() {
    const s = elenco[indice];
    if (!s) return null;
    if (!copie.has(s.id)) {
      const vero = (typeof schemaCorrente !== "undefined" && schemaCorrente && schemaCorrente.id === s.id) ? schemaCorrente : Dati.trova(s.id) || s;
      copie.set(s.id, JSON.parse(JSON.stringify(vero)));
    }
    return copie.get(s.id);
  }

  function mostra() {
    Animazione.ferma();
    const s = schema();
    if (!s) return;
    impostaCampo(s); // misure del campo (lungo per kickoff e ritorni)
    disegnaSchema(s);
    allinea();
    ridisegnaSegni();
    const unita = unitaDi(s);
    $r(".riunione-titolo").textContent = (s.chiamata ? `${s.chiamata} · ` : "") + (s.nome || "Senza nome");
    const cat = typeof categoriaDi === "function" ? categoriaDi(s) : null;
    $r(".riunione-sotto").textContent = [
      etichette[indice] ? `📋 ${etichette[indice]}` : "",
      unita ? `Special teams · ${unita.nome}` : NOMI_LATO[s.lato],
      nomeFormazione(s),
      cat && !unita ? `${cat.icona} ${cat.nome}` : "",
    ].filter(Boolean).join(" · ");
    const note = $r(".riunione-note");
    note.innerHTML = "";
    note.appendChild(el("h3", "", "Note"));
    note.appendChild(el("p", "", s.note || "Nessuna nota per questo schema."));
    if (!$r(".riunione-avv").hidden) mostraPannelloAvv();
    aggiornaBarra();
  }

  // La lavagna ha le stesse misure (in yarde) del campo sotto
  function allinea() {
    const vb = $r(".riunione-svg").getAttribute("viewBox");
    if (vb) $r(".riunione-lavagna").setAttribute("viewBox", vb);
  }

  // Il campo con le pedine avversarie scelte evidenziate
  function disegnaSchema(s) {
    disegnaCampo($r(".riunione-svg"), s, {});
    for (const id of selAvv) {
      const e = $r(`.riunione-svg [data-avversario="${id}"]`);
      if (e) e.classList.add("selezionato");
    }
    // Nel riquadro: «Togli» (le pedine scelte), per chi non ha la tastiera
    const togli = $r(".riunione-togli-scelte");
    if (togli) {
      togli.hidden = !selAvv.size;
      togli.textContent = selAvv.size > 1 ? `🗑 Togli le ${selAvv.size} scelte` : "🗑 Togli la pedina scelta";
    }
  }

  function vai(i) {
    if (!aperta || i < 0 || i >= elenco.length || i === indice) return;
    tratto = null;
    selAvv.clear();
    indice = i;
    mostra();
  }

  function gioca() {
    if (Animazione.ferma()) { mostra(); return; }
    selAvv.clear();
    const s = schema();
    impostaCampo(s);
    disegnaCampo($r(".riunione-svg"), s, {});
    Animazione.avvia($r(".riunione-svg"), s, {
      velocita: lento ? 0.45 : 1,
      fine: () => { if (aperta) { mostra(); } },
    });
    aggiornaBarra();
  }
  function commutaLento() { lento = !lento; aggiornaBarra(); }

  function cambiaVista() {
    const v = Depth.VISTE;
    Depth.impostaVista(v[(v.indexOf(Depth.vista) + 1) % v.length]);
    mostra();
    mostraAvviso(`Sulle pedine: ${Depth.NOMI_VISTA[Depth.vista]}`);
  }

  function commutaNote() { $r(".riunione-note").hidden = !$r(".riunione-note").hidden; aggiornaBarra(); }
  function commutaNero() { $r(".riunione-nero").hidden = !$r(".riunione-nero").hidden; }
  // Schermo intero (anche Safari su iPad, che usa i nomi «webkit»)
  const schermoIntero = () => document.fullscreenElement || document.webkitFullscreenElement;
  function entraSchermoIntero() {
    const r = document.documentElement;
    try {
      const p = r.requestFullscreen ? r.requestFullscreen() : r.webkitRequestFullscreen ? r.webkitRequestFullscreen() : null;
      if (p && p.catch) p.catch(() => { /* il browser può rifiutare: va bene anche così */ });
    } catch (e) { /* niente schermo intero: si vede lo stesso */ }
  }
  function esciSchermoIntero() {
    try {
      const p = document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen ? document.webkitExitFullscreen() : null;
      if (p && p.catch) p.catch(() => {});
    } catch (e) { /* niente */ }
  }
  function commutaSchermoIntero() {
    if (schermoIntero()) esciSchermoIntero(); else entraSchermoIntero();
  }

  function aggiornaBarra() {
    $r(".riunione-conta").textContent = `${indice + 1} / ${elenco.length}`;
    $r(".riunione-gioca").textContent = Animazione.attiva ? "■ Ferma" : "▶︎ Gioca";
    $r(".riunione-lento").classList.toggle("attivo", lento);
    $r(".riunione-btn-note").classList.toggle("attivo", !$r(".riunione-note").hidden);
    const conAvv = avversariVisibili(schema()).length > 0;
    $r(".riunione-btn-avv").classList.toggle("attivo", !$r(".riunione-avv").hidden || conAvv);
    $r(".riunione-btn-avv").textContent = cambiati.has(schema().id) ? "🛡 Avversari •" : "🛡 Avversari";
    const conDepth = Depth.attivo(Playbook.trova(schema() && schema().playbook));
    $r(".riunione-vista").hidden = !conDepth;
    $r(".riunione-vista").textContent = conDepth ? `👥 ${Depth.NOMI_VISTA[Depth.vista]}` : "👥";
    box.querySelectorAll(".riunione-strumento").forEach((b) => b.classList.toggle("attivo", b.dataset.strumento === strumento));
    box.querySelectorAll(".riunione-colore").forEach((b) => b.classList.toggle("attivo", b.dataset.colore === colore));
  }

  // La barra sparisce da sola dopo qualche secondo fermi (e col mouse sopra resta)
  function mostraBarra() {
    if (!box) return;
    box.classList.remove("barra-nascosta");
    clearTimeout(timerBarra);
    if (TOCCO) return; // sul tablet la barra resta: senza mouse non si potrebbe richiamare
    timerBarra = setTimeout(() => {
      if (aperta && !$r(".riunione-barra").matches(":hover")) box.classList.add("barra-nascosta");
    }, 2800);
  }

  /* ---------- Lavagna ---------- */
  function scegliStrumento(id) {
    strumento = id;
    box.dataset.strumento = id;
    aggiornaBarra();
  }
  function scegliColore(c) {
    colore = c;
    box.style.setProperty("--colore-penna", c);
    if (strumento === "laser") scegliStrumento("penna");
    else aggiornaBarra();
  }

  function punto(e) {
    const svg = $r(".riunione-lavagna");
    const p = svg.createSVGPoint();
    p.x = e.clientX;
    p.y = e.clientY;
    const q = p.matrixTransform(svg.getScreenCTM().inverse());
    return { x: +q.x.toFixed(2), y: +q.y.toFixed(2) };
  }

  function inizioSegno(e) {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    if (e.pointerType === "pen") pennaVista = true;
    if (e.pointerType === "touch") {
      tocchi.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (tocchi.size >= 2) { // due dita: è un gesto, non un disegno
        lasciaTratto();
        if (!gesto) gesto = { usato: false };
        return;
      }
      if (gesto) return;
      // Con la Apple Pencil il dito non disegna (la mano appoggiata), ma sposta le pedine
      if (pennaVista && !avversarioSotto(punto(e))) return;
    }
    $r(".riunione-lavagna").setPointerCapture(e.pointerId);
    const p = punto(e);
    // Su una pedina avversaria: la scegli e la sposti (prima del disegno)
    const a = avversarioSotto(p);
    if (a) {
      if (Animazione.ferma()) mostra();
      if (e.shiftKey) { // Maiusc+clic: aggiungi o togli dalla scelta
        if (selAvv.has(a.id)) selAvv.delete(a.id); else selAvv.add(a.id);
        disegnaSchema(schema());
        return;
      }
      // «Scegli più pedine» (tablet): un tocco aggiunge o toglie, trascinando si sposta il gruppo
      const giaScelta = selAvv.has(a.id);
      if (piuPedine) { if (!giaScelta) { selAvv.add(a.id); disegnaSchema(schema()); } }
      else if (!giaScelta) { selAvv = new Set([a.id]); disegnaSchema(schema()); }
      const s = schema();
      presa = {
        cliccata: a.id, p0: p, mosso: false, togliSeTocco: piuPedine && giaScelta, prima: JSON.stringify(s.avversari || []),
        origini: new Map((s.avversari || []).filter((g) => selAvv.has(g.id)).map((g) => [g.id, { x: g.x, y: g.y }])),
      };
      box.classList.add("sposta-avversario");
      return;
    }
    // Clic sul prato con pedine scelte: le lasci (senza disegnare)
    if (selAvv.size && strumento !== "laser") { selAvv.clear(); disegnaSchema(schema()); return; }
    if (strumento === "laser") { laser.push({ ...p, t: performance.now() }); animaLaser(); tratto = { laser: true }; return; }
    tratto = { strumento, colore, punti: [p] };
    disegnaSegno(tratto, true);
  }

  function muoviSegno(e) {
    if (gesto || (e.pointerType === "touch" && tocchi.size > 1)) return;
    if (presa) { spostaPresa(punto(e)); return; }
    if (strumento === "laser") {
      // Il laser segue il mouse anche senza premere (come un vero puntatore)
      laser.push({ ...punto(e), t: performance.now() });
      animaLaser();
      return;
    }
    if (!tratto || tratto.laser) return;
    const p = punto(e);
    if (tratto.strumento === "freccia") tratto.punti = [tratto.punti[0], p];
    else {
      const u = tratto.punti[tratto.punti.length - 1];
      if (Math.hypot(p.x - u.x, p.y - u.y) < 0.12) return;
      tratto.punti.push(p);
    }
    disegnaSegno(tratto, true);
  }

  function fineSegno(e) {
    if (e && e.pointerType === "touch" && tocchi.has(e.pointerId)) {
      const inizio = tocchi.get(e.pointerId);
      tocchi.delete(e.pointerId);
      if (gesto) {
        // Due dita scorse di lato: schema dopo (verso sinistra) o prima (verso destra)
        const dx = e.clientX - inizio.x, dy = e.clientY - inizio.y;
        if (!gesto.usato && Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.3) {
          gesto.usato = true;
          vai(indice + (dx < 0 ? 1 : -1));
        }
        if (!tocchi.size) gesto = null;
        return;
      }
    }
    if (presa) {
      if (presa.mosso) ricordaAvv(presa.prima);
      else if (presa.togliSeTocco) { selAvv.delete(presa.cliccata); disegnaSchema(schema()); } // tocco su una già scelta: la togli
      else if (selAvv.size > 1 && !piuPedine) { selAvv = new Set([presa.cliccata]); disegnaSchema(schema()); } // clic senza muovere: solo quella
      presa = null;
      box.classList.remove("sposta-avversario");
      aggiornaBarra();
      if (!$r(".riunione-avv").hidden) mostraPannelloAvv();
      return;
    }
    if (!tratto) return;
    if (!tratto.laser) {
      const corto = tratto.punti.length < 2 || (tratto.strumento === "freccia" && Math.hypot(tratto.punti[1].x - tratto.punti[0].x, tratto.punti[1].y - tratto.punti[0].y) < 0.6);
      if (corto && tratto.strumento === "freccia") { /* un clic senza trascinare: niente freccia */ }
      else {
        if (tratto.punti.length === 1) tratto.punti.push({ x: tratto.punti[0].x + 0.01, y: tratto.punti[0].y }); // un puntino
        const id = schema().id;
        if (!disegni.has(id)) disegni.set(id, []);
        disegni.get(id).push(tratto);
        if (!storiaAvv.has(id)) storiaAvv.set(id, []);
        storiaAvv.get(id).push({ segno: true });
      }
    }
    tratto = null;
    ridisegnaSegni();
  }

  // Smette il segno (o lo spostamento) in corso senza tenerlo: è partito un gesto
  function lasciaTratto() {
    if (tratto && !tratto.laser) { const g = $r(".riunione-lavagna .segno.in-corso"); if (g) g.remove(); }
    tratto = null;
    if (presa) {
      const s = schema();
      if (presa.mosso) { s.avversari = JSON.parse(presa.prima); disegnaSchema(s); }
      presa = null;
      box.classList.remove("sposta-avversario");
    }
  }

  function ridisegnaSegni() {
    const lavagna = $r(".riunione-lavagna");
    lavagna.querySelectorAll(".segno").forEach((x) => x.remove());
    for (const s of disegni.get(schema() && schema().id) || []) disegnaSegno(s, false);
  }

  function disegnaSegno(s, inCorso) {
    const lavagna = $r(".riunione-lavagna");
    let g = inCorso ? lavagna.querySelector(".segno.in-corso") : null;
    if (g) g.innerHTML = "";
    else g = svgEl("g", { class: "segno" + (inCorso ? " in-corso" : "") }, lavagna);
    const w = SPESSORE[s.strumento];
    const comuni = { fill: "none", stroke: s.colore, "stroke-width": w, "stroke-linecap": "round", "stroke-linejoin": "round" };
    if (s.strumento === "evidenziatore") comuni["stroke-opacity"] = 0.38;
    if (s.strumento === "freccia") {
      const [a, b] = s.punti;
      if (!b) return;
      const ang = Math.atan2(b.y - a.y, b.x - a.x), l = 1.1;
      const fine = { x: b.x - Math.cos(ang) * l * 0.6, y: b.y - Math.sin(ang) * l * 0.6 };
      svgEl("line", { ...comuni, x1: a.x, y1: a.y, x2: fine.x, y2: fine.y }, g);
      const p1 = `${b.x},${b.y}`;
      const p2 = `${b.x - Math.cos(ang - 0.45) * l},${b.y - Math.sin(ang - 0.45) * l}`;
      const p3 = `${b.x - Math.cos(ang + 0.45) * l},${b.y - Math.sin(ang + 0.45) * l}`;
      svgEl("polygon", { points: `${p1} ${p2} ${p3}`, fill: s.colore }, g);
      return;
    }
    svgEl("polyline", { ...comuni, points: s.punti.map((p) => `${p.x},${p.y}`).join(" ") }, g);
  }

  // Il laser: un punto rosso con una scia che svanisce
  function animaLaser() {
    if (rafLaser) return;
    const passo = () => {
      rafLaser = null;
      if (!aperta) return;
      const adesso = performance.now();
      laser = laser.filter((p) => p === null || adesso - p.t < 450);
      while (laser.length && laser[0] === null) laser.shift();
      const lavagna = $r(".riunione-lavagna");
      let g = lavagna.querySelector(".laser");
      if (!g) g = svgEl("g", { class: "laser" }, lavagna);
      g.innerHTML = "";
      // scia a pezzi (null = il mouse è uscito)
      let pezzo = [];
      const chiudiPezzo = () => {
        if (pezzo.length > 1) svgEl("polyline", { points: pezzo.map((p) => `${p.x},${p.y}`).join(" "), fill: "none", stroke: "#FF2D2D", "stroke-width": 0.35, "stroke-linecap": "round", "stroke-linejoin": "round", "stroke-opacity": 0.55 }, g);
        pezzo = [];
      };
      for (const p of laser) { if (p === null) chiudiPezzo(); else pezzo.push(p); }
      chiudiPezzo();
      const ultimo = [...laser].reverse().find(Boolean);
      if (ultimo && strumento === "laser") {
        svgEl("circle", { cx: ultimo.x, cy: ultimo.y, r: 0.75, fill: "#FF2D2D", "fill-opacity": 0.35 }, g);
        svgEl("circle", { cx: ultimo.x, cy: ultimo.y, r: 0.38, fill: "#FF2D2D" }, g);
      }
      if (laser.length > 1 || (laser.length && adesso - laser[laser.length - 1].t < 450)) rafLaser = requestAnimationFrame(passo);
    };
    rafLaser = requestAnimationFrame(passo);
  }

  // Z: annulla l'ultima cosa fatta su questo schema (un segno o uno spostamento degli avversari)
  function annullaSegno() {
    const s = schema();
    const storia = storiaAvv.get(s.id) || [];
    const ultima = storia.pop();
    if (ultima && ultima.avv != null) {
      s.avversari = JSON.parse(ultima.avv);
      const ids = new Set(s.avversari.map((g) => g.id));
      selAvv = new Set([...selAvv].filter((id) => ids.has(id)));
      cambiati.add(s.id);
      mostra();
      return;
    }
    const lista = disegni.get(s.id);
    if (lista && lista.length) { lista.pop(); ridisegnaSegni(); }
  }
  function cancellaTutto() {
    const id = schema().id;
    if (storiaAvv.has(id)) storiaAvv.set(id, storiaAvv.get(id).filter((x) => !x.segno));
    disegni.delete(id);
    ridisegnaSegni();
  }

  /* ---------- Avversari in trasparenza (avversari.js) ---------- */
  function avversarioSotto(p) {
    let migliore = null, distanza = 1.5;
    for (const g of avversariVisibili(schema())) {
      const d = Math.hypot(g.x - p.x, yDisegno(g.y) - p.y);
      if (d < distanza) { distanza = d; migliore = g; }
    }
    return migliore;
  }

  // Il cursore «mano» sopra le pedine avversarie
  function sopraAvversario(e) {
    if (presa || tratto) return;
    box.classList.toggle("su-avversario", Boolean(avversarioSotto(punto(e))));
  }

  function spostaPresa(p) {
    const dx = p.x - presa.p0.x;
    const dy = -(p.y - presa.p0.y); // in yarde: verso l'alto è positivo
    if (!presa.mosso && Math.hypot(dx, dy) < 0.15) return;
    presa.mosso = true;
    spostaScelte(presa.origini, dx, dy);
  }

  /* Sposta le pedine scelte di (dx, dy) yarde dalla loro posizione di
     partenza. Il gruppo resta unito: se una arriva alla linea (o al bordo)
     si ferma tutto il gruppo, come nell'editor. */
  function spostaScelte(origini, dx, dy) {
    const s = schema();
    const { min, max } = limitiY(versoAvversario(s));
    const o = [...origini.values()];
    if (!o.length) return;
    dx = Math.max(Math.max(...o.map((g) => 0.6 - g.x)), Math.min(Math.min(...o.map((g) => LARGHEZZA_CAMPO - 0.6 - g.x)), dx));
    dy = Math.max(Math.max(...o.map((g) => min - g.y)), Math.min(Math.min(...o.map((g) => max - g.y)), dy));
    for (const g of s.avversari || []) {
      const p = origini.get(g.id);
      if (!p) continue;
      g.x = +(p.x + dx).toFixed(1);
      g.y = +(p.y + dy).toFixed(1);
    }
    cambiati.add(s.id);
    disegnaSchema(s);
  }

  // Annulla (Z) per gli avversari: la storia va insieme ai disegni
  function ricordaAvv(prima) {
    const id = schema().id;
    if (!storiaAvv.has(id)) storiaAvv.set(id, []);
    storiaAvv.get(id).push({ avv: prima });
  }
  function cambiaAvv(fn) {
    const s = schema();
    const prima = JSON.stringify(s.avversari || []);
    fn(s);
    if (JSON.stringify(s.avversari || []) === prima) return;
    ricordaAvv(prima);
    cambiati.add(s.id);
    mostra();
  }

  // Frecce: sposta le pedine scelte di mezza yarda (con Maiusc di un decimo)
  function frecciaAvv(dx, dy) {
    const s = schema();
    const prima = JSON.stringify(s.avversari || []);
    spostaScelte(new Map((s.avversari || []).filter((g) => selAvv.has(g.id)).map((g) => [g.id, { x: g.x, y: g.y }])), dx, dy);
    if (JSON.stringify(s.avversari || []) !== prima) ricordaAvv(prima);
  }

  function togliScelte() {
    const n = selAvv.size;
    cambiaAvv((s) => {
      s.avversari = (s.avversari || []).filter((g) => !selAvv.has(g.id));
      for (const g of s.giocatori) if (g.uomo && selAvv.has(g.uomo)) delete g.uomo;
    });
    selAvv.clear();
    mostra();
    mostraAvviso(n === 1 ? "Pedina tolta (Z per rimetterla)" : `${n} pedine tolte (Z per rimetterle)`);
  }

  // Le pedine che si possono aggiungere una alla volta (come nell'editor)
  function sigleAvversarie(s) {
    const lato = latoAvversario(s);
    const flag = formatoDi(s).flag;
    if (lato === "speciali") return PEDINE_SPECIALI.flatMap((p) => p.sigle);
    if (lato === "attacco") return flag ? ["C", "QB", "RB", "X", "Y", "Z", "H", "WR"] : ["C", "G", "T", "QB", "RB", "FB", "X", "Y", "Z", "H", "TE"];
    return flag ? ["R", "W", "M", "C", "FS", "SS", "NB"] : ["E", "T", "N", "DE", "W", "M", "S", "B", "C", "FS", "SS", "NB"];
  }

  // Dove mettere una pedina nuova: il suo posto tipico, se libero
  function posizioneNuova(s, sigla) {
    const lato = latoAvversario(s);
    const occupati = s.avversari || [];
    const libero = (x, y) => occupati.every((g) => Math.hypot(g.x - x, g.y - y) > 1.6);
    for (const f of [...formazioniPronte(lato, formatoDi(s).id), ...FORMAZIONI[lato]]) {
      for (const g of f.giocatori) if (g.etichetta === sigla && libero(g.x, g.y)) return { x: g.x, y: g.y };
    }
    const base = versoAvversario(s) === "attacco" ? { x: CENTRO, y: -4 } : { x: CENTRO, y: 5 };
    for (let passo = 0; passo < 20; passo++) {
      const x = base.x + (passo % 2 ? 1 : -1) * Math.ceil(passo / 2) * 2.4;
      if (libero(x, base.y)) return { x, y: base.y };
    }
    return base;
  }

  function aggiungiPedina(sigla) {
    const s = schema();
    const max = formatoDi(s).giocatori;
    if ((s.avversari || []).length >= max) { mostraAvviso(`Gli avversari in campo sono già ${max}`); return; }
    const lato = latoAvversario(s);
    const pos = posizioneNuova(s, sigla);
    const g = { id: "a_r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), etichetta: sigla,
      x: +pos.x.toFixed(1), y: limitaY(versoAvversario(s), pos.y, { avvisa: false }), forma: formaAvversario(lato, sigla) };
    cambiaAvv((x) => { x.avversari = [...(x.avversari || []), g]; x.avversariNascosti = false; });
    selAvv = new Set([g.id]);
    disegnaSchema(s);
  }

  // Cosa si può caricare: formazioni (tue e pronte) e schemi dell'altro lato
  function opzioniAvversari(s) {
    const lato = latoAvversario(s);
    const formato = formatoDi(s).id;
    const verso = versoAvversario(s);
    let pronte = formazioniPronte(lato, formato);
    if (lato === "speciali") {
      const naturale = CONTRO_UNITA[s.categoria];
      pronte = pronte.filter((f) => versoUnita(f.categoria) === verso).sort((a, b) => (b.categoria === naturale) - (a.categoria === naturale));
    }
    const mie = FormazioniMie.perLato(lato, formato);
    const schemi = schemiDelPlaybook().filter((x) => x.lato === lato && (x.giocatori || []).length && x.id !== s.id
      && (lato !== "speciali" || versoSchema(x) === verso));
    return [
      ["Le tue formazioni", mie.map((f) => [`formazione:${f.id}`, f.nome])],
      ["Formazioni pronte", pronte.map((f) => [`formazione:${f.id}`, f.nome])],
      [lato === "speciali" ? "Special teams del playbook" : `Schemi di ${lato} del playbook`, schemi.map((x) => [`schema:${x.id}`, x.nome || "Senza nome"])],
      // Anche dagli altri playbook (es. la difesa dei Rhinos disegnata a parte)
      ...(typeof schemiAvversariAltriPlaybook === "function"
        ? schemiAvversariAltriPlaybook(s, s.playbook).map((x) => [`Dal playbook «${x.pb.nome}»`, x.schemi.map((y) => [`schema:${y.id}`, y.nome || "Senza nome"])])
        : []),
    ].filter(([, voci]) => voci.length);
  }

  function caricaAvv(chiave) {
    const s = schema();
    if (!chiave || !s) return;
    const lato = latoAvversario(s);
    const [tipo, id] = chiave.split(":");
    const origine = tipo === "schema" ? ((Dati.trova(id) || {}).giocatori || []) : giocatoriDaFormazione(lato, id);
    if (!origine.length) return;
    Animazione.ferma();
    ricordaAvv(JSON.stringify(s.avversari || []));
    selAvv.clear();
    s.avversari = origine.map((g, i) => ({
      id: "a_r" + Date.now().toString(36) + i,
      etichetta: g.etichetta,
      numero: g.numero || undefined,
      x: g.x,
      y: limitaY(versoAvversario(s), g.y, { avvisa: false }),
      forma: g.forma || formaAvversario(lato, g.etichetta),
    }));
    s.avversariNascosti = false;
    for (const g of s.giocatori) delete g.uomo;
    cambiati.add(s.id);
    mostra();
    mostraAvviso("Trascina le pedine in trasparenza dove si schierano (Maiusc+clic per sceglierne più di una)");
  }

  function commutaPannelloAvv() {
    const p = $r(".riunione-avv");
    p.hidden = !p.hidden;
    if (!p.hidden) mostraPannelloAvv();
    aggiornaBarra();
  }

  const puoTenere = () => !CODICE_VISTA && typeof modificheVietate === "function" && !modificheVietate();

  function mostraPannelloAvv() {
    const s = schema();
    const p = $r(".riunione-avv");
    p.innerHTML = "";
    const lato = latoAvversario(s);
    const nome = lato === "speciali" ? "Squadra avversaria" : lato === "difesa" ? "Difesa avversaria" : "Attacco avversario";
    const testa = el("div", "riunione-avv-testa");
    testa.title = "Trascina per spostare il riquadro";
    testa.append(el("span", "riunione-avv-maniglia", "⠿"), el("h3", "", nome));
    testa.appendChild(bottone("✕", "Chiudi (A)", commutaPannelloAvv, "riunione-avv-chiudi"));
    testa.addEventListener("pointerdown", iniziaSpostaPannello);
    p.appendChild(testa);
    const lista = s.avversari || [];
    const sel = el("select", "riunione-avv-scelta");
    sel.appendChild(new Option(lista.length ? "Sostituisci con…" : "Mettila in campo: scegli una formazione…", ""));
    for (const [titolo, voci] of opzioniAvversari(s)) {
      const gr = document.createElement("optgroup");
      gr.label = titolo;
      for (const [v, n] of voci) gr.appendChild(new Option(n, v));
      sel.appendChild(gr);
    }
    sel.addEventListener("change", () => { caricaAvv(sel.value); sel.blur(); });
    p.appendChild(sel);
    // Una pedina alla volta
    p.appendChild(el("p", "riunione-avv-sotto", "Oppure aggiungi una pedina:"));
    const pedine = el("div", "riunione-avv-pedine");
    for (const sigla of sigleAvversarie(s)) {
      const b = bottone(sigla, `Aggiungi ${sigla}`, () => aggiungiPedina(sigla), `pedina-avv ruolo-${ruoloDi(lato, sigla)}`);
      pedine.appendChild(b);
    }
    p.appendChild(pedine);
    if (lista.length) {
      const scelta = el("div", "riunione-avv-azioni");
      const piu = bottone(piuPedine ? "☑ Scegli più pedine" : "☐ Scegli più pedine",
        "Tocca le pedine una dopo l'altra per sceglierne più di una e spostarle insieme (come Maiusc+clic)", () => {
          piuPedine = !piuPedine; mostraPannelloAvv();
        }, piuPedine ? "attivo" : "");
      const togli = bottone("🗑 Togli la pedina scelta", "Togli le pedine scelte (Canc)", togliScelte, "riunione-togli-scelte");
      togli.hidden = !selAvv.size;
      if (selAvv.size > 1) togli.textContent = `🗑 Togli le ${selAvv.size} scelte`;
      scelta.append(piu, togli);
      p.appendChild(scelta);
      const riga = el("div", "riunione-avv-azioni");
      riga.appendChild(bottone(s.avversariNascosti ? "👁 Mostra" : "🙈 Nascondi", "Mostra o nascondi gli avversari", () => {
        s.avversariNascosti = !s.avversariNascosti; mostra();
      }));
      riga.appendChild(bottone("Togli tutti", "Togli gli avversari da questo schema (solo in riunione, Z per rimetterli)", () => {
        selAvv.clear();
        cambiaAvv((x) => { x.avversari = []; for (const g of x.giocatori) delete g.uomo; });
      }));
      if (cambiati.has(s.id) && puoTenere()) {
        riga.appendChild(bottone("💾 Tieni nello schema", "Salva questa difesa nello schema (si annulla con Ctrl+Z nell'editor)", tieni, "riunione-tieni"));
      }
      p.appendChild(riga);
    }
    p.appendChild(el("p", "", lista.length
      ? "Trascina le pedine dove si schierano · Maiusc+clic per sceglierne più di una e spostarle insieme · frecce per spostarle · Canc per toglierle · Z annulla. Restano dalla loro parte della linea. Vale solo per la riunione" + (puoTenere() ? ", finché non premi «💾 Tieni nello schema»." : ".")
      : "Le pedine compaiono in trasparenza, sotto i tuoi giocatori: poi le trascini dove vuoi."));
    posizionaPannello();
  }

  /* ---------- Il riquadro si sposta trascinandolo dal titolo ---------- */
  const CHIAVE_POS = "playbook.riunione.riquadro";
  function posizionaPannello(pos) {
    const p = $r(".riunione-avv");
    if (!pos) { try { pos = JSON.parse(localStorage.getItem(CHIAVE_POS) || "null"); } catch (e) { pos = null; } }
    if (!pos) { p.style.left = ""; p.style.top = ""; p.style.bottom = ""; return; }
    const w = p.offsetWidth || 360, h = p.offsetHeight || 200;
    const left = Math.max(8, Math.min(window.innerWidth - w - 8, pos.left));
    const top = Math.max(8, Math.min(window.innerHeight - Math.min(h, 120) - 8, pos.top));
    p.style.left = left + "px";
    p.style.top = top + "px";
    p.style.bottom = "auto";
    return { left, top };
  }
  function iniziaSpostaPannello(e) {
    if (e.target.closest("button") || e.button !== 0) return;
    e.preventDefault();
    const p = $r(".riunione-avv");
    const r = p.getBoundingClientRect();
    const dx = e.clientX - r.left, dy = e.clientY - r.top;
    p.classList.add("in-spostamento");
    let ultima = null;
    const muovi = (ev) => { ultima = posizionaPannello({ left: ev.clientX - dx, top: ev.clientY - dy }); };
    const fine = () => {
      p.classList.remove("in-spostamento");
      window.removeEventListener("pointermove", muovi);
      window.removeEventListener("pointerup", fine);
      if (ultima) { try { localStorage.setItem(CHIAVE_POS, JSON.stringify(ultima)); } catch (err) { /* niente */ } }
    };
    window.addEventListener("pointermove", muovi);
    window.addEventListener("pointerup", fine);
  }

  // Salva gli avversari della riunione nello schema vero
  function tieni() {
    const s = schema();
    const vero = (schemaCorrente && schemaCorrente.id === s.id) ? schemaCorrente : Dati.trova(s.id);
    if (!vero) return;
    if (vero.bloccato) { mostraAvviso("Lo schema è bloccato col lucchetto: sbloccalo per salvarci la difesa"); return; }
    vero.avversari = JSON.parse(JSON.stringify(s.avversari || []));
    vero.avversariNascosti = Boolean(s.avversariNascosti);
    const ids = new Set(vero.avversari.map((a) => a.id));
    for (const g of vero.giocatori) if (g.uomo && !ids.has(g.uomo)) delete g.uomo;
    Dati.salva(vero);
    cambiati.delete(s.id);
    mostraPannelloAvv();
    aggiornaBarra();
    mostraAvviso(`Avversari salvati in «${vero.nome || "Senza nome"}»`);
  }

  /* ---------- Tastiera (anche i telecomandi da presentazione) ---------- */
  function tasti(e) {
    if (!aperta) return;
    e.stopPropagation(); // niente scorciatoie dell'editor sotto
    if (e.metaKey || e.altKey) return;
    // Nel menu degli avversari: i tasti servono al menu (Esc lo lascia)
    if (["SELECT", "INPUT"].includes(document.activeElement.tagName) && box.contains(document.activeElement)) {
      if (e.key === "Escape") { e.preventDefault(); document.activeElement.blur(); }
      return;
    }
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    // Con pedine avversarie scelte: frecce le spostano, Canc le toglie, Esc le lascia
    if (selAvv.size && !e.ctrlKey) {
      const passo = e.shiftKey ? 0.1 : 0.5;
      const frecce = { ArrowLeft: [-passo, 0], ArrowRight: [passo, 0], ArrowUp: [0, passo], ArrowDown: [0, -passo] };
      if (frecce[k]) { e.preventDefault(); frecciaAvv(...frecce[k]); return; }
      if (k === "Delete" || k === "Backspace") { e.preventDefault(); togliScelte(); return; }
      if (k === "Escape") { e.preventDefault(); selAvv.clear(); disegnaSchema(schema()); return; }
    }
    const azioni = {
      ArrowRight: () => vai(indice + 1), ArrowDown: () => vai(indice + 1), PageDown: () => vai(indice + 1), Enter: () => vai(indice + 1),
      ArrowLeft: () => vai(indice - 1), ArrowUp: () => vai(indice - 1), PageUp: () => vai(indice - 1), Backspace: () => vai(indice - 1),
      Home: () => vai(0), End: () => vai(elenco.length - 1),
      " ": gioca, s: commutaLento, n: commutaNote, a: commutaPannelloAvv, g: () => { if (!$r(".riunione-vista").hidden) cambiaVista(); },
      b: commutaNero, ".": commutaNero, f: commutaSchermoIntero, c: cancellaTutto, Delete: cancellaTutto,
      Escape: () => {
        if (!$r(".riunione-nero").hidden) commutaNero();
        else if (!$r(".riunione-avv").hidden) commutaPannelloAvv();
        else chiudi();
      },
    };
    for (const s of STRUMENTI) azioni[s.tasto] = () => scegliStrumento(s.id);
    for (const c of COLORI) azioni[c.tasto] = () => scegliColore(c.valore);
    if (k === "z" && (e.ctrlKey || !e.shiftKey)) { e.preventDefault(); annullaSegno(); return; }
    if (e.ctrlKey) return;
    const a = azioni[k];
    if (!a) return;
    e.preventDefault();
    if (k !== " " || !e.repeat) a();
    if (!["b", ".", "Escape"].includes(k)) mostraBarra();
  }

  return { apri, chiudi, get aperta() { return aperta; } };
})();

document.getElementById("btn-riunione").addEventListener("click", () => Riunione.apri());
// Tasto P nell'editor (non mentre scrivi o con una finestra aperta)
document.addEventListener("keydown", (e) => {
  if (Riunione.aperta || e.key.toLowerCase() !== "p" || e.metaKey || e.ctrlKey || e.altKey) return;
  if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) return;
  if (document.getElementById("editor").hidden || !schemaCorrente) return;
  if ([...document.querySelectorAll(".quiz-velo, .foglio, #velo")].some((x) => !x.hidden && x.offsetParent !== null)) return;
  if (typeof Tracce !== "undefined" && Tracce.disegno) return;
  e.preventDefault();
  Riunione.apri();
});
