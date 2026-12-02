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
   - N: note dello schema · G: titolari / riserve / ruoli (depth.js)
   - B: schermo nero · F: schermo intero · Esc: esci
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
      bottone("👥", "Titolari / riserve / solo ruoli (G)", cambiaVista, "riunione-vista"),
      bottone("📝", "Note dello schema (N)", commutaNote, "riunione-btn-note"),
      bottone("⛶", "Schermo intero (F)", commutaSchermoIntero),
      bottone("✕ Esci", "Esci dalla riunione (Esc)", chiudi, "riunione-esci"),
    );

    // Disegno sopra lo schema
    const lavagna = $r(".riunione-lavagna");
    lavagna.addEventListener("pointerdown", inizioSegno);
    lavagna.addEventListener("pointermove", (e) => { mostraBarra(); muoviSegno(e); });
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

  function apri() {
    if (aperta) return;
    if (typeof salvaInSospeso === "function" && !CODICE_VISTA) salvaInSospeso();
    if (typeof fermaGioco === "function") fermaGioco();
    elenco = schemiDaPresentare();
    if (!elenco.length) { mostraAvviso("Niente da presentare: questo elenco non ha schemi con giocatori"); return; }
    if (!box) costruisci();
    indice = Math.max(0, schemaCorrente ? elenco.findIndex((s) => s.id === schemaCorrente.id) : 0);
    disegni = new Map();
    aperta = true;
    box.hidden = false;
    document.body.classList.add("in-riunione");
    if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => { /* il browser può rifiutare: va bene anche così */ });
    }
    $r(".riunione-note").hidden = true;
    $r(".riunione-nero").hidden = true;
    scegliStrumento(strumento);
    scegliColore(colore);
    mostra();
    mostraBarra();
    mostraAvviso("Riunione: ← → per cambiare schema, Spazio per giocarlo, disegna col mouse · Esc per uscire");
  }

  function chiudi() {
    if (!aperta) return;
    Animazione.ferma();
    aperta = false;
    box.hidden = true;
    document.body.classList.remove("in-riunione");
    cancelAnimationFrame(rafLaser);
    laser = [];
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    // Torna all'editor sullo schema dove eri arrivato
    const s = elenco[indice];
    impostaCampo(schemaCorrente);
    if (s && (!schemaCorrente || schemaCorrente.id !== s.id) && Dati.trova(s.id)) apriEditor(s.id);
    else if (schemaCorrente) ridisegna();
    if (typeof DepthPC !== "undefined") DepthPC.aggiornaPulsanteVista();
  }

  /* ---------- Schema a schermo ---------- */
  function schema() { return elenco[indice]; }

  function mostra() {
    Animazione.ferma();
    const s = schema();
    if (!s) return;
    impostaCampo(s); // misure del campo (lungo per kickoff e ritorni)
    disegnaCampo($r(".riunione-svg"), s, {});
    allinea();
    ridisegnaSegni();
    const unita = unitaDi(s);
    $r(".riunione-titolo").textContent = (s.chiamata ? `${s.chiamata} · ` : "") + (s.nome || "Senza nome");
    const cat = typeof categoriaDi === "function" ? categoriaDi(s) : null;
    $r(".riunione-sotto").textContent = [
      unita ? `Special teams · ${unita.nome}` : NOMI_LATO[s.lato],
      nomeFormazione(s),
      cat && !unita ? `${cat.icona} ${cat.nome}` : "",
    ].filter(Boolean).join(" · ");
    const note = $r(".riunione-note");
    note.innerHTML = "";
    note.appendChild(el("h3", "", "Note"));
    note.appendChild(el("p", "", s.note || "Nessuna nota per questo schema."));
    aggiornaBarra();
  }

  // La lavagna ha le stesse misure (in yarde) del campo sotto
  function allinea() {
    const vb = $r(".riunione-svg").getAttribute("viewBox");
    if (vb) $r(".riunione-lavagna").setAttribute("viewBox", vb);
  }

  function vai(i) {
    if (!aperta || i < 0 || i >= elenco.length || i === indice) return;
    tratto = null;
    indice = i;
    mostra();
  }

  function gioca() {
    if (Animazione.ferma()) { mostra(); return; }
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
  function commutaSchermoIntero() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
  }

  function aggiornaBarra() {
    $r(".riunione-conta").textContent = `${indice + 1} / ${elenco.length}`;
    $r(".riunione-gioca").textContent = Animazione.attiva ? "■ Ferma" : "▶︎ Gioca";
    $r(".riunione-lento").classList.toggle("attivo", lento);
    $r(".riunione-btn-note").classList.toggle("attivo", !$r(".riunione-note").hidden);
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
    $r(".riunione-lavagna").setPointerCapture(e.pointerId);
    const p = punto(e);
    if (strumento === "laser") { laser.push({ ...p, t: performance.now() }); animaLaser(); tratto = { laser: true }; return; }
    tratto = { strumento, colore, punti: [p] };
    disegnaSegno(tratto, true);
  }

  function muoviSegno(e) {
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

  function fineSegno() {
    if (!tratto) return;
    if (!tratto.laser) {
      const corto = tratto.punti.length < 2 || (tratto.strumento === "freccia" && Math.hypot(tratto.punti[1].x - tratto.punti[0].x, tratto.punti[1].y - tratto.punti[0].y) < 0.6);
      if (corto && tratto.strumento === "freccia") { /* un clic senza trascinare: niente freccia */ }
      else {
        if (tratto.punti.length === 1) tratto.punti.push({ x: tratto.punti[0].x + 0.01, y: tratto.punti[0].y }); // un puntino
        const id = schema().id;
        if (!disegni.has(id)) disegni.set(id, []);
        disegni.get(id).push(tratto);
      }
    }
    tratto = null;
    ridisegnaSegni();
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

  function annullaSegno() {
    const lista = disegni.get(schema().id);
    if (lista && lista.length) { lista.pop(); ridisegnaSegni(); }
  }
  function cancellaTutto() {
    disegni.delete(schema().id);
    ridisegnaSegni();
  }

  /* ---------- Tastiera (anche i telecomandi da presentazione) ---------- */
  function tasti(e) {
    if (!aperta) return;
    e.stopPropagation(); // niente scorciatoie dell'editor sotto
    if (e.metaKey || e.altKey) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const azioni = {
      ArrowRight: () => vai(indice + 1), ArrowDown: () => vai(indice + 1), PageDown: () => vai(indice + 1), Enter: () => vai(indice + 1),
      ArrowLeft: () => vai(indice - 1), ArrowUp: () => vai(indice - 1), PageUp: () => vai(indice - 1), Backspace: () => vai(indice - 1),
      Home: () => vai(0), End: () => vai(elenco.length - 1),
      " ": gioca, s: commutaLento, n: commutaNote, g: () => { if (!$r(".riunione-vista").hidden) cambiaVista(); },
      b: commutaNero, ".": commutaNero, f: commutaSchermoIntero, c: cancellaTutto, Delete: cancellaTutto,
      Escape: () => { if (!$r(".riunione-nero").hidden) commutaNero(); else chiudi(); },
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
