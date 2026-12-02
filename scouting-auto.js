/* ==========================================================================
   SCOUTING AUTOMATICO DEL VIDEO (computer, gratis, tutto nel browser)
   --------------------------------------------------------------------------
   «🤖 Analizza da solo» nello scouting (video caricato sul computer):
   1. SCANSIONE: il video scorre veloce, senza suono, in una finestra
      nascosta; l'app misura quanto si muove l'immagine e trova i tagli tra
      le clip e gli SNAP (giocatori fermi → tutti si muovono insieme).
   2. CALIBRAZIONE, una volta sola: sul primo fotogramma prima dello snap
      clicchi un giocatore della DIFESA e uno dell'ATTACCO. Così l'app
      impara i colori delle maglie e da che parte attacca chi.
   3. LETTURA di ogni azione, sul fotogramma un attimo prima dello snap:
      trova il prato (verde), i giocatori (le macchie non verdi), li divide
      per colore, trova la linea di scrimmage, e conta:
      - uomini sulla linea e al secondo livello → il FRONTE (es. 4-3);
      - safety profonde → il GUSCIO: 0, 1 o 2 «safety alte»
        (1 alta: di solito Cover 1 o Cover 3; 2 alte: Cover 2 o Cover 4;
        nessuna: Cover 0);
      - uomini nel BOX davanti alla linea d'attacco.
   4. REVISIONE: un elenco con la miniatura di ogni azione e quello che ha
      letto; confermi tutto con un clic o correggi. Down e distanza dal
      video non si leggono: due caselle facoltative.
   Funziona bene con riprese dall'alto e campo largo (end zone o tribuna
   alta, come Hudl). Il riconoscimento è approssimato: la fiducia di ogni
   lettura è indicata, quelle incerte sono da guardare.
   ========================================================================== */
const ScoutAuto = (() => {
  /* ======================= 1. SCANSIONE ======================= */
  const W_SCAN = 96, H_SCAN = 54;

  /* Fa scorrere il video (velocità 8×, senza audio) e misura il movimento.
     Restituisce [{ t, m, c }]: m = quanto cambia l'immagine, c = taglio. */
  async function scansiona(url, { avanzamento = () => {}, annullato = () => false } = {}) {
    const v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    v.src = url;
    await new Promise((ok, ko) => { v.onloadedmetadata = ok; v.onerror = () => ko(new Error("Il browser non riesce a leggere questo video: prova a convertirlo in MP4")); });
    const tela = document.createElement("canvas");
    tela.width = W_SCAN; tela.height = H_SCAN;
    const ctx = tela.getContext("2d", { willReadFrequently: true });
    const campioni = [];
    let prec = null, precIsto = null, ultimo = -1;
    try { v.playbackRate = 8; } catch (e) { v.playbackRate = 4; }
    await v.play();
    await new Promise((ok) => {
      let chiuso = false;
      const fine = () => { if (!chiuso) { chiuso = true; v.pause(); ok(); } };
      v.onended = fine; // a fine video i fotogrammi non arrivano più: si chiude qui
      const passo = () => {
        if (chiuso) return;
        const t = v.currentTime;
        if (t - ultimo >= 0.08) {
          ultimo = t;
          ctx.drawImage(v, 0, 0, W_SCAN, H_SCAN);
          const d = ctx.getImageData(0, 0, W_SCAN, H_SCAN).data;
          const grigi = new Float32Array(W_SCAN * H_SCAN);
          const isto = new Float32Array(16);
          for (let i = 0, j = 0; i < d.length; i += 4, j++) {
            const g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
            grigi[j] = g;
            isto[Math.min(15, g >> 4)]++;
          }
          let m = 0, c = 0;
          if (prec) {
            for (let j = 0; j < grigi.length; j++) m += Math.abs(grigi[j] - prec[j]);
            m /= grigi.length;
            for (let k = 0; k < 16; k++) c += Math.abs(isto[k] - precIsto[k]);
            c /= 2 * grigi.length; // 0 = stessa luce, 1 = immagine del tutto diversa
          }
          campioni.push({ t, m, c });
          prec = grigi;
          precIsto = isto;
        }
        avanzamento(Math.min(1, t / (v.duration || 1)));
        if (v.ended || annullato()) { fine(); return; }
        if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(passo); else setTimeout(passo, 30);
      };
      if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(passo); else setTimeout(passo, 30);
    });
    v.removeAttribute("src");
    v.load();
    return campioni;
  }

  const percentile = (arr, p) => { if (!arr.length) return 0; const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * (s.length - 1)))]; };
  const media = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

  /* Dai campioni agli snap: lo snap è il momento in cui, dopo almeno
     ~0,8 s quasi fermi (i giocatori schierati), il movimento sale di colpo
     e resta alto. Dopo uno snap si aspetta che il video torni fermo (la
     clip dopo, o i giocatori che si rimettono in posizione) prima di
     cercare il successivo. Le soglie si adattano a ogni video. */
  function trovaSnap(campioni) {
    if (campioni.length < 10) return [];
    const m = campioni.map((c, i) => percentile(campioni.slice(Math.max(0, i - 1), i + 2).map((x) => x.m), 0.5)); // mediana su 3
    const dt = percentile(campioni.slice(1).map((c, i) => c.t - campioni[i].t), 0.5) || 0.1;
    const finestra = Math.max(3, Math.round(0.8 / dt));
    const basso = percentile(m, 0.2), alto = percentile(m, 0.85);
    if (alto < Math.max(0.6, basso * 2)) return []; // il video non si muove mai
    const fermo = basso + 0.18 * (alto - basso);
    const sale = basso + 0.5 * (alto - basso);
    const snap = [];
    let i = finestra, cercoFermo = false;
    while (i < m.length - finestra) {
      const prima = media(m.slice(i - finestra, i));
      if (cercoFermo) { if (prima <= fermo) cercoFermo = false; i++; continue; }
      const dopo = media(m.slice(i, i + finestra));
      if (prima <= fermo && dopo >= Math.max(prima * 2.5, sale)) {
        // il punto esatto: il primo campione che sale sopra la soglia
        let k = i;
        const soglia = prima + 0.35 * (dopo - prima);
        while (k > i - finestra && m[k - 1] > soglia) k--;
        while (k < i + finestra && m[k] < soglia) k++;
        snap.push(Math.round(campioni[k].t * 10) / 10);
        cercoFermo = true;
        i = k + Math.round(2 / dt); // un'azione dura almeno 2 secondi
      } else i++;
    }
    return snap;
  }

  /* Il fotogramma al tempo t, in una tela larga «larghezza» */
  function fotogramma(video, t, larghezza = 640) {
    return new Promise((ok, ko) => {
      const fatto = () => {
        video.removeEventListener("seeked", fatto);
        const h = Math.round(larghezza * (video.videoHeight / video.videoWidth || 9 / 16));
        const tela = document.createElement("canvas");
        tela.width = larghezza; tela.height = h;
        tela.getContext("2d", { willReadFrequently: true }).drawImage(video, 0, 0, larghezza, h);
        ok(tela);
      };
      video.addEventListener("seeked", fatto);
      try { video.currentTime = Math.max(0, t); } catch (e) { ko(e); }
    });
  }

  /* ======================= 2. CALIBRAZIONE ======================= */
  const eVerde = (r, g, b) => g > 35 && g >= r * 1.08 && g >= b * 0.98;
  const eBianco = (r, g, b) => r > 185 && g > 185 && b > 185;

  // Il colore della maglia vicino al punto cliccato (i pixel non verdi)
  function coloreVicino(tela, x, y, raggio = 7) {
    const ctx = tela.getContext("2d", { willReadFrequently: true });
    const x0 = Math.max(0, Math.round(x - raggio)), y0 = Math.max(0, Math.round(y - raggio));
    const w = Math.min(tela.width - x0, raggio * 2 + 1), h = Math.min(tela.height - y0, raggio * 2 + 1);
    const d = ctx.getImageData(x0, y0, w, h).data;
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (eVerde(d[i], d[i + 1], d[i + 2]) || eBianco(d[i], d[i + 1], d[i + 2])) continue;
      r += d[i]; g += d[i + 1]; b += d[i + 2]; n++;
    }
    return n ? [r / n, g / n, b / n] : null;
  }

  /* Due clic: un difensore e un attaccante → colori e direzione del campo
     (dall'attacco verso la difesa). Le coordinate sono in proporzione (0–1). */
  function calibra(tela, dif, att) {
    const colDif = coloreVicino(tela, dif.x * tela.width, dif.y * tela.height);
    const colAtt = coloreVicino(tela, att.x * tela.width, att.y * tela.height);
    if (!colDif || !colAtt) throw new Error("Lì non vedo un giocatore: clicca proprio sopra la maglia");
    // La direzione del campo (su/giù o destra/sinistra) la trova ogni volta da sola, dalle due squadre
    const dx = dif.x - att.x, dy = (dif.y - att.y) * (tela.height / tela.width);
    const asse = Math.abs(dy) >= Math.abs(dx) * 0.6 ? { ux: 0, uy: Math.sign(dy) || -1 } : { ux: Math.sign(dx) || 1, uy: 0 };
    return { colDif, colAtt, asse };
  }

  /* ======================= 3. LETTURA DI UN FOTOGRAMMA ======================= */
  const distCol = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

  /* Restituisce { difesa, attacco, linea, dl, lb, deep, box, fronte, guscio, fiducia, nDif, nAtt } */
  function leggi(tela, cal, { giocatori = 11 } = {}) {
    const W = tela.width, H = tela.height;
    const d = tela.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, W, H).data;
    // Le righe e le colonne di prato
    const verde = new Uint8Array(W * H);
    for (let i = 0, j = 0; j < W * H; i += 4, j++) verde[j] = eVerde(d[i], d[i + 1], d[i + 2]) || eBianco(d[i], d[i + 1], d[i + 2]) ? 1 : 0;
    const sx = new Int32Array(H).fill(-1), dx = new Int32Array(H).fill(-1);
    for (let y = 0; y < H; y++) {
      let n = 0, a = -1, b = -1;
      for (let x = 0; x < W; x++) if (verde[y * W + x]) { n++; if (a < 0) a = x; b = x; }
      if (n > W * 0.3) { sx[y] = a; dx[y] = b; }
    }
    // I giocatori: macchie non verdi dentro il prato
    const cand = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) {
      if (sx[y] < 0) continue;
      for (let x = sx[y]; x <= dx[y]; x++) if (!verde[y * W + x]) cand[y * W + x] = 1;
    }
    const visto = new Uint8Array(W * H);
    const macchie = [];
    const coda = new Int32Array(W * H);
    for (let p = 0; p < W * H; p++) {
      if (!cand[p] || visto[p]) continue;
      let testa = 0, fondo = 0, area = 0, mx = 0, my = 0, r = 0, g = 0, b = 0;
      let x0 = W, x1 = 0, y0 = H, y1 = 0;
      coda[fondo++] = p; visto[p] = 1;
      while (testa < fondo) {
        const q = coda[testa++];
        const x = q % W, y = (q - x) / W;
        area++; mx += x; my += y; r += d[q * 4]; g += d[q * 4 + 1]; b += d[q * 4 + 2];
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (const v of [q - 1, q + 1, q - W, q + W]) {
          if (v < 0 || v >= W * H || visto[v] || !cand[v]) continue;
          if (Math.abs((v % W) - x) > 1) continue;
          visto[v] = 1;
          coda[fondo++] = v;
        }
        if (fondo > 20000) break;
      }
      if (area < 6) continue;
      macchie.push({ x: mx / area, y: my / area, area, col: [r / area, g / area, b / area], larga: x1 - x0 + 1, alta: y1 - y0 + 1 });
    }
    // Le macchie di squadra: vicine a uno dei due colori
    const soglia = Math.max(60, distCol(cal.colDif, cal.colAtt) * 0.6);
    const tipiche = macchie.filter((m) => Math.min(distCol(m.col, cal.colDif), distCol(m.col, cal.colAtt)) < soglia);
    const areaTipica = percentile(tipiche.map((m) => m.area), 0.5) || 30;
    const unita = Math.sqrt(areaTipica) * 1.1; // «circa una yarda» sullo schermo (dalla grandezza di un giocatore)
    const difesa = [], attacco = [];
    for (const m of tipiche) {
      const quanti = Math.max(1, Math.min(6, Math.round(m.area / areaTipica)));
      const lista = distCol(m.col, cal.colDif) < distCol(m.col, cal.colAtt) ? difesa : attacco;
      if (m.area < areaTipica * 0.35) continue; // briciole
      // Una macchia grande = più giocatori attaccati (es. la linea): li distribuiamo lungo la macchia
      const inOrizzontale = m.larga >= m.alta;
      for (let k = 0; k < quanti; k++) {
        const f = quanti === 1 ? 0 : k / (quanti - 1) - 0.5;
        lista.push({ x: m.x + (inOrizzontale ? f * m.larga * 0.8 : 0), y: m.y + (inOrizzontale ? 0 : f * m.alta * 0.8) });
      }
    }
    if (!difesa.length || !attacco.length) return { difesa, attacco, nDif: difesa.length, nAtt: attacco.length, fiducia: "bassa", unita };
    // La direzione del campo, da questo fotogramma: dal centro dell'attacco al centro della difesa
    // (su o giù con la ripresa dall'end zone, destra o sinistra dalla tribuna)
    const centro = (l) => ({ x: media(l.map((p) => p.x)), y: media(l.map((p) => p.y)) });
    const cd = centro(difesa), ca = centro(attacco);
    const asse = Math.abs(cd.y - ca.y) >= Math.abs(cd.x - ca.x) * 0.6
      ? { ux: 0, uy: Math.sign(cd.y - ca.y) || -1 } : { ux: Math.sign(cd.x - ca.x) || 1, uy: 0 };
    // Coordinate del campo: s = verso la difesa, l = di lato
    const S = (p) => p.x * asse.ux + p.y * asse.uy;
    const L = (p) => p.x * -asse.uy + p.y * asse.ux;
    const linea = (percentile(attacco.map(S), 0.9) + percentile(difesa.map(S), 0.1)) / 2;
    for (const p of difesa) { p.prof = (S(p) - linea) / unita; p.lat = L(p) / unita; }
    for (const p of attacco) { p.prof = (linea - S(p)) / unita; p.lat = L(p) / unita; }
    // Il pallone: in mezzo alla linea d'attacco (chi è a meno di 2 «yarde» dalla linea, al centro)
    const ol = attacco.filter((p) => p.prof < 2.2).sort((a, b) => a.lat - b.lat);
    const centroOl = ol.length ? percentile(ol.map((p) => p.lat), 0.5) : percentile(attacco.map((p) => p.lat), 0.5);
    const linemen = ol.filter((p) => Math.abs(p.lat - centroOl) < 7);
    const mezzaOl = linemen.length ? Math.max(...linemen.map((p) => Math.abs(p.lat - centroOl))) : 4;

    // Gruppi di profondità della difesa (dove c'è un vuoto)
    const ordinati = [...difesa].sort((a, b) => a.prof - b.prof);
    const gruppi = [[ordinati[0]]];
    for (let i = 1; i < ordinati.length; i++) {
      if (ordinati[i].prof - ordinati[i - 1].prof > 1.6) gruppi.push([]);
      gruppi[gruppi.length - 1].push(ordinati[i]);
    }
    // Sulla linea: entro ~2 yarde; profondi: oltre ~7 yarde e non larghi (i cornerback larghi non contano)
    let dl = 0, lb = 0, deep = 0, db = 0;
    for (const p of difesa) {
      const largo = Math.abs(p.lat - centroOl) > mezzaOl + 9;
      if (p.prof <= 2.2 && !largo) { p.ruolo = "linea"; dl++; }
      else if (p.prof >= 7 && Math.abs(p.lat - centroOl) <= mezzaOl + 14) { p.ruolo = "alto"; deep++; }
      else if (largo) { p.ruolo = "largo"; db++; }
      else { p.ruolo = "secondo"; lb++; }
    }
    const box = difesa.filter((p) => p.prof <= 6 && Math.abs(p.lat - centroOl) <= mezzaOl + 2.5).length;
    // Il fronte: uomini sulla linea e al secondo livello (i nickel larghi contano come DB)
    const nomeFronte = `${dl}-${lb}`;
    const conDb = `${dl}-${lb}-${Math.max(0, difesa.length - dl - lb)}`;
    const fronte = typeof DIFESE !== "undefined" && DIFESE.fronti.includes(conDb) ? conDb
      : typeof DIFESE !== "undefined" && DIFESE.fronti.includes(nomeFronte) ? nomeFronte : "x:" + nomeFronte;
    const guscio = String(Math.min(2, deep));
    const scarto = Math.abs(difesa.length - giocatori);
    const fiducia = scarto <= 1 && Math.abs(attacco.length - giocatori) <= 2 ? "alta" : scarto <= 3 ? "media" : "bassa";
    return { difesa, attacco, linea, asse, centroOl, unita, dl, lb, deep, db, box, fronte, guscio, fiducia, nDif: difesa.length, nAtt: attacco.length };
  }

  /* Disegna sopra la miniatura quello che ha letto: linea di scrimmage e
     difensori colorati per ruolo (linea, secondo livello, safety alte). */
  function disegnaLettura(tela, cal, r) {
    const ctx = tela.getContext("2d");
    if (r.linea == null) return;
    ctx.save();
    ctx.lineWidth = Math.max(2, tela.width / 320);
    ctx.strokeStyle = "rgba(90, 200, 250, 0.9)";
    ctx.beginPath();
    const asse = r.asse || cal.asse;
    if (asse.uy) { const y = r.linea * asse.uy; ctx.moveTo(0, y); ctx.lineTo(tela.width, y); }
    else { const x = r.linea * asse.ux; ctx.moveTo(x, 0); ctx.lineTo(x, tela.height); }
    ctx.stroke();
    const colori = { linea: "#FF5A4E", secondo: "#FF9F1C", alto: "#5AC8FA", largo: "#C7A7FF" };
    for (const p of r.difesa) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(7, r.unita * 0.75), 0, Math.PI * 2);
      ctx.strokeStyle = colori[p.ruolo] || "#fff";
      ctx.lineWidth = Math.max(3, tela.width / 240); // si deve vedere anche nella miniatura
      ctx.stroke();
    }
    ctx.restore();
  }

  const NOMI_GUSCIO = { 0: "Nessuna safety alta", 1: "1 safety alta", 2: "2 safety alte" };
  const SPIEGA_GUSCIO = { 0: "di solito Cover 0 (tutti a uomo, spesso blitz)", 1: "di solito Cover 1 o Cover 3", 2: "di solito Cover 2 o Cover 4" };

  return { scansiona, trovaSnap, fotogramma, calibra, leggi, disegnaLettura, NOMI_GUSCIO, SPIEGA_GUSCIO };
})();

/* ==========================================================================
   LA FINESTRA DELL'ANALISI AUTOMATICA (dentro lo scouting)
   Passi: scansione → due clic → lettura → revisione → «Salva tutte».
   Il lavoro a metà resta nel video (rec.auto): si riprende la revisione.
   ========================================================================== */
const ScoutAutoPC = (() => {
  let rec = null, url = null, video = null, cal = null, opzioni = {}, annulla = false;
  let righe = [];      // { t, fronte, guscio, box, fiducia, down, distanza, zona, tolta, mini }
  let clic = [];       // calibrazione: [difesa, attacco]
  let iCal = 0, snap = [];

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
  const minuti = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

  function finestra() {
    let velo = document.getElementById("auto-pc");
    if (!velo) {
      velo = el("div", "quiz-velo");
      velo.id = "auto-pc";
      velo.hidden = true;
      velo.style.zIndex = 450; // sopra lo scouting
      const foglio = el("div", "quiz-foglio piani-foglio aperto auto-foglio");
      const testa = el("div", "quiz-testa");
      testa.appendChild(el("h2", "quiz-titolo", "🤖 Analisi automatica"));
      const x = bottone("✕", "quiz-chiudi", chiudi);
      x.setAttribute("aria-label", "Chiudi");
      testa.appendChild(x);
      foglio.append(testa, el("div", "quiz-corpo"));
      velo.appendChild(foglio);
      document.addEventListener("keydown", (e) => {
        if (velo.hidden) return;
        e.stopPropagation();
        if (e.key === "Escape" && !["INPUT", "SELECT"].includes(document.activeElement.tagName)) { e.preventDefault(); chiudi(); }
      }, true);
      document.body.appendChild(velo);
    }
    return velo;
  }
  const corpo = () => finestra().querySelector(".quiz-corpo");

  /* apri(record, { giocatori, alTermine }) */
  async function apri(r, o = {}) {
    rec = r;
    opzioni = o;
    annulla = false;
    clic = [];
    iCal = 0;
    const velo = finestra();
    velo.hidden = false;
    requestAnimationFrame(() => velo.classList.add("visibile"));
    const blob = await VideoLocali.carica(rec.id);
    if (!blob) { messaggio("Il video non è su questo computer: caricalo prima nello scouting."); return; }
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(blob);
    video = document.createElement("video");
    video.muted = true;
    video.preload = "auto";
    video.playsInline = true;
    video.src = url;
    await new Promise((ok) => { video.onloadedmetadata = ok; video.onerror = ok; });
    // Una revisione lasciata a metà: si riprende da lì
    if (rec.auto && rec.auto.righe && rec.auto.righe.length) {
      cal = rec.auto.cal;
      righe = rec.auto.righe.map((x) => ({ ...x }));
      revisione();
      return;
    }
    scansione();
  }

  function chiudi() {
    annulla = true;
    const velo = document.getElementById("auto-pc");
    if (!velo || velo.hidden) return;
    velo.classList.remove("visibile");
    setTimeout(() => { velo.hidden = true; }, 200);
    if (opzioni.alTermine) opzioni.alTermine();
  }

  function messaggio(testo) {
    const c = corpo();
    c.innerHTML = "";
    c.appendChild(el("p", "quiz-testo", testo));
    c.appendChild(bottone("Chiudi", "quiz-secondario", chiudi));
  }

  /* ---------- 1. Scansione ---------- */
  async function scansione() {
    const c = corpo();
    c.innerHTML = "";
    c.appendChild(el("p", "quiz-testo", "Guardo il video velocemente, senza audio, e cerco ogni snap. Per una partita intera ci vuole qualche minuto: puoi lasciare la finestra aperta e fare altro."));
    const barra = el("div", "auto-barra");
    const pieno = el("span");
    barra.appendChild(pieno);
    const testo = el("p", "piani-nota", "Cerco le azioni… 0%");
    c.append(barra, testo, bottone("Annulla", "quiz-secondario", chiudi));
    let campioni;
    try {
      campioni = await ScoutAuto.scansiona(url, {
        avanzamento: (f) => { pieno.style.width = `${Math.round(f * 100)}%`; testo.textContent = `Cerco le azioni… ${Math.round(f * 100)}%`; },
        annullato: () => annulla,
      });
    } catch (e) { messaggio(e.message); return; }
    if (annulla) return;
    snap = ScoutAuto.trovaSnap(campioni);
    if (!snap.length) {
      messaggio("Non ho trovato azioni in questo video. Funziona meglio con le clip di Hudl (una per azione) o con riprese dall'alto in cui i giocatori stanno fermi prima dello snap.");
      return;
    }
    calibrazione();
  }

  /* ---------- 2. Due clic ---------- */
  async function calibrazione() {
    const c = corpo();
    c.innerHTML = "";
    c.appendChild(el("p", "quiz-testo", `Ho trovato ${snap.length} ${snap.length === 1 ? "azione" : "azioni"}. Ora aiutami una volta sola, così riconosco le maglie:`));
    const passi = el("ol", "auto-passi");
    passi.appendChild(el("li", clic.length === 0 ? "attivo" : "fatto", "Clicca un giocatore della DIFESA (quella che stai studiando)"));
    passi.appendChild(el("li", clic.length === 1 ? "attivo" : clic.length > 1 ? "fatto" : "", "Clicca un giocatore dell'ATTACCO"));
    c.appendChild(passi);
    const box = el("div", "auto-calibra");
    const tela = await ScoutAuto.fotogramma(video, snap[iCal] - 0.3, 960);
    tela.className = "auto-fotogramma";
    box.appendChild(tela);
    for (const [i, p] of clic.entries()) {
      const segno = el("span", "auto-segno " + (i === 0 ? "difesa" : "attacco"), i === 0 ? "D" : "A");
      segno.style.left = `${p.x * 100}%`;
      segno.style.top = `${p.y * 100}%`;
      box.appendChild(segno);
    }
    tela.addEventListener("click", (e) => {
      const r = tela.getBoundingClientRect();
      clic.push({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height });
      if (clic.length < 2) { calibrazione(); return; }
      try { cal = ScoutAuto.calibra(tela, clic[0], clic[1]); }
      catch (err) { clic = []; calibrazione().then(() => mostraAvviso(err.message)); return; }
      lettura();
    });
    c.appendChild(box);
    const az = el("div", "quiz-azioni in-alto");
    az.appendChild(bottone("Mostrami un'altra azione", "quiz-secondario", () => { iCal = (iCal + 1) % snap.length; clic = []; calibrazione(); }, "Se in questa non si vedono bene i giocatori"));
    if (clic.length) az.appendChild(bottone("Ricomincia i clic", "quiz-secondario", () => { clic = []; calibrazione(); }));
    c.appendChild(az);
  }

  /* ---------- 3. Lettura di ogni azione ---------- */
  async function lettura() {
    const c = corpo();
    c.innerHTML = "";
    const testo = el("p", "quiz-testo", "Leggo lo schieramento della difesa in ogni azione…");
    const barra = el("div", "auto-barra");
    const pieno = el("span");
    barra.appendChild(pieno);
    c.append(testo, barra, bottone("Annulla", "quiz-secondario", chiudi));
    righe = [];
    for (const [i, t] of snap.entries()) {
      if (annulla) return;
      const tela = await ScoutAuto.fotogramma(video, t - 0.3, 960);
      const l = ScoutAuto.leggi(tela, cal, { giocatori: opzioni.giocatori || 11 });
      ScoutAuto.disegnaLettura(tela, cal, l);
      righe.push({ t, fronte: l.fronte || null, guscio: l.guscio || null, box: l.box || null, fiducia: l.fiducia, down: null, distanza: null, zona: null, mini: miniatura(tela) });
      pieno.style.width = `${Math.round(((i + 1) / snap.length) * 100)}%`;
      testo.textContent = `Leggo lo schieramento della difesa… ${i + 1} di ${snap.length}`;
    }
    conserva();
    revisione();
  }

  function miniatura(tela) {
    const m = document.createElement("canvas");
    m.width = 480;
    m.height = Math.round(480 * tela.height / tela.width);
    m.getContext("2d").drawImage(tela, 0, 0, m.width, m.height);
    return m.toDataURL("image/jpeg", 0.72);
  }

  // Il lavoro a metà resta nel video (senza le miniature: si rifanno)
  function conserva() {
    const r = Partite.trova(rec.id);
    if (!r) return;
    r.auto = { cal, righe: righe.map(({ mini, ...x }) => x), creato: Date.now() };
    Partite.salva(r);
    rec = r;
  }

  /* ---------- 4. Revisione ---------- */
  async function revisione() {
    const c = corpo();
    c.innerHTML = "";
    const tenute = righe.filter((r) => !r.tolta);
    const dubbie = tenute.filter((r) => r.fiducia !== "alta").length;
    const testa = el("div", "auto-testa");
    testa.appendChild(el("p", "quiz-testo", `${tenute.length} ${tenute.length === 1 ? "azione letta" : "azioni lette"}${dubbie ? ` · ${dubbie} da controllare (in giallo)` : ""}. Guarda le miniature: in rosso chi è sulla linea, in arancione il secondo livello, in azzurro le safety alte, in viola i larghi. Correggi se serve, poi salva.`));
    const az = el("div", "quiz-azioni in-alto");
    az.appendChild(bottone(`✓ Salva ${tenute.length} ${tenute.length === 1 ? "azione" : "azioni"} nello scouting`, "quiz-pieno", salva));
    az.appendChild(bottone("Butta via l'analisi", "quiz-secondario", () => {
      const r = Partite.trova(rec.id);
      if (r) { delete r.auto; Partite.salva(r); }
      chiudi();
    }));
    testa.appendChild(az);
    c.appendChild(testa);
    const lista = el("div", "auto-lista");
    for (const [i, r] of righe.entries()) {
      if (r.tolta) continue;
      lista.appendChild(scheda(r, i));
    }
    c.appendChild(lista);
    // Le miniature di una revisione ripresa: si rifanno
    for (const r of righe) {
      if (r.mini || r.tolta) continue;
      const tela = await ScoutAuto.fotogramma(video, r.t - 0.3, 960);
      const l = ScoutAuto.leggi(tela, cal, { giocatori: opzioni.giocatori || 11 });
      ScoutAuto.disegnaLettura(tela, cal, l);
      r.mini = miniatura(tela);
      const img = c.querySelector(`.auto-scheda[data-t="${r.t}"] img`);
      if (img) img.src = r.mini;
    }
  }

  function scheda(r, i) {
    const s = el("div", "auto-scheda" + (r.fiducia !== "alta" ? " dubbia" : ""));
    s.dataset.t = r.t;
    const sx = el("div", "auto-mini");
    const img = el("img");
    img.alt = `Azione ${i + 1}`;
    if (r.mini) img.src = r.mini;
    sx.appendChild(img);
    sx.appendChild(bottone(`▶ ${minuti(r.t)}`, "auto-guarda", () => guarda(r, sx), "Guarda l'azione"));
    s.appendChild(sx);
    const dx = el("div", "auto-campi");
    dx.appendChild(el("strong", "", `Azione ${i + 1}${r.fiducia !== "alta" ? " · da controllare" : ""}`));
    const campo = (etichetta, nodo) => { const l = el("label", "auto-campo"); l.appendChild(el("span", "", etichetta)); l.appendChild(nodo); dx.appendChild(l); };
    // Fronte
    const f = el("select");
    for (const x of Scout.fronti(rec.playbook)) f.appendChild(new Option(Scout.nomeFronte(x), x));
    if (r.fronte && ![...f.options].some((o) => o.value === r.fronte)) f.appendChild(new Option(Scout.nomeFronte(r.fronte), r.fronte));
    f.insertBefore(new Option("—", ""), f.firstChild);
    f.value = r.fronte || "";
    f.addEventListener("change", () => { r.fronte = f.value || null; conserva(); });
    campo("Fronte", f);
    // Safety alte
    const g = el("div", "auto-seg");
    for (const v of ["0", "1", "2"]) {
      const b = bottone(v === "0" ? "0" : v, "auto-seg-b" + (r.guscio === v ? " attivo" : ""), () => {
        r.guscio = r.guscio === v ? null : v;
        g.querySelectorAll("button").forEach((x) => x.classList.toggle("attivo", x.textContent === r.guscio));
        conserva();
      }, ScoutAuto.SPIEGA_GUSCIO[v]);
      g.appendChild(b);
    }
    campo("Safety alte", g);
    const box = el("input");
    box.type = "number"; box.min = 0; box.max = 11; box.value = r.box ?? "";
    box.addEventListener("change", () => { r.box = parseInt(box.value, 10); if (isNaN(r.box)) r.box = null; conserva(); });
    campo("Nel box", box);
    // Down, distanza e zona (dal video non si leggono): facoltativi
    const dw = el("select");
    dw.appendChild(new Option("—", ""));
    for (const v of [1, 2, 3, 4]) dw.appendChild(new Option(`${v}°`, v));
    dw.value = r.down || "";
    dw.addEventListener("change", () => { r.down = parseInt(dw.value, 10) || null; conserva(); });
    const di = el("input");
    di.type = "number"; di.min = 1; di.max = 99; di.placeholder = "&"; di.value = r.distanza || "";
    di.addEventListener("change", () => { r.distanza = parseInt(di.value, 10) || null; conserva(); });
    const dd = el("span", "auto-dd");
    dd.append(dw, di);
    campo("Down e distanza", dd);
    const z = el("select");
    z.appendChild(new Option("—", ""));
    for (const x of DIFESE.zone) z.appendChild(new Option(x.nome, x.id));
    z.value = r.zona || "";
    z.addEventListener("change", () => { r.zona = z.value || null; conserva(); });
    campo("Zona", z);
    dx.appendChild(bottone("✕ Non è un'azione", "quiz-link distruttivo", () => { r.tolta = true; conserva(); revisione(); }));
    s.appendChild(dx);
    return s;
  }

  // Guarda l'azione nella miniatura: 2 secondi prima dello snap, 8 dopo
  function guarda(r, box) {
    const v = document.createElement("video");
    v.className = "auto-clip";
    v.src = url;
    v.muted = true;
    v.controls = true;
    v.playsInline = true;
    box.querySelector("img").hidden = true;
    box.querySelectorAll(".auto-clip").forEach((x) => x.remove());
    box.prepend(v);
    v.addEventListener("loadedmetadata", () => { v.currentTime = Math.max(0, r.t - 2); v.play().catch(() => {}); }, { once: true });
    v.addEventListener("timeupdate", () => { if (v.currentTime > r.t + 8) { v.pause(); } });
  }

  /* ---------- 5. Salva ---------- */
  function salva() {
    const r = Partite.trova(rec.id);
    if (!r) return;
    const nuove = righe.filter((x) => !x.tolta).map((x) => ({
      id: "a_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      t: x.t, down: x.down || null, distanza: x.distanza || null, zona: x.zona || null,
      fronte: x.fronte || null, guscio: x.guscio || null, box: x.box ?? null,
      copertura: null, pressione: null, contro: null, nota: "", auto: true, fiducia: x.fiducia,
    }));
    // Se un'azione c'era già (segnata a mano nello stesso momento), resta quella
    const esistenti = r.azioni || [];
    const daAggiungere = nuove.filter((a) => !esistenti.some((e) => e.t != null && Math.abs(e.t - a.t) < 1.5));
    r.azioni = [...esistenti, ...daAggiungere].sort((a, b) => (a.t ?? 1e9) - (b.t ?? 1e9));
    delete r.auto;
    Partite.salva(r);
    chiudi();
    mostraAvviso(`${daAggiungere.length} ${daAggiungere.length === 1 ? "azione aggiunta" : "azioni aggiunte"} allo scouting dall'analisi automatica`);
  }

  return { apri };
})();
